// Regeln der Pflichtprüfung (werkzeuge/check.mjs), die eigene Tests haben (tests/check-regeln.test.mjs). Hier statt in check.mjs, weil check.mjs beim
// Einbinden sofort prüft; so lässt sich jede Regel mit einem absichtlichen Fehler rot sehen.
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

// Regel 3: Systemaufrufe nur in werkzeuge/plattform.mjs. Erkennt spawn, spawnSync, execFile und execFileSync mit Programmen, die etwas außerhalb der
// Engine auslösen, feste /Applications-Pfade und execSync. execFile fehlte bis 18.11.2026: In der neuen Content Engine wurde so an der Sperre
// ENGINE_NICHT_OEFFNEN vorbei geöffnet, und die Prüfung blieb grün.
export const SYSTEM = /(?:spawn|execFile)(?:Sync)?\(\s*['"](?:open|ps|pkill|killall|osascript|xdg-open|taskkill|cmd|explorer|start)['"]|['"]\/Applications\/|execSync\(/;
export const systemAufruf = (text) => SYSTEM.test(text);
// darf hier nicht geändert werden, siehe werkzeuge/abgleich.mjs des Baukastens)
export const SYSTEM_AUSNAHMEN = /(^|\/)(plattform|check|check-regeln)\.mjs$/;
export const systemVerstoss = (datei, text) => !SYSTEM_AUSNAHMEN.test(datei.split('\\').join('/')) && systemAufruf(text);

// Regel 9: Die Mac-Hülle übersetzt. Beim Angleichen ging main.swift ohne Konflikt zusammen, baute aber nicht (Methode doppelt),
// und npm run check war grün. swiftc -typecheck prüft alle Swift-Dateien der Hülle ohne zu bauen (gemessen an der Vorlage: 0,26 s). Ohne swiftc
// (Windows, Linux, Mac ohne Xcode-Werkzeuge) oder ohne Hülle wird übersprungen. Gibt { ok, uebersprungen, text } zurück.
export function huelleUebersetzt(wurzel, { swiftc = process.env.ENGINE_SWIFTC || 'swiftc' } = {}) {
  const ordner = join(wurzel, 'app', 'Sources', 'Engine');
  if (!existsSync(ordner)) return { ok: true, uebersprungen: true, text: 'Mac-Hülle: keine (app/Sources/Engine fehlt)' };
  const dateien = readdirSync(ordner).filter((f) => f.endsWith('.swift')).map((f) => join(ordner, f));
  if (!dateien.length) return { ok: true, uebersprungen: true, text: 'Mac-Hülle: keine Swift-Datei' };
  if (process.platform !== 'darwin') return { ok: true, uebersprungen: true, text: 'Mac-Hülle: nicht geprüft (kein Mac)' };
  const r = spawnSync(swiftc, ['-typecheck', ...dateien], { encoding: 'utf8', timeout: 120000 });
  if (r.error?.code === 'ENOENT') return { ok: true, uebersprungen: true, text: 'Mac-Hülle: nicht geprüft (swiftc fehlt, Xcode-Befehlszeilenwerkzeuge)' };
  if (r.status === 0) return { ok: true, uebersprungen: false, text: `Mac-Hülle übersetzt (swiftc -typecheck, ${dateien.length} Datei${dateien.length === 1 ? '' : 'en'})` };
  const zeilen = `${r.stderr}${r.stdout}`.split('\n').filter((z) => /error:/.test(z)).slice(0, 6).map((z) => z.replace(wurzel, '.'));
  return { ok: false, uebersprungen: false, text: `Mac-Hülle übersetzt nicht (swiftc -typecheck):\n${zeilen.join('\n') || r.error?.message || `Ende mit ${r.status}`}` };
}

// Regel 2b: Jeder Weg des Servers ist ein Werkzeug oder steht mit Grund in aktionen.keinWerkzeug (werkzeuge/aktionen.mjs).
// Gesucht wird im Code des Servers (server.mjs, werkzeuge/*.mjs, 3d/werkzeuge/*.mjs und engine.json → pflicht.wegeOrdner), ohne Kommentare, nach Wegen unter
// /api/: als Text ('/api/app/lager/neu'; endet er mit /, gilt alles darunter: '/api/app/education/' → /api/app/education/*) und als regulärer Ausdruck
// (/^\/api\/app\/lager\/([^/]+)\/(oeffnen|finder)$/ → /api/app/lager/:x/oeffnen und …/finder). Wege, die ein Modul selbst nach Teilen verteilt
// (was === 'notiz'), sieht diese Suche nur als Ganzes; sie fallen auf, sobald ein Test sie ruft (ENGINE_WEGE_PROTOKOLL im Web-Server, Pflichtprüfung).
// Ergebnis: [{ weg, datei }] im Code; wegeAbdeckung: die davon, die im Verzeichnis fehlen.
function ohneKommentare(t) {
  return t.replace(/\/\*[\s\S]*?\*\//g, (b) => b.replace(/[^\n]/g, ' ')).split('\n').map((z) => z.replace(/(^|\s)\/\/.*$/, '$1')).join('\n');
}
// Inhalt eines regulären Ausdrucks ab /^ bis zum schließenden / (Zeichenklassen wie [^/] beachtet)
function regexInhalt(t, i) {
  let k = false;
  for (let j = i; j < t.length && t[j] !== '\n'; j++) {
    const c = t[j];
    if (c === '\\') { j++; continue; }
    if (c === '[') k = true; else if (c === ']') k = false; else if (c === '/' && !k) return t.slice(i, j);
  }
  return null;
}
function regexWege(inhalt) {
  let r = inhalt.replace(/\$$/, ''), unten = false;
  // (\/|$) am Ende heißt „der Weg oder etwas darunter“ (Prüfung im Web-Server): zählt als der Weg selbst, nicht als eigener Unterweg
  if (/\(\\\/\|\$\)$/.test(r)) r = r.replace(/\(\\\/\|\$\)$/, '');
  let varianten = [r];
  for (;;) {   // Gruppen nur aus Wörtern: (a|b) → beide
    const neu = varianten.flatMap((v) => { const m = /\((?:\?:)?([\w-]+(?:\|[\w-]+)+)\)/.exec(v); return m ? m[1].split('|').map((a) => v.slice(0, m.index) + a + v.slice(m.index + m[0].length)) : null; });
    if (neu.some((x) => x === null)) break; varianten = neu;
  }
  return varianten.flatMap((v) => {
    let p = v.replace(/\((?:\?:)?[^()]*\)|\[[^\]]*\][+*]?|\\w[+*]|\.[+*]/g, ':x').replace(/\\\//g, '/').replace(/\\\./g, '.');
    const kaputt = p.search(/[\\()[\]|*+?{}^$]/); if (kaputt >= 0) { p = p.slice(0, p.lastIndexOf('/', kaputt) + 1); unten = true; }
    p = p.replace(/\/+$/, (s) => (s && !unten ? '' : '/'));
    return unten ? [p.replace(/\/$/, ''), `${p.replace(/\/$/, '')}/*`] : [p];
  });
}
export function wegeImCode(wurzel, { ordner = [] } = {}) {
  const dateien = ['server.mjs', ...['werkzeuge', join('3d', 'werkzeuge'), ...ordner].flatMap((d) => (existsSync(join(wurzel, d)) ? readdirSync(join(wurzel, d)).filter((f) => /\.m?js$/.test(f)).map((f) => join(d, f)) : []))]
    .filter((f) => existsSync(join(wurzel, f)));
  const aus = new Map();
  for (const f of dateien) {
    const t = ohneKommentare(readFileSync(join(wurzel, f), 'utf8'));
    for (const m of t.matchAll(/(['"`])(\/api\/[^'"`\s$?#]*)/g)) { const p = m[2].endsWith('/') ? `${m[2]}*` : m[2]; if (!aus.has(p)) aus.set(p, f.split('\\').join('/')); }
    for (const m of t.matchAll(/\/\^\\\/api\\\//g)) {
      const inhalt = regexInhalt(t, m.index + 2); if (!inhalt) continue;
      for (const p of regexWege(inhalt)) if (p.startsWith('/api/') && !aus.has(p)) aus.set(p, f.split('\\').join('/'));
    }
  }
  return [...aus].map(([weg, datei]) => ({ weg, datei })).sort((a, b) => a.weg.localeCompare(b.weg));
}
// Deckt ein Muster des Verzeichnisses (teile mit :x und * am Ende) einen gefundenen Weg (gleich welche Methode)? Ein gefundener Weg …/* ist gedeckt, wenn
// das Verzeichnis darunter etwas nennt (eine Aktion oder einen Eintrag ohne Werkzeug); der Weg selbst deckt seine Unterwege nicht (vorher
// galt /api/app/werkstatt/* durch werkstatt_lesen auf /api/app/werkstatt als gedeckt)
export function wegGedeckt(teile, gefunden) {
  const g = gefunden.split('/').filter(Boolean), unten = g.at(-1) === '*', gg = unten ? g.slice(0, -1) : g;
  for (let i = 0; i < teile.length; i++) {
    if (teile[i] === '*' && i === teile.length - 1) return gg.length > i || (unten && gg.length === i);
    if (i >= gg.length) return unten;
    if (teile[i] !== gg[i] && !teile[i].startsWith(':') && !gg[i].startsWith(':')) return false;
  }
  return !unten && teile.length === gg.length;
}
export function wegeAbdeckung(wurzel, verzeichnis, { ordner = [] } = {}) {
  const muster = [...verzeichnis.alle.filter((x) => x.muster).map((x) => x.muster.teile), ...verzeichnis.kein.filter((k) => k.muster).map((k) => k.muster.teile)];
  return wegeImCode(wurzel, { ordner }).filter(({ weg }) => !muster.some((t) => wegGedeckt(t, weg)));
}

// Regel 2c: Jedes Skript in werkzeuge/ (oder 3d/werkzeuge/), das ein Agent laut seiner Anleitung ruft, ist ein Werkzeug
// (aktionen.eigene mit befehl) oder steht mit Grund in aktionen.keinWerkzeug ({ "befehl": "werkzeuge/x.mjs", "grund": "…" }). Sonst ruft der Agent es per
// Bash, und der Nutzer sieht nicht, was passiert. Gelesen werden AGENTS.md, docs/BEFEHLE.md, vorlagen/AGENTS.md und der Systemtext des Agent-Chats
// (engine.json → agent.zusatz); gesucht nach „node|python3|python|bash|sh werkzeuge/…“ und „npm run <name>“ (über die Skripte in package.json). Skripte,
// die es in der Engine nicht gibt, zählen nicht. Ergebnis: [{ skript, datei }].
export const BEFEHL_DOKUMENTE = ['AGENTS.md', 'README.md', join('docs', 'BEFEHLE.md')];
const SKRIPT = /\b(?:node|python3?|bash|sh)\s+(?:\.\/)?((?:3d\/)?werkzeuge\/[\w./-]+?\.(?:mjs|cjs|js|py|sh))\b/g;
export function befehleInDoku(wurzel, { engine = null, dokumente = BEFEHL_DOKUMENTE } = {}) {
  let e = engine; if (!e) { try { e = JSON.parse(readFileSync(join(wurzel, 'engine.json'), 'utf8')); } catch { e = {}; } }
  let skripte = {}; try { skripte = JSON.parse(readFileSync(join(wurzel, 'package.json'), 'utf8')).scripts ?? {}; } catch { /* ohne package.json */ }
  const texte = dokumente.filter((d) => existsSync(join(wurzel, d))).map((d) => [d.split('\\').join('/'), readFileSync(join(wurzel, d), 'utf8')]);
  const aus = new Map();
  for (const [datei, t] of texte) {
    const funde = [...t.matchAll(SKRIPT)].map((m) => m[1]);
    for (const m of t.matchAll(/\bnpm run ([\w:.-]+)/g)) for (const x of String(skripte[m[1]] ?? '').matchAll(SKRIPT)) funde.push(x[1]);
    for (const f of funde) if (!aus.has(f) && existsSync(join(wurzel, f))) aus.set(f, datei);
  }
  return [...aus].map(([skript, datei]) => ({ skript, datei })).sort((a, b) => a.skript.localeCompare(b.skript));
}
export const befehleAbdeckung = (wurzel, verzeichnis, opt = {}) => befehleInDoku(wurzel, opt).filter(({ skript }) => !verzeichnis.skriptVon(skript));

// Regel 9b: Das Bau-Skript der Mac-App (app/bauen.sh) läuft. Schritt 9 prüfte nur die Swift-Dateien; ein beim Angleichen kaputtes Skript rutschte
// sips, iconutil, codesign und alles, was nach außen ginge (xcrun, open, osascript, security …), mit eigenem HOME und ohne --einbauen. Grün, wenn das Skript
// endet und app/build/<Name>.app/Contents/Info.plist mit CFBundleExecutable schreibt. Ohne Skript oder nicht am Mac: übersprungen. Ergebnis { ok, uebersprungen, text }.
export function bauSkriptProbe(wurzel) {
  const skript = join(wurzel, 'app', 'bauen.sh');
  if (!existsSync(skript)) return { ok: true, uebersprungen: true, text: 'Bau-Skript: keins (app/bauen.sh fehlt)' };
  if (process.platform !== 'darwin') return { ok: true, uebersprungen: true, text: 'Bau-Skript: nicht geprüft (kein Mac)' };
  const syntax = spawnSync('sh', ['-n', skript], { encoding: 'utf8' });
  if (syntax.status !== 0) return { ok: false, text: `Bau-Skript app/bauen.sh: Syntax (sh -n): ${(syntax.stderr || syntax.stdout).trim().split('\n').slice(0, 3).join(' ')}` };
  const t = mkdtempSync(join(tmpdir(), 'bau-probe-')), bin = join(t, 'bin'), e = join(t, 'engine');
  try {
    mkdirSync(bin); mkdirSync(join(e, 'public'), { recursive: true }); mkdirSync(join(t, 'heim'));
    cpSync(join(wurzel, 'app'), join(e, 'app'), { recursive: true, filter: (q) => !/[\\/](\.build|build)([\\/]|$)/.test(q.slice(join(wurzel, 'app').length)) });
    cpSync(join(wurzel, 'engine.json'), join(e, 'engine.json'));
    if (existsSync(join(wurzel, 'werkzeuge', 'icon.mjs'))) { mkdirSync(join(e, 'werkzeuge')); cpSync(join(wurzel, 'werkzeuge', 'icon.mjs'), join(e, 'werkzeuge', 'icon.mjs')); }   // app/bauen.sh zeichnet das Symbol damit
    const ersatz = (name, js) => { writeFileSync(join(bin, name), `#!${process.execPath}\n${js}\n`); chmodSync(join(bin, name), 0o755); };
    const nimm = "const fs = require('fs'), path = require('path'), a = process.argv.slice(2); const aus = (f) => { fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true }); fs.writeFileSync(f, 'probe'); };";
    ersatz('swift', `${nimm} if (a.includes('--show-bin-path')) { const d = path.resolve('.build-probe'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'Engine'), 'probe'); console.log(d); } else if (a[0] && a[0].endsWith('.swift')) aus(a[1]);`);
    ersatz('sips', `${nimm} const i = a.indexOf('--out'); if (i >= 0) aus(a[i + 1]);`);
    ersatz('iconutil', `${nimm} const i = a.indexOf('-o'); if (i >= 0) aus(a[i + 1]);`);
    for (const n of ['codesign', 'xcrun', 'open', 'osascript', 'security', 'spctl', 'hdiutil', 'notarytool', 'stapler', 'pkgbuild', 'productbuild']) ersatz(n, '');
    const r = spawnSync('sh', [join(e, 'app', 'bauen.sh')], { cwd: e, encoding: 'utf8', timeout: 60000, env: { ...process.env, PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: join(t, 'heim') } });
    let name = 'Engine'; try { name = JSON.parse(readFileSync(join(wurzel, 'engine.json'), 'utf8')).name ?? name; } catch { /* Name aus dem Skript */ }
    const plist = join(e, 'app', 'build', `${name}.app`, 'Contents', 'Info.plist');
    if (r.status !== 0 || !existsSync(plist) || !/CFBundleExecutable/.test(readFileSync(plist, 'utf8')))
      return { ok: false, text: `Bau-Skript app/bauen.sh läuft nicht durch (Probe mit Ersatz-Programmen, Ende ${r.status ?? r.signal}): ${`${r.stderr}${r.stdout}`.trim().split('\n').slice(-4).join(' ').replace(t, '<temp>')}` };
    return { ok: true, uebersprungen: false, text: 'Bau-Skript app/bauen.sh: Syntax und Probelauf mit Ersatz-Programmen (ohne Bau)' };
  } finally { rmSync(t, { recursive: true, force: true }); }
}
