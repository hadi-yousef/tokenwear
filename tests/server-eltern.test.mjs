// Wächter ohne App: (1) Die Mac-App gibt ihre Prozessnummer mit (ENGINE_ELTERN). Endet sie ohne SIGTERM, endet die App von selbst.
// (2) Ein Probe-Server (eigener PORT, ohne App) endet nach ENGINE_PROBE_RUHE_MS ohne Anfrage; solange Anfragen kommen, bleibt er. Alles in Probe-Ordnern.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { connect } from 'node:net';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { freierPort } from './freier-port.mjs';
import { projektKopie } from './projekt-kopie.mjs';
import { probenServerStarten, serverBeenden } from './server-ende.mjs';
import { fenster, mitHuelle } from './fenster-kopf.mjs';

const hier = dirname(fileURLToPath(import.meta.url)), wurzel = join(hier, '..');
const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function bis(bed, ms = 8000) { const a = Date.now(); while (Date.now() - a < ms) { if (await bed()) return true; await warte(50); } return false; }
const lebt = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const tmps = [], kinder = [];
test.after(async () => {
  for (const k of kinder) await serverBeenden(k);
  // Der Wächter reagiert auf das Ende der Probe-App. Eine gespeicherte PID kann inzwischen neu vergeben sein.
  for (const pid of WAECHTER) assert.ok(await bis(() => !lebt(pid), 10000), 'Wächter nach Ende der Probe-App beendet');
  for (const t of tmps) rmSync(t, { recursive: true, force: true });
});
const WAECHTER = new Set();
function umgebung(t, port, mehr = {}) {
  return { ...process.env, PORT: String(port), ENGINE_DATEN: join(t, 'daten'), ENGINE_AGENT_ORDNER: join(t, 'agent'), ENGINE_AUSWEIS_ORDNER: join(t, 'ausweise'),
    ENGINE_AGENTEN_WURZELN: join(t, 'c'), ENGINE_PAPIERKORB: join(t, 'korb'), ENGINE_NICHT_OEFFNEN: '1', ...mehr };
}
// node:http mit neuer Verbindung je Anfrage, nicht fetch: fetch (undici) schickt Folgeanfragen über eine alte Verbindung teils erst Sekunden später
// (docs/BUGS.md „Node-fetch wartet …“), dann sähe der Probe-Server länger keine Anfrage, als der Test glaubt
const antwortet = (basis) => new Promise((ok) => { const r = request(`${basis}/api/engine`, { agent: false, timeout: 3000 }, (a) => { a.resume(); a.on('end', () => ok(a.statusCode === 200)); }); r.on('timeout', () => r.destroy()); r.on('error', () => ok(false)); r.end(); });

test('(1) App weg ohne SIGTERM: die App endet von selbst', { timeout: 30000 }, async () => {
  const t = mkdtempSync(join(tmpdir(), 'eltern-')); tmps.push(t);
  const port = await freierPort(), basis = `http://localhost:${port}`, pidDatei = join(t, 'waechter.pid');
  // „App“: startet server.mjs mit ihrer eigenen Prozessnummer und schreibt die des Wächters auf, wie app/Sources/Engine/main.swift
  const app = spawn(process.execPath, ['-e', `
    const { spawn } = require('node:child_process'), { writeFileSync } = require('node:fs');
    const k = spawn(process.execPath, [${JSON.stringify(join(wurzel, 'server.mjs'))}], { cwd: ${JSON.stringify(wurzel)}, stdio: 'ignore', env: { ...JSON.parse(process.env.UMG), ENGINE_ELTERN: String(process.pid) } });
    writeFileSync(${JSON.stringify(pidDatei)}, String(k.pid)); setInterval(() => {}, 1000);`], { stdio: 'ignore', env: { ...process.env, UMG: JSON.stringify(umgebung(t, port)) } });
  kinder.push(app);
  assert.ok(await bis(() => existsSync(pidDatei) && antwortet(basis), 10000), 'Engine läuft');
  const waechter = Number(readFileSync(pidDatei, 'utf8')); WAECHTER.add(waechter);
  // Mit der App ist es kein Probe-Server; eigene Dienste dürfen auf echten Daten arbeiten
  assert.equal((await (await fetch(`${basis}/api/engine`)).json()).probe, undefined, 'mit App: kein ENGINE_PROBE');
  await warte(2500); assert.ok(lebt(waechter) && await antwortet(basis), 'mit App läuft die Engine weiter');
  app.kill('SIGKILL');   // App stürzt ab: kein SIGTERM an den Server
  assert.ok(await bis(() => !lebt(waechter), 10000), 'der Wächter endet von selbst');
  WAECHTER.delete(waechter);
  assert.equal(await antwortet(basis), false, 'der Web-Server ist weg');
});

test('(2) Probe-Server ohne App: bleibt, solange Anfragen kommen, und endet nach der Ruhe-Grenze ohne Anfrage', { timeout: 30000 }, async () => {
  const t = mkdtempSync(join(tmpdir(), 'probe-ruhe-')); tmps.push(t);
  const port = await freierPort(), basis = `http://localhost:${port}`;
  const k = mitHuelle([join(wurzel, 'server.mjs')], { cwd: wurzel, stdio: 'ignore', env: umgebung(t, port, { ENGINE_PROBE_RUHE_MS: '1500' }) }); kinder.push(k);
  assert.ok(await bis(() => antwortet(basis), 10000), 'Probe-Server läuft');
  let letzte = 0;
  for (let i = 0; i < 10; i++) { assert.ok(await antwortet(basis), `Anfrage ${i + 1}: noch da`); letzte = Date.now(); await warte(300); }   // 3 s mit Anfragen, doppelt so lang wie die Grenze
  assert.ok(await bis(() => k.exitCode !== null || k.signalCode !== null, 10000), 'ohne Anfragen endet er');
  // ab der letzten Antwort gemessen: Wer erst 300 ms danach zu zählen begann, durfte schon bei
  // 1.200 ms (Grenze 1.500 − 300) enden und war je nach Lage des Prüftakts (375 ms) rot, obwohl der Server nach der Grenze endete
  const ms = Date.now() - letzte; assert.ok(ms >= 1400, `nicht vor der Grenze (${ms} ms nach der letzten Anfrage)`);
  assert.equal(await antwortet(basis), false);
});

test('(2b) Probe-Server sagen es ihren Kindern: ENGINE_PROBE=1 für eigene Dienste der Engine', { timeout: 30000 }, async () => {
  const t = mkdtempSync(join(tmpdir(), 'probe-zeichen-')); tmps.push(t);
  const port = await freierPort(), basis = `http://localhost:${port}`;
  const beenden = probenServerStarten(join(wurzel, 'server.mjs'), { cwd: wurzel, env: { ...umgebung(t, port), ENGINE_PROBE: '' } });
  let dienst;
  try {
    assert.ok(await bis(() => antwortet(basis), 10000), 'Probe-Server läuft');
    assert.equal((await (await fetch(`${basis}/api/engine`)).json()).probe, true, 'Web-Server weiß es');
    assert.ok(await bis(async () => {
      ({ dienst } = await (await fetch(`${basis}/api/app/neustart`)).json());
      return dienst.pid && dienst.waechter === 1;
    }), 'eigener Agenten-Dienst ist angemeldet');
  } finally { await beenden(); }
  assert.equal(lebt(dienst.pid), false, 'Dienst gibt das Arbeitsverzeichnis der Kopie frei');
});

test('(3) Auf dem Port aus engine.json (wie npm start) gilt keine Ruhe-Grenze', { timeout: 30000 }, async () => {
  // Kopie des Projekts, deren engine.json den freien Port als Vorgabe hat (Port 3400 der echten Engine bleibt unberührt)
  const t = mkdtempSync(join(tmpdir(), 'probe-vorgabe-')); tmps.push(t);
  const port = await freierPort(), basis = `http://localhost:${port}`, p = join(t, 'projekt');
  projektKopie(wurzel, p);   // alle Dateien, die Git kennt
  writeFileSync(join(p, 'engine.json'), JSON.stringify({ ...JSON.parse(readFileSync(join(wurzel, 'engine.json'), 'utf8')), port, bereiche: [] }));
  const k = mitHuelle([join(p, 'server.mjs')], { cwd: p, stdio: 'ignore', env: umgebung(t, port, { ENGINE_PROBE_RUHE_MS: '800' }) }); kinder.push(k);
  assert.ok(await bis(() => antwortet(basis), 10000), 'läuft');
  await warte(2500);   // dreimal so lang wie die Grenze, ohne Anfrage
  assert.equal(k.exitCode, null, 'läuft weiter'); assert.ok(await antwortet(basis));
});

test('(4) Ausdrückliche Ruhe-Grenze auf dem Vorgabe-Port, mit offener Verbindung', { timeout: 60000 }, async () => {
  const t = mkdtempSync(join(tmpdir(), 'ruhe-explizit-')); tmps.push(t);
  const port = await freierPort(), basis = `http://localhost:${port}`, p = join(t, 'projekt');
  projektKopie(wurzel, p);   // alle Dateien, die Git kennt
  writeFileSync(join(p, 'engine.json'), JSON.stringify({ ...JSON.parse(readFileSync(join(wurzel, 'engine.json'), 'utf8')), port, bereiche: [] }));
  const k = mitHuelle([join(p, 'server.mjs')], { cwd: p, stdio: 'ignore', env: umgebung(t, port, { ENGINE_RUHE_MS: '3000' }) }); kinder.push(k);   // 3 s statt 0,8 s: unter Last verging zwischen erster Antwort und Verbindung mehr als 0,8 s, der Server endete planmäßig (ECONNREFUSED)
  // 30 s: unter Last (npm test baut parallel vier frische Engines) brauchte der kopierte Server länger als 10 s
  assert.ok(await bis(() => antwortet(basis), 30000), 'Kopie des Servers antwortet');
  const socket = connect({ host: '127.0.0.1', port });
  try { await new Promise((ok, nein) => { socket.once('connect', ok); socket.once('error', nein); }); await warte(4500); assert.ok(await antwortet(basis), 'offene Verbindung hält den Server über die Ruhe-Grenze hinaus am Leben'); }
  finally { socket.destroy(); }
  assert.ok(await bis(() => k.exitCode !== null || k.signalCode !== null, 20000), 'nach Schließen und Ruhe endet er auch auf dem Vorgabe-Port');
});
