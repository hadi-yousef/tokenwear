#!/usr/bin/env node
// Stand anzeigen oder eine freigegebene Version aus dem committeten Stand bereitstellen.
//   node werkzeuge/version.mjs stand
//   node werkzeuge/version.mjs bereitstellen [--quelle <ordner>] [--node <archiv>] [--shasums <datei>] [--notarisieren] [--probe]
//       Weg mit Developer ID in einen Ordner (NAS), für Fassungen ohne eingebauten Release-Schlüssel
//   node werkzeuge/version.mjs bereitstellen --github --quelle <öffentlicher Baum> [--node <archiv>] [--shasums <datei>] [--probe]
//       Weg ohne Apple: ad hoc signiert, Manifest mit Release-Signatur (Ed25519), als GitHub Release (gh release create --target <commit>).
//       Das Paket entsteht aus dem öffentlichen Baum (ein Git-Repo mit Commit, etwa aus dem Export): Name, Version, Hülle, Commit und Notizen
//       (Abschnitt „## <Version>“ in dessen CHANGELOG.md) kommen von dort, damit Tag und Quelle übereinstimmen.
//       Repo aus den Einstellungen (aktualisierung.github), Vorgabe aus engine.json. --probe baut und prüft nur, lädt nichts hoch.
//       Privater Schlüssel: Datei in TOKENWEAR_RELEASE_SCHLUESSEL oder ~/.config/tokenwear/release-schluessel.pem, Rechte 600 Pflicht.
//   node werkzeuge/version.mjs schluessel-neu [--ort <pfad>]
//       Neues Schlüsselpaar: privater Teil mit Rechten 600 (nie über einen vorhandenen), Ausgabe nur öffentlicher Teil und Fingerabdruck.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { paketNamen } from './paket-namen.mjs';
import { WURZEL } from './stand.mjs';
import { einstellungenLesen, pfad } from './tokenwear/einstellungen.mjs';
import { MANIFEST, eingebauterSchluessel, paketPruefen, vergleichen, versionStand, versionText } from './tokenwear/version.mjs';
import { manifestSignieren, oeffentlichLesen, oeffentlichVon, privatLesen, schluesselNeu, schluesselOrt } from './tokenwear/release.mjs';

const args = process.argv.slice(2), befehl = args[0], wert = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; }, hat = (k) => args.includes(k);
const stopp = (t, code = 1) => { console.error(`✗ ${t}`); process.exit(code); };
const engine = JSON.parse(readFileSync(join(WURZEL, 'engine.json'), 'utf8')), version = String(engine.version ?? '');
const sha256 = (datei) => createHash('sha256').update(readFileSync(datei)).digest('hex');

// Notizen der Version aus docs/VERSIONEN.md: Stichpunkte unter „## <Version>“
function notizen(v) {
  let t = ''; try { t = readFileSync(join(WURZEL, 'docs', 'VERSIONEN.md'), 'utf8'); } catch { return []; }
  const ab = t.split('\n'), i = ab.findIndex((z) => new RegExp(`^## ${v.replace(/\./g, '\\.')}(\\s|$)`).test(z));
  if (i < 0) return [];
  const aus = [];
  for (const z of ab.slice(i + 1)) { if (z.startsWith('## ')) break; if (/^[-*] /.test(z)) aus.push(z.slice(2).trim()); }
  return aus;
}

function einstellungen() { try { return einstellungenLesen(); } catch (e) { return stopp(e.message); } }
function quelleUndWerkzeuge(einst) {
  const a = einst.aktualisierung ?? {};
  return { quelle: wert('--quelle') ?? a.quelle, node: wert('--node') ?? a.node, shasums: wert('--shasums') ?? a.shasums };
}

// Notizen einer Version aus CHANGELOG.md eines öffentlichen Baums: Stichpunkte unter „## <Version>“ (danach darf ein Titel stehen)
function changelogNotizen(ort, v) {
  let t = ''; try { t = readFileSync(join(ort, 'CHANGELOG.md'), 'utf8'); } catch { return []; }
  const ab = t.split('\n'), i = ab.findIndex((z) => new RegExp(`^## ${v.replace(/\./g, '\\.')}(\\s|$)`).test(z));
  if (i < 0) return [];
  const aus = [];
  for (const z of ab.slice(i + 1)) { if (z.startsWith('## ')) break; if (/^[-*] /.test(z)) aus.push(z.slice(2).trim()); }
  return aus;
}
function vorhanden(quelle) {
  const d = join(pfad(quelle), MANIFEST);
  try { return JSON.parse(readFileSync(d, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}
function sauber(ort = WURZEL) {
  const offen = spawnSync('git', ['-C', ort, 'status', '--porcelain', ...(ort === WURZEL ? ['--untracked-files=no'] : [])], { encoding: 'utf8' });
  if (offen.status !== 0) stopp(`git status: ${offen.stderr}`);
  if (offen.stdout.trim()) stopp('Im Arbeitsordner ist noch etwas nicht committet. Das Paket entsteht aus dem committeten Stand: erst committen.', 2);
}
// Privaten Release-Schlüssel lesen (Rechte 600) und mit dem öffentlichen in engine.json abgleichen. Ohne eingebauten Schlüssel: Pflicht nur für --github.
function releaseSchluessel(pflicht, eng = engine) {
  const b64 = eingebauterSchluessel(eng);
  if (!b64 && !pflicht) return { privat: null, b64: null };
  let privat, eingebaut;
  try { privat = privatLesen(schluesselOrt()); } catch (e) { stopp(e.message, 2); }
  if (!b64) stopp('In engine.json fehlt aktualisierung.schluessel (öffentlicher Release-Schlüssel). Ohne ihn könnte die neue Fassung spätere Updates nicht prüfen.', 2);
  try { eingebaut = oeffentlichLesen(b64); } catch (e) { stopp(e.message, 2); }
  if (oeffentlichVon(privat).fingerabdruck !== eingebaut.fingerabdruck)
    stopp(`Der private Release-Schlüssel passt nicht zum öffentlichen in engine.json (Fingerabdruck ${eingebaut.fingerabdruck}).`, 2);
  return { privat, b64 };
}
function bauen(node, shasums, modus, ort = WURZEL) {
  // mac-paket.mjs des Baums selbst: Hülle, Symbol und committeter Stand kommen aus diesem Ordner
  const paket = spawnSync(process.execPath, [join(ort, 'werkzeuge', 'mac-paket.mjs'), '--node', pfad(node), '--shasums', pfad(shasums), ...modus], { stdio: 'inherit', cwd: ort });
  if (paket.status !== 0) stopp(`Paket nicht gebaut (Rückgabe ${paket.status})`, paket.status === 2 ? 2 : 1);
  const bericht = JSON.parse(readFileSync(join(ort, 'ausgabe', 'pakete', 'mac', 'paket.json'), 'utf8')), zip = join(ort, 'ausgabe', 'pakete', 'mac', bericht.zip);
  if (sha256(zip) !== bericht.sha256) stopp('Prüfsumme des gebauten Pakets stimmt nicht mit paket.json überein');
  return { bericht, zip };
}

if (befehl === 'stand') {
  const stand = await versionStand(einstellungen());
  console.log(versionText(stand).join('\n'));
  const n = notizen(version); console.log(n.length ? `Notizen ${version}:\n${n.map((x) => `  • ${x}`).join('\n')}` : `Keine Notizen zu ${version} in docs/VERSIONEN.md`);
  process.exit(0);
}

if (befehl === 'schluessel-neu') {
  const ort = wert('--ort') ? pfad(wert('--ort')) : schluesselOrt();
  let neu;
  try { neu = schluesselNeu(ort); } catch (e) { stopp(e.message); }
  console.log(`✓ Privater Release-Schlüssel liegt in ${neu.ort} (Rechte 600). Er bleibt dort und gehört nicht ins Git.`);
  console.log(`Öffentlicher Schlüssel (für engine.json → aktualisierung.schluessel):\n${neu.oeffentlich}`);
  console.log(`Fingerabdruck: ${neu.fingerabdruck}`);
  process.exit(0);
}

if (befehl !== 'bereitstellen') stopp('Aufruf: node werkzeuge/version.mjs stand|bereitstellen [--github]|schluessel-neu (Kopf der Datei)', 2);
if (!/^\d+\.\d+\.\d+$/.test(version)) stopp(`engine.json → version „${version}“: bitte wie 0.2.0`, 2);
const einst = einstellungen();
const { node, shasums } = quelleUndWerkzeuge(einst);

if (hat('--github')) {
  // Weg ohne Apple: nichts aus dem Schlüsselbund, keine Developer ID, keine Notarisierung. Quelle ist der öffentliche Baum (--quelle).
  const aus = wert('--quelle') ? pfad(wert('--quelle')) : null;
  let eng = engine;
  if (aus) { try { eng = JSON.parse(readFileSync(join(aus, 'engine.json'), 'utf8')); } catch (e) { stopp(`${join(aus, 'engine.json')}: ${e.message}`, 2); } }
  const ver = String(eng.version ?? '');
  if (!/^\d+\.\d+\.\d+$/.test(ver)) stopp(`engine.json → version „${ver}“: bitte wie 0.2.0`, 2);
  const repo = einst.aktualisierung?.github ?? eng.aktualisierung?.github ?? 'hadi-yousef/tokenwear';
  if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(repo)) stopp(`aktualisierung.github „${repo}“: bitte wie besitzer/repo`, 2);
  const { privat, b64 } = releaseSchluessel(true, eng);
  if (!aus) stopp('Für --github fehlt --quelle <öffentlicher Baum> (etwa ausgabe/tokenwear nach node werkzeuge/export/tokenwear-export.mjs --commit). Paket, Commit, Tag und Notizen kommen von dort.', 2);
  if (!node || !shasums) stopp('Node fehlt: --node <node-v…-darwin-arm64.tar.gz> --shasums <SHASUMS256.txt> oder aktualisierung.node/.shasums in den Einstellungen', 2);
  const text = changelogNotizen(aus, ver);
  if (!text.length) stopp(`Keine Notizen zu ${ver}: Abschnitt „## ${ver}“ mit Stichpunkten in ${join(aus, 'CHANGELOG.md')}`, 2);
  const commit = spawnSync('git', ['-C', aus, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
  if (commit.status !== 0) stopp(`${aus} ist kein Git-Repo mit Commit (erst node werkzeuge/export/tokenwear-export.mjs --commit)`, 2);
  sauber(aus);
  const tag = `v${ver}`;
  if (!hat('--probe')) {
    if (spawnSync('gh', ['--version'], { encoding: 'utf8' }).status !== 0) stopp('gh (GitHub CLI) fehlt', 2);
    if (spawnSync('gh', ['release', 'view', tag, '--repo', repo], { encoding: 'utf8' }).status === 0) stopp(`Auf ${repo} gibt es schon das Release ${tag}. Erst engine.json → version erhöhen.`, 2);
  }

  console.log(`── Paket ${eng.name} ${ver} aus ${aus} bauen (mac-paket.mjs des Baums, ad hoc signiert, ohne Developer ID und ohne Notarisierung)`);
  const { bericht, zip } = bauen(node, shasums, ['--adhoc'], aus);
  const kennung = paketNamen(eng).kennung;
  const manifest = manifestSignieren({ name: eng.name, kennung, version: ver, datei: basename(zip), sha256: bericht.sha256, groesse: statSync(zip).size,
    datum: new Date().toISOString(), commit: commit.stdout.trim(), notizen: text, signiert: 'adhoc', notarisiert: false }, privat);
  const manifestDatei = join(aus, 'ausgabe', 'pakete', 'mac', MANIFEST);
  writeFileSync(`${manifestDatei}.teil`, `${JSON.stringify(manifest, null, 2)}\n`); renameSync(`${manifestDatei}.teil`, manifestDatei);

  // Gegenprobe mit derselben Prüfung wie die App vor dem Tausch (öffentlicher Schlüssel aus engine.json des Baums)
  const probeOrt = mkdtempSync(join(tmpdir(), 'tokenwear-pruefung-'));
  try {
    const p = paketPruefen({ zip, manifest: JSON.parse(readFileSync(manifestDatei, 'utf8')), kennung, ort: join(probeOrt, 'neu'), schluessel: b64 });
    for (const z of p.pruefen) console.log(`  ✓ ${z}`);
  } catch (e) { stopp(`Gegenprobe des Pakets: ${e.message}`); }
  finally { rmSync(probeOrt, { recursive: true, force: true }); }

  if (hat('--probe')) {
    console.log(`\nProbe: ${eng.name} ${ver} gebaut und geprüft, nichts hochgeladen.\n  ${zip}\n  ${manifestDatei}\n  Release wäre ${tag} auf ${repo}, Ziel-Commit ${commit.stdout.trim().slice(0, 12)}.`);
    process.exit(0);
  }
  console.log(`\n── Release ${tag} auf ${repo} anlegen (gh release create --target ${commit.stdout.trim().slice(0, 12)})`);
  const gh = spawnSync('gh', ['release', 'create', tag, '--repo', repo, '--target', commit.stdout.trim(), manifestDatei, zip, '--title', `${eng.name} ${ver}`, '--notes', text.map((x) => `- ${x}`).join('\n')], { stdio: 'inherit' });
  if (gh.status !== 0) stopp(`gh release create ist gescheitert (Rückgabe ${gh.status})`);
  console.log(`\n✓ ${eng.name} ${ver} ist als Release ${tag} auf ${repo} (${basename(zip)}, ${manifest.groesse} Bytes, SHA-256 ${bericht.sha256.slice(0, 12)}…).`);
  console.log(`  Nutzer holen es in Einstellungen › ${eng.name} über https://github.com/${repo}/releases/latest/download/`);
  process.exit(0);
}

const { quelle } = quelleUndWerkzeuge(einst);
if (!quelle) stopp('Keine Quelle: --quelle <ordner> oder aktualisierung.quelle in den Einstellungen', 2);
if (/^https:/i.test(quelle)) stopp(`Die Quelle ist eine Adresse: Paket hier bauen (mac-paket.mjs) und mit ${MANIFEST} selbst auf den Server legen, oder bereitstellen --github`, 2);
if (!node || !shasums) stopp('Node fehlt: --node <node-v…-darwin-arm64.tar.gz> --shasums <SHASUMS256.txt> oder aktualisierung.node/.shasums in den Einstellungen', 2);
sauber();
const alt = vorhanden(quelle);
if (alt && vergleichen(version, alt.version) <= 0) stopp(`In der Quelle liegt schon Version ${alt.version}. Erst engine.json → version erhöhen und in docs/VERSIONEN.md beschreiben.`, 2);
const text = notizen(version);
if (!text.length) stopp(`Keine Notizen zu ${version}: Abschnitt „## ${version}“ mit Stichpunkten in docs/VERSIONEN.md`, 2);
// Fassungen mit eingebautem Schlüssel nehmen nur signierte Manifeste an, auch aus dem Ordner
const { privat } = releaseSchluessel(false);
if (hat('--probe')) { console.log(`Probe: würde ${engine.name} ${version} bauen und nach ${pfad(quelle)} legen (vorher ${alt?.version ?? 'keine'}${privat ? ', Manifest mit Release-Signatur' : ''}).\n${text.map((x) => `  • ${x}`).join('\n')}`); process.exit(0); }

console.log(`── Paket ${engine.name} ${version} bauen (werkzeuge/mac-paket.mjs${hat('--notarisieren') ? '' : ', ohne Notarisierung'})`);
const { bericht, zip } = bauen(node, shasums, hat('--notarisieren') ? [] : ['--ohne-notar']);
const sha = bericht.sha256;
const ort = pfad(quelle); mkdirSync(ort, { recursive: true });
const ziel = join(ort, basename(zip));
copyFileSync(zip, `${ziel}.teil`); renameSync(`${ziel}.teil`, ziel);
if (sha256(ziel) !== sha) stopp(`Kopie in der Quelle stimmt nicht (${ziel})`);
const commit = spawnSync('git', ['-C', WURZEL, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
const roh = { name: engine.name, kennung: paketNamen(engine).kennung, version, datei: basename(zip), sha256: sha, groesse: statSync(ziel).size, datum: new Date().toISOString(), commit, notizen: text,
  signiert: bericht.signiert ?? null, notarisiert: hat('--notarisieren') };
const manifest = privat ? manifestSignieren(roh, privat) : roh;
writeFileSync(join(ort, `${MANIFEST}.teil`), `${JSON.stringify(manifest, null, 2)}\n`); renameSync(join(ort, `${MANIFEST}.teil`), join(ort, MANIFEST));
console.log(`\n✓ ${engine.name} ${version} liegt in ${ort} (${basename(zip)}, ${manifest.groesse} Bytes, SHA-256 ${sha.slice(0, 12)}…)`);
console.log(`  Nutzer sehen es in Einstellungen › ${engine.name} und aktualisieren selbst. Vorher: ${alt?.version ?? 'keine Version'}.`);
if (!existsSync(join(ort, MANIFEST))) stopp(`${MANIFEST} fehlt nach dem Schreiben`);
