// Bereich „Stilwelten“ (Startseite): Jede Welt entsteht live aus denselben Bausteinen wie die Bühne der Figur (buehne.css, welten.css, stile.js)
// in Originalgröße 576 × 814 px und wird auf die Spalte verkleinert. Ein Klick öffnet die Figur mit diesem Skin. Läuft in einem eigenen Shadow DOM
// (public/tokenwear/kern.js).
import { K, laden, jetzt, appName, bild, rahmen, AMPEL, devMarke, ZAHNRAD, einstellungen, esc } from '../tokenwear/kern.js';
import { anhaengen, mischTokens } from '../tokenwear/bauplan.js';

const CSS = ['buehne.css', 'welten.css', 'stilwelten.css', 'app.css'];
const MARKUP = `
<header class="kopf">
  ${AMPEL}
  <div class="marke"><h1></h1><span class="dev-marke" hidden title="Diese Fassung läuft aus dem Arbeitsordner">Dev</span><span class="unter" id="unter">Stilwelten</span></div>
  <div class="luecke"></div>
  <div class="segment familien" id="familien" role="group" aria-label="Nach Familie filtern"></div>
  <button class="knopf einst" id="einst" title="Einstellungen (⌘,)" aria-label="Einstellungen">${ZAHNRAD}</button>
  <a class="knopf haupt" id="tokenwear-oeffnen" href="?bereich=tokenwear"></a>
</header>
<main>
  <h2 class="sr">Alle Stilwelten</h2>
  <ul class="wand" id="wand"></ul>
</main>
<div class="meldung" id="meldung" role="status"></div>
<div class="schleier" id="schleier"></div>
<div class="blatt" id="blatt" role="dialog" aria-modal="true"></div>`;

const EXTRA = `
.meldung { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%) translateY(20px); opacity: 0; background: var(--ink); color: var(--feld); padding: 9px 14px; border-radius: 10px; font-weight: 500; transition: .25s ease; z-index: 30; pointer-events: none; }
.meldung.an { opacity: 1; transform: translateX(-50%); }
.schleier { position: fixed; inset: 0; background: rgba(0,0,0,.28); display: none; z-index: 20; }
.schleier.an { display: block; }
.blatt { position: fixed; left: 50%; top: 52px; transform: translateX(-50%); width: 460px; max-width: calc(100% - 24px); background: var(--feld); border-radius: 0 0 14px 14px; box-shadow: 0 18px 48px rgba(0,0,0,.28); padding: 18px; display: none; z-index: 21; }
.blatt.an { display: block; }
.blatt h4 { margin: 0 0 6px; font: 600 17px/1.25 var(--sys); }
.blatt p { margin: 0 0 14px; color: var(--ink2); }
.blatt .reihe { display: flex; gap: 8px; justify-content: flex-end; }
.knopf:disabled { opacity: .6; cursor: default; filter: none; }
.dev-marke { margin-left: -8px; }
:root, :host { --orange: #ff9500; --rot: #ff3b30; }
@media (prefers-color-scheme: dark) { :host { --orange: #ff9f0a; --rot: #ff453a; } }`;

let W = null;

export default {
  titel: 'Stilwelten',
  layout: { links: false, rechts: false },
  async aktivieren(ctx) {
    // Ohne lesbare Daten steht der Grund im Fenster, statt dass die Seite abbricht
    if (!jetzt()) { try { await laden(); } catch (e) { ctx.mitte.innerHTML = `<div class="fehlerbox"><b>${esc(appName())} kann die Daten nicht lesen</b>${esc(e.message)}</div>`; return; } }
    if (!W) W = await bauen(ctx);
    ctx.mitte.append(W.h);
    W.aktiv(ctx);
  },
  sicht() { return `Stilwelten: Ein Klick auf eine Stilkarte öffnet ${appName()} mit diesem Skin`; },
};

async function bauen(ctx0) {
  let ctx = ctx0;
  const extra = new CSSStyleSheet(); extra.replaceSync(EXTRA);
  const { h, root } = await rahmen(CSS, MARKUP, [extra]);   // extra gehört zum Entwurf; ein gewähltes Aussehen liegt darüber
  const D = K.TOKENWEAR, { stile } = K.STILE;
  const $ = (s) => root.querySelector(s);
  $('.kopf h1').textContent = appName();
  $('#tokenwear-oeffnen').textContent = appName() + ' öffnen';
  const BREITE = 576;
  const famName = (id) => (D.familien.find((f) => f.id === id) || {}).name;
  const schriftName = (t) => t['--w-font'].split(',').map((n) => n.trim().replaceAll('"', '')).find((n) => !n.startsWith('-')) || 'Systemschrift';
  const setzeTokens = (el, tokens) => { for (const [k, v] of Object.entries(tokens)) el.style.setProperty(k, v); };
  const palette = '<span class="palette">' + [1, 2, 3, 4, 5].map((i) => '<i style="background:var(--w-p' + i + ')"></i>').join('') + '</span>';
  const spur = '<span class="spur"><i></i></span>';
  const pfeil = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';

  function welt(s) {
    const tokens = stile[s.id].tokens;
    const li = document.createElement('li');
    li.className = 'welt';
    li.dataset.id = s.id;
    li.dataset.familie = s.familie || '';
    li.innerHTML = `<div class="weltrahmen"><div class="buehne" inert>
        <div class="deko"><i></i><i></i><i></i><i></i></div>
        <div class="weltlinien"></div>
        <div class="weltkopf"><h2 class="welttitel"></h2></div>
        <div class="musterbogen">
          <div class="schriftmuster"><strong>Aa Bb 0123</strong><small></small></div>
          <div>${palette}</div>
          <div class="materialhalter"><div class="weltkarte">
            <strong>Materialprobe</strong><span class="probelinie" style="opacity:.6"></span><span class="probelinie kurz" style="opacity:.6"></span>
            <div class="bedienmuster"><label><input type="checkbox" checked><i></i></label><input type="range" min="0" max="100" value="60"></div>
          </div></div>
          <div class="knopfproben"><button class="weltknopf">Abspielen</button><button class="zweitknopf">Pause</button></div>
          <div>${spur}</div>
        </div>
        <div class="boden"></div>
        <img class="figur" alt="" loading="lazy" decoding="async">
        <div class="schild"><div class="ueber"><span class="farbe"></span><span class="ueber-text"></span></div><h3></h3><p></p></div>
      </div></div>
      <a class="oeffnen" href="?bereich=tokenwear&amp;skin=${encodeURIComponent(s.id)}"><span class="sr"></span></a>
      <span class="hinweis" aria-hidden="true">In ${esc(appName())} öffnen${pfeil}</span>`;
    const buehne = li.querySelector('.buehne');
    anhaengen(buehne, mischTokens(K, { skin: s.id }));
    buehne.dataset.oberflaecheQuelle = s.id;
    const deko = li.querySelector('.deko');
    deko.dataset.stil = s.id;
    setzeTokens(deko, tokens);
    li.querySelector('.welttitel').textContent = s.name;
    li.querySelector('.schriftmuster small').textContent = schriftName(tokens);
    li.querySelector('.figur').src = bild('figur', s.id);
    li.querySelector('.ueber-text').textContent = s.familie ? famName(s.familie) + ' · ' + s.jahr : 'Grundform';
    li.querySelector('.schild h3').textContent = s.name;
    li.querySelector('.schild p').textContent = s.kurz;
    li.querySelector('.oeffnen .sr').textContent = `${s.name} in ${appName()} öffnen`;
    li.querySelector('.oeffnen').addEventListener('click', (e) => { e.preventDefault(); ctx.bereich('tokenwear', { skin: s.id }); });
    return li;
  }

  const wand = $('#wand');
  const welten = D.skins.map(welt);
  wand.append(...welten);
  const stilZahl = D.skins.filter((s) => s.familie).length;
  $('#unter').textContent = `Stilwelten · ${stilZahl} Stile und der Rohling`;

  // Filter nach Familie
  const familien = $('#familien');
  const eintraege = [{ id: 'alle', name: 'Alle', zahl: D.skins.length }]
    .concat(D.familien.map((f) => ({ id: f.id, name: f.name, zahl: D.skins.filter((s) => s.familie === f.id).length })));
  for (const f of eintraege) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.familie = f.id;
    b.innerHTML = `${f.name}<span class="zahl">${f.zahl}</span>`;
    b.addEventListener('click', () => filtern(f.id, true));
    familien.append(b);
  }
  function filtern(id, merken) {
    for (const b of familien.children) {
      const an = b.dataset.familie === id;
      b.classList.toggle('an', an);
      b.setAttribute('aria-pressed', String(an));
    }
    for (const w of welten) w.hidden = id !== 'alle' && w.dataset.familie !== id;
    if (merken) {
      const u = new URL(location.href);
      if (id === 'alle') u.searchParams.delete('familie'); else u.searchParams.set('familie', id);
      history.replaceState(null, '', u);
    }
    skalieren();
  }

  // Jede Bühne auf die Spaltenbreite verkleinern
  function skalieren() {
    const r = wand.querySelector('.welt:not([hidden]) .weltrahmen');
    if (r) wand.style.setProperty('--s', (r.getBoundingClientRect().width / BREITE).toFixed(4));
  }
  new ResizeObserver(skalieren).observe(wand);

  // Blätter und Meldung (für die Einstellungen)
  function blattZeigen(html) { $('#blatt').innerHTML = html; $('#blatt').classList.add('an'); $('#schleier').classList.add('an'); const k = $('#blatt').querySelector('.haupt') || $('#blatt').querySelector('button'); if (k) k.focus(); }
  function blattZu() { $('#blatt').classList.remove('an'); $('#schleier').classList.remove('an'); }
  let meldTimer;
  function melden(text) { const m = $('#meldung'); m.textContent = text; m.classList.add('an'); clearTimeout(meldTimer); meldTimer = setTimeout(() => m.classList.remove('an'), 1800); }
  const offenEinstellungen = () => einstellungen({ zeigen: blattZeigen, zu: blattZu, melden, $ });
  $('#einst').addEventListener('click', offenEinstellungen);
  $('#schleier').addEventListener('click', blattZu);
  $('#tokenwear-oeffnen').addEventListener('click', (e) => { e.preventDefault(); ctx.bereich('tokenwear'); });
  document.addEventListener('keydown', (e) => {
    if (!h.isConnected) return;
    if ((e.metaKey || e.ctrlKey) && e.key === ',') { e.preventDefault(); offenEinstellungen(); return; }
    if (e.key === 'Escape' && $('#blatt').classList.contains('an')) blattZu();
  });

  const start = new URLSearchParams(location.search).get('familie');
  filtern(eintraege.some((f) => f.id === start) ? start : 'alle', false);

  return {
    h,
    aktiv(o) {
      ctx = o;
      devMarke(root);
      // gerenderte Bilder können neu sein: die Figuren aus dem Zustand nachziehen
      for (const li of welten) { const src = bild('figur', li.dataset.id), img = li.querySelector('.figur'); if (img.getAttribute('src') !== src) img.src = src; }
      requestAnimationFrame(skalieren);
    },
  };
}
