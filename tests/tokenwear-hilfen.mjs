import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { einstellungenLesen } from '../werkzeuge/tokenwear/einstellungen.mjs';

export const wurzel = join(import.meta.dirname, '..');
export function probe(t, render = null) {
  const tmp = mkdtempSync(join(tmpdir(), 'tokenwear-probe-')), datei = join(tmp, 'einstellungen.json');
  const vorher = process.env.TOKENWEAR_EINSTELLUNGEN;
  process.env.TOKENWEAR_EINSTELLUNGEN = datei;
  t.after(() => {
    if (vorher === undefined) delete process.env.TOKENWEAR_EINSTELLUNGEN;
    else process.env.TOKENWEAR_EINSTELLUNGEN = vorher;
    rmSync(tmp, { recursive: true, force: true });
  });
  const daten = join(tmp, 'daten');
  // Exporte (DESIGN.md exportieren) nie in den echten Downloads-Ordner: eigener Ordner im Zwischenordner
  writeFileSync(datei, JSON.stringify({ daten, export: join(tmp, 'exporte'), render }));
  return { tmp, daten, datei, e: einstellungenLesen(), env: { ...process.env, TOKENWEAR_EINSTELLUNGEN: datei },
    cli: (...args) => spawnSync(process.execPath, ['werkzeuge/tokenwear.mjs', ...args, '--json'], { cwd: wurzel, encoding: 'utf8' }) };
}

// Kopie der Werkzeuge mit eigener engine.json, im selben Prozess ladbar: So laufen etwa die Proben des alten Prüfwegs mit
// Developer ID echt weiter, obwohl die echte engine.json einen Release-Schlüssel trägt. aendern bekommt die echte engine.json und gibt die neue zurück.
// Der Ordner verschwindet nach dem Test (t.after) oder am Ende des Prozesses.
export function engineKopie(aendern, t = null) {
  const ort = mkdtempSync(join(tmpdir(), 'tokenwear-engine-'));
  cpSync(join(wurzel, 'werkzeuge'), join(ort, 'werkzeuge'), { recursive: true });
  cpSync(join(wurzel, 'einstellungen.beispiel.json'), join(ort, 'einstellungen.beispiel.json'));
  writeFileSync(join(ort, 'engine.json'), JSON.stringify(aendern(JSON.parse(readFileSync(join(wurzel, 'engine.json'), 'utf8')))));
  const weg = () => rmSync(ort, { recursive: true, force: true });
  if (t) t.after(weg); else process.on('exit', weg);
  return ort;
}
