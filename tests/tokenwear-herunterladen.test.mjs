// Update laden (werkzeuge/tokenwear/version.mjs, herunterladen): kommt das Paket heil an, und was passiert, wenn mittendrin etwas schiefgeht?
// fetch ist ersetzt, es geht nichts ins Netz. Jeder Fall löscht danach sofort den Ordner, wie aktualisieren() es tut: Meldet sich die Datei dann noch,
// stürzt der Testlauf ab (früher starb so der ganze Dienst).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { herunterladen } from '../werkzeuge/tokenwear/version.mjs';

const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
const stuecke = (daten, groesse, ende = null) => new ReadableStream({
  start() { this.ab = 0; },
  pull(c) {
    if (this.ab < daten.length) { c.enqueue(new Uint8Array(daten.subarray(this.ab, this.ab += groesse))); return; }
    if (ende) c.error(ende); else c.close();
  },
});
async function mit(t, koerper, aktion) {
  const ort = mkdtempSync(join(tmpdir(), 'tokenwear-laden-')), echt = globalThis.fetch, warnungen = [];
  const merken = (w) => warnungen.push(w.name); process.on('warning', merken);
  t.after(() => { globalThis.fetch = echt; process.off('warning', merken); rmSync(ort, { recursive: true, force: true }); });
  globalThis.fetch = async () => Object.defineProperty(new Response(koerper, { status: koerper ? 200 : 204 }), 'url', { value: 'https://probe.invalid/paket.zip' });
  await aktion(join(ort, 'paket.zip'), ort);
  rmSync(ort, { recursive: true, force: true });
  await warte(60);
  assert.deepEqual(warnungen, [], 'keine Warnung von Node, etwa über zu viele Zuhörer');
}
const laden = (ziel, grenze) => herunterladen('https://probe.invalid/paket.zip', ziel, grenze, 5000, 'Paket');

test('ein großes Paket in kleinen Stücken kommt vollständig an', async (t) => {
  const daten = randomBytes(3_000_000);
  await mit(t, stuecke(daten, 4096), async (ziel) => { await laden(ziel, daten.length); assert.ok(readFileSync(ziel).equals(daten)); });
});
test('größer als angekündigt: abgelehnt, auch schon beim ersten Stück', async (t) => {
  await mit(t, stuecke(randomBytes(200_000), 65536), (ziel) => assert.rejects(laden(ziel, 1000), { code: 'pruefung', message: /überschreitet die Angabe/ }));
  await mit(t, stuecke(randomBytes(200_000), 65536), (ziel) => assert.rejects(laden(ziel, 150_000), { code: 'pruefung' }));
});
test('leere Antwort: abgelehnt, ohne eine Datei anzulegen', async (t) => {
  await mit(t, null, async (ziel) => { await assert.rejects(laden(ziel, 1000), { code: 'quelle', message: /leere Antwort/ }); assert.equal(existsSync(ziel), false); });
});
test('Verbindung bricht ab: Netzfehler, nicht Plattenfehler', async (t) => {
  await mit(t, stuecke(randomBytes(300_000), 4096, Object.assign(new Error('weg'), { code: 'ECONNRESET' })), (ziel) => assert.rejects(laden(ziel, 1e6), { code: 'quelle', message: /ECONNRESET/ }));
});
test('Datei lässt sich nicht anlegen: Plattenfehler mit Grund', async (t) => {
  await mit(t, stuecke(randomBytes(300_000), 4096), (ziel, ort) => assert.rejects(laden(join(ort, 'fehlt', 'paket.zip'), 1e6), { code: 'speicher', message: /ENOENT/ }));
});
// Volle Platte, nachgestellt mit einer Obergrenze je Datei (ulimit -f, 512-Byte-Blöcke) in einem eigenen Prozess
test('Platte wird beim Schreiben voll: sauberer Fehler, der Prozess lebt weiter', { skip: process.platform === 'win32' && 'ulimit gibt es dort nicht' }, () => {
  const skript = `
    process.on('SIGXFSZ', () => {});
    const { herunterladen } = await import(${JSON.stringify(new URL('../werkzeuge/tokenwear/version.mjs', import.meta.url).href)});
    const { mkdtempSync, rmSync } = await import('node:fs'); const ort = mkdtempSync(${JSON.stringify(join(tmpdir(), 'tokenwear-voll-'))});
    let n = 0; const strom = new ReadableStream({ async pull(c) { if (n++ < 200) c.enqueue(new Uint8Array(4096)); else c.close(); } });
    globalThis.fetch = async () => Object.defineProperty(new Response(strom), 'url', { value: 'https://probe.invalid/x' });
    let code = 'nichts'; try { await herunterladen('https://probe.invalid/x', ort + '/paket.zip', 1e6, 5000, 'Paket'); } catch (e) { code = e.code + ' ' + e.message; }
    rmSync(ort, { recursive: true, force: true }); await new Promise((ok) => setTimeout(ok, 60)); console.log(code);`;
  const r = spawnSync('/bin/sh', ['-c', 'ulimit -f 100; exec "$0" --input-type=module -e "$1"', process.execPath, skript], { encoding: 'utf8', timeout: 20000 });
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /^speicher .*EFBIG/);
});
