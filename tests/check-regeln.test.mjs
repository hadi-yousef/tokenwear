// Regeln der Pflichtprüfung aus werkzeuge/check-regeln.mjs, jede mit einem absichtlichen Fehler:
//  - Systemaufrufe: auch execFile und execFileSync
//  - Mac-Hülle übersetzt: eine doppelte Methode in main.swift macht die Prüfung rot; ohne swiftc übersprungen
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, sep } from 'node:path';
import { pflichtTestDateien, probeUmgebung } from '../werkzeuge/check-erweiterungen.mjs';
import * as R from '../werkzeuge/check-regeln.mjs';   // referenzReste gibt es erst seit: ohne sie scheitert der Test unten an seinen Prüfungen, nicht am Import
const { huelleUebersetzt, systemAufruf, systemVerstoss } = R;

const wurzel = join(import.meta.dirname, '..');

test('Regel Systemaufrufe: spawn, spawnSync, execFile, execFileSync mit open & Co. werden erkannt, harmlose Aufrufe nicht', () => {
  // Die Proben sind zusammengesetzt, damit diese Datei selbst nicht gegen die Regel verstößt (check.mjs prüft auch tests/)
  const k = (a, b) => `${a}(${b}`;
  for (const t of [k('spawn', "'open', [x])"), k('spawnSync', '"osascript", [])'), k('execFile', "'open', [p])"), k('execFileSync', "'pkill', ['-f', x])"), k('execFile', " 'xdg-open', [u])"), k('spawn', "'explorer', [p])"), k('execSync', "'ls')"), `x = '/${'Applications'}/Blender.app'`])
    assert.ok(systemAufruf(t), t);
  for (const t of ["spawn(process.execPath, [d])", "execFile('git', ['status'])", "spawnSync('swiftc', ['-typecheck'])", "// open the file", "const opener = 1"])
    assert.ok(!systemAufruf(t), t);
});

test('Regel Systemaufrufe: kein Werkzeug der Vorlage außerhalb von plattform.mjs verstößt', () => {
  const dateien = ['werkzeuge', 'werkzeuge/tokenwear', 'public', 'public/bereiche', 'public/tokenwear', 'public/ke'].flatMap((d) => readdirSync(join(wurzel, d)).filter((f) => /\.m?js$/.test(f)).map((f) => join(d, f)));
  const verstoss = dateien.filter((f) => systemVerstoss(f, readFileSync(join(wurzel, f), 'utf8')));
  assert.deepEqual(verstoss, []);
  assert.equal(systemVerstoss('werkzeuge/eigen.mjs', `${'execFileSync'}('ps', [])`), true, 'nur die genannten Dateien sind ausgenommen');
});

const swiftDa = process.platform === 'darwin' && spawnSync('swiftc', ['--version'], { encoding: 'utf8' }).status === 0;
test('Regel Mac-Hülle: main.swift der Vorlage übersetzt, mit doppelter Methode rot', { skip: !swiftDa && 'swiftc fehlt (nur am Mac mit Xcode-Befehlszeilenwerkzeugen)' }, () => {
  const t = mkdtempSync(join(tmpdir(), 'huelle-'));
  try {
    const d = join(t, 'app', 'Sources', 'Engine'); mkdirSync(d, { recursive: true });
    for (const f of readdirSync(join(wurzel, 'app', 'Sources', 'Engine'))) copyFileSync(join(wurzel, 'app', 'Sources', 'Engine', f), join(d, f));
    const gut = huelleUebersetzt(t);
    assert.equal(gut.ok, true, gut.text); assert.equal(gut.uebersprungen, false);
    // derselbe Typ zweimal (wie runOpenPanelWith doppelt nach einem Angleich)
    writeFileSync(join(d, 'doppelt.swift'), 'final class Doppelt { func a() {} }\nextension Doppelt { func a() {} }\n');
    const rot = huelleUebersetzt(t);
    assert.equal(rot.ok, false); assert.match(rot.text, /übersetzt nicht/);
  } finally { rmSync(t, { recursive: true, force: true }); }
});

test('Regel Mac-Hülle: ohne Hülle oder ohne swiftc übersprungen, nicht rot', () => {
  const t = mkdtempSync(join(tmpdir(), 'huelle-'));
  try {
    assert.equal(huelleUebersetzt(t).uebersprungen, true);
    mkdirSync(join(t, 'app', 'Sources', 'Engine'), { recursive: true }); writeFileSync(join(t, 'app', 'Sources', 'Engine', 'main.swift'), 'let x = 1\n');
    const ohne = huelleUebersetzt(t, { swiftc: join(t, 'gibt-es-nicht') });
    if (process.platform === 'darwin') { assert.equal(ohne.ok, true); assert.equal(ohne.uebersprungen, true); assert.match(ohne.text, /swiftc fehlt/); }
  } finally { rmSync(t, { recursive: true, force: true }); }
});

test('Probelauf der Pflichtprüfung lenkt jeden Datenort um, den werkzeuge/ aus der Umgebung liest', () => {
  // der Probe-Server las echte Wahlkarten und die Einstellungen von T3. Eigene Datenorte einer Engine fallen hier ebenso auf.
  const namen = new Set();
  for (const f of [...readdirSync(join(wurzel, 'werkzeuge')).filter((x) => x.endsWith('.mjs')).map((x) => join('werkzeuge', x)), 'server.mjs'])
    for (const m of readFileSync(join(wurzel, f), 'utf8').matchAll(/process\.env\.(ENGINE_[A-Z0-9_]*(?:ORDNER|HAKEN|WURZELN|EINSTELLUNGEN|PAPIERKORB|DATEN|HEIM|DATEI))\b/g)) namen.add(m[1]);   // DATEI: ENGINE_GEHEIM_DATEI
  namen.delete('ENGINE_BEISPIELE_ORDNER');   // erfundene Beispiele, nur gelesen
  const pflicht = JSON.parse(readFileSync(join(wurzel, 'engine.json'), 'utf8')).pflicht;
  // eigene Namen ohne ENGINE_ aus pflicht.probeNamen: Liest werkzeuge/ oder server.mjs sie, müssen sie ebenso umgelenkt sein
  const eigene = Array.isArray(pflicht?.probeNamen) ? pflicht.probeNamen.filter((n) => typeof n === 'string') : [];
  for (const f of [...readdirSync(join(wurzel, 'werkzeuge')).filter((x) => x.endsWith('.mjs')).map((x) => join('werkzeuge', x)), 'server.mjs']) {
    const text = readFileSync(join(wurzel, f), 'utf8');
    for (const n of eigene) if (new RegExp(`process\\.env\\.${n}\\b|process\\.env\\[['"]${n}['"]\\]`).test(text)) namen.add(n);
  }
  const temp = join(tmpdir(), 'erfundener-probeort');
  const env = probeUmgebung(temp, 0, wurzel, pflicht?.probeUmgebung, pflicht?.probeNamen);
  for (const name of namen) {
    assert.ok(Object.hasOwn(env, name), `Datenort fehlt: ${name}`);
    const wert = env[name];
    const pfade = wert.startsWith('{') ? Object.values(JSON.parse(wert)) : [wert];
    for (const pfad of pfade) assert.ok(pfad.startsWith(temp + sep), `${name} liegt außerhalb des Probeordners`);
  }
});

test('Erweiterungen behalten die festen Schutzwerte und Standardtests', () => {
  const t = mkdtempSync(join(tmpdir(), 'erweiterungen-'));
  try {
    const env = dazu => probeUmgebung(t, 3100, wurzel, dazu);
    for (const ungueltig of [
      null, [], { PATH: 'bin' }, { ENGINE_DATEN: 'anders' }, { ENGINE_NICHT_OEFFNEN: 'anders' },
      { ENGINE_PROBE: '/echt' }, { ENGINE_PROBE: '../echt' }, { ENGINE_PROBE: 'C:\\echt' },
      { ENGINE_PROBE: { fach: '~/echt' } }, { ENGINE_OHNE_NETZ: false }
    ]) assert.throws(() => env(ungueltig));
    assert.equal(env({ ENGINE_OHNE_NETZ: true }).ENGINE_OHNE_NETZ, '1');
    const basis = join(t, 'projekt');
    mkdirSync(join(basis, 'tests', 'eigene'), { recursive: true });
    for (const datei of ['a.test.mjs', 'eigene/b.test.mjs']) writeFileSync(join(basis, 'tests', datei), '');
    const dateien = pflichtTestDateien(basis, ['tests', 'tests/eigene', 'tests/eigene']);
    assert.deepEqual(dateien.map(f => basename(f)), ['a.test.mjs', 'b.test.mjs']);
    for (const wert of ['tests', null, ['/echt'], ['../echt'], ['fehlt']]) assert.throws(() => pflichtTestDateien(basis, wert));
    symlinkSync(t, join(basis, 'aussen'), process.platform === 'win32' ? 'junction' : 'dir');
    assert.throws(() => pflichtTestDateien(basis, ['aussen']), /außerhalb/);
  } finally { rmSync(t, { recursive: true, force: true }); }
});

test('eigene Namen für Datenorte über engine.json → pflicht.probeNamen, ohne feste Namen einer Engine in der Vorlage', () => {
  const t = mkdtempSync(join(tmpdir(), 'probenamen-'));
  try {
    const env = (dazu, namen) => probeUmgebung(t, 3100, wurzel, dazu, namen);
    assert.throws(() => env({ WWW_BROWSER_ORDNER: 'browser' }), /pflicht\.probeNamen/);
    const mit = env({ WWW_BROWSER_ORDNER: 'browser', WWW_YT_ORDNER: { kanal: 'yt/kanal' } }, ['WWW_BROWSER_ORDNER', 'WWW_HANDY_ORDNER', 'WWW_YT_ORDNER']);
    assert.equal(mit.WWW_BROWSER_ORDNER, join(t, 'browser'));
    assert.deepEqual(JSON.parse(mit.WWW_YT_ORDNER), { kanal: join(t, 'yt', 'kanal') });
    assert.equal(mit.WWW_HANDY_ORDNER, undefined, 'probeNamen erlaubt nur, setzt nichts');
    // Die Liste selbst: nur Großbuchstaben, Ziffern und _, nie ein fester Startwert, nie ein Name des Systems oder von Node
    for (const falsch of ['www_klein', '1ORDNER', 'ORD-NER', '', 7, 'PORT', 'ENGINE_DATEN', 'ENGINE_NICHT_OEFFNEN', 'PATH', 'HOME', 'TMPDIR', 'TEMP', 'USERPROFILE', 'NODE_OPTIONS', 'DYLD_INSERT_LIBRARIES', 'LD_PRELOAD', 'NPM_CONFIG_PREFIX'])
      assert.throws(() => env({}, [falsch]), /pflicht\.probeNamen/, String(falsch));
    for (const falsch of ['WWW_BROWSER_ORDNER', { name: 'X' }, null]) assert.throws(() => env({}, falsch), /pflicht\.probeNamen muss eine Liste/);
    assert.throws(() => env({ PATH: 'bin' }, ['PATH']), /pflicht\.probeNamen/, 'auch eingetragen bleibt PATH gesperrt');
    // ohne fünftes Argument (eigene Tests einer Engine): die Liste kommt aus engine.json der Wurzel
    const w = join(t, 'engine'); mkdirSync(w); writeFileSync(join(w, 'engine.json'), JSON.stringify({ pflicht: { probeNamen: ['WWW_BROWSER_ORDNER'] } }));
    assert.equal(probeUmgebung(t, 3100, w, { WWW_BROWSER_ORDNER: 'browser' }).WWW_BROWSER_ORDNER, join(t, 'browser'));
    assert.throws(() => probeUmgebung(t, 3100, join(t, 'ohne-engine'), { WWW_BROWSER_ORDNER: 'browser' }), /pflicht\.probeNamen/);
    // check.mjs gibt die Liste weiter (sonst bliebe die Engine trotz Eintrag rot)
    assert.match(readFileSync(join(wurzel, 'werkzeuge', 'check.mjs'), 'utf8'), /probeUmgebung\(tmp, port, WURZEL, pflicht\.probeUmgebung, pflicht\.probeNamen\)/);
  } finally { rmSync(t, { recursive: true, force: true }); }
});
