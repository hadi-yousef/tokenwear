// Eigene Werkzeuge der offenen Seite. public/app-werkzeuge.js lädt diese Datei erst, wenn ein eigenes Werkzeug kommt. Tokenwear hat keine eigenen;
// ein Fork füllt:
//   ausfuehren(name, args)  Ergebnis für den Agenten ({ ok, … }), null: kein Werkzeug dieser Datei
//   karteHtml(art, daten)   HTML einer Karte (eigene Klassen mit eigener Vorsilbe), '': keine Karte
export async function ausfuehren() { return null; }
export async function karteHtml() { return ''; }
