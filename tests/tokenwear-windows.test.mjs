// Windows-Fassung ohne Windows: eigenes Manifest (tokenwear-windows.json) neben dem unveränderten Mac-Manifest, Signatur mit plattform, Prüfung des
// Programmordners aus dem ZIP, Erkennen der installierten App, Update bis vor den Tausch (ENGINE_NICHT_OEFFNEN), Bau-Satz und Symbol.
// Nur Wegwerf-Schlüssel und Temp-Ordner. Den echten Lauf mit Installer, Hülle und Helfer macht windows/probe.ps1 am Windows-Rechner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createPrivateKey, generateKeyPairSync, verify } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { engineKopie, probe, wurzel } from './tokenwear-hilfen.mjs';
import { paketNamen } from '../werkzeuge/paket-namen.mjs';
import { engineLesen, windowsProgramm } from '../werkzeuge/tokenwear/einstellungen.mjs';
import { FELDER, PLATTFORM_WINDOWS, manifestSignieren, oeffentlichVon, signaturPruefen, signierText } from '../werkzeuge/tokenwear/release.mjs';
import { MANIFEST_MAC, MANIFEST_WINDOWS, fassung, windowsPaketPruefen } from '../werkzeuge/tokenwear/version.mjs';
import { WINDOWS_HELFER } from '../werkzeuge/tokenwear/plattform.mjs';
import { BAUTEILE, bausatz, einsetzen, icoAusPngs } from '../werkzeuge/windows-paket.mjs';
import { projektKopie } from './projekt-kopie.mjs';

const win = process.platform === 'win32';
const engine = engineLesen(), N = paketNamen(engine), { kennung } = N;
const T = mkdtempSync(join(realpathSync(tmpdir()), 'tokenwear-windows-'));
test.after(() => rmSync(T, { recursive: true, force: true }));
const schluessel = () => { const { privateKey } = generateKeyPairSync('ed25519'); return { privat: privateKey, ...oeffentlichVon(privateKey) }; };
const sha = (d) => createHash('sha256').update(readFileSync(d)).digest('hex');
let n = 0;
const neuerOrdner = (name) => { const d = join(T, `${name}-${++n}`); mkdirSync(d, { recursive: true }); return d; };

// ZIP aus einem Ordner (der Ordner selbst wird der einzige Eintrag oben), mit dem Werkzeug des Systems
function zippen(ordner, zip) {
  const r = process.platform === 'darwin' ? spawnSync('ditto', ['-c', '-k', '--keepParent', ordner, zip])
    : win ? spawnSync(join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-a', '-c', '-f', zip, '-C', join(ordner, '..'), ordner.split(/[\\/]/).pop()])
    : spawnSync('zip', ['-qr', zip, ordner.split('/').pop()], { cwd: join(ordner, '..') });
  assert.equal(r.status, 0, String(r.stderr));
}
// Nachgebauter Programmordner wie aus windows/bauen.ps1: <Ordner>.exe, node\node.exe, app\ mit engine.json, server.mjs und windows\start.mjs
function programm(ort, { version = '99.0.0', k = kennung, ordner = N.ordner, ohne = null } = {}) {
  const p = join(ort, ordner);
  mkdirSync(join(p, 'node'), { recursive: true }); mkdirSync(join(p, 'app', 'windows'), { recursive: true });
  const dateien = { [`${ordner}.exe`]: 'MZ', 'node/node.exe': 'MZ', 'app/server.mjs': '// Server\n', 'app/windows/start.mjs': '// Start\n',
    'app/engine.json': JSON.stringify({ ...engine, version, paket: { ...engine.paket, kennung: k } }) };
  for (const [d, t] of Object.entries(dateien)) if (d !== ohne) writeFileSync(join(p, d), t);
  return p;
}
// Paket bauen: Programmordner zippen, Manifest für Windows (unsigniert); mehr überschreibt Felder
function windowsPaket(ziel, optionen = {}, mehr = {}) {
  const bau = neuerOrdner('bau'), p = programm(bau, optionen), datei = `${N.ordner}-${optionen.version ?? '99.0.0'}-windows-x64.zip`, zip = join(ziel, datei);
  zippen(p, zip);
  return { zip, manifest: { name: engine.name, kennung, version: optionen.version ?? '99.0.0', datei, sha256: sha(zip), groesse: statSync(zip).size, plattform: PLATTFORM_WINDOWS, notizen: ['Probe'], ...mehr } };
}

// Fester Prüfvektor: Wegwerf-Schlüssel aus 32 Bytes 0x07, Signatur gerechnet mit release.mjs von Tokenwear 0.6.0 (Ed25519 ist deterministisch).
// Stimmt sie, unterschreibt die neue Fassung ein Mac-Manifest byte-gleich wie 0.6.0, und die installierten Mac-Apps ab 0.6.0 nehmen es an.
const VEKTOR = { seed: 7, oeffentlich: 'MCowBQYDK2VwAyEA6kpsY+KcUgq+9VB7Ey7F+ZVHdq6+vnuSQh7qaRRG0iw=', schluessel: '324be2dea8bc4446',
  signatur: 'dHBJGkosV7ymGG/+bWyqhYHhcqXtXYJzKfIhv29cBWbGjJWZmqZ+SsMo0dEorJVx8j8erPEIQ/BsBpVKErixDA==',
  manifest: { name: 'Tokenwear', kennung: 'io.github.kaiser-hadi.tokenwear', version: '0.6.0', datei: 'Tokenwear-0.6.0-mac.zip', sha256: 'ab'.repeat(32), groesse: 123456789 } };
const vektorSchluessel = () => createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.alloc(32, VEKTOR.seed)]), format: 'der', type: 'pkcs8' });

test('Mac-Manifest unverändert: fünf Zeilen, Signatur byte-gleich mit Tokenwear 0.6.0, Name tokenwear.json', () => {
  assert.deepEqual(FELDER, ['kennung', 'version', 'datei', 'sha256', 'groesse']);
  assert.equal(MANIFEST_MAC, 'tokenwear.json'); assert.equal(MANIFEST_WINDOWS, 'tokenwear-windows.json');
  assert.equal(engine.aktualisierung.manifest, 'tokenwear.json', 'engine.json: Mac-Manifest wie in 0.6.0');
  const m = VEKTOR.manifest;
  assert.equal(signierText(m), `${m.kennung}\n${m.version}\n${m.datei}\n${m.sha256}\n${m.groesse}\n`);
  const s = manifestSignieren(m, vektorSchluessel());
  assert.equal(oeffentlichVon(vektorSchluessel()).oeffentlich, VEKTOR.oeffentlich);
  assert.deepEqual([s.schluessel, s.signatur], [VEKTOR.schluessel, VEKTOR.signatur]);
  assert.ok(!Object.hasOwn(s, 'plattform'), 'kein neues Feld im Mac-Manifest');
  signaturPruefen(s, VEKTOR.oeffentlich, m.kennung);
});

test('Plattformen getrennt: Windows-Manifest gilt nie als Mac-Manifest und umgekehrt, auch nicht für die Prüfung von 0.6.0', () => {
  const k = schluessel(), m = { ...VEKTOR.manifest, datei: 'Tokenwear-0.6.0-windows-x64.zip' };
  const w = manifestSignieren({ ...m, plattform: PLATTFORM_WINDOWS }, k.privat), mac = manifestSignieren(m, k.privat);
  assert.equal(signierText(w), `${signierText(m)}${PLATTFORM_WINDOWS}\n`, 'sechste Zeile plattform');
  assert.doesNotThrow(() => signaturPruefen(w, k.oeffentlich, m.kennung, PLATTFORM_WINDOWS));
  assert.throws(() => signaturPruefen(w, k.oeffentlich, m.kennung), /anderen Plattform \(windows-x64 statt Mac\)/);
  assert.throws(() => signaturPruefen(mac, k.oeffentlich, m.kennung, PLATTFORM_WINDOWS), /anderen Plattform \(Mac statt windows-x64\)/);
  // plattform weggenommen: die Signatur passt nicht mehr (so sähe es die Mac-App 0.6.0, die nur fünf Zeilen prüft)
  const { plattform, ...ohne } = w; assert.equal(plattform, PLATTFORM_WINDOWS);
  assert.throws(() => signaturPruefen(ohne, k.oeffentlich, m.kennung), /Signatur stimmt nicht/);
  assert.equal(verify(null, Buffer.from(signierText(m)), k.privat, Buffer.from(w.signatur, 'base64')), false, 'fünf Zeilen + Windows-Signatur: ungültig');
  assert.throws(() => signierText({ ...m, plattform: 'windows\nx64' }), /plattform/);
});

test('Windows-Paket prüfen: Signatur, Größe, SHA-256, genau der Programmordner, Pflichtdateien, Kennung und Version, keine Verknüpfungen', () => {
  const k = schluessel(), q = neuerOrdner('quelle');
  const pruefe = (paket, signieren = (m) => manifestSignieren(m, k.privat)) => windowsPaketPruefen({ zip: paket.zip, manifest: signieren(paket.manifest), kennung, ordner: N.ordner, ort: join(neuerOrdner('aus'), 'neu'), schluessel: k.oeffentlich });
  const gut = pruefe(windowsPaket(q));
  assert.ok(existsSync(join(gut.neu, `${N.ordner}.exe`)));
  assert.match(gut.pruefen.join(' | '), /Release-Signatur gültig .*windows-x64.*SHA-256.*Kennung .* und Version 99\.0\.0 stimmen/);
  assert.throws(() => windowsPaketPruefen({ ...windowsPaket(q), manifest: manifestSignieren(windowsPaket(q).manifest, k.privat), kennung, ordner: N.ordner, ort: join(neuerOrdner('aus'), 'neu'), schluessel: null }), /Release-Schlüssel/);
  assert.throws(() => pruefe(windowsPaket(q), (m) => manifestSignieren(m, schluessel().privat)), /anderen Schlüssel/);
  assert.throws(() => pruefe(windowsPaket(q, {}, { groesse: 5 })), /Größe/);
  assert.throws(() => pruefe(windowsPaket(q, {}, { sha256: '0'.repeat(64) })), /Prüfsumme/);
  assert.throws(() => pruefe(windowsPaket(q, { ordner: 'Fremd' })), /genau der Programmordner Tokenwear/);
  assert.throws(() => pruefe(windowsPaket(q, { ohne: 'node/node.exe' })), /fehlt node/);
  assert.throws(() => pruefe(windowsPaket(q, { ohne: 'app/windows/start.mjs' })), /fehlt app/);
  assert.throws(() => pruefe(windowsPaket(q, { version: '98.0.0' }, { version: '99.0.0' })), /Version 98\.0\.0, angekündigt war 99\.0\.0/);
  assert.throws(() => pruefe(windowsPaket(q, { k: 'org.beispiel.fremd' })), /anderen App/);
  if (!win) {
    const bau = neuerOrdner('link'), p = programm(bau); symlinkSync('/etc/hosts', join(p, 'app', 'verweis'));
    const zip = join(q, `${N.ordner}-99.0.0-windows-x64.zip`); rmSync(zip, { force: true }); zippen(p, zip);
    const m = { name: engine.name, kennung, version: '99.0.0', datei: `${N.ordner}-99.0.0-windows-x64.zip`, sha256: sha(zip), groesse: statSync(zip).size, plattform: PLATTFORM_WINDOWS };
    assert.throws(() => pruefe({ zip, manifest: m }), /Verknüpfung/);
  }
});

test('Installierte Windows-App erkennen: <Programm>\\app mit <Ordner>.exe und node\\node.exe daneben, sonst Dev', () => {
  const p = programm(neuerOrdner('installiert'), { version: engine.version });
  assert.equal(windowsProgramm(join(p, 'app'), N.ordner), p);
  assert.deepEqual(fassung(join(p, 'app'), { system: 'win32' }), { art: 'nutzer', app: p, plattform: 'windows' });
  rmSync(join(p, 'node', 'node.exe'));
  assert.deepEqual(fassung(join(p, 'app'), { system: 'win32' }), { art: 'dev', app: null, plattform: 'windows' });
  assert.deepEqual(fassung(wurzel, { system: 'win32' }), { art: 'dev', app: null, plattform: 'windows' }, 'Arbeitsordner bleibt Dev');
  assert.equal(fassung('/Programme/Tokenwear.app/Contents/Resources/engine', { system: 'darwin' }).art, 'nutzer', 'Mac unverändert');
});

test('Update unter Windows bis vor den Tausch: eigenes Manifest, Mac-Manifest wird nicht genommen, Probe und Helfer-Auftrag', async (t) => {
  const k = schluessel(), ort = engineKopie((e) => ({ ...e, aktualisierung: { ...e.aktualisierung, schluessel: k.oeffentlich } }), t);
  const v = await import(pathToFileURL(join(ort, 'werkzeuge', 'tokenwear', 'version.mjs')).href);
  const w = probe(t), q = join(w.tmp, 'quelle'); mkdirSync(q);
  writeFileSync(w.datei, JSON.stringify({ daten: w.daten, export: join(w.tmp, 'exporte'), aktualisierung: { quelle: q } }));
  const app = programm(join(w.tmp, 'Programme'), { version: engine.version });
  const f = { art: 'nutzer', app, plattform: 'windows' };
  const vorher = { LOCALAPPDATA: process.env.LOCALAPPDATA, ENGINE_NICHT_OEFFNEN: process.env.ENGINE_NICHT_OEFFNEN };
  process.env.LOCALAPPDATA = join(w.tmp, 'lokal'); process.env.ENGINE_NICHT_OEFFNEN = '1';
  t.after(() => { for (const [x, y] of Object.entries(vorher)) { if (y === undefined) delete process.env[x]; else process.env[x] = y; } });
  const { einstellungenLesen } = await import(pathToFileURL(join(ort, 'werkzeuge', 'tokenwear', 'einstellungen.mjs')).href);
  // nur ein Mac-Manifest in der Quelle: Windows findet sein Manifest nicht
  writeFileSync(join(q, MANIFEST_MAC), JSON.stringify(manifestSignieren({ ...VEKTOR.manifest, version: '99.0.0' }, k.privat)));
  let s = await v.versionStand(einstellungenLesen(), f);
  assert.match(s.fehler, /tokenwear-windows\.json fehlt/);
  // ein Mac-Manifest unter dem Windows-Namen: abgelehnt
  writeFileSync(join(q, MANIFEST_WINDOWS), JSON.stringify(manifestSignieren({ ...VEKTOR.manifest, version: '99.0.0' }, k.privat)));
  s = await v.versionStand(einstellungenLesen(), f);
  assert.match(s.fehler, /anderen Plattform/);
  // richtiges Windows-Paket
  const paket = windowsPaket(q);
  writeFileSync(join(q, MANIFEST_WINDOWS), JSON.stringify(manifestSignieren(paket.manifest, k.privat)));
  s = await v.versionStand(einstellungenLesen(), f);
  assert.equal(s.fehler, null); assert.equal(s.neuer, true); assert.equal(s.kannAktualisieren, true, s.grund);
  const pr = await v.aktualisieren(einstellungenLesen(), { probe: true }, f);
  assert.equal(pr.probe, true); assert.match(pr.text.join(' | '), /windows-x64.*SHA-256.*kommt nach/);
  const r = await v.aktualisieren(einstellungenLesen(), {}, f);
  assert.equal(r.ok, true); assert.ok(r.text.at(-1).startsWith('Würde ersetzen: ') && r.text.at(-1).includes(join('vorige', `${N.ordner} ${engine.version}`)), r.text.at(-1));
  assert.deepEqual(readdirSync(join(w.tmp, 'lokal', N.ordner, 'aktualisierung')), [], 'ohne Helfer räumt die Zwischenablage auf');
  assert.ok(existsSync(join(app, `${N.ordner}.exe`)), 'Programmordner unberührt');
  // ohne Release-Schlüssel nimmt Windows nichts an
  const ohne = engineKopie((e) => ({ ...e, aktualisierung: { ...e.aktualisierung, schluessel: null } }), t);
  const v2 = await import(pathToFileURL(join(ohne, 'werkzeuge', 'tokenwear', 'version.mjs')).href);
  const e2 = (await import(pathToFileURL(join(ohne, 'werkzeuge', 'tokenwear', 'einstellungen.mjs')).href)).einstellungenLesen();
  assert.match((await v2.versionStand(e2, f)).fehler, /Ohne eingebauten Release-Schlüssel/);
});

test('Helfer für den Tausch: nur ASCII (Windows PowerShell 5.1), beendet nur Prozesse aus dem eigenen Programmordner, kommt zurück bei Fehlern', () => {
  assert.ok(!/[^\x00-\x7f]/.test(WINDOWS_HELFER), 'nur ASCII');
  for (const teil of ['ExecutablePath.StartsWith($Alt', 'CloseMainWindow', "Filter 'unins*'", 'function Zurueck', 'DisplayVersion', 'fertig: '])
    assert.ok(WINDOWS_HELFER.includes(teil), teil);
  assert.doesNotMatch(WINDOWS_HELFER, /Remove-Item -LiteralPath \$(Alt|Vorige|Neu)\b/, 'löscht keine Fassung');
});

test('Bau-Satz: Engine aus Git ohne Mac-Hülle und Tests, Namen eingesetzt, Skripte nur ASCII, bauen.ps1 räumt jedes Bauteil', () => {
  const d = join(T, 'bausatz-quelle'); projektKopie(wurzel, d);
  rmSync(join(d, 'app', 'icon.swift'), { force: true }); rmSync(join(d, 'app', 'icon.png'), { force: true });   // ohne Symbol: kein swift nötig
  const p = join(d, 'engine.json'); writeFileSync(p, JSON.stringify({ ...JSON.parse(readFileSync(p, 'utf8')), name: 'Probe Öl', version: '0.7.0', paket: { kennung: 'org.beispiel.probe' } }, null, 2));
  const git = (...a) => assert.equal(spawnSync('git', a, { cwd: d, encoding: 'utf8' }).status, 0, a.join(' '));
  git('init', '-q'); git('add', '-A'); git('-c', 'user.name=Probe', '-c', 'user.email=probe@localhost', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'Probe');
  const b = bausatz(d, join(T, 'bausatz-aus')), W = join(b.ordner, 'windows');
  assert.equal(b.namen.ordner, 'ProbeOel'); assert.equal(b.symbol, false);
  for (const f of ['server.mjs', 'engine.json', 'werkzeuge/tokenwear/version.mjs', 'public/index.html', 'windows/start.mjs']) assert.ok(existsSync(join(b.ordner, f)), f);
  for (const f of ['app', 'tests', 'docs']) assert.ok(!existsSync(join(b.ordner, f)), `${f} gehört nicht ins Paket`);
  const cs = readFileSync(join(W, 'huelle.cs'), 'utf8'), iss = readFileSync(join(W, 'installer.iss'), 'utf8');
  for (const [f, t] of [['huelle.cs', cs], ['installer.iss', iss]]) assert.doesNotMatch(t, /@(NAME|ORDNER|APPID|KURZ|VERSION4)@/, `${f}: Platzhalter eingesetzt`);
  assert.match(cs, /const string NAME = "Probe Öl", ORDNER_NAME = "ProbeOel", MUTEX = "ProbeOelHuelle";/);
  assert.ok(iss.includes(`AppId={{${b.namen.appId}}`) && iss.includes('DefaultDirName={autopf}\\ProbeOel') && !/^SetupIconFile=/m.test(iss), 'Installer mit Namen und GUID, ohne Symbol-Zeile');
  assert.ok(iss.includes('{%LOCALAPPDATA}\\ProbeOel\\vorige') && iss.includes('{app}\\app'), 'Deinstaller räumt auch Updates aus der App');
  assert.deepEqual(JSON.parse(readFileSync(join(W, 'paket-name.json'), 'utf8')), { name: 'Probe Öl', ordner: 'ProbeOel', appId: b.namen.appId, version: '0.7.0', kennung: 'org.beispiel.probe' });
  for (const f of ['bauen.ps1', 'probe.ps1']) assert.ok(!/[^\x00-\x7f]/.test(readFileSync(join(W, f), 'utf8')), `${f} nur ASCII`);
  assert.equal(readFileSync(join(W, 'stand.txt'), 'utf8').trim(), b.commit);
  const ps = readFileSync(join(W, 'bauen.ps1'), 'utf8'), weg = /foreach \(\$n in @\(([^)]*)\)\)/.exec(ps)[1];
  for (const f of readdirSync(W).filter((x) => x !== 'start.mjs')) assert.ok(weg.includes(`'${f}'`), `bauen.ps1 räumt ${f} aus dem Programmordner`);
  for (const f of BAUTEILE) assert.ok(existsSync(join(W, f)), `${f} im Bau-Satz`);
  assert.match(ps, /-windows-x64\.zip/); assert.match(ps, /zip_sha256/);
  const v4 = ['1', '2', '3', '0'].join('.');   // zusammengesetzt: vier Zahlen mit Punkten sähen sonst wie eine Adresse aus
  assert.equal(einsetzen('@VERSION4@', { ...b.namen, version: '1.2.3' }), v4);
});

test('Symbol: ICO mit mehreren PNG-Größen, Verzeichnis zeigt auf die Bilder', () => {
  const bilder = [16, 32, 256].map((g) => ({ groesse: g, png: Buffer.from(`PNG-${g}`) }));
  const ico = icoAusPngs(bilder);
  assert.deepEqual([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)], [0, 1, 3]);
  bilder.forEach((b, i) => {
    const e = 6 + 16 * i, g = ico.readUInt8(e), laenge = ico.readUInt32LE(e + 8), ab = ico.readUInt32LE(e + 12);
    assert.equal(g, b.groesse >= 256 ? 0 : b.groesse);
    assert.equal(ico.subarray(ab, ab + laenge).toString(), `PNG-${b.groesse}`);
  });
});
