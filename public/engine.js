// Hülle der Oberfläche: Kopfleiste (Titel, Suche, Knöpfe), drei Felder (links Liste, Mitte, rechts Einzelheiten), unten Statuspunkte, Bereiche als Pillen, Lage rechts.
// Die Bereiche stehen in engine.json ({ id, name, symbol, taste }). Jeder Bereich ist ein Modul in bereiche/<id>.js mit
// { titel, layout: { links, rechts }, aktivieren(ctx), deaktivieren(), kopf({ links, rechts }), sicht() }.
// Die Mac-App ruft window.engineBereich(n) und window.engineZiehen(x, y) und wartet für Bilder auf window.engineBereit (app/Sources/Engine/main.swift);
// sie meldet sich als window.webkit.messageHandlers.engine.
import { api, esc, tastenName, toast } from './gemeinsam.js';
import { sym } from './symbole.js';
import { sicht, sichtAnmelden } from './sicht.js';
import { spaltenGriff } from './ke/spalten-ziehen.js';

export let BEREICHE = [];
const ID = (s) => document.getElementById(s);
const imApp = !!window.webkit?.messageHandlers?.engine;
if (imApp) document.documentElement.classList.add('in-app');
if (new URLSearchParams(location.search).has('vorschau')) document.documentElement.classList.add('vorschau');

const FELDER = 'engine:felder';
export const felder = { links: true, rechts: true };
try { Object.assign(felder, JSON.parse(localStorage.getItem(FELDER) ?? '{}')); } catch { /* */ }
function felderSetzen(o) { Object.assign(felder, o); try { localStorage.setItem(FELDER, JSON.stringify(felder)); } catch { /* */ } if (aktiv) { layout(aktiv); kopfBauen(); } }

let engine = null, aktiv = null, aktivId = null, zaehler = 0; const module = new Map();
export const ctx = {
  links: ID('links'), mitte: ID('mmitte'), rechts: ID('rechts'), top: ID('top-links'), topRechts: ID('top-rechts'),
  bereich: (id, o) => zeigeBereich(id, o), toast, pop: popZeigen, engine: () => engine,
};

export { toast };   // liegt in gemeinsam.js
// Der offene Bereich, für die Werkzeuge zustand_lesen und zustand_setzen (public/app-werkzeuge.js)
export const offenerBereich = () => (aktiv ? { id: aktivId, modul: aktiv } : null);

async function modul(b) { if (!module.has(b.id)) module.set(b.id, (await import(`./bereiche/${b.id}.js`)).default); return module.get(b.id); }
export async function zeigeBereich(id, o = {}) {
  const b = BEREICHE.find((x) => x.id === id) ?? BEREICHE[0], mein = ++zaehler;
  let v; try { v = await modul(b); } catch (e) { ID('mmitte').innerHTML = `<div class="fehlerbox"><b>Bereich „${esc(b.name)}“ lädt nicht</b>${esc(e.message)}</div>`; console.error(e); return; }
  if (mein !== zaehler) return;
  if (aktiv?.deaktivieren) { try { aktiv.deaktivieren(); } catch (e) { console.warn(e); } }
  for (const f of ['links', 'rechts', 'mmitte']) { ID(f).replaceChildren(); ID(f).onclick = null; ID(f).className = 'feld'; }
  document.querySelector('.pop')?.remove();
  aktiv = v; aktivId = b.id; document.body.dataset.bereich = b.id; document.body.dataset.bereichName = b.name;
  // was ein Agent mit ansicht_lesen sieht (sicht.js). Ein Bereich ohne eigene sicht() löscht eine fremde Anmeldung nicht.
  if (v.sicht) sichtAnmelden(b.id, () => v.sicht());
  const u = new URL(location.href); u.searchParams.set('bereich', b.id); history.replaceState(null, '', u);
  try { localStorage.setItem('engine:bereich', b.id); } catch { /* */ }
  layout(v); kopfBauen(); seitenBauen();
  await v.aktivieren({ ...ctx, ...o });
}
function layout(v) {
  const l = v.layout ?? { links: true, rechts: true }, m = ID('mitte');
  m.classList.toggle('ohne-links', !(l.links && felder.links));
  m.classList.toggle('ohne-rechts', !(l.rechts && felder.rechts));
  spaltenGriff();   // Griffe an die Innenkanten, gemerkte Breite des Bereichs holen (Doppelklick: Standardbreite)
}

// ── Kopfleiste: links Titel (und Suche) des Bereichs, rechts Feld-Knöpfe, dann die Knöpfe des Bereichs (höchstens ein Hauptknopf) ──
function kopfBauen() {
  const v = aktiv; if (!v) return;
  const links = ID('top-links'), rechts = ID('top-rechts'), b = BEREICHE.find((x) => x.id === aktivId), lay = v.layout ?? {};
  links.innerHTML = `<span class="titelz">${esc(v.titel ?? b.name)}</span>`;
  const r = `${lay.links ? `<button class="ico${felder.links ? ' on' : ''}" id="f-links" title="Linkes Feld ein/aus">${sym('panel-left')}</button>` : ''}`
    + `${lay.rechts ? `<button class="ico${felder.rechts ? ' on' : ''}" id="f-rechts" title="Rechtes Feld ein/aus">${sym('panel-right')}</button>` : ''}`;
  rechts.innerHTML = r ? `${r}<span class="trenn"></span>` : '';
  rechts.querySelector('#f-links')?.addEventListener('click', () => felderSetzen({ links: !felder.links }));
  rechts.querySelector('#f-rechts')?.addEventListener('click', () => felderSetzen({ rechts: !felder.rechts }));
  if (v.kopf) v.kopf({ links, rechts });
  if (rechts.lastElementChild?.classList.contains('trenn')) rechts.lastElementChild.remove();   // kein Trennstrich ohne Knopf dahinter
}

// ── Unten: Bereiche als Pillen (Symbol und Name, Taste im Hinweis) ──
function seitenBauen() {
  ID('pages').innerHTML = BEREICHE.map((b) => `<button class="pg${b.id === aktivId ? ' on' : ''}" data-b="${b.id}" title="${esc(b.name)}${b.taste ? ` (${tastenName(b.taste)})` : ''}">${sym(b.symbol)}<span class="pg-t">${esc(b.name)}</span></button>`).join('');
  ID('pages').onclick = (e) => { const k = e.target.closest('.pg'); if (k) zeigeBereich(k.dataset.b); };
  statusBauen();
}

// ── Statuszeile: ein Punkt für den Server (grün antwortet, rot nicht). Die Bereiche von Tokenwear bringen eigene Leisten mit und blenden diese aus
// (public/tokenwear/rahmen.css); die Statuszeile bleibt für Bereiche ohne eigenen Rahmen.
let lage = { server: null };
const PUNKT = { ok: '', warte: 'w', fehler: 'r', aus: 'g' };
function statusBauen() {
  const z = lage.server === null ? 'aus' : lage.server ? 'ok' : 'fehler';
  ID('st-l').innerHTML = `<button data-p="server" title="Server"><i class="${PUNKT[z]}"></i><span>Server</span></button>`;
  ID('st-r').innerHTML = '';
}
async function statusHolen() {
  try { await api('/api/engine'); lage = { server: true }; } catch { lage = { server: false }; }
  statusBauen();
}
let popId = null;
export function popZeigen(knopf, titel, zeilen, { rechts = false } = {}) {
  document.querySelector('.pop')?.remove();
  if (popId === titel) { popId = null; return; }
  const p = document.createElement('div'); p.className = 'pop';
  p.innerHTML = `<h3>${esc(titel)}</h3>` + zeilen.map(([a, b, lang]) => `<div class="zl${lang ? ' lang' : ''}"><span>${esc(a)}</span><span>${esc(b)}</span></div>`).join('');
  (rechts ? ID('st-r') : ID('st-l')).append(p); popId = titel;
}
document.addEventListener('click', (e) => {
  if (e.target.closest('.pop')) return;
  const b = e.target.closest('#st-l button, #st-r button');
  if (!b) { document.querySelector('.pop')?.remove(); popId = null; return; }
  const zeilen = { server: [['App', engine?.name ?? ''], ['Stand', lage.server ? 'antwortet' : 'antwortet nicht']] }[b.dataset.p] ?? [];
  popZeigen(b, b.title || b.textContent, zeilen);
});

// ── Tastatur, Mac-App ──
document.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && /^[1-9]$/.test(e.key)) { const b = BEREICHE.find((x) => x.taste === +e.key); if (b) { e.preventDefault(); zeigeBereich(b.id); } } });
document.addEventListener('click', (e) => { if (e.target.matches?.('button')) e.target.blur?.(); }, true);
window.engineBereich = (n) => { const b = BEREICHE.find((x) => x.taste === n) ?? BEREICHE[n - 1]; if (b) zeigeBereich(b.id); };
window.engineZiehen = (x, y) => { const el = document.elementFromPoint(x, y); if (!el || !el.closest('#top')) return false; return !el.closest('button, input, a, label, select, textarea, .chipk, .seg'); };
window.engineSicht = sicht;   // was ein Agent sieht, als Satz (sicht.js, Werkzeug ansicht_lesen)

// ── Start ──
async function start() {
  try { engine = await api('/api/engine'); } catch (e) { document.body.insertAdjacentHTML('beforeend', `<div class="fehlerbox"><b>Keine Verbindung zur Engine</b>${esc(e.message)}</div>`); return; }
  document.title = engine.name ?? 'Engine';
  if (engine.nutzer) document.documentElement.dataset.nutzer = engine.nutzer;   // Anrede für Texte der Seite (public/nutzer.js)
  BEREICHE = (engine.bereiche ?? []).map((b, i) => ({ ...b, taste: b.taste ?? i + 1 }));
  await statusHolen(); setInterval(() => { if (!document.hidden) statusHolen(); }, 15000);
  const q = new URLSearchParams(location.search);
  let gemerkt = null; try { gemerkt = localStorage.getItem('engine:bereich'); } catch { /* */ }
  await zeigeBereich(q.get('bereich') ?? gemerkt ?? BEREICHE[0]?.id);
  import('./aktionen-live.js').catch((e) => console.warn('Werkzeuge live', e));   // Werkzeuge der Agenten live im Fenster
  window.engineBereit = true;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) statusHolen(); });
start();
