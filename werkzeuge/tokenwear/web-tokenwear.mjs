import { schluesselGilt } from '../fenster.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { markdown, mixZeile } from '../../public/tokenwear/bauplan.js';
import { zeigen } from '../plattform.mjs';
import { belegungPruefen, bilder, bildDatei, katalog, mitgeliefert } from './katalog.mjs';
import { einstellungenLesen } from './einstellungen.mjs';
import { garnituren, sichern, loeschen, aktivSetzen, favorit } from './garnituren.mjs';
import { anlegen, abarbeiten, abbrechen, renders, status, serverStart } from './renders.mjs';
import { aktualisieren, versionKurz, versionStand } from './version.mjs';
import { altUebernehmen } from './uebernahme.mjs';

export function warteschlangeStarten() {
  if (process.env.ENGINE_PROBE && !process.env.TOKENWEAR_EINSTELLUNGEN) return;
  // Erster Start: Garnituren einmal als Kopie aus einem früheren Datenordner übernehmen, wenn die Einstellungen einen nennen (werkzeuge/tokenwear/uebernahme.mjs)
  try { const u = altUebernehmen(einstellungenLesen()); if (u.text) console.log(`Übernahme: ${u.text}`); }
  catch (err) { console.error(`Übernahme aus dem früheren Datenordner ging nicht: ${err.message}`); }
  serverStart(einstellungenLesen);
}

export async function tokenwearApi(req, res, pfad, { json, koerper, eigeneSeite, ausDemFenster }) {
  const weg = pfad.slice('/api/app/tokenwear/'.length);
  try {
    if (req.method === 'POST' && !eigeneSeite(req)) return json(res, { fehler: 'Nur von der eigenen Seite' }, 403);
    if (req.method === 'POST' && weg === 'aktualisieren' && !(ausDemFenster(req) && schluesselGilt(req)))
      return json(res, { fehler: `Aktualisieren nur aus dem Fenster von ${versionKurz().name}` }, 403);
    if (process.env.ENGINE_PROBE && !process.env.TOKENWEAR_EINSTELLUNGEN)
      return json(res, { fehler: `Probe-Server braucht eigene ${versionKurz().name}-Einstellungen` }, 409);
    const e = einstellungenLesen();
    if (req.method === 'GET') {
      if (weg === 'zustand') {
        const { garnituren: g, aktiv, favoriten } = garnituren(e);
        return json(res, { garnituren: g, aktiv, favoriten, bilder: bilder(e), renders: renders(e), renderer: status(e), version: versionKurz() });
      }
      if (weg === 'renders') return json(res, { renders: renders(e), renderer: status(e) });
      if (weg === 'version') return json(res, await versionStand(e));
      const m = /^bild\/(figur|bueste|kopf)\/([a-z0-9_-]+)\.webp$/.exec(weg);
      if (m) {
        const datei = bildDatei(join(e.daten, 'renders'), m[1], m[2]);
        if (datei) {
          const inhalt = readFileSync(datei);
          res.writeHead(200, { 'Content-Type': 'image/webp', 'Content-Length': inhalt.length, 'X-Content-Type-Options': 'nosniff' });
          return res.end(inhalt);
        }
      }
    } else if (req.method === 'POST') {
      let o;
      try { o = await koerper(req); }
      catch { return json(res, { fehler: 'Anfrage enthält kein gültiges JSON' }, 400); }
      if (!o || typeof o !== 'object' || Array.isArray(o)) return json(res, { fehler: 'JSON-Objekt erwartet' }, 400);
      if (weg === 'garnitur') return json(res, { ok: true, garnitur: sichern(e, o) });
      // „Im Finder zeigen“ auf der Bühne: das Bild der Figur, mitgeliefert oder gerendert (plattform.mjs: in Probe-Servern öffnet nichts)
      if (weg === 'zeigen') {
        const id = String(o.bild ?? '');
        const datei = bildDatei(join(e.daten, 'renders'), 'figur', id) ?? bildDatei(mitgeliefert, 'figur', id);
        if (!datei) return json(res, { fehler: 'Bild nicht gefunden' }, 404);
        return json(res, { ok: true, ...zeigen(datei) });
      }
      // „DESIGN.md exportieren“: In der App gibt es keine Browser-Downloads; die Datei kommt in den Ordner für Exporte (Einstellung export,
      // Vorgabe ~/Downloads), nie überschrieben (Name mit Zahl), dann im Finder gezeigt
      if (weg === 'export') {
        const belegung = belegungPruefen(o.belegung);
        const titel = (typeof o.titel === 'string' && o.titel.trim() ? o.titel.trim() : mixZeile(katalog, belegung)).slice(0, 120);
        const stamm = 'design-' + (titel.toLocaleLowerCase('de').replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'bauplan');
        mkdirSync(e.export, { recursive: true });
        for (let n = 1; n < 1000; n++) {
          const datei = stamm + (n > 1 ? `-${n}` : '') + '.md', ziel = join(e.export, datei);
          try { writeFileSync(ziel, markdown(katalog, belegung, titel) + '\n', { flag: 'wx' }); }
          catch (err) { if (err.code === 'EEXIST') continue; throw err; }
          zeigen(ziel);
          return json(res, { ok: true, datei, ordner: e.export, pfad: ziel });
        }
        return json(res, { fehler: 'Kein freier Dateiname im Ordner für Exporte' }, 409);
      }
      if (weg === 'aktiv') aktivSetzen(e, o.id);
      else if (weg === 'favorit') favorit(e, o.skin, o.an);
      else if (weg === 'rendern') {
        const ergebnis = anlegen(e, o.belegung);
        if (ergebnis.render) void abarbeiten(e).catch(err => console.error('Rendern: ' + err.message));
        return json(res, { ok: true, ...ergebnis });
      } else if (weg === 'aktualisieren') {
        if (o.probe !== undefined && typeof o.probe !== 'boolean') return json(res, { fehler: 'probe muss ein Wahrheitswert sein' }, 400);
        return json(res, await aktualisieren(e, { probe: o.probe }));
      } else {
        const g = /^garnitur\/([a-z0-9-]+)\/loeschen$/.exec(weg);
        const r = /^render\/([a-z0-9-]+)\/abbrechen$/.exec(weg);
        if (g) loeschen(e, g[1]);
        else if (r) abbrechen(e, r[1]);
        else return json(res, { fehler: 'Weg nicht gefunden' }, 404);
      }
      return json(res, { ok: true });
    } else return json(res, { fehler: 'Methode nicht erlaubt' }, 405);
    return json(res, { fehler: 'Weg oder Bild nicht gefunden' }, 404);
  } catch (e) { return json(res, { fehler: e.message, ...(e.code && { code: e.code }) }, e.status ?? 500); }
}
