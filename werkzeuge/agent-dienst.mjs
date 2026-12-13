// Dienst für die Werkzeuge der Agenten. Eigener Prozess, gestartet vom Wächter (server.mjs). Er hält, was die Werkzeuge im Speicher brauchen:
// offene Karten, laufende Befehle und den Live-Strom ins Fenster (werkzeuge/aktionen-dienst.mjs). Der Web-Server (werkzeuge/web.mjs) reicht
// /api/app/aktionen/* an ihn weiter und kann darum jederzeit neu starten, ohne dass ein Aufruf verloren geht.
// Erreichbar über einen Unix-Socket (ausgabe/agent/dienst.sock, nur für den Benutzer lesbar), die Adresse gibt der Wächter mit
// (ENGINE_DIENST_ADRESSE). Ein zweiter Dienst für denselben Ordner endet sofort.
//   GET  /dienst                { pid, seit, code, ausklingen, sanft, waechter, beschaeftigt }
//   GET  /dienst/anmelden       Wächter melden sich an und bleiben verbunden. Geht die letzte Verbindung zu (App beendet), klingt der Dienst aus:
//                               Laufende Befehle enden, offene Karten bekommen KARTE_FRIST Zeit, dann endet der Dienst. Meldet sich vorher wieder
//                               ein Wächter an (App wieder offen), arbeitet er normal weiter.
//   POST /dienst/sanft-neu      Neuer Code: enden, sobald nichts mehr läuft und keine Karte offen ist (der Wächter startet dann den neuen)
//   /api/app/aktionen/*, /aktionen/*, /dienst/wege   Werkzeuge für Agenten, live im Fenster (werkzeuge/aktionen-dienst.mjs)
// Fenster-Schlüssel: Der Socket ist für jedes Programm desselben Benutzers offen, auch für einen Agenten. Was nur der Nutzer im Fenster darf (Karten
// beantworten), nimmt der Dienst darum nur mit dem internen Geheimnis an, das der Wächter ihm beim Start über die Standardeingabe gibt
// (ENGINE_FENSTER_LEITUNG=1) und mit dem der Web-Server nach seiner Prüfung des Fensters bürgt. Auch Anmelden und sanfter Neustart brauchen es. Ein
// Wächter aus einer späteren Sitzung der App kennt es nicht (es steht nirgends auf Platte): Er gilt nicht als Wächter, der Dienst klingt weiter aus.
//   node werkzeuge/agent-dienst.mjs --probe     lädt nur alle Teile und endet (prüft der Wächter vor einem sanften Neustart)
import { WEGE_JSON_GRENZE } from './wege-ergebnis.mjs';
import { createServer, request } from 'node:http';
import { Server as NetServer } from 'node:net';
import { chmodSync, existsSync, mkdirSync, readFileSync, unlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import './beenden.mjs';   // eine Ausnahme steht in dienst.log, der Dienst läuft weiter
import { endeHorchen, istWin, kinderBeenden, kinderZahl } from './plattform.mjs';
import { DATEN, WURZEL } from './stand.mjs';
import { ausDemFenster, fensterSchutz } from './fenster.mjs';   // Karten nur aus dem Fenster
import { KOPF, debugZu, gleich, schluesselAus, zeileLesen } from './fenster-schluessel.mjs';
import { aktionenDienst } from './aktionen-dienst.mjs';

const ENGINE = JSON.parse(readFileSync(join(WURZEL, 'engine.json'), 'utf8'));
const ORDNER = resolve(process.env.ENGINE_AGENT_ORDNER || join(DATEN, 'ausgabe', 'agent'));
const ADRESSE = process.env.ENGINE_DIENST_ADRESSE || join(ORDNER, 'dienst.sock');
const SEIT = Date.now();
const KARTE_FRIST = 120e3, ANMELDEN_FRIST = 20e3;   // Wahl, nicht gemessen: Zeit für „App wieder öffnen“ bzw. bis der startende Wächter sich meldet
let waechter = 0, jeAngemeldet = false, ausklingen = false, ausklingenSeit = 0, sanft = false, zu = false;
const log = (t) => console.log(`${new Date().toISOString()} ${t}`);

// Internes Geheimnis vom Wächter. Das Kennzeichen verlässt die Umgebung, bevor ein Befehl startet: Ein Probe-Server, den ein Befehl startet, soll
// nicht auf eine Leitung warten, die es nicht gibt.
const PROBE = process.argv.includes('--probe');
const LEITUNG = process.env.ENGINE_FENSTER_LEITUNG === '1'; delete process.env.ENGINE_FENSTER_LEITUNG; delete process.env.ENGINE_FENSTER;
if (!PROBE) await debugZu(log);
const INTERN = LEITUNG && !PROBE && !process.stdin.isTTY ? schluesselAus(await zeileLesen(process.stdin, 5000)) : '';
if (LEITUNG && !PROBE && !INTERN) log('Fenster-Schlüssel: Der Wächter hat kein Geheimnis geschickt. Karten gehen nicht.');
const intern = (req) => !LEITUNG || gleich(String(req.headers[KOPF] ?? ''), INTERN);
fensterSchutz(LEITUNG ? { streng: true, gilt: (s) => gleich(s, INTERN) } : { streng: false });
let fremd = 0;   // Zeit der letzten Anmeldung eines Wächters ohne das Geheimnis (App wieder geöffnet, während dieser Dienst ausklingt)

const json = (res, o, code = 200, kopf = {}) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...kopf }); res.end(JSON.stringify(o)); };
// Körper einer POST-Anfrage als JSON (höchstens 1 MB, wie der Web-Server weiterreicht)
const koerper = (req) => new Promise((ok, nein) => { let t = ''; req.setEncoding('utf8'); req.on('data', (d) => { t += d; if (t.length > WEGE_JSON_GRENZE) { nein(new Error('zu groß')); req.destroy(); } }); req.on('end', () => { try { ok(t ? JSON.parse(t) : {}); } catch { nein(new Error('kein JSON')); } }); req.on('error', nein); });
// Werkzeuge für Agenten von außen: Karten im Fenster, Live-Strom
const AKTIONEN = aktionenDienst({ wurzel: WURZEL, ordner: ORDNER, adresse: ADRESSE, name: ENGINE.name, engine: ENGINE, fenster: (req) => ausDemFenster(req), intern, json, koerper, log });

const beschaeftigt = () => AKTIONEN.beschaeftigt();   // offene Karten und laufende Befehle der Werkzeuge
const stand = () => ({ probe: !!process.env.ENGINE_PROBE, pid: process.pid, seit: SEIT, code: process.env.ENGINE_DIENST_CODE ?? null, ausklingen, sanft, waechter, beschaeftigt: beschaeftigt() });
const ANMELDUNGEN = new Set();

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost'), pfad = url.pathname;
  try {
    // Während der Dienst endet: nichts Neues mehr (503 mit „X-Dienst: zu“ heißt für den Web-Server: nichts getan, beim neuen Dienst noch einmal)
    if (zu && req.method === 'POST') return json(res, { fehler: 'Der Agenten-Dienst startet gerade neu.' }, 503, { 'X-Dienst': 'zu' });
    if (pfad === '/api/app/aktionen' || pfad.startsWith('/api/app/aktionen/')) return await AKTIONEN.api(req, res, pfad.split('/')[4] ?? '');
    if (await AKTIONEN.dienstWeg(req, res, pfad)) return;
    if (pfad === '/dienst') return json(res, stand());
    if (pfad === '/dienst/anmelden') {
      if (zu) return json(res, { fehler: 'endet gerade' }, 503, { 'X-Dienst': 'zu' });
      if (!intern(req)) { if (!fremd) log('Ein Wächter ohne das Geheimnis dieses Dienstes meldet sich (spätere Sitzung der App): gilt nicht, der Dienst klingt weiter aus'); fremd = Date.now(); return json(res, { fehler: 'Dieser Dienst gehört zu einer früheren Sitzung.' }, 403, { 'X-Dienst': 'fremd' }); }
      waechter++; jeAngemeldet = true;
      if (ausklingen) { ausklingen = false; log('Ein Wächter ist wieder da: arbeitet weiter'); }
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
      res.write(`data: ${JSON.stringify(stand())}\n\n`); ANMELDUNGEN.add(res);
      req.on('close', () => {
        ANMELDUNGEN.delete(res); waechter--;
        if (!waechter && !zu) { ausklingen = true; ausklingenSeit = Date.now(); log('Kein Wächter mehr: klingt aus'); setImmediate(pruefen); }
      });
      return;
    }
    if (pfad === '/dienst/sanft-neu' && req.method === 'POST') {
      if (!intern(req)) return json(res, { fehler: 'nur der Wächter dieses Dienstes' }, 403, { 'X-Dienst': 'fremd' });
      sanft = true; const b = beschaeftigt(); log(`Sanfter Neustart verlangt, wartet auf ${b.length} Aufgabe(n)`); setImmediate(pruefen);
      return json(res, { ok: true, wartetAuf: b });
    }
    return json(res, { fehler: 'nicht gefunden' }, 404);
  } catch (e) { console.error(e); if (!res.headersSent) json(res, { fehler: e.message }, 500); else res.end(); }
});

// Kann der Dienst jetzt enden? Sanft: kein Befehl läuft und keine Karte ist offen. Ausklingen: offene Karten bekommen KARTE_FRIST.
// Ist der Ordner des Dienstes weg (Probe-Ordner einer Prüfung gelöscht), gibt es nichts mehr zu sichern.
function pruefen() {
  if (zu || (!sanft && !ausklingen)) return;
  const b = beschaeftigt();
  if (sanft && !b.length) return schluss('sanfter Neustart, nichts läuft mehr');
  if (!ausklingen) return;
  if (!existsSync(ORDNER)) return schluss('Ordner des Dienstes ist weg');
  if (!b.some((x) => x.status === 'denkt') && (!b.length || Date.now() - ausklingenSeit > KARTE_FRIST)) schluss(b.length ? 'ausgeklungen, offene Karten beendet' : 'ausgeklungen');
}
// Ende: nicht mehr lauschen (der Socket verschwindet, ein Wächter startet den neuen Dienst), Prozesse absichtlich beenden (keine Meldung „143“),
// Wächter-Verbindungen schließen, laufende Anfragen zu Ende gehen lassen, auf die Prozesse warten (höchstens 3 s), dann aus.
function schluss(grund) {
  if (zu) return; zu = true;
  log(`Ende: ${grund}`);
  // Nur das Lauschen beenden (wie im Web-Server): Eine eben angenommene Anfrage bekommt noch ihre Antwort, eine POST-Anfrage „X-Dienst: zu“
  NetServer.prototype.close.call(server, () => {});
  AKTIONEN.beenden();
  for (const r of ANMELDUNGEN) r.end();
  setTimeout(() => server.closeIdleConnections(), 500).unref();
  const bis = Date.now() + 3000;
  const raus = setInterval(() => { if (kinderZahl() && Date.now() < bis) return; clearInterval(raus); kinderBeenden(); setTimeout(() => process.exit(0), 50); }, 50);
}

// Lauschen. Liegt am Ort schon ein Socket: Antwortet dort ein Dienst, gilt er (zwei Wächter starteten gleichzeitig) und dieser endet; sonst ist
// es ein Rest eines abgestürzten Dienstes und wird entfernt.
const antwortet = () => new Promise((ok) => { const r = request({ socketPath: ADRESSE, path: '/dienst', agent: false, timeout: 2000 }, (a) => { a.resume(); ok(true); }); r.on('timeout', () => r.destroy()); r.on('error', () => ok(false)); r.end(); });
function lauschen(nochmal = true) {
  return new Promise((ok, nein) => {
    const fehler = async (e) => {
      if (e.code !== 'EADDRINUSE' || !nochmal) return nein(e);
      if (await antwortet()) { log('Für diesen Ordner läuft schon ein Dienst: dieser endet'); process.exit(0); }
      try { unlinkSync(ADRESSE); } catch { /* schon weg */ }
      lauschen(false).then(ok, nein);
    };
    server.once('error', fehler);
    server.listen(ADRESSE, () => { server.off('error', fehler); ok(); });
  });
}

if (PROBE) console.log('Agenten-Dienst: alle Teile geladen');
else {
  mkdirSync(ORDNER, { recursive: true });
  await lauschen();
  if (!istWin) try { chmodSync(ADRESSE, 0o600); } catch { /* bleibt wie angelegt */ }
  log(`Start, pid ${process.pid}, ${ADRESSE}`);
  // Meldet sich kein Wächter (er starb gleich nach dem Start), klingt der Dienst aus; beim Ausklingen und Warten wird jede Sekunde geprüft
  setTimeout(() => { if (!jeAngemeldet && !waechter && !ausklingen) { ausklingen = true; ausklingenSeit = Date.now(); log('Kein Wächter meldete sich: klingt aus'); pruefen(); } }, ANMELDEN_FRIST).unref();
  setInterval(pruefen, 1000).unref();
  // Hart beendet (SIGTERM direkt an den Dienst, etwa beim Abmelden vom Mac): sofort
  endeHorchen((signal) => schluss(signal));
}
