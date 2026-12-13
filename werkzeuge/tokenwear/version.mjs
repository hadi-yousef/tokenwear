// Nutzer-App und Aktualisierung aus einem Ordner oder über HTTPS (auch GitHub Releases mit Weiterleitungen).
// Zwei Prüfwege, nie ganz ohne Prüfung:
//   Mit eingebautem Release-Schlüssel (engine.json → aktualisierung.schluessel): SHA-256, Größe, Ed25519-Signatur des Manifests, Fingerabdruck,
//   Kennung, höhere Version, genau eine App und eine gültige Code-Signatur (codesign --verify --deep --strict, ad hoc genügt).
//   Ohne Schlüssel (ältere Fassungen): wie bisher SHA-256, Kennung, Version und die Developer ID desselben Teams wie bei der laufenden App.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { WURZEL } from '../stand.mjs';
import { paketNamen } from '../paket-namen.mjs';
import { engineLesen, pfad } from './einstellungen.mjs';
import { TokenwearFehler } from './speicher.mjs';
import { appPruefen, plistWert, prozesse, quarantaeneEntfernen, selbstErsetzen, teamKennung, zipAuspacken } from './plattform.mjs';
import { signaturPruefen } from './release.mjs';

// Name des Manifests aus engine.json (aktualisierung.manifest), früher fest spind.json
export const MANIFEST = engineLesen().aktualisierung?.manifest || 'tokenwear.json';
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
export function fassung(wurzel = WURZEL) {
  if (process.env.TOKENWEAR_FASSUNG === 'dev') return { art: 'dev', app: null };
  // Nur für Bedienproben der Nutzer-Oberfläche: Nutzer-Fassung ohne App-Paket, aktualisiert nichts
  if (process.env.TOKENWEAR_FASSUNG === 'nutzer-probe') return { art: 'nutzer', app: null };
  const m = /^(.*\.app)\/Contents\/Resources\/engine\/?$/.exec(wurzel);
  return m ? { art: 'nutzer', app: m[1] } : { art: 'dev', app: null };
}

// Versionen vergleichen (1.10.0 > 1.9.2): >0 wenn a neuer ist
export function vergleichen(a, b) {
  const z = (v) => String(v).split(/[.+-]/).map((x) => Number.parseInt(x, 10) || 0), x = z(a), y = z(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return Math.sign(d); }
  return 0;
}

// Abruf über HTTPS. fetch folgt Weiterleitungen (GitHub: 302 auf releases/download/… und weiter zum Speicher); das Ziel muss HTTPS bleiben.
async function holen(url, ms, was) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), cache: 'no-store', redirect: 'follow' });
  if (!r.ok) throw new TokenwearFehler(`${was}: Antwort ${r.status}`, 'quelle');
  if (!istUrl(r.url)) throw new TokenwearFehler(`${was}: Weiterleitung auf eine Adresse ohne HTTPS. Nichts geändert.`, 'quelle');
  return r;
}

async function manifestHolen(quelle) {
  let m;
  if (istUrl(quelle)) {
    const text = await (await holen(new URL(MANIFEST, ordnerUrl(quelle)), 6000, MANIFEST)).text();
    try { m = JSON.parse(text); } catch { throw new Error(`${MANIFEST} ist kein gültiges JSON`); }
  } else {
    const ort = pfad(quelle);
    if (!existsSync(ort)) throw new Error(`Ordner nicht erreichbar (${ort})`);
    if (!existsSync(join(ort, MANIFEST))) throw new Error(`${MANIFEST} fehlt in ${ort}`);
    m = JSON.parse(readFileSync(join(ort, MANIFEST), 'utf8'));
  }
  const eigen = engineLesen(), { kennung } = paketNamen(eigen);
  if (m && Object.hasOwn(m, 'kennung') && m.kennung !== kennung)
    throw new Error(MANIFEST + ' enthält eine fremde Paket-Kennung');
  if (typeof m?.name !== 'string' || !m.name.trim() || (!Object.hasOwn(m, 'kennung') && m.name !== eigen.name) || !/^\d+\.\d+\.\d+$/.test(m.version) || typeof m.datei !== 'string' ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._ -]*\.zip$/.test(m.datei) || !/^[0-9a-f]{64}$/.test(m.sha256))
    throw new Error(MANIFEST + ' enthält ungültige Paketangaben (name, version, datei, sha256)');
  // Mit eingebautem Schlüssel zählt nur ein signiertes Manifest; ein verändertes erscheint gar nicht erst als neue Version
  const schluessel = eingebauterSchluessel(eigen);
  if (schluessel) signaturPruefen(m, schluessel, kennung);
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
    const m = await manifestHolen(quelle);
    aus.neueste = { version: String(m.version), datum: m.datum ?? null, groesse: Number(m.groesse) || null, notizen: (Array.isArray(m.notizen) ? m.notizen : []).map(String).slice(0, 12) };
    aus.neuer = vergleichen(m.version, aus.version) > 0;
  } catch (err) { aus.fehler = err.message; }
  aus.grund = aus.fehler || (f.art !== 'nutzer' ? 'Dev-Fassung aus dem Arbeitsordner' :
    !aus.neuer ? 'Die Version ist aktuell' : !eingebauterSchluessel(e) && !teamKennung(f.app) ? 'Die laufende App hat keine Developer ID' : null);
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

// Nutzer-App aktualisieren (nur auf Klick oder Befehl des Nutzers). --probe prüft alles und ersetzt nichts.
export async function aktualisieren(einst, { probe = false } = {}, f = fassung()) {
  if (f.art !== 'nutzer') throw new TokenwearFehler('Die Dev-Fassung läuft aus dem Arbeitsordner und aktualisiert sich nicht selbst (dort: git pull). Aktualisieren gibt es in der Nutzer-App.', 'fassung');
  if (!f.app) throw new TokenwearFehler('Diese Bedienprobe läuft ohne App-Paket und aktualisiert nichts.', 'fassung');
  const s = await versionStand(einst, f);
  if (!s.quelle) throw new TokenwearFehler('Keine Quelle für Versionen eingestellt (einstellungen.json → aktualisierung.quelle).', 'quelle');
  if (s.fehler) throw new TokenwearFehler(`Quelle ${s.quelle}: ${s.fehler}`, 'quelle');
  if (!s.neuer) return { ok: true, aktuell: true, text: [`${s.name} ${s.version} ist die neueste Version.`] };
  const schluessel = eingebauterSchluessel();
  // Alter Weg: Wer die laufende App signiert hat, muss auch die neue signiert haben (Team-Kennung zur Laufzeit aus der laufenden App, nie aus der Quelle)
  const team = schluessel ? null : teamKennung(f.app);
  if (!schluessel && !team) throw new TokenwearFehler('Die laufende App trägt keine Team-Kennung (nicht mit einer Developer ID signiert). Ohne sie lässt sich nicht prüfen, wer eine neue Fassung signiert hat; darum wird nicht aktualisiert.', 'pruefung');
  const m = await manifestHolen(s.quelle), version = String(m.version), datei = basename(String(m.datei));   // nur ein Dateiname aus der Quelle
  if (vergleichen(version, s.version) <= 0) throw new TokenwearFehler('Die Quelle hat sich während der Prüfung geändert', 'quelle');
  const sammlung = join(einst.daten, 'aktualisierung');
  mkdirSync(sammlung, { recursive: true });
  const ort = mkdtempSync(join(sammlung, 'paket-')), zip = join(ort, datei), neuOrt = join(ort, 'neu');
  let uebergeben = false;
  try {
    if (istUrl(s.quelle)) writeFileSync(zip, Buffer.from(await (await holen(new URL(datei, ordnerUrl(s.quelle)), 600000, `Paket ${datei}`)).arrayBuffer()));
    else copyFileSync(join(s.quelle, datei), zip);
    const kennung = plistWert(join(f.app, 'Contents', 'Info.plist'), 'CFBundleIdentifier');
    const { neu, app, pruefen } = paketPruefen({ zip, manifest: m, kennung, ort: neuOrt, team, schluessel });
    const ziel = join(dirname(f.app), app);
    if (ziel !== f.app && lstatSync(ziel, { throwIfNoEntry: false }))
      throw new TokenwearFehler(`Ziel schon belegt: ${ziel}. Nichts geändert.`, 'pruefung');
    const qu = quarantaeneEntfernen(neu);   // erst nach allen Prüfungen, nur an der neuen Fassung
    if (!qu.ok) throw new TokenwearFehler(`Quarantäne-Markierung ließ sich nicht entfernen: ${qu.text}. Nichts geändert.`, 'pruefung');
    const vorige = join(einst.daten, 'aktualisierung', 'vorige', `${basename(f.app, '.app')} ${s.version}.app`);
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
