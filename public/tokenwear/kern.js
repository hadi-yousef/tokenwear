// Gemeinsamer Teil der Oberfläche: Katalog, Zustand vom Server, Bilder, Schnittstelle, Rahmen der Bereiche, Einstellungen. Die Bereiche
// Stilwelten (public/bereiche/welten.js) und Tokenwear (public/bereiche/tokenwear.js) laufen je in einem eigenen
// Shadow DOM mit ihren Stylesheets; so mischen sich Hülle und Bereich nicht (gleiche Klassen wie .kopf, .gross).
// Katalog: window.STILE und window.TOKENWEAR aus public/tokenwear/stile.js und daten.js; index.html lädt beide vor engine.js.
import { api, post } from '../gemeinsam.js';

export const K = { STILE: window.STILE, TOKENWEAR: window.TOKENWEAR };
export const BASIS = '/api/app/tokenwear';
export { api, post };

// ── Zustand vom Server (werkzeuge/tokenwear/web-tokenwear.mjs): Garnituren, Favoriten, Bilder, Renderliste, Render-Rechner, Version ──
let zustand = null;
const hoerer = new Set();
export const jetzt = () => zustand;
export const appName = () => zustand?.version?.name ?? document.title;
export async function laden() { zustand = await api(`${BASIS}/zustand`); melden(); return zustand; }
export function setzen(teil) { zustand = { ...zustand, ...teil }; melden(); }
export function abonnieren(f) { hoerer.add(f); return () => hoerer.delete(f); }
function melden() { for (const f of hoerer) { try { f(zustand); } catch (e) { console.error(e); } } }

export const vorhanden = () => new Set((zustand?.bilder ?? []).map((b) => b.id));
// Adresse eines Bildes: mitgeliefert unter /app/tokenwear/bilder/, gerendert über die Schnittstelle; fehlt eine Größe, nimmt es die ganze Figur
export function bild(groesse, id) {
  const b = zustand?.bilder?.find((x) => x.id === id);
  return b?.[groesse] ?? b?.figur ?? `/app/tokenwear/bilder/${groesse}/${id}.webp`;
}

// Uhrzeit einer Garnitur wie im Entwurf: heute „HH:MM“, sonst „gestern“ oder das Datum; Vorlagen ohne Änderung heißen „Vorlage“
export function wann(g) {
  if (!g.geaendert) return g.vorlage ? 'Vorlage' : '';
  const d = new Date(g.geaendert), h = new Date();
  if (d.toDateString() === h.toDateString()) return d.toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' });
  const g2 = new Date(h); g2.setDate(h.getDate() - 1);
  if (d.toDateString() === g2.toDateString()) return 'gestern';
  return d.toLocaleDateString('de-AT', { day: 'numeric', month: 'short' });
}

// ── Rahmen: Shadow-Host mit den Stylesheets (einmal geholt, als CSSStyleSheet geteilt, damit nichts ungestylt aufblitzt) ──
const blaetter = new Map();
async function blatt(datei) {
  if (!blaetter.has(datei)) blaetter.set(datei, fetch(`/app/tokenwear/${datei}`, { cache: 'no-store' }).then((r) => r.text()).then((t) => { const s = new CSSStyleSheet(); s.replaceSync(t); return s; }));
  return blaetter.get(datei);
}
export async function rahmen(css, html, dazu = []) {
  const h = document.createElement('div');
  h.className = 'sp-host';
  const d = document.documentElement;
  h.classList.toggle('in-app', d.classList.contains('in-app'));
  h.classList.toggle('vorschau', d.classList.contains('vorschau'));
  const root = h.attachShadow({ mode: 'open' });
  wurzeln.set(root, [...(await Promise.all(css.map(blatt))), ...dazu]);
  await anwenden(root);
  root.innerHTML = html;
  return { h, root };
}

// Ansichts-Einstellungen der Engine (localStorage), umgeschaltet ohne Neustart in allen offenen Bereichen.
export const AUSSEHEN = { standard: { get name() { return appName() + ' A'; }, datei: null }, neumorphism: { name: 'Neumorphism', datei: 'aussehen/neumorphism.css' } };
const AUSSEHEN_SCHLUESSEL = 'tokenwear:aussehen';
let gewaehlt = (() => { try { const a = localStorage.getItem(AUSSEHEN_SCHLUESSEL); return AUSSEHEN[a] ? a : 'standard'; } catch { return 'standard'; } })();
export const aussehen = () => gewaehlt;
const wurzeln = new Map();   // Shadow-Root eines Bereichs → seine Stylesheets aus dem Entwurf
async function anwenden(root) {
  const datei = AUSSEHEN[gewaehlt].datei;
  root.adoptedStyleSheets = [...wurzeln.get(root), ...(datei ? [await blatt(datei)] : [])];
}
export async function aussehenSetzen(a) {
  if (!AUSSEHEN[a]) throw new Error(`Unbekanntes Aussehen „${a}“`);
  gewaehlt = a;
  try { localStorage.setItem(AUSSEHEN_SCHLUESSEL, a); } catch { /* ohne Speicher gilt es bis zum Neuladen */ }
  await Promise.all([...wurzeln.keys()].map(anwenden));
}

// Fenster ziehen: Die Mac-Hülle fragt window.engineZiehen(x, y) für Klicks in die Kopfleiste (app/Sources/Engine/main.swift). Im Shadow DOM
const vorher = window.engineZiehen;
window.engineZiehen = (x, y) => {
  const el = document.elementFromPoint(x, y), host = el?.closest?.('.sp-host');
  if (!host) return vorher ? vorher(x, y) : false;
  const innen = host.shadowRoot.elementFromPoint(x, y);
  if (!innen?.closest('.kopf')) return false;
  return !innen.closest('button, input, a, label, select, textarea, .segment');
};

// Kopfleiste: gemalte Fensterknöpfe (nur in Bildern der Hülle sichtbar) und Marke „Dev“ für die Fassung aus dem Arbeitsordner
export const AMPEL = '<div class="ampel" aria-hidden="true"><i></i><i></i><i></i></div>';
export function devMarke(root) {
  const m = root.querySelector('.dev-marke');
  if (m) m.hidden = zustand?.version?.fassung !== 'dev';
}
export const ZAHNRAD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export { esc };

// ── Einstellungen (Zahnrad oder ⌘,): Version, Fassung, Quelle, Aktualisieren nur in der Nutzer-App und nur auf Klick,
// dazu der Render-Rechner. b = { zeigen(html), zu, melden(text), $(sel) } aus dem Bereich, der das Blatt zeigt.
export async function einstellungen(b) {
  let v;
  try { v = await api(`${BASIS}/version`); } catch (e) { b.zeigen(`<h4>Einstellungen</h4><p>${esc(e.message)}</p><div class="reihe"><button class="knopf" id="e-zu">Schließen</button></div>`); b.$('#e-zu').onclick = b.zu; return; }
  const nutzer = v.fassung === 'nutzer', n = v.neueste, neuer = v.neuer ?? !!(n && n.version !== v.version);
  const r = zustand?.renderer ?? {};
  const hinweis = !nutzer ? 'Diese Fassung läuft aus dem Arbeitsordner (Dev). Neue Stände kommen dort mit git pull.'
    : !v.quelle ? 'Keine Quelle für Versionen eingestellt (Einstellung „aktualisierung.quelle“).'
    : v.fehler ? `Quelle nicht lesbar: ${v.fehler}` : neuer ? (v.kannAktualisieren === false && v.grund ? v.grund : '') : 'Das ist die neueste Version.';
  b.zeigen(`<h4>Einstellungen</h4>
    <dl class="einst-tabelle">
      <dt>Version</dt><dd>${esc(v.version)}</dd>
      <dt>Fassung</dt><dd>${nutzer ? 'Nutzer-App' : 'Dev, aus dem Arbeitsordner'}</dd>
      <dt>Quelle für Versionen</dt><dd>${v.quelle ? esc(v.quelle) : 'keine eingestellt'}</dd>
      ${n ? `<dt>Neueste in der Quelle</dt><dd>${esc(n.version)}${n.datum ? ` · ${esc(new Date(n.datum).toLocaleDateString('de-AT', { day: 'numeric', month: 'short', year: 'numeric' }))}` : ''}</dd>` : ''}
      ${nutzer ? '' : `<dt>Render-Rechner</dt><dd>${esc(r.text ?? 'nicht bekannt')}</dd>`}
      <dt>Aussehen</dt><dd><div class="segment" id="e-aussehen" role="group" aria-label="Aussehen">${Object.entries(AUSSEHEN).map(([id, a]) =>
        `<button data-aussehen="${id}" class="${id === gewaehlt ? 'an' : ''}" aria-pressed="${id === gewaehlt}">${esc(a.name)}</button>`).join('')}</div></dd>
    </dl>
    ${hinweis ? `<p class="klein">${esc(hinweis)}</p>` : ''}
    ${n?.notizen?.length && neuer ? `<p class="klein">Neu in ${esc(n.version)}: ${n.notizen.map(esc).join(' · ')}</p>` : ''}
    <div class="reihe"><button class="knopf" id="e-zu">Schließen</button>${nutzer && neuer && (v.kannAktualisieren ?? true) ? `<button class="knopf haupt" id="e-akt">Auf ${esc(n.version)} aktualisieren</button>` : ''}</div>`);
  b.$('#e-zu').onclick = b.zu;
  b.$('#e-aussehen').addEventListener('click', async (e) => {
    const knopf = e.target.closest('[data-aussehen]');
    if (!knopf || knopf.dataset.aussehen === gewaehlt) return;
    await aussehenSetzen(knopf.dataset.aussehen);
    for (const x of knopf.parentElement.children) { const an = x === knopf; x.classList.toggle('an', an); x.setAttribute('aria-pressed', String(an)); }
    b.melden(`Aussehen: ${AUSSEHEN[gewaehlt].name}`);
  });
  const k = b.$('#e-akt');
  if (k) k.onclick = async () => {
    k.disabled = true;
    let p;
    try { p = await post(`${BASIS}/aktualisieren`, { probe: true }); } catch (e) { b.melden(e.message); k.disabled = false; return; }
    if (p.aktuell) { b.zu(); b.melden(p.text?.[0] ?? 'Schon die neueste Version'); return; }
    b.zeigen(`<h4>${esc(v.name)} ${esc(p.auf)}</h4><p>Die App schließt sich, legt Version ${esc(p.von)} zur Seite und startet mit Version ${esc(p.auf)} neu. Deine Garnituren und Einstellungen bleiben, wo sie sind.</p>
      ${(p.text ?? []).filter((t) => t.startsWith('✓')).map((t) => `<p class="klein">${esc(t)}</p>`).join('')}
      <div class="reihe"><button class="knopf" id="e-nein">Abbrechen</button><button class="knopf haupt" id="e-ja">Jetzt aktualisieren</button></div>`);
    b.$('#e-nein').onclick = b.zu;
    b.$('#e-ja').onclick = async () => {
      b.$('#e-ja').disabled = true;
      try { await post(`${BASIS}/aktualisieren`, {}); b.zu(); b.melden(`Die App startet gleich mit Version ${p.auf} neu.`); }
      catch (e) { b.zu(); b.melden(e.message); }
    };
  };
}
