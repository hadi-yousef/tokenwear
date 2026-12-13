// Neustart, ohne dass ein Agent seinen Stand verliert: server.mjs ist der Wächter, der Web-Server (werkzeuge/web.mjs) startet neu, der Dienst der
// Werkzeuge (werkzeuge/agent-dienst.mjs) mit offenen Karten läuft weiter oder startet nur sanft neu. Alles in Probe-Ordnern auf freien Ports:
//  (a) Karte offen (frage_stellen eines Agenten von außen), Web-Server startet neu: die Karte bleibt offen, lässt sich danach beantworten, derselbe Dienst
//  (b) sanfter Neustart des Dienstes wartet, bis keine Karte mehr offen ist
//  (c) Wächter beenden (wie die App beenden): der Dienst klingt aus und endet
//  dazu: viele Anfragen während der Neustarts schlagen nicht fehl, und in einer Kopie des Projekts: geänderter Code des Dienstes wird erkannt,
//  kaputter Code von Web-Server oder Dienst lässt den alten laufen, geänderter Wächter wird gemeldet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { freierPort } from './freier-port.mjs';
import { projektKopie } from './projekt-kopie.mjs';
import { fenster, mitHuelle } from './fenster-kopf.mjs';

const hier = dirname(fileURLToPath(import.meta.url)), wurzel = join(hier, '..');
const umgebung = (port, t) => {
  mkdirSync(t, { recursive: true });
  writeFileSync(join(t, 'tokenwear.json'), JSON.stringify({ daten: join(t, 'tokenwear'), export: join(t, 'exporte') }));
  return { ...process.env, PORT: String(port), ENGINE_DATEN: join(t, 'daten'), ENGINE_AGENT_ORDNER: join(t, 'agent'), ENGINE_AUSWEIS_ORDNER: join(t, 'ausweise'),
    ENGINE_AGENTEN_WURZELN: join(t, 'claude'), ENGINE_PAPIERKORB: join(t, 'korb'), ENGINE_NICHT_OEFFNEN: '1', TOKENWEAR_EINSTELLUNGEN: join(t, 'tokenwear.json') };
};
const warte = (ms) => new Promise((ok) => setTimeout(ok, ms)), offen = [];
async function bis(bed, ms = 8000) { const a = Date.now(); while (Date.now() - a < ms) { if (await bed()) return true; await warte(25); } return false; }
const lebt = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const post = async (basis, p, o = {}) => { const r = await fetch(basis + p, { method: 'POST', headers: { ...fenster(basis), 'Content-Type': 'application/json' }, body: JSON.stringify(o) }); return { code: r.status, ...(await r.json()) }; };
const stand = async (basis) => (await fetch(`${basis}/api/app/neustart`)).json();
const karten = async (basis) => (await (await fetch(`${basis}/api/app/aktionen/letzte?zahl=1`)).json()).karten ?? [];

// App starten (Wächter = server.mjs eines Projektordners), warten bis der Web-Server antwortet und der Dienst erreichbar ist
async function engine(t, { ordner = wurzel, port } = {}) {
  port ??= await freierPort();
  const basis = `http://localhost:${port}`, srv = mitHuelle([join(ordner, 'server.mjs')], { cwd: ordner, stdio: ['ignore', 'ignore', 'pipe'], env: umgebung(port, t) });
  offen.push(srv);   // test.after beendet jeden Server, auch wenn ein Test vorher scheitert (sonst hielte er den Testlauf offen)
  let fehler = ''; srv.stderr.on('data', (d) => { fehler = (fehler + d).slice(-1500); });
  const bis20 = Date.now() + 20000;
  while (Date.now() < bis20) {
    if (srv.exitCode !== null) throw new Error(`App endete beim Start mit ${srv.exitCode}: ${fehler}`);
    try { await fetch(`${basis}/api/engine`); } catch { await warte(50); continue; }
    if (await bis(async () => { try { return !!(await stand(basis)).dienst.pid; } catch { return false; } }, 10000)) return { srv, basis, port };
    throw new Error(`Dienst ist nach 10 s nicht erreichbar: ${fehler}`);
  }
  throw new Error(`App startet nicht (20 s): ${fehler}`);
}
const beenden = async (srv) => { if (srv.exitCode !== null || srv.signalCode) return; srv.kill(); await new Promise((ok) => { srv.once('exit', ok); setTimeout(ok, 5000); }); };
// MCP-Server „engine“ wie Claude Code ihn startet; frage() stellt eine Rückfrage als Karte im Fenster und wartet auf die Antwort
function agent(t) {
  const p = spawn(process.execPath, [join(wurzel, 'werkzeuge', 'engine-mcp.mjs')], { cwd: wurzel, env: { PATH: process.env.PATH, HOME: process.env.HOME, ENGINE_AGENT_ORDNER: join(t, 'agent'), ENGINE_AUSWEIS_ORDNER: join(t, 'ausweise') }, stdio: ['pipe', 'pipe', 'ignore'] });
  offen.push(p);
  let rest = '', n = 0; const ant = new Map();
  p.stdout.setEncoding('utf8').on('data', (d) => { rest += d; let i; while ((i = rest.indexOf('\n')) >= 0) { const z = JSON.parse(rest.slice(0, i)); rest = rest.slice(i + 1); ant.get(z.id)?.(z); } });
  const rpc = (method, params = {}) => new Promise((ok) => { const id = ++n; ant.set(id, ok); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const rufe = async (name, args = {}) => { const r = await rpc('tools/call', { name, arguments: args }); const text = r.result.content[0].text; let o = null; try { o = JSON.parse(text); } catch { /* Text */ } return { fehler: r.result.isError, text, o }; };
  return { start: () => rpc('initialize', { protocolVersion: '2025-06-18', clientInfo: { name: 'claude-code' } }), rufe, ende: () => p.kill() };
}

const T = mkdtempSync(join(tmpdir(), 'neustart-'));
const lauf = (name) => join(T, name);
test.after(async () => { for (const s of offen) await beenden(s); await warte(300); rmSync(T, { recursive: true, force: true }); });

test('(a) Offene Karte übersteht den Neustart des Web-Servers und lässt sich danach beantworten; der Dienst bleibt derselbe', async () => {
  const t = lauf('a'), { basis } = await engine(t), a = agent(t);
  await bis(() => existsSync(join(t, 'ausweise')));
  await a.start();
  const vorher = await stand(basis);
  const frage = a.rufe('frage_stellen', { frage: 'Welcher Stil?', antworten: ['Flat', 'Bento'] });
  assert.ok(await bis(async () => (await karten(basis)).length === 1), 'Karte im Fenster');
  const r = await post(basis, '/api/app/neustart', {});
  assert.equal(r.ok, true, JSON.stringify(r));
  const nachher = await stand(basis);
  assert.notEqual(nachher.web.pid, vorher.web.pid, 'neuer Web-Server'); assert.equal(nachher.dienst.pid, vorher.dienst.pid, 'derselbe Dienst');
  const [k] = await karten(basis);
  assert.equal(k.frage, 'Welcher Stil?', 'die Karte ist nach dem Neustart noch offen');
  assert.equal((await post(basis, '/api/app/aktionen/antwort', { karte: k.id, antwort: 'Bento' })).code, 200, 'die Antwort geht an den wartenden Aufruf');
  assert.deepEqual((await frage).o, { ok: true, antwort: 'Bento' });
  a.ende();
});

test('(b) Sanfter Neustart des Dienstes wartet, bis keine Karte mehr offen ist', async () => {
  const t = lauf('b'), { basis } = await engine(t), a = agent(t);
  await bis(() => existsSync(join(t, 'ausweise')));
  await a.start();
  const alt = (await stand(basis)).dienst.pid;
  const frage = a.rufe('frage_stellen', { frage: 'Weiter?', antworten: ['Ja', 'Nein'] });
  assert.ok(await bis(async () => (await karten(basis)).length === 1), 'Karte offen');
  const r = await post(basis, '/api/app/neustart', { dienst: true });
  assert.equal(r.dienst.stand, 'wartet', JSON.stringify(r.dienst));
  await warte(700);
  let st = await stand(basis);
  assert.equal(st.dienst.pid, alt, 'der Dienst läuft noch'); assert.equal(st.dienst.sanft, true);
  const [k] = await karten(basis);
  await post(basis, '/api/app/aktionen/antwort', { karte: k.id, antwort: 'Ja' });
  assert.deepEqual((await frage).o, { ok: true, antwort: 'Ja' });
  assert.ok(await bis(async () => { st = await stand(basis); return st.dienst.pid && st.dienst.pid !== alt; }, 6000), 'danach startet der Dienst neu');
  assert.ok(await bis(() => !lebt(alt), 5000), 'der alte Dienst ist weg');
  assert.equal(st.dienst.sanft, false);
  a.ende();
});

test('(c) Wächter beenden (wie die App beenden): der Dienst klingt aus und endet', async () => {
  const t = lauf('c'), { srv, basis } = await engine(t);
  const dienst = (await stand(basis)).dienst.pid;
  await beenden(srv);
  assert.ok(await bis(() => !lebt(dienst), 8000), 'der Dienst endet ohne Wächter');
  assert.ok(!existsSync(join(t, 'agent', 'dienst.sock')), 'der Socket ist weg');
});

test('Viele Anfragen während fünf Neustarts des Web-Servers: keine schlägt fehl (Dauer als Diagnose)', async (k) => {
  const t = lauf('dauer'), { basis } = await engine(t);
  let gut = 0, schlecht = 0, laeuft = true;
  const feuer = (async () => { while (laeuft) { try { const r = await fetch(`${basis}/api/engine`); await r.arrayBuffer(); r.ok ? gut++ : schlecht++; } catch { schlecht++; } } })();
  const ms = [], gesamt = [];
  for (let i = 0; i < 5; i++) { const t0 = performance.now(); const r = await post(basis, '/api/app/neustart', {}); gesamt.push(Math.round(performance.now() - t0)); assert.equal(r.ok, true); ms.push(r.web.ms); await warte(200); }
  laeuft = false; await feuer;
  k.diagnostic(`Web-Neustart (Wächter: Start bis Lauschen des neuen Web-Servers) in ms: ${ms.join(', ')}; ganze Anfrage /api/app/neustart in ms: ${gesamt.join(', ')}; Anfragen dabei: ${gut} gut, ${schlecht} fehlgeschlagen`);
  assert.equal(schlecht, 0, `${schlecht} von ${gut + schlecht} Anfragen schlugen fehl`);
});

test('Kopie des Projekts: geänderter Code des Dienstes wird erkannt, kaputter Code lässt den alten Teil laufen, geänderter Wächter wird gemeldet', { timeout: 60000 }, async () => {
  const t = lauf('kopie'), p = join(t, 'projekt');
  projektKopie(wurzel, p);   // alle Dateien, die Git kennt
  const { basis } = await engine(t, { ordner: p });
  const pid = (await stand(basis)).dienst.pid;
  // Unverändert: nur der Web-Server
  assert.equal((await post(basis, '/api/app/neustart', {})).dienst.stand, 'aktuell');
  // Kaputter Web-Server: der neue startet nicht, der alte läuft weiter und antwortet
  const web = join(p, 'werkzeuge', 'web.mjs'), webAlt = readFileSync(web, 'utf8');
  writeFileSync(web, `${webAlt}\nkaputt(;\n`);
  let r = await post(basis, '/api/app/neustart', {});
  assert.equal(r.ok, false); assert.match(r.web.fehler, /endete beim Start/); assert.equal((await fetch(`${basis}/api/engine`)).status, 200, 'der alte Web-Server antwortet');
  writeFileSync(web, webAlt);
  // Kaputter Dienst: der Probelauf scheitert, der alte Dienst läuft weiter
  const dienst = join(p, 'werkzeuge', 'aktionen-dienst.mjs'), dienstAlt = readFileSync(dienst, 'utf8');
  writeFileSync(dienst, `${dienstAlt}\nexport const kaputt = ;\n`);
  r = await post(basis, '/api/app/neustart', {});
  assert.equal(r.dienst.stand, 'fehler', JSON.stringify(r.dienst)); assert.equal((await stand(basis)).dienst.pid, pid, 'der alte Dienst läuft weiter');
  assert.equal((await fetch(`${basis}/api/app/aktionen/letzte?zahl=1`)).status, 200, 'der alte Dienst antwortet');
  // Geänderter Dienst (eine Zeile mehr): erkannt, startet sanft neu
  writeFileSync(dienst, `${dienstAlt}\n// geändert für die Prüfung\n`);
  assert.equal((await stand(basis)).dienst.aktuell, false, 'Stand: Code geändert');
  r = await post(basis, '/api/app/neustart', {});
  assert.equal(r.dienst.stand, 'startet neu', JSON.stringify(r.dienst)); assert.equal(r.dienst.grund, 'Code geändert');
  assert.ok(await bis(async () => { const s = await stand(basis); return s.dienst.pid && s.dienst.pid !== pid && s.dienst.aktuell; }, 8000), 'neuer Dienst mit aktuellem Code');
  // Geänderter Wächter: wird gemeldet
  appendFileSync(join(p, 'server.mjs'), '\n// geändert für die Prüfung\n');
  r = await post(basis, '/api/app/neustart', {});
  assert.equal(r.ok, true); assert.equal(r.waechter.geaendert, true); assert.equal((await stand(basis)).waechter.aktuell, false);
});

test('Fremde Seite darf nicht neu starten; Befehl werkzeuge/neustart.mjs', async () => {
  const t = lauf('fremd'), { basis, port } = await engine(t);
  const r = await fetch(`${basis}/api/app/neustart`, { method: 'POST', headers: { Origin: 'https://fremd.example', 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(r.status, 403);
  const befehl = (...a) => new Promise((ok) => { const k = spawn(process.execPath, [join(wurzel, 'werkzeuge', 'neustart.mjs'), ...(a.includes('--port') ? [] : ['--port', String(port)]), ...a], { stdio: ['ignore', 'pipe', 'pipe'] }); let aus = ''; k.stdout.on('data', (d) => { aus += d; }); k.on('close', (code) => ok({ code, aus })); });
  let b = await befehl();
  assert.equal(b.code, 0, b.aus); assert.match(b.aus, /Web-Server neu gestartet in \d+ ms/); assert.match(b.aus, /Code unverändert/);
  b = await befehl('--stand');
  assert.equal(b.code, 0); assert.match(b.aus, /Dienst: pid \d+, Code aktuell/);
  b = await befehl('--dienst');
  assert.equal(b.code, 0, b.aus); assert.match(b.aus, /Neustart verlangt, .*: startet jetzt neu/);
  const leer = await freierPort();
  b = await befehl('--port', String(leer));
  assert.equal(b.code, 1); assert.match(b.aus, /läuft keine/);
});
