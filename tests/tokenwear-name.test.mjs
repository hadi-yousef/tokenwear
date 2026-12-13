import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { devNamen, alteDevAppsEntfernen } from '../app/dev.mjs';
import { paketNamen } from '../werkzeuge/paket-namen.mjs';
import { engineLesen } from '../werkzeuge/tokenwear/einstellungen.mjs';
import { probe, wurzel } from './tokenwear-hilfen.mjs';

test('Ein geänderter Name erreicht Paket, Dev-App, Befehle und Schnittstelle', t => {
  const w = probe(t), engine = { ...engineLesen(), name: 'Probename' };
  const support = join(homedir(), 'Library', 'Application Support');
  assert.equal(paketNamen(engine).name, 'Probename');
  assert.equal(paketNamen(engine).kennung, 'io.github.kaiser-hadi.tokenwear');
  assert.deepEqual(devNamen(engine), { name: 'Probename Dev', ort: join(support, 'Tokenwear Dev') });

  // Gleicher Programmcode, eigene engine.json und eigene Einstellungen für diesen Prozess.
  for (const ordner of ['werkzeuge', 'public']) symlinkSync(join(wurzel, ordner), join(w.tmp, ordner), 'dir');
  writeFileSync(join(w.tmp, 'engine.json'), JSON.stringify(engine));
  const ausfuehren = args => {
    const r = spawnSync(process.execPath, ['--preserve-symlinks', '--preserve-symlinks-main', ...args], { cwd: w.tmp, env: w.env, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
  };
  assert.equal(ausfuehren(['werkzeuge/tokenwear.mjs', 'version', '--json']).name, 'Probename');
  const antwort = ausfuehren(['--input-type=module', '-e', `
    import { tokenwearApi } from './werkzeuge/tokenwear/web-tokenwear.mjs';
    import { einstellungenLesen } from './werkzeuge/tokenwear/einstellungen.mjs';
    const daten = einstellungenLesen('./fehlende-einstellungen.json').daten;
    const anfrage = (method, weg) => tokenwearApi({ method }, {}, '/api/app/tokenwear/' + weg, {
      eigeneSeite: () => true, ausDemFenster: () => false, json: (_, body, status) => [status, body.fehler]
    });
    const fenster = await anfrage('POST', 'aktualisieren');
    process.env.ENGINE_PROBE = '1';
    delete process.env.TOKENWEAR_EINSTELLUNGEN;
    console.log(JSON.stringify({ daten, fenster, probe: await anfrage('GET', 'zustand') }));
  `]);
  assert.deepEqual(antwort, { daten: join(support, 'Tokenwear'), fenster: [403, 'Aktualisieren nur aus dem Fenster von Probename'],
    probe: [409, 'Probe-Server braucht eigene Probename-Einstellungen'] });
});

test('Nur frühere Dev-Apps mit Marke und Kennung werden entfernt', { skip: process.platform !== 'darwin' }, t => {
  const w = probe(t);
  function paket(name, markiert, kennung = 'local.engine.tokenwear-dev') {
    const app = join(w.tmp, name + '.app'), c = join(app, 'Contents');
    mkdirSync(join(c, 'Resources'), { recursive: true });
    if (markiert) writeFileSync(join(c, 'Resources', '.tokenwear-dev'), name);
    writeFileSync(join(c, 'Info.plist'), `<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>${kennung}</string></dict></plist>`);
    return app;
  }
  const ziel = paket('Probename Dev', true), alt = paket('Alter Name Dev', true);
  const ohneMarke = paket('Ohne Marke', false), andere = paket('Andere', true, 'beispiel.andere');
  // Eine frühere Dev-App mit anderer Kennung bleibt beim Bau liegen
  const frueher = paket('Frueher Dev', true, 'local.engine.frueher-dev');
  const link = join(w.tmp, 'Verweis.app');
  symlinkSync(ziel, link);
  alteDevAppsEntfernen(ziel);
  assert.ok(!existsSync(alt));
  for (const ort of [ziel, ohneMarke, andere, frueher, link]) assert.ok(existsSync(ort), ort);
});
