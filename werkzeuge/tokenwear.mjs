#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { markdown, tokensCss } from '../public/tokenwear/bauplan.js';
import { belegungPruefen, katalog } from './tokenwear/katalog.mjs';
import { einrichten, einstellungenLesen } from './tokenwear/einstellungen.mjs';
import { garnituren, sichern, loeschen, favorit, aktivSetzen } from './tokenwear/garnituren.mjs';
import { anlegen, abarbeiten, abbrechen, renders, serverLebt, status } from './tokenwear/renders.mjs';
import { aktualisieren, versionStand, versionText } from './tokenwear/version.mjs';

const befehle = {
  stile: '', stil: '<id>', bauplan: '--belegung <json> [--titel <text>] [--tokens]',
  garnituren: '', 'garnitur-sichern': '--name <name> --belegung <json> [--id <id>]', 'garnitur-loeschen': '<id>',
  aktiv: '<id>', favorit: '<skin> <an|aus>', renders: '', rendern: '--belegung <json>', 'render-abbrechen': '<id>',
  version: '', aktualisieren: '[--probe]', einrichten: '', hilfe: ''
};
const aufruffehler = text => Object.assign(new Error(text), { aufruf: true });
async function main(args) {
  const cmd = args.shift() ?? 'hilfe';
  if (!Object.hasOwn(befehle, cmd)) throw aufruffehler('Unbekannter Befehl: ' + cmd);
  const syntax = befehle[cmd], options = { json: { type: 'boolean' } };
  for (const m of syntax.matchAll(/--([a-z]+)( <[a-z]+>)?/g)) options[m[1]] = { type: m[2] ? 'string' : 'boolean' };
  let eingabe;
  try { eingabe = parseArgs({ args, options, allowPositionals: true }); } catch (err) { throw aufruffehler('Ungültiger Aufruf: ' + err.message); }
  const { values: v, positionals: pos } = eingabe;
  const zahl = cmd === 'favorit' ? 2 : syntax.startsWith('<') ? 1 : 0;
  if (pos.length !== zahl || (syntax.startsWith('--') && (!v.belegung || (cmd === 'garnitur-sichern' && !v.name))))
    throw aufruffehler('Aufruf: ' + cmd + ' ' + syntax);
  const [id] = pos;
  let b;
  if (v.belegung) {
    try { b = JSON.parse(v.belegung); } catch { throw aufruffehler('Belegung ist kein gültiges JSON'); }
    b = belegungPruefen(b);
  }
  if (cmd === 'hilfe') return { befehle };
  if (cmd === 'einrichten') return einrichten();
  if (cmd === 'stile') return { stile: katalog.TOKENWEAR.skins };
  if (cmd === 'stil') {
    const stil = katalog.STILE.stile[id];
    if (!stil) throw new Error('Unbekannter Stil: ' + id);
    return { ...katalog.TOKENWEAR.skins.find(s => s.id === id), ...stil };
  }
  if (cmd === 'bauplan') return { text: v.tokens ? tokensCss(katalog, b) : markdown(katalog, b, v.titel) };
  const e = einstellungenLesen();
  switch (cmd) {
    case 'garnituren': return garnituren(e);
    case 'garnitur-sichern': return { ok: true, garnitur: sichern(e, { id: v.id, name: v.name, belegung: b }) };
    case 'garnitur-loeschen': loeschen(e, id); break;
    case 'aktiv': aktivSetzen(e, id); break;
    case 'favorit':
      if (!['an', 'aus'].includes(pos[1])) throw aufruffehler('Favorit braucht an oder aus');
      favorit(e, id, pos[1] === 'an'); break;
    case 'renders': return { renders: renders(e), renderer: status(e) };
    case 'render-abbrechen': return { ok: true, render: abbrechen(e, id) };
    case 'rendern': {
      const r = anlegen(e, b);
      if (r.render && !serverLebt(e)) {
        await abarbeiten(e);
        r.render = renders(e).find(job => job.id === r.render.id);
        if (r.render.zustand === 'fehler') throw new Error(r.render.fehler);
      }
      return { ok: true, ...r };
    }
    case 'version': return versionStand(e);
    case 'aktualisieren': return aktualisieren(e, { probe: !!v.probe });
  }
  return { ok: true };
}
function lesbar(r) {
  if (r.befehle) return Object.entries(r.befehle).map(([cmd, syntax]) => (cmd + ' ' + syntax).trim()).join('\n');
  if (r.text) return Array.isArray(r.text) ? r.text.join('\n') : r.text;
  if ('fassung' in r) return versionText(r).join('\n');
  if (r.stile || r.garnituren) return (r.stile || r.garnituren).map(x => x.id + '  ' + x.name).join('\n');
  if (r.renders) return [r.renderer.text, ...r.renders.map(x => x.bild + ' · ' + x.zustand)].join('\n');
  if (r.render) return r.render.id + ' · ' + r.render.zustand;
  if (r.garnitur) return r.garnitur.id + ' · ' + r.garnitur.name;
  if (r.datei) return (r.angelegt ? 'Angelegt: ' : 'Schon vorhanden: ') + r.datei;
  if (r.schonDa) return 'Bild schon vorhanden';
  if (r.ok) return 'Erledigt';
  return JSON.stringify(r, null, 2);
}
const args = process.argv.slice(2), json = args.includes('--json');
try {
  const r = await main(args);
  console.log(json ? JSON.stringify(r) : lesbar(r));
} catch (e) {
  if (json) console.log(JSON.stringify({ fehler: e.message, code: e.code || (e.aufruf ? 'aufruf' : 'fehler') }));
  else console.error(e.message);
  process.exitCode = e.aufruf ? 2 : 1;
}
