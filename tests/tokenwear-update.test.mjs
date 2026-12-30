// Update-Weg ohne Apple: Release-Signatur (Ed25519) im Manifest, Prüfung vor dem Tausch, Schlüssel nur mit Rechten 600.
// Nur Wegwerf-Schlüssel und Temp-Ordner; GitHub spielt ein lokaler HTTPS-Server mit Weiterleitungen (302) nach.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:https';
import { createServer as httpServer } from 'node:http';
import { join } from 'node:path';
import { probe, wurzel } from './tokenwear-hilfen.mjs';
import { paketNamen } from '../werkzeuge/paket-namen.mjs';
import { engineLesen } from '../werkzeuge/tokenwear/einstellungen.mjs';
import { MANIFEST, eingebauterSchluessel, quelleVon } from '../werkzeuge/tokenwear/version.mjs';
import { manifestSignieren, oeffentlichLesen, oeffentlichVon, privatLesen, signierText } from '../werkzeuge/tokenwear/release.mjs';

const mac = process.platform === 'darwin';
const engine = engineLesen(), { kennung } = paketNamen(engine);
const ohneMac = !mac && 'braucht macOS (codesign, ditto, plutil)';

function schluessel() {
  const { privateKey } = generateKeyPairSync('ed25519');
  return { privat: privateKey, ...oeffentlichVon(privateKey) };
}

// Nachgebaute App wie in spind-version.test.mjs: Info.plist, ein Skript als Programm, ad hoc signiert
function app(ordner, name, version, k = kennung) {
  const c = join(ordner, `${name}.app`, 'Contents');
  mkdirSync(join(c, 'MacOS'), { recursive: true });
  writeFileSync(join(c, 'MacOS', 'Engine'), '#!/bin/sh\nexit 0\n'); chmodSync(join(c, 'MacOS', 'Engine'), 0o755);
  writeFileSync(join(c, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>${k}</string><key>CFBundleExecutable</key><string>Engine</string><key>CFBundleShortVersionString</key><string>${version}</string><key>CFBundlePackageType</key><string>APPL</string></dict></plist>\n`);
  const r = spawnSync('codesign', ['--force', '--sign', '-', '--timestamp=none', join(ordner, `${name}.app`)], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return join(ordner, `${name}.app`);
}

// Eigene Welt je Test: Einstellungen im Temp-Ordner, dazu eine engine.json mit (oder ohne) eingebautem Schlüssel. Der Programmcode ist derselbe
// (Verweise auf werkzeuge/), läuft aber in einem eigenen Prozess, der diese engine.json liest.
function welt(t, { oeffentlich = null } = {}) {
  const w = probe(t), quelle = join(w.tmp, 'quelle'), engineOrt = join(w.tmp, 'engine');
  mkdirSync(quelle, { recursive: true }); mkdirSync(engineOrt);
  symlinkSync(join(wurzel, 'werkzeuge'), join(engineOrt, 'werkzeuge'), 'dir');
  writeFileSync(join(engineOrt, 'engine.json'), JSON.stringify({ ...engine, aktualisierung: { ...engine.aktualisierung, schluessel: oeffentlich } }));
  const einstellen = (q) => writeFileSync(w.datei, JSON.stringify({ daten: w.daten, export: join(w.tmp, 'exporte'), aktualisierung: { quelle: q } }));
  einstellen(quelle);
  const laufend = app(join(w.tmp, 'Programme'), engine.name, '0.0.1');
  // Paket bauen: App 99.0.0 zippen, Manifest mit den Feldern der Signatur; mehr überschreibt Felder vor dem Signieren
  const bauen = (ziel = quelle, appPfad = app(join(w.tmp, `bau-${Math.random().toString(36).slice(2)}`), engine.name, '99.0.0')) => {
    const datei = `${paketNamen(engine).ordner}-99.0.0-mac.zip`, zip = join(ziel, datei);
    assert.equal(spawnSync('ditto', ['-c', '-k', '--keepParent', appPfad, zip]).status, 0);
    return { zip, manifest: { name: engine.name, kennung, version: '99.0.0', datei, sha256: createHash('sha256').update(readFileSync(zip)).digest('hex'), groesse: statSync(zip).size, notizen: ['Probe'] } };
  };
  const manifestLegen = (m, ziel = quelle) => writeFileSync(join(ziel, MANIFEST), JSON.stringify(m));
  // Aktualisieren als Probe im eigenen Prozess (asynchron, damit ein Server in diesem Prozess antworten kann)
  const aktualisieren = (umgebung = {}) => new Promise((ok, nein) => {
    const code = `
      import { aktualisieren } from './werkzeuge/tokenwear/version.mjs';
      import { einstellungenLesen } from './werkzeuge/tokenwear/einstellungen.mjs';
      try { const r = await aktualisieren(einstellungenLesen(), { probe: true }, { art: 'nutzer', app: ${JSON.stringify(laufend)} }); console.log(JSON.stringify({ ok: true, ...r })); }
      catch (e) { console.log(JSON.stringify({ ok: false, fehler: e.message })); }`;
    const k = spawn(process.execPath, ['--preserve-symlinks', '--preserve-symlinks-main', '--input-type=module', '-e', code], { cwd: engineOrt, env: { ...w.env, ENGINE_NICHT_OEFFNEN: '1', ...umgebung } });
    let aus = '', fehler = '';
    k.stdout.on('data', (d) => { aus += d; }); k.stderr.on('data', (d) => { fehler += d; });
    k.on('error', nein);
    k.on('close', () => { try { ok(JSON.parse(aus.trim().split('\n').pop())); } catch { nein(new Error(`keine Antwort: ${aus}\n${fehler}`)); } });
  });
  return { ...w, quelle, laufend, bauen, manifestLegen, einstellen, aktualisieren };
}

test('Signierter Text: fünf Zeilen kennung, version, datei, sha256, groesse in dieser Reihenfolge', () => {
  const m = { groesse: 12, sha256: 'a'.repeat(64), datei: 'Probe-1.0.0-mac.zip', version: '1.0.0', kennung: 'probe.app', name: 'egal' };
  assert.equal(signierText(m), `probe.app\n1.0.0\nProbe-1.0.0-mac.zip\n${'a'.repeat(64)}\n12\n`);
  assert.throws(() => signierText({ ...m, datei: 'a\nb.zip' }), /datei/);
  assert.throws(() => signierText({ ...m, groesse: '12' }), /groesse/);
  const { fingerabdruck, oeffentlich } = schluessel();
  assert.match(fingerabdruck, /^[0-9a-f]{16}$/);
  assert.equal(fingerabdruck, createHash('sha256').update(Buffer.from(oeffentlich, 'base64')).digest('hex').slice(0, 16), 'Fingerabdruck = SHA-256 von SPKI-DER, 16 Hex-Zeichen');
});

test('Gültiges Update: Release-Signatur, Fingerabdruck, SHA-256, Kennung, Version und ad-hoc-Signatur', { skip: ohneMac }, async (t) => {
  const k = schluessel(), w = welt(t, { oeffentlich: k.oeffentlich });
  const { manifest } = w.bauen();
  w.manifestLegen(manifestSignieren(manifest, k.privat));
  const r = await w.aktualisieren();
  assert.equal(r.ok, true, JSON.stringify(r));
  for (const x of [`Release-Signatur gültig (Schlüssel ${k.fingerabdruck})`, 'SHA-256', `Kennung ${kennung}`, 'Code-Signatur gültig'])
    assert.ok(r.text.some((z) => z.startsWith('✓') && z.includes(x)), `${x} fehlt:\n${r.text.join('\n')}`);
  assert.ok(existsSync(w.laufend), 'laufende App bleibt');
});

test('Liegt unter „vorige“ schon eine Fassung mit derselben Nummer: vorher abgelehnt statt still im Hintergrund gescheitert', { skip: ohneMac }, async (t) => {
  const k = schluessel(), w = welt(t, { oeffentlich: k.oeffentlich });
  w.manifestLegen(manifestSignieren(w.bauen().manifest, k.privat));
  mkdirSync(join(w.daten, 'aktualisierung', 'vorige', `${engine.name} ${engine.version}.app`), { recursive: true });
  const r = await w.aktualisieren();
  assert.equal(r.ok, false); assert.match(r.fehler, /Sicherungsziel schon belegt: .*vorige/);
  assert.deepEqual(readdirSync(join(w.daten, 'aktualisierung')), ['vorige'], 'das geladene Paket ist wieder weg');
});

test('Paket verändert: abgelehnt (SHA-256), auch bei gleicher Größe', { skip: ohneMac }, async (t) => {
  const k = schluessel(), w = welt(t, { oeffentlich: k.oeffentlich });
  const { zip, manifest } = w.bauen();
  w.manifestLegen(manifestSignieren(manifest, k.privat));
  const roh = readFileSync(zip); roh[Math.floor(roh.length / 2)] ^= 0xff; writeFileSync(zip, roh);
  const r = await w.aktualisieren();
  assert.equal(r.ok, false); assert.match(r.fehler, /Prüfsumme .* stimmt nicht/);
});

test('Manifest verändert (Version, sha256): Release-Signatur stimmt nicht', { skip: ohneMac }, async (t) => {
  const k = schluessel(), w = welt(t, { oeffentlich: k.oeffentlich });
  const { zip, manifest } = w.bauen();
  const signiert = manifestSignieren(manifest, k.privat);
  w.manifestLegen({ ...signiert, version: '99.0.1' });
  assert.match((await w.aktualisieren()).fehler, /Release-Signatur stimmt nicht/);
  // Wer das Paket tauscht und die Prüfsumme im Manifest nachzieht, scheitert an der Signatur
  const roh = readFileSync(zip); roh[Math.floor(roh.length / 2)] ^= 0xff; writeFileSync(zip, roh);
  w.manifestLegen({ ...signiert, sha256: createHash('sha256').update(roh).digest('hex') });
  assert.match((await w.aktualisieren()).fehler, /Release-Signatur stimmt nicht/);
});

test('Falscher Schlüssel mit passendem Fingerabdruck: abgelehnt', { skip: ohneMac }, async (t) => {
  const k = schluessel(), fremd = schluessel(), w = welt(t, { oeffentlich: k.oeffentlich });
  const { manifest } = w.bauen();
  w.manifestLegen({ ...manifestSignieren(manifest, fremd.privat), schluessel: k.fingerabdruck });
  assert.match((await w.aktualisieren()).fehler, /Release-Signatur stimmt nicht/);
});

test('Signatur fehlt: abgelehnt', { skip: ohneMac }, async (t) => {
  const k = schluessel(), w = welt(t, { oeffentlich: k.oeffentlich });
  const { manifest } = w.bauen();
  const { signatur, ...ohne } = manifestSignieren(manifest, k.privat);
  assert.ok(signatur);
  w.manifestLegen(ohne);
  assert.match((await w.aktualisieren()).fehler, /nicht signiert \(signatur fehlt\)/);
});

test('Falscher Fingerabdruck (anderer Schlüssel): abgelehnt', { skip: ohneMac }, async (t) => {
  const k = schluessel(), fremd = schluessel(), w = welt(t, { oeffentlich: k.oeffentlich });
  const { manifest } = w.bauen();
  w.manifestLegen(manifestSignieren(manifest, fremd.privat));
  assert.match((await w.aktualisieren()).fehler, new RegExp(`anderen Schlüssel signiert \\(Fingerabdruck ${fremd.fingerabdruck}, erwartet ${k.fingerabdruck}\\)`));
});

test('Code-Signatur der App kaputt oder fremde Kennung: abgelehnt, obwohl das Manifest signiert ist', { skip: ohneMac }, async (t) => {
  const k = schluessel(), w = welt(t, { oeffentlich: k.oeffentlich });
  const kaputt = app(join(w.tmp, 'kaputt'), engine.name, '99.0.0');
  writeFileSync(join(kaputt, 'Contents', 'MacOS', 'Engine'), '#!/bin/sh\nexit 1\n');   // nach dem Signieren geändert
  w.manifestLegen(manifestSignieren(w.bauen(w.quelle, kaputt).manifest, k.privat));
  assert.match((await w.aktualisieren()).fehler, /Code-Signatur der neuen Fassung stimmt nicht/);
  w.manifestLegen(manifestSignieren(w.bauen(w.quelle, app(join(w.tmp, 'fremd'), engine.name, '99.0.0', 'probe.fremd')).manifest, k.privat));
  assert.match((await w.aktualisieren()).fehler, /anderen App/);
});

test('Alter Weg ohne eingebauten Schlüssel: auch ein signiertes Manifest braucht die Developer ID', { skip: ohneMac }, async (t) => {
  const k = schluessel(), w = welt(t, { oeffentlich: null });
  w.manifestLegen(manifestSignieren(w.bauen().manifest, k.privat));
  const r = await w.aktualisieren();
  assert.equal(r.ok, false); assert.match(r.fehler, /keine Team-Kennung/, 'nie ganz ohne Prüfung');
});

test('Vorgabe-Quelle GitHub nur für die installierte App, Dev und Proben fragen GitHub nie', () => {
  assert.equal(engine.aktualisierung.quelle, 'https://github.com/hadi-yousef/tokenwear/releases/latest/download/');
  assert.equal(quelleVon({ aktualisierung: { quelle: null } }, { art: 'nutzer', app: '/Probe/App.app' }), engine.aktualisierung.quelle);
  assert.equal(quelleVon({ aktualisierung: { quelle: null } }, { art: 'dev', app: null }), null);
  assert.equal(quelleVon({ aktualisierung: { quelle: null } }, { art: 'nutzer', app: null }), null);
  assert.equal(quelleVon({ aktualisierung: { quelle: '/Probe/Quelle' } }, { art: 'nutzer', app: '/Probe/App.app' }), '/Probe/Quelle');
});

test('Eingebauter Release-Schlüssel in engine.json: Ed25519, Fingerabdruck passt', () => {
  const b64 = engine.aktualisierung.schluessel;
  const { fingerabdruck } = oeffentlichLesen(b64);
  assert.equal(fingerabdruck, '73bd9310cdcea1e5', 'eingebauter Release-Schlüssel');
  assert.equal(engine.aktualisierung.fingerabdruck, fingerabdruck, 'Feld fingerabdruck in engine.json passt zum Schlüssel');
  assert.equal(eingebauterSchluessel(engine), b64);
  assert.throws(() => oeffentlichLesen(oeffentlichVon(generateKeyPairSync('ed25519').privateKey).oeffentlich.slice(0, -4)), /nicht lesbar|kein Ed25519/);
  const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  assert.throws(() => oeffentlichLesen(rsa), /kein Ed25519/);
});

const openssl = mac &&spawnSync('openssl', ['version'], { encoding: 'utf8' }).status === 0;
test('Abruf wie bei GitHub: releases/latest/download mit zwei Weiterleitungen (302), danach greifen alle Prüfungen', { skip: ohneMac || (!openssl && 'openssl fehlt') }, async (t) => {
  const k = schluessel(), w = welt(t, { oeffentlich: k.oeffentlich });
  const ablage = join(w.tmp, 'ablage'); mkdirSync(ablage);
  // Selbst signiertes Zertifikat nur für 127.0.0.1, ein Tag gültig; der Prozess unter Test vertraut ihm über NODE_EXTRA_CA_CERTS
  const zert = join(w.tmp, 'zert.pem'), zschl = join(w.tmp, 'zert-schluessel.pem');
  const z = spawnSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-keyout', zschl, '-out', zert, '-days', '1', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'], { encoding: 'utf8' });
  assert.equal(z.status, 0, z.stderr);
  const wege = [];
  let unsicher = null;
  const server = createServer({ key: readFileSync(zschl), cert: readFileSync(zert) }, (req, res) => {
    wege.push(req.url);
    const ort = `https://127.0.0.1:${server.address().port}`;
    let m = /^\/hadi-yousef\/tokenwear\/releases\/latest\/download\/([^/]+)$/.exec(req.url);
    if (m) { res.writeHead(302, { Location: `/hadi-yousef/tokenwear/releases/download/v99.0.0/${m[1]}` }); return res.end(); }
    m = /^\/hadi-yousef\/tokenwear\/releases\/download\/v99\.0\.0\/([^/]+)$/.exec(req.url);
    if (m) { res.writeHead(302, { Location: unsicher ? `${unsicher}/objekte/${m[1]}` : `${ort}/objekte/${m[1]}` }); return res.end(); }
    m = /^\/objekte\/([^/]+)$/.exec(req.url);
    const datei = m && join(ablage, decodeURIComponent(m[1]));
    if (datei && existsSync(datei)) { res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return res.end(readFileSync(datei)); }
    res.writeHead(404); res.end();
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  t.after(() => server.close());
  w.einstellen(`https://127.0.0.1:${server.address().port}/hadi-yousef/tokenwear/releases/latest/download/`);
  const umgebung = { NODE_EXTRA_CA_CERTS: zert };

  const { zip, manifest } = w.bauen(ablage);
  w.manifestLegen(manifestSignieren(manifest, k.privat), ablage);
  const r = await w.aktualisieren(umgebung);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(r.text.some((x) => x.includes('Release-Signatur gültig')) && r.text.some((x) => x.includes('Code-Signatur gültig')), r.text.join('\n'));
  for (const f of [MANIFEST, manifest.datei]) {
    const e = encodeURIComponent(f).replace(/%20/g, '%20');
    assert.ok(wege.includes(`/hadi-yousef/tokenwear/releases/latest/download/${e}`) && wege.includes(`/hadi-yousef/tokenwear/releases/download/v99.0.0/${e}`) && wege.includes(`/objekte/${e}`), `Weg über beide Weiterleitungen für ${f}: ${wege.join(' ')}`);
  }

  // Nach den Weiterleitungen greifen die Prüfungen weiter: verändertes Paket und unsigniertes Manifest
  const roh = readFileSync(zip); roh[Math.floor(roh.length / 2)] ^= 0xff; writeFileSync(zip, roh);
  assert.match((await w.aktualisieren(umgebung)).fehler, /Prüfsumme .* stimmt nicht/);
  const { signatur, ...ohne } = manifestSignieren(w.bauen(ablage).manifest, k.privat);
  assert.ok(signatur); w.manifestLegen(ohne, ablage);
  assert.match((await w.aktualisieren(umgebung)).fehler, /nicht signiert/);

  // Eine Weiterleitung auf http:// wird nicht angenommen
  const klar = httpServer((req, res) => { res.writeHead(200); res.end('{}'); });
  await new Promise((ok) => klar.listen(0, '127.0.0.1', ok));
  t.after(() => klar.close());
  unsicher = `http://127.0.0.1:${klar.address().port}`;
  assert.match((await w.aktualisieren(umgebung)).fehler, /ohne HTTPS/);
});

test('Release-Schlüssel mit Rechten 644: Abbruch, ohne den Schlüssel zu zeigen', (t) => {
  const w = probe(t), datei = join(w.tmp, 'release-schluessel.pem');
  const { privateKey } = generateKeyPairSync('ed25519'), pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  writeFileSync(datei, pem, { mode: 0o644 }); chmodSync(datei, 0o644);
  assert.throws(() => privatLesen(datei), /Rechte 644\. Erlaubt ist nur 600/);
  const r = spawnSync(process.execPath, ['werkzeuge/version.mjs', 'bereitstellen', '--github', '--probe'], { cwd: wurzel, encoding: 'utf8', env: { ...w.env, TOKENWEAR_RELEASE_SCHLUESSEL: datei } });
  assert.equal(r.status, 2, r.stderr); assert.match(r.stderr, /Rechte 644/);
  const kern = pem.split('\n')[1];
  assert.ok(!`${r.stdout}${r.stderr}`.includes(kern) && !/PRIVATE KEY/.test(`${r.stdout}${r.stderr}`), 'Schlüssel erscheint nie in der Ausgabe');
  // Mit 600 geht es weiter bis zum Abgleich mit engine.json (dort ein anderer oder noch kein Schlüssel): wieder ohne den Schlüssel zu zeigen
  chmodSync(datei, 0o600);
  assert.equal(privatLesen(datei).asymmetricKeyType, 'ed25519');
  const r2 = spawnSync(process.execPath, ['werkzeuge/version.mjs', 'bereitstellen', '--github', '--probe'], { cwd: wurzel, encoding: 'utf8', env: { ...w.env, TOKENWEAR_RELEASE_SCHLUESSEL: datei } });
  assert.equal(r2.status, 2, r2.stderr); assert.match(r2.stderr, /aktualisierung\.schluessel|passt nicht zum öffentlichen/);
  assert.ok(!`${r2.stdout}${r2.stderr}`.includes(kern) && !/PRIVATE KEY/.test(`${r2.stdout}${r2.stderr}`));
  // Fehlende oder unlesbare Datei: klare Meldung
  assert.throws(() => privatLesen(join(w.tmp, 'fehlt.pem')), /Release-Schlüssel fehlt/);
  writeFileSync(join(w.tmp, 'kaputt.pem'), 'kein Schlüssel', { mode: 0o600 });
  assert.throws(() => privatLesen(join(w.tmp, 'kaputt.pem')), /kein lesbarer privater Schlüssel/);
});

test('schluessel-neu: nur an einem Wegwerf-Ort, Rechte 600, Ausgabe nur öffentlich, nie überschreiben', (t) => {
  const w = probe(t), ort = join(w.tmp, 'tokenwear', 'release-schluessel.pem');
  const env = { ...w.env, TOKENWEAR_RELEASE_SCHLUESSEL: join(w.tmp, 'nie-benutzt.pem') };
  const r = spawnSync(process.execPath, ['werkzeuge/version.mjs', 'schluessel-neu', '--ort', ort], { cwd: wurzel, encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(statSync(ort).mode & 0o777, 0o600);
  const privat = privatLesen(ort), { oeffentlich, fingerabdruck } = oeffentlichVon(privat);
  assert.ok(r.stdout.includes(oeffentlich) && r.stdout.includes(fingerabdruck), r.stdout);
  const pem = readFileSync(ort, 'utf8');
  assert.ok(!r.stdout.includes(pem.split('\n')[1]) && !/PRIVATE KEY/.test(r.stdout + r.stderr), 'privater Teil nie in der Ausgabe');
  const r2 = spawnSync(process.execPath, ['werkzeuge/version.mjs', 'schluessel-neu', '--ort', ort], { cwd: wurzel, encoding: 'utf8', env });
  assert.equal(r2.status, 1); assert.match(r2.stderr, /nie überschrieben/);
  assert.equal(readFileSync(ort, 'utf8'), pem, 'vorhandener Schlüssel unverändert');
  assert.ok(!existsSync(join(w.tmp, 'nie-benutzt.pem')));
});
