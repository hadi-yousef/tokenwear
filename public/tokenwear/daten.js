// Katalog der Figur: Skins, Posen, Ebenen und Familien. Skins, Jahre und Familien sind echte Stil-Epochen; Renderzeiten sind gemessen,
// wo keine Messung vorliegt, steht null („nicht gemessen“). Garnituren und Uhrzeiten sind Beispieldaten.
window.TOKENWEAR = {
  familien: [
    { id: 'laut', name: 'Laut', text: 'Harte Kanten, kräftige Farben' },
    { id: 'flach', name: 'Flach', text: 'Raster, Flächen, keine Tiefe' },
    { id: 'tiefe', name: 'Tiefe', text: 'Material, Schatten, Haptik' },
    { id: 'glas', name: 'Glas', text: 'Durchsicht, Unschärfe, Licht' },
  ],
  skins: [
    { id: 'rohling', name: 'Rohling', jahr: null, familie: null, farbe: '#d9d7d1', kurz: 'Die gesichtslose Grundform. Jeder Skin entsteht aus ihr.', requisit: null, sek: null, seed: null, posen: ['gerade', 'apose', 'zeigen', 'sitzen'] },
    { id: 'brutalism', name: 'Neo-Brutalism', jahr: 2022, familie: 'laut', farbe: '#ffe500', kurz: 'Schwarze Kanten, harte Schatten, Signalgelb.', requisit: 'knopf', sek: 39.2, seed: 508112, posen: ['gerade', 'apose', 'zeigen', 'sitzen'] },
    { id: 'memphis', name: 'Memphis', jahr: 1985, familie: 'laut', farbe: '#ff5fa2', kurz: 'Schnörkel, Konfetti, Zickzack in Pink und Türkis.', requisit: 'schnoerkel', sek: 50.0, seed: 508207, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'aqua', name: 'Aqua / Y2K', jahr: 2001, familie: 'laut', farbe: '#2f9be8', kurz: 'Glänzendes Gel, Nadelstreifen, Chrom.', requisit: 'pille', sek: 50.0, seed: 508206, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'artdeco', name: 'Art Deco', jahr: 1925, familie: 'laut', farbe: '#d4af37', kurz: 'Gold auf Schwarz und Creme, Fächer und strenge Symmetrie.', requisit: 'faecher', sek: null, seed: 515001, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'cyberpunk', name: 'Cyberpunk', jahr: 1984, familie: 'laut', farbe: '#ff2a85', kurz: 'Fast Schwarz, Neon-Magenta und Cyan mit Leuchten.', requisit: 'leuchtstab', sek: null, seed: 515001, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'pixel', name: 'Pixel / 8-Bit', jahr: 1985, familie: 'laut', farbe: '#d0004d', kurz: 'Grobe Pixelkanten, Stufen-Schatten, kleine Spielpalette.', requisit: 'pixelherz', sek: null, seed: 515102, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'artnouveau', name: 'Art Nouveau', jahr: 1895, familie: 'laut', farbe: '#4d7058', kurz: 'Peitschenschlag-Linien, Pflanzenornament, Salbeigrün, Gold und Pflaume.', requisit: 'lilie', sek: null, seed: 516001, posen: ['gerade', 'zeigen', 'sitzen'], neu: true },
    { id: 'constructivism', name: 'Constructivism', jahr: 1915, familie: 'laut', farbe: '#c41e14', kurz: 'Rot, Schwarz und Papier-Creme, Diagonalen und kräftige Balken.', requisit: 'megafon', sek: null, seed: 516003, posen: ['gerade', 'zeigen', 'sitzen'], neu: true },
    { id: 'popart', name: 'Pop Art', jahr: 1958, familie: 'laut', farbe: '#ffd800', kurz: 'Ben-Day-Rasterpunkte, dicke schwarze Konturen und Primärfarben.', requisit: 'sprechblase', sek: null, seed: 516001, posen: ['gerade', 'zeigen', 'sitzen'], neu: true },
    { id: 'swiss', name: 'Swiss / Bauhaus', jahr: 1957, familie: 'flach', farbe: '#e2231a', kurz: 'Raster, Schwarz, Weiß und ein Rot.', requisit: 'rasterkarte', sek: null, seed: 508102, posen: ['gerade', 'apose', 'zeigen', 'sitzen'] },
    { id: 'flat', name: 'Flat Design', jahr: 2013, familie: 'flach', farbe: '#1abc9c', kurz: 'Volle Farbflächen, lange flache Schatten.', requisit: 'abzeichen', sek: 50.2, seed: 508204, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'material', name: 'Material', jahr: 2014, familie: 'flach', farbe: '#3f51b5', kurz: 'Papierlagen mit Höhe, ein runder Hauptknopf.', requisit: 'fab', sek: 50.0, seed: 508205, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'bento', name: 'Bento', jahr: 2023, familie: 'flach', farbe: '#e9e4dc', kurz: 'Kacheln im Raster, eine davon orange.', requisit: 'kachel', sek: 50.5, seed: 508209, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'editorial', name: 'Editorial', jahr: 1934, familie: 'flach', farbe: '#9e2a2b', kurz: 'Große Serifentitel, warmes Papier, feine Linien und Spalten.', requisit: 'zeitung', sek: null, seed: 515001, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'terminal', name: 'Terminal', jahr: 1978, familie: 'flach', farbe: '#33ff66', kurz: 'Phosphorgrün auf Schwarz, Monospace, Rahmen aus Linien.', requisit: 'tastatur', sek: null, seed: 515102, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'japandi', name: 'Japandi', jahr: 2016, familie: 'flach', farbe: '#b69b7d', kurz: 'Erdtöne, Leinen und Holz, viel Raum, ruhige Schrift.', requisit: 'teeschale', sek: null, seed: 515004, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'midcentury', name: 'Mid-Century Modern', jahr: 1945, familie: 'flach', farbe: '#0f6466', kurz: 'Petrol, Senfgelb, Orange, Nussholz, Atom- und Bumerang-Formen.', requisit: 'schallplatte', sek: null, seed: 516003, posen: ['gerade', 'zeigen', 'sitzen'], neu: true },
    { id: 'blueprint', name: 'Blueprint', jahr: 1842, familie: 'flach', farbe: '#0f3b6e', kurz: 'Blaupausen-Blau, weiße Haarlinien, Raster und technische Schrift.', requisit: 'zirkel', sek: null, seed: 516003, posen: ['gerade', 'zeigen', 'sitzen'], neu: true },
    { id: 'risograph', name: 'Risograph', jahr: 1980, familie: 'flach', farbe: '#e02473', kurz: 'Leuchtpink, Kobaltblau und Gelb mit Korn und Druckversatz.', requisit: 'farbwalze', sek: null, seed: 516003, posen: ['gerade', 'zeigen', 'sitzen'], neu: true },
    { id: 'skeuomorphism', name: 'Skeuomorphism', jahr: 2010, familie: 'tiefe', farbe: '#7a4a25', kurz: 'Leder mit Naht, gebürstetes Metall, Papier.', requisit: 'notizblock', sek: 50.4, seed: 508203, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'neumorphism', name: 'Neumorphism', jahr: 2020, familie: 'tiefe', farbe: '#e0e5ec', kurz: 'Weich gedrückt und weich gehoben, nur Grau.', requisit: 'drehknopf', sek: 50.3, seed: 508202, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'claymorphism', name: 'Claymorphism', jahr: 2022, familie: 'tiefe', farbe: '#ffcfb3', kurz: 'Aufgeblasene Pastellformen wie aus Knete.', requisit: 'knetknopf', sek: 50.1, seed: 508208, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'retro', name: 'Retro-Desktop', jahr: 1995, familie: 'tiefe', farbe: '#c0c0c0', kurz: 'Grau mit 3D-Fasen, blaue Titelleiste, klare Systemschrift.', requisit: 'diskette', sek: null, seed: 515102, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'skizze', name: 'Skizze', jahr: 2020, familie: 'tiefe', farbe: '#ffe66d', kurz: 'Bleistiftlinien, Schraffur, Zeichenpapier und Handschrift.', requisit: 'bleistift', sek: null, seed: 515104, posen: ['gerade', 'zeigen', 'sitzen'] },
    { id: 'steampunk', name: 'Steampunk', jahr: 1987, familie: 'tiefe', farbe: '#dfa949', kurz: 'Messing, Kupfer, dunkles Leder, Nieten und warmes Sepia.', requisit: 'zahnrad', sek: null, seed: 516001, posen: ['gerade', 'zeigen', 'sitzen'], neu: true },
    { id: 'grunge', name: 'Grunge', jahr: 1992, familie: 'tiefe', farbe: '#9a2e19', kurz: 'Kopierer-Textur, Klebeband, Schwarz, Rost und Senf – gut lesbar.', requisit: 'kassette', sek: null, seed: 516003, posen: ['gerade', 'zeigen', 'sitzen'], neu: true },
    { id: 'glassmorphism', name: 'Glassmorphism', jahr: 2021, familie: 'glas', farbe: '#c7b5f4', kurz: 'Milchglas über bunten, unscharfen Flecken.', requisit: 'glaskarte', sek: 53.6, seed: 508201, posen: ['gerade', 'zeigen', 'sitzen'], blatt: 'Blatt Nr. 01' },
    { id: 'liquid', name: 'Liquid Glass', jahr: 2025, familie: 'glas', farbe: '#bfe2f2', kurz: 'Flüssiges Glas mit Lichtbrechung am Rand.', requisit: null, sek: null, seed: 508103, posen: ['gerade', 'zeigen', 'sitzen'] },
  ],
  // Fächer der Belegung
  faecher: [
    { id: 'skin', name: 'Skin', taste: '1' },
    { id: 'gesicht', name: 'Gesicht', taste: '2' },
    { id: 'pose', name: 'Pose', taste: '3' },
    { id: 'requisit', name: 'Requisit', taste: '4' },
    { id: 'buehne', name: 'Bühne', taste: '5' },
    { id: 'ausgabe', name: 'Ausgabe', taste: '6' },
  ],
  gesichter: [
    { id: 'stil', name: 'Stilgesicht', text: 'kommt mit dem Skin' },
    { id: 'ohne', name: 'Ohne Gesicht', text: 'wie der Rohling', bild: 'rohling' },
    { id: 'wach', name: 'Wach & klar', text: 'Test vom 11.12.', bild: 'gesicht-wach' },
    { id: 'punkt', name: 'Minimal-Punkt', text: 'Test vom 11.12.', bild: 'gesicht-punkt' },
    { id: 'scharf', name: 'Scharf & grafisch', text: 'Test vom 11.12.', bild: 'gesicht-scharf' },
  ],
  posen: [
    { id: 'gerade', name: 'Gerade', text: 'Grundstellung' },
    { id: 'apose', name: 'A-Pose', text: 'Arme leicht ab' },
    { id: 'zeigen', name: 'Zeigt', text: 'Arm zur Seite' },
    { id: 'sitzen', name: 'Sitzt', text: 'auf dem Würfel' },
  ],
  requisiten: [
    { id: 'stil', name: 'Vom Skin', text: 'was der Skin mitbringt' },
    { id: 'keins', name: 'Keins', text: 'Hände frei' },
    { id: 'blatt', name: 'Design-Blatt', text: 'hält das Blatt', fehlt: true },
    { id: 'stift', name: 'Stift', text: 'zeichnet', fehlt: true },
  ],
  buehnen: [
    { id: 'stil', name: 'Stilfarbe', text: 'Farbe des Skins' },
    { id: 'weiss', name: 'Weiß', text: 'für den Druck' },
    { id: 'raster', name: 'Raster', text: 'Zeichenpapier' },
    { id: 'nacht', name: 'Nacht', text: 'dunkle Bühne' },
  ],
  ausgaben: [
    { id: 'a4', name: 'Design-Blatt A4', text: 'Hochformat, 300 dpi' },
    { id: 'icon', name: 'App-Icon', text: '1024 × 1024' },
    { id: 'folie', name: 'Folie 16:9', text: 'Präsentation' },
  ],
  // Beispiel-Garnituren (gespeicherte Belegungen)
  garnituren: [
    { id: 'g1', name: 'Blatt 01 · Glassmorphism', belegung: { skin: 'glassmorphism', gesicht: 'stil', pose: 'gerade', requisit: 'stil', buehne: 'weiss', ausgabe: 'a4' }, zeit: '03:13' },
    { id: 'g2', name: 'Blatt 02 · Neo-Brutalism', belegung: { skin: 'brutalism', gesicht: 'stil', pose: 'gerade', requisit: 'stil', buehne: 'stil', ausgabe: 'a4' }, zeit: 'jetzt' },
    { id: 'g3', name: 'Icon-Serie · Liquid Glass', belegung: { skin: 'liquid', gesicht: 'stil', pose: 'gerade', requisit: 'keins', buehne: 'stil', ausgabe: 'icon' }, zeit: 'gestern' },
  ],
};

// A lädt den Stilkatalog vor diesen Daten. B und C nutzen weiterhin ihre ursprünglichen Fächer.
if (window.STILE) {
  const ebenen = window.STILE.ebenen;
  window.TOKENWEAR.faecher = [
    { id: 'skin', name: 'Skin', taste: '1' },
    ...ebenen.map((e, i) => ({ id: e.id, name: e.teil, taste: String(i + 2) })),
  ];
  const belegung = (skin, mix = {}) => ({
    skin, pose: 'gerade', ebenen: Object.fromEntries(ebenen.map(e => [e.id, mix[e.id] ?? null])),
  });
  window.TOKENWEAR.garnituren = [
    ...window.TOKENWEAR.garnituren.map(g => ({ ...g, belegung: belegung(g.belegung.skin) })),
    { id: 'g4', name: 'Blatt 03 · Glas-Brutalism', belegung: belegung('brutalism', { oberflaeche: 'glassmorphism' }), zeit: 'Beispiel' },
    { id: 'g5', name: 'Plakat · Swiss im Memphis-Lack', belegung: belegung('swiss', { farbe: 'memphis' }), zeit: 'Beispiel' },
  ];
}
