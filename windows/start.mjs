// Start der Windows-App. Die Hülle <Ordner>.exe (windows/huelle.cs) startet  node\node.exe app\windows\start.mjs  mit PORT, ENGINE_ELTERN (eigene
// Prozessnummer) und ENGINE_DATEN. Hier wird nur die Umgebung gesetzt, dann läuft der Wächter (server.mjs) wie am Mac. Alles, was die Engine schreibt,
// liegt unter %APPDATA%\<Datenordner> (ENGINE_DATEN, werkzeuge/stand.mjs), nie im Programmordner. Der Ordnername kommt wie in der Hülle aus engine.json.
// Proben setzen ENGINE_DATEN selbst auf einen Temp-Ordner.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { paketNamen } from '../werkzeuge/paket-namen.mjs';

if (!process.env.ENGINE_DATEN) {
  if (!process.env.APPDATA) { console.error('APPDATA ist nicht gesetzt: kein Ort für die Daten'); process.exit(2); }
  const { ordner } = paketNamen(JSON.parse(readFileSync(new URL('../engine.json', import.meta.url), 'utf8')));
  process.env.ENGINE_DATEN = join(process.env.APPDATA, ordner);
}
mkdirSync(process.env.ENGINE_DATEN, { recursive: true });
// Der Ersatz-Schlüsselbund (ENGINE_SCHLUESSEL_ORDNER) ist eine offene Textdatei nur für Prüfungen: in der App nie
delete process.env.ENGINE_SCHLUESSEL_ORDNER;
await import('../server.mjs');
