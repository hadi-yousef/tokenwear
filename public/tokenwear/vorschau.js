// Vorschau der Familie: Website, Programm und Handy-App im Stil der Belegung. Ein Klick auf ein Gerät macht es groß und bedienbar (Website
// scrollen, am Handy klicken), statt als Standbild. Die Übersicht bleibt das Bild aus drei Geräten (familie()); live() baut
// ein Gerät mit mehr Inhalt und echten Knöpfen, beleben() macht es bedienbar. Website und Programm passen sich dabei der Breite an (vorschau.css,
// Container „vs-live“), das Handy behält seine Größe und wird eingepasst.

const svg = (innen, voll = false) => `<svg viewBox="0 0 24 24" aria-hidden="true"${voll ? ' class="voll"' : ''}>${innen}</svg>`;
const I = {
  play: svg('<path d="M8 5.2v13.6L19 12z"/>', true),
  pause: svg('<rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/>', true),
  zurueck: svg('<path d="M6 5.5v13"/><path d="M19 5.8 9.2 12l9.8 6.2z" class="f"/>'),
  vor: svg('<path d="M18 5.5v13"/><path d="M5 5.8 14.8 12 5 18.2z" class="f"/>'),
  start: svg('<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>'),
  suche: svg('<circle cx="11" cy="11" r="6.3"/><path d="m20 20-4.3-4.3"/>'),
  mediathek: svg('<path d="M5 4.5v15M9.5 4.5v15"/><path d="m13.6 5 5.1 14.4"/>'),
  herz: svg('<path d="M12 19.5s-7-4.3-7-9.6A3.9 3.9 0 0 1 12 7.6a3.9 3.9 0 0 1 7 2.3c0 5.3-7 9.6-7 9.6z"/>'),
  mehr: svg('<circle cx="5.5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18.5" cy="12" r="1.5"/>', true),
  links: svg('<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>'),
  laut: svg('<path d="M4 9.5h3.4L12 6v12l-4.6-3.5H4z"/><path d="M15.6 9.2a4 4 0 0 1 0 5.6M18.2 6.8a7.4 7.4 0 0 1 0 10.4"/>'),
  signal: svg('<path d="M4.5 18.5v-2M9 18.5v-5M13.5 18.5v-8M18 18.5v-11"/>'),
  akku: svg('<rect x="2.5" y="7.5" width="17" height="9" rx="2.6"/><rect x="4.6" y="9.6" width="11.5" height="4.8" rx="1.2" class="f"/><path d="M21.5 11v2"/>'),
  menue: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  glocke: svg('<path d="M6.5 16v-5a5.5 5.5 0 0 1 11 0v5l1.5 2h-14z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
};

const alben = [
  ['c1', 'Nachtzug', 'Mira Lenz'],
  ['c2', 'Glas und Beton', 'Die Kanten'],
  ['c3', 'Kreisel', 'Ostwind'],
  ['c4', 'Leise Stadt', 'Paul und Ida'],
];
// Für die Live-Ansicht mehr erfundene Platten, Künstler und Listen
const neuheiten = [...alben, ['c3', 'Funkstille', 'Mira Lenz'], ['c1', 'Hinterhof', 'Die Kanten'], ['c4', 'Nordlicht', 'Ostwind'], ['c2', 'Spätschicht', 'Paul und Ida']];
const kuenstler = ['Mira Lenz', 'Die Kanten', 'Ostwind', 'Paul und Ida'];
const lieder = [['Abfahrt', 'Mira Lenz', '3:12'], ['Nachtzug', 'Mira Lenz', '3:48'], ['Anderes Ufer', 'Mira Lenz', '4:05'], ['Licht aus', 'Mira Lenz', '2:57'], ['Endstation', 'Mira Lenz', '5:21']];
const LISTEN = {
  Morgens: [['Leise Stadt', 'Paul und Ida', '3:40'], ['Kreisel', 'Ostwind', '4:12'], ['Abfahrt', 'Mira Lenz', '3:12'], ['Nordlicht', 'Ostwind', '5:02']],
  'Zum Arbeiten': [['Glas und Beton', 'Die Kanten', '6:18'], ['Spätschicht', 'Paul und Ida', '4:44'], ['Funkstille', 'Mira Lenz', '3:58']],
  Lieblinge: [['Nachtzug', 'Mira Lenz', '3:48'], ['Hinterhof', 'Die Kanten', '2:51'], ['Licht aus', 'Mira Lenz', '2:57']],
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const knopf = (attr, inhalt, cls = '') => `<button type="button"${cls ? ` class="${cls}"` : ''}${attr ? ' ' + attr : ''}>${inhalt}</button>`;
const lied = (t, k) => `data-lied="${esc(t)}" data-von="${esc(k)}"`;

export function website() {
  return `<div class="vs-geraet vs-browser" data-b="1000" data-h="620">
  <div class="vs-chrome"><span class="vs-punkte"><i></i><i></i><i></i></span><span class="vs-adresse">rille.beispiel</span></div>
  <div class="vs-seite vs-web">
    <nav class="vs-nav"><b class="vs-titel vs-logo">Rille</b><span>Neuheiten</span><span>Künstler</span><span>Radio</span><span class="vs-knopf zweit klein">Anmelden</span></nav>
    <section class="vs-held">
      <div>
        <h1 class="vs-titel">Neue Platten, jeden Freitag.</h1>
        <p>Ausgesucht von Menschen, nicht von Listen. Hör rein, bevor du kaufst.</p>
        <div class="vs-reihe"><span class="vs-knopf">${I.play}Jetzt hören</span><span class="vs-knopf zweit">Alle Neuheiten</span></div>
      </div>
      <div class="vs-stapel">${alben.map(([c]) => `<i class="vs-cover ${c}"></i>`).join('')}</div>
    </section>
    <section class="vs-karten">
      <article class="vs-flaeche vs-karte"><b>Neu diese Woche</b><span>24 Platten, frisch eingetroffen.</span></article>
      <article class="vs-flaeche vs-karte"><b>Für dich</b><span>Passend zu dem, was du gern hörst.</span></article>
      <article class="vs-flaeche vs-karte"><b>Live am Freitag</b><span>Konzert im Radio, ab 20 Uhr.</span></article>
    </section>
  </div>
</div>`;
}

export function programm() {
  return `<div class="vs-geraet vs-fenster vs-seite" data-b="1000" data-h="620">
  <div class="vs-chrome vs-flaeche"><span class="vs-punkte"><i></i><i></i><i></i></span><b class="vs-fenstertitel">Rille</b><span class="vs-suche">${I.suche}Suchen</span></div>
  <aside class="vs-leiste vs-flaeche">
    <small>Mediathek</small><span class="vs-an">Neu</span><span>Alben</span><span>Künstler</span><span>Radio</span>
    <small>Listen</small><span>Morgens</span><span>Zum Arbeiten</span><span>Lieblinge</span>
  </aside>
  <main class="vs-inhalt">
    <header><h2 class="vs-titel">Neu diese Woche</h2><span class="vs-knopf">${I.play}Alle abspielen</span></header>
    <div class="vs-alben">${alben.map(([c, t, k]) => `<figure><i class="vs-cover ${c}"></i><b>${t}</b><span>${k}</span></figure>`).join('')}</div>
    <ol class="vs-liste">
      <li><span>1</span><b>Abfahrt</b><span>Mira Lenz</span><span>3:12</span></li>
      <li class="vs-an"><span>${I.play}</span><b>Nachtzug</b><span>Mira Lenz</span><span>3:48</span></li>
      <li><span>3</span><b>Anderes Ufer</b><span>Mira Lenz</span><span>4:05</span></li>
      <li><span>4</span><b>Licht aus</b><span>Mira Lenz</span><span>2:57</span></li>
      <li><span>5</span><b>Endstation</b><span>Mira Lenz</span><span>5:21</span></li>
    </ol>
  </main>
  <footer class="vs-spieler vs-flaeche">
    <span class="vs-steuer">${I.zurueck}<span class="vs-knopf rund">${I.pause}</span>${I.vor}</span>
    <i class="vs-cover c1"></i><span class="vs-jetzt"><b>Nachtzug</b><span>Mira Lenz</span></span>
    <span class="vs-zeit">1:12</span><span class="vs-balken"><i></i></span><span class="vs-zeit">3:48</span>${I.laut}
  </footer>
</div>`;
}

export function handy() {
  return `<div class="vs-geraet vs-handy" data-b="300" data-h="650">
  <div class="vs-schirm vs-seite">
    <div class="vs-status"><b>9:41</b><span>${I.signal}${I.akku}</span></div>
    <header class="vs-appkopf">${I.links}<b>Jetzt läuft</b>${I.mehr}</header>
    <i class="vs-cover c1 gross"></i>
    <div class="vs-lied"><div><b class="vs-titel">Nachtzug</b><span>Mira Lenz</span></div>${I.herz}</div>
    <div class="vs-fortschritt"><span class="vs-balken"><i></i></span><span class="vs-zeiten"><small>1:12</small><small>3:48</small></span></div>
    <div class="vs-steuer">${I.zurueck}<span class="vs-knopf rund">${I.pause}</span>${I.vor}</div>
    <div class="vs-zeile vs-flaeche vs-karte"><span>Zufällig</span><i class="vs-kipp"></i></div>
    <nav class="vs-tabs vs-flaeche"><span>${I.start}Start</span><span>${I.suche}Suchen</span><span class="an">${I.mediathek}Mediathek</span></nav>
  </div>
  <i class="vs-insel"></i>
</div>`;
}

// ── Live: dieselben Geräte mit mehr Inhalt und echten Knöpfen ──
export const GERAETE = { web: 'Website', prog: 'Programm', handy: 'Handy-App' };

function websiteLive() {
  const cover = ([c, t, k]) => knopf(`${lied(t, k)} aria-label="${esc(t)} von ${esc(k)} hören"`, '', `vs-cover ${c}`);
  return `<div class="vs-geraet vs-browser vs-fluid" data-geraet="web">
  <div class="vs-chrome"><span class="vs-punkte"><i></i><i></i><i></i></span><span class="vs-adresse">rille.beispiel</span></div>
  <div class="vs-seite vs-web vs-rollt" tabindex="-1">
    <div class="vs-erste">
      <nav class="vs-nav">${knopf('data-ziel="oben"', 'Rille', 'vs-titel vs-logo')}${knopf('data-ziel="neu"', 'Neuheiten')}${knopf('data-ziel="kuenstler"', 'Künstler')}${knopf('data-ziel="radio"', 'Radio')}${knopf('data-tat="anmelden"', 'Anmelden', 'vs-knopf zweit klein')}</nav>
      <section class="vs-held">
        <div>
          <h1 class="vs-titel">Neue Platten, jeden Freitag.</h1>
          <p>Ausgesucht von Menschen, nicht von Listen. Hör rein, bevor du kaufst.</p>
          <div class="vs-reihe">${knopf('data-tat="spielen" data-start', `${I.play}<span>Jetzt hören</span>`, 'vs-knopf')}${knopf('data-ziel="neu"', 'Alle Neuheiten', 'vs-knopf zweit')}</div>
        </div>
        <div class="vs-stapel">${alben.map(cover).join('')}</div>
      </section>
      <section class="vs-karten">
        ${knopf('data-ziel="neu"', '<b>Neu diese Woche</b><span>24 Platten, frisch eingetroffen.</span>', 'vs-flaeche vs-karte')}
        ${knopf('data-ziel="kuenstler"', '<b>Für dich</b><span>Passend zu dem, was du gern hörst.</span>', 'vs-flaeche vs-karte')}
        ${knopf('data-ziel="radio"', '<b>Live am Freitag</b><span>Konzert im Radio, ab 20 Uhr.</span>', 'vs-flaeche vs-karte')}
      </section>
    </div>
    <section class="vs-abschnitt" data-abschnitt="neu">
      <header><h2 class="vs-titel">Neu diese Woche</h2><span>8 von 24</span></header>
      <div class="vs-albenraster">${neuheiten.map((a) => `<figure>${cover(a)}<b>${a[1]}</b><span>${a[2]}</span></figure>`).join('')}</div>
    </section>
    <section class="vs-abschnitt" data-abschnitt="kuenstler">
      <header><h2 class="vs-titel">Künstler</h2><span>Für dich</span></header>
      <div class="vs-koepfe">${kuenstler.map((n, i) => `<figure><i class="vs-cover c${i + 1} rund"></i><b>${n}</b>${knopf('data-tat="folgen" aria-pressed="false"', 'Folgen', 'vs-knopf zweit klein')}</figure>`).join('')}</div>
    </section>
    <section class="vs-abschnitt" data-abschnitt="radio">
      <article class="vs-flaeche vs-karte vs-radio"><div><b class="vs-titel">Live am Freitag</b><span>Konzert im Radio, ab 20 Uhr. Mira Lenz spielt das neue Album.</span></div>${knopf('data-tat="erinnern" aria-pressed="false"', `${I.glocke}<span>Erinnern</span>`, 'vs-knopf')}</article>
    </section>
    <footer class="vs-fuss"><b class="vs-titel">Rille</b><span>Platten, ausgesucht von Menschen.</span><span>Impressum · Datenschutz</span></footer>
    <div class="vs-mini vs-flaeche vs-karte" hidden><i class="vs-cover c1"></i><span class="vs-jetzt"><b>Nachtzug</b><span>Mira Lenz</span></span>${knopf('data-tat="spielen" aria-label="Pause"', I.pause, 'vs-knopf rund')}</div>
  </div>
</div>`;
}

const zeile = ([t, k, d], i, an = false) => `<li ${lied(t, k)} tabindex="0"${an ? ' class="vs-an"' : ''}><span>${an ? I.play : i + 1}</span><b>${t}</b><span>${k}</span><span>${d}</span></li>`;
function programmAnsicht(name) {
  if (name === 'Alben') return `<header><h2 class="vs-titel">Alben</h2><span class="vs-zahl">${neuheiten.length} Alben</span></header>
    <div class="vs-alben">${neuheiten.map(([c, t, k]) => `<figure>${knopf(lied(t, k), '', `vs-cover ${c}`)}<b>${t}</b><span>${k}</span></figure>`).join('')}</div>`;
  if (name === 'Künstler') return `<header><h2 class="vs-titel">Künstler</h2></header>
    <ol class="vs-liste vs-koepfe-liste">${kuenstler.map((n, i) => `<li ${lied(neuheiten[i][1], n)} tabindex="0"><i class="vs-cover c${i + 1} rund"></i><b>${n}</b><span>${2 + i} Alben</span><span></span></li>`).join('')}</ol>`;
  if (name === 'Radio') return `<header><h2 class="vs-titel">Radio</h2></header>
    <div class="vs-sender">${[['Live am Freitag', 'Konzert ab 20 Uhr', 'c1'], ['Morgens', 'Ruhig in den Tag', 'c3'], ['Neu diese Woche', '24 Platten am Stück', 'c2']].map(([t, s, c]) =>
      `<button type="button" class="vs-flaeche vs-karte" ${lied(t, 'Radio Rille')}><i class="vs-cover ${c}"></i><b>${t}</b><span>${s}</span></button>`).join('')}</div>`;
  if (LISTEN[name]) return `<header><h2 class="vs-titel">${esc(name)}</h2>${knopf(`data-tat="spielen" data-start`, `${I.play}Abspielen`, 'vs-knopf')}</header>
    <ol class="vs-liste">${LISTEN[name].map((z, i) => zeile(z, i)).join('')}</ol>`;
  return `<header><h2 class="vs-titel">Neu diese Woche</h2>${knopf('data-tat="spielen" data-start', `${I.play}Alle abspielen`, 'vs-knopf')}</header>
    <div class="vs-alben">${alben.map(([c, t, k]) => `<figure>${knopf(lied(t, k), '', `vs-cover ${c}`)}<b>${t}</b><span>${k}</span></figure>`).join('')}</div>
    <ol class="vs-liste">${lieder.map((z, i) => zeile(z, i, i === 1)).join('')}</ol>`;
}

function programmLive() {
  return `<div class="vs-geraet vs-fenster vs-seite vs-fluid" data-geraet="prog">
  <div class="vs-chrome vs-flaeche"><span class="vs-punkte"><i></i><i></i><i></i></span>${knopf('data-tat="leiste" aria-label="Seitenleiste"', I.menue, 'vs-menue')}<b class="vs-fenstertitel">Rille</b><label class="vs-suche">${I.suche}<input type="search" data-suche placeholder="Suchen" aria-label="Lieder suchen"></label></div>
  <aside class="vs-leiste vs-flaeche">
    <small>Mediathek</small>${['Neu', 'Alben', 'Künstler', 'Radio'].map((n, i) => knopf(`data-ansicht="${n}"`, n, i === 0 ? 'vs-an' : '')).join('')}
    <small>Listen</small>${Object.keys(LISTEN).map((n) => knopf(`data-ansicht="${esc(n)}"`, esc(n))).join('')}
  </aside>
  <main class="vs-inhalt">${programmAnsicht('Neu')}</main>
  <footer class="vs-spieler vs-flaeche">
    <span class="vs-steuer">${knopf('data-tat="zurueck" aria-label="Voriges Lied"', I.zurueck)}${knopf('data-tat="spielen" aria-label="Pause"', I.pause, 'vs-knopf rund')}${knopf('data-tat="vor" aria-label="Nächstes Lied"', I.vor)}</span>
    <i class="vs-cover c1"></i><span class="vs-jetzt"><b>Nachtzug</b><span>Mira Lenz</span></span>
    <span class="vs-zeit">1:12</span>${knopf('data-tat="spulen" aria-label="Stelle im Lied"', '<i></i>', 'vs-balken')}<span class="vs-zeit">3:48</span>${I.laut}
  </footer>
</div>`;
}

function handyLive() {
  return `<div class="vs-geraet vs-handy" data-b="300" data-h="650" data-geraet="handy">
  <div class="vs-schirm vs-seite">
    <div class="vs-status"><b>9:41</b><span>${I.signal}${I.akku}</span></div>
    <div class="vs-tafel" data-tafel="Mediathek">
      <header class="vs-appkopf">${knopf('data-tab="Start" aria-label="Zurück"', I.links)}<b>Jetzt läuft</b>${knopf('data-tat="mehr" aria-label="Mehr"', I.mehr)}</header>
      <i class="vs-cover c1 gross"></i>
      <div class="vs-lied"><div><b class="vs-titel">Nachtzug</b><span>Mira Lenz</span></div>${knopf('data-tat="herz" aria-pressed="false" aria-label="Gefällt mir"', I.herz)}</div>
      <div class="vs-fortschritt">${knopf('data-tat="spulen" aria-label="Stelle im Lied"', '<i></i>', 'vs-balken')}<span class="vs-zeiten"><small>1:12</small><small>3:48</small></span></div>
      <div class="vs-steuer">${knopf('data-tat="zurueck" aria-label="Voriges Lied"', I.zurueck)}${knopf('data-tat="spielen" aria-label="Pause"', I.pause, 'vs-knopf rund')}${knopf('data-tat="vor" aria-label="Nächstes Lied"', I.vor)}</div>
      ${knopf('data-tat="zufall" aria-pressed="true"', '<span>Zufällig</span><i class="vs-kipp"></i>', 'vs-zeile vs-flaeche vs-karte')}
    </div>
    <div class="vs-tafel vs-handyseite" data-tafel="Start" hidden>
      <h2 class="vs-titel">Start</h2>
      <small>Neu diese Woche</small>
      <div class="vs-quer">${neuheiten.map(([c, t, k]) => `<figure>${knopf(lied(t, k), '', `vs-cover ${c}`)}<b>${t}</b><span>${k}</span></figure>`).join('')}</div>
      <small>Für dich</small>
      <ol class="vs-handyliste">${LISTEN.Morgens.map(([t, k, d], i) => `<li ${lied(t, k)} tabindex="0"><i class="vs-cover c${(i % 4) + 1}"></i><span><b>${t}</b><small>${k}</small></span><small>${d}</small></li>`).join('')}</ol>
    </div>
    <div class="vs-tafel vs-handyseite" data-tafel="Suchen" hidden>
      <h2 class="vs-titel">Suchen</h2>
      <label class="vs-handysuche vs-flaeche vs-karte">${I.suche}<input type="search" data-suche placeholder="Künstler, Lieder, Alben" aria-label="Suchen"></label>
      <div class="vs-arten">${['Pop', 'Jazz', 'Elektro', 'Klassik', 'Hörspiel', 'Neu'].map((n, i) => knopf('data-tab="Start"', n, `vs-art c${(i % 4) + 1}`)).join('')}</div>
      <ol class="vs-handyliste" data-treffer hidden>${neuheiten.map(([c, t, k]) => `<li ${lied(t, k)} tabindex="0"><i class="vs-cover ${c}"></i><span><b>${t}</b><small>${k}</small></span></li>`).join('')}</ol>
    </div>
    <div class="vs-handyblatt vs-flaeche vs-karte" role="menu" hidden>${['Zur Liste hinzufügen', 'Album ansehen', 'Teilen'].map((n) => knopf(`data-tat="blatt-zu" role="menuitem"${n === 'Album ansehen' ? ' data-nach="Start"' : ''}`, n)).join('')}${knopf('data-tat="blatt-zu"', 'Abbrechen', 'vs-abbrechen')}</div>
    <nav class="vs-tabs vs-flaeche">${[['Start', I.start], ['Suchen', I.suche], ['Mediathek', I.mediathek]].map(([n, ic]) => knopf(`data-tab="${n}"`, `${ic}${n}`, n === 'Mediathek' ? 'an' : '')).join('')}</nav>
  </div>
  <i class="vs-insel"></i>
</div>`;
}

export function live(art) { return art === 'web' ? websiteLive() : art === 'prog' ? programmLive() : handyLive(); }

// Macht ein Live-Gerät bedienbar: Abschnitte anspringen, Reiter und Seitenleiste wechseln, Lieder spielen, Pause, vor und zurück, Spulen,
// Herz, Zufall, Folgen, Erinnern, Anmelden, Suchen. Alles nur im Gerät, nichts geht an den Server.
export function beleben(g) {
  const art = g.dataset.geraet;
  let nr = 0, spielt = art !== 'web';   // Programm und Handy zeigen ein laufendes Lied (Pause-Knopf), die Website startet still
  const setzeLied = (t, k) => {
    const i = neuheiten.findIndex((a) => a[1] === t);
    const c = i >= 0 ? neuheiten[i][0] : `c${(t.length % 4) + 1}`;
    if (i >= 0) nr = i;
    for (const el of g.querySelectorAll('.vs-jetzt b, .vs-lied b')) el.textContent = t;
    for (const el of g.querySelectorAll('.vs-jetzt > span, .vs-lied div > span')) el.textContent = k;
    for (const el of g.querySelectorAll('.vs-spieler .vs-cover, .vs-cover.gross, .vs-mini .vs-cover')) el.className = el.className.replace(/\bc\d\b/, c);
    for (const li of g.querySelectorAll('.vs-liste li[data-lied]')) {
      const an = li.dataset.lied === t;
      li.classList.toggle('vs-an', an);
      const erstes = li.firstElementChild;
      if (erstes?.tagName === 'SPAN') erstes.innerHTML = an ? I.play : String([...li.parentElement.children].indexOf(li) + 1);
    }
    for (const b of g.querySelectorAll('.vs-balken i')) b.style.width = '4%';
    const z = g.querySelectorAll('.vs-zeit, .vs-zeiten small'); if (z[0]) z[0].textContent = '0:08';
  };
  const setzeSpielen = (an) => {
    spielt = an;
    g.classList.toggle('vs-spielt', an);
    for (const k of g.querySelectorAll('.vs-knopf.rund[data-tat="spielen"]')) { k.innerHTML = an ? I.pause : I.play; k.setAttribute('aria-label', an ? 'Pause' : 'Abspielen'); }
    for (const k of g.querySelectorAll('.vs-knopf[data-start]')) { const s = k.querySelector('span'); k.firstElementChild.outerHTML = an ? I.pause : I.play; if (s) s.textContent = an ? 'Pause' : 'Jetzt hören'; }
    const mini = g.querySelector('.vs-mini'); if (mini && an) mini.hidden = false;
  };
  const reiter = (name) => {
    for (const t of g.querySelectorAll('[data-tafel]')) t.hidden = t.dataset.tafel !== name;
    for (const b of g.querySelectorAll('.vs-tabs [data-tab]')) b.classList.toggle('an', b.dataset.tab === name);
  };
  const umschalten = (b, an = b.getAttribute('aria-pressed') !== 'true') => { b.setAttribute('aria-pressed', String(an)); return an; };

  g.addEventListener('click', (e) => {
    const t = e.target.closest('[data-ziel], [data-tab], [data-ansicht], [data-lied], [data-tat]');
    if (!t || !g.contains(t)) return;
    if (t.dataset.ziel) {
      const rollt = g.querySelector('.vs-rollt'), ziel = g.querySelector(`[data-abschnitt="${t.dataset.ziel}"]`);
      rollt?.scrollTo({ top: ziel ? ziel.offsetTop - 8 : 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    if (t.dataset.tab) { reiter(t.dataset.tab); return; }
    if (t.dataset.ansicht) {
      for (const b of g.querySelectorAll('.vs-leiste [data-ansicht]')) b.classList.toggle('vs-an', b === t);
      g.querySelector('.vs-inhalt').innerHTML = programmAnsicht(t.dataset.ansicht);
      g.classList.remove('leiste-offen');
      const s = g.querySelector('[data-suche]'); if (s?.value) filtern(s.value);
      setzeSpielen(spielt);
      return;
    }
    if (t.dataset.lied) { setzeLied(t.dataset.lied, t.dataset.von); setzeSpielen(true); if (art === 'handy') reiter('Mediathek'); return; }
    const tat = t.dataset.tat;
    if (tat === 'spielen') {
      if (t.hasAttribute('data-start') && !spielt) { const a = neuheiten[nr]; setzeLied(a[1], a[2]); }
      setzeSpielen(!spielt);
    } else if (tat === 'vor' || tat === 'zurueck') {
      const a = neuheiten[(nr + (tat === 'vor' ? 1 : -1) + neuheiten.length) % neuheiten.length];
      setzeLied(a[1], a[2]); setzeSpielen(true);
    } else if (tat === 'spulen') {
      const r = t.getBoundingClientRect(), p = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      t.querySelector('i').style.width = (p * 100).toFixed(1) + '%';
      const s = Math.round(p * 228), z = g.querySelectorAll('.vs-zeit, .vs-zeiten small');
      if (z[0]) z[0].textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    } else if (tat === 'herz') {
      const an = umschalten(t);
      for (const h of g.querySelectorAll('[data-tat="herz"]')) h.setAttribute('aria-pressed', String(an));
    } else if (tat === 'zufall') umschalten(t);
    else if (tat === 'folgen') { const an = umschalten(t); t.textContent = an ? 'Folge ich' : 'Folgen'; }
    else if (tat === 'erinnern') { const an = umschalten(t); t.querySelector('span').textContent = an ? 'Erinnert' : 'Erinnern'; }
    else if (tat === 'anmelden') { const an = !t.classList.contains('an'); t.classList.toggle('an', an); t.textContent = an ? 'Angemeldet' : 'Anmelden'; }
    else if (tat === 'leiste') g.classList.toggle('leiste-offen');
    else if (tat === 'mehr') g.querySelector('.vs-handyblatt').hidden = false;
    else if (tat === 'blatt-zu') { g.querySelector('.vs-handyblatt').hidden = true; if (t.dataset.nach) reiter(t.dataset.nach); }
  });
  // Enter auf einer Zeile spielt sie, wie ein Klick
  g.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('li[data-lied]')) { e.preventDefault(); e.target.click(); } });
  const filtern = (wort) => {
    const w = wort.trim().toLowerCase();
    for (const li of g.querySelectorAll('li[data-lied], .vs-alben figure, .vs-sender > button')) {
      const text = li.textContent.toLowerCase() + ' ' + (li.querySelector('[data-von]')?.dataset.von ?? li.dataset.von ?? '').toLowerCase();
      li.hidden = !!w && !text.includes(w);
    }
    const treffer = g.querySelector('[data-treffer]');
    if (treffer) { treffer.hidden = !w; g.querySelector('.vs-arten').hidden = !!w; }
  };
  g.addEventListener('input', (e) => { if (e.target.matches('[data-suche]')) filtern(e.target.value); });
  setzeSpielen(spielt);
}

// Alle drei als ein Bild in zwei Anordnungen (Lage in vorschau.css), einpassen() nimmt die, die größer passt:
//   breit (1664 × 1336): Website über dem Programm (je 1000 × 620), das Handy daneben doppelt so groß, so hoch wie beide zusammen
//   hoch  (1000 × 1179): Website oben, darunter Programm und Handy gleich hoch (für die schmale Bühne neben dem Bauplan)
// Jedes Gerät ist ein Bild (inert); ein Knopf darüber öffnet es live.
export const FORMEN = { breit: [1664, 1336], hoch: [1000, 1179] };
const still = (html) => html.replace('<div class="vs-geraet', '<div inert class="vs-geraet');
const oeffnen = (art) => `<button type="button" class="vs-oeffnen" data-geraet="${art}" aria-label="${GERAETE[art]} live ansehen"><span>Ansehen</span></button>`;
export function familie() {
  return `<div class="vs-gruppe" data-b="1664" data-h="1336">
  <span class="vs-schild s-web">Website</span><div class="vs-ort o-web">${still(website())}${oeffnen('web')}</div>
  <span class="vs-schild s-prog">Programm</span><div class="vs-ort o-prog">${still(programm())}${oeffnen('prog')}</div>
  <span class="vs-schild s-handy">Handy-App</span><div class="vs-ort o-handy">${still(handy())}${oeffnen('handy')}</div>
</div>`;
}

// Jedes Bild ([data-b]) direkt in einer .vs-box so groß wie möglich einpassen: links oben, mit data-mitte="1" waagrecht in der Mitte.
// Eine Gruppe bekommt dabei die Anordnung, in der sie am größten wird. Gibt eine Funktion zum Aufräumen zurück; .passen(box) passt eine
// Box sofort neu ein (nach neuem Inhalt bei gleicher Größe), .beobachten(box) nimmt eine später gebaute Box dazu.
export function einpassen(wurzel) {
  const passen = (box) => {
    const g = box.firstElementChild;
    if (!g?.dataset.b) return;
    const w = box.clientWidth, hh = box.clientHeight;
    if (!w || !hh) return;
    if (g.classList.contains('vs-gruppe')) {
      const [form, [b, h]] = Object.entries(FORMEN).sort(([, [b1, h1]], [, [b2, h2]]) => Math.min(w / b2, hh / h2) - Math.min(w / b1, hh / h1))[0];
      g.classList.toggle('breit', form === 'breit'); g.classList.toggle('hoch', form === 'hoch');
      g.dataset.b = b; g.dataset.h = h;
    }
    const b = Number(g.dataset.b), h = Number(g.dataset.h);
    const s = Math.min(w / b, hh / h), x = box.dataset.mitte === '1' ? (w - b * s) / 2 : 0;
    g.style.transform = `translate(${x}px, 0) scale(${s})`;
  };
  const ro = new ResizeObserver((liste) => { for (const e of liste) passen(e.target); });
  const beobachten = (box) => { ro.observe(box); passen(box); };
  for (const box of wurzel.querySelectorAll('.vs-box')) beobachten(box);
  const aus = () => ro.disconnect();
  aus.passen = passen;
  aus.beobachten = beobachten;
  aus.lassen = (box) => { if (box) ro.unobserve(box); };
  return aus;
}
