// Web-Server von Tokenwear (Arbeiter des Wächters server.mjs): liefert die Oberfläche aus public/, die Schnittstelle der App (/api/app/tokenwear/*),
// die Werkzeuge der Agenten (live im Fenster, über den Dienst werkzeuge/agent-dienst.mjs), den Fenster-Schlüssel und den Neustart.
// Keine Abhängigkeiten, nur Node 22+. Hört nur auf diesem Rechner (127.0.0.1).
//   PORT=3100 node server.mjs      (Vorgabe aus engine.json; belegt → nächster freier)
import { bereicheMitNamen } from './paket-namen.mjs';
import { tokenwearApi, warteschlangeStarten } from './tokenwear/web-tokenwear.mjs';
import cluster from 'node:cluster';
import { Server as NetServer } from 'node:net';
import { Agent, createServer } from 'node:http';
import { dienstFehler, versuch as dienstVersuch } from './dienst-weiter.mjs';   // „noch einmal“ und Text der 502-Antwort
import { createReadStream, existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { pipeline } from 'node:stream';
import { extname, join, normalize } from 'node:path';
import { WURZEL } from './stand.mjs';
import { darunter, kinderBeenden } from './plattform.mjs';
import { nutzerName } from '../public/nutzer.js';   // Anrede: engine.json → nutzer geht an die Seite (/api/engine)
import { ausDemFenster, fensterKoepfe, fensterSchutz, fensterStreng, schluesselGilt } from './fenster.mjs';   // Karten nur aus dem Fenster, mit Schlüssel
import { KOPF, debugZu, gleich } from './fenster-schluessel.mjs';
import { aktionenWeb } from './aktionen-web.mjs';   // jede Aktion ein Werkzeug für Agenten, live im Fenster

if (!cluster.isWorker) throw new Error('Start nur mit node server.mjs');

const ENGINE = JSON.parse(readFileSync(join(WURZEL, 'engine.json'), 'utf8'));
const OEFFENTLICH = join(WURZEL, 'public');
const ARTEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };

// Dienst der Werkzeuge (werkzeuge/agent-dienst.mjs), erreichbar über seinen Socket; die Adresse gibt der Wächter mit
const DIENST = process.env.ENGINE_DIENST_ADRESSE;
const DIENST_WARTEN = 15000;   // gewähltes Zeitlimit für eine Anfrage, während der Dienst neu startet
// Werkzeuge (werkzeuge/aktionen-web.mjs): Aktionen mit Weg führt dieser Web-Server im Auftrag des Dienstes aus
const WERKZEUGE = aktionenWeb({ wurzel: WURZEL, engine: ENGINE, dienst: process.env.ENGINE_DIENST_ADRESSE, kopf: KOPF, intern: () => FENSTER.intern, port: () => port });

// POST nur von der eigenen Seite (gleiche Herkunft, localhost), damit keine fremde Webseite etwas auslöst
const eigeneSeite = (req) => { const o = req.headers.origin, h = String(req.headers.host ?? ''); return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(h) && (!o || o === `http://${h}`) && /json/.test(req.headers['content-type'] ?? 'application/json'); };
// Dasselbe ohne die JSON-Pflicht: für POST ohne Körper
const vonHier = (req) => { const o = req.headers.origin, h = String(req.headers.host ?? ''), sfs = req.headers['sec-fetch-site']; return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(h) && (!o || o === `http://${h}`) && (!sfs || sfs === 'same-origin' || sfs === 'none'); };
const json = (res, o, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
// Körper einer POST-Anfrage als JSON (höchstens 64 KB)
const koerper = (req) => new Promise((ok, nein) => {
  let t = ''; req.setEncoding('utf8');
  req.on('data', (d) => { t += d; if (t.length > 65536) { nein(new Error('zu groß')); req.destroy(); } });
  req.on('end', () => { try { ok(t ? JSON.parse(t) : {}); } catch { nein(new Error('kein JSON')); } }); req.on('error', nein);
});

// Dateien der Oberfläche aus public/
function datei(res, wurzel, rel) {
  let p; try { p = normalize(join(wurzel, decodeURIComponent(rel))); } catch { return json(res, { fehler: 'Pfad nicht lesbar' }, 400); }
  if (!darunter(wurzel, p) || !existsSync(p) || !statSync(p).isFile()) return json(res, { fehler: 'nicht gefunden' }, 404);
  try { if (!darunter(realpathSync(wurzel), realpathSync(p))) return json(res, { fehler: 'nicht gefunden' }, 404); } catch { return json(res, { fehler: 'nicht gefunden' }, 404); }
  const s = statSync(p), art = ARTEN[extname(p).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': art, 'Content-Length': s.size, 'Cache-Control': 'no-cache' });
  // pipeline statt pipe: schließt die Datei, wenn der Browser abbricht, und die Antwort, wenn die Datei verschwindet
  pipeline(createReadStream(p), res, () => {});
}

// Anfragen dem Wächter melden (höchstens alle 5 s, bei kurzer Ruhe-Grenze in Prüfungen öfter): ein Probe-Server ohne Anfragen endet von selbst (server.mjs)
let gemeldet = 0; const MELDEN_MS = Math.min(5000, (Number(process.env.ENGINE_WEB_RUHE_MS) || 3600e3) / 10);
const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(String(req.headers.host ?? ''))) return json(res, { fehler: 'nur über localhost' }, 403);
  if (!['GET', 'HEAD'].includes(req.method) && !vonHier(req)) return json(res, { fehler: 'nur von der eigenen Seite' }, 403);
  // Alles, was etwas auslöst, nur aus dem Fenster (fenster.mjs). Ausgenommen: /api/app/neustart (werkzeuge/neustart.mjs startet den Web-Server ohne
  // Browser neu) und die Wege des Dienstes (/api/app/aktionen…), der selbst prüft.
  // Fehlt nur der Schlüssel: Die Antwort sagt es der Seite im Kopf, public/fenster.js fragt dann nach dem Code. Für Programme ändert das nichts.
  const schreibt = !['GET', 'HEAD'].includes(req.method), ohneSchluessel = schreibt && fensterStreng() && fensterKoepfe(req) && !schluesselGilt(req);
  if (ohneSchluessel) res.setHeader('X-Engine-Fenster', 'fehlt');
  // Werkzeuge: nur der Weg der Aktion, die der Dienst nach Rechten und Karte freigab
  if (schreibt && !ausDemFenster(req) && !WERKZEUGE.erlaubt(req) && !/^\/api\/app\/(neustart|fenster|aktionen)(\/|$)/.test(String(req.url).split('?')[0])) return json(res, { fehler: ohneSchluessel ? FENSTER_FEHLT : 'nur aus dem Fenster der App' }, 403);
  if (Date.now() - gemeldet > MELDEN_MS) { gemeldet = Date.now(); try { process.send?.({ typ: 'anfrage' }); } catch { /* Wächter weg */ } }
  let url; try { url = new URL(req.url, 'http://localhost'); } catch { return json(res, { fehler: 'Ungültige Adresse' }, 400); }
  const pfad = url.pathname;
  WERKZEUGE.protokoll(req, res, schreibt);   // Wege ohne Eintrag im Verzeichnis der Aktionen notieren (nur in Pflichtprüfung und Tests)
  // Beim Neustart (neuer Web-Server lauscht schon): Eine Anfrage, die noch über eine alte Keep-Alive-Verbindung hier ankommt, geht mit 307 an
  // dieselbe Adresse zurück. Diese Verbindung schließt danach, die Wiederholung nimmt nur noch der neue Web-Server an.
  if (schliesst && !beendet) { res.writeHead(307, { Location: req.url, Connection: 'close', 'Cache-Control': 'no-store' }); return res.end(); }
  try {
    if (pfad === '/') { res.writeHead(302, { Location: '/app/' }); return res.end(); }
    if (pfad === '/api/engine') return json(res, { name: ENGINE.name, kurz: ENGINE.kurz, bereiche: bereicheMitNamen(ENGINE), ...(nutzerName(ENGINE.nutzer) ? { nutzer: nutzerName(ENGINE.nutzer) } : {}), ...(process.env.ENGINE_PROBE ? { probe: true } : {}) });
    // Werkzeuge live: Strom, letzte Aktionen, Karten beantworten (nur aus dem Fenster, prüft der Dienst); an den Dienst
    if (pfad === '/api/app/aktionen' || pfad.startsWith('/api/app/aktionen/')) { if (req.method === 'POST' && !eigeneSeite(req)) return json(res, { fehler: 'nur aus der App' }, 403); return await anDienst(req, res, url); }
    if (pfad === '/api/app/neustart') return await neustartApi(req, res);
    if (pfad === '/api/app/fenster' || pfad.startsWith('/api/app/fenster/')) return await fensterApi(req, res, pfad.slice('/api/app/fenster'.length));
    if (pfad.startsWith('/api/app/tokenwear/')) return await tokenwearApi(req, res, pfad, { json, koerper, eigeneSeite, ausDemFenster });
    // Ohne public/favicon.png: 204 statt 404, der Browser-Tab zeigt sein Standard-Symbol
    if (pfad === '/app/favicon.png' && !existsSync(join(OEFFENTLICH, 'favicon.png'))) { res.writeHead(204, { 'Cache-Control': 'no-store' }); return res.end(); }
    if (pfad.startsWith('/app/')) return datei(res, OEFFENTLICH, pfad.slice('/app/'.length) || 'index.html');
    return json(res, { fehler: 'nicht gefunden' }, 404);
  } catch (e) { console.error(e); if (!res.headersSent) json(res, { fehler: e.message }, 500); else res.end(); }
});

// ── Dienst der Werkzeuge: Anfragen über seinen Socket weiterreichen ──
// Startet der Dienst gerade neu (Socket fehlt, er nimmt nichts an oder antwortet 503 mit „X-Dienst: zu“, dann hat er nichts getan), versucht es
// die Anfrage weiter, bis DIENST_WARTEN um ist. GET und HEAD ändern nichts: Sie gehen bei jedem Fehler der Verbindung noch einmal.
// Eine POST-Anfrage, die mittendrin abbricht, wird nie wiederholt: Ob der Dienst sie schon ausgeführt hat, wüsste niemand. Die Regeln stehen in
// werkzeuge/dienst-weiter.mjs, die 502-Antwort nennt den Fehlercode.
const STROEME = new Set();   // offene Live-Ströme: enden beim Neustart, der Browser verbindet sich neu
const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ROH_MAX = 1 << 20;
const roh = (req, max = ROH_MAX) => new Promise((ok, nein) => { const t = []; let n = 0; req.on('data', (d) => { n += d.length; if (n > max) { nein(new Error('zu groß')); req.destroy(); } else t.push(d); }); req.on('end', () => ok(Buffer.concat(t))); req.on('error', nein); });
const OHNE = new Set(['connection', 'keep-alive', 'transfer-encoding', 'content-length']);   // gelten je Verbindung, nicht für die Weitergabe
const kopfOhne = (h) => Object.fromEntries(Object.entries(h).filter(([k]) => !OHNE.has(k.toLowerCase())));
// Verbindungen zum Dienst offen halten (keep-alive). Freie Sockets schließt der Web-Server nach 2 s selbst, vor dem Dienst (Node-Vorgabe 5 s).
// Trifft eine Anfrage doch einen Socket, den der Dienst gerade schließt (ECONNRESET auf einem wiederverwendeten Socket), hat er sie nie gelesen:
// dann noch einmal. Der Live-Strom bleibt auf eigener Verbindung (agent: false), er ist lange offen.
const ZUM_DIENST = new Agent({ keepAlive: true, timeout: 2000 });
function versuch(req, ziel, koerper) {
  const kopf = { ...kopfOhne(req.headers), ...(koerper ? { 'content-length': koerper.length } : {}) }, lang = req.method === 'GET' && /\/live(\?|$)/.test(ziel);
  // Der Dienst kennt die Schlüssel der Fenster nicht: Der Web-Server prüft das Fenster und bürgt mit dem internen Geheimnis. Was die Anfrage
  // selbst in diesem Kopf mitbrachte, geht nie weiter.
  delete kopf[KOPF]; if (FENSTER.intern && ausDemFenster(req)) kopf[KOPF] = FENSTER.intern;
  return dienstVersuch({ adresse: DIENST, agent: lang ? false : ZUM_DIENST, methode: req.method, ziel, kopf, koerper, live: lang });
}
async function anDienst(req, res, url) {
  let koerper = null;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    if (Number(req.headers['content-length']) > ROH_MAX) return json(res, { fehler: 'zu groß' }, 413);
    try { koerper = await roh(req, ROH_MAX); } catch (e) { return json(res, { fehler: e.message }, 413); }
  }
  const live = req.method === 'GET' && /\/live$/.test(url.pathname), bis = Date.now() + DIENST_WARTEN;
  let weg = false, zuletzt = ''; res.on('close', () => { weg = true; });   // zuletzt: Code des letzten Fehlers, nach dem es noch einmal ging
  for (;;) {
    const v = await versuch(req, url.pathname + url.search, koerper); if (v.code) zuletzt = v.code;
    if (v.antwort) {
      if (weg) { v.anfrage.destroy(); return; }
      return live ? stromWeiter(res, v) : (res.writeHead(v.antwort.statusCode, kopfOhne(v.antwort.headers)), pipeline(v.antwort, res, () => {}));
    }
    if (weg) return;
    if (v.fehler || Date.now() > bis) {
      // Live-Strom: als leerer Strom antworten, dann versucht es der Browser von selbst wieder (bei einem Fehler gäbe EventSource auf)
      if (live) { res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' }); return res.end('retry: 1000\n\n'); }
      return json(res, v.fehler ? dienstFehler(v.fehler) : { fehler: 'Der Dienst der Werkzeuge antwortet gerade nicht. Gleich noch einmal versuchen.', ...(zuletzt ? { code: zuletzt } : {}) }, v.fehler ? 502 : 503);
    }
    await warte(100);
  }
}
// Live-Strom: zuerst „retry: 500“, damit der Browser sich nach einem Neustart schnell neu verbindet (sonst nach einigen Sekunden)
function stromWeiter(res, { antwort: a, anfrage: r }) {
  res.writeHead(a.statusCode, { ...kopfOhne(a.headers), Connection: 'keep-alive' });
  if (a.statusCode !== 200) return pipeline(a, res, () => {});
  res.write('retry: 500\n\n');
  const schluss = () => { STROEME.delete(schluss); r.destroy(); if (!res.writableEnded) res.end(); };
  STROEME.add(schluss);
  a.on('data', (d) => res.write(d)); a.on('end', schluss); a.on('error', schluss); a.on('close', schluss); res.on('close', schluss);
}

// ── Fenster-Schlüssel (werkzeuge/fenster-schluessel.mjs) ──
// Der Wächter hält Schlüssel und Codes. Dieser Web-Server holt sie beim Start über die Leitung von node:cluster und lauscht erst danach.
//   GET  /api/app/fenster           { schutz: huelle | code | alt, frei: stimmt der Schlüssel dieser Anfrage? }
//   POST /api/app/fenster/koppeln   { code } → { schluessel }: Code aus dem Terminal oder aus der App gegen einen eigenen Schlüssel für dieses Fenster
//   POST /api/app/fenster/code      → { code }: neuer Code für ein Browser-Fenster; nur mit gültigem Schlüssel (die Hülle zeigt ihn)
const FENSTER = { art: 'alt', intern: '', schluessel: [] };
const FENSTER_FEHLT = 'Dieses Fenster ist noch nicht freigeschaltet. Den Code eingeben, den das Terminal zeigt (in der App: Ansicht › Code für den Browser).';
async function fensterHolen() {
  // Ohne das Kennzeichen läuft noch ein Wächter ohne Schlüssel (server.mjs wirkt erst nach Beenden und Öffnen der App): Köpfe wie bisher
  if (!process.env.ENGINE_FENSTER) return fensterSchutz({ streng: false });
  delete process.env.ENGINE_FENSTER;
  try { Object.assign(FENSTER, await waechter({ typ: 'fenster' }, 10000)); } catch (e) { FENSTER.art = 'code'; console.error(`Fenster-Schlüssel: ${e.message} Karten gehen nicht, bis der Web-Server neu startet.`); }
  fensterSchutz(FENSTER.art === 'alt' ? { streng: false } : { streng: true, gilt: (s) => FENSTER.schluessel.some((x) => gleich(x, s)) });
}
async function fensterApi(req, res, rest) {
  if (!rest && req.method === 'GET') return json(res, { schutz: FENSTER.art, frei: !fensterStreng() || schluesselGilt(req) });
  if (req.method !== 'POST') return json(res, { fehler: 'unbekannt' }, 404);
  if (!fensterStreng()) return json(res, { fehler: 'Diese App prüft noch ohne Schlüssel (alte Hülle). Kein Code nötig.' }, 409);
  if (rest === '/code') {
    if (!schluesselGilt(req)) return json(res, { fehler: 'nur aus dem Fenster der App' }, 403);
    try { return json(res, await waechter({ typ: 'fenster-code' }, 10000)); } catch (e) { return json(res, { fehler: e.message }, 503); }
  }
  if (rest === '/koppeln') {
    if (!eigeneSeite(req) || !fensterKoepfe(req)) return json(res, { fehler: 'nur von der eigenen Seite' }, 403);
    let o; try { o = await koerper(req); } catch (e) { return json(res, { fehler: e.message }, 400); }
    let r; try { r = await waechter({ typ: 'fenster-koppeln', code: String(o.code ?? '').slice(0, 40) }, 10000); } catch (e) { return json(res, { fehler: e.message }, 503); }
    if (!r?.schluessel) return json(res, { fehler: r?.fehler ?? 'Der Code stimmt nicht.' }, r?.code ?? 403);
    FENSTER.schluessel.push(r.schluessel); res.removeHeader('X-Engine-Fenster');
    return json(res, { schluessel: r.schluessel });
  }
  return json(res, { fehler: 'unbekannt' }, 404);
}

// ── Neustart: Der Wächter macht ihn; dieser Server fragt nur und gibt die Antwort weiter ──
let nr = 0; const WARTEN = new Map();
const waechter = (o, ms = 60000) => new Promise((ok, nein) => {
  const n = ++nr, uhr = setTimeout(() => { WARTEN.delete(n); nein(new Error('Der Wächter antwortet nicht.')); }, ms);
  WARTEN.set(n, (m) => { clearTimeout(uhr); ok(m.ergebnis); });
  try { process.send({ ...o, nr: n }); } catch (e) { clearTimeout(uhr); WARTEN.delete(n); nein(e); }
});
async function neustartApi(req, res) {
  if (req.method === 'GET') { try { return json(res, await waechter({ typ: 'stand' }, 10000)); } catch (e) { return json(res, { fehler: e.message }, 503); } }
  if (req.method !== 'POST') return json(res, { fehler: 'Nur GET oder POST' }, 405);
  if (!eigeneSeite(req)) return json(res, { fehler: 'nur von der eigenen Seite' }, 403);
  let o; try { o = await koerper(req); } catch (e) { return json(res, { fehler: e.message }, 400); }
  try { const r = await waechter({ typ: 'neustart', dienst: o.dienst === true }); return json(res, r, r.ok ? 200 : 500); } catch (e) { return json(res, { fehler: e.message }, 503); }
}

let port = Number(process.env.PORT || ENGINE.port || 3100);
server.on('error', (e) => { if (e.code === 'EADDRINUSE' && !process.env.PORT && port < (ENGINE.port || 3100) + 20) { port++; server.listen(port, '127.0.0.1'); } else throw e; });
server.on('listening', () => { if (!process.env.ENGINE_WEB_NEU) console.log(`${ENGINE.name}: http://localhost:${port}/app/`); });
// Eine offene Verbindung (etwa der Live-Strom der Werkzeuge) ist Nutzung, auch ohne neue Anfrage.
if (Number(process.env.ENGINE_WEB_RUHE_MS) > 0) setInterval(() => {
  server.getConnections((fehler, anzahl) => { if (!fehler && anzahl > 0) try { process.send?.({ typ: 'anfrage' }); } catch { /* Wächter weg */ } });
}, Math.max(50, MELDEN_MS)).unref();

// Aufhören, weil ein neuer Web-Server schon lauscht (Neustart): nichts Neues annehmen, offene Anfragen zu Ende, Live-Ströme schließen.
// Nur das Lauschen beenden: http.Server.close() schlösse seit Node 19 auch Verbindungen, die eben angenommen wurden und deren Anfrage noch
// unterwegs ist. Ruhende Keep-Alive-Verbindungen laufen über keepAliveTimeout aus (5 s, Node sagt es den Clients im Kopf „Keep-Alive: timeout=5“).
// Was bis dahin darüber kommt, geht mit 307 an den neuen Web-Server (oben). Was nach 6,5 s noch offen ist, wird geschlossen.
// Endet die App (beendet, Strg+C: ende), übernimmt niemand: dann alle Verbindungen sofort zu und aus.
let schliesst = false, beendet = false;
function aufhoeren(ende = false) {
  if (schliesst && !ende) return; schliesst = true; beendet ||= ende;
  for (const s of [...STROEME]) s();
  WERKZEUGE.aufhoeren();   // keine neuen Aufträge für Werkzeuge mehr; der neue Web-Server hört schon zu
  kinderBeenden();
  if (ende) { server.close(); server.closeAllConnections(); return void setImmediate(() => process.exit(0)); }
  NetServer.prototype.close.call(server, () => process.exit(0));
  setTimeout(() => { server.closeAllConnections(); process.exit(0); }, server.keepAliveTimeout + 1500).unref();
}
process.on('message', (m) => {
  if (m?.typ === 'aufhoeren') return aufhoeren(m.ende === true);
  if (m?.nr && WARTEN.has(m.nr)) { WARTEN.get(m.nr)(m); WARTEN.delete(m.nr); }
});
process.on('SIGTERM', () => aufhoeren(true)); process.on('SIGINT', () => aufhoeren(true));
// Wie auch immer dieser Prozess endet (auch wenn der Wächter wegfällt und node:cluster ihn beendet): keine Kindprozesse zurücklassen
process.on('exit', () => kinderBeenden());

// Erst die Fenster-Schlüssel vom Wächter holen, dann lauschen: Vorher gilt keine Anfrage als „aus dem Fenster“.
await debugZu((t) => console.error(t));
await fensterHolen();
server.once('listening', warteschlangeStarten);
server.listen(port, '127.0.0.1');
server.once('listening', () => WERKZEUGE.starten());   // Werkzeuge: Aufträge des Dienstes annehmen
