// Datenordner: In einem Paket (Mac-App) liegt die App im Programmordner, der nicht beschreibbar sein muss (und signiert ist: jede neue Datei darin
// bricht die Signatur). Alles, was die App schreibt, muss darum unter ENGINE_DATEN (Dienst, Werkzeuge) und unter dem Datenordner aus den Einstellungen
// (Garnituren, Renders, Exporte) landen. Geprüft an einer Kopie des Projekts: Server starten, Garnitur sichern, Favorit setzen, DESIGN.md exportieren;
// danach ist die Kopie Datei für Datei unverändert.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { freierPort } from './freier-port.mjs';
import { projektKopie } from './projekt-kopie.mjs';
import { ordnerWeg, serverBeenden } from './server-ende.mjs';
import { fenster, mitHuelle } from './fenster-kopf.mjs';

const hier = import.meta.dirname, wurzel = join(hier, '..');
const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
const alle = (d) => (existsSync(d) ? readdirSync(d, { recursive: true, withFileTypes: true }).filter((n) => n.isFile()).map((n) => join(n.parentPath, n.name)) : []);
const abdruck = (d) => Object.fromEntries(alle(d).map((f) => [relative(d, f).split('\\').join('/'), createHash('sha256').update(readFileSync(f)).digest('hex')]));

test('ENGINE_DATEN und Datenordner: der Programmordner bleibt Datei für Datei gleich', { timeout: 90000 }, async () => {
  const t = mkdtempSync(join(realpathSync(tmpdir()), 'daten-')), p = join(t, 'programm'), daten = join(t, 'daten'), tw = join(t, 'tokenwear');
  projektKopie(wurzel, p);
  const einstellungen = join(t, 'einstellungen.json');
  writeFileSync(einstellungen, JSON.stringify({ daten: tw, export: join(t, 'exporte') }));
  const vorher = abdruck(p), port = await freierPort(), basis = `http://127.0.0.1:${port}`;
  // kein ENGINE_*_ORDNER für Daten: das soll ENGINE_DATEN allein tun
  const env = { ...process.env, PORT: String(port), ENGINE_DATEN: daten, ENGINE_NICHT_OEFFNEN: '1', TOKENWEAR_EINSTELLUNGEN: einstellungen };
  for (const k of Object.keys(env)) if (/^ENGINE_(AGENT|AUSWEIS|PAPIERKORB)(_ORDNER)?$/.test(k)) delete env[k];
  const s = mitHuelle([join(p, 'server.mjs')], { cwd: p, env, stdio: 'ignore' });
  try {
    let da = false; for (let i = 0; i < 300 && !da; i++) { try { da = (await fetch(`${basis}/api/engine`, { headers: { connection: 'close' } })).ok; } catch { await warte(100); } }
    assert.ok(da, 'Server antwortet');
    const post = (weg, k) => fetch(`${basis}/api/app/tokenwear/${weg}`, { method: 'POST', headers: { ...fenster(basis), 'Content-Type': 'application/json', connection: 'close' }, body: JSON.stringify(k) });
    const b = { skin: 'flat', pose: 'apose' };
    assert.equal((await post('garnitur', { name: 'Probe im Datenordner', belegung: b })).status, 200, 'Garnitur');
    assert.equal((await post('favorit', { skin: 'flat', an: true })).status, 200, 'Favorit');
    assert.equal((await post('export', { belegung: b, titel: 'Probe' })).status, 200, 'Export');
    assert.equal((await fetch(`${basis}/api/app/aktionen/letzte?zahl=1`, { headers: { connection: 'close' } })).status, 200, 'Werkzeuge live');
    await warte(300);
  } finally { await serverBeenden(s); }
  const nachher = abdruck(p);
  const neu = Object.keys(nachher).filter((f) => !(f in vorher)), anders = Object.keys(vorher).filter((f) => nachher[f] !== vorher[f]);
  assert.deepEqual({ neu, anders }, { neu: [], anders: [] }, 'nichts im Programmordner geschrieben');
  assert.ok(alle(daten).some((f) => relative(daten, f).startsWith('ausgabe/agent/')), 'Dienst der Werkzeuge unter ENGINE_DATEN');
  assert.ok(alle(tw).length > 0, 'Garnituren im Datenordner aus den Einstellungen');
  assert.ok(existsSync(join(t, 'exporte', 'design-probe.md')), 'Export im Ordner für Exporte');
  await ordnerWeg(t);
});
