// Nutzer-App und Aktualisierung aus einem Ordner oder über HTTPS (auch GitHub Releases mit Weiterleitungen).
// Windows (eigenes Manifest tokenwear-windows.json): nur mit eingebautem Schlüssel; SHA-256, Größe, Ed25519-Signatur mit plattform windows-x64,
// Kennung, höhere Version und der Aufbau des Programmordners (windowsPaketPruefen). Eine Code-Signatur gibt es dort nicht.
// Mac, zwei Prüfwege, nie ganz ohne Prüfung:
//   Mit eingebautem Release-Schlüssel (engine.json → aktualisierung.schluessel): SHA-256, Größe, Ed25519-Signatur des Manifests, Fingerabdruck,
//   Kennung, höhere Version, genau eine App und eine gültige Code-Signatur (codesign --verify --deep --strict, ad hoc genügt).
//   Ohne Schlüssel (ältere Fassungen): wie bisher SHA-256, Kennung, Version und die Developer ID desselben Teams wie bei der laufenden App.
import { createHash } from 'node:crypto';
import { copyFileSync, createWriteStream, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join, parse } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { WURZEL } from '../stand.mjs';
import { paketNamen } from '../paket-namen.mjs';
import { engineLesen, pfad, windowsProgramm } from './einstellungen.mjs';
import { TokenwearFehler } from './speicher.mjs';
import { appPruefen, plistWert, prozesse, quarantaeneEntfernen, selbstErsetzen, teamKennung, windowsErsetzen, zipAuspacken } from './plattform.mjs';
import { PLATTFORM_WINDOWS, signaturPruefen } from './release.mjs';

// Namen der Manifeste aus engine.json: Mac aktualisierung.manifest (früher fest spind.json; die Mac-Fassungen ab 0.6.0 lesen tokenwear.json in genau
// diesem Format), Windows aktualisierung.manifestWindows (eigenes Manifest, damit der Mac-Weg unverändert bleibt). MANIFEST ist das der laufenden Plattform.
export const MANIFEST_MAC = engineLesen().aktualisierung?.manifest || 'tokenwear.json';
export const MANIFEST_WINDOWS = engineLesen().aktualisierung?.manifestWindows || 'tokenwear-windows.json';
export const MANIFEST = process.platform === 'win32' ? MANIFEST_WINDOWS : MANIFEST_MAC;
const manifestName = (plattform) => (plattform === 'windows' ? MANIFEST_WINDOWS : MANIFEST_MAC);
const istUrl = (q) => /^https:\/\//i.test(String(q));
const ordnerUrl = (q) => (String(q).endsWith('/') ? String(q) : `${q}/`);
// Eingebauter öffentlicher Release-Schlüssel; null bei älteren Fassungen (dann gilt der Weg mit der Developer ID)
export const eingebauterSchluessel = (e = engineLesen()) => (typeof e.aktualisierung?.schluessel === 'string' && e.aktualisierung.schluessel.trim()) || null;
// Quelle: Einstellung des Nutzers, sonst in der installierten App die Vorgabe aus engine.json (GitHub Releases). Dev und Bedienproben ohne App-Paket
// bekommen keine Vorgabe, damit Proben nie das echte GitHub fragen.
export function quelleVon(einst, f) {
  const q = einst.aktualisierung?.quelle ?? (f?.app ? engineLesen().aktualisierung?.quelle ?? null : null);
  return q ? (istUrl(q) ? q : pfad(q)) : null;
}

// Welche Fassung läuft: die Nutzer-App bringt die Engine im Paket mit, die Dev-Fassung läuft aus dem Arbeitsordner
// plattform: 'mac' oder 'windows'. Unter Windows ist app der Programmordner (darin <Ordner>.exe, node\ und app\ mit der Engine).
export function fassung(wurzel = WURZEL, { system = process.platform } = {}) {
  const plattform = system === 'win32' ? 'windows' : 'mac';
  if (process.env.TOKENWEAR_FASSUNG === 'dev') return { art: 'dev', app: null, plattform };
  // Nur für Bedienproben der Nutzer-Oberfläche: Nutzer-Fassung ohne App-Paket, aktualisiert nichts
  if (process.env.TOKENWEAR_FASSUNG === 'nutzer-probe') return { art: 'nutzer', app: null, plattform };
  if (plattform === 'windows') {
    const programm = windowsProgramm(wurzel, paketNamen(engineLesen()).ordner);
    return programm ? { art: 'nutzer', app: programm, plattform } : { art: 'dev', app: null, plattform };
  }
  const m = /^(.*\.app)\/Contents\/Resources\/engine\/?$/.exec(wurzel);
  return m ? { art: 'nutzer', app: m[1], plattform } : { art: 'dev', app: null, plattform };
}

// Versionen vergleichen (1.10.0 > 1.9.2): >0 wenn a neuer ist
export function vergleichen(a, b) {
  const z = (v) => String(v).split(/[.+-]/).map((x) => Number.parseInt(x, 10) || 0), x = z(a), y = z(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return Math.sign(d); }
  return 0;
}

// Abruf über HTTPS. fetch folgt Weiterleitungen (GitHub: 302 auf releases/download/… und weiter zum Speicher); das Ziel muss HTTPS bleiben.
function netzFehlerText(was, err) {
  const grund = err?.name === 'TimeoutError' ? 'Zeitlimit überschritten' : (err?.cause?.code || err?.code || err?.message || 'Verbindungsfehler');
  return `${was}: Verbindung fehlgeschlagen oder abgebrochen (${grund}). Nichts geändert.`;
}
async function holen(url, ms, was) {
  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout(ms), cache: 'no-store', redirect: 'follow' }); }
  catch (err) { throw new TokenwearFehler(netzFehlerText(was, err), 'quelle'); }
  if (!r.ok) throw new TokenwearFehler(`${was}: Antwort ${r.status}`, 'quelle');
  if (!istUrl(r.url)) throw new TokenwearFehler(`${was}: Weiterleitung auf eine Adresse ohne HTTPS. Nichts geändert.`, 'quelle');
  return r;
}
// Schreibt den Abruf Stück für Stück in die Datei. Kommt erst zurück, wenn sie geschlossen ist: Der Aufrufer löscht danach den Ordner (Windows: offene Dateien sperren ihn).
export async function herunterladen(url, ziel, maxBytes, ms, was) {
  const r = await holen(url, ms, was);
  if (!r.body) throw new TokenwearFehler(netzFehlerText(was, new Error('leere Antwort')), 'quelle');
  const aus = createWriteStream(ziel), zu = new Promise((ok) => aus.once('close', ok));
  aus.on('error', () => {});   // auch wer nach dem Abbruch noch meldet, stürzt den Dienst nicht ab; den Fehler selbst wirft pipeline
  let gelesen = 0;
  try {
    await pipeline(r.body, async function* (teile) {
      for await (const teil of teile) {
        gelesen += teil.length;
        if (maxBytes && gelesen > maxBytes) throw new TokenwearFehler(`Größe von ${was} überschreitet die Angabe im Manifest. Nichts geändert.`, 'pruefung');
        yield teil;
      }
    }, aus);
  } catch (err) {
    if (err instanceof TokenwearFehler) throw err;
    if (['open', 'write', 'close'].includes(err?.syscall)) throw new TokenwearFehler(`${was}: Datei ließ sich nicht schreiben (${err.code}). Nichts geändert.`, 'speicher');
    throw new TokenwearFehler(netzFehlerText(was, err), 'quelle');
  } finally { await zu; }
}

async function manifestHolen(quelle, plattform = 'mac') {
  let m;
  const name = manifestName(plattform);
  if (istUrl(quelle)) {
    let text;
    try { text = await (await holen(new URL(name, ordnerUrl(quelle)), 6000, name)).text(); }
    catch (err) { if (err instanceof TokenwearFehler) throw err; throw new TokenwearFehler(netzFehlerText(name, err), 'quelle'); }
    try { m = JSON.parse(text); } catch { throw new Error(`${name} ist kein gültiges JSON`); }
  } else {
    const ort = pfad(quelle);
    if (!existsSync(ort)) throw new Error(`Ordner nicht erreichbar (${ort})`);
    if (!existsSync(join(ort, name))) throw new Error(`${name} fehlt in ${ort}`);
    m = JSON.parse(readFileSync(join(ort, name), 'utf8'));
  }
  const eigen = engineLesen(), { kennung } = paketNamen(eigen);
  if (m && Object.hasOwn(m, 'kennung') && m.kennung !== kennung)
    throw new Error(name + ' enthält eine fremde Paket-Kennung');
  if (typeof m?.name !== 'string' || !m.name.trim() || (!Object.hasOwn(m, 'kennung') && m.name !== eigen.name) || !/^\d+\.\d+\.\d+$/.test(m.version) || typeof m.datei !== 'string' ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._ -]*\.zip$/.test(m.datei) || !/^[0-9a-f]{64}$/.test(m.sha256))
    throw new Error(name + ' enthält ungültige Paketangaben (name, version, datei, sha256)');
  // Mit eingebautem Schlüssel zählt nur ein signiertes Manifest; ein verändertes erscheint gar nicht erst als neue Version.
  // Windows nimmt nur ein Manifest mit plattform windows-x64, der Mac nur eines ohne plattform (release.mjs).
  const schluessel = eingebauterSchluessel(eigen);
  if (schluessel) signaturPruefen(m, schluessel, kennung, plattform === 'windows' ? PLATTFORM_WINDOWS : null);
  else if (plattform === 'windows') throw new Error('Ohne eingebauten Release-Schlüssel nimmt die Windows-Fassung kein Update an');
  return m;
}

// Stand für die Einstellungen und für Agenten: laufende Version und Fassung, Quelle, neueste Version dort
export function versionKurz() {
  const { name, version } = engineLesen();
  return { name, version, fassung: fassung().art };
}

export async function versionStand(einst, f = fassung()) {
  const e = engineLesen(), quelle = quelleVon(einst, f);
  const aus = { name: e.name, version: String(e.version ?? '0.0.0'), fassung: f.art, app: f.app, quelle,
    neueste: null, neuer: false, fehler: null, kannAktualisieren: false, grund: null };
  if (!quelle) { aus.grund = 'Keine Quelle für Versionen eingestellt'; return aus; }
  try {
    const m = await manifestHolen(quelle, f.plattform);
    aus.neueste ={ version: String(m.version), datum: m.datum ?? null, groesse: Number(m.groesse) || null, notizen: (Array.isArray(m.notizen) ? m.notizen : []).map(String).slice(0, 12) };
    aus.neuer = vergleichen(m.version, aus.version) > 0;
  } catch (err) { aus.fehler = err.message; }
  aus.grund = aus.fehler || (f.art !== 'nutzer' ? 'Dev-Fassung aus dem Arbeitsordner' :
    !aus.neuer ? 'Die Version ist aktuell' : f.plattform === 'windows' ? (!f.app ? 'Bedienprobe ohne Programmordner' : null) :
    !eingebauterSchluessel(e) && !teamKennung(f.app) ? 'Die laufende App hat keine Developer ID' : null);
  aus.kannAktualisieren = aus.grund === null;
  return aus;
}

export function versionText(s) {
  const t = [`${s.name} ${s.version} (${s.fassung === 'nutzer' ? `Nutzer-App, ${s.app}` : 'Dev, aus dem Arbeitsordner'})`];
  if (!s.quelle) t.push('Keine Quelle für Versionen eingestellt (aktualisierung.quelle).');
  else if (s.fehler) t.push(`Quelle ${s.quelle}: ${s.fehler}`);
  else t.push(s.neuer ? `Neue Version ${s.neueste.version} in ${s.quelle}${s.neueste.notizen.length ? `: ${s.neueste.notizen.join(' · ')}` : ''}` : `Neueste Version (Quelle ${s.quelle}).`);
  return t;
}

const sha256 = (datei) => createHash('sha256').update(readFileSync(datei)).digest('hex');

// Ein geladenes Paket prüfen, bevor etwas getauscht wird. Dieselbe Prüfung nimmt `version.mjs bereitstellen --github` für das gebaute Paket.
//   zip, manifest (schon geholt), kennung (der laufenden App), ort (leerer Ordner zum Auspacken), team (nur alter Weg), schluessel (neuer Weg)
export function paketPruefen({ zip, manifest: m, kennung, ort, team = null, schluessel = null }) {
  const datei = basename(zip), version = String(m.version), pruefen = [];
  if (schluessel) {
    const { fingerabdruck } = signaturPruefen(m, schluessel, kennung);
    pruefen.push(`Release-Signatur gültig (Schlüssel ${fingerabdruck})`);
    if (statSync(zip).size !== m.groesse) throw new TokenwearFehler(`Größe von ${datei} stimmt nicht mit ${MANIFEST} überein. Nichts geändert.`, 'pruefung');
  } else if (!team) throw new TokenwearFehler('Ohne Release-Schlüssel und ohne Developer ID lässt sich ein Update nicht prüfen; darum wird nicht aktualisiert.', 'pruefung');
  const sha = sha256(zip);
  if (sha !== m.sha256) throw new TokenwearFehler(`Prüfsumme von ${datei} stimmt nicht mit ${MANIFEST} überein. Nichts geändert.`, 'pruefung');
  pruefen.push(`SHA-256 ${sha.slice(0, 12)}… stimmt`);
  const z = zipAuspacken(zip, ort);
  if (!z.ok) throw new TokenwearFehler(`Auspacken ging nicht: ${z.text}`, 'pruefung');
  const apps = readdirSync(ort).filter((n) => n.endsWith('.app'));
  if (apps.length !== 1) throw new TokenwearFehler('Im Paket muss genau eine App liegen. Nichts geändert.', 'pruefung');
  const neu = join(ort, apps[0]), plist = join(neu, 'Contents', 'Info.plist');
  if (!lstatSync(neu).isDirectory() || !lstatSync(plist, { throwIfNoEntry: false })?.isFile())
    throw new TokenwearFehler('Im Paket fehlt ein eigenständiges App-Verzeichnis mit Info.plist', 'pruefung');
  const kennungNeu = plistWert(plist, 'CFBundleIdentifier'), versionNeu = plistWert(plist, 'CFBundleShortVersionString');
  if (!kennung || kennung !== kennungNeu || (schluessel && kennungNeu !== m.kennung))
    throw new TokenwearFehler(`Das Paket gehört zu einer anderen App (${kennungNeu ?? '?'} statt ${kennung ?? '?'}). Nichts geändert.`, 'pruefung');
  if (versionNeu !== version) throw new TokenwearFehler(`Im Paket steckt Version ${versionNeu ?? '?'}, angekündigt war ${version}. Nichts geändert.`, 'pruefung');
  pruefen.push(`Kennung ${kennung} und Version ${version} stimmen`);
  const sig = schluessel ? appPruefen(neu) : appPruefen(neu, { team, kennung });
  if (!sig.ok) throw new TokenwearFehler(`Die Code-Signatur der neuen Fassung stimmt nicht: ${sig.text.split('\n').pop()}. Nichts geändert.`, 'pruefung');
  pruefen.push(schluessel ? 'Code-Signatur gültig (codesign --verify --deep --strict)' : `Signatur gültig, vom selben Entwickler (Team ${team})`);
  return { neu, app: apps[0], pruefen };
}

// Alle Einträge eines Ordners, ohne Verknüpfungen zu folgen (für die Prüfung des Windows-Pakets)
function eintraege(ordner) {
  const aus = [];
  for (const e of readdirSync(ordner, { withFileTypes: true })) { const p = join(ordner, e.name); aus.push(p); if (e.isDirectory() && !e.isSymbolicLink()) aus.push(...eintraege(p)); }
  return aus;
}

// Windows-Paket prüfen, bevor etwas getauscht wird (auch am Mac, für die Gegenprobe in `version.mjs bereitstellen --github`). Eine Code-Signatur gibt es
// unter Windows nicht: Es zählen Release-Signatur des Manifests (mit plattform windows-x64), Größe, SHA-256, genau ein Programmordner <Ordner> mit
// <Ordner>.exe, node\node.exe und app\ (Engine mit engine.json und windows\start.mjs), keine Verknüpfungen, Kennung und Version in app\engine.json.
//   zip, manifest (schon geholt), kennung (der laufenden App), ordner (Name des Programms, paket-namen.mjs), ort (leerer Ordner), schluessel (Pflicht)
export function windowsPaketPruefen({ zip, manifest: m, kennung, ordner, ort, schluessel }) {
  const datei = basename(zip), version = String(m.version), pruefen = [];
  if (!schluessel) throw new TokenwearFehler('Ohne eingebauten Release-Schlüssel lässt sich ein Windows-Update nicht prüfen; darum wird nicht aktualisiert.', 'pruefung');
  const { fingerabdruck } = signaturPruefen(m, schluessel, kennung, PLATTFORM_WINDOWS);
  pruefen.push(`Release-Signatur gültig (Schlüssel ${fingerabdruck}, Plattform ${PLATTFORM_WINDOWS})`);
  if (statSync(zip).size !== m.groesse) throw new TokenwearFehler(`Größe von ${datei} stimmt nicht mit ${MANIFEST_WINDOWS} überein. Nichts geändert.`, 'pruefung');
  const sha = sha256(zip);
  if (sha !== m.sha256) throw new TokenwearFehler(`Prüfsumme von ${datei} stimmt nicht mit ${MANIFEST_WINDOWS} überein. Nichts geändert.`, 'pruefung');
  pruefen.push(`SHA-256 ${sha.slice(0, 12)}… stimmt`);
  const z = zipAuspacken(zip, ort);
  if (!z.ok) throw new TokenwearFehler(`Auspacken ging nicht: ${z.text}`, 'pruefung');
  const oben = readdirSync(ort);
  if (oben.length !== 1 || oben[0] !== ordner) throw new TokenwearFehler(`Im Paket muss genau der Programmordner ${ordner} liegen (gefunden: ${oben.join(', ') || 'nichts'}). Nichts geändert.`, 'pruefung');
  const neu = join(ort, ordner);
  const link = eintraege(neu).find((p) => lstatSync(p).isSymbolicLink());
  if (link) throw new TokenwearFehler(`Im Paket liegt eine Verknüpfung (${link.slice(neu.length + 1)}). Nichts geändert.`, 'pruefung');
  for (const t of [`${ordner}.exe`, join('node', 'node.exe'), join('app', 'engine.json'), join('app', 'server.mjs'), join('app', 'windows', 'start.mjs')])
    if (!lstatSync(join(neu, t), { throwIfNoEntry: false })?.isFile()) throw new TokenwearFehler(`Im Paket fehlt ${t}. Nichts geändert.`, 'pruefung');
  let e;
  try { e = JSON.parse(readFileSync(join(neu, 'app', 'engine.json'), 'utf8')); } catch { throw new TokenwearFehler('app\\engine.json im Paket ist nicht lesbar. Nichts geändert.', 'pruefung'); }
  const n = paketNamen(e);
  if (!kennung || n.kennung !== kennung || n.kennung !== m.kennung || n.ordner !== ordner)
    throw new TokenwearFehler(`Das Paket gehört zu einer anderen App (${n.kennung} statt ${kennung ?? '?'}). Nichts geändert.`, 'pruefung');
  if (String(e.version) !== version) throw new TokenwearFehler(`Im Paket steckt Version ${e.version ?? '?'}, angekündigt war ${version}. Nichts geändert.`, 'pruefung');
  pruefen.push(`Kennung ${kennung} und Version ${version} stimmen`);
  return { neu, pruefen };
}

// Windows: Programmordner tauschen. Neue Fassung und Sicherung liegen unter %LOCALAPPDATA%\<Ordner> (gleiches Laufwerk wie der Programmordner unter
// %LOCALAPPDATA%\Programs, damit Verschieben nur Umbenennen ist), die Daten unter %APPDATA%\<Ordner> bleiben, wo sie sind.
async function aktualisierenWindows(einst, probe, f, s) {
  const schluessel = eingebauterSchluessel();
  if (!schluessel) throw new TokenwearFehler('Ohne eingebauten Release-Schlüssel nimmt die Windows-Fassung kein Update an.', 'pruefung');
  if (!process.env.LOCALAPPDATA) throw new TokenwearFehler('LOCALAPPDATA ist nicht gesetzt: kein Ort für die neue Fassung. Nichts geändert.', 'pruefung');
  const eigen = engineLesen(), n = paketNamen(eigen), lokal = join(process.env.LOCALAPPDATA, n.ordner);
  const wurzelVon = (p) => parse(p).root.toLowerCase();
  if (wurzelVon(lokal) !== wurzelVon(f.app)) throw new TokenwearFehler(`Programmordner ${f.app} liegt auf einem anderen Laufwerk als ${lokal}. Bitte mit dem Installer neu installieren. Nichts geändert.`, 'pruefung');
  const m = await manifestHolen(s.quelle, 'windows'), version = String(m.version), datei = basename(String(m.datei));   // nur ein Dateiname aus der Quelle
  if (vergleichen(version, s.version) <= 0) throw new TokenwearFehler('Die Quelle hat sich während der Prüfung geändert', 'quelle');
  const sammlung = join(lokal, 'aktualisierung');
  mkdirSync(sammlung, { recursive: true });
  const ort = mkdtempSync(join(sammlung, 'paket-')), zip = join(ort, datei), neuOrt = join(ort, 'neu');
  let uebergeben = false;
  try {
    if (istUrl(s.quelle)) await herunterladen(new URL(datei, ordnerUrl(s.quelle)), zip, m.groesse, 600000, `Paket ${datei}`);
    else copyFileSync(join(s.quelle, datei), zip);
    const { neu, pruefen } = windowsPaketPruefen({ zip, manifest: m, kennung: n.kennung, ordner: n.ordner, ort: neuOrt, schluessel });
    const vorige = join(lokal, 'vorige', `${n.ordner} ${s.version}`);
    if (lstatSync(vorige, { throwIfNoEntry: false })) throw new TokenwearFehler(`Sicherungsziel schon belegt: ${vorige}. Nichts geändert.`, 'pruefung');
    const text = [...pruefen.map((t) => `✓ ${t}`), `${s.name} ${s.version} schließt sich und liegt danach in ${vorige}`, `${s.name} ${version} kommt nach ${f.app} und startet`];
    if (probe) return { ok: true, probe: true, von: s.version, auf: version, text: ['Probe, es wird nichts ersetzt:', ...text] };
    rmSync(zip, { force: true });
    const r = windowsErsetzen({ alt: f.app, neu, vorige, exe: `${n.ordner}.exe`, appId: n.appId, version, protokoll: join(sammlung, 'letzte.log'), helferOrt: ort });
    if (!r.ok) throw new TokenwearFehler(r.text, 'aktualisieren');
    uebergeben = !!r.pid;
    return { ok: true, von: s.version, auf: version, text: [...text, r.text] };
  } finally { if (!uebergeben) rmSync(ort, { recursive: true, force: true }); }
}

// Nutzer-App aktualisieren (nur auf Klick oder Befehl des Nutzers). --probe prüft alles und ersetzt nichts.
export async function aktualisieren(einst, { probe = false } = {}, f = fassung()) {
  if (f.art !== 'nutzer') throw new TokenwearFehler('Die Dev-Fassung läuft aus dem Arbeitsordner und aktualisiert sich nicht selbst (dort: git pull). Aktualisieren gibt es in der Nutzer-App.', 'fassung');
  if (!f.app) throw new TokenwearFehler('Diese Bedienprobe läuft ohne App-Paket und aktualisiert nichts.', 'fassung');
  const s = await versionStand(einst, f);
  if (!s.quelle) throw new TokenwearFehler('Keine Quelle für Versionen eingestellt (einstellungen.json → aktualisierung.quelle).', 'quelle');
  if (s.fehler) throw new TokenwearFehler(`Quelle ${s.quelle}: ${s.fehler}`, 'quelle');
  if (!s.neuer) return { ok: true, aktuell: true, text: [`${s.name} ${s.version} ist die neueste Version.`] };
  if (f.plattform === 'windows') return aktualisierenWindows(einst, probe, f, s);
  const schluessel = eingebauterSchluessel();
  // Alter Weg: Wer die laufende App signiert hat, muss auch die neue signiert haben (Team-Kennung zur Laufzeit aus der laufenden App, nie aus der Quelle)
  const team = schluessel ? null : teamKennung(f.app);
  if (!schluessel && !team) throw new TokenwearFehler('Die laufende App trägt keine Team-Kennung (nicht mit einer Developer ID signiert). Ohne sie lässt sich nicht prüfen, wer eine neue Fassung signiert hat; darum wird nicht aktualisiert.', 'pruefung');
  const m = await manifestHolen(s.quelle, 'mac'), version = String(m.version), datei = basename(String(m.datei));   // nur ein Dateiname aus der Quelle
  if (vergleichen(version, s.version) <= 0) throw new TokenwearFehler('Die Quelle hat sich während der Prüfung geändert', 'quelle');
  const sammlung = join(einst.daten, 'aktualisierung');
  mkdirSync(sammlung, { recursive: true });
  const ort = mkdtempSync(join(sammlung, 'paket-')), zip = join(ort, datei), neuOrt = join(ort, 'neu');
  let uebergeben = false;
  try {
    if (istUrl(s.quelle)) await herunterladen(new URL(datei, ordnerUrl(s.quelle)), zip, m.groesse, 600000, `Paket ${datei}`);
    else copyFileSync(join(s.quelle, datei), zip);
    const kennung = plistWert(join(f.app, 'Contents', 'Info.plist'), 'CFBundleIdentifier');
    const { neu, app, pruefen } = paketPruefen({ zip, manifest: m, kennung, ort: neuOrt, team, schluessel });
    const ziel = join(dirname(f.app), app);
    if (ziel !== f.app && lstatSync(ziel, { throwIfNoEntry: false }))
      throw new TokenwearFehler(`Ziel schon belegt: ${ziel}. Nichts geändert.`, 'pruefung');
    const qu = quarantaeneEntfernen(neu);   // erst nach allen Prüfungen, nur an der neuen Fassung
    if (!qu.ok) throw new TokenwearFehler(`Quarantäne-Markierung ließ sich nicht entfernen: ${qu.text}. Nichts geändert.`, 'pruefung');
    const vorige = join(einst.daten, 'aktualisierung', 'vorige', `${basename(f.app, '.app')} ${s.version}.app`);
    if (lstatSync(vorige, { throwIfNoEntry: false }))
      throw new TokenwearFehler(`Sicherungsziel schon belegt: ${vorige}. Nichts geändert.`, 'pruefung');
    const text = [...pruefen.map((t) => `✓ ${t}`), `${s.name} ${s.version} schließt sich und liegt danach in ${vorige}`, `${basename(ziel, '.app')} ${version} kommt an ${ziel} und startet`];
    if (probe) return { ok: true, probe: true, von: s.version, auf: version, text: ['Probe, es wird nichts ersetzt:', ...text] };
    // Prozesse genau dieser App (Programm im Paket), damit der Helfer nur sie beendet
    const eigene = prozesse().filter((p) => p.befehl.startsWith(`${f.app}/`)).map((p) => p.pid);
    const r = selbstErsetzen({ alt: f.app, neu, ziel, vorige, pids: eigene, protokoll: join(einst.daten, 'aktualisierung', 'letzte.log') });
    if (!r.ok) throw new TokenwearFehler(r.text, 'aktualisieren');
    uebergeben = !!r.pid;
    rmSync(zip, { force: true });
    return { ok: true, von: s.version, auf: version, text: [...text, r.text] };
  } finally { if (!uebergeben) rmSync(ort, { recursive: true, force: true }); }
}
