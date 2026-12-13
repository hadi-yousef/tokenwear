// Figuren tauschen: Die Bilder der Figur werden nur über ihren Namen gefunden (public/tokenwear/bilder/{figur,bueste,kopf}/<kennung>.webp,
// werkzeuge/tokenwear/katalog.mjs). Wer eine Datei durch eine gleichen Namens ersetzt, tauscht das Bild; nichts sonst muss sich ändern.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const wurzel = join(import.meta.dirname, '..');

test('Bilder der Figur: über den Namen gefunden, ersetzt durch eine Datei gleichen Namens, fremde Namen zählen nicht', async (t) => {
  const k = mkdtempSync(join(tmpdir(), 'figuren-')); t.after(() => rmSync(k, { recursive: true, force: true }));
  cpSync(join(wurzel, 'werkzeuge'), join(k, 'werkzeuge'), { recursive: true });
  cpSync(join(wurzel, 'engine.json'), join(k, 'engine.json'));
  for (const f of ['stile.js', 'daten.js', 'bauplan.js']) { mkdirSync(join(k, 'public', 'tokenwear'), { recursive: true }); cpSync(join(wurzel, 'public', 'tokenwear', f), join(k, 'public', 'tokenwear', f)); }
  const echt = readdirSync(join(wurzel, 'public', 'tokenwear', 'bilder', 'figur')).filter((f) => f.endsWith('.webp'));
  assert.ok(echt.includes('flat.webp') && echt.includes('rohling.webp'), 'mitgelieferte Figuren haben die Namen der Skins');
  for (const g of ['figur', 'bueste', 'kopf']) {
    mkdirSync(join(k, 'public', 'tokenwear', 'bilder', g), { recursive: true });
    writeFileSync(join(k, 'public', 'tokenwear', 'bilder', g, 'flat.webp'), `eigenes Bild ${g}`);   // ersetzt: gleicher Name
  }
  writeFileSync(join(k, 'public', 'tokenwear', 'bilder', 'figur', 'Flat Kopie.webp'), 'x');   // anderer Name: zählt nicht
  const { bilder } = await import(pathToFileURL(join(k, 'werkzeuge', 'tokenwear', 'katalog.mjs')).href);
  const b = bilder({ daten: join(k, 'daten') });
  assert.deepEqual(b, [{ id: 'flat', art: 'mitgeliefert', figur: '/app/tokenwear/bilder/figur/flat.webp', bueste: '/app/tokenwear/bilder/bueste/flat.webp', kopf: '/app/tokenwear/bilder/kopf/flat.webp' }]);
});
