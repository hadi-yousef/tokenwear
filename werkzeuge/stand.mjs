// Orte der App: WURZEL ist der Programmordner, DATEN der Ordner, in den die App schreibt.
// ENGINE_DATEN lenkt alles, was die App schreibt, aus dem Programmordner heraus (Mac-Paket: ~/Library/Application Support/<Name>).
// Ohne ENGINE_DATEN bleibt es beim Programmordner (ausgabe/).
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { heimatPruefen } from './heimat.mjs';

export const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
// Werte einer anderen App (ENGINE_DATEN, Ordner) gelten hier nicht. Immer beim Laden, vor DATEN: Bindet ein Befehl stand.mjs ein und prüft erst
// danach selbst, wäre DATEN sonst schon aus dem fremden Datenordner gebildet. Prozesse dieser App tragen ihr eigenes Kennzeichen (ENGINE_HEIMAT),
// dort ändert es nichts.
heimatPruefen(WURZEL);
export const DATEN = process.env.ENGINE_DATEN ? resolve(process.env.ENGINE_DATEN) : WURZEL;
