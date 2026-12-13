import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { basename, dirname, join, resolve } from 'node:path';
import { paketNamen } from '../paket-namen.mjs';

export const engineLesen = () => JSON.parse(readFileSync(new URL('../../engine.json', import.meta.url), 'utf8'));
export const datenordner = (engine) => engine.app?.datenordner ?? engine.name;

const beispiel = new URL('../../einstellungen.beispiel.json', import.meta.url);
export function pfad(wert) {
  if (typeof wert !== 'string' || !wert.trim()) throw new Error('Ein gültiger Pfad fehlt');
  if (wert === '~') return homedir();
  return wert.startsWith('~/') || (process.platform === 'win32' && wert.startsWith('~\\')) ? join(homedir(), wert.slice(2)) : resolve(wert);
}
// Windows: Ordner der Programmdaten (%APPDATA%\<Ordner>, derselbe wie in windows/huelle.cs, windows/start.mjs und windows/installer.iss), dort liegen
// auch die Einstellungen
const windowsDaten = () => {
  if (!process.env.APPDATA) throw new Error('APPDATA ist nicht gesetzt: kein Ort für Daten und Einstellungen');
  return join(process.env.APPDATA, paketNamen(engineLesen()).ordner);
};
// Ort der Einstellungen: Mac und Linux ~/.config/tokenwear/, Windows %APPDATA%\Tokenwear\, ein anderer über TOKENWEAR_EINSTELLUNGEN
export const einstellungsdatei = () => process.env.TOKENWEAR_EINSTELLUNGEN ? pfad(process.env.TOKENWEAR_EINSTELLUNGEN)
  : process.platform === 'win32' ? join(windowsDaten(), 'einstellungen.json') : pfad('~/.config/tokenwear/einstellungen.json');
// Läuft diese Engine in der installierten Windows-App? Dann liegt sie in <Programm>\app, daneben <Ordner>.exe und node\node.exe (windows/installer.iss).
// Gibt den Programmordner zurück, sonst null.
export function windowsProgramm(wurzel, ordner) {
  if (basename(wurzel).toLowerCase() !== 'app') return null;
  const programm = dirname(wurzel);
  return existsSync(join(programm, `${ordner}.exe`)) && existsSync(join(programm, 'node', 'node.exe')) ? programm : null;
}

export function einrichten(datei = einstellungsdatei()) {
  mkdirSync(dirname(datei), { recursive: true });
  try { writeFileSync(datei, readFileSync(beispiel), { flag: 'wx', mode: 0o600 }); }
  catch (e) { if (e.code === 'EEXIST') return { datei, angelegt: false }; throw e; }
  return { datei, angelegt: true };
}

export function einstellungenLesen(datei = einstellungsdatei()) {
  let roh = {};
  try { roh = JSON.parse(readFileSync(datei, 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw new Error('Einstellungen unlesbar: ' + e.message); }
  if (!roh || typeof roh !== 'object' || Array.isArray(roh)) throw new Error('Einstellungen müssen ein Objekt sein');
  const daten = pfad(roh.daten ?? (process.platform === 'win32' ? windowsDaten() : join(homedir(), 'Library', 'Application Support', datenordner(engineLesen()))));
  const render = roh.render ?? null;
  if (render !== null) {
    if (render.art === 'ersatz') {
      const hier = fileURLToPath(import.meta.url), installiert = hier.includes('.app/Contents/Resources/engine/') ||
        (process.platform === 'win32' && !!windowsProgramm(resolve(dirname(hier), '..', '..'), paketNamen(engineLesen()).ordner));
      if (process.env.TOKENWEAR_FASSUNG !== 'dev' && installiert)
        throw new Error('Der Ersatz-Renderer ist nur für die Dev-Fassung und Probedaten vorgesehen');
      render.sekunden ??= 3;
      if (!Number.isFinite(render.sekunden) || render.sekunden < 0) throw new Error('Ungültige Wartezeit des Ersatz-Renderers');
    } else if (render.art === 'befehl') {
      render.frist ??= 900;
      if (!Array.isArray(render.befehl) || !render.befehl.every(x => typeof x === 'string') || !render.befehl[0] ||
          !render.befehl.some(x => x.includes('{auftrag}')) || !Number.isFinite(render.frist) || render.frist <= 0)
        throw new Error('Render-Befehl braucht ein Programm, {auftrag} und eine positive Frist');
      if (render.befehl[0].startsWith('~/')) render.befehl[0] = pfad(render.befehl[0]);
    } else throw new Error('Unbekannte Art des Render-Rechners');
  }
  const a = roh.aktualisierung ?? {};
  if (a.quelle && /^\w+:\/\//.test(a.quelle) && !/^https:\/\//i.test(a.quelle)) throw new Error('Versionsquelle braucht HTTPS oder einen Ordner');
  // Repo für GitHub Releases (version.mjs bereitstellen --github), Vorgabe in engine.json
  // Autor der Commits beim Veröffentlichen (werkzeuge/export/): „Name <adresse>“
  if (a.autor != null && (typeof a.autor !== 'string' || !/^[^<>\n]+ <[^<>\s]+@[^<>\s]+>$/.test(a.autor))) throw new Error('aktualisierung.autor braucht die Form „Name <adresse>“');
  if (a.github != null && (typeof a.github !== 'string' || !/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(a.github))) throw new Error('aktualisierung.github braucht die Form besitzer/repo');
  // Mitautoren des Export-Commits (Co-authored-by), jeweils „Name <adresse>“
  if (a.mitautoren != null && (!Array.isArray(a.mitautoren) || !a.mitautoren.every((x) => typeof x === 'string' && /^[^<>\n]+ <[^<>\s]+@[^<>\s]+>$/.test(x))))
    throw new Error('aktualisierung.mitautoren braucht eine Liste wie ["Name <adresse>"]');
  // Ordner für Exporte aus der Oberfläche (DESIGN.md exportieren); in der App gibt es keine Browser-Downloads
  const exportOrdner = pfad(roh.export ?? '~/Downloads');
  // Früherer Datenordner, aus dem der erste Start einmal die Garnituren kopiert (werkzeuge/tokenwear/uebernahme.mjs)
  const uebernahme = roh.uebernahme ? pfad(roh.uebernahme) : null;
  return { daten, export: exportOrdner, render, uebernahme, aktualisierung: { quelle: !a.quelle ? null : /^https:\/\//i.test(a.quelle) ? a.quelle : pfad(a.quelle),
    node: a.node ? pfad(a.node) : null, shasums: a.shasums ? pfad(a.shasums) : null, github: a.github ?? null, autor: a.autor ?? null, mitautoren: a.mitautoren ?? [] } };
}
