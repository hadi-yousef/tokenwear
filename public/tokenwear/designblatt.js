// Designblatt einer Belegung im Bauplan: drei Seiten (Grundlagen, Beispiel-Elemente, Vorbilder), live aus dem Katalog und den Tokens der
// Belegung: keine Bilddatei, kein PDF, für jeden Skin und jede Mischung gleich. Die Proben stehen in den Tokens der Belegung (CSS-Variablen am
// Blatt), das Papier selbst bleibt ruhig (designblatt.css).
import * as BP from './bauplan.js';

export const SEITEN = ['Grundlagen', 'Bausteine', 'Achtung und Quellen'];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const schriftName = (font) => String(font).split(',').map((n) => n.trim().replaceAll('"', '')).find((n) => !n.startsWith('-')) || 'Systemschrift';

// Je Ebene die Werte, die man auf dem Blatt lesen will (die übrigen stehen im Bauplan unter DESIGN.md und Code)
const WERTE = {
  farbe: ['--w-grund', '--w-text', '--w-akzent'], schrift: ['--w-font', '--w-titel-gewicht'], form: ['--w-radius', '--w-kante'],
  oberflaeche: ['--w-flaeche', '--w-blur'], tiefe: ['--w-schatten'], komponente: ['--w-knopf-grund', '--w-knopf-radius'],
  raster: ['--w-spalten', '--w-abstand'], bewegung: ['--w-dauer', '--w-kurve'],
};
const NAMEN = { '--w-grund': 'Grund', '--w-text': 'Text', '--w-akzent': 'Akzent', '--w-font': 'Schrift', '--w-titel-gewicht': 'Gewicht', '--w-radius': 'Radius',
  '--w-kante': 'Kante', '--w-flaeche': 'Fläche', '--w-blur': 'Unschärfe', '--w-schatten': 'Schatten', '--w-knopf-grund': 'Knopf', '--w-knopf-radius': 'Knopfradius',
  '--w-spalten': 'Spalten', '--w-abstand': 'Abstand', '--w-dauer': 'Dauer', '--w-kurve': 'Kurve' };

function probe(ebene, tokens) {
  switch (ebene) {
    case 'farbe': return `<span class="db-farben">${[1, 2, 3, 4, 5].map((i) => `<i style="background:var(--w-p${i})"><small>${esc(tokens['--w-p' + i])}</small></i>`).join('')}</span>`;
    case 'schrift': return '<b class="db-aa">Aa</b><span class="db-satz">Neue Platten, jeden Freitag.</span>';
    case 'form': return '<i class="db-form"></i><i class="db-form klein"></i>';
    case 'oberflaeche': return '<i class="db-hinter"></i><i class="db-material"></i>';
    case 'tiefe': return '<i class="db-tiefe"></i>';
    case 'komponente': return '<span class="db-knopf">Abspielen</span><span class="db-knopf zweit">Pause</span>';
    case 'raster': return `<span class="db-raster">${'<i></i>'.repeat(Math.max(1, Math.min(16, Number(tokens['--w-spalten']) || 12)))}</span>`;
    default: return '<span class="db-spur"><i></i></span>';
  }
}

function kopf(k, b, nr, titel) {
  const s = BP.skinVon(k, b.skin), fam = (k.TOKENWEAR.familien.find((f) => f.id === s.familie) || {}).name;
  const meta = [s.familie ? `${fam} · ${s.jahr}` : 'Grundform', BP.mischEbenen(k, b).length ? BP.mixZeile(k, b) : 'ohne Mischung'];
  return `<header class="db-kopf">
    <p class="db-zeile"><span>Designblatt${titel ? ' · ' + esc(titel) : ''}</span><span>${SEITEN[nr]} · ${nr + 1} von ${SEITEN.length}</span></p>
    <h2 class="db-name">${esc(s.name)}</h2>
    <p class="db-meta">${meta.map(esc).join(' · ')}</p>
  </header>`;
}
const fuss = `<footer class="db-fuss">Live aus den Tokens der Belegung erzeugt, ohne Bilddateien · Quellen geprüft am ${BP.GEPRUEFT}</footer>`;

function grundlagen(k, b) {
  const { ebenen, stile } = k.STILE;
  const karten = ebenen.map((e) => {
    const id = BP.quelle(b, e), s = stile[id], von = b.ebenen?.[e.id] && b.ebenen[e.id] !== b.skin ? 'aus ' + BP.skinVon(k, id).name : 'vom Skin';
    const werte = WERTE[e.id].map((v) => {
      const w = v === '--w-font' ? schriftName(s.tokens[v]) : s.tokens[v];
      return `<span title="${esc(v)}: ${esc(s.tokens[v])}"><small>${NAMEN[v]}</small>${esc(w)}</span>`;
    }).join('');
    return `<section class="db-ebene">
      <div class="db-probe" data-ebene="${e.id}">${probe(e.id, s.tokens)}</div>
      <h3>${esc(e.name)} <small>${esc(von)} · ${esc(e.teil)}</small></h3>
      <p>${esc(s.regeln[e.id])}</p>
      <div class="db-werte">${werte}</div>
    </section>`;
  }).join('');
  return `<p class="db-leitidee">${esc(stile[b.skin].leitidee)}</p><div class="db-ebenen">${karten}</div>`;
}

function bausteine() {
  const teile = [
    ['Navigation', '<nav class="db-nav db-flaeche"><b class="db-titel">Rille</b><span>Neu</span><span>Künstler</span><span class="db-knopf klein">Anmelden</span></nav>'],
    ['Knöpfe', '<span class="db-reihe"><span class="db-knopf">Abspielen</span><span class="db-knopf zweit">Später</span><span class="db-knopf aus">Gesperrt</span></span>'],
    ['Eingabe', '<label class="db-feld"><small>Suchen</small><span class="db-eingabe db-flaeche">Nachtzug<i></i></span><small>3 Treffer</small></label>'],
    ['Schalter und Regler', '<span class="db-bedien"><i class="db-kipp"></i><span class="db-regler"><i></i></span><span class="db-segment"><b>Tag</b><span>Woche</span><span>Monat</span></span></span>'],
    ['Karte', '<article class="db-karte db-flaeche"><i class="db-cover"></i><b class="db-titel">Live am Freitag</b><span>Konzert im Radio, ab 20 Uhr.</span></article>'],
    ['Liste', '<ol class="db-liste db-flaeche"><li><span>1</span><b>Abfahrt</b><span>3:12</span></li><li class="an"><span>2</span><b>Nachtzug</b><span>3:48</span></li><li><span>3</span><b>Licht aus</b><span>2:57</span></li></ol>'],
    ['Meldung', '<div class="db-meldung db-flaeche"><b>Gesichert</b><span>Die Garnitur ist gesichert.</span><span class="db-reihe"><span class="db-knopf zweit klein">Rückgängig</span><span class="db-knopf klein">OK</span></span></div>'],
    ['Reiter', '<nav class="db-reiter db-flaeche"><span>Start</span><span>Suchen</span><b>Mediathek</b></nav>'],
  ];
  return `<div class="db-bausteine">${teile.map(([n, h]) => `<figure class="db-baustein"><div class="db-buehne">${h}</div><figcaption>${n}</figcaption></figure>`).join('')}</div>`;
}

function achtungQuellen(k, b) {
  const { ebenen, stile } = k.STILE, ids = BP.stilIds(k, b);
  const achtung = ids.map((id) => `<p><b>${esc(BP.skinVon(k, id).name)}</b> ${esc(stile[id].achtung)}</p>`).join('');
  const teile = ebenen.map((e) => { const id = BP.quelle(b, e); return `<tr><td>${esc(e.name)}</td><td>${esc(e.teil)}</td><td><i class="db-punkt" style="background:${esc(BP.skinVon(k, id).farbe)}"></i>${esc(BP.skinVon(k, id).name)}</td></tr>`; }).join('');
  const quellen = ids.map((id) => {
    const q = stile[id].quellen;
    return `<section><h4>${esc(BP.skinVon(k, id).name)}</h4>${q.length ? `<ul>${q.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.titel)}</a><small>${esc(x.von)}</small></li>`).join('')}</ul>` : '<p>Eigener Entwurf, ohne Vorbild.</p>'}</section>`;
  }).join('');
  return `<div class="db-spalten">
    <section class="db-achtung"><h3>Achtung</h3>${achtung}</section>
    <section><h3>Zusammensetzung</h3><table class="db-tabelle"><thead><tr><th>Ebene</th><th>Am Avatar</th><th>Stil</th></tr></thead><tbody>${teile}</tbody></table></section>
  </div>
  <section class="db-quellen"><h3>Quellen</h3><div>${quellen}</div></section>`;
}

// Eine Seite (nr 0 bis 2) als HTML. titel: Name der Garnitur oder leer
export function seite(k, b, nr, titel = '') {
  const inhalt = nr === 1 ? bausteine() : nr === 2 ? achtungQuellen(k, b) : grundlagen(k, b);
  return `<article class="db-seite" data-seite="${nr + 1}">${kopf(k, b, nr, titel)}${inhalt}${fuss}</article>`;
}

// Tokens und Oberfläche an das Blatt hängen (wie die Bühne: Glas braucht Farbe dahinter, Leder hellen Text)
export function blattVorbereiten(el, k, b) {
  for (const [n, w] of Object.entries(BP.mischTokens(k, b))) el.style.setProperty(n, w);
  el.dataset.oberflaecheQuelle = BP.quelle(b, k.STILE.ebenen.find((e) => e.id === 'oberflaeche'));
}
