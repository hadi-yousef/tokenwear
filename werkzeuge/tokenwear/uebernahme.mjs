// Übernahme aus einem früheren Datenordner: Nennen die Einstellungen unter „uebernahme“ einen Ordner, kopiert die App beim ersten Start einmal
// garnituren.json (samt Favoriten, aktiver Garnitur und Papierkorb) von dort. Nur kopieren: Die Quelle wird nie verschoben, geändert oder gelöscht.
// Zuständig nur für den Datenordner der Nutzer-App (Vorgabe aus engine.json → app.datenordner), nie für die Dev-App, Proben oder einen eigenen Ort
// aus den Einstellungen. „Leer“ heißt: Im neuen Ordner liegt noch keine garnituren.json, dort wird nie etwas ersetzt.
// Protokoll: <daten>/uebernahme.log. Es ist zugleich die Marke „schon erledigt“, damit die Übernahme nur einmal läuft.
import { appendFileSync, existsSync, linkSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { datenordner, engineLesen } from './einstellungen.mjs';

export const PROTOKOLL = 'uebernahme.log';
const DATEI = 'garnituren.json';
const support = (home) => join(home, 'Library', 'Application Support');

export function altUebernehmen(e, { home = homedir(), engine = engineLesen(), jetzt = () => new Date().toISOString() } = {}) {
  if (!e.uebernahme) return { art: 'nicht-zustaendig' };
  const ziel = resolve(e.daten), eigen = join(support(home), datenordner(engine)), alt = resolve(e.uebernahme);
  if (ziel !== eigen || ziel === alt) return { art: 'nicht-zustaendig' };
  const log = join(ziel, PROTOKOLL);
  if (existsSync(log)) return { art: 'erledigt' };
  // garnituren.json liegt direkt im früheren Datenordner; daten/ ist nur zur Sicherheit mit dabei
  const quelle = [join(alt, DATEI), join(alt, 'daten', DATEI)].find((d) => existsSync(d));
  if (!quelle) return { art: 'keine-quelle' };
  mkdirSync(ziel, { recursive: true });
  const melden = (art, text) => { appendFileSync(log, `${jetzt()} ${text}\n`, { mode: 0o600 }); return { art, quelle, text }; };
  if (existsSync(join(ziel, DATEI))) return melden('vorhanden', `Nichts übernommen: In ${ziel} liegt schon ${DATEI}. ${quelle} bleibt unverändert.`);
  let roh, stand;
  try { roh = readFileSync(quelle); stand = JSON.parse(roh.toString('utf8')); }
  catch (err) { return melden('fehler', `Nichts übernommen: ${quelle} ist nicht lesbar (${err.code ?? 'kein gültiges JSON'}).`); }
  if (!stand || typeof stand !== 'object' || !Array.isArray(stand.garnituren))
    return melden('fehler', `Nichts übernommen: ${quelle} hat nicht die Form von ${DATEI}.`);
  // Erst in eine eigene Datei schreiben, dann anlegen, ohne je eine vorhandene zu ersetzen (link scheitert, wenn das Ziel inzwischen existiert)
  const teil = join(ziel, `${DATEI}.uebernahme`);
  try {
    writeFileSync(teil, roh, { mode: 0o600 });
    linkSync(teil, join(ziel, DATEI));
  } catch (err) {
    return melden('fehler', `Nichts übernommen: ${DATEI} ließ sich nicht anlegen (${err.code ?? err.message}).`);
  } finally { rmSync(teil, { force: true }); }
  const favoriten = Array.isArray(stand.favoriten) ? stand.favoriten.length : 0;
  return melden('kopiert', `Übernommen als Kopie: ${quelle} → ${join(ziel, DATEI)} (${stand.garnituren.length} Garnituren, ${favoriten} Favoriten, ${roh.length} Bytes). Die Quelle bleibt unverändert.`);
}
