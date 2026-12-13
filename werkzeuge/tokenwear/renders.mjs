import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as warten } from 'node:timers/promises';
import { bildId } from '../../public/tokenwear/bauplan.js';
import { belegungPruefen, bildDatei, groessen, katalog, mitgeliefert } from './katalog.mjs';
import { gesperrt, lesen, schreiben, TokenwearFehler } from './speicher.mjs';
import { lebt, renderBefehl } from './plattform.mjs';

const liste = e => join(e.daten, 'renders.json');
const sperre = e => join(e.daten, '.render-sperre');
const server = e => join(e.daten, '.render-server');
const jetzt = () => new Date().toISOString();
export const renders = e => lesen(liste(e), () => ({ version: 1, renders: [] })).renders;

export function status(e) {
  if (!e.render) return { art: null, name: null, bereit: false, text: 'Kein Render-Rechner eingestellt' };
  const { art, name } = e.render;
  return { art, name: name || (art === 'ersatz' ? 'Ersatz-Renderer' : 'Render-Rechner'), bereit: true,
    text: art === 'ersatz' ? 'Ersatz-Renderer (Probedaten)' : (name || 'Render-Rechner') };
}

function speichern(e, jobs) { schreiben(liste(e), { version: 1, renders: jobs }); }
export function anlegen(e, b) {
  const belegung = belegungPruefen(b), bild = bildId(katalog, belegung);
  return gesperrt(e.daten, () => {
    if (bildDatei(mitgeliefert, 'figur', bild) || bildDatei(join(e.daten, 'renders'), 'figur', bild)) return { schonDa: true };
    if (!e.render) throw new TokenwearFehler(status(e).text, 'kein-renderer');
    const jobs = renders(e);
    const offen = jobs.find(r => r.bild === bild && ['wartet', 'laeuft'].includes(r.zustand));
    if (offen) return { render: offen };
    const render = { id: randomUUID(), bild, belegung, zustand: 'wartet', erstellt: jetzt(), beginn: null, ende: null,
      sekunden: null, fehler: null, renderer: e.render.art === 'ersatz' ? 'ersatz' : status(e).name };
    jobs.push(render);
    speichern(e, jobs);
    return { render };
  });
}
export function abbrechen(e, id) {
  return gesperrt(e.daten, () => {
    const jobs = renders(e), r = jobs.find(r => r.id === id);
    if (!r) throw new TokenwearFehler('Render-Auftrag nicht gefunden', 'fehlt', 404);
    if (r.zustand === 'abgebrochen') return r;
    if (!['wartet', 'laeuft'].includes(r.zustand)) throw new TokenwearFehler('Render-Auftrag ist bereits beendet', 'beendet');
    Object.assign(r, { zustand: 'abgebrochen', ende: jetzt(), fehler: 'Rendern abgebrochen' });
    speichern(e, jobs);
    return r;
  });
}

// Sperre und Auftragswechsel im selben kurzen Schreibabschnitt. Ein anderer Prozess darf weiterhin abbrechen.
function naechster(e) {
  return gesperrt(e.daten, () => {
    const besitzer = lesen(sperre(e), () => null);
    if (lebt(besitzer?.pid)) return null;
    if (lebt(besitzer?.helfer)) return { ausklang: true };
    const jobs = renders(e);
    let geaendert = false;
    for (const r of jobs.filter(r => r.zustand === 'laeuft')) {
      Object.assign(r, { zustand: 'abgebrochen', ende: jetzt(), fehler: 'App wurde während des Renderns beendet' });
      geaendert = true;
    }
    const job = jobs.find(r => r.zustand === 'wartet');
    if (job) {
      if (e.render) {
        schreiben(sperre(e), { pid: process.pid, id: job.id });
        Object.assign(job, { zustand: 'laeuft', beginn: jetzt(), renderer: e.render.art === 'ersatz' ? 'ersatz' : status(e).name });
      } else {
        Object.assign(job, { zustand: 'fehler', ende: jetzt(), fehler: status(e).text });
      }
      geaendert = true;
    }
    if (!job || !e.render) rmSync(sperre(e), { force: true });
    if (geaendert) speichern(e, jobs);
    return job;
  });
}
async function ausfuehren(e, job) {
  const start = performance.now(), controller = new AbortController();
  // Auch Abbrüche aus einer anderen App- oder CLI-Instanz bemerken.
  const kontrolle = setInterval(() => {
    try { if (renders(e).find(r => r.id === job.id)?.zustand !== 'laeuft') controller.abort(); }
    catch (err) { controller.abort(err); }
  }, 100);
  let arbeit, ziel, fehler;
  try {
    arbeit = mkdtempSync(join(e.daten, '.render-'));
    ziel = Object.fromEntries(groessen.map(g => [g, join(arbeit, g + '.webp')]));
    if (e.render.art === 'ersatz') {
      await warten(e.render.sekunden * 1000, undefined, { signal: controller.signal });
      for (const g of groessen) {
        const quelle = bildDatei(mitgeliefert, g, job.belegung.skin) || bildDatei(mitgeliefert, g, 'rohling');
        if (quelle) copyFileSync(quelle, ziel[g]);
      }
    } else {
      const auftrag = join(arbeit, 'auftrag.json');
      writeFileSync(auftrag, JSON.stringify({ belegung: job.belegung, bild: job.bild, ziel }));
      await renderBefehl(e.render, auftrag, controller.signal, helfer => {
        gesperrt(e.daten, () => schreiben(sperre(e), { pid: process.pid, id: job.id, helfer }));
      });
    }
    if (!existsSync(ziel.figur)) throw new Error('Der Render-Rechner hat keine Figur geliefert');
    for (const p of Object.values(ziel).filter(existsSync)) {
      const s = lstatSync(p);
      if (!s.isFile() || !s.size) throw new Error('Der Render-Rechner hat eine ungültige Bilddatei geliefert');
    }
  } catch (err) { fehler = err.message; }
  finally { clearInterval(kontrolle); }
  try {
    gesperrt(e.daten, () => {
      const jobs = renders(e), r = jobs.find(r => r.id === job.id);
      if (r.zustand === 'laeuft') {
        if (!fehler) {
          try {
            // Die Figur zuletzt sichtbar machen. Sie kennzeichnet einen vollständigen Bildsatz.
            for (const g of ['bueste', 'kopf', 'figur']) {
              const dir = join(e.daten, 'renders', g);
              if (!existsSync(ziel[g])) continue;
              mkdirSync(dir, { recursive: true });
              if (lstatSync(dir).isSymbolicLink() || lstatSync(join(e.daten, 'renders')).isSymbolicLink()) throw new Error('Ungültiger Bildordner');
              renameSync(ziel[g], join(dir, job.bild + '.webp'));
            }
          } catch (err) { fehler = err.message; }
        }
        Object.assign(r, { zustand: fehler ? 'fehler' : 'fertig', ende: jetzt(), fehler: fehler ?? null });
      }
      r.sekunden = (performance.now() - start) / 1000;
      speichern(e, jobs);
      rmSync(sperre(e), { force: true });
    });
  } finally { if (arbeit) rmSync(arbeit, { recursive: true, force: true }); }
}
export async function abarbeiten(e) {
  for (;;) {
    const job = naechster(e);
    if (!job) return;
    if (job.ausklang) { await warten(100); continue; }
    if (job.zustand === 'laeuft') await ausfuehren(e, job);
  }
}
export const serverLebt = e => lebt(lesen(server(e), () => null)?.pid);
export function serverStart(einstellungenLesen) {
  let beschaeftigt = false, angemeldet;
  async function nachsehen() {
    if (beschaeftigt) return;
    beschaeftigt = true;
    try {
      const e = einstellungenLesen();
      if (angemeldet && (e.daten !== angemeldet.daten || !e.render)) {
        gesperrt(angemeldet.daten, () => {
          if (lesen(server(angemeldet), () => null)?.pid === process.pid) rmSync(server(angemeldet), { force: true });
        });
        angemeldet = null;
      }
      if (!angemeldet && e.render) {
        gesperrt(e.daten, () => schreiben(server(e), { pid: process.pid }));
        angemeldet = e;
      }
      if (existsSync(sperre(e)) || renders(e).some(r => ['wartet', 'laeuft'].includes(r.zustand))) await abarbeiten(e);
    } catch (err) { console.error('Render-Warteschlange: ' + err.message); }
    finally { beschaeftigt = false; }
  }
  void nachsehen();
  const timer = setInterval(nachsehen, 750);
  timer.unref();
  return timer;
}
