// Übernahme aus einem früheren Datenordner beim ersten Start (Einstellung „uebernahme“): nur kopieren, einmal, mit Protokoll, nie für Dev oder Proben.
// Nur Temp-Ordner als Benutzerordner; echte Ordner unter ~/Library/Application Support bleiben unberührt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { engineLesen } from '../werkzeuge/tokenwear/einstellungen.mjs';
import { altUebernehmen, PROTOKOLL } from '../werkzeuge/tokenwear/uebernahme.mjs';

const engine = engineLesen();

function welt(t) {
  const home = mkdtempSync(join(tmpdir(), 'tokenwear-uebernahme-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const support = join(home, 'Library', 'Application Support'), alt = join(support, 'Frueher'), neu = join(support, engine.app.datenordner);
  const stand = { version: 1, aktiv: 'g7', favoriten: ['bauhaus', 'swiss'], papierkorb: [], garnituren: [{ id: 'g7', name: 'Probe-Garnitur', belegung: {} }] };
  mkdirSync(alt, { recursive: true });
  writeFileSync(join(alt, 'garnituren.json'), JSON.stringify(stand, null, 2));
  return { home, alt, neu, stand, uebernehmen: (daten = neu, uebernahme = alt) => altUebernehmen({ daten, uebernahme }, { home, engine }) };
}

test('Erster Start: garnituren.json samt Favoriten als Kopie übernommen, Quelle unverändert, Protokoll, nur einmal', (t) => {
  const w = welt(t), quelle = join(w.alt, 'garnituren.json');
  assert.equal(engine.app.datenordner, 'Tokenwear');
  const vorher = readFileSync(quelle), zeit = statSync(quelle).mtimeMs;
  mkdirSync(w.neu, { recursive: true });   // die Hülle legt den Datenordner vor dem Server an
  const r = w.uebernehmen();
  assert.equal(r.art, 'kopiert', JSON.stringify(r));
  const kopie = JSON.parse(readFileSync(join(w.neu, 'garnituren.json'), 'utf8'));
  assert.deepEqual(kopie.favoriten, ['bauhaus', 'swiss']); assert.equal(kopie.aktiv, 'g7'); assert.deepEqual(kopie, w.stand);
  assert.ok(readFileSync(quelle).equals(vorher) && statSync(quelle).mtimeMs === zeit, 'Quelle unverändert');
  assert.equal(statSync(join(w.neu, 'garnituren.json')).mode & 0o777, 0o600);
  const log = readFileSync(join(w.neu, PROTOKOLL), 'utf8');
  assert.match(log, /Übernommen als Kopie: .*Frueher\/garnituren\.json → .*Tokenwear\/garnituren\.json \(1 Garnituren, 2 Favoriten/);
  assert.ok(!existsSync(join(w.neu, 'garnituren.json.uebernahme')), 'keine Zwischendatei');
  // Zweiter Start: nichts mehr, auch wenn sich die Quelle inzwischen geändert hat
  writeFileSync(quelle, JSON.stringify({ ...w.stand, favoriten: [] }));
  assert.equal(w.uebernehmen().art, 'erledigt');
  assert.deepEqual(JSON.parse(readFileSync(join(w.neu, 'garnituren.json'), 'utf8')).favoriten, ['bauhaus', 'swiss']);
});

test('Nie ersetzen: vorhandene Garnituren in Tokenwear bleiben, das Protokoll sagt es', (t) => {
  const w = welt(t);
  mkdirSync(w.neu, { recursive: true });
  writeFileSync(join(w.neu, 'garnituren.json'), '{"version":1,"garnituren":[],"favoriten":["eigen"]}');
  const r = w.uebernehmen();
  assert.equal(r.art, 'vorhanden');
  assert.equal(readFileSync(join(w.neu, 'garnituren.json'), 'utf8'), '{"version":1,"garnituren":[],"favoriten":["eigen"]}');
  assert.match(readFileSync(join(w.neu, PROTOKOLL), 'utf8'), /Nichts übernommen: .*liegt schon garnituren\.json/);
  assert.equal(w.uebernehmen().art, 'erledigt');
});

test('Nicht zuständig ohne Einstellung, für Dev, Proben und eigene Orte; ohne Quelle nichts zu tun; kaputte Quelle wird nicht kopiert', (t) => {
  const w = welt(t);
  assert.equal(w.uebernehmen(w.neu, null).art, 'nicht-zustaendig', 'ohne Einstellung');
  for (const ort of [join(w.neu + ' Dev'), join(w.home, 'eigener-ort'), w.alt]) {
    assert.equal(w.uebernehmen(ort).art, 'nicht-zustaendig', ort);
    assert.ok(!existsSync(join(ort, PROTOKOLL)));
  }
  assert.ok(!existsSync(w.neu + ' Dev'));
  // Früherer Ort unter daten/ wird auch gefunden
  rmSync(join(w.alt, 'garnituren.json'));
  assert.equal(w.uebernehmen().art, 'keine-quelle');
  assert.ok(!existsSync(join(w.neu, PROTOKOLL)), 'ohne Quelle kein Protokoll, damit eine spätere Übernahme möglich bleibt');
  mkdirSync(join(w.alt, 'daten'));
  writeFileSync(join(w.alt, 'daten', 'garnituren.json'), 'kein JSON');
  const r = w.uebernehmen();
  assert.equal(r.art, 'fehler');
  assert.ok(!existsSync(join(w.neu, 'garnituren.json')));
  assert.match(readFileSync(join(w.neu, PROTOKOLL), 'utf8'), /Nichts übernommen: .*nicht lesbar/);
  assert.equal(readFileSync(join(w.alt, 'daten', 'garnituren.json'), 'utf8'), 'kein JSON', 'Quelle unverändert');
});
