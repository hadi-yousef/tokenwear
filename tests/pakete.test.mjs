// Pakete für andere Leute, ohne Apple und ohne Downloads: Namen aus engine.json und das Mac-Paket mit Ersatz-Programmen für security, codesign,
// xcrun, spctl, swift, sips und iconutil (ENGINE_PAKET_WERKZEUGE). Echte Läufe (Signatur, Notarisierung) sind hier nicht nachgestellt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { paketNamen } from '../werkzeuge/paket-namen.mjs';
import { projektKopie } from './projekt-kopie.mjs';
import { freierPort } from './freier-port.mjs';
import { ordnerWeg, probenServerStarten } from './server-ende.mjs';

const wurzel = join(import.meta.dirname, '..'), mac = process.platform === 'darwin';
const T = mkdtempSync(join(realpathSync(tmpdir()), 'pakete-'));
test.after(() => ordnerWeg(T));

// Kopie der Engine als eigenes Git-Repo mit Version (die Pakete nehmen den committeten Stand)
function engineKopie(name, mehr = {}) {
  const d = join(T, name); projektKopie(wurzel, d);
  const p = join(d, 'engine.json'); writeFileSync(p, JSON.stringify({ ...JSON.parse(readFileSync(p, 'utf8')), version: '0.1.0', ...mehr }, null, 2));
  const git = (...a) => assert.equal(spawnSync('git', a, { cwd: d, encoding: 'utf8' }).status, 0, a.join(' '));
  git('init', '-q'); git('add', '-A'); git('-c', 'user.name=Probe', '-c', 'user.email=probe@localhost', 'commit', '-qm', 'Probe');
  return d;
}

test('Paket-Namen: Kennung io.github.kaiser-hadi.<name>, Ordner ohne Umlaute, feste GUID je Engine', () => {
  const a = paketNamen({ name: 'Muster Engine', version: '0.1.0' }), b = paketNamen({ name: 'Probe Engine 2' });
  assert.equal(a.ordner, 'MusterEngine'); assert.equal(a.kennung, 'io.github.kaiser-hadi.musterengine');
  assert.equal(b.kennung, 'io.github.kaiser-hadi.probeengine2', 'nicht die Kennung der Werkstatt-App aus app/bauen.sh (local.engine.… oder die der eingebauten App)');
  assert.match(a.appId, /^[0-9A-F]{8}-[0-9A-F]{4}-5[0-9A-F]{3}-[89AB][0-9A-F]{3}-[0-9A-F]{12}$/);
  assert.equal(paketNamen({ name: 'Muster Engine' }).appId, a.appId, 'gleich bei jedem Bau (Updates)'); assert.notEqual(a.appId, b.appId, 'anders je Engine');
  assert.equal(paketNamen({ name: 'X', paket: { kennung: 'org.beispiel.x' } }).kennung, 'org.beispiel.x', 'engine.json → paket.kennung geht vor');
});

// Ersatz-Programme: jedes schreibt seinen Aufruf in ein Protokoll; Verhalten über Umgebungsvariablen
function ersatzWerkzeuge(ordner, log) {
  mkdirSync(ordner, { recursive: true });
  const sh = (name, rumpf) => { const p = join(ordner, name); writeFileSync(p, `#!/bin/sh\necho "${name} $*" >> "${log}"\n${rumpf}\n`); chmodSync(p, 0o755); };
  sh('security', 'if [ -n "$ERSATZ_OHNE_ID" ]; then echo "  0 valid identities found"; else echo "  1) ABCDEF \\"Developer ID Application: Probe (TEAM123456)\\""; fi');
  sh('codesign', 'if [ -n "$ERSATZ_SIGNIEREN_SCHEITERT" ]; then echo "errSecInternalComponent: Developer ID Application: Probe (TEAM123456)" >&2; exit 1; fi; exit 0');
  sh('spctl', 'echo "accepted"; echo "source=Notarized Developer ID"; echo "origin=Developer ID Application: Probe (TEAM123456)" >&2');
  sh('xcrun', `case "$1 $2" in
  "notarytool submit") echo "  id: 11111111-2222-3333-4444-555555555555";;
  "notarytool info") echo "  status: \${ERSATZ_NOTAR:-Accepted}";;
esac; exit 0`);
  sh('swift', `if [ "$1" = build ]; then if [ "$4" = "--show-bin-path" ] || [ "$3" = "--show-bin-path" ]; then mkdir -p "${ordner}/bin"; cp /usr/bin/true "${ordner}/bin/Engine"; echo "${ordner}/bin"; fi; else : > "$2"; fi`);
  sh('sips', 'while [ $# -gt 0 ]; do if [ "$1" = --out ]; then : > "$2"; fi; shift; done');
  sh('iconutil', 'while [ $# -gt 0 ]; do if [ "$1" = -o ]; then : > "$2"; fi; shift; done');
}
function ersatzNode(ordner) {
  const n = join(ordner, 'node-v0.0.0-darwin-arm64'); mkdirSync(join(n, 'bin'), { recursive: true });
  copyFileSync('/usr/bin/true', join(n, 'bin', 'node')); chmodSync(join(n, 'bin', 'node'), 0o755); writeFileSync(join(n, 'LICENSE'), 'MIT\n');
  const tar = join(ordner, 'node-v0.0.0-darwin-arm64.tar.gz'); assert.equal(spawnSync('tar', ['-czf', tar, '-C', ordner, 'node-v0.0.0-darwin-arm64']).status, 0);
  const sums = join(ordner, 'SHASUMS256.txt'); writeFileSync(sums, `${createHash('sha256').update(readFileSync(tar)).digest('hex')}  node-v0.0.0-darwin-arm64.tar.gz\n`);
  return { tar, sums };
}

test('Mac-Paket mit Ersatz-Programmen: Reihenfolge Signieren → Notarisieren → Heften, Kennung und Version aus engine.json, nichts Geheimes im Ergebnis', { skip: !mac && 'nur am Mac (ditto, tar)', timeout: 120000 }, async () => {
  const d = engineKopie('mac', { paket: { kennung: 'org.beispiel.probe' } }), wz = join(T, 'wz'), log = join(T, 'aufrufe.log'), { tar, sums } = ersatzNode(join(T, 'node'));
  ersatzWerkzeuge(wz, log);
  const ziel = join(T, 'mac-aus');
  const lauf = (mehr = {}, args = []) => spawnSync(process.execPath, [join(d, 'werkzeuge', 'mac-paket.mjs'), '--node', tar, '--shasums', sums, '--ziel', ziel, ...args], { cwd: d, encoding: 'utf8', env: { ...process.env, ENGINE_PAKET_WERKZEUGE: wz, ...mehr } });
  const r = lauf();
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const p = JSON.parse(readFileSync(join(ziel, 'paket.json'), 'utf8')), engine = JSON.parse(readFileSync(join(d, 'engine.json'), 'utf8')), { name } = engine;
  assert.equal(p.kennung, paketNamen(engine).kennung); assert.equal(p.kennung, 'org.beispiel.probe'); assert.equal(p.version, '0.1.0');
  assert.deepEqual([p.signiert, p.notarisiert, p.geheftet], [true, true, true]);
  const zip = join(ziel, p.zip); assert.ok(existsSync(zip)); assert.equal(p.sha256, createHash('sha256').update(readFileSync(zip)).digest('hex'));
  const alles = readFileSync(join(ziel, 'paket.json'), 'utf8') + r.stdout + r.stderr;
  assert.doesNotMatch(alles, /TEAM123456|Developer ID Application: Probe/, 'Name und Team-Kennung aus dem Zertifikat stehen weder im Ergebnis noch im Protokoll');
  const a = readFileSync(log, 'utf8').trim().split('\n'), stelle = (re) => a.findIndex((z) => re.test(z));
  const reihe = [/^security find-identity/, /^xcrun notarytool history --keychain-profile engine-notar/, /^codesign .*--options runtime .*--entitlements .*berechtigungen\.plist .*node\/bin\/node$/, /^codesign .*--options runtime .*\.app$/,
    /^codesign --verify --deep --strict/, /^xcrun notarytool submit .*--keychain-profile engine-notar/, /^xcrun notarytool wait/, /^xcrun notarytool info/, /^xcrun stapler staple/, /^xcrun stapler validate/, /^spctl -a/];
  const stellen = reihe.map(stelle); assert.ok(stellen.every((x) => x >= 0), `alle Schritte: ${reihe.filter((_, i) => stellen[i] < 0).join(', ')}\n${a.join('\n')}`);
  assert.deepEqual([...stellen].sort((x, y) => x - y), stellen, `Reihenfolge\n${a.join('\n')}`);
  // Info.plist im Paket
  const aus = join(T, 'mac-entpackt'); assert.equal(spawnSync('ditto', ['-x', '-k', zip, aus]).status, 0);
  const plist = readFileSync(join(aus, `${name}.app`, 'Contents', 'Info.plist'), 'utf8');
  assert.match(plist, new RegExp(`<key>CFBundleIdentifier</key><string>${p.kennung.replaceAll('.', '\\.')}</string>`)); assert.match(plist, /<key>CFBundleShortVersionString<\/key><string>0\.1\.0<\/string>/);
  for (const f of ['server.mjs', 'engine.json', 'werkzeuge/web.mjs']) assert.ok(existsSync(join(aus, `${name}.app`, 'Contents', 'Resources', 'engine', f)), `Engine im Bundle: ${f}`);
  assert.ok(!existsSync(join(aus, `${name}.app`, 'Contents', 'Resources', 'engine', 'tests')), 'ohne Tests');
});

test('Mac-Paket: ohne Zertifikat Rückgabe 2 (wartet), abgelehnte Notarisierung und falsche Prüfsumme Rückgabe 1, jeweils ohne Paket', { skip: !mac && 'nur am Mac (ditto, tar)', timeout: 120000 }, async () => {
  const d = engineKopie('mac2'), wz = join(T, 'wz2'), log = join(T, 'aufrufe2.log'), { tar, sums } = ersatzNode(join(T, 'node2'));
  ersatzWerkzeuge(wz, log);
  const lauf = (ziel, mehr = {}, s = sums) => spawnSync(process.execPath, [join(d, 'werkzeuge', 'mac-paket.mjs'), '--node', tar, '--shasums', s, '--ziel', ziel], { cwd: d, encoding: 'utf8', env: { ...process.env, ENGINE_PAKET_WERKZEUGE: wz, ...mehr } });
  const ohne = lauf(join(T, 'z1'), { ERSATZ_OHNE_ID: '1' });
  assert.equal(ohne.status, 2, ohne.stdout + ohne.stderr); assert.match(ohne.stderr, /Developer ID Application/); assert.ok(!existsSync(join(T, 'z1')));
  const abgelehnt = lauf(join(T, 'z2'), { ERSATZ_NOTAR: 'Invalid' });
  assert.equal(abgelehnt.status, 1, abgelehnt.stdout + abgelehnt.stderr); assert.match(abgelehnt.stderr, /nicht angenommen/); assert.ok(!existsSync(join(T, 'z2', 'paket.json')));
  const falsch = join(T, 'falsch.txt'); writeFileSync(falsch, `${'0'.repeat(64)}  node-v0.0.0-darwin-arm64.tar.gz\n`);
  const pruef = lauf(join(T, 'z3'), {}, falsch);
  assert.equal(pruef.status, 1, pruef.stdout + pruef.stderr); assert.match(pruef.stderr, /SHA-256/);
  // Scheitert das Signieren, steht weder Name noch Team-Kennung des Zertifikats in der Ausgabe (weder im Befehl noch in der Meldung von codesign)
  const sign = lauf(join(T, 'z5'), { ERSATZ_SIGNIEREN_SCHEITERT: '1' });
  assert.equal(sign.status, 1, sign.stdout + sign.stderr); assert.match(sign.stderr, /codesign .*--sign Developer ID Application /, 'der Befehl steht da, ohne die Identität');
  assert.doesNotMatch(sign.stdout + sign.stderr, /TEAM123456|Application: Probe/, 'Name und Team-Kennung bleiben im Schlüsselbund');
  // ohne Version in engine.json: wartet (2)
  const e = JSON.parse(readFileSync(join(d, 'engine.json'), 'utf8')); delete e.version; writeFileSync(join(d, 'engine.json'), JSON.stringify(e));
  assert.equal(lauf(join(T, 'z4')).status, 2);
});
