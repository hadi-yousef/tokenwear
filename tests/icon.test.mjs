// Symbol der App an einer Stelle (werkzeuge/icon.mjs): app/icon.png geht vor app/icon.swift; app/bauen.sh, app/dev.mjs und werkzeuge/mac-paket.mjs
// nehmen dieselbe Regel. Mit Ersatz-Programmen, ohne echtes swift, sips oder iconutil.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { iconBauen, iconQuelle } from '../werkzeuge/icon.mjs';

const wurzel = join(import.meta.dirname, '..');
const T = mkdtempSync(join(tmpdir(), 'icon-'));
test.after(() => rmSync(T, { recursive: true, force: true }));
// Ersatz für swift, sips und iconutil: schreibt die Ausgabedatei und merkt sich den Aufruf
const aufrufe = [];
const lauf = (prog, args) => {
  aufrufe.push([prog, ...args]);
  const aus = prog === 'swift' ? args[1] : args[args.indexOf(prog === 'iconutil' ? '-o' : '--out') + 1];
  mkdirSync(dirname(aus), { recursive: true }); writeFileSync(aus, `${prog}\n`);
};

test('Quelle: icon.png vor icon.swift, ohne beides kein Symbol', () => {
  const a = join(T, 'quelle'); mkdirSync(a);
  assert.equal(iconQuelle(a), null);
  writeFileSync(join(a, 'icon.swift'), '// Probe'); assert.equal(iconQuelle(a).art, 'code');
  writeFileSync(join(a, 'icon.png'), 'png'); assert.deepEqual(iconQuelle(a), { art: 'bild', datei: join(a, 'icon.png') });
});

test('Bauen: Bild statt Code, nur neu bei neuerer Quelle, Browser-Tab bei jedem Bau', () => {
  const a = join(T, 'bauen'), b = join(a, 'build'); mkdirSync(a);
  writeFileSync(join(a, 'icon.swift'), '// Probe'); writeFileSync(join(a, 'icon.png'), 'png');
  const ziel = { icns: join(b, 'AppIcon.icns'), bild: join(b, 'icon-1024.png'), arbeit: b, favicon: join(T, 'favicon.png'), lauf };
  aufrufe.length = 0;
  const r = iconBauen(a, ziel);
  assert.equal(r.quelle.art, 'bild'); assert.equal(r.neu, true);
  assert.deepEqual(aufrufe[0], ['sips', '-z', '1024', '1024', join(a, 'icon.png'), '--out', ziel.bild], 'das Bild wird auf 1024 px gebracht');
  assert.ok(!aufrufe.some((x) => x[0] === 'swift'), 'icon.swift wird nicht gezeichnet');
  const s = 512; assert.equal(aufrufe.filter((x) => x[0] === 'sips' && x.includes(join(b, 'AppIcon.iconset', `icon_${s}x${s}@2x.png`))).length, 1, 'alle Größen');
  assert.ok(existsSync(ziel.icns) && existsSync(ziel.favicon));
  aufrufe.length = 0;
  assert.equal(iconBauen(a, ziel).neu, false, 'Quelle unverändert: nicht neu gezeichnet');
  assert.deepEqual(aufrufe, [['sips', '-z', '64', '64', ziel.bild, '--out', ziel.favicon]], 'nur der Browser-Tab');
  const spaeter = new Date(Date.now() + 5000); utimesSync(join(a, 'icon.png'), spaeter, spaeter);
  assert.equal(iconBauen(a, ziel).neu, true, 'neueres Bild: neu gezeichnet');
  rmSync(join(a, 'icon.png')); aufrufe.length = 0;
  assert.equal(iconBauen(a, { ...ziel, immer: true }).quelle.art, 'code');
  assert.deepEqual(aufrufe[0], ['swift', join(a, 'icon.swift'), ziel.bild], 'ohne Bild: im Code gezeichnet');
});

test('app/bauen.sh nimmt app/icon.png, wenn es da ist (Probelauf mit Ersatz-Programmen)', { skip: process.platform !== 'darwin' && 'nur am Mac' }, () => {
  const e = join(T, 'engine'), bin = join(T, 'bin'), log = join(T, 'aufrufe.log'); mkdirSync(bin); mkdirSync(join(e, 'werkzeuge'), { recursive: true }); mkdirSync(join(e, 'public'));
  cpSync(join(wurzel, 'app'), join(e, 'app'), { recursive: true, filter: (q) => !/[\\/](\.build|build)([\\/]|$)/.test(q.slice(join(wurzel, 'app').length)) });
  cpSync(join(wurzel, 'engine.json'), join(e, 'engine.json')); cpSync(join(wurzel, 'werkzeuge', 'icon.mjs'), join(e, 'werkzeuge', 'icon.mjs'));
  writeFileSync(join(e, 'app', 'icon.png'), 'png');
  const ersatz = (name, js) => { writeFileSync(join(bin, name), `#!${process.execPath}\nconst fs = require('fs'), path = require('path'), a = process.argv.slice(2); fs.appendFileSync(${JSON.stringify(log)}, ${JSON.stringify(name)} + ' ' + a.join(' ') + '\\n'); const aus = (f) => { fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true }); fs.writeFileSync(f, 'probe'); };\n${js}\n`); chmodSync(join(bin, name), 0o755); };
  ersatz('swift', "if (a.includes('--show-bin-path')) { const d = path.resolve('.build-probe'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'Engine'), 'probe'); console.log(d); } else if (a[0] && a[0].endsWith('.swift')) aus(a[1]);");
  ersatz('sips', "const i = a.indexOf('--out'); if (i >= 0) aus(a[i + 1]);");
  ersatz('iconutil', "const i = a.indexOf('-o'); if (i >= 0) aus(a[i + 1]);");
  for (const n of ['codesign', 'xcrun', 'open', 'osascript', 'security', 'spctl']) ersatz(n, '');
  const r = spawnSync('sh', [join(e, 'app', 'bauen.sh')], { cwd: e, encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: join(T, 'heim') } });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const l = readFileSync(log, 'utf8');
  assert.match(l, /^sips -z 1024 1024 .*app\/icon\.png --out /m, 'das Bild ist die Quelle');
  assert.doesNotMatch(l, /^swift .*icon\.swift/m, 'icon.swift wird nicht gezeichnet');
  const name = JSON.parse(readFileSync(join(e, 'engine.json'), 'utf8')).name;
  assert.match(readFileSync(join(e, 'app', 'build', `${name}.app`, 'Contents', 'Info.plist'), 'utf8'), /CFBundleIconFile/);
  assert.ok(existsSync(join(e, 'public', 'favicon.png')), 'Browser-Tab');
});
