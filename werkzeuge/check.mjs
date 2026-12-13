// Pflichtprüfung vor jedem Commit (npm run check). Muss grün sein, sonst wird nicht committet. Prüft:
//  1. Syntax aller Skripte (Server, Werkzeuge, Oberfläche, Tests)
//  2. engine.json: Name, Bereiche, zu jedem Bereich gibt es public/bereiche/<id>.js und sein Symbol in public/symbole.js
//  2b. Werkzeuge: Jeder Weg des Servers ist ein Werkzeug oder steht mit Grund in engine.json → aktionen.keinWerkzeug (wegeAbdeckung in
//     werkzeuge/check-regeln.mjs; dazu notiert der Web-Server in Probelauf und Tests jeden Weg, der etwas tat und im Verzeichnis fehlt:
//     ENGINE_WEGE_PROTOKOLL). Einträge in aktionen.eigene müssen gültig sein (werkzeuge/aktionen.mjs).
//  2c. Befehle: Jedes Skript in werkzeuge/, das ein Agent laut README.md oder AGENTS.md ruft, ist ein Werkzeug (befehl) oder steht mit Grund in
//     aktionen.keinWerkzeug (befehleAbdeckung in werkzeuge/check-regeln.mjs).
//  3. Regel „Systemaufrufe nur in werkzeuge/plattform.mjs“ (open, ps, pkill, osascript, feste /Applications-Pfade …)
//  4. Probelauf: Server auf freiem Port mit eigenen Testordnern starten, Schnittstellen abfragen, fremde Herkunft muss abgewiesen werden
//  5. Tests in tests/ (node --test, ohne geerbtes NODE_TEST_CONTEXT). Mindestens ein Test muss bestehen. Übersprungene Tests (ohne Chrome …)
//     stehen mit Zahl und Namen in der Ausgabe; rot werden sie nur mit engine.json → pflicht.uebersprungenRot: true (werkzeuge/check-tests.mjs)
//  6. Geratene Zahlen: Texte wie „ca. 5 s“ oder „rund 2 GB“ in public/bereiche/*.js und werkzeuge/*.mjs sind ein Fehler; jede Zahl zu Zeit,
//     Dauer, Größe oder Kosten braucht eine Messung oder eine Rechnung. Kommentare zählen nicht.
//  7. Die Mac-Hülle übersetzt (swiftc -typecheck über app/Sources/Engine/*.swift; ohne swiftc oder Hülle übersprungen);
//     7b. das Bau-Skript app/bauen.sh läuft (sh -n und Probelauf mit Ersatz-Programmen in einer Temp-Kopie, ohne Bau)
//  8. Eigene Prüfung, wenn es sie gibt: werkzeuge/export/sauber.mjs (nur im privaten Arbeitsordner)
// Bei Rot liegt die ganze Ausgabe (auch der Tests) in ausgabe/check-letzter-fehler.log: Ein roter Lauf lässt sich oft nicht wiederholen.
// Rechnerlast: Zu Beginn und bei Rot steht das 1-Minuten-Mittel aus os.loadavg() mit der Zahl der Kerne und der Testdateien zugleich im Protokoll.
import { anlegen, auswerten } from './wege-protokoll.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, loadavg, tmpdir } from 'node:os';
import { join } from 'node:path';
import { ende } from './beenden.mjs';
import { WURZEL } from './stand.mjs';
import { testAuswerten, testUmgebung } from './check-tests.mjs';
import { bauSkriptProbe, befehleAbdeckung, huelleUebersetzt, systemVerstoss, wegeAbdeckung } from './check-regeln.mjs';
import { aktionen } from './aktionen.mjs';
import { probeUmgebung, pflichtTestDateien } from './check-erweiterungen.mjs';
import { pruefAufruf, serverBeenden } from '../tests/server-ende.mjs';
import { freierPort } from '../tests/freier-port.mjs';

let fehler = 0; const protokoll = [];
const ok = (t) => { protokoll.push(`✓ ${t}`); console.log(`✓ ${t}`); }, schlecht = (t) => { fehler++; protokoll.push(`✗ ${t}`); console.log(`✗ ${t}`); };
// Testdateien zugleich: ENGINE_TEST_PARALLEL zuerst, sonst die Hälfte der Kerne, aufgerundet. Node nimmt ohne Angabe Kerne − 1, und jede Testdatei
// startet mehrere Prozesse (Wächter, Web-Server, Dienst, Chrome). Gemessen an einem Rechner mit 15 Kernen: 8 zugleich gleich schnell wie Node, mit
// niedrigerem 1-Minuten-Mittel; 5 zugleich 31 % langsamer, 3 zugleich doppelt so lang. Andere Zahlen von Kernen sind nicht gemessen.
const KERNE = availableParallelism(), VORGABE_PARALLEL = Math.max(1, Math.ceil(KERNE / 2));
const PARALLEL = Number(process.env.ENGINE_TEST_PARALLEL) > 0 ? Math.floor(Number(process.env.ENGINE_TEST_PARALLEL)) : VORGABE_PARALLEL;
const PARALLEL_QUELLE = Number(process.env.ENGINE_TEST_PARALLEL) > 0 ? 'ENGINE_TEST_PARALLEL' : 'Hälfte der Kerne';
const last = () => `Rechnerlast (1-Minuten-Mittel): ${process.platform === 'win32' ? 'nicht gemessen (Windows)' : loadavg()[0].toFixed(2)}, ${KERNE} Kerne, ${PARALLEL} Testdateien zugleich (${PARALLEL_QUELLE})`;
const info = (t) => { protokoll.push(`ℹ ${t}`); console.log(`ℹ ${t}`); };
info(`${last()} beim Start`);
const dateien = (d, re) => (existsSync(join(WURZEL, d)) ? readdirSync(join(WURZEL, d)).filter((f) => re.test(f)).map((f) => join(d, f)) : []);

// 1. Syntax
const skripte = ['server.mjs', ...dateien('werkzeuge', /\.mjs$/), ...dateien('werkzeuge/tokenwear', /\.mjs$/), ...dateien('werkzeuge/export', /\.mjs$/), ...dateien('app', /\.mjs$/), ...dateien('windows', /\.mjs$/), ...dateien('public', /\.js$/), ...dateien('public/bereiche', /\.js$/), ...dateien('public/tokenwear', /\.js$/), ...dateien('public/ke', /\.js$/), ...dateien('tests', /\.mjs$/)];
const kaputt = skripte.filter((f) => spawnSync(process.execPath, ['--check', join(WURZEL, f)], { encoding: 'utf8' }).status !== 0);
kaputt.length ? schlecht(`Syntax: ${kaputt.join(', ')}`) : ok(`Syntax: ${skripte.length} Skripte`);

// 2. engine.json
let e;
try {
  e = JSON.parse(readFileSync(join(WURZEL, 'engine.json'), 'utf8'));
  const fehlt = (e.bereiche ?? []).filter((b) => !existsSync(join(WURZEL, 'public', 'bereiche', `${b.id}.js`))).map((b) => b.id);
  const symbole = readFileSync(join(WURZEL, 'public', 'symbole.js'), 'utf8'), ohneSymbol = (e.bereiche ?? []).filter((b) => !symbole.includes(`"${b.symbol}":`)).map((b) => `${b.id} (${b.symbol})`);
  if (!e.name || !e.bereiche?.length) schlecht('engine.json: name und bereiche fehlen');
  else if (fehlt.length) schlecht(`engine.json: Bereich ohne Datei: ${fehlt.join(', ')}`);
  else if (ohneSymbol.length) schlecht(`engine.json: Symbol fehlt in public/symbole.js: ${ohneSymbol.join(', ')}`);
  else ok(`engine.json: ${e.bereiche.length} Bereiche`);
} catch (x) { schlecht(`engine.json: ${x.message}`); }

// 2b. Werkzeuge: jeder Weg ein Werkzeug oder mit Grund ohne
try {
  const V = aktionen(WURZEL), luecken = wegeAbdeckung(WURZEL, V, { ordner: Array.isArray(e?.pflicht?.wegeOrdner) ? e.pflicht.wegeOrdner : [] });
  if (V.fehler.length) schlecht(`engine.json → aktionen: ${V.fehler.join('; ')}`);
  else if (luecken.length) schlecht(`Wege ohne Werkzeug (engine.json → aktionen.eigene) und ohne Grund (aktionen.keinWerkzeug): ${luecken.map((l) => `${l.weg} (${l.datei})`).join(', ')}`);
  else ok(`Werkzeuge: ${V.angebot.length} für Agenten, jeder Weg im Verzeichnis`);
  // 2c: Befehle, die ein Agent laut Anleitung ruft
  const befehle = befehleAbdeckung(WURZEL, V);
  befehle.length ? schlecht(`Befehle aus der Anleitung ohne Werkzeug (aktionen.eigene mit befehl) und ohne Grund (aktionen.keinWerkzeug mit befehl): ${befehle.map((b) => `${b.skript} (${b.datei})`).join(', ')}`)
    : ok(`Werkzeuge: jeder Befehl aus der Anleitung ist ein Werkzeug oder mit Grund ohne`);
} catch (x) { schlecht(`Werkzeuge: ${x.message}`); }

// 3. Systemaufrufe nur in plattform.mjs (Muster in werkzeuge/check-regeln.mjs, mit Test)
const verstoss = skripte.filter((f) => systemVerstoss(f, readFileSync(join(WURZEL, f), 'utf8')));
verstoss.length ? schlecht(`Systemaufrufe außerhalb von plattform.mjs: ${verstoss.join(', ')}`) : ok('Systemaufrufe nur in plattform.mjs');

// 4. Probelauf des Servers mit eigenen Testordnern (nichts Echtes wird berührt; jeder Datenort ist umgelenkt, auch die Einstellungen von Tokenwear)
if (!e) abschluss();
const pflicht = e.pflicht ?? {};
const tmp = mkdtempSync(join(tmpdir(), 'engine-check-'));
const wegeOrdner = mkdtempSync(join(tmpdir(), 'engine-check-wege-'));
const WEGE_DATEI = join(wegeOrdner, 'wege.txt');   // Wege, die im Probelauf und in den Tests etwas taten und im Verzeichnis fehlen (2b)
const port = await freierPort();   // Port vom System, wie in den Tests: gleichzeitige Prüfungen treffen sich nie
const einstellungen = join(tmp, 'einstellungen.json');
writeFileSync(einstellungen, JSON.stringify({ daten: join(tmp, 'tokenwear-daten'), export: join(tmp, 'exporte') }));
let env, testDateien;
try {
  anlegen(WEGE_DATEI);
  testDateien = pflichtTestDateien(WURZEL, pflicht.testOrdner);
  env = { ...probeUmgebung(tmp, port, WURZEL, pflicht.probeUmgebung, pflicht.probeNamen), TOKENWEAR_EINSTELLUNGEN: einstellungen };
} catch (x) {
  rmSync(tmp, { recursive: true, force: true });
  rmSync(wegeOrdner, { recursive: true, force: true });
  schlecht(`Probelauf vorbereiten: ${x.message}`);
  abschluss();
}
const s = spawn(process.execPath, [join(WURZEL, 'server.mjs')], { cwd: WURZEL, env: { ...process.env, ...env, ENGINE_WEGE_PROTOKOLL: WEGE_DATEI }, stdio: ['ignore', 'pipe', 'pipe'] });
try {
  const basis = `http://localhost:${port}`;
  for (let i = 0; i < 50; i++) { try { await fetch(`${basis}/api/engine`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const pruefe = async (pfad, bed, was, opt) => { try { const r = await fetch(basis + pfad, opt); (await bed(r)) ? ok(was) : schlecht(`${was} (HTTP ${r.status})`); } catch (x) { schlecht(`${was}: ${x.message}`); } };
  const fremd = (body = '{}') => ({ method: 'POST', headers: { Origin: 'https://fremd.example', 'Content-Type': 'application/json' }, body });
  await pruefe('/api/engine', async (r) => r.ok && (await r.json()).bereiche?.length > 0, 'Schnittstelle /api/engine');
  await pruefe('/app/', async (r) => r.ok && (await r.text()).includes('engine.js'), 'Oberfläche /app/');
  await pruefe('/api/app/tokenwear/zustand', async (r) => { const d = await r.json(); return r.ok && Array.isArray(d.garnituren) && Array.isArray(d.bilder) && !!d.version?.name; }, 'Zustand der App (Garnituren, Bilder, Version)');
  await pruefe('/api/app/aktionen/letzte?zahl=1', async (r) => r.ok && Array.isArray((await r.json()).aktionen), 'Werkzeuge live (letzte Aktionen)');
  await pruefe('/api/app/tokenwear/garnitur', async (r) => r.status === 403, 'fremde Seite darf keine Garnitur sichern', fremd('{"name":"x"}'));
  await pruefe('/api/app/aktionen/antwort', async (r) => r.status === 403, 'fremde Seite darf keine Karte beantworten', fremd());
  await pruefe('/api/app/neustart', async (r) => r.status === 403, 'fremde Seite darf nicht neu starten', fremd());
  await pruefe('/app/..%2Fengine.json', async (r) => r.status === 404, 'Dateiserver bleibt in public/');
  const mitTab = existsSync(join(WURZEL, 'public', 'favicon.png'));   // ohne Datei: 204, der Browser-Tab zeigt sein Standard-Symbol
  await pruefe('/app/favicon.png', async (r) => (mitTab ? r.status === 200 && r.headers.get('content-type') === 'image/png' : r.status === 204), mitTab ? 'Symbol der Seite (favicon.png)' : 'Symbol der Seite: keins, Standard-Symbol des Browsers (204 statt 404)');
  await pruefe('/app/ke/spalten-ziehen.js', async (r) => r.ok && (await r.text()).includes('export function spaltenGriff'), 'Spalten ziehen (engine.js lädt es, ohne die Datei startet die Oberfläche nicht)');
} finally { await serverBeenden(s); rmSync(tmp, { recursive: true, force: true }); }

// 5. Tests
{
  if (!testDateien.length) schlecht('Tests: keine Datei tests/*.test.mjs gefunden, nichts geprüft');
  else {
    // ohne NODE_TEST_CONTEXT: Sonst erkennt Node den Lauf als verschachtelt, überspringt alle Dateien und endet trotzdem mit 0; Reporter fest, damit die Zahlen lesbar sind
    // Höchstens PARALLEL Testdateien zugleich (oben: ENGINE_TEST_PARALLEL oder die Hälfte der Kerne)
    const parallel = [`--test-concurrency=${PARALLEL}`];
    const lauf = pruefAufruf(['--test', ...parallel, '--test-reporter=spec', ...testDateien], { ...testUmgebung(), ENGINE_WEGE_PROTOKOLL: WEGE_DATEI });
    const t = spawnSync(lauf.programm, lauf.argumente, { encoding: 'utf8', cwd: WURZEL, env: lauf.env });
    if (t.status !== 0) protokoll.push('── ganze Ausgabe der Tests ──', t.stdout, t.stderr);
    if (t.status !== 0) schlecht(`Tests:\n${(t.stdout + t.stderr).split('\n').filter((l) => /not ok|✖|Error|fail/i.test(l)).slice(0, 12).join('\n')}`);
    else { const a = testAuswerten(t.stdout, { uebersprungenRot: pflicht.uebersprungenRot === true, wurzel: WURZEL, umgebungen: pflicht.umgebungen }); if (a.rot) protokoll.push('── ganze Ausgabe der Tests ──', t.stdout, t.stderr); a.rot ? schlecht(a.text) : ok(a.text);
      // Hinweise aus den Tests auch bei Grün, höchstens 20
      for (const h of a.hinweise.slice(0, 20)) { protokoll.push(`ℹ Hinweis aus den Tests: ${h}`); console.log(`ℹ Hinweis aus den Tests: ${h}`); }
      if (a.hinweise.length > 20) console.log(`ℹ … ${a.hinweise.length - 20} weitere Hinweise`); }
  }
}

// 2b, zweiter Teil: Wege, die im Probelauf oder in einem Test etwas taten und im Verzeichnis fehlen
try {
  const wege = auswerten(WEGE_DATEI);
  wege.length ? schlecht(`Wege, die in Probelauf oder Tests etwas taten, aber weder Werkzeug noch in aktionen.keinWerkzeug sind: ${wege.slice(0, 12).join(', ')}`) : ok('Werkzeuge: kein Weg in Probelauf und Tests außerhalb des Verzeichnisses');
} catch (x) {
  schlecht(`Wegeprüfung fehlgeschlagen: ${x.message}`);
} finally {
  rmSync(wegeOrdner, { recursive: true, force: true });
}

// 6. Geratene Zahlen: „ca. 5 s“, „etwa 2 GB“, „rund 3 $“ in Texten der Oberfläche und der Werkzeuge. Kommentare zählen nicht.
//    Wer eine Zahl braucht, misst sie oder rechnet sie aus Messwerten; sonst steht dort „nicht gemessen“.
const GERATEN = /(?<![\wäöüß])(?:ca\.|etwa|ungefähr|rund)\s+\d+(?:[.,]\d+)?\s*(?:s|min|Minuten|Sekunden|MB|GB|\$)(?![\wäöüß])/g;
const geratenIn = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (b) => b.replace(/[^\n]/g, ' ')).split('\n').map((z, i) => [i + 1, z.replace(/(^|\s)\/\/.*$/, '$1')]).filter(([, z]) => (z.match(GERATEN) ?? []).length).map(([i, z]) => `${i}: ${(z.match(GERATEN) ?? [])[0]}`);
{
  const funde = [...dateien('public/bereiche', /\.js$/), ...dateien('werkzeuge', /\.mjs$/)].filter((f) => !f.endsWith('check.mjs')).flatMap((f) => geratenIn(readFileSync(join(WURZEL, f), 'utf8')).map((x) => `${f}:${x}`));
  funde.length ? schlecht(`Geratene Zahlen in Texten (messen oder aus Messungen rechnen): ${funde.slice(0, 8).join(', ')}`) : ok('Keine geratenen Zahlen in Oberfläche und Werkzeugen');
}

// 7. Die Mac-Hülle übersetzt (swiftc -typecheck): Swift-Fehler fielen sonst erst beim Bau der App auf
{ const h = huelleUebersetzt(WURZEL); h.ok ? ok(h.text) : schlecht(h.text); }
// 7b. Das Bau-Skript der Mac-App läuft (Syntax und Probelauf mit Ersatz-Programmen, ohne Bau)
{ const b = bauSkriptProbe(WURZEL); b.ok ? ok(b.text) : schlecht(b.text); }
// 8. Eigene Prüfung des Arbeitsordners (werkzeuge/export/sauber.mjs): fehlt die Datei, gibt es nichts zu prüfen
if (existsSync(join(WURZEL, 'werkzeuge', 'export', 'sauber.mjs'))) {
  const r = spawnSync(process.execPath, [join(WURZEL, 'werkzeuge', 'export', 'sauber.mjs')], { cwd: WURZEL, encoding: 'utf8' });
  r.status === 0 ? ok(r.stdout.trim().split('\n').at(-1) || 'Eigene Prüfung grün') : schlecht(`Eigene Prüfung (werkzeuge/export/sauber.mjs):\n${(r.stdout + r.stderr).trim().split('\n').slice(0, 20).join('\n')}`);
}

function abschluss() {
  if (fehler) info(`${last()} bei Rot`);
  if (fehler) { try { mkdirSync(join(WURZEL, 'ausgabe'), { recursive: true }); writeFileSync(join(WURZEL, 'ausgabe', 'check-letzter-fehler.log'), `${new Date().toISOString()}\n${protokoll.join('\n')}\n`); console.log('Ganze Ausgabe: ausgabe/check-letzter-fehler.log'); } catch { /* nur zur Hilfe */ } }
  console.log(fehler ? `\n${fehler} Fehler – nicht committen.` : '\nAlles grün.');
  ende(fehler ? 1 : 0);
}
abschluss();
