// Release-Signatur für Updates ohne Apple: Ed25519 mit Nodes crypto, ohne fremde Pakete.
// Unterschrieben wird ein fester Text aus fünf Zeilen in dieser Reihenfolge, UTF-8, jede Zeile endet mit \n:
//   kennung, version, datei, sha256, groesse
// Ein Manifest für Windows (tokenwear-windows.json) trägt dazu `plattform` ("windows-x64") als sechste Zeile. So gilt seine Signatur nie als Mac-Manifest
// (die Mac-Fassungen ab 0.6.0 unterschreiben nur die fünf Zeilen) und ein Mac-Manifest nie als Windows-Manifest.
// Im Manifest stehen dazu `signatur` (Base64, 64 Bytes) und `schluessel` (Fingerabdruck: die ersten 16 Hex-Zeichen von SHA-256 des öffentlichen
// Schlüssels als SPKI-DER). Den öffentlichen Schlüssel kennt die App aus engine.json → aktualisierung.schluessel (SPKI-DER, Base64).
// Der private Schlüssel liegt nur in einer Datei mit Rechten 600 (TOKENWEAR_RELEASE_SCHLUESSEL oder ~/.config/tokenwear/release-schluessel.pem).
// Er erscheint nie in Ausgaben, Protokollen oder Fehlermeldungen: Fehler nennen nur den Ort der Datei, nie ihren Inhalt.
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from 'node:crypto';
import { chmodSync, lstatSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pfad } from './einstellungen.mjs';
import { TokenwearFehler } from './speicher.mjs';

export const FELDER = ['kennung', 'version', 'datei', 'sha256', 'groesse'];
export const PLATTFORM_WINDOWS = 'windows-x64';
export const SCHLUESSEL_VORGABE = '~/.config/tokenwear/release-schluessel.pem';
export const schluesselOrt = () => pfad(process.env.TOKENWEAR_RELEASE_SCHLUESSEL || SCHLUESSEL_VORGABE);

const fehler = (text) => new TokenwearFehler(text, 'pruefung');
const spki = (key) => key.export({ type: 'spki', format: 'der' });
export const fingerabdruck = (der) => createHash('sha256').update(der).digest('hex').slice(0, 16);

// Der Text, der unterschrieben wird. Werte mit Zeilenumbruch oder in falscher Form gehen nie hinein.
export function signierText(m) {
  if (typeof m?.kennung !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(m.kennung)) throw fehler('Manifest: kennung fehlt oder hat eine falsche Form');
  if (typeof m.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(m.version)) throw fehler('Manifest: version fehlt oder hat eine falsche Form');
  if (typeof m.datei !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._ -]*\.zip$/.test(m.datei)) throw fehler('Manifest: datei fehlt oder hat eine falsche Form');
  if (typeof m.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(m.sha256)) throw fehler('Manifest: sha256 fehlt oder hat eine falsche Form');
  if (!Number.isSafeInteger(m.groesse) || m.groesse <= 0) throw fehler('Manifest: groesse fehlt oder ist keine positive ganze Zahl');
  const text = FELDER.map((k) => `${m[k]}\n`).join('');
  if (!Object.hasOwn(m, 'plattform')) return text;
  if (typeof m.plattform !== 'string' || !/^[a-z0-9-]+$/.test(m.plattform)) throw fehler('Manifest: plattform hat eine falsche Form');
  return `${text}${m.plattform}\n`;
}

// Öffentlichen Schlüssel aus engine.json lesen: Base64 von SPKI-DER, nur Ed25519, genau in dieser Form
export function oeffentlichLesen(b64) {
  let key, der;
  try {
    der = Buffer.from(String(b64), 'base64');
    key = createPublicKey({ key: der, format: 'der', type: 'spki' });
  } catch { throw fehler('Der eingebaute Release-Schlüssel (engine.json → aktualisierung.schluessel) ist nicht lesbar. Nichts geändert.'); }
  if (key.asymmetricKeyType !== 'ed25519' || !spki(key).equals(der))
    throw fehler('Der eingebaute Release-Schlüssel (engine.json → aktualisierung.schluessel) ist kein Ed25519-Schlüssel in SPKI-DER. Nichts geändert.');
  return { key, fingerabdruck: fingerabdruck(der) };
}

// Manifest gegen den eingebauten Schlüssel prüfen. Wirft mit einer klaren Meldung, sobald etwas nicht stimmt.
// plattform: null für den Mac (das Manifest darf keine plattform tragen), PLATTFORM_WINDOWS für Windows (genau diese muss drinstehen).
export function signaturPruefen(m, schluesselB64, kennung, plattform = null) {
  const { key, fingerabdruck: soll } = oeffentlichLesen(schluesselB64);
  if (m?.signatur === undefined || m.signatur === null || m.signatur === '')
    throw fehler('Das Manifest ist nicht signiert (signatur fehlt). Diese Fassung nimmt nur Updates mit gültiger Release-Signatur an. Nichts geändert.');
  if (typeof m.schluessel !== 'string' || !/^[0-9a-f]{16}$/.test(m.schluessel))
    throw fehler('Im Manifest fehlt der Fingerabdruck des Schlüssels (schluessel). Nichts geändert.');
  if (m.schluessel !== soll)
    throw fehler(`Das Update ist mit einem anderen Schlüssel signiert (Fingerabdruck ${m.schluessel}, erwartet ${soll}). Nichts geändert.`);
  if (m.kennung !== kennung) throw fehler(`Das Manifest gehört zu einer anderen App (${String(m.kennung)} statt ${kennung}). Nichts geändert.`);
  if ((Object.hasOwn(m, 'plattform') ? m.plattform : null) !== plattform)
    throw fehler(`Das Manifest gehört zu einer anderen Plattform (${Object.hasOwn(m, 'plattform') ? String(m.plattform) : 'Mac'} statt ${plattform ?? 'Mac'}). Nichts geändert.`);
  const text = signierText(m);
  const sig = typeof m.signatur === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(m.signatur) ? Buffer.from(m.signatur, 'base64') : null;
  let gut = false;
  try { gut = !!sig && sig.length === 64 && verify(null, Buffer.from(text, 'utf8'), key, sig); } catch { gut = false; }
  if (!gut) throw fehler('Die Release-Signatur stimmt nicht: Das Manifest wurde verändert oder mit einem falschen Schlüssel signiert. Nichts geändert.');
  return { fingerabdruck: soll };
}

// Privaten Schlüssel lesen: nur eine eigene Datei mit Rechten 600 (oder strenger), nur Ed25519. Gibt das Schlüsselobjekt zurück, nie den Text.
export function privatLesen(datei = schluesselOrt()) {
  let st;
  try { st = statSync(datei); }
  catch (e) {
    if (e.code === 'ENOENT') throw new Error(`Release-Schlüssel fehlt: ${datei}. Erzeugen mit node werkzeuge/version.mjs schluessel-neu (erst nach Freigabe).`);
    throw new Error(`Release-Schlüssel nicht lesbar: ${datei} (${e.code ?? 'Fehler'})`);
  }
  if (!st.isFile()) throw new Error(`Release-Schlüssel ist keine Datei: ${datei}`);
  const rechte = st.mode & 0o777;
  if ((rechte & 0o077) !== 0 || (rechte & 0o400) === 0)
    throw new Error(`Release-Schlüssel ${datei} hat Rechte ${rechte.toString(8)}. Erlaubt ist nur 600 (chmod 600). Abbruch.`);
  if (typeof process.getuid === 'function' && st.uid !== process.getuid()) throw new Error(`Release-Schlüssel ${datei} gehört einem anderen Nutzer. Abbruch.`);
  let key;
  try { key = createPrivateKey(readFileSync(datei)); }
  catch { throw new Error(`Release-Schlüssel ${datei} ist kein lesbarer privater Schlüssel (PEM). Abbruch.`); }
  if (key.asymmetricKeyType !== 'ed25519') throw new Error(`Release-Schlüssel ${datei} ist kein Ed25519-Schlüssel. Abbruch.`);
  return key;
}

// Öffentlichen Teil und Fingerabdruck eines privaten Schlüssels (zum Abgleich mit engine.json)
export function oeffentlichVon(privat) {
  const der = spki(createPublicKey(privat));
  return { oeffentlich: der.toString('base64'), fingerabdruck: fingerabdruck(der) };
}

// Manifest signieren: fügt schluessel und signatur hinzu
export function manifestSignieren(m, privat) {
  const text = signierText(m);
  return { ...m, schluessel: oeffentlichVon(privat).fingerabdruck, signatur: sign(null, Buffer.from(text, 'utf8'), privat).toString('base64') };
}

// Neues Schlüsselpaar: privater Teil mit Rechten 600, nie über einen vorhandenen Schlüssel. Zurück kommen nur öffentlicher Teil und Fingerabdruck.
export function schluesselNeu(ort = schluesselOrt()) {
  if (lstatSync(ort, { throwIfNoEntry: false })) throw new Error(`Dort liegt schon ein Schlüssel: ${ort}. Er wird nie überschrieben.`);
  mkdirSync(dirname(ort), { recursive: true, mode: 0o700 });
  const { privateKey } = generateKeyPairSync('ed25519');
  try { writeFileSync(ort, privateKey.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 }); }
  catch (e) { if (e.code === 'EEXIST') throw new Error(`Dort liegt schon ein Schlüssel: ${ort}. Er wird nie überschrieben.`); throw new Error(`Schlüssel ließ sich nicht schreiben: ${ort} (${e.code ?? 'Fehler'})`); }
  chmodSync(ort, 0o600);
  return { ort, ...oeffentlichVon(privateKey) };
}
