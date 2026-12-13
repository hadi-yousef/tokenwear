import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
import { pruefen } from '../../public/tokenwear/bauplan.js';

const quelle = new URL('../../public/tokenwear/', import.meta.url);
const kontext = createContext({ window: {} });
for (const datei of ['stile.js', 'daten.js']) runInContext(readFileSync(new URL(datei, quelle), 'utf8'), kontext, { filename: datei });
export const katalog = structuredClone(kontext.window);
// Ein Stilname darf nur einen echten Eintrag des Katalogs treffen.
Object.setPrototypeOf(katalog.STILE.stile, null);
export const mitgeliefert = fileURLToPath(new URL('bilder/', quelle));
export const groessen = ['figur', 'bueste', 'kopf'];
export function belegungPruefen(b) {
  try {
    const wert = pruefen(katalog, b);
    if (Object.values(wert.ebenen).some(id => id !== null && typeof id !== 'string')) throw new Error('Stilkennung muss Text sein');
    return wert;
  } catch (e) { throw Object.assign(new Error(e.message), { status: 400 }); }
}
export function bildDatei(wurzel, groesse, id) {
  if (!groessen.includes(groesse) || !/^[a-z0-9_-]+$/.test(id)) return null;
  const ort = join(wurzel, groesse, id + '.webp');
  try {
    if (!lstatSync(ort).isFile() || realpathSync(ort) !== resolve(realpathSync(wurzel), groesse, id + '.webp') || lstatSync(wurzel).isSymbolicLink()) return null;
    return ort;
  } catch (e) { if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null; throw e; }
}
export function bilder(einst) {
  const liste = new Map();
  for (const [art, wurzel, basis] of [['mitgeliefert', mitgeliefert, '/app/tokenwear/bilder'], ['gerendert', join(einst.daten, 'renders'), '/api/app/tokenwear/bild']]) {
    let dateien;
    try { dateien = readdirSync(join(wurzel, 'figur')); } catch (e) { if (e.code === 'ENOENT') continue; throw e; }
    for (const datei of dateien.sort()) {
      if (!/^[a-z0-9_-]+\.webp$/.test(datei)) continue;
      const id = datei.slice(0, -5);
      if (liste.has(id) || !bildDatei(wurzel, 'figur', id)) continue;
      const bild = { id, art };
      for (const g of groessen) bild[g] = bildDatei(wurzel, g, id) ? [basis, g, datei].join('/') : null;
      liste.set(id, bild);
    }
  }
  return [...liste.values()];
}
