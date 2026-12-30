// Bauplan einer Belegung: Mischen der Ebenen, DESIGN.md, tokens.css und der Name des Bildes, aus dem Katalog.
// Gemeinsam für die Oberfläche (public/bereiche/tokenwear.js) und die Befehlszeile (werkzeuge/tokenwear.mjs, Werkzeuge tokenwear_…): beide erzeugen
// denselben Text.
//
// k = { STILE, TOKENWEAR }: die Kataloge aus public/tokenwear/stile.js (window.STILE) und public/tokenwear/daten.js (window.TOKENWEAR).
// Belegung b = { skin, pose, ebenen: { farbe, schrift, form, oberflaeche, tiefe, komponente, raster, bewegung } }; eine Ebene ist null
// (kommt vom Skin) oder die Kennung eines anderen Stils (dessen Accessoire ersetzt genau die Tokens dieser Ebene).

export const GEPRUEFT = '11.12.2026';   // Tag, an dem die Quellen der Stile geprüft wurden (public/tokenwear/stile.js)

const ERSETZT = { farbe: 'die Farbe', schrift: 'die Schrift', form: 'die Form', oberflaeche: 'die Oberfläche', tiefe: 'die Tiefe',
  komponente: 'die Komponenten', raster: 'das Raster', bewegung: 'die Bewegung' };

export const kopie = (b) => ({ ...b, ebenen: { ...(b.ebenen ?? {}) } });
export const skinVon = (k, id) => k.TOKENWEAR.skins.find((s) => s.id === id);
export const quelle = (b, e) => b.ebenen?.[e.id] || b.skin;

// Leere Belegung eines Skins (alle Ebenen vom Skin)
export function belegung(k, skin, mix = {}, pose = 'gerade') {
  return { skin, pose, ebenen: Object.fromEntries(k.STILE.ebenen.map((e) => [e.id, mix[e.id] ?? null])) };
}

// Prüft eine Belegung gegen den Katalog; gibt eine bereinigte Kopie zurück oder wirft einen Fehler mit verständlichem Text
export function pruefen(k, b) {
  if (!b || typeof b !== 'object') throw new Error('Belegung fehlt');
  if (!skinVon(k, b.skin)) throw new Error(`Unbekannter Skin „${b.skin}“`);
  const pose = b.pose ?? 'gerade';
  if (!k.TOKENWEAR.posen.some((p) => p.id === pose)) throw new Error(`Unbekannte Pose „${pose}“`);
  const ebenen = {};
  for (const e of k.STILE.ebenen) {
    const w = b.ebenen?.[e.id] ?? null;
    if (w !== null && !k.STILE.stile[w]) throw new Error(`Unbekannter Stil „${w}“ für ${e.teil}`);
    ebenen[e.id] = w;
  }
  return { skin: b.skin, pose, ebenen };
}

export function mischEbenen(k, b) { return k.STILE.ebenen.filter((e) => b.ebenen?.[e.id] && b.ebenen[e.id] !== b.skin); }
export function stilIds(k, b) { return [...new Set([b.skin, ...k.STILE.ebenen.map((e) => quelle(b, e))])]; }

export function mischTokens(k, b) {
  const tokens = {};
  for (const e of k.STILE.ebenen) for (const v of e.vars) tokens[v] = k.STILE.stile[quelle(b, e)].tokens[v];
  return tokens;
}

export function mixZeile(k, b) {
  return ['Grundstil ' + skinVon(k, b.skin).name, ...mischEbenen(k, b).map((e) => e.name + ' aus ' + skinVon(k, quelle(b, e)).name)].join(' · ');
}

// Tokens an ein Element hängen. Manche Stile haben vier Ecken („8px 28px 8px 28px“); in min() und calc() wäre das ungültig und die Ecke 0,
// dafür steht --w-radius-einzel mit der ersten Ecke. Nur für die Anzeige, in tokens.css kommt es nicht vor.
export function anhaengen(el, tokens) {
  for (const [n, w] of Object.entries(tokens)) el.style.setProperty(n, w);
  const ecken = String(tokens['--w-radius'] ?? '').trim().split(/\s+/);
  if (ecken.length > 1) el.style.setProperty('--w-radius-einzel', ecken[0]); else el.style.removeProperty('--w-radius-einzel');
}

export function abschnitte(k, b) {
  const { ebenen, stile } = k.STILE, basis = skinVon(k, b.skin).name;
  return [
    { titel: 'Leitidee', id: b.skin, text: stile[b.skin].leitidee },
    ...ebenen.map((e) => {
      const id = quelle(b, e), stil = stile[id], gemischt = !!b.ebenen?.[e.id] && b.ebenen[e.id] !== b.skin;
      return {
        titel: e.name + ' · ' + (gemischt ? 'aus ' + skinVon(k, id).name : 'vom Skin') + ' (' + e.teil + ')',
        id, text: stil.regeln[e.id], tabelle: e.vars.map((v) => [v, stil.tokens[v]]),
        ersetzt: id === b.skin ? '' : 'Ersetzt ' + ERSETZT[e.id] + ' von ' + basis + '.',
      };
    }),
  ];
}

// DESIGN.md der Belegung; titel ist der Name der Garnitur (sonst der Mix)
export function markdown(k, b, titel) {
  const { stile } = k.STILE;
  const zeilen = ['# ' + (titel || mixZeile(k, b)), '', 'Mix: ' + mixZeile(k, b), ''];
  for (const a of abschnitte(k, b)) {
    zeilen.push('## ' + a.titel, '', a.text, '');
    if (a.tabelle) zeilen.push('| Name | Wert |', '| --- | --- |', ...a.tabelle.map(([n, w]) => '| `' + n + '` | `' + w + '` |'), '');
    if (a.ersetzt) zeilen.push(a.ersetzt, '');
  }
  zeilen.push('## Achtung', '', ...stilIds(k, b).map((id) => '- ' + skinVon(k, id).name + ': ' + stile[id].achtung), '', '## Quellen', '');
  for (const id of stilIds(k, b)) {
    zeilen.push('### ' + skinVon(k, id).name, '');
    const quellen = stile[id].quellen;
    zeilen.push(...quellen.map((q) => '- [' + q.titel + '](' + q.url + ') · ' + q.von + ' · geprüft am ' + GEPRUEFT));
    if (!quellen.length) zeilen.push('Eigener Entwurf.');
    zeilen.push('');
  }
  return zeilen.join('\n');
}

export function tokensCss(k, b) {
  return ':root {\n' + k.STILE.ebenen.map((e) => {
    const id = quelle(b, e);
    return '  /* ' + e.name + ' · ' + skinVon(k, id).name + ' */\n' + e.vars.map((v) => '  ' + v + ': ' + k.STILE.stile[id].tokens[v] + ';').join('\n');
  }).join('\n\n') + '\n}\n';
}

// Name des Bildes, das genau diese Belegung zeigt (ohne Endung): <skin> in der Grundstellung, sonst <skin>_<pose> (etwa brutalism_apose,
// swiss_zeigen), gemischt mix_<skin>_<ebene>-<stil>[_…][_<pose>]. Jede Pose außer „gerade“ hat ihren eigenen Namen (vorher nur die A-Pose:
// „Zeigt“ und „Sitzt“ galten als Grundstellung und hätten nie gerendert werden können, gefunden vom Server-Test, docs/BUGS.md).
export function bildId(k, b) {
  const mix = mischEbenen(k, b), pose = b.pose && b.pose !== 'gerade' ? '_' + b.pose : '';
  if (!mix.length) return b.skin + pose;
  return 'mix_' + b.skin + '_' + mix.map((e) => e.id + '-' + b.ebenen[e.id]).join('_') + pose;
}

// Welches Bild die Bühne zeigt: das genaue, wenn es vorhanden ist (Set der Bild-Kennungen), sonst der Skin in der Grundstellung mit fehlt = true
export function bildFuer(k, b, vorhanden) {
  const genau = bildId(k, b);
  if (vorhanden.has(genau)) return { datei: genau, fehlt: false };
  return { datei: vorhanden.has(b.skin) ? b.skin : 'rohling', fehlt: true, genau };
}
