#!/usr/bin/env node
// Baut die Dev-App aus diesem Arbeitsordner, mit eigener Probe-Welt.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { probeUmgebung } from '../werkzeuge/check-erweiterungen.mjs';
import { favorit } from '../werkzeuge/tokenwear/garnituren.mjs';
import { belegung, bildId } from '../public/tokenwear/bauplan.js';
import { katalog, bildDatei, mitgeliefert } from '../werkzeuge/tokenwear/katalog.mjs';
import { plistWert } from '../werkzeuge/tokenwear/plattform.mjs';
import { datenordner, einstellungenLesen, engineLesen } from '../werkzeuge/tokenwear/einstellungen.mjs';
import { abarbeiten, anlegen } from '../werkzeuge/tokenwear/renders.mjs';
import { iconBauen } from '../werkzeuge/icon.mjs';
import { parseArgs } from 'node:util';

const APP = dirname(fileURLToPath(import.meta.url)), WURZEL = join(APP, '..');
const MARKE = '.tokenwear-dev', BUNDLE = 'local.engine.tokenwear-dev';   // Marke und Kennung der Dev-App; eine frühere Dev-App mit anderer Kennung bleibt liegen

export function devNamen(engine) {
  const name = `${engine.name} Dev`;
  if (basename(name) !== name) throw new Error('Der App-Name darf keinen Schrägstrich enthalten');
  return { name, ort: join(homedir(), 'Library', 'Application Support', `${datenordner(engine)} Dev`) };
}

function istDevApp(app) {
  return lstatSync(app, { throwIfNoEntry: false })?.isDirectory() &&
    lstatSync(join(app, 'Contents', 'Resources', MARKE), { throwIfNoEntry: false })?.isFile() &&
    plistWert(join(app, 'Contents', 'Info.plist'), 'CFBundleIdentifier') === BUNDLE;
}

export function alteDevAppsEntfernen(ziel) {
  const ordner = dirname(ziel), installiert = statSync(ziel);
  for (const eintrag of readdirSync(ordner, { withFileTypes: true })) {
    if (!eintrag.isDirectory() || !eintrag.name.endsWith('.app')) continue;
    const app = join(ordner, eintrag.name);
    const st = lstatSync(app);
    if (st.dev === installiert.dev && st.ino === installiert.ino) continue;
    if (istDevApp(app)) rmSync(app, { recursive: true });
  }
}
const melden = (t) => console.log(t);
function lauf(prog, a, opt = {}) {
  const r = spawnSync(prog, a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opt });
  if (r.status !== 0) throw new Error(`${prog} ${a.join(' ')}: ${(r.stderr || r.stdout || r.error?.message || '').trim().slice(-800)}`);
  return r.stdout;
}

async function laeuftNoch(port) {
  try { return (await fetch(`http://127.0.0.1:${port}/api/engine`, { signal: AbortSignal.timeout(800) })).ok; } catch { return false; }
}

const xml = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function main() {
  const { name: NAME, ort } = devNamen(engineLesen());
  const { values } = parseArgs({ options: {
    oeffnen: { type: 'boolean' }, ort: { type: 'string' }, port: { type: 'string' }, 'nur-bauen': { type: 'boolean' }
  } });
  const ORT = resolve(values.ort ?? process.env.TOKENWEAR_DEV_ORT ?? ort);
  const PORT = Number(values.port ?? 4410);
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('Ungültiger Port');
  if (await laeuftNoch(PORT)) throw new Error(`${NAME} läuft noch (Port ${PORT}). Bitte erst beenden (⌘Q), dann noch einmal.`);
  if (existsSync(ORT)) {
    if (!existsSync(join(ORT, MARKE))) throw new Error('Dev-Marke fehlt in ' + ORT + '. Anderen Ort mit --ort wählen.');
    rmSync(ORT, { recursive: true, force: true });
  }
  mkdirSync(ORT, { recursive: true });
  writeFileSync(join(ORT, MARKE), 'Probedaten der Dev-App. Sie entstehen bei jedem Bau neu.\n');
  const engine = WURZEL, daten = join(ORT, 'daten'), einstellungen = join(ORT, 'einstellungen.json');
  const einst = { daten, export: join(ORT, 'exporte'), render: { art: 'ersatz', sekunden: 3 } };
  writeFileSync(einstellungen, JSON.stringify(einst, null, 2), { mode: 0o600 });
  for (const skin of ['brutalism', 'glassmorphism', 'swiss']) favorit(einst, skin, true);
  // Ein Beispiel in der Renderliste: echt gerendert mit dem Ersatz-Renderer (wartet die eingestellten Sekunden, gemessene Zeit), für eine
  // Kombination, die es als Bild noch nicht gibt (Aqua in der A-Pose). Vorher stand hier eine Kopie mit 0 s.
  const beispiel = belegung(katalog, 'aqua', {}, 'apose');
  if (bildDatei(mitgeliefert, 'figur', bildId(katalog, beispiel))) throw new Error('Beispiel für die Renderliste gibt es schon als Bild: anderes wählen');
  const e = einstellungenLesen(einstellungen);
  anlegen(e, beispiel);
  await abarbeiten(e);
  melden('Probedaten angelegt in ' + daten);

  lauf('swift', ['build', '-c', 'release', '--product', 'Engine'], { cwd: APP });
  const bin = lauf('swift', ['build', '-c', 'release', '--show-bin-path'], { cwd: APP }).trim();
  const icns = join(APP, 'build', 'AppIcon.icns');
  // Symbol: app/icon.png geht vor app/icon.swift (werkzeuge/icon.mjs, dieselbe Regel wie app/bauen.sh und das Mac-Paket)
  const mitIcon = !!iconBauen(APP, { icns, bild: join(APP, 'build', 'icon-1024.png'), arbeit: join(APP, 'build') });
  if (!mitIcon) melden('Kein Symbol (app/icon.png oder app/icon.swift). Dev-App wird ohne Symbol gebaut.');
  const paket = join(APP, 'build', `${NAME}.app`);
  rmSync(paket, { recursive: true, force: true });
  mkdirSync(join(paket, 'Contents', 'MacOS'), { recursive: true }); mkdirSync(join(paket, 'Contents', 'Resources'), { recursive: true });
  copyFileSync(join(bin, 'Engine'), join(paket, 'Contents', 'MacOS', 'Engine')); lauf('chmod', ['755', join(paket, 'Contents', 'MacOS', 'Engine')]);
  if (mitIcon) copyFileSync(icns, join(paket, 'Contents', 'Resources', 'AppIcon.icns'));
  const lsUmgebung = { ...probeUmgebung(join(ORT, 'engine'), PORT, engine), ENGINE_PORT: String(PORT),
    TOKENWEAR_EINSTELLUNGEN: einstellungen, TOKENWEAR_FASSUNG: 'dev' };
  // In der Dev-App öffnen „Im Finder zeigen“ und „DESIGN.md exportieren“ wirklich den Finder; die Daten sind Probedaten
  delete lsUmgebung.ENGINE_NICHT_OEFFNEN;
  writeFileSync(join(paket, 'Contents', 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>${xml(NAME)}</string>
  <key>CFBundleDisplayName</key><string>${xml(NAME)}</string>
  <key>CFBundleIdentifier</key><string>${BUNDLE}</string>
  <key>CFBundleExecutable</key><string>Engine</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  ${mitIcon ? '<key>CFBundleIconFile</key><string>AppIcon</string>' : ''}
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
  <key>EngineOrdner</key><string>${xml(engine)}</string>
  <key>LSEnvironment</key><dict>
${Object.entries(lsUmgebung).map(([k, v]) => `    <key>${xml(k)}</key><string>${xml(v)}</string>`).join('\n')}
  </dict>
</dict></plist>
`);
  writeFileSync(join(paket, 'Contents', 'Resources', MARKE), NAME);
  lauf('codesign', ['--force', '--sign', '-', paket]);
  if (values['nur-bauen']) { melden('Dev-App gebaut: ' + paket); return; }
  const ziel = join(homedir(), 'Applications', `${NAME}.app`);
  if (lstatSync(ziel, { throwIfNoEntry: false }) && !istDevApp(ziel)) throw new Error('Dev-Marke oder Bundle-Kennung stimmt nicht in ' + ziel);
  mkdirSync(dirname(ziel), { recursive: true }); rmSync(ziel, { recursive: true, force: true });
  lauf('cp', ['-R', paket, ziel]);
  alteDevAppsEntfernen(ziel);
  spawnSync('/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister', ['-f', ziel]);
  melden(`App gebaut und eingebaut: ${ziel} (Port ${PORT})`);
  // Öffnen mit sauberer Umgebung: open gäbe sonst die eigene mit (in T3 die T3CODE_…-Variablen, dann endete die App mit dem Lauf)
  if (values.oeffnen) { lauf('/usr/bin/open', [ziel], { env: { HOME: homedir(), USER: process.env.USER ?? '', LOGNAME: process.env.LOGNAME ?? '', PATH: '/usr/bin:/bin:/usr/sbin:/sbin' } }); melden('geöffnet'); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(1); });
