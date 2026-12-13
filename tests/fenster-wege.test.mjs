// Alles, was etwas auslöst, nur aus dem Fenster der App (werkzeuge/fenster.mjs). Geprüft wird jeder schreibende Weg mit drei Anfragen, die nicht aus
// dem Fenster kommen (ohne Origin wie curl, fremder Origin, eigener Origin ohne Sec-Fetch-Site): je 403; wie aus dem Fenster: nicht 403 (der Weg selbst
// darf dann 400 oder 404 sagen). Ausnahme: werkzeuge/neustart.mjs (startet den Web-Server ohne Browser neu) und die Wege des Dienstes der Werkzeuge,
// der selbst prüft.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { freierPort } from './freier-port.mjs';
import { serverBeenden } from './server-ende.mjs';
import { fenster, mitHuelle } from './fenster-kopf.mjs';

const hier = dirname(fileURLToPath(import.meta.url)), wurzel = join(hier, '..');
const tmp = mkdtempSync(join(tmpdir(), 'fenster-wege-')), port = await freierPort(), basis = `http://localhost:${port}`;
writeFileSync(join(tmp, 'einstellungen.json'), JSON.stringify({ daten: join(tmp, 'daten'), export: join(tmp, 'exporte') }));
const server = mitHuelle([join(wurzel, 'server.mjs')], { cwd: wurzel, stdio: 'ignore', env: { ...process.env, PORT: String(port), ENGINE_NICHT_OEFFNEN: '1',
  ENGINE_DATEN: join(tmp, 'engine'), ENGINE_AGENT_ORDNER: join(tmp, 'agent'), ENGINE_AUSWEIS_ORDNER: join(tmp, 'ausweise'), ENGINE_PAPIERKORB: join(tmp, 'korb'),
  TOKENWEAR_EINSTELLUNGEN: join(tmp, 'einstellungen.json') } });
test.after(async () => { await serverBeenden(server); rmSync(tmp, { recursive: true, force: true }); });

const anfrage = async (pfad, kopf = {}) => (await fetch(basis + pfad, { method: 'POST', headers: { 'Content-Type': 'application/json', ...kopf }, body: '{}' })).status;

test('Jeder schreibende Weg nur aus dem Fenster der App: ohne Origin (curl), fremd, ohne Sec-Fetch-Site je 403', { timeout: 60000 }, async () => {
  for (let i = 0; i < 100; i++) { try { await fetch(`${basis}/api/engine`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const WEGE = ['/api/app/tokenwear/garnitur', '/api/app/tokenwear/aktiv', '/api/app/tokenwear/favorit', '/api/app/tokenwear/rendern', '/api/app/tokenwear/export', '/api/app/tokenwear/zeigen',
    '/api/app/tokenwear/aktualisieren', '/api/app/tokenwear/garnitur/g1/loeschen', '/api/app/tokenwear/render/r1/abbrechen'];
  const offen = [];
  for (const w of WEGE) {
    for (const [art, kopf] of [['ohne Origin', {}], ['fremd', { Origin: 'https://fremd.example', 'Sec-Fetch-Site': 'cross-site' }], ['ohne Sec-Fetch-Site', { Origin: basis }]]) {
      const code = await anfrage(w, kopf); if (code !== 403) offen.push(`${w} ${art}: ${code}`);
    }
  }
  assert.deepEqual(offen, [], `ohne Fenster nicht abgewiesen:\n${offen.join('\n')}`);
  for (const w of WEGE.filter((x) => !x.endsWith('/loeschen') && !x.endsWith('/aktualisieren'))) assert.notEqual(await anfrage(w, fenster(basis)), 403, `aus dem Fenster: ${w}`);
});
