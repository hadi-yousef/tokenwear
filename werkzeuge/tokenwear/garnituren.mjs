import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { katalog, belegungPruefen } from './katalog.mjs';
import { gesperrt, lesen, schreiben, TokenwearFehler } from './speicher.mjs';

const pfad = e => join(e.daten, 'garnituren.json');
export function garnituren(e) {
  return lesen(pfad(e), () => ({
    version: 1, aktiv: 'g2', favoriten: [], papierkorb: [],
    garnituren: katalog.TOKENWEAR.garnituren.map(({ id, name, belegung }) => ({
      id, name, belegung: belegungPruefen(belegung), geaendert: null, vorlage: true   // Vorlage aus dem Katalog: noch nie geändert, kein erfundener Zeitpunkt
    }))
  }));
}
function aendern(e, fn) {
  return gesperrt(e.daten, () => {
    const stand = garnituren(e), ergebnis = fn(stand);
    schreiben(pfad(e), stand);
    return ergebnis;
  });
}
function finden(s, id) {
  const g = s.garnituren.find(g => g.id === id);
  if (!g) throw new TokenwearFehler('Garnitur nicht gefunden', 'fehlt', 404);
  return g;
}
export function sichern(e, { id, name, belegung }) {
  if (typeof name !== 'string' || !name.trim() || [...name.trim()].length > 80)
    throw new TokenwearFehler('Der Name braucht 1 bis 80 Zeichen', 'name', 400);
  const geprueft = belegungPruefen(belegung);
  return aendern(e, s => {
    const g = id === undefined ? { id: randomUUID() } : finden(s, id);
    Object.assign(g, { name: name.trim(), belegung: geprueft, geaendert: new Date().toISOString() });
    delete g.vorlage;   // einmal gesichert, ist es die eigene Garnitur
    if (id === undefined) s.garnituren.push(g);
    return g;
  });
}
export function loeschen(e, id) {
  aendern(e, s => {
    const g = finden(s, id);
    s.papierkorb.push({ ...g, geloescht: new Date().toISOString() });
    s.garnituren = s.garnituren.filter(x => x !== g);
    if (s.aktiv === id) s.aktiv = null;
  });
}
export function aktivSetzen(e, id) {
  aendern(e, s => { s.aktiv = id === null ? null : finden(s, id).id; });
}
export function favorit(e, skin, an) {
  if (!katalog.TOKENWEAR.skins.some(s => s.id === skin) || typeof an !== 'boolean')
    throw new TokenwearFehler('Bekannten Skin und an als Wahrheitswert angeben', 'favorit', 400);
  aendern(e, s => {
    const ids = new Set(s.favoriten);
    if (an) ids.add(skin); else ids.delete(skin);
    s.favoriten = [...ids];
  });
}
