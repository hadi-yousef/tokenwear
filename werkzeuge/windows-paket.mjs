#!/usr/bin/env node
// Bau-Satz für die Windows-Fassung (x64). Läuft am Mac und lädt nichts: Engine aus Git (committeter Stand, werkzeuge/paket-quelle.mjs), dazu windows/
// mit den Namen aus engine.json (werkzeuge/paket-namen.mjs): huelle.cs und installer.iss mit eingesetzten Namen, paket-name.json für bauen.ps1 und
// probe.ps1, symbol.ico aus dem App-Symbol (app/icon.png oder app/icon.swift, werkzeuge/icon.mjs), stand.txt mit dem Commit. Installer und ZIP baut dann
// windows/bauen.ps1 am Windows-Rechner (Inno Setup 7, eigenes Node, WebView2-Hülle), die Probe macht windows/probe.ps1 dort in einem Test-Benutzerordner.
// Die drei Downloads stehen mit Größe und Prüfsumme in windows/werkzeuge.json.
//   node werkzeuge/windows-paket.mjs [--ziel <ordner>]
// Ergebnis: ausgabe/pakete/windows/<Ordner>-<Version>/ (Bau-Satz) und daneben <Ordner>-<Version>-bausatz.zip. Rückgabe 0, 1 Fehler, 2 ohne Version.
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WURZEL } from './stand.mjs';
import { paketNamen } from './paket-namen.mjs';
import { quelleAusGit } from './paket-quelle.mjs';
import { iconQuelle } from './icon.mjs';
import { ende } from './beenden.mjs';

// Dateien aus windows/, die nur zum Bauen da sind. Ins Programm kommt aus app\windows nur start.mjs (bauen.ps1 prüft das).
export const BAUTEILE = ['huelle.cs', 'installer.iss', 'bauen.ps1', 'probe.ps1', 'werkzeuge.json'];
// Größen im Windows-Symbol: Explorer, Taskleiste, Startmenü und Kacheln
export const ICO_GROESSEN = [16, 24, 32, 48, 64, 128, 256];

// Platzhalter einsetzen. In C#-Zeichenketten und Inno-Texten stören nur " und \ (C#) bzw. { (Inno): die werden ersetzt.
export function einsetzen(text, n) {
  const sicher = (t) => String(t).replace(/["\\{}]/g, '');
  const v4 = `${String(n.version).split('.').map((x) => parseInt(x, 10) || 0).concat([0, 0, 0, 0]).slice(0, 4).join('.')}`;
  return text.replaceAll('@NAME@', sicher(n.name)).replaceAll('@ORDNER@', n.ordner).replaceAll('@APPID@', n.appId).replaceAll('@KURZ@', sicher(n.kurz || n.name)).replaceAll('@VERSION4@', v4);
}

// PNG-Bilder in eine ICO-Datei packen (Windows Vista und neuer lesen PNG im ICO), ohne Fremdprogramm. bilder: [{ groesse, png }]
export function icoAusPngs(bilder) {
  const kopf = Buffer.alloc(6); kopf.writeUInt16LE(0, 0); kopf.writeUInt16LE(1, 2); kopf.writeUInt16LE(bilder.length, 4);
  let versatz = 6 + 16 * bilder.length;
  const verzeichnis = bilder.map(({ groesse, png }) => {
    const e = Buffer.alloc(16), g = groesse >= 256 ? 0 : groesse;
    e.writeUInt8(g, 0); e.writeUInt8(g, 1); e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(png.length, 8); e.writeUInt32LE(versatz, 12);
    versatz += png.length; return e;
  });
  return Buffer.concat([kopf, ...verzeichnis, ...bilder.map((b) => b.png)]);
}

// Symbol aus app/icon.png oder app/icon.swift (dieselbe Regel wie am Mac). Nur am Mac (swift, sips); ohne Quelle oder anderswo null.
function symbolBauen(wurzel, ziel) {
  const q = iconQuelle(join(wurzel, 'app'));
  if (!q || process.platform !== 'darwin') return false;
  const t = mkdtempSync(join(tmpdir(), 'win-symbol-'));
  try {
    const gross = join(t, 'gross.png');
    const a = q.art === 'bild' ? spawnSync('sips', ['-z', '1024', '1024', q.datei, '--out', gross]) : spawnSync('swift', [q.datei, gross], { timeout: 300e3 });
    if (a.status !== 0) return false;
    const bilder = [];
    for (const g of ICO_GROESSEN) {
      const p = join(t, `${g}.png`);
      if (spawnSync('sips', ['-z', String(g), String(g), gross, '--out', p]).status !== 0) return false;
      bilder.push({ groesse: g, png: readFileSync(p) });
    }
    writeFileSync(ziel, icoAusPngs(bilder));
    return true;
  } finally { rmSync(t, { recursive: true, force: true }); }
}

export function bausatz(wurzel, ziel) {
  const e = JSON.parse(readFileSync(join(wurzel, 'engine.json'), 'utf8')), n = paketNamen(e);
  if (!n.version) { const x = new Error('engine.json ohne "version" (z. B. "0.1.0"): ohne Version gibt es kein Paket'); x.code = 2; throw x; }
  const ordner = join(ziel, `${n.ordner}-${n.version}`); rmSync(ordner, { recursive: true, force: true });
  const { commit } = quelleAusGit(wurzel, ordner);
  const W = join(ordner, 'windows'); mkdirSync(W, { recursive: true });
  for (const f of ['huelle.cs', 'installer.iss']) writeFileSync(join(W, f), einsetzen(readFileSync(join(wurzel, 'windows', f), 'utf8'), n));
  for (const f of ['bauen.ps1', 'probe.ps1', 'werkzeuge.json', 'start.mjs']) copyFileSync(join(wurzel, 'windows', f), join(W, f));
  writeFileSync(join(W, 'paket-name.json'), `${JSON.stringify({ name: n.name, ordner: n.ordner, appId: n.appId, version: n.version, kennung: n.kennung }, null, 2)}\n`);
  writeFileSync(join(W, 'stand.txt'), `${commit}\n`);
  const symbol = symbolBauen(wurzel, join(W, 'symbol.ico'));
  if (!symbol) { let iss = readFileSync(join(W, 'installer.iss'), 'utf8'); iss = iss.replace(/^SetupIconFile=.*\n/m, ''); writeFileSync(join(W, 'installer.iss'), iss); }
  return { ordner, namen: n, commit, symbol };
}

// ZIP neben dem Bau-Satz (<Ordner>-<Version>-bausatz.zip); gibt den Pfad zurück, ohne ZIP-Programm null. Am Mac ohne Ressourcen, erweiterte Attribute
// und Quarantäne: Sonst legt ditto für jede Datei mit erweiterten Attributen (seit macOS 15 fast alle, etwa com.apple.provenance) einen ._-Eintrag an,
// und bauen.ps1 bricht am Windows-Rechner ab. Entscheidend ist --norsrc: Mit --noextattr allein schreibt ditto die ._-Einträge weiter.
export function bausatzZip(ordner) {
  const zip = `${ordner}-bausatz.zip`; rmSync(zip, { force: true });
  const z = process.platform === 'darwin' ? spawnSync('ditto', ['-c', '-k', '--norsrc', '--noextattr', '--noqtn', '--keepParent', ordner, zip]) : spawnSync('zip', ['-qr', zip, '.'], { cwd: ordner });
  return z.status === 0 ? zip : null;
}

if ((await import('./als-befehl.mjs')).alsBefehl(import.meta.url)) {
  const i = process.argv.indexOf('--ziel'), ziel = i > 0 ? process.argv[i + 1] : join(WURZEL, 'ausgabe', 'pakete', 'windows');
  try {
    const b = bausatz(WURZEL, ziel), zip = bausatzZip(b.ordner);
    console.log(`✓ Bau-Satz für ${b.namen.name} ${b.namen.version} (Commit ${b.commit.slice(0, 12)}): ${b.ordner}${zip ? `\n  ${zip}` : ''}`);
    console.log('  Am Windows-Rechner: powershell -NoProfile -ExecutionPolicy Bypass -File windows\\bauen.ps1 -Quelle <Bau-Satz> -Downloads <Ordner mit den Dateien aus windows\\werkzeuge.json> -Iscc <ISCC.exe> -Ziel <Temp-Ordner>');
    console.log(`  Danach: windows\\probe.ps1 -Setup <${b.namen.ordner}-Setup-${b.namen.version}.exe> -Arbeit <neuer Temp-Ordner>`);
    if (!b.symbol) console.log('  ohne symbol.ico (kein App-Symbol oder nicht am Mac gebaut): der Installer nimmt das Standard-Symbol');
    ende(0);
  } catch (e) { if (e?.constructor?.name === 'Ende') throw e; console.error(`✗ ${e.message}`); ende(e.code === 2 ? 2 : 1); }
}
