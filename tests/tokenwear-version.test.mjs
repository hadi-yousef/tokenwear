import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, chmodSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { engineKopie, probe } from './tokenwear-hilfen.mjs';
import { paketNamen } from '../werkzeuge/paket-namen.mjs';

// Alter Prüfweg (Developer ID desselben Teams): Er gilt für Fassungen ohne eingebauten Release-Schlüssel. Die echte engine.json trägt einen
// darum laden diese Proben die Werkzeuge aus einer Kopie mit aktualisierung.schluessel = null. Den neuen Weg prüft
// tests/tokenwear-update.test.mjs.
const kopie = engineKopie((e) => ({ ...e, aktualisierung: { ...e.aktualisierung, schluessel: null } }));
const laden = (weg) => import(pathToFileURL(join(kopie, 'werkzeuge', weg)).href);
const { einstellungenLesen, engineLesen } = await laden('tokenwear/einstellungen.mjs');
const engine = engineLesen(), { kennung } = paketNamen(engine);
const mac = process.platform === 'darwin';
const { vergleichen, fassung, aktualisieren, versionStand, MANIFEST } = await laden('tokenwear/version.mjs');
const ZIP = `${paketNamen(engine).ordner}-99.0.0-mac.zip`;

test('Versionen vergleichen und Fassung erkennen', t => {
  probe(t);
  assert.equal(vergleichen('0.10.0', '0.9.9'), 1); assert.equal(vergleichen('1.0.0', '1.0.0'), 0); assert.equal(vergleichen('0.2.0', '0.10.0'), -1);
  assert.deepEqual(fassung('/Probe/Probe.app/Contents/Resources/engine', { system: 'darwin' }), { art: 'nutzer', app: '/Probe/Probe.app', plattform: 'mac' });
  assert.equal(fassung('/Probe/Probe', { system: 'darwin' }).art, 'dev');
  const vorher = process.env.TOKENWEAR_FASSUNG;
  try {
    process.env.TOKENWEAR_FASSUNG = 'dev';
    assert.equal(fassung('/Probe/Probe.app/Contents/Resources/engine').art, 'dev');
  } finally { if (vorher === undefined) delete process.env.TOKENWEAR_FASSUNG; else process.env.TOKENWEAR_FASSUNG = vorher; }
});

// Nachgebaute App: Info.plist mit Kennung und Version, ein Skript als Programm; ad hoc signiert oder mit einer Developer ID aus dem Schlüsselbund
function app(ordner, name, kennung, version, { identitaet = '-' } = {}) {
  const c = join(ordner, `${name}.app`, 'Contents');
  mkdirSync(join(c, 'MacOS'), { recursive: true });
  writeFileSync(join(c, 'MacOS', 'Engine'), '#!/bin/sh\nexit 0\n'); chmodSync(join(c, 'MacOS', 'Engine'), 0o755);
  writeFileSync(join(c, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>${kennung}</string><key>CFBundleExecutable</key><string>Engine</string><key>CFBundleShortVersionString</key><string>${version}</string><key>CFBundlePackageType</key><string>APPL</string></dict></plist>\n`);
  const r = spawnSync('codesign', ['--force', '--sign', identitaet, '--timestamp=none', join(ordner, `${name}.app`)], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return join(ordner, `${name}.app`);
}
// Developer ID im Schlüsselbund dieses Rechners? Nur dann lässt sich der Weg „gleicher Entwickler“ echt prüfen (kein Name im Protokoll)
const devId = mac && /"Developer ID Application: /.test(spawnSync('security', ['find-identity', '-v', '-p', 'codesigning'], { encoding: 'utf8' }).stdout ?? '') ? 'Developer ID Application' : null;

const bis = async (f, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (f()) return true; await new Promise((r) => setTimeout(r, 200)); } return false; };

function quelleBauen(w) {
  const quelle = join(w.tmp, 'quelle'); mkdirSync(quelle, { recursive: true });
  const einst = JSON.parse(readFileSync(w.datei, 'utf8')); einst.aktualisierung = { quelle }; writeFileSync(w.datei, JSON.stringify(einst));
  // Paket in die Quelle legen und das Manifest dazu (mehr: Felder überschreiben)
  const legen = (appPfad, mehr = {}) => {
    const zip = join(quelle, ZIP);
    assert.equal(spawnSync('ditto', ['-c', '-k', '--keepParent', appPfad, zip]).status, 0);
    const sha = createHash('sha256').update(readFileSync(zip)).digest('hex');
    writeFileSync(join(quelle, MANIFEST), JSON.stringify({ name: engine.name, version: '99.0.0', datei: ZIP, sha256: sha, notizen: ['Probe'], ...mehr }));
  };
  return { legen, quelle };
}

test('Aktualisieren: Dev nie, ohne Team-Kennung nie, Stand aus der Quelle', { skip: !mac && 'braucht macOS' }, async (t) => {
  const w = probe(t);
  const { legen } = quelleBauen(w);
  const e = einstellungenLesen(w.datei);
  await assert.rejects(aktualisieren(e), /Dev-Fassung/);
  assert.ok((await versionStand(e)).fehler.startsWith(`${MANIFEST} fehlt`));
  const laufend = app(join(w.tmp, 'installiert'), 'Probe', 'probe.tokenwear', '0.0.1');   // ad hoc: keine Team-Kennung
  legen(app(join(w.tmp, 'bau'), 'Probe', 'probe.tokenwear', '99.0.0'));
  const f = { art: 'nutzer', app: laufend };
  const s = await versionStand(e, f);
  assert.equal(s.fassung, 'nutzer'); assert.equal(s.neuer, true); assert.equal(s.neueste.version, '99.0.0'); assert.deepEqual(s.neueste.notizen, ['Probe']);
  await assert.rejects(aktualisieren(e, { probe: true }, f), /keine Team-Kennung/, 'ad hoc signierte laufende App: kein Aktualisieren');
});

test('Aktualisieren: nur ein Paket desselben Entwicklers (Team-Kennung und Kennung), Prüfsumme, Fremd-App abgelehnt', { skip: (!mac && 'braucht macOS') || (!devId && 'keine Developer ID im Schlüsselbund') }, async (t) => {
  const w = probe(t);
  const { legen } = quelleBauen(w);
  const e = einstellungenLesen(w.datei);
  const laufend = app(join(w.tmp, 'installiert'), 'Probe', 'probe.tokenwear', '0.0.1', { identitaet: devId });
  const f = { art: 'nutzer', app: laufend };

  // Das signierte Probepaket durchläuft dieselben Prüfungen wie ein Update.
  legen(app(join(w.tmp, 'bau'), 'Probe', 'probe.tokenwear', '99.0.0', { identitaet: devId }));
  const p = await aktualisieren(e, { probe: true }, f);
  assert.equal(p.ok, true, JSON.stringify(p)); assert.equal(p.probe, true);
  assert.ok(['SHA-256', 'Kennung', 'vom selben Entwickler'].every((x) => p.text.some((z) => z.startsWith('✓') && z.includes(x))), p.text.join('\n'));
  assert.ok(existsSync(laufend), 'laufende App bleibt');
  // Fremd-App mit gleicher Kennung und höherer Version, aber ad hoc signiert: muss abgelehnt werden
  legen(app(join(w.tmp, 'fremd'), 'Probe', 'probe.tokenwear', '99.0.0'));
  await assert.rejects(aktualisieren(e, { probe: true }, f), /Signatur der neuen Fassung stimmt nicht/);
  // falsche Prüfsumme und fremde Kennung: abgelehnt, nichts geändert
  legen(app(join(w.tmp, 'bau2'), 'Probe', 'probe.tokenwear', '99.0.0', { identitaet: devId }), { sha256: 'a'.repeat(64) });
  await assert.rejects(aktualisieren(e, { probe: true }, f), /Prüfsumme/);
  legen(app(join(w.tmp, 'bau3'), 'Probe', 'andere.app', '99.0.0', { identitaet: devId }));
  await assert.rejects(aktualisieren(e, { probe: true }, f), /anderen App/);
  // Zwei App-Pakete lassen keinen eindeutigen Zielort zu.
  const doppelt = join(w.tmp, 'Doppelt.app');
  mkdirSync(doppelt);
  const quelle = e.aktualisierung.quelle, zip = join(quelle, ZIP);
  const archiv = spawnSync('zip', ['-q', '-r', zip, 'Doppelt.app'], { cwd: w.tmp });
  assert.equal(archiv.status, 0);
  const manifest = JSON.parse(readFileSync(join(quelle, MANIFEST), 'utf8'));
  manifest.sha256 = createHash('sha256').update(readFileSync(zip)).digest('hex');
  writeFileSync(join(quelle, MANIFEST), JSON.stringify(manifest));
  await assert.rejects(aktualisieren(e, { probe: true }, f), /genau eine App/);
  legen(app(join(w.tmp, 'bau5'), 'Probe', 'probe.tokenwear', '98.0.0', { identitaet: devId }));
  await assert.rejects(aktualisieren(e, { probe: true }, f), /angekündigt/);
  assert.ok(existsSync(laufend), 'laufende App bleibt bei jeder Ablehnung');
});

test('Manifest erkennt die eigene Kennung auch nach einem Namenswechsel und alte Manifeste am Namen', async t => {
  const w = probe(t), { quelle } = quelleBauen(w), e = einstellungenLesen(w.datei);
  const manifest = { name: engine.name, version: '99.0.0', datei: 'Probe.zip', sha256: 'a'.repeat(64) };
  async function stand(mehr) {
    writeFileSync(join(quelle, MANIFEST), JSON.stringify({ ...manifest, ...mehr }));
    return versionStand(e);
  }
  assert.equal((await stand({})).fehler, null);
  assert.match((await stand({ name: 'Frühere Probe' })).fehler, /Paketangaben/);
  assert.match((await stand({ kennung: 'probe.fremd' })).fehler, /fremde Paket-Kennung/);
  assert.match((await stand({ kennung: null })).fehler, /fremde Paket-Kennung/);
  assert.equal((await stand({ name: 'Neue Probe', kennung })).fehler, null);
});

test('Signiertes Paket mit neuem Namen: Zielkonflikt, Probe und echter Tausch', { skip: !devId && 'braucht macOS mit Developer ID' }, async t => {
  const w = probe(t), { legen } = quelleBauen(w), e = einstellungenLesen(w.datei);
  const installiert = join(w.tmp, 'Programme'), neuName = "Probename mit 'Zeichen";
  const ziel = join(installiert, neuName + '.app');
  const alt = app(installiert, 'Alte Probe', kennung, engine.version, { identitaet: devId });
  const f = { art: 'nutzer', app: alt };
  legen(app(join(w.tmp, 'bau'), neuName, kennung, '99.0.0', { identitaet: devId }), { name: neuName, kennung });
  const vorige = join(e.daten, 'aktualisierung', 'vorige', `Alte Probe ${engine.version}.app`);
  writeFileSync(ziel, 'belegt');
  await assert.rejects(aktualisieren(e, {}, f), /Ziel schon belegt/);
  assert.equal(readFileSync(ziel, 'utf8'), 'belegt');
  assert.ok(existsSync(alt));
  assert.ok(!existsSync(vorige));
  rmSync(ziel);
  const p = await aktualisieren(e, { probe: true }, f);
  assert.ok(p.text.some(zeile => zeile.includes(ziel)));
  assert.ok(!existsSync(ziel));
  assert.ok(existsSync(alt));
  const oeffner = join(w.tmp, 'oeffner.sh');
  writeFileSync(oeffner, '#!/bin/sh\nprintf "%s" "$1" > "$0.ort"\n', { mode: 0o755 });
  const ohne = process.env.ENGINE_NICHT_OEFFNEN, ersatz = process.env.TOKENWEAR_OEFFNEN_ERSATZ;
  try {
    delete process.env.ENGINE_NICHT_OEFFNEN;
    process.env.TOKENWEAR_OEFFNEN_ERSATZ = oeffner;
    assert.ok((await aktualisieren(e, {}, f)).ok);
    await bis(() => existsSync(oeffner + '.ort'));
    assert.equal(readFileSync(oeffner + '.ort', 'utf8'), ziel);
    const plist = ort => readFileSync(join(ort, 'Contents', 'Info.plist'), 'utf8');
    assert.ok(plist(vorige).includes(`<string>${engine.version}</string>`));
    assert.ok(plist(ziel).includes('<string>99.0.0</string>'));
    assert.ok(!existsSync(alt));
  } finally {
    if (ohne === undefined) delete process.env.ENGINE_NICHT_OEFFNEN; else process.env.ENGINE_NICHT_OEFFNEN = ohne;
    if (ersatz === undefined) delete process.env.TOKENWEAR_OEFFNEN_ERSATZ; else process.env.TOKENWEAR_OEFFNEN_ERSATZ = ersatz;
  }
});

test('Ersetzen echt: Helfer beendet nur die Prozesse der alten App, legt sie zur Seite, legt die neue hin und öffnet sie', { skip: !mac && 'braucht macOS' }, async (t) => {
  probe(t);
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { spawn } = await import('node:child_process');
  const tmp = mkdtempSync(join(tmpdir(), 'tokenwear-ersetzen-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const alt = app(join(tmp, 'Programme'), 'Probe', 'probe.tokenwear', '1.0.0'), neu = app(join(tmp, 'neu'), 'Probe', 'probe.tokenwear', '2.0.0');
  // „laufende App“: ein Programm im Paket der alten Fassung, dazu ein fremdes Programm, das bleiben muss
  // Ein eigenes kleines Programm statt einer Kopie von /bin/sleep: Die Kopie trägt Apples Signatur an fremdem Ort, macOS beendet sie
  // (Code Signature Invalid) und zeigt bei jedem Lauf die Warnung „schlaf is damaged“.
  writeFileSync(join(tmp, 'schlaf.c'), '#include <stdlib.h>\n#include <unistd.h>\nint main(int n, char **a) { sleep(n > 1 ? atoi(a[1]) : 60); return 0; }\n');
  if (spawnSync('cc', [join(tmp, 'schlaf.c'), '-o', join(alt, 'Contents', 'MacOS', 'schlaf')]).status !== 0) { t.skip('kein C-Übersetzer (cc) für das Probe-Programm'); return; }
  // Die 60 s halten beide Probe-Prozesse deutlich länger am Leben als die Beobachtung des Ersetzens.
  const laeuft = spawn(join(alt, 'Contents', 'MacOS', 'schlaf'), ['60'], { stdio: 'ignore' }), fremd = spawn('/bin/sleep', ['60'], { stdio: 'ignore' });
  t.after(() => { try { process.kill(fremd.pid); } catch { /* schon weg */ } try { process.kill(laeuft.pid); } catch { /* schon weg */ } });
  const geoeffnet = join(tmp, 'geoeffnet.txt'), oeffner = join(tmp, 'oeffnen.sh');
  writeFileSync(oeffner, `#!/bin/sh\necho "$1" > ${JSON.stringify(geoeffnet)}\n`); chmodSync(oeffner, 0o755);
  const vorher = { ENGINE_NICHT_OEFFNEN: process.env.ENGINE_NICHT_OEFFNEN, TOKENWEAR_OEFFNEN_ERSATZ: process.env.TOKENWEAR_OEFFNEN_ERSATZ };
  delete process.env.ENGINE_NICHT_OEFFNEN; process.env.TOKENWEAR_OEFFNEN_ERSATZ = oeffner;
  t.after(() => { for (const [k, v] of Object.entries(vorher)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } });
  const { selbstErsetzen } = await laden('tokenwear/plattform.mjs');
  const vorige = join(tmp, 'daten', 'vorige', 'Probe 1.0.0.app'), protokoll = join(tmp, 'daten', 'letzte.log');
  assert.equal(selbstErsetzen({ alt, neu, vorige, pids: [laeuft.pid], protokoll }).ok, true);
  // Der Helfer wartet auf das Ende der alten App. Die Probe beendet ihr Schlafprogramm sofort per TERM.
  assert.ok(await bis(() => existsSync(geoeffnet)), `nicht geöffnet; Protokoll: ${existsSync(protokoll) ? readFileSync(protokoll, 'utf8') : '–'}`);
  assert.equal(readFileSync(geoeffnet, 'utf8').trim(), alt, 'die neue Fassung am alten Ort geöffnet');
  assert.match(readFileSync(join(alt, 'Contents', 'Info.plist'), 'utf8'), /<string>2\.0\.0<\/string>/, 'neue Fassung liegt am alten Ort');
  assert.match(readFileSync(join(vorige, 'Contents', 'Info.plist'), 'utf8'), /<string>1\.0\.0<\/string>/, 'vorige Fassung bleibt zum Zurückgehen');
  assert.equal(laeuft.exitCode !== null || laeuft.signalCode !== null, true, 'Programm der alten App beendet');
  assert.equal(fremd.exitCode === null && fremd.signalCode === null, true, 'fremdes Programm läuft weiter');
  assert.match(readFileSync(protokoll, 'utf8'), /fertig/);
});

test('Helfer stellt die alte App am alten Ort wieder her, wenn die neue nicht öffnet', { skip: !mac }, async t => {
  const w = probe(t);
  const alt = join(w.tmp, 'Alt.app'), neu = join(w.tmp, 'paket', 'Neu.app');
  const ziel = join(w.tmp, 'Neu.app'), vorige = join(w.tmp, 'vorige', 'Alt.app');
  mkdirSync(alt);
  mkdirSync(neu, { recursive: true });
  writeFileSync(join(alt, 'inhalt'), 'alte Fassung');
  const oeffner = join(w.tmp, 'oeffner.sh');
  writeFileSync(oeffner, '#!/bin/sh\ncase "$1" in */Neu.app) exit 1;; esac\nprintf "%s" "$1" > "$0.ort"\n', { mode: 0o755 });
  const vorher = { ENGINE_NICHT_OEFFNEN: process.env.ENGINE_NICHT_OEFFNEN, TOKENWEAR_OEFFNEN_ERSATZ: process.env.TOKENWEAR_OEFFNEN_ERSATZ };
  t.after(() => { for (const [k, v] of Object.entries(vorher)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } });
  delete process.env.ENGINE_NICHT_OEFFNEN;
  process.env.TOKENWEAR_OEFFNEN_ERSATZ = oeffner;
  const { selbstErsetzen } = await laden('tokenwear/plattform.mjs');
  const protokoll = join(w.tmp, 'letzte.log');
  assert.ok(selbstErsetzen({ alt, neu, ziel, vorige, pids: [], protokoll }).ok);
  assert.ok(await bis(() => existsSync(oeffner + '.ort')));
  assert.equal(readFileSync(oeffner + '.ort', 'utf8'), alt);
  assert.equal(readFileSync(join(alt, 'inhalt'), 'utf8'), 'alte Fassung');
  assert.ok(!existsSync(ziel));
  assert.ok(!existsSync(vorige));
});
