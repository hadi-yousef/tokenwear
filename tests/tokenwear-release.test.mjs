// Bereitstellen aus dem öffentlichen Baum: version.mjs bereitstellen --github --quelle <Baum> baut das Paket mit mac-paket.mjs des Baums, nimmt
// Commit und Notizen von dort (CHANGELOG.md) und signiert das Manifest; --probe lädt nichts hoch. Mit einem Wegwerf-Schlüssel, Ersatz für swift,
// sips und iconutil und einem Ersatz-Node; codesign und ditto echt (ad hoc). Nichts geht nach außen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { projektKopie } from './projekt-kopie.mjs';

const wurzel = join(import.meta.dirname, '..'), mac = process.platform === 'darwin';
const T = mkdtempSync(join(realpathSync(tmpdir()), 'release-'));
test.after(() => rmSync(T, { recursive: true, force: true }));
const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });

test('bereitstellen --github --quelle: Paket, Commit und Notizen aus dem öffentlichen Baum; ohne --quelle oder mit offenem Stand Abbruch', { skip: !mac && 'nur am Mac (codesign, ditto)', timeout: 180000 }, () => {
  // Wegwerf-Schlüssel: privat mit Rechten 600, öffentlich in engine.json des Baums
  const { privateKey, publicKey } = generateKeyPairSync('ed25519'), schluessel = join(T, 'release.pem');
  writeFileSync(schluessel, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  const b64 = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  const aus = join(T, 'oeffentlich'); projektKopie(wurzel, aus);
  const ej = join(aus, 'engine.json'), e = JSON.parse(readFileSync(ej, 'utf8'));
  e.version = '0.6.0'; e.aktualisierung = { ...e.aktualisierung, schluessel: b64 }; writeFileSync(ej, JSON.stringify(e, null, 2));
  writeFileSync(join(aus, 'CHANGELOG.md'), '# Changelog\n\n## 0.6.0 – erste Probe\n\n- Erster Punkt\n- Zweiter Punkt\n\n## 0.5.0\n\n- alt\n');
  git(aus, 'init', '-q', '-b', 'main'); git(aus, 'add', '-A'); git(aus, '-c', 'user.name=Probe', '-c', 'user.email=probe@localhost', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'Tokenwear 0.6.0');
  const head = git(aus, 'rev-parse', 'HEAD').stdout.trim();
  // Ersatz für swift, sips und iconutil; Ersatz-Node mit Prüfsumme
  const wz = join(T, 'wz'); mkdirSync(wz);
  const sh = (name, rumpf) => { writeFileSync(join(wz, name), `#!/bin/sh\n${rumpf}\n`); chmodSync(join(wz, name), 0o755); };
  sh('swift', `if [ "$1" = build ]; then if [ "$4" = "--show-bin-path" ] || [ "$3" = "--show-bin-path" ]; then mkdir -p "${wz}/bin"; cp /usr/bin/true "${wz}/bin/Engine"; echo "${wz}/bin"; fi; else : > "$2"; fi`);
  sh('sips', 'while [ $# -gt 0 ]; do if [ "$1" = --out ]; then : > "$2"; fi; shift; done');
  sh('iconutil', 'while [ $# -gt 0 ]; do if [ "$1" = -o ]; then : > "$2"; fi; shift; done');
  const n = join(T, 'node', 'node-v0.0.0-darwin-arm64'); mkdirSync(join(n, 'bin'), { recursive: true });
  copyFileSync('/usr/bin/true', join(n, 'bin', 'node')); chmodSync(join(n, 'bin', 'node'), 0o755); writeFileSync(join(n, 'LICENSE'), 'MIT\n');
  const tar = join(T, 'node', 'node-v0.0.0-darwin-arm64.tar.gz'); assert.equal(spawnSync('tar', ['-czf', tar, '-C', join(T, 'node'), 'node-v0.0.0-darwin-arm64']).status, 0);
  const sums = join(T, 'node', 'SHASUMS256.txt'); writeFileSync(sums, `${createHash('sha256').update(readFileSync(tar)).digest('hex')}  node-v0.0.0-darwin-arm64.tar.gz\n`);
  const einst = join(T, 'einstellungen.json'); writeFileSync(einst, JSON.stringify({ daten: join(T, 'daten') }));
  const env = { ...process.env, ENGINE_PAKET_WERKZEUGE: wz, TOKENWEAR_RELEASE_SCHLUESSEL: schluessel, TOKENWEAR_EINSTELLUNGEN: einst };
  const lauf = (...a) => spawnSync(process.execPath, [join(wurzel, 'werkzeuge', 'version.mjs'), 'bereitstellen', '--github', '--node', tar, '--shasums', sums, '--probe', ...a], { cwd: wurzel, encoding: 'utf8', env });
  // ohne --quelle: Abbruch (der Schlüssel passt dort nicht zum privaten Repo oder --quelle fehlt)
  const ohne = lauf(); assert.equal(ohne.status, 2, ohne.stderr); assert.match(ohne.stderr, /--quelle|passt nicht/);
  // ohne Angabe zu Windows: Abbruch (Windows nur bewusst weglassen)
  const ohneWin = lauf('--quelle', aus); assert.equal(ohneWin.status, 2, ohneWin.stderr); assert.match(ohneWin.stderr, /Windows fehlt/);
  // mit dem Baum: gebaut und geprüft, Commit und Notizen von dort
  const r = lauf('--quelle', aus, '--ohne-windows');
  assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`.slice(-3000));
  assert.match(r.stdout, new RegExp(`Release wäre v0\\.6\\.0 .*Ziel-Commit ${head.slice(0, 12)}`));
  const m = JSON.parse(readFileSync(join(aus, 'ausgabe', 'pakete', 'mac', 'tokenwear.json'), 'utf8'));
  assert.deepEqual([m.version, m.commit, m.notizen, m.signiert], ['0.6.0', head, ['Erster Punkt', 'Zweiter Punkt'], 'adhoc']);
  assert.ok(m.signatur, 'Manifest mit Release-Signatur');
  assert.ok(!Object.hasOwn(m, 'plattform'), 'Mac-Manifest ohne plattform (Format wie 0.6.0)');
  // mit Windows: Ergebnis von bauen.ps1 nachgebaut (paket.json, ZIP mit Programmordner, Installer), Commit aus dem Baum
  const win = join(T, 'windows'), prog = join(T, 'win-bau', 'Tokenwear'); mkdirSync(join(prog, 'node'), { recursive: true }); mkdirSync(join(prog, 'app', 'windows'), { recursive: true });
  for (const [d, t] of [['Tokenwear.exe', 'MZ'], ['node/node.exe', 'MZ'], ['app/server.mjs', '//'], ['app/windows/start.mjs', '//'], ['app/engine.json', JSON.stringify(e)]]) writeFileSync(join(prog, d), t);
  mkdirSync(win); const zip = join(win, 'Tokenwear-0.6.0-windows-x64.zip'), setup = join(win, 'Tokenwear-Setup-0.6.0.exe');
  assert.equal(spawnSync('ditto', ['-c', '-k', '--keepParent', prog, zip]).status, 0); writeFileSync(setup, 'MZ-Setup');
  const h = (d) => createHash('sha256').update(readFileSync(d)).digest('hex'), groesse = (d) => readFileSync(d).length;
  const paketJson = (mehr = {}) => writeFileSync(join(win, 'paket.json'), JSON.stringify({ name: 'Tokenwear', kennung: e.paket.kennung, ordner: 'Tokenwear', version: '0.6.0', setup: basename(setup), bytes: groesse(setup), sha256: h(setup),
    zip: basename(zip), zip_bytes: groesse(zip), zip_sha256: h(zip), stand: head, ...mehr }));
  paketJson({ stand: 'f'.repeat(40) });
  const fremd = lauf('--quelle', aus, '--windows', win); assert.equal(fremd.status, 2, fremd.stderr); assert.match(fremd.stderr, /Commit fffffffffff/);
  paketJson();
  const rw = lauf('--quelle', aus, '--windows', win);
  assert.equal(rw.status, 0, `${rw.stdout}\n${rw.stderr}`.slice(-3000));
  assert.match(rw.stdout, /tokenwear-windows\.json[\s\S]*Tokenwear-0\.6\.0-windows-x64\.zip[\s\S]*Tokenwear-Setup-0\.6\.0\.exe/);
  const wm = JSON.parse(readFileSync(join(aus, 'ausgabe', 'pakete', 'windows', 'tokenwear-windows.json'), 'utf8'));
  assert.deepEqual([wm.plattform, wm.datei, wm.sha256, wm.commit, wm.installer.datei], ['windows-x64', basename(zip), h(zip), head, basename(setup)]);
  assert.deepEqual(JSON.parse(readFileSync(join(aus, 'ausgabe', 'pakete', 'mac', 'tokenwear.json'), 'utf8')).plattform, undefined, 'Mac-Manifest bleibt ohne plattform');
  // offener Stand im Baum: Abbruch
  writeFileSync(join(aus, 'README.md'), 'geändert\n');
  const offen = lauf('--quelle', aus, '--ohne-windows'); assert.equal(offen.status, 2, offen.stderr); assert.match(offen.stderr, /nicht committet/);
});
