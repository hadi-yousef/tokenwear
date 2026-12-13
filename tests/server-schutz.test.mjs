// Jeder Weg prüft den Host, fremde Seiten dürfen nichts auslösen, der Dateiserver bleibt in public/, auch über Symlinks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { freierPort } from './freier-port.mjs';
import { projektKopie } from './projekt-kopie.mjs';
import { dateiverweis } from './dateiverweis.mjs';
import { serverBeenden } from './server-ende.mjs';

test('Host, Herkunft, Schutz-Header und Dateigrenzen am echten Testserver', async () => {
  const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..');
  const t = mkdtempSync(join(tmpdir(), 'engine-schutz-')), p = join(t, 'programm'), port = await freierPort();
  projektKopie(wurzel, p);
  mkdirSync(join(t, 'extern'));
  const privat = join(t, 'extern', 'privat.txt');
  writeFileSync(privat, 'nicht ausliefern');
  const verweis = dateiverweis(join(p, 'public'), 'verweis.txt', privat);
  writeFileSync(join(p, 'public', 'eigen.txt'), 'erlaubt');
  const einstellungen = join(t, 'einstellungen.json');
  writeFileSync(einstellungen, JSON.stringify({ daten: join(t, 'daten'), export: join(t, 'exporte') }));
  const s = spawn(process.execPath, [join(p, 'server.mjs')], { cwd: p, stdio: 'ignore', env: {
    ...process.env, PORT: String(port), ENGINE_DATEN: join(t, 'engine'), ENGINE_AGENT_ORDNER: join(t, 'agent'), ENGINE_AUSWEIS_ORDNER: join(t, 'ausweise'),
    ENGINE_NICHT_OEFFNEN: '1', TOKENWEAR_EINSTELLUNGEN: einstellungen
  } });
  const anfrage = (path, headers = {}, method = 'GET') => new Promise((ok, nein) => {
    const q = request({ hostname: '127.0.0.1', port, path, method, agent: false, headers }, (r) => {
      let text = ''; r.on('data', (d) => { text += d; }); r.on('end', () => ok({ code: r.statusCode, headers: r.headers, text }));
    }); q.on('error', nein); q.end();
  });
  try {
    for (let n = 0; n < 100; n++) { try { await anfrage('/api/engine'); break; } catch { await new Promise((r) => setTimeout(r, 50)); } }
    for (const path of ['/app/', '/api/engine', '/api/app/tokenwear/zustand', '/api/app/aktionen/letzte', '/app/eigen.txt']) {
      assert.equal((await anfrage(path, { Host: 'fremd.example' })).code, 403, path);
    }
    for (const pfad of ['/api/app/tokenwear/garnitur', '/api/app/aktionen/antwort', '/api/app/neustart']) {
      assert.equal((await anfrage(pfad, { Origin: 'https://fremd.example', 'Content-Type': 'application/json' }, 'POST')).code, 403, `fremde Herkunft: ${pfad}`);
      assert.equal((await anfrage(pfad, { 'Sec-Fetch-Site': 'cross-site', 'Content-Type': 'application/json' }, 'POST')).code, 403, `cross-site: ${pfad}`);
      assert.equal((await anfrage(pfad, { Origin: 'null', 'Content-Type': 'application/json' }, 'POST')).code, 403, `Sandbox: ${pfad}`);
    }
    const gut = await anfrage('/app/eigen.txt');
    assert.equal(gut.code, 200); assert.equal(gut.text, 'erlaubt');
    assert.equal(gut.headers['x-content-type-options'], 'nosniff'); assert.equal(gut.headers['referrer-policy'], 'no-referrer');
    assert.equal((await anfrage('/app/' + verweis)).code, 404, 'Symlink aus public/ hinaus');
    assert.equal((await anfrage('/app/..%2Fengine.json')).code, 404, 'Pfad aus public/ hinaus');
    assert.equal((await anfrage('/app/%zz')).code, 400);
    assert.equal((await anfrage('/api/engine')).code, 200, 'kaputte URL beendet den Server nicht');
    assert.equal((await anfrage('/api/app/gibt-es-nicht')).code, 404);
  } finally { await serverBeenden(s); rmSync(t, { recursive: true, force: true }); }
});
