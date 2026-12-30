import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { probe, wurzel } from './tokenwear-hilfen.mjs';
import { einrichten, einstellungenLesen } from '../werkzeuge/tokenwear/einstellungen.mjs';
import { bilder, katalog } from '../werkzeuge/tokenwear/katalog.mjs';
import { garnituren, sichern, loeschen, aktivSetzen, favorit } from '../werkzeuge/tokenwear/garnituren.mjs';
import { abbrechen, abarbeiten, anlegen, renders } from '../werkzeuge/tokenwear/renders.mjs';
import { abschnitte, belegung, bildId, markdown, tokensCss } from '../public/tokenwear/bauplan.js';
import { gesperrt } from '../werkzeuge/tokenwear/speicher.mjs';

const cli = promisify(execFile);
const b = { skin: 'flat', pose: 'apose' };

test('Einstellungen, Rechte und Einrichten ohne Überschreiben', t => {
  const w = probe(t), datei = join(w.tmp, 'neu', 'einstellungen.json');
  assert.equal(einstellungenLesen(datei).daten, join(homedir(), 'Library/Application Support/Tokenwear'));
  assert.equal(einstellungenLesen(datei).render, null);
  assert.equal(einrichten(datei).angelegt, true);
  if (process.platform !== 'win32') assert.equal(statSync(datei).mode & 0o777, 0o600);
  writeFileSync(datei, JSON.stringify({ daten: '~/Probe', aktualisierung: { quelle: '~/Quelle' } }));
  assert.equal(einrichten(datei).angelegt, false);
  assert.equal(einstellungenLesen(datei).aktualisierung.quelle, join(homedir(), 'Quelle'));
  assert.equal(einstellungenLesen(datei).daten, join(homedir(), 'Probe'));
});

test('Katalog, Bauplan, CSS und Rückgabecodes der Befehlszeile', t => {
  const w = probe(t), wert = belegung(katalog, 'flat');
  assert.equal(katalog.TOKENWEAR.skins.length, 129);
  assert.equal(katalog.STILE.ebenen.length, 8);
  assert.ok(bilder(w.e).find(x => x.id === 'flat').figur.endsWith('/flat.webp'));
  assert.equal(JSON.parse(w.cli('bauplan', '--belegung', JSON.stringify(wert)).stdout).text, markdown(katalog, wert));
  assert.equal(JSON.parse(w.cli('bauplan', '--belegung', JSON.stringify(wert), '--tokens').stdout).text, tokensCss(katalog, wert));
  assert.equal(w.cli('garnitur-sichern').status, 2);
  assert.equal(w.cli('stil', 'unbekannt').status, 1);
  assert.equal(w.cli('stil', 'flat').status, 0);
});

test('Vorlagen, Garnitur, Auswahl, Papierkorb und Favoriten', t => {
  const { e } = probe(t), s = garnituren(e);
  assert.deepEqual(s.garnituren.map(x => x.id), ['g1','g2','g3','g4','g5']);
  assert.ok(s.garnituren.every(g => g.vorlage));
  assert.equal(s.aktiv, 'g2');
  assert.equal(existsSync(join(e.daten, 'garnituren.json')), false);
  const neu = sichern(e, { name: ' Probe ', belegung: b });
  sichern(e, { ...neu, name: 'Zweite Fassung' }); aktivSetzen(e, neu.id);
  favorit(e, 'flat', true); favorit(e, 'flat', true);
  assert.deepEqual(garnituren(e).favoriten, ['flat']);
  assert.throws(() => favorit(e, 'fremd', true));
  assert.throws(() => sichern(e, { name: 'x'.repeat(81), belegung: b }));
  assert.throws(() => sichern(e, { name: 'X', belegung: { skin: 'fremd' } }));
  favorit(e, 'flat', false); loeschen(e, neu.id);
  const ende = garnituren(e);
  assert.equal(ende.aktiv, null);
  assert.equal(ende.garnituren.length, 5);
  assert.deepEqual(ende.favoriten, []);
  assert.equal(ende.papierkorb[0].name, 'Zweite Fassung');
  assert.ok(Number.isFinite(Date.parse(ende.papierkorb[0].geloescht)));
});

test('Vorhandenes Bild und fehlender Rechner', t => {
  const { e } = probe(t);
  assert.deepEqual(anlegen(e, { skin: 'flat' }), { schonDa: true });
  assert.throws(() => anlegen(e, b), { code: 'kein-renderer' });
  assert.deepEqual(renders(e), []);
});

test('Gleichzeitige CLI-Aufrufe teilen die Sperre und erhalten jede Garnitur', async t => {
  const w = probe(t, { art: 'ersatz', sekunden: 0.12 });
  const start = args => cli(process.execPath, ['werkzeuge/tokenwear.mjs', ...args, '--json'], { cwd: wurzel, env: w.env });
  const bs = ['flat', 'aqua', 'flat'].map(skin => JSON.stringify({ ...b, skin }));
  await Promise.all([...bs.map(v => start(['rendern', '--belegung', v])),
    ...bs.map((v, i) => start(['garnitur-sichern', '--name', 'Probe ' + i, '--belegung', v]))]);
  assert.equal(garnituren(w.e).garnituren.length, 8);
  const jobs = renders(w.e);
  assert.equal(jobs.length, 2);
  assert.ok(jobs.every(r => r.zustand === 'fertig' && r.renderer === 'ersatz' && r.sekunden > 0));
  assert.ok(jobs[1].beginn >= jobs[0].ende);
  assert.deepEqual(anlegen(w.e, b), { schonDa: true });
});

test('Abbruch wartender und laufender Aufträge, verwaiste Arbeit beim Neustart', async t => {
  const { e } = probe(t, { art: 'ersatz', sekunden: 0.15 });
  const erster = anlegen(e, b).render;
  abbrechen(e, erster.id);
  assert.equal(renders(e)[0].beginn, null);
  const zweiter = anlegen(e, b).render;
  const lauf = abarbeiten(e);
  assert.equal(renders(e)[1].zustand, 'laeuft');
  abbrechen(e, zweiter.id); await lauf;
  assert.equal(renders(e)[1].zustand, 'abgebrochen');
  assert.ok(!bilder(e).some(bild => bild.id === 'flat_apose'));
  anlegen(e, b);
  const datei = join(e.daten, 'renders.json'), stand = JSON.parse(readFileSync(datei));
  stand.renders[1].zustand = 'laeuft'; writeFileSync(datei, JSON.stringify(stand));
  writeFileSync(join(e.daten, '.render-sperre'), JSON.stringify({ pid: -1, id: zweiter.id }));
  await abarbeiten(e);
  const ende = renders(e);
  assert.equal(ende[1].zustand, 'abgebrochen');
  assert.equal(ende[1].fehler, 'App wurde während des Renderns beendet');
  assert.equal(ende[2].zustand, 'fertig');
});

// docs/archiv/BUGS-ERLEDIGT.md: „Zeigt“ und „Sitzt“ hatten den Namen der Grundstellung und hätten nie gerendert werden können
test('Bildname: jede Pose außer der Grundstellung hat einen eigenen Namen, auch gemischt', () => {
  assert.deepEqual(['gerade', 'apose', 'zeigen', 'sitzen'].map(pose => bildId(katalog, belegung(katalog, 'flat', {}, pose))),
    ['flat', 'flat_apose', 'flat_zeigen', 'flat_sitzen']);
  assert.equal(bildId(katalog, belegung(katalog, 'brutalism', { oberflaeche: 'glassmorphism' })), 'mix_brutalism_oberflaeche-glassmorphism');
  assert.equal(bildId(katalog, belegung(katalog, 'brutalism', { oberflaeche: 'glassmorphism' }, 'apose')), 'mix_brutalism_oberflaeche-glassmorphism_apose');
});

test('Bauplan: eine Ebene, die wieder den Grundstil trägt, heißt „vom Skin“', () => {
  const titel = (ebenen) => abschnitte(katalog, belegung(katalog, 'memphis', ebenen)).find((a) => a.titel.startsWith('Farbe')).titel;
  assert.match(titel({ farbe: 'aqua' }), /aus Aqua/);
  assert.match(titel({ farbe: 'memphis' }), /vom Skin/); assert.match(titel({}), /vom Skin/);
});

// Unter Windows sperrt ein fremder Prozess die Ticketdatei kurz; am Mac nachgestellt mit einer Datei ohne Leserecht
test('Schreibsperre: ein Ticket, das sich gerade nicht lesen lässt, hält kurz auf statt abzubrechen', { skip: (process.platform === 'win32' || process.getuid?.() === 0) && 'braucht Dateirechte' }, t => {
  const { e } = probe(t), ordner = join(e.daten, '.schreibsperre'), fremd = join(ordner, `${process.pid}-fremd`);
  mkdirSync(ordner, { recursive: true }); writeFileSync(fremd, '1', { mode: 0o000 });
  spawn('/bin/sh', ['-c', 'sleep 0.3; rm -f "$0"', fremd], { stdio: 'ignore' });
  const ab = Date.now();
  assert.equal(gesperrt(e.daten, () => 'geschrieben'), 'geschrieben');
  assert.ok(Date.now() - ab >= 250, 'gewartet, bis das fremde Ticket weg war');
});
