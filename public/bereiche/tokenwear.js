// Bereich „Tokenwear“: die Figur mit Skin, Accessoires (Ebenen), Garnituren, Vorschau und Bauplan. Läuft in einem eigenen Shadow DOM
// (public/tokenwear/kern.js), damit sich die Stylesheets der Hülle und des Bereichs nicht mischen (gleiche Klassen wie .kopf, .gross, .mitte).
// Garnituren, Favoriten und Renderliste kommen vom Server und bleiben gesichert (werkzeuge/tokenwear/), Rendern geht an
// den Render-Rechner aus den Einstellungen (ohne Rechner sagt die App das), der Fortschritt zeigt die gemessene Zeit statt erfundener Schritte,
// „Im Finder zeigen“ und „DESIGN.md exportieren“ gehen über den Server, dazu Einstellungen (Zahnrad, ⌘,) und die Marke „Dev“.
import { K, BASIS, api, post, laden, jetzt, appName, setzen, vorhanden, bild, wann, rahmen, AMPEL, devMarke, ZAHNRAD, einstellungen, esc } from '../tokenwear/kern.js';
import * as BP from '../tokenwear/bauplan.js';
import { familie, einpassen, live, beleben, GERAETE } from '../tokenwear/vorschau.js';
import * as DB from '../tokenwear/designblatt.js';

const DOK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.5h6.5L18 8v12.5H7z"/><path d="M13.5 3.5V8H18M10 12.5h5M10 16h5"/></svg>';
const CSS = ['muster.css', 'a.css', 'buehne.css', 'a-buehne.css', 'welten.css', 'app.css', 'vorschau.css', 'a-familie.css', 'designblatt.css'];
const PFEIL_ZURUECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const PAPIERKORB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';

const MARKUP = `
<div class="app" id="app">
  <header class="kopf">
    ${AMPEL}
    <a class="zu-welten" id="zu-welten" href="?bereich=welten" title="Alle Stilwelten">${PFEIL_ZURUECK}Stilwelten</a>
    <h1></h1><span class="dev-marke" hidden title="Diese Fassung läuft aus dem Arbeitsordner">Dev</span><span class="unter">Tokenwear-Figur · <span id="anzahl"></span></span>
    <div class="luecke"></div>
    <button class="knopf alle-k" id="alle-anzeigen" aria-keyshortcuts="Meta+K" title="Alle Skins und Accessoires, mit Suche"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/></svg>Alle anzeigen<kbd>⌘K</kbd></button>
    <div class="pc aus" id="pc" title="Render-Rechner"><i></i><span id="pc-text"></span></div>
    <button class="knopf einst" id="einst" aria-keyshortcuts="Meta+Comma" title="Einstellungen (⌘,)" aria-label="Einstellungen">${ZAHNRAD}</button>
    <button class="knopf haupt" id="sichern"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>Garnitur sichern</button>
  </header>

  <main class="mitte">
    <section class="panel" aria-label="Belegung und Auswahl">
      <div class="panel-innen uebersicht">
        <div class="abschnitt"><h2><button class="titel-link" id="alle-garnituren" title="Alle Garnituren">Garnituren<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></h2></div>
        <div class="garnituren" id="garnituren"></div>
        <div class="abschnitt"><h2>Belegung</h2><span class="zahl">Fach antippen zum Wechseln</span></div>
        <div class="belegung" id="belegung"></div>
        <div class="renderliste">
          <div class="abschnitt"><h2>Renderliste</h2><span class="zahl" id="render-zahl"></span></div>
          <div id="renderliste"></div>
        </div>
      </div>

      <div class="auswahl" id="auswahl">
        <div class="auswahl-kopf">
          <div class="kopf-garn"><button class="zurueck" id="zurueck"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>Belegung</button><div class="garn-seg" id="garn-seg" aria-label="Garnitur"></div></div>
          <nav class="reiter" id="reiter"></nav>
        </div>
        <div class="werkzeug">
          <label class="suchfeld"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input id="suche" placeholder="Suchen" autocomplete="off"></label>
          <button class="sortier" id="sortier">Sortiert nach <b id="sortier-text">Jahr</b></button>
        </div>
        <div class="filter" id="filter"></div>
        <div class="raster" id="raster" role="listbox" aria-label="Auswahl"></div>
      </div>
    </section>

    <section class="buehne" id="buehne" aria-label="Bühne">
      <div id="deko" class="deko" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="weltlinien" aria-hidden="true"></div>
      <div class="ansichtleiste">
        <div class="ansicht segment" role="group" aria-label="Ansicht der Bühne">
          <button id="figur-ansicht">Figur</button><button id="vorschau-ansicht" aria-keyshortcuts="V">Vorschau</button>
        </div>
        <button id="plan-ansicht" class="plan-knopf" aria-controls="bauplan">${DOK}Bauplan</button>
      </div>
      <div class="vorschau" hidden>
        <header class="vs-kopf"><span class="anprobe">Anprobe</span><h2 class="vs-titel"></h2><p></p></header>
        <span class="sr" id="vs-beschreibung"></span>
        <div class="vs-box" id="vs-alle">${familie()}</div>
        <div class="vs-fokus" hidden>
          <div class="vs-wahl"><div class="segment" role="group" aria-label="Gerät der Vorschau"><button data-geraet="">Alle drei</button>${Object.entries(GERAETE).map(([id, n]) => `<button data-geraet="${id}">${n}</button>`).join('')}</div><span class="vs-wahl-name"></span><button class="vs-zu" id="vs-zu" aria-label="Zurück zu allen drei" title="Zurück zu allen drei (esc)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg></button></div>
          <div class="vs-buehne-live"><div class="vs-box vs-live" data-mitte="1"></div></div>
        </div>
      </div>
      <div class="weltkopf">
        <h2 id="welttitel"></h2>
      </div>
      <div class="musterbogen">
        <div class="schriftmuster"><strong>Aa Bb 0123</strong><small id="schriftname"></small></div>
        <div id="weltpalette"></div>
        <div class="materialhalter"><div class="weltkarte" id="weltkarte">
          <strong>Materialprobe</strong><span class="probelinie"></span><span class="probelinie kurz"></span>
          <div class="bedienmuster"><label><input type="checkbox" checked aria-label="Materialprobe umschalten"><i></i></label><input type="range" min="0" max="100" value="60" aria-label="Stärke der Materialprobe"></div>
        </div>
        </div>
        <div class="knopfproben"><button class="weltknopf" id="probe-start">Abspielen</button><button class="zweitknopf" id="probe-stopp">Pause</button></div>
        <div id="weltspur"></div>
      </div>
      <div class="werkzeuge">
        <button id="rohling-zeigen" title="Gedrückt halten"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="6" r="3"/><path d="M8 21v-7l-2-4h12l-2 4v7"/></svg><span>Rohling zeigen</span></button>
        <button id="finder"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg><span>Im Finder zeigen</span></button>
      </div>
      <div class="ausrueste"><button class="knopf haupt" id="ausruesten">Ausrüsten</button><button class="knopf" id="verwerfen">Verwerfen</button></div>
      <div class="boden"></div>
      <img class="figur" id="figur" alt="">
<div class="mixhinweis" id="mixhinweis" hidden><span id="mixtext"></span><button id="mix-rendern">Rendern</button></div>
      <div class="schild">
        <div class="anprobe">Anprobe</div>
        <div class="ueber"><span class="farbe"></span><span id="ueber"></span></div>
        <h3 id="name"></h3>
        <p id="kurz"></p>
      </div>
      <div class="stile">
        <small>Pose</small>
        <div class="segment" id="pose-seg"><button data-pose="gerade">Gerade</button><button data-pose="apose">A-Pose</button><button data-pose="zeigen">Zeigt</button><button data-pose="sitzen">Sitzt</button></div>
      </div>
      <div class="fehlkarte" id="fehlkarte" role="dialog" aria-label="Fehlende Kombination">
        <h4>Diese Kombination fehlt noch</h4>
        <p id="fehl-was"></p>
        <dl>
          <dt>Render-Rechner</dt><dd id="fehl-rechner"></dd>
          <dt>Dauer je Bild</dt><dd id="fehl-dauer"></dd>
          <dt>Gemessen an</dt><dd id="fehl-zahl"></dd>
        </dl>
        <div class="fortschritt"><div class="balken unbestimmt"><i id="balken"></i></div><div class="schritte"><span id="schritt-text">In der Warteschlange</span><span id="schritt-zahl"></span></div></div>
        <div class="reihe"><button class="knopf" id="fehl-zurueck">Abbrechen</button><button class="knopf haupt" id="rendern">Rendern</button></div>
        <div class="hinweis-entwurf" id="fertig-text"></div>
      </div>
    </section>
    <aside id="bauplan" aria-label="Bauplan" hidden>
      <header class="plankopf"><h2>Bauplan</h2><button class="knopf" id="plan-zu">Schließen</button></header>
      <nav class="planreiter" aria-label="Inhalt des Bauplans"><button data-seite="md">DESIGN.md</button><button data-seite="blatt">Designblatt</button><button data-seite="quellen">Quellen</button><button data-seite="code">Code</button></nav>
      <article id="planinhalt"></article>
      <div class="planaktionen"><button class="knopf" id="md-export">DESIGN.md exportieren</button><button class="knopf" id="css-kopieren">tokens.css kopieren</button></div>
    </aside>
  </main>

  <footer class="tasten" aria-label="Tasten">
    <span><kbd>1</kbd>–<kbd>9</kbd> Fach</span>
    <span><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> wählen</span>
    <span><kbd>Leertaste</kbd> anprobieren</span>
    <span><kbd>↩</kbd> ausrüsten</span>
    <span><kbd>F</kbd> Favorit</span>
    <span><kbd>V</kbd> Vorschau</span>
    <span><kbd>⌘</kbd><kbd>S</kbd> Garnitur sichern</span>
    <span><kbd>esc</kbd> zurück</span>
  </footer>
</div>
<div class="db-gross" id="db-gross" role="dialog" aria-modal="true" aria-label="Designblatt" hidden></div>
<div class="meldung" id="meldung" role="status"></div>
<div class="schleier" id="schleier"></div>
<div class="blatt" id="blatt" role="dialog" aria-modal="true"></div>`;

let S = null;

export default {
  layout: { links: false, rechts: false },
  async aktivieren(ctx) {
    // Ohne lesbare Daten steht der Grund im Fenster, statt dass die Seite abbricht
    if (!jetzt()) { try { await laden(); } catch (e) { ctx.mitte.innerHTML = `<div class="fehlerbox"><b>${esc(appName())} kann die Daten nicht lesen</b>${esc(e.message)}</div>`; return; } }
    if (!S) S = await bauen(ctx);
    ctx.mitte.append(S.h);
    S.aktiv(ctx);
  },
  sicht() { return S ? S.sicht() : appName(); },
};

// POST mit Antwort samt Fehlercode (post() aus gemeinsam.js gibt bei Fehlern nur den Text weiter)
async function senden(pfad, o = {}) {
  const r = await fetch(pfad, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, d };
}

async function bauen(ctx0) {
  let ctx = ctx0;
  const { h, root } = await rahmen(CSS, MARKUP);
  const D = K.TOKENWEAR;
  const $ = (s) => root.querySelector(s);
  $('.kopf h1').textContent = appName();
  const $$ = (s) => root.querySelectorAll(s);
  const skin = (id) => D.skins.find((s) => s.id === id);
  const famName = (id) => (D.familien.find((f) => f.id === id) || {}).name;
  const poseName = (id) => (D.posen.find((p) => p.id === id) || {}).name ?? id;
  const app = $('#app');
  const touch = matchMedia('(hover: none)').matches;
  const { ebenen, stile } = K.STILE;
  const params = new URLSearchParams(location.search);
  // Posen und Rendern gibt es nur in der Dev-Fassung, sie sind Werkzeuge für Entwickler. In der Nutzer-App steht die Figur immer gerade.
  const dev = () => jetzt()?.version?.fassung === 'dev';
  const gerade = (b) => dev() ? b : { ...b, pose: 'gerade' };

  // Garnituren vom Server; „zuletzt“ (welche zuletzt offen war) merkt sich der Rechner, für die drei Garnituren oben
  const ZULETZT = 'tokenwear:zuletzt';
  const zuletzt = (() => { try { return JSON.parse(localStorage.getItem(ZULETZT) ?? '{}'); } catch { return {}; } })();
  const merke = (id) => { zuletzt[id] = Date.now(); try { localStorage.setItem(ZULETZT, JSON.stringify(zuletzt)); } catch { /* */ } };
  let garn = [];
  function garnAbgleichen() {
    garn = (jetzt().garnituren ?? []).map((g, i) => ({ ...g, belegung: gerade(BP.pruefen(K, g.belegung)), zeit: wann(g), reihe: i }));
  }
  garnAbgleichen();

  const kopie = BP.kopie;
  const quelle = BP.quelle;
  const start = garn.find((g) => g.id === jetzt().aktiv) ?? garn[0];
  const zustand = {
    belegung: start ? kopie(start.belegung) : BP.belegung(K, 'rohling'),
    garnitur: start?.id ?? null,
    fach: 'skin',
    probe: null,          // Anprobe: { fach, wert }
    filter: 'alle',
    sort: 'jahr',
    such: '',
    fav: new Set(jetzt().favoriten ?? []),
    fokus: 0,
  };
  const ebenenWert = (b, fach) => fach === 'skin' ? b.skin : b.ebenen[fach];
  function einsetzen(b, fach, wert) {
    if (fach === 'skin') b.skin = wert;
    else b.ebenen[fach] = wert;
  }
  function aktuell() {
    const b = kopie(zustand.belegung);
    if (zustand.probe) einsetzen(b, zustand.probe.fach, zustand.probe.wert);
    return b;
  }
  function optionen() {
    return [{ id: null, name: 'Vom Skin' }, ...D.skins.filter(s => s.id !== 'rohling')];
  }
  const mischEbenen = (b) => BP.mischEbenen(K, b);
  const bildFuer = (b) => BP.bildFuer(K, b, vorhanden());
  const setzeTokens = BP.anhaengen;
  const mischTokens = (b) => BP.mischTokens(K, b);
  const palette = '<span class="palette">' + [1,2,3,4,5].map(i => '<i style="background:var(--w-p' + i + ')"></i>').join('') + '</span>';
  const spur = '<span class="spur"><i></i></span>';
  function probeFeld(fach, id) {
    const el = document.createElement('span');
    el.className = 'ebenenprobe probe-' + fach;
    el.setAttribute('aria-hidden', 'true');
    setzeTokens(el, stile[id].tokens);
    const proben = {
      farbe: palette, schrift: '<b>Aa</b>', form: '<i></i>', oberflaeche: '<i class="materialstueck"></i>',
      tiefe: '<i></i>', komponente: '<span class="weltknopf">OK</span>',
      raster: '<span class="miniraster">' + '<i></i>'.repeat(Number(stile[id].tokens['--w-spalten']) * 2) + '</span>',
      bewegung: spur,
    };
    el.innerHTML = proben[fach];
    return el;
  }

  const aktiveGarnitur = () => garn.find((g) => g.id === zustand.garnitur);
  const geaendert = () => { const g = aktiveGarnitur(); return !g || JSON.stringify(g.belegung) !== JSON.stringify(BP.pruefen(K, zustand.belegung)); };
  const kurzName = (g) => g.name.split(' · ')[0];
  function sichtbareGarnituren() {
    const l = [...garn].sort((a, b) => (zuletzt[b.id] ?? 0) - (zuletzt[a.id] ?? 0) || String(b.geaendert ?? '').localeCompare(String(a.geaendert ?? '')) || a.reihe - b.reihe).slice(0, 3);
    const an = aktiveGarnitur();
    if (an && !l.includes(an)) l[l.length - 1] = an;
    return l;
  }
  function blattZeigen(html) { $('#blatt').innerHTML = html; $('#blatt').classList.add('an'); $('#schleier').classList.add('an'); const k = $('#blatt').querySelector('.haupt') || $('#blatt').querySelector('button'); if (k) k.focus(); }
  function blattZu() { $('#blatt').classList.remove('an'); $('#schleier').classList.remove('an'); }
  async function neuLaden() { await laden(); garnAbgleichen(); zustand.fav = new Set(jetzt().favoriten ?? []); alles(); }

  async function sichern() {
    const g = aktiveGarnitur();
    if (!g) return garniturNeu();
    try {
      await post(`${BASIS}/garnitur`, { id: g.id, name: g.name, belegung: BP.pruefen(K, zustand.belegung) });
      merke(g.id); await neuLaden(); melden(`Garnitur „${kurzName(g)}“ gesichert`);
      return true;
    } catch (e) { melden(e.message); return false; }
  }
  function garniturLaden(id) {
    const weiter = () => {
      const g = garn.find((x) => x.id === id);
      if (!g) { blattZu(); return; }
      merke(id); zustand.garnitur = id; zustand.belegung = kopie(g.belegung); zustand.probe = null;
      post(`${BASIS}/aktiv`, { id }).catch((e) => melden(e.message));
      blattZu(); alles(); melden(`Garnitur „${kurzName(g)}“ geladen`);
    };
    if (id === zustand.garnitur) { blattZu(); return; }
    if (!geaendert()) { weiter(); return; }
    const g = aktiveGarnitur();
    const frage = g ? `Änderungen an „${esc(kurzName(g))}“ sichern?` : 'Ungesicherte Änderungen sichern?';
    blattZeigen(`<h4>${frage}</h4><p>Die Belegung wurde geändert und ist noch nicht gesichert.</p><div class="reihe"><button class="knopf" id="b-verwerfen">Verwerfen</button><button class="knopf" id="b-abbrechen">Abbrechen</button><button class="knopf haupt" id="b-sichern">Sichern</button></div>`);
    $('#b-verwerfen').onclick = weiter;
    $('#b-abbrechen').onclick = blattZu;
    $('#b-sichern').onclick = async () => { if (await sichern()) weiter(); };
  }
  async function garniturNeu() {
    const s = skin(zustand.belegung.skin);
    let n = garn.length + 1;
    while (garn.some((g) => kurzName(g) === `Garnitur ${n}`)) n += 1;
    try {
      const r = await post(`${BASIS}/garnitur`, { name: `Garnitur ${n} · ${s.name}`, belegung: BP.pruefen(K, zustand.belegung) });
      const g = r.garnitur; merke(g.id); zustand.garnitur = g.id; zustand.probe = null;
      await post(`${BASIS}/aktiv`, { id: g.id }).catch(() => {});
      await neuLaden(); melden(`Neue Garnitur „${kurzName(g)}“ angelegt`);
      return true;
    } catch (e) { melden(e.message); return false; }
  }
  function alleGarnituren() {
    blattZeigen(`<h4>Alle Garnituren</h4><p>${garn.length} gesichert. Antippen lädt die Garnitur.</p><div class="liste" id="b-liste"></div><div class="reihe"><button class="knopf" id="b-zu">Schließen</button></div>`);
    for (const g of [...garn].sort((a, b) => (zuletzt[b.id] ?? 0) - (zuletzt[a.id] ?? 0) || a.reihe - b.reihe)) {
      const s = skin(g.belegung.skin), zeile = document.createElement('div'), el = document.createElement('button');
      zeile.className = 'g-zeile';
      el.className = 'garnitur' + (g.id === zustand.garnitur ? ' an' : '');
      el.innerHTML = `<span class="mini muster m-${s.id}"><img src="${bild('figur', s.id)}" alt=""></span><span class="txt"><b>${esc(g.name)}</b><span>${esc(s.name)}${g.zeit ? ' · ' + esc(g.zeit) : ''}</span></span>`;
      el.onclick = () => garniturLaden(g.id);
      zeile.append(el);
      if (garn.length > 1) {
        const weg = document.createElement('button');
        weg.className = 'g-weg'; weg.title = 'In den Papierkorb'; weg.setAttribute('aria-label', `„${g.name}“ in den Papierkorb`); weg.innerHTML = PAPIERKORB;
        weg.onclick = () => loeschenFragen(g);
        zeile.append(weg);
      }
      $('#b-liste').appendChild(zeile);
    }
    $('#b-zu').onclick = blattZu;
  }
  function loeschenFragen(g) {
    blattZeigen(`<h4>„${esc(kurzName(g))}“ in den Papierkorb?</h4><p>Die Garnitur verschwindet aus der Auswahl. Im Papierkorb der Daten bleibt sie erhalten und lässt sich zurückholen.</p><div class="reihe"><button class="knopf" id="b-nein">Abbrechen</button><button class="knopf gefahr" id="b-weg">In den Papierkorb</button></div>`);
    $('#b-nein').onclick = alleGarnituren;
    $('#b-weg').onclick = async () => {
      try {
        await post(`${BASIS}/garnitur/${encodeURIComponent(g.id)}/loeschen`, {});
        if (g.id === zustand.garnitur) {
          const rest = garn.filter((x) => x.id !== g.id).sort((a, b) => (zuletzt[b.id] ?? 0) - (zuletzt[a.id] ?? 0) || a.reihe - b.reihe)[0];
          if (rest) { zustand.garnitur = rest.id; zustand.belegung = kopie(rest.belegung); zustand.probe = null; await post(`${BASIS}/aktiv`, { id: rest.id }).catch(() => {}); }
        }
        await neuLaden(); alleGarnituren(); melden(`„${kurzName(g)}“ liegt im Papierkorb`);
      } catch (e) { melden(e.message); }
    };
  }

  function belegungZeichnen() {
    const b = zustand.belegung;
    const wrap = $('#belegung');
    wrap.replaceChildren();
    for (const f of D.faecher) {
      const gross = f.id === 'skin';
      const id = gross ? b.skin : b.ebenen[f.id] || b.skin;
      const von = !gross && b.ebenen[f.id] && b.ebenen[f.id] !== b.skin ? b.ebenen[f.id] : null;
      const el = document.createElement('button');
      el.className = 'fach ' + (gross ? 'gross' : 'klein');
      el.dataset.fach = f.id;
      el.title = gross ? 'Skin wechseln' : ebenen.find(e => e.id === f.id).name + ' wechseln';
      const fl = document.createElement('span');
      fl.className = 'flaeche';
      if (gross) {
        fl.classList.add('muster', 'm-' + id);
        fl.innerHTML = '<img alt="" src="' + bild('figur', id) + '">';
      } else fl.append(probeFeld(f.id, id));
      fl.insertAdjacentHTML('beforeend', '<kbd>' + f.taste + '</kbd>');
      if (von && von !== b.skin) fl.insertAdjacentHTML('beforeend', '<span class="mixmarke">Mix</span>');
      el.append(fl);
      el.insertAdjacentHTML('beforeend', gross
        ? '<span class="bez"><small>Skin</small><b>' + skin(id).name + '</b></span>'
        : '<span class="bez"><b>' + f.name + '</b><small>' + (von ? 'aus ' + skin(id).name.replace('morphism', '­morphism') : 'vom Skin') + '</small></span>');
      el.onclick = () => auswahlOeffnen(f.id);
      wrap.append(el);
    }
  }

  function garniturenZeichnen() {
    const wrap = $('#garnituren'); wrap.innerHTML = '';
    for (const g of sichtbareGarnituren()) {
      const an = g.id === zustand.garnitur, offen = an && geaendert();
      const s = skin((an ? zustand.belegung : g.belegung).skin);
      const el = document.createElement('button');
      el.className = 'garnitur' + (an ? ' an' : '');
      el.innerHTML = `<span class="mini muster m-${s.id}"><img src="${bild('figur', s.id)}" alt=""></span><span class="txt"><b>${esc(kurzName(g))}</b><span>${esc(s.name)}</span><span>${offen ? '<span class="offen">nicht gesichert</span>' : esc(g.zeit)}</span></span>`;
      el.addEventListener('click', () => garniturLaden(g.id));
      wrap.appendChild(el);
    }
    const neu = document.createElement('button');
    neu.className = 'garnitur neu-g'; neu.setAttribute('aria-label', 'Neue Garnitur'); neu.title = 'Neue Garnitur aus der Belegung';
    neu.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
    neu.addEventListener('click', garniturNeu);
    wrap.appendChild(neu);
    const offen = geaendert();
    $('#sichern').disabled = !offen;
    $('#sichern').lastChild.textContent = offen ? 'Garnitur sichern' : 'Gesichert';
    const seg = $('#garn-seg'); seg.innerHTML = '';
    for (const g of sichtbareGarnituren()) {
      const b = document.createElement('button'); b.textContent = kurzName(g); b.className = g.id === zustand.garnitur ? 'an' : '';
      b.addEventListener('click', () => garniturLaden(g.id)); seg.appendChild(b);
    }
  }

  // ── Renderliste und Render-Rechner: echte Aufträge vom Server, Zeiten gemessen ──
  const laufend = () => (jetzt().renders ?? []).filter((r) => r.zustand === 'wartet' || r.zustand === 'laeuft');
  const auftragFuer = (id) => laufend().find((r) => r.bild === id);
  const sekunden = (r) => r.zustand === 'laeuft' && r.beginn ? Math.max(0, Math.round((Date.now() - Date.parse(r.beginn)) / 1000)) : null;
  const uhrzeit = (iso) => iso ? new Date(iso).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' }) : '';
  const HAKEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>';
  const UHR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>';
  const KREUZ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg>';
  function mixKurz(b) { const m = mischEbenen(b); return m.length ? ' · ' + m.map((e) => e.teil + ' aus ' + skin(quelle(b, e)).name).join(', ') : ''; }
  function renderlisteZeichnen() {
    const b = zustand.belegung, { fehlt, genau } = bildFuer(b);
    const auftraege = [...(jetzt().renders ?? [])].sort((x, y) => String(y.erstellt ?? '').localeCompare(String(x.erstellt ?? '')));
    const zeilen = [];
    if (fehlt && !auftragFuer(genau)) zeilen.push({ fehlt: true, b });
    for (const r of auftraege.slice(0, 5)) zeilen.push({ r, b: r.belegung });
    const wrap = $('#renderliste'); wrap.innerHTML = '';
    if (!zeilen.length) wrap.innerHTML = '<div class="leer">Noch nichts gerendert. Fehlt eine Kombination, steht sie hier.</div>';
    for (const z of zeilen) {
      const s = skin(z.b.skin), el = document.createElement('div');
      el.className = 'zeile';
      const vorschau = z.r?.zustand === 'fertig' && vorhanden().has(z.r.bild) ? bild('figur', z.r.bild) : bild('figur', s.id);
      let rechts;
      if (z.fehlt) rechts = '<button class="knopf">Rendern</button>';
      else {
        const r = z.r, ersatz = r.renderer === 'ersatz' ? ' · Ersatz' : '';
        rechts = r.zustand === 'fertig' ? `<span class="status">${HAKEN}fertig ${uhrzeit(r.ende)}${r.sekunden != null ? ' · ' + Math.round(r.sekunden) + ' s' : ''}${ersatz}</span>`
          : r.zustand === 'laeuft' ? `<span class="status laeuft">${UHR}läuft · ${sekunden(r) ?? 0} s</span>`
          : r.zustand === 'wartet' ? `<span class="status warte">${UHR}wartet</span>`
          : r.zustand === 'fehler' ? `<span class="status fehler" title="${esc(r.fehler ?? '')}">${KREUZ}Fehler</span>`
          : `<span class="status abgebrochen">${KREUZ}abgebrochen</span>`;
      }
      el.innerHTML = `<span class="mini2 muster m-${s.id}"><img src="${vorschau}" alt=""></span><span class="was"><b>${esc(s.name)}</b> <span>· ${esc(poseName(z.b.pose))}${esc(mixKurz(z.b))}</span></span>` + rechts;
      const k = el.querySelector('.knopf');
      if (k) k.addEventListener('click', () => { buehneWaehlen('figur'); renderOffen = true; renderSchluessel = JSON.stringify(aktuell()); buehneZeichnen(); $('#rendern').focus(); });
      wrap.appendChild(el);
    }
    const n = laufend().length, f = zeilen.filter((z) => z.fehlt).length;
    $('#render-zahl').textContent = n ? `${n} läuft` : f ? f + ' fehlt' : auftraege.length ? 'alles da' : '';
  }
  function pcZeichnen() {
    const r = jetzt().renderer ?? {}, n = laufend().length;
    $('#pc').classList.toggle('aus', !r.art);
    $('#pc').classList.toggle('arbeitet', n > 0);
    $('#pc-text').textContent = n ? `${r.name || 'Render-Rechner'} rendert · ${n} ${n === 1 ? 'Bild' : 'Bilder'}` : r.art ? (r.text || r.name || 'Render-Rechner bereit') : 'Rendern aus';
    $('#pc').title = r.text || 'Render-Rechner';
  }
  // Dauer je Bild: gemessen an den fertigen Aufträgen dieses Rechners
  function dauerText() {
    const r = jetzt().renderer ?? {};
    const kennung = r.art === 'ersatz' ? 'ersatz' : r.name;
    const fertig = (jetzt().renders ?? []).filter((x) => x.zustand === 'fertig' && x.sekunden != null && (!r.art || x.renderer === kennung));
    if (!fertig.length) return ['noch nicht gemessen', '–'];
    const s = fertig.map((x) => x.sekunden), lo = Math.round(Math.min(...s)), hi = Math.round(Math.max(...s));
    return [lo === hi ? `gemessen ${lo} s` : `gemessen ${lo} bis ${hi} s`, `${fertig.length} ${fertig.length === 1 ? 'Bild' : 'Bildern'}`];
  }

  let renderOffen = false;
  let renderSchluessel = '';
  let fehlerText = '';
  function buehneZeichnen() {
    const b = aktuell(), s = skin(b.skin);
    const welt = $('#buehne');
    setzeTokens(welt, mischTokens(b));
    welt.dataset.oberflaecheQuelle = quelle(b, ebenen.find(e => e.id === 'oberflaeche'));
    const deko = $('#deko');
    if (deko.dataset.stil !== s.id) {
      deko.dataset.stil = s.id;
      setzeTokens(deko, stile[s.id].tokens);
    }
    $('#welttitel').textContent = s.name;
    $('#schriftname').textContent = stile[quelle(b, ebenen[1])].tokens['--w-font'].split(',').map(n => n.trim().replaceAll('"','')).find(n => !n.startsWith('-')) || 'Systemschrift';
    $('#figur').alt = 'Tokenwear-Figur · ' + s.name;
    const { datei, fehlt: bildFehlt, genau } = bildFuer(b);
    const src = bild('figur', datei);
    if ($('#figur').getAttribute('src') !== src) $('#figur').src = src;
    // Ohne Rendern (Nutzer-App) zeigt die Bühne still den Skin, wenn eine Mischung kein eigenes Bild hat
    const fehlt = bildFehlt && dev();
    const gemischt = mischEbenen(b).length > 0;
    const key = JSON.stringify(b);
    if (key !== renderSchluessel) {
      renderSchluessel = key;
      renderOffen = fehlt && !gemischt;
      fehlerText = '';
    }
    const auftrag = fehlt ? auftragFuer(genau) : null;
    if (auftrag) renderOffen = true;
    $('#mixhinweis').hidden = !fehlt || renderOffen;
    $('#mixtext').textContent = gemischt ? 'Mix noch nicht gerendert' : 'Pose noch nicht gerendert';
    app.classList.toggle('fehlt', fehlt && renderOffen);
    fehlkarteZeichnen(b, auftrag);
    $('#name').textContent = s.name;
    $('#ueber').textContent = s.familie ? famName(s.familie) + ' · ' + s.jahr : 'Grundform';
    $('#kurz').textContent = mischEbenen(b).map(e => e.teil + ' aus ' + skin(quelle(b,e)).name).join(' · ') || s.kurz;
    $('.vs-kopf h2').textContent = s.name;
    $('.vs-wahl-name').textContent = s.name;
    $('.vs-kopf p').textContent = [$('#ueber').textContent, $('#kurz').textContent].filter(Boolean).join(' · ');
    $('#vs-beschreibung').textContent = `Vorschau im Stil ${s.name}: Website, Programm und Handy-App.`;
    for (const btn of $$('#pose-seg button')) btn.classList.toggle('an', btn.dataset.pose === b.pose);
    app.classList.toggle('probiert', !!zustand.probe);
    app.classList.toggle('maus-probe', !!zustand.probe?.maus);
    if (planSichtbar()) planZeichnen(b);
  }
  function fehlkarteZeichnen(b, auftrag) {
    const r = jetzt().renderer ?? {}, k = $('#fehlkarte'), [dauer, zahl] = dauerText();
    $('#fehl-was').textContent = skin(b.skin).name + ' · ' + poseName(b.pose) + mixKurz(b);
    $('#fehl-rechner').textContent = r.art ? (r.name || r.text || 'eingestellt') : 'keiner eingestellt';
    $('#fehl-dauer').textContent = dauer;
    $('#fehl-zahl').textContent = zahl;
    const hinweis = fehlerText || (!r.art && !auftrag ? 'Fehlende Bilder rendert ein Render-Rechner aus den Einstellungen. Hier ist keiner eingestellt.' : '');
    k.classList.toggle('laeuft', !!auftrag);
    k.classList.toggle('fertig', !!hinweis);
    $('#fertig-text').textContent = hinweis;
    if (auftrag) {
      $('#schritt-text').textContent = auftrag.zustand === 'wartet' ? 'In der Warteschlange' : 'Rendert';
      const s = sekunden(auftrag);
      $('#schritt-zahl').textContent = s == null ? '' : `seit ${s} s`;
      $('#rendern').disabled = true; $('#rendern').textContent = 'Läuft …'; $('#fehl-zurueck').textContent = 'Abbrechen';
    } else if (!r.art) {
      $('#rendern').disabled = false; $('#rendern').textContent = 'Einstellungen'; $('#fehl-zurueck').textContent = 'Schließen';
    } else {
      $('#rendern').disabled = false; $('#rendern').textContent = 'Rendern'; $('#fehl-zurueck').textContent = fehlerText ? 'Schließen' : 'Abbrechen';
    }
  }
  function beschreibung(fach, wert) { return wert ? skin(wert).name : 'Vom Skin'; }

  // Fertige oder laufende Aufträge verfolgen: jede Sekunde, solange etwas wartet oder läuft (GET /api/app/tokenwear/renders)
  let beobachter = null;
  function beobachten() {
    if (beobachter) return;
    const vorher = new Map(laufend().map((r) => [r.id, r.zustand]));
    beobachter = setInterval(async () => {
      let d;
      try { d = await api(`${BASIS}/renders`); } catch { return; }
      const neu = d.renders ?? [];
      const fertig = neu.filter((r) => vorher.has(r.id) && r.zustand === 'fertig');
      const kaputt = neu.filter((r) => vorher.has(r.id) && r.zustand === 'fehler');
      for (const r of neu) if (r.zustand === 'wartet' || r.zustand === 'laeuft') vorher.set(r.id, r.zustand); else vorher.delete(r.id);
      setzen({ renders: neu, renderer: d.renderer ?? jetzt().renderer });
      if (fertig.length) { await laden(); for (const r of fertig) melden(`${skin(r.belegung.skin).name} · ${poseName(r.belegung.pose)} ist fertig`); }
      for (const r of kaputt) { fehlerText = r.fehler ? `Rendern ging nicht: ${r.fehler}` : 'Rendern ging nicht.'; melden('Rendern ging nicht'); }
      if (h.isConnected) alles();
      if (!neu.some((r) => r.zustand === 'wartet' || r.zustand === 'laeuft')) { clearInterval(beobachter); beobachter = null; }
    }, 1000);
  }
  async function rendernStarten() {
    const r = jetzt().renderer ?? {};
    if (!r.art) { offenEinstellungen(); return; }
    const b = BP.pruefen(K, aktuell());
    fehlerText = '';
    const a = await senden(`${BASIS}/rendern`, { belegung: b });
    if (!a.ok) {
      if (a.d.code === 'kein-renderer') { await neuLaden(); offenEinstellungen(); return; }
      fehlerText = a.d.fehler || `Rendern ging nicht (Antwort ${a.status})`; buehneZeichnen(); return;
    }
    if (a.d.schonDa) { await neuLaden(); melden('Das Bild gibt es schon'); return; }
    await neuLaden(); beobachten();
  }
  async function rendernAbbrechen(auftrag) {
    try { await post(`${BASIS}/render/${encodeURIComponent(auftrag.id)}/abbrechen`, {}); } catch (e) { melden(e.message); return; }
    await neuLaden(); melden('Rendern abgebrochen');
  }
  const offenEinstellungen = () => einstellungen({ zeigen: blattZeigen, zu: blattZu, melden, $ });

  function auswahlOeffnen(fach, mitSuche) {
    zustand.fach = fach; zustand.probe = null; zustand.fokus = 0;
    app.classList.add('waehlt');
    auswahlZeichnen(); buehneZeichnen();
    if (mitSuche) { $('#suche').focus(); return; }
    if (touch) return;
    const g = root.querySelector('.kachel.gewaehlt') || root.querySelector('.kachel');
    g?.focus({ preventScroll:true });
  }
  function auswahlSchliessen() { app.classList.remove('waehlt'); zustand.probe = null; alles(); }

  function liste() {
    if (zustand.fach !== 'skin') return optionen(zustand.fach).map((o) => ({ ...o, art: 'option' }));
    let l = D.skins.filter((s) => s.id !== 'rohling');
    if (zustand.filter === 'fav') l = l.filter((s) => zustand.fav.has(s.id));
    else if (zustand.filter === 'neu') l = l.filter((s) => s.neu);
    else if (zustand.filter !== 'alle') l = l.filter((s) => s.familie === zustand.filter);
    if (zustand.such) l = l.filter((s) => s.name.toLowerCase().includes(zustand.such.toLowerCase()));
    l.sort(zustand.sort === 'jahr' ? (a, b) => b.jahr - a.jahr : (a, b) => a.name.localeCompare(b.name, 'de'));
    return [{ id: 'zufall', art: 'zufall', name: 'Zufall' }, { ...skin('rohling'), art: 'skin' }, ...l.map((s) => ({ ...s, art: 'skin' }))];
  }

  function auswahlZeichnen() {
    const nav = $('#reiter'); nav.innerHTML = '';
    for (const f of D.faecher) {
      const b = document.createElement('button');
      const n = f.id === 'skin' ? D.skins.length : optionen(f.id).length;
      b.innerHTML = `${f.name}<small>${n}</small>`;
      b.className = f.id === zustand.fach ? 'an' : '';
      b.addEventListener('click', () => auswahlOeffnen(f.id));
      b.dataset.fach = f.id;
      nav.appendChild(b);
    }
    const reiterAn = nav.querySelector('.an');
    nav.scrollLeft = Math.max(0, reiterAn.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + reiterAn.offsetWidth / 2);
    const filter = $('#filter'); filter.innerHTML = '';
    const fz = zustand.fach === 'skin';
    $('.werkzeug').style.display = fz ? '' : 'none';
    filter.style.display = fz ? '' : 'none';
    if (fz) {
      const fs = [['alle', 'Alle', D.skins.length - 1], ['fav', 'Favoriten', zustand.fav.size], ['neu', 'Neu', D.skins.filter((s) => s.neu).length], ...D.familien.map((f) => [f.id, f.name, D.skins.filter((s) => s.familie === f.id).length])];
      for (const [id, name, n] of fs) {
        const b = document.createElement('button');
        b.className = zustand.filter === id ? 'an' : '';
        b.innerHTML = `${name}<small>${n}</small>`;
        b.addEventListener('click', () => { zustand.filter = id; auswahlZeichnen(); });
        filter.appendChild(b);
      }
    }
    const r = $('#raster'); r.innerHTML = '';
    r.classList.toggle('accessoires', !fz);
    const l = liste();
    l.forEach((e, i) => {
      const el = document.createElement('button');
      el.className = 'kachel ' + e.art;
      el.setAttribute('role', 'option');
      el.dataset.i = i; el.dataset.wert = e.id ?? 'basis';
      const gew = ebenenWert(zustand.belegung,zustand.fach) === e.id;
      el.setAttribute('aria-selected', gew);
      if (gew) el.classList.add('gewaehlt');
      if (e.art === 'zufall') {
        el.innerHTML = `<span class="flaeche"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg></span><span class="kname">Zufall</span><span class="kmeta">jedes Mal neu</span>`;
      } else if (e.art === 'skin') {
        el.innerHTML = `<span class="flaeche muster m-${e.id}"><img src="${bild('bueste', e.id)}" alt="" loading="lazy" style="bottom:auto;top:6px;height:116%"></span><span class="kname">${e.name}</span><span class="kmeta">${e.jahr ? e.jahr + ' · ' + famName(e.familie) : 'Grundform'}</span>` +
          (gew ? '<span class="an-marke"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5L20 7"/></svg>an</span>' : (e.neu ? '<span class="neu">Neu</span>' : '')) +
          (e.id !== 'rohling' ? `<span class="stern${zustand.fav.has(e.id) ? ' an' : ''}" role="button" aria-label="Favorit"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg></span>` : '');
      } else {
        const id = e.id || zustand.belegung.skin;
        el.innerHTML = '<span class="flaeche"></span><span class="kname">' + e.name + '</span>' +
          (gew ? '<span class="an-marke">✓ an</span>' : '');
        el.querySelector('.flaeche').append(probeFeld(zustand.fach, id));
      }
      if (zustand.probe && zustand.probe.fach === zustand.fach && zustand.probe.wert === e.id) el.classList.add('probe-an');
      if (!touch) {
        // Echte Maus (isTrusted) probiert nur an, solange sie darüber ist; die Leertaste schickt ein eigenes mouseenter und bleibt stehen
        el.addEventListener('mouseenter', (ev) => { clearTimeout(hoverTimer); anprobieren(e, ev.isTrusted); });
        el.addEventListener('mouseleave', hoverEnde);
      }
      // Nur Fokus über die Tastatur probiert an; ein Mausklick (auch auf den Stern) lässt keine Anprobe stehen
      el.addEventListener('focus', () => { zustand.fokus = i; if (!touch && el.matches(':focus-visible')) anprobieren(e); });
      el.addEventListener('click', (ev) => {
        if (ev.target.closest('.stern')) { favorit(e.id); return; }
        // Am Handy: erster Tipp probiert an, zweiter Tipp (oder „Ausrüsten“) übernimmt
        if (touch && e.art !== 'zufall' && !(zustand.probe && zustand.probe.wert === e.id) && ebenenWert(zustand.belegung,zustand.fach) !== e.id) { anprobieren(e); auswahlZeichnen(); return; }
        ausruesten(e);
      });
      r.appendChild(el);
    });
  }

  // Verlässt die Maus die Kacheln, zeigt die Bühne wieder, was gewählt ist. Kurz warten, damit der Weg über die Lücke zur nächsten Kachel nicht flackert;
  // eine mit der Tastatur angesteuerte Kachel bleibt angeprobt.
  let hoverTimer = 0;
  function hoverEnde() {
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => {
      if (!zustand.probe?.maus) return;   // Anproben über Tastatur oder Handy bleiben, bis man ausrüstet oder verwirft
      const k = root.activeElement?.closest?.('#raster .kachel');
      const e = k?.matches(':focus-visible') ? liste()[Number(k.dataset.i)] : null;
      if (e && e.art !== 'zufall') { anprobieren(e); return; }
      if (!zustand.probe) return;
      zustand.probe = null;
      $$('#raster .kachel').forEach((x) => x.classList.remove('probe-an'));
      buehneZeichnen();
    }, 120);
  }
  function anprobieren(e, maus = false) {
    if (e.art === 'zufall') return;
    if (ebenenWert(zustand.belegung,zustand.fach) === e.id) { zustand.probe = null; } else { zustand.probe = { fach: zustand.fach, wert: e.id, maus }; }
    $$('#raster .kachel').forEach(k => k.classList.toggle('probe-an', !!zustand.probe && k.dataset.wert === (e.id ?? 'basis')));
    buehneZeichnen();
  }
  function ausruesten(e) {
    if (e.art === 'zufall') {
      const l = D.skins.filter((s) => s.id !== 'rohling' && s.id !== zustand.belegung.skin);
      e = { ...l[Math.floor(Math.random() * l.length)], art: 'skin' };
    }
    einsetzen(zustand.belegung, zustand.fach, e.id);
    // Wie im Entwurf: Gibt es den neuen Skin nicht in der gewählten Pose, steht er gerade
    if (zustand.fach === 'skin' && zustand.belegung.pose !== 'gerade' && !vorhanden().has(e.id + '_' + zustand.belegung.pose)) zustand.belegung.pose = 'gerade';
    zustand.probe = null;
    melden(`${beschreibung(zustand.fach, e.id)} ausgerüstet`);
    auswahlZeichnen(); buehneZeichnen(); garniturenZeichnen(); belegungZeichnen(); renderlisteZeichnen();
  }
  async function favorit(id) {
    const an = !zustand.fav.has(id);
    if (an) zustand.fav.add(id); else zustand.fav.delete(id);
    auswahlZeichnen();
    try { const r = await post(`${BASIS}/favorit`, { skin: id, an }); setzen({ favoriten: r.favoriten ?? [...zustand.fav] }); }
    catch (e) { if (an) zustand.fav.delete(id); else zustand.fav.add(id); auswahlZeichnen(); melden(e.message); }
  }

  let meldTimer;
  function melden(text) {
    const m = $('#meldung'); m.textContent = text; m.classList.add('an');
    clearTimeout(meldTimer); meldTimer = setTimeout(() => m.classList.remove('an'), 1800);
  }

  function alles() {
    devMarke(root); pcZeichnen();
    app.classList.toggle('fassung-dev', dev());
    $('#anzahl').textContent = `${D.skins.filter((s) => s.familie).length} Stile und Rohling`;
    garniturenZeichnen(); belegungZeichnen(); renderlisteZeichnen(); buehneZeichnen(); if (app.classList.contains('waehlt')) auswahlZeichnen();
  }

  // Die Bühnenwahl gilt unabhängig vom Bauplan und bleibt je Rechner gemerkt.
  const vorschau = $('.vorschau');
  const vsPassen = einpassen(vorschau);

  // ── Ein Gerät live: Ein Klick auf ein Gerät der Vorschau macht es groß und bedienbar; „Alle drei“, ✕ oder esc zeigen
  // wieder alle drei. Das Gerät trägt die Tokens der Bühne, eine Anprobe links wirkt also sofort auch im Live-Gerät.
  const liveBox = $('.vs-live');
  let geraet = null;
  function geraetZeigen(art) {
    geraet = GERAETE[art] ? art : null;
    app.classList.toggle('geraet-an', !!geraet);
    $('.vs-fokus').hidden = !geraet; $('#vs-alle').hidden = !!geraet; $('.vs-kopf').hidden = !!geraet;
    for (const b of $$('.vs-wahl [data-geraet]')) { const an = (b.dataset.geraet || null) === geraet; b.classList.toggle('an', an); b.setAttribute('aria-pressed', String(an)); }
    if (!geraet) { liveBox.textContent = ''; return; }
    if (liveBox.firstElementChild?.dataset.geraet !== geraet) { liveBox.innerHTML = live(geraet); beleben(liveBox.firstElementChild); }
    requestAnimationFrame(() => vsPassen.passen(liveBox));
  }
  $('#vs-alle').addEventListener('click', (e) => { const k = e.target.closest('.vs-oeffnen'); if (k) geraetZeigen(k.dataset.geraet); });
  $('.vs-wahl').addEventListener('click', (e) => { const b = e.target.closest('[data-geraet]'); if (b) geraetZeigen(b.dataset.geraet); });
  $('#vs-zu').addEventListener('click', () => geraetZeigen(null));

  function buehnenAnsicht(modus) {
    const an = modus === 'vorschau';
    vorschau.hidden = !an;
    app.classList.toggle('vorschau-an', an);
    if (!an) geraetZeigen(null);
    for (const btn of $$('.ansicht button')) {
      const aktiv = btn.id === modus + '-ansicht';
      btn.classList.toggle('an', aktiv);
      btn.setAttribute('aria-pressed', aktiv);
    }
  }
  function buehneWaehlen(modus) {
    buehnenAnsicht(modus);
    try { localStorage.setItem('tokenwear:buehne', modus); } catch { /* gilt für diese Sitzung */ }
  }
  let modus = 'figur';
  try { if (localStorage.getItem('tokenwear:buehne') === 'vorschau') modus = 'vorschau'; } catch { /* ohne Speicher */ }
  if (['figur', 'vorschau'].includes(params.get('buehne'))) modus = params.get('buehne');
  buehnenAnsicht(modus);
  $('#figur-ansicht').onclick = () => buehneWaehlen('figur');
  $('#vorschau-ansicht').onclick = () => buehneWaehlen('vorschau');

  // Bedienung
  $('#zu-welten').addEventListener('click', (e) => { e.preventDefault(); ctx.bereich('welten'); });
  $('#zurueck').addEventListener('click', auswahlSchliessen);
  $('#suche').addEventListener('input', (e) => { zustand.such = e.target.value; auswahlZeichnen(); });
  $('#alle-anzeigen').addEventListener('click', () => auswahlOeffnen('skin', true));
  $('#sortier').addEventListener('click', () => { zustand.sort = zustand.sort === 'jahr' ? 'name' : 'jahr'; $('#sortier-text').textContent = zustand.sort === 'jahr' ? 'Jahr' : 'Name'; auswahlZeichnen(); });
  $('#sichern').addEventListener('click', () => { if (geaendert()) sichern(); });
  $('#einst').addEventListener('click', offenEinstellungen);
  $('#alle-garnituren').addEventListener('click', alleGarnituren);
  $('#schleier').addEventListener('click', blattZu);
  $('#mix-rendern').onclick = () => { renderOffen = true; buehneZeichnen(); $('#rendern').focus(); };
  $('#finder').addEventListener('click', async () => {
    const datei = bildFuer(aktuell()).datei;
    try { await post(`${BASIS}/zeigen`, { bild: datei }); } catch (e) { melden(e.message); }
  });
  $('#ausruesten').addEventListener('click', () => { const p = zustand.probe; if (p) ausruesten({ id: p.wert, art: p.fach === 'skin' ? 'skin' : 'option' }); });
  $('#verwerfen').addEventListener('click', () => { zustand.probe = null; auswahlZeichnen(); buehneZeichnen(); });
  $('#fehl-zurueck').addEventListener('click', () => {
    const a = auftragFuer(bildFuer(aktuell()).genau);
    if (a) { rendernAbbrechen(a); return; }
    renderOffen = false; fehlerText = '';
    alles();
  });
  for (const btn of $$('#pose-seg button')) btn.addEventListener('click', () => { zustand.belegung.pose = btn.dataset.pose; zustand.probe = null; alles(); });
  const rz = $('#rohling-zeigen');
  const rohAn = () => { const p = aktuell().pose; $('#figur').src = bild('figur', p !== 'gerade' && vorhanden().has('rohling_' + p) ? 'rohling_' + p : 'rohling'); };
  rz.setAttribute('aria-label','Rohling zeigen');
  $('#finder').setAttribute('aria-label','Im Finder zeigen');
  rz.addEventListener('keydown', e => { if (['Enter',' '].includes(e.key)) { e.preventDefault(); rohAn(); } });
  rz.addEventListener('keyup', buehneZeichnen);
  rz.addEventListener('blur', buehneZeichnen);
  rz.addEventListener('pointerdown', rohAn); rz.addEventListener('pointerup', buehneZeichnen); rz.addEventListener('pointerleave', buehneZeichnen);
  $('#rendern').addEventListener('click', rendernStarten);
  document.addEventListener('keydown', (e) => {
    if (!h.isConnected) return;
    const ziel = e.composedPath()[0] ?? e.target;   // im Shadow DOM zeigt e.target nur den Host
    const wechsel = e.key.toLowerCase() === 'v';
    const grossOffen = !$('#db-gross').hidden;
    if (grossOffen && e.key === 'Escape') { grossZu(); return; }
    if (planOffen && planSeite === 'blatt' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !ziel.matches?.('input, textarea, select')
      && (grossOffen || ziel.closest?.('#bauplan'))) { e.preventDefault(); blaettern(e.key === 'ArrowRight' ? 1 : -1); return; }
    if (grossOffen) return;   // Über dem großen Blatt wirken die Kürzel der App dahinter nicht
    if (app.classList.contains('planblatt')) {
      if (e.key === 'Escape') ansicht(false,true);
      if (e.key === 'Escape' || schmal.matches || (!wechsel && ziel.closest?.('#bauplan'))) return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === ',') { e.preventDefault(); offenEinstellungen(); return; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); $('#sichern').click(); return; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#alle-anzeigen').click(); return; }
    if (ziel.matches?.('input, textarea, select') || ziel.isContentEditable) { if (e.key === 'Escape') ziel.blur(); return; }
    if ($('#blatt').classList.contains('an')) { if (e.key === 'Escape') blattZu(); return; }
    if (e.key === 'Escape' && geraet && !vorschau.hidden) { geraetZeigen(null); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (wechsel) {
      e.preventDefault();
      if (!e.repeat) buehneWaehlen(vorschau.hidden ? 'vorschau' : 'figur');
      return;
    }
    const nr = D.faecher.find((f) => f.taste === e.key);
    if (nr) { auswahlOeffnen(nr.id); return; }
    if (!app.classList.contains('waehlt')) return;
    if (e.key === 'Escape') { auswahlSchliessen(); return; }
    // Raster-Tasten nur, wenn eine Kachel den Fokus hat; Enter auf anderen Knöpfen bleibt deren Sache
    if (!(ziel.closest && ziel.closest('.kachel'))) return;
    const kacheln = [...$$('.kachel')];
    const spalten = getComputedStyle($('#raster')).gridTemplateColumns.split(' ').length;
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: spalten, ArrowUp: -spalten }[e.key];
    if (d) { e.preventDefault(); const n = Math.max(0, Math.min(kacheln.length - 1, zustand.fokus + d)); kacheln[n].focus(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      kacheln[zustand.fokus]?.click();
      $('#raster .gewaehlt')?.focus({preventScroll:true});
      return;
    }
    if (e.key === ' ') { e.preventDefault(); kacheln[zustand.fokus]?.dispatchEvent(new Event('mouseenter')); return; }
    if (zustand.fach === 'skin' && e.key.toLowerCase() === 'f') { const id = liste()[zustand.fokus]?.id; if (id && id !== 'zufall' && id !== 'rohling') favorit(id); }
  });
  window.addEventListener('resize', () => { if (h.isConnected) buehneZeichnen(); });

  const schmal = matchMedia('(max-width: 700px)');
  const breit = matchMedia('(min-width: 1280px)');
  const spaltenmodus = () => params.get('bauplan') === 'spalte' || (params.get('bauplan') !== 'blatt' && breit.matches);
  let planOffen = params.has('ansicht') ? params.get('ansicht') === 'bauplan' : spaltenmodus() && !schmal.matches;
  let planSeite = ['md', 'blatt', 'quellen', 'code'].includes(params.get('seite')) ? params.get('seite') : 'md';
  const planSichtbar = () => planOffen;
  const stilIds = (b) => BP.stilIds(K, b);
  const mixZeile = (b) => BP.mixZeile(K, b);
  const abschnitte = (b) => BP.abschnitte(K, b);
  const mdTitel = (b = aktuell()) => { const g = aktiveGarnitur(); return g && !geaendert() && !zustand.probe ? g.name : mixZeile(b); };
  const tokensCSS = (b) => BP.tokensCss(K, b);
  const beispielHTML = '<div class="karte">\n  <h3>Materialprobe</h3>\n  <details>\n    <summary class="knopf">Details</summary>\n    <p>Fläche, Kante und Schatten der Garnitur.</p>\n  </details>\n</div>';
  const beispielCSS = `.karte {
  padding: var(--w-abstand);
  font-family: var(--w-font);
  color: var(--w-text);
  background: var(--w-textur), var(--w-flaeche);
  backdrop-filter: blur(var(--w-blur));
  border: var(--w-kante) solid var(--w-kantenfarbe);
  border-radius: var(--w-radius);
  box-shadow: var(--w-schatten);
}
.knopf {
  display: inline-block;
  cursor: pointer;
  padding: .5em 1em;
  background: var(--w-knopf-grund);
  color: var(--w-knopf-text);
  border-radius: var(--w-knopf-radius);
  border: var(--w-knopf-kante);
  box-shadow: var(--w-knopf-schatten);
  text-transform: var(--w-knopf-transform);
}`;
  function kopf(titel, id, tag='h3') {
    return '<' + tag + '><i aria-hidden="true" class="muster m-' + id + '"></i>' + esc(titel) + '</' + tag + '>';
  }
  function quellenHTML(b) {
    return stilIds(b).map(id => kopf(skin(id).name, id, 'h4') +
      (stile[id].quellen.map(q => '<p><a target="_blank" rel="noopener noreferrer" href="' + esc(q.url) + '">' + esc(q.titel) + '</a><small>' + esc(q.von) + ' · geprüft am ' + BP.GEPRUEFT + '</small></p>').join('') || '<p>Eigener Entwurf.</p>')).join('');
  }
  // ── Designblatt: drei Seiten live aus den Tokens der Belegung, ohne Bilddateien (public/tokenwear/designblatt.js) ──
  let blattNr = Math.max(0, Math.min(DB.SEITEN.length - 1, (Number(params.get('blatt')) || 1) - 1));
  const PFEIL_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const PFEIL_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
  const KREUZ_K = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>';
  const GROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>';
  // Name der Garnitur nur, solange die Belegung ihr entspricht; sonst zeigt das Blatt die ungesicherte Belegung
  const blattTitel = () => { const g = aktiveGarnitur(); return g && !geaendert() ? kurzName(g) : ''; };
  function blaetternLeiste(mitZu = false) {
    const n = DB.SEITEN.length;
    return `<nav class="db-blaettern" aria-label="Seiten des Designblatts"><button data-schritt="-1" aria-label="Vorige Seite"${blattNr === 0 ? ' disabled' : ''}>${PFEIL_L}</button>`
      + `<span class="db-punkte">${DB.SEITEN.map((t, i) => `<button data-seite-nr="${i}" aria-label="Seite ${i + 1}: ${t}"${i === blattNr ? ' aria-current="page"' : ''}></button>`).join('')}</span>`
      + `<button data-schritt="1" aria-label="Nächste Seite"${blattNr === n - 1 ? ' disabled' : ''}>${PFEIL_R}</button><span class="db-wo">${DB.SEITEN[blattNr]}<span class="sr">, Seite ${blattNr + 1} von ${n}</span></span>`
      + (mitZu ? `<button data-zu aria-label="Schließen" title="Schließen (esc)">${KREUZ_K}</button>`
        : `<button data-gross aria-label="Als Blatt groß ansehen" title="Als Blatt groß ansehen">${GROSS}</button>`) + '</nav>';
  }
  // Nach dem Neuzeichnen bleibt der Fokus auf demselben Knopf der Leiste, damit man mit der Tastatur weiterblättern kann
  function fokusHalten(el) {
    const a = root.activeElement;
    if (!a || !el.contains(a)) return () => {};
    const d = a.dataset;
    const sel = d.schritt ? `[data-schritt="${d.schritt}"]` : d.seiteNr ? `[data-seite-nr="${d.seiteNr}"]` : 'gross' in d ? '[data-gross]' : 'zu' in d ? '[data-zu]' : null;
    return () => { const z = sel && el.querySelector(sel); (z && !z.disabled ? z : el.querySelector('[data-zu], [data-gross]'))?.focus(); };
  }
  function blattZeichnen(b) {
    const doc = $('#planinhalt'), zurueck = fokusHalten(doc);
    doc.innerHTML = blaetternLeiste() + `<div class="db">${DB.seite(K, b, blattNr, blattTitel())}</div>`;
    DB.blattVorbereiten(doc.querySelector('.db'), K, b);
    zurueck();
    if (!$('#db-gross').hidden) grossZeichnen(b);
  }
  function grossZeichnen(b = aktuell()) {
    const g = $('#db-gross'), zurueck = fokusHalten(g);
    vsPassen.lassen(g.querySelector('.vs-box'));
    g.innerHTML = blaetternLeiste(true) + `<div class="vs-box" data-mitte="1"><div class="db a4" data-b="794" data-h="1123">${DB.seite(K, b, blattNr, blattTitel())}</div></div>`;
    DB.blattVorbereiten(g.querySelector('.db'), K, b);
    vsPassen.beobachten(g.querySelector('.vs-box'));
    zurueck();
  }
  function grossAuf(nr) { blattNr = nr; $('#db-gross').hidden = false; grossZeichnen(); $('#db-gross [data-zu]')?.focus(); }
  function grossZu() {
    if ($('#db-gross').hidden) return;
    vsPassen.lassen($('#db-gross .vs-box'));
    $('#db-gross').hidden = true; $('#db-gross').textContent = '';
    $('#planinhalt [data-gross]')?.focus();
  }
  function blaettern(d) {
    const n = Math.max(0, Math.min(DB.SEITEN.length - 1, blattNr + d));
    if (n === blattNr) return;
    blattNr = n;
    // Spalte und großes Blatt bleiben auf derselben Seite (planZeichnen zeichnet das große Blatt mit, wenn es offen ist)
    planZeichnen(aktuell());
    if ($('#db-gross').hidden) $('#planinhalt').scrollTop = 0;
  }
  $('#planinhalt').addEventListener('click', (e) => {
    if (e.target.closest('[data-gross]')) { grossAuf(blattNr); return; }
    const s = e.target.closest('[data-schritt]'); if (s) { blaettern(Number(s.dataset.schritt)); return; }
    const p = e.target.closest('[data-seite-nr]'); if (p) { blattNr = Number(p.dataset.seiteNr); planZeichnen(aktuell()); }
  });
  $('#db-gross').addEventListener('click', (e) => {
    if (e.target.closest('[data-zu]')) { grossZu(); return; }
    const s = e.target.closest('[data-schritt]'); if (s) { blaettern(Number(s.dataset.schritt)); return; }
    const p = e.target.closest('[data-seite-nr]'); if (p) { blattNr = Number(p.dataset.seiteNr); planZeichnen(aktuell()); }
  });

  function planZeichnen(b) {
    const doc = $('#planinhalt'), ids = stilIds(b);
    for (const btn of $$('.planreiter button')) btn.setAttribute('aria-pressed', btn.dataset.seite === planSeite);
    if (planSeite === 'blatt') { blattZeichnen(b); return; }
    if (planSeite === 'quellen') { doc.innerHTML = kopf('Quellen', b.skin) + quellenHTML(b); return; }
    if (planSeite === 'code') {
      doc.innerHTML =
        [['tokens.css',tokensCSS(b)],['Beispiel-HTML',beispielHTML],['Beispiel-CSS',beispielCSS]].map(([t,v], i) => '<details class="quellcode"' + (i === 0 ? ' open' : '') + '><summary>' + esc(t) + '</summary><pre><code>' + esc(v) + '</code></pre></details>').join('') + kopf('Live-Vorschau', b.skin) + '<div id="codeprobe"></div>';
      const vorschau = $('#codeprobe');
      setzeTokens(vorschau, mischTokens(b));
      const oberfl = quelle(b, ebenen.find((e) => e.id === 'oberflaeche'));
      const leder = oberfl === 'skeuomorphism' ? '.karte{color:#fbf3e0;text-shadow:0 -1px 0 rgba(0,0,0,.55)}' : '';
      vorschau.attachShadow({mode:'open'}).innerHTML = '<style>h3{margin:0 0 10px}' + beispielCSS + leder + '</style>' + beispielHTML;
      return;
    }
    doc.innerHTML = kopf(mdTitel(b), b.skin, 'h2') + '<p class="mixzeile">Mix: ' + esc(mixZeile(b)) + '</p>' +
      abschnitte(b).map(a => '<section>' + kopf(a.titel, a.id) + '<p>' + esc(a.text) + '</p>' +
        (a.tabelle ? '<table><thead><tr><th>Name</th><th>Wert</th></tr></thead><tbody>' + a.tabelle.map(([k,v]) => '<tr><td>' + esc(k) + '</td><td>' + esc(v) + '</td></tr>').join('') + '</tbody></table>' : '') +
        (a.ersetzt ? '<p>' + esc(a.ersetzt) + '</p>' : '') + '</section>').join('') +
      kopf('Achtung',b.skin) + ids.map(id => '<p><b>' + skin(id).name + '</b> · ' + esc(stile[id].achtung) + '</p>').join('') +
      kopf('Quellen',b.skin) + quellenHTML(b);
  }
  function ansicht(offen, fokus = false) {
    planOffen = offen;
    if (!offen) grossZu();
    const sichtbar = planSichtbar(), spalte = sichtbar && spaltenmodus() && !schmal.matches;
    $('#bauplan').hidden = !sichtbar;
    app.classList.toggle('planspalte', spalte);
    app.classList.toggle('planblatt', sichtbar && !spalte);
    $('#plan-ansicht').classList.toggle('an', sichtbar);
    $('#plan-ansicht').setAttribute('aria-pressed', sichtbar);
    $('#plan-zu').hidden = false;
    $('#plan-ansicht').setAttribute('aria-expanded', sichtbar);
    const modal = sichtbar && schmal.matches;
    $('#bauplan').setAttribute('role', modal ? 'dialog' : 'region');
    if (modal) $('#bauplan').setAttribute('aria-modal','true'); else $('#bauplan').removeAttribute('aria-modal');
    for (const el of $$('.kopf,.panel,.buehne,.tasten')) el.inert = modal;
    if (sichtbar) planZeichnen(aktuell());
    if (fokus) (sichtbar ? $('.planreiter button[aria-pressed="true"]') : $('#plan-ansicht')).focus();
  }
  $('#plan-ansicht').onclick = () => ansicht(!planOffen,true);
  $('#plan-zu').onclick = () => ansicht(false,true);
  schmal.addEventListener('change', () => ansicht(planOffen));
  breit.addEventListener('change', () => ansicht(planOffen));
  for (const btn of $$('.planreiter button')) btn.onclick = () => {
    planSeite = btn.dataset.seite; planZeichnen(aktuell()); $('#planinhalt').scrollTop = 0;
  };
  // In der App gibt es keine Downloads aus dem Browser: Der Server legt die Datei in den Ordner für Exporte und zeigt sie im Finder
  $('#md-export').onclick = async () => {
    try { const r = await post(`${BASIS}/export`, { belegung: BP.pruefen(K, aktuell()), titel: mdTitel() }); melden(`${r.datei ?? 'DESIGN.md'} liegt in ${r.ordner ?? 'den Downloads'}`); }
    catch (e) { melden(e.message); }
  };
  $('#css-kopieren').onclick = async () => {
    const css = tokensCSS(aktuell());
    try { await navigator.clipboard.writeText(css); }
    catch {
      const feld = document.createElement('textarea');
      $('#bauplan').append(feld); feld.value = css; feld.select();
      const ok = document.execCommand('copy'); feld.remove(); $('#css-kopieren').focus();
      if (!ok) { planSeite = 'code'; planZeichnen(aktuell()); const r = document.createRange(); r.selectNodeContents($('#planinhalt pre')); getSelection().removeAllRanges(); getSelection().addRange(r); melden('CSS markiert. Bitte mit dem Kopierbefehl übernehmen.'); return; }
    }
    melden('tokens.css kopiert');
  };

  const staerke = $('.bedienmuster input[type=range]');
  function materialprobeAktualisieren() {
    const aktiv = $('.bedienmuster input[type=checkbox]').checked;
    for (const linie of $$('.weltkarte .probelinie')) linie.style.opacity = aktiv ? Math.max(.12,staerke.value / 100) : .12;
    staerke.disabled = !aktiv;
  }
  staerke.oninput = materialprobeAktualisieren;
  $('.bedienmuster input[type=checkbox]').onchange = materialprobeAktualisieren;
  $('#weltpalette').innerHTML = palette;
  $('#weltspur').innerHTML = spur;
  $('#probe-start').onclick = () => { const punkt = $('#weltspur i'); punkt.getAnimations().forEach(a => { a.currentTime = 0; a.play(); }); punkt.style.animationPlayState = 'running'; };
  $('#probe-stopp').onclick = () => { $('#weltspur i').style.animationPlayState = 'paused'; };

  // Einstieg wie im Entwurf über die Adresse (für Bilder und Bedienproben): garnitur, skin, pose, fach, probe, ansicht, seite, bauplan
  const beispiel = garn.find(g => g.id === params.get('garnitur'));
  if (beispiel) { zustand.garnitur = beispiel.id; zustand.belegung = kopie(beispiel.belegung); merke(beispiel.id); }
  if (skin(params.get('skin'))) zustand.belegung.skin = params.get('skin');
  if (dev() && D.posen.some(p => p.id === params.get('pose'))) zustand.belegung.pose = params.get('pose');
  alles();
  if (D.faecher.some(f => f.id === params.get('fach'))) auswahlOeffnen(params.get('fach'));
  if (params.has('probe')) setTimeout(() => {
    const i = liste().findIndex(e => e.id === params.get('probe'));
    if (i < 0) return;
    if (!touch) $$('.kachel')[i].focus({preventScroll:true});
    anprobieren(liste()[i]);
    if (touch) auswahlZeichnen();
  },120);
  ansicht(planOffen);
  if (GERAETE[params.get('geraet')] && !vorschau.hidden) geraetZeigen(params.get('geraet'));
  if (params.get('gross') === '1' && planOffen && planSeite === 'blatt') grossAuf(blattNr);
  if (laufend().length) beobachten();

  return {
    h,
    // Wieder geöffnet (auch aus den Stilwelten mit einem Skin): Zustand vom Server frisch holen, dann zeichnen
    aktiv(o) {
      ctx = o;
      if (o.skin && skin(o.skin)) {
        zustand.belegung.skin = o.skin; zustand.probe = null;
        if (zustand.belegung.pose !== 'gerade' && !vorhanden().has(o.skin + '_' + zustand.belegung.pose)) zustand.belegung.pose = 'gerade';
        app.classList.remove('waehlt');
      }
      alles();
      laden().then(() => { garnAbgleichen(); zustand.fav = new Set(jetzt().favoriten ?? []); alles(); if (laufend().length) beobachten(); }).catch(() => {});
    },
    sicht() {
      const b = aktuell(), g = aktiveGarnitur();
      return `${appName()}: Garnitur „${g?.name ?? 'ohne'}“${geaendert() ? ' (nicht gesichert)' : ''}, ${mixZeile(b)}, Pose ${poseName(b.pose)}${bildFuer(b).fehlt ? ', Bild fehlt noch' : ''}`;
    },
  };
}
