// Was nur der Nutzer im Fenster der App darf: Karten der Werkzeuge beantworten und alles, was etwas auslöst.
// Zwei Prüfungen, beide müssen stimmen:
//  1. Köpfe wie aus einem Browser, der die Seite der App geladen hat: Origin gleich der eigenen Adresse und Sec-Fetch-Site „same-origin“. Das hält
//     fremde Webseiten und Programme ab, die nichts fälschen (Nodes fetch und curl schicken keinen Origin).
//  2. Der Schlüssel des Fensters im Kopf X-Engine-Fenster (fenster-schluessel.mjs). Die Köpfe aus 1. kann jedes Programm setzen, den Schlüssel kennt
//     nur das Fenster: Die Hülle gibt ihn ihrem Fenster und dem Wächter über eine geerbte Leitung; ohne Hülle tippt der Nutzer einmal einen Code aus
//     dem Terminal ein. Im Dienst der Werkzeuge gilt statt des Fenster-Schlüssels das interne Geheimnis, mit dem der Web-Server bürgt.
// Jeder Prozess sagt beim Start mit fensterSchutz(), was bei ihm gilt. Ohne diese Angabe gilt nichts als „aus dem Fenster“ (lieber zu als offen).
//   fensterSchutz({ streng, gilt })  → streng: Schlüssel nötig; gilt(schluessel) sagt, ob er stimmt. { streng: false }: nur die Köpfe (alte Hülle)
//   fensterKoepfe(req)   → true, wenn die Köpfe wie aus der Seite der App aussehen (Prüfung 1)
//   ausDemFenster(req)   → true, wenn die Anfrage aus dem Fenster kommt (Prüfung 1 und 2)
import { KOPF } from './fenster-schluessel.mjs';

const LOKAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
export const fensterKoepfe = (req) => {
  const h = String(req.headers.host ?? ''), o = req.headers.origin;
  return LOKAL.test(h) && o === `http://${h}` && req.headers['sec-fetch-site'] === 'same-origin';
};
const SCHUTZ = { streng: true, gilt: () => false, agent: () => false };
export function fensterSchutz({ streng = true, gilt = () => false } = {}) { SCHUTZ.streng = streng !== false; SCHUTZ.gilt = gilt; }
export const fensterStreng = () => SCHUTZ.streng;
export const schluesselGilt = (req) => { const s = req.headers[KOPF]; return typeof s === 'string' && s.length > 0 && SCHUTZ.gilt(s) === true; };
// Werkzeuge: Eine Anfrage, die der Web-Server im Auftrag des Dienstes an sich selbst schickt, gilt für den Weg GENAU der Aktion, die der Dienst nach
// Rechten und Karte freigab, wie aus dem Fenster (werkzeuge/aktionen-web.mjs setzt die Prüfung). Wege, die nur der Nutzer darf (Karten,
// Fenster-Schlüssel), können kein Werkzeug sein (VORBEHALTEN in werkzeuge/aktionen.mjs), darum gilt dort weiter nur das Fenster.
export function agentWegErlauben(pruefung) { SCHUTZ.agent = typeof pruefung === 'function' ? pruefung : () => false; }
export const ausDemFenster = (req) => (fensterKoepfe(req) && (!SCHUTZ.streng || schluesselGilt(req))) || SCHUTZ.agent(req) === true;
