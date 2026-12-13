// Engine einer Prüfung beenden und warten, bis sie weg ist. Erst danach darf eine Prüfung ihren
// Probe-Ordner löschen: Vorher löschten Prüfungen gleich nach kill(), der Server schrieb beim Enden noch Gespräche, und im Temp-Ordner blieben
// Probe-Ordner liegen oder das Löschen scheiterte mit ENOTEMPTY. Nach ms gibt es auf, damit keine Prüfung hängt.
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { baumBeenden, hoeflichBeenden } from '../werkzeuge/plattform.mjs';
export const serverBeenden = (k, ms = 6000) => new Promise((ok) => {
  if (!k || k.exitCode !== null || k.signalCode) return ok();
  const uhr = setTimeout(ok, ms); k.once('exit', () => { clearTimeout(uhr); ok(); });
  if (process.platform === 'win32') hoeflichBeenden(k.pid); else k.kill();   // Windows: k.kill beendet hart, der Server räumte nicht auf
});
// Chrome einer Prüfung beenden und warten, bis es weg ist. Unter Windows samt seinen Kindern: ch.kill träfe dort nur den einen
// Prozess, die übrigen hielten das Profil im Probe-Ordner noch gesperrt (am PC gemessen: rmSync scheiterte danach mit EPERM).
export const chromeBeenden = (ch, ms = 5000) => new Promise((ok) => {
  if (!ch || ch.exitCode !== null || ch.signalCode) return ok();
  const uhr = setTimeout(ok, ms); ch.once('exit', () => { clearTimeout(uhr); ok(); });
  if (process.platform === 'win32') baumBeenden(ch); else ch.kill();
});
// Probe-Ordner löschen. Windows gibt Dateien eben beendeter Prozesse erst kurz danach frei (EPERM, EBUSY, ENOTEMPTY): bis ms immer wieder
// versuchen, erst dann scheitern. Am Mac gelingt der erste Versuch.
// Am Mac darf ein Agenten-Dienst den Probe-Ordner überleben: Er merkt, dass der Ordner weg ist, und endet. Unter Windows sperrt er den Ordner
// selbst (dienst.log ist offen). Darum dort zuerst jeden Dienst höflich beenden, den dienst.log im Ordner nennt, nie hart (Nummer kann neu vergeben sein).
export async function ordnerWeg(pfad, ms = 10000) {
  if (process.platform === 'win32') for (const o of ['agent', '.']) {
    let log = ''; try { log = readFileSync(join(pfad, o, 'dienst.log'), 'utf8'); } catch { /* kein Dienst */ }
    for (const m of log.matchAll(/Start, pid (\d+)/g)) await hoeflichBeenden(Number(m[1]), 'SIGTERM', { hart: false });
  }
  for (const bis = Date.now() + ms; ;) {
    try { rmSync(pfad, { recursive: true, force: true }); return; }
    catch (e) { if (Date.now() > bis || !['EPERM', 'EBUSY', 'ENOTEMPTY'].includes(e.code)) throw e; await new Promise((ok) => setTimeout(ok, 200)); }
  }
}

// Prüflauf: node mit den Argumenten (früher unter Windows über einen Job, der abgekoppelte Kinder mitnahm; Tokenwear gibt es nur für den Mac)
export function pruefAufruf(argumente, env) {
  return { programm: process.execPath, argumente, env };
}

// Für eine einzelne, abgeschirmte Probe. schluessel: Die Probe spielt die Hülle und gibt dem Server den Fenster-Schlüssel über dessen
// Standardeingabe (SCHLUESSEL aus tests/fenster-kopf.mjs; ENGINE_FENSTER_LEITUNG=1 sagt nur, dass dort einer kommt). Ohne Angabe startet der
// Server ohne Hülle.
export function probenServerStarten(skript, { cwd, env, schluessel = '' }) {
  if (schluessel) env = { ...env, ENGINE_FENSTER_LEITUNG: '1' };
  const server = spawn(process.execPath, [skript], { cwd, env, stdio: [schluessel ? 'pipe' : 'ignore', 'ignore', 'ignore'] });
  if (schluessel) { server.stdin.on('error', () => {}); server.stdin.end(`${schluessel}\n`); }
  return () => serverBeenden(server);
}
