// Backend der Skins: je Stil Tokens, Leitidee, Regeln je Ebene, Warnung und geprüfte Quellen.
// Jede Ebene ist ein Accessoire am Avatar. Der Skin gibt alle Ebenen vor, ein Accessoire aus einem anderen Stil
// ersetzt genau die Tokens seiner Ebene. Daraus entstehen Stilwelt (Bühne), DESIGN.md und tokens.css.
// Quellen am 11.12.2026 geprüft: Antwort 200 und passender Seitentitel (hype4.academy heißt jetzt „SquarePlanet“).
window.STILE = {
  ebenen: [
    { id: 'farbe', name: 'Farbe', teil: 'Lackierung', am: 'Muster und Farben der Kleidung',
      vars: ['--w-grund', '--w-text', '--w-akzent', '--w-p1', '--w-p2', '--w-p3', '--w-p4', '--w-p5'] },
    { id: 'schrift', name: 'Schrift', teil: 'Aufdruck', am: 'Schrift auf Shirt und Kappe',
      vars: ['--w-font', '--w-titel-gewicht', '--w-titel-transform', '--w-titel-sperrung', '--w-text-schatten'] },
    { id: 'form', name: 'Form', teil: 'Brille', am: 'Gestell: Ecken, Kanten, Linien',
      vars: ['--w-radius', '--w-kante', '--w-kantenfarbe'] },
    { id: 'oberflaeche', name: 'Oberfläche', teil: 'Jacke', am: 'Material der Flächen',
      vars: ['--w-flaeche', '--w-blur', '--w-textur'] },
    { id: 'tiefe', name: 'Tiefe', teil: 'Schuhe', am: 'Schatten und Höhe',
      vars: ['--w-schatten'] },
    { id: 'komponente', name: 'Komponenten', teil: 'Werkzeug', am: 'Knopf und Regler in der Hand',
      vars: ['--w-knopf-grund', '--w-knopf-text', '--w-knopf-radius', '--w-knopf-schatten', '--w-knopf-kante', '--w-knopf-transform'] },
    { id: 'raster', name: 'Raster', teil: 'Rucksack', am: 'Aufbau und Abstände',
      vars: ['--w-spalten', '--w-abstand', '--w-rasterlinie'] },
    { id: 'bewegung', name: 'Bewegung', teil: 'Spur', am: 'Tempo und Kurve',
      vars: ['--w-dauer', '--w-kurve'] },
  ],

  stile: {
    rohling: {
      leitidee: 'Die Grundform ohne Stil: Konstruktionsblatt, Hilfslinien, nichts entschieden.',
      tokens: {
        '--w-grund': '#f4f3ef', '--w-text': '#1d1d1f', '--w-akzent': '#8e8e93', '--w-p1': '#1d1d1f', '--w-p2': '#6e6e73', '--w-p3': '#aeaeb2', '--w-p4': '#d9d7d1', '--w-p5': '#ffffff',
        '--w-font': '-apple-system, "SF Pro Text", system-ui, sans-serif', '--w-titel-gewicht': '600', '--w-titel-transform': 'none', '--w-titel-sperrung': '-0.01em', '--w-text-schatten': 'none',
        '--w-radius': '6px', '--w-kante': '1px', '--w-kantenfarbe': 'rgba(0,0,0,.28)',
        '--w-flaeche': '#ffffff', '--w-blur': '0px', '--w-textur': 'none',
        '--w-schatten': 'none',
        '--w-knopf-grund': '#1d1d1f', '--w-knopf-text': '#ffffff', '--w-knopf-radius': '6px', '--w-knopf-schatten': 'none', '--w-knopf-kante': '0px solid transparent', '--w-knopf-transform': 'none',
        '--w-spalten': '12', '--w-abstand': '8px', '--w-rasterlinie': 'rgba(0,0,0,.07)',
        '--w-dauer': '200ms', '--w-kurve': 'ease',
      },
      regeln: {
        farbe: 'Nur Graustufen, damit jede Ebene später sichtbar wird.', schrift: 'Systemschrift, nichts betont.', form: 'Dünne Hilfslinien, kleine Radien.', oberflaeche: 'Weißes Papier.',
        tiefe: 'Keine Schatten.', komponente: 'Ein schlichter dunkler Knopf.', raster: '12 Spalten als Hilfslinien.', bewegung: 'Kurz und neutral.',
      },
      achtung: 'Der Rohling ist kein Stil. Er zeigt nur, wo die Ebenen sitzen.',
      quellen: [],
    },

    brutalism: {
      leitidee: 'Ehrlich und laut: harte schwarze Kanten, Versatz-Schatten ohne Unschärfe, Signalfarben auf hellem Grund.',
      tokens: {
        '--w-grund': '#f4f4f0', '--w-text': '#000000', '--w-akzent': '#ff90e8', '--w-p1': '#000000', '--w-p2': '#ffe500', '--w-p3': '#ff90e8', '--w-p4': '#23a094', '--w-p5': '#f4f4f0',
        '--w-font': '"Arial Black", "Helvetica Neue", Arial, sans-serif', '--w-titel-gewicht': '900', '--w-titel-transform': 'uppercase', '--w-titel-sperrung': '-0.02em', '--w-text-schatten': 'none',
        '--w-radius': '4px', '--w-kante': '3px', '--w-kantenfarbe': '#000000',
        '--w-flaeche': '#ffffff', '--w-blur': '0px', '--w-textur': 'none',
        '--w-schatten': '6px 6px 0 #000000',
        '--w-knopf-grund': '#ffe500', '--w-knopf-text': '#000000', '--w-knopf-radius': '4px', '--w-knopf-schatten': '4px 4px 0 #000000', '--w-knopf-kante': '3px solid #000000', '--w-knopf-transform': 'uppercase',
        '--w-spalten': '6', '--w-abstand': '16px', '--w-rasterlinie': 'rgba(0,0,0,.16)',
        '--w-dauer': '90ms', '--w-kurve': 'linear',
      },
      regeln: {
        farbe: 'Wenige satte Farben (Gelb, Pink, Grün) auf Off-White, Schwarz für alles Tragende.', schrift: 'Fette Grotesk, gern in Großbuchstaben, eng gesetzt.',
        form: 'Kanten 2 bis 4 px schwarz, kleine oder keine Radien.', oberflaeche: 'Flache, deckende Flächen, keine Transparenz.',
        tiefe: 'Versatz-Schatten 4 bis 8 px, ohne Unschärfe, immer schwarz.', komponente: 'Knopf sinkt beim Drücken in seinen Schatten (Versatz auf 0).',
        raster: 'Grobes Raster, große Abstände, Kästen dürfen sich überlappen.', bewegung: 'Kurz und hart, kein Federn.',
      },
      achtung: 'Viel Schwarz und Signalfarbe ermüdet. Für lange Texte ruhige Flächen lassen.',
      quellen: [
        { titel: 'Neobrutalism: Definition and Best Practices', von: 'Nielsen Norman Group', url: 'https://www.nngroup.com/articles/neobrutalism/' },
        { titel: 'Neubrutalism is taking over the web', von: 'Michal Malewicz, SquarePlanet (hype4.academy)', url: 'https://hype4.academy/articles/design/neubrutalism-is-taking-over-web' },
      ],
    },

    memphis: {
      leitidee: 'Spiel statt Ordnung: Muster, Schnörkel und geometrische Formen in kräftigen Pastellfarben, bewusst gegen die Regeln.',
      tokens: {
        '--w-grund': '#fff1f6', '--w-text': '#111111', '--w-akzent': '#00b3a4', '--w-p1': '#ff5fa2', '--w-p2': '#00b3a4', '--w-p3': '#ffd23f', '--w-p4': '#3d5afe', '--w-p5': '#111111',
        '--w-font': 'Futura, "Avenir Next", "Century Gothic", sans-serif', '--w-titel-gewicht': '800', '--w-titel-transform': 'none', '--w-titel-sperrung': '0', '--w-text-schatten': '3px 3px 0 #ffd23f',
        '--w-radius': '0px', '--w-kante': '3px', '--w-kantenfarbe': '#111111',
        '--w-flaeche': '#ffffff', '--w-blur': '0px', '--w-textur': 'radial-gradient(#111 1.4px, transparent 1.6px) 0 0 / 14px 14px',
        '--w-schatten': '8px 8px 0 #00b3a4',
        '--w-knopf-grund': '#ffd23f', '--w-knopf-text': '#111111', '--w-knopf-radius': '999px', '--w-knopf-schatten': '4px 4px 0 #111111', '--w-knopf-kante': '3px solid #111111', '--w-knopf-transform': 'none',
        '--w-spalten': '5', '--w-abstand': '20px', '--w-rasterlinie': 'rgba(17,17,17,.10)',
        '--w-dauer': '320ms', '--w-kurve': 'cubic-bezier(.34,1.56,.64,1)',
      },
      regeln: {
        farbe: 'Pink, Türkis, Gelb und Blau gleichberechtigt, Schwarz für Muster.', schrift: 'Geometrische Grotesk, gern mit farbigem Versatz.',
        form: 'Gemischte Grundformen: Kreis, Dreieck, Zickzack, Schnörkel.', oberflaeche: 'Flächen mit Punkt- und Strichmustern.',
        tiefe: 'Farbige Versatz-Schatten statt grauer Unschärfe.', komponente: 'Pillen-Knöpfe mit schwarzem Rand.',
        raster: 'Locker gesetzt, Elemente dürfen kippen.', bewegung: 'Federnd und verspielt.',
      },
      achtung: 'Muster unter Text machen ihn schwer lesbar. Text immer auf ruhiger Fläche.',
      quellen: [
        { titel: 'Memphis Group', von: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Memphis_Group' },
      ],
    },

    aqua: {
      leitidee: 'Glänzendes Gel und Nadelstreifen: Knöpfe wie Bonbons, Chrom und Licht von oben (Mac OS X ab 2001).',
      tokens: {
        '--w-grund': '#e9eef4', '--w-text': '#111111', '--w-akzent': '#3b8fe0', '--w-p1': '#3b8fe0', '--w-p2': '#7cc4fa', '--w-p3': '#d6e2ef', '--w-p4': '#8a99a8', '--w-p5': '#ffffff',
        '--w-font': '"Lucida Grande", "Helvetica Neue", sans-serif', '--w-titel-gewicht': '700', '--w-titel-transform': 'none', '--w-titel-sperrung': '0', '--w-text-schatten': '0 1px 0 rgba(255,255,255,.8)',
        '--w-radius': '10px', '--w-kante': '1px', '--w-kantenfarbe': '#7d8ea3',
        '--w-flaeche': 'linear-gradient(#fdfdfd, #e3e8ee)', '--w-blur': '0px', '--w-textur': 'repeating-linear-gradient(0deg, rgba(255,255,255,.55) 0 1px, transparent 1px 4px)',
        '--w-schatten': '0 4px 10px rgba(0,40,90,.30)',
        '--w-knopf-grund': 'linear-gradient(#bfe4ff, #3b8fe0 55%, #2a78c8)', '--w-knopf-text': '#0b2540', '--w-knopf-radius': '999px', '--w-knopf-schatten': '0 3px 6px rgba(0,40,90,.35), inset 0 1px 0 rgba(255,255,255,.85)', '--w-knopf-kante': '1px solid #2a6db0', '--w-knopf-transform': 'none',
        '--w-spalten': '4', '--w-abstand': '12px', '--w-rasterlinie': 'rgba(60,90,120,.10)',
        '--w-dauer': '420ms', '--w-kurve': 'ease-in-out',
      },
      regeln: {
        farbe: 'Aqua-Blau als einziger kräftiger Ton, sonst Grau und Weiß.', schrift: 'Lucida Grande, kleine Größen, heller Präge-Schatten.',
        form: 'Runde Pillen für Knöpfe, mittlere Radien für Fenster.', oberflaeche: 'Nadelstreifen und gebürstetes Metall, Plastik mit Glanz.',
        tiefe: 'Weiche Schatten, Licht immer von oben.', komponente: 'Gel-Knopf mit Glanzkante oben und satter Farbe unten.',
        raster: 'Dichtes Fenster-Raster, kleine Abstände.', bewegung: 'Weich, das Pulsieren des Standardknopfs.',
      },
      achtung: 'Viel Glanz lenkt ab. Nur der wichtigste Knopf darf glänzen.',
      quellen: [
        { titel: 'Aqua (user interface)', von: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Aqua_(user_interface)' },
      ],
    },

    swiss: {
      leitidee: 'Ordnung durch Raster und Schrift: Grotesk, Weißraum, Schwarz, Weiß und ein Rot (Internationaler Typografischer Stil, ab den 1950ern).',
      tokens: {
        '--w-grund': '#f5f5f0', '--w-text': '#111111', '--w-akzent': '#e2231a', '--w-p1': '#e2231a', '--w-p2': '#111111', '--w-p3': '#ffffff', '--w-p4': '#bdbdbd', '--w-p5': '#f5f5f0',
        '--w-font': '"Helvetica Neue", Helvetica, Arial, sans-serif', '--w-titel-gewicht': '700', '--w-titel-transform': 'none', '--w-titel-sperrung': '-0.035em', '--w-text-schatten': 'none',
        '--w-radius': '0px', '--w-kante': '0px', '--w-kantenfarbe': '#111111',
        '--w-flaeche': '#ffffff', '--w-blur': '0px', '--w-textur': 'none',
        '--w-schatten': 'none',
        '--w-knopf-grund': '#111111', '--w-knopf-text': '#ffffff', '--w-knopf-radius': '0px', '--w-knopf-schatten': 'none', '--w-knopf-kante': '0px solid transparent', '--w-knopf-transform': 'none',
        '--w-spalten': '12', '--w-abstand': '8px', '--w-rasterlinie': 'rgba(226,35,26,.22)',
        '--w-dauer': '180ms', '--w-kurve': 'linear',
      },
      regeln: {
        farbe: 'Schwarz und Weiß tragen, Rot nur als Signal.', schrift: 'Helvetica, linksbündig, Flattersatz, große Größensprünge.',
        form: 'Rechte Winkel, keine Radien, Linien als Ordnung.', oberflaeche: 'Papierweiß, keine Effekte.',
        tiefe: 'Keine Schatten, Ebenen nur durch Größe und Weißraum.', komponente: 'Schwarzer Block mit weißer Schrift.',
        raster: 'Strenges 12-Spalten-Raster, alles rastet ein.', bewegung: 'Sachlich und linear.',
      },
      achtung: 'Ohne Raster wirkt der Stil leer. Das Raster muss man spüren, auch wenn man es nicht sieht.',
      quellen: [
        { titel: 'International Typographic Style', von: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/International_Typographic_Style' },
        { titel: 'Bauhaus', von: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Bauhaus' },
      ],
    },

    flat: {
      leitidee: 'Nur Fläche: volle Farben, keine Verläufe, keine Texturen, Symbole mit langem flachem Schatten (iOS 7, Metro, ab 2013).',
      tokens: {
        '--w-grund': '#ecf0f1', '--w-text': '#2c3e50', '--w-akzent': '#1abc9c', '--w-p1': '#1abc9c', '--w-p2': '#3498db', '--w-p3': '#e67e22', '--w-p4': '#e74c3c', '--w-p5': '#2c3e50',
        '--w-font': '"Avenir Next", "Helvetica Neue", sans-serif', '--w-titel-gewicht': '600', '--w-titel-transform': 'none', '--w-titel-sperrung': '-0.01em', '--w-text-schatten': 'none',
        '--w-radius': '4px', '--w-kante': '0px', '--w-kantenfarbe': 'transparent',
        '--w-flaeche': '#ffffff', '--w-blur': '0px', '--w-textur': 'none',
        '--w-schatten': 'none',
        '--w-knopf-grund': '#1abc9c', '--w-knopf-text': '#ffffff', '--w-knopf-radius': '4px', '--w-knopf-schatten': 'inset 0 -3px 0 rgba(0,0,0,.18)', '--w-knopf-kante': '0px solid transparent', '--w-knopf-transform': 'none',
        '--w-spalten': '12', '--w-abstand': '20px', '--w-rasterlinie': 'rgba(44,62,80,.08)',
        '--w-dauer': '200ms', '--w-kurve': 'ease',
      },
      regeln: {
        farbe: 'Fünf bis sechs volle Farben, jede mit fester Aufgabe.', schrift: 'Schlichte Grotesk, mittlere Gewichte.',
        form: 'Kleine Radien, keine Ränder.', oberflaeche: 'Deckende Farbflächen ohne Verlauf.',
        tiefe: 'Keine Schatten, höchstens der lange flache Schatten an Symbolen.', komponente: 'Farbiger Knopf, unten eine dunklere Kante als Halt.',
        raster: 'Klares Raster mit großzügigen Abständen.', bewegung: 'Schnell und gleichmäßig.',
      },
      achtung: 'Ganz flache Knöpfe sieht man nicht als Knöpfe (NN/g). Antippbares braucht ein Zeichen.',
      quellen: [
        { titel: 'Flat Design: Its Origins, Its Problems, and Why Flat 2.0 Is Better for Users', von: 'Nielsen Norman Group', url: 'https://www.nngroup.com/articles/flat-design/' },
        { titel: 'Flat design', von: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Flat_design' },
      ],
    },

    material: {
      leitidee: 'Papier mit Höhe: Flächen liegen in Lagen übereinander, Schatten zeigen die Höhe, ein runder Hauptknopf schwebt (Google, 2014).',
      tokens: {
        '--w-grund': '#fafafa', '--w-text': '#212121', '--w-akzent': '#ff4081', '--w-p1': '#3f51b5', '--w-p2': '#ff4081', '--w-p3': '#303f9f', '--w-p4': '#c5cae9', '--w-p5': '#212121',
        '--w-font': 'Roboto, "Helvetica Neue", Arial, sans-serif', '--w-titel-gewicht': '500', '--w-titel-transform': 'none', '--w-titel-sperrung': '0', '--w-text-schatten': 'none',
        '--w-radius': '2px', '--w-kante': '0px', '--w-kantenfarbe': 'transparent',
        '--w-flaeche': '#ffffff', '--w-blur': '0px', '--w-textur': 'none',
        '--w-schatten': '0 2px 4px rgba(0,0,0,.24), 0 6px 14px rgba(0,0,0,.16)',
        '--w-knopf-grund': '#3f51b5', '--w-knopf-text': '#ffffff', '--w-knopf-radius': '2px', '--w-knopf-schatten': '0 2px 5px rgba(0,0,0,.26)', '--w-knopf-kante': '0px solid transparent', '--w-knopf-transform': 'uppercase',
        '--w-spalten': '12', '--w-abstand': '16px', '--w-rasterlinie': 'rgba(63,81,181,.08)',
        '--w-dauer': '300ms', '--w-kurve': 'cubic-bezier(.4,0,.2,1)',
      },
      regeln: {
        farbe: 'Eine Primärfarbe mit Abstufungen, eine Akzentfarbe für den Hauptknopf.', schrift: 'Roboto, Medium für Titel und Knöpfe.',
        form: 'Kleine Radien von 2 dp, runde schwebende Knöpfe.', oberflaeche: 'Weißes Papier in Lagen.',
        tiefe: 'Höhe in dp, Schatten wachsen mit der Höhe.', komponente: 'Erhabener Knopf in Großbuchstaben, schwebender Rundknopf für die Hauptaktion.',
        raster: 'Alles auf 8-dp-Schritten.', bewegung: 'Standardkurve, Flächen wachsen von der Berührung aus.',
      },
      achtung: 'Zu viele Höhenstufen machen die Ansicht unruhig. Zwei bis drei Lagen reichen.',
      quellen: [
        { titel: 'Material Design (erste Fassung, 2014)', von: 'Google', url: 'https://m1.material.io/' },
        { titel: 'Material Design 3', von: 'Google', url: 'https://m3.material.io/' },
      ],
    },

    bento: {
      leitidee: 'Alles in Kacheln: ein Raster aus abgerundeten Fächern verschiedener Größe, jedes mit genau einer Aussage.',
      tokens: {
        '--w-grund': '#efeae3', '--w-text': '#1d1d1f', '--w-akzent': '#ff7a1a', '--w-p1': '#ff7a1a', '--w-p2': '#1d1d1f', '--w-p3': '#f7f4ef', '--w-p4': '#d8d2c8', '--w-p5': '#8a8378',
        '--w-font': '-apple-system, "SF Pro Display", system-ui, sans-serif', '--w-titel-gewicht': '700', '--w-titel-transform': 'none', '--w-titel-sperrung': '-0.025em', '--w-text-schatten': 'none',
        '--w-radius': '22px', '--w-kante': '1px', '--w-kantenfarbe': 'rgba(0,0,0,.06)',
        '--w-flaeche': '#ffffff', '--w-blur': '0px', '--w-textur': 'none',
        '--w-schatten': '0 1px 2px rgba(0,0,0,.06)',
        '--w-knopf-grund': '#1d1d1f', '--w-knopf-text': '#ffffff', '--w-knopf-radius': '999px', '--w-knopf-schatten': 'none', '--w-knopf-kante': '0px solid transparent', '--w-knopf-transform': 'none',
        '--w-spalten': '4', '--w-abstand': '12px', '--w-rasterlinie': 'rgba(0,0,0,.05)',
        '--w-dauer': '350ms', '--w-kurve': 'cubic-bezier(.2,.8,.2,1)',
      },
      regeln: {
        farbe: 'Ruhige Naturtöne, eine einzige Akzentkachel.', schrift: 'Systemgrotesk, große Zahlen, kleine Erklärungen.',
        form: 'Große Radien um 20 px, überall gleich.', oberflaeche: 'Weiße Kacheln auf warmem Grund.',
        tiefe: 'Kaum Schatten, Kacheln trennen sich durch Abstand.', komponente: 'Dunkle Pille als Hauptknopf.',
        raster: '4 Spalten, Kacheln über 1 bis 2 Spalten und Zeilen, gleiche Abstände.', bewegung: 'Weich auslaufend.',
      },
      achtung: 'Zu viele gleich große Kacheln werden zur Kachelwand. Größen müssen die Wichtigkeit zeigen.',
      quellen: [
        { titel: 'Bento Grids (Sammlung)', von: 'bentogrids.com', url: 'https://bentogrids.com/' },
      ],
    },

    skeuomorphism: {
      leitidee: 'Die Dinge so, wie man sie kennt: Leder mit Naht, gebürstetes Metall, Papier und Holz, Licht und Prägung (iOS bis 6).',
      tokens: {
        '--w-grund': '#d8c7a3', '--w-text': '#2b2118', '--w-akzent': '#c9a46a', '--w-p1': '#7a4a25', '--w-p2': '#c9a46a', '--w-p3': '#f6dc6b', '--w-p4': '#4a6b3a', '--w-p5': '#2b2118',
        '--w-font': '"Helvetica Neue", Helvetica, sans-serif', '--w-titel-gewicht': '700', '--w-titel-transform': 'none', '--w-titel-sperrung': '0', '--w-text-schatten': '0 1px 0 rgba(255,255,255,.55)',
        '--w-radius': '10px', '--w-kante': '1px', '--w-kantenfarbe': 'rgba(0,0,0,.45)',
        '--w-flaeche': 'linear-gradient(180deg, #8a5a33, #6d4020)', '--w-blur': '0px', '--w-textur': 'repeating-linear-gradient(45deg, rgba(0,0,0,.05) 0 2px, transparent 2px 5px)',
        '--w-schatten': 'inset 0 1px 0 rgba(255,255,255,.35), 0 3px 8px rgba(0,0,0,.45)',
        '--w-knopf-grund': 'linear-gradient(#fdfdfd, #cfcfcf)', '--w-knopf-text': '#333333', '--w-knopf-radius': '8px', '--w-knopf-schatten': 'inset 0 1px 0 #ffffff, 0 2px 3px rgba(0,0,0,.45)', '--w-knopf-kante': '1px solid #7d7d7d', '--w-knopf-transform': 'none',
        '--w-spalten': '3', '--w-abstand': '14px', '--w-rasterlinie': 'rgba(43,33,24,.10)',
        '--w-dauer': '450ms', '--w-kurve': 'ease-in-out',
      },
      regeln: {
        farbe: 'Farben der echten Stoffe: Leder, Messing, Papiergelb, Filzgrün.', schrift: 'Grotesk mit Prägung, Handschrift nur für Notizen.',
        form: 'Mittlere Radien, Nähte und Ränder wie bei echten Dingen.', oberflaeche: 'Echte Texturen: Leder, Holz, Metall, Papier.',
        tiefe: 'Licht von oben, Glanzkante und Schlagschatten.', komponente: 'Gewölbter Knopf aus Metall oder Plastik, Kippschalter.',
        raster: 'Wenige große Bereiche wie Regal, Block, Tisch.', bewegung: 'Physikalisch: Seite umblättern, Schalter umlegen.',
      },
      achtung: 'Texturen kosten Ruhe und Platz. Sparsam einsetzen, Text nie auf Holz oder Leder.',
      quellen: [
        { titel: 'Skeuomorphism', von: 'Nielsen Norman Group', url: 'https://www.nngroup.com/articles/skeuomorphism/' },
        { titel: 'Skeuomorph', von: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Skeuomorph' },
      ],
    },

    neumorphism: {
      leitidee: 'Aus einem Stück geformt: Elemente heben sich weich aus dem Grund oder sind eingedrückt, alles in einer Farbe (2020).',
      tokens: {
        '--w-grund': '#e0e5ec', '--w-text': '#44476a', '--w-akzent': '#6d5dfc', '--w-p1': '#e0e5ec', '--w-p2': '#a3b1c6', '--w-p3': '#ffffff', '--w-p4': '#6d5dfc', '--w-p5': '#44476a',
        '--w-font': '"SF Pro Rounded", system-ui, sans-serif', '--w-titel-gewicht': '700', '--w-titel-transform': 'none', '--w-titel-sperrung': '-0.01em', '--w-text-schatten': '1px 1px 1px #ffffff',
        '--w-radius': '18px', '--w-kante': '0px', '--w-kantenfarbe': 'transparent',
        '--w-flaeche': '#e0e5ec', '--w-blur': '0px', '--w-textur': 'none',
        '--w-schatten': '9px 9px 16px #a3b1c6, -9px -9px 16px #ffffff',
        '--w-knopf-grund': '#e0e5ec', '--w-knopf-text': '#44476a', '--w-knopf-radius': '14px', '--w-knopf-schatten': '5px 5px 10px #a3b1c6, -5px -5px 10px #ffffff', '--w-knopf-kante': '0px solid transparent', '--w-knopf-transform': 'none',
        '--w-spalten': '4', '--w-abstand': '24px', '--w-rasterlinie': 'rgba(68,71,106,.06)',
        '--w-dauer': '300ms', '--w-kurve': 'ease',
      },
      regeln: {
        farbe: 'Eine Grundfarbe für alles, höchstens ein Akzent.', schrift: 'Runde Grotesk, mittleres Grau.',
        form: 'Große Radien, keine Ränder.', oberflaeche: 'Gleiche Farbe wie der Grund.',
        tiefe: 'Zwei Schatten: hell oben links, dunkel unten rechts; gedrückt nach innen.', komponente: 'Knopf hebt sich, gedrückt sinkt er ein.',
        raster: 'Wenige Elemente, viel Luft.', bewegung: 'Weiches Ein- und Ausdrücken.',
      },
      achtung: 'Sehr wenig Kontrast (NN/g und Malewicz): Zustände und Knöpfe brauchen zusätzlich Farbe oder Symbol.',
      quellen: [
        { titel: 'Neumorphism in user interfaces', von: 'Michal Malewicz, SquarePlanet (hype4.academy)', url: 'https://hype4.academy/articles/design/neumorphism-in-user-interfaces' },
        { titel: 'Neumorphism.io (Generator)', von: 'neumorphism.io', url: 'https://neumorphism.io/' },
      ],
    },

    claymorphism: {
      leitidee: 'Wie aus Knete: aufgeblasene, weiche Formen in Pastell mit innerem Licht und großem weichem Schatten (2022).',
      tokens: {
        '--w-grund': '#f3ecff', '--w-text': '#3d3366', '--w-akzent': '#8b6cff', '--w-p1': '#c9b6ff', '--w-p2': '#a8e6cf', '--w-p3': '#ffcfb3', '--w-p4': '#ffe08a', '--w-p5': '#3d3366',
        '--w-font': '"SF Pro Rounded", system-ui, sans-serif', '--w-titel-gewicht': '800', '--w-titel-transform': 'none', '--w-titel-sperrung': '-0.01em', '--w-text-schatten': 'none',
        '--w-radius': '32px', '--w-kante': '0px', '--w-kantenfarbe': 'transparent',
        '--w-flaeche': '#ffffff', '--w-blur': '0px', '--w-textur': 'none',
        '--w-schatten': '16px 18px 34px rgba(91,75,138,.25), inset -10px -12px 18px rgba(91,75,138,.12), inset 10px 10px 18px rgba(255,255,255,.85)',
        '--w-knopf-grund': '#ffcfb3', '--w-knopf-text': '#3d3366', '--w-knopf-radius': '999px', '--w-knopf-schatten': '8px 10px 18px rgba(255,140,90,.35), inset -6px -8px 12px rgba(170,80,30,.18), inset 6px 6px 12px rgba(255,255,255,.75)', '--w-knopf-kante': '0px solid transparent', '--w-knopf-transform': 'none',
        '--w-spalten': '3', '--w-abstand': '24px', '--w-rasterlinie': 'rgba(61,51,102,.06)',
        '--w-dauer': '450ms', '--w-kurve': 'cubic-bezier(.34,1.56,.64,1)',
      },
      regeln: {
        farbe: 'Helle Pastelltöne, kräftigere Schrift.', schrift: 'Runde, fette Grotesk.',
        form: 'Sehr große Radien, alles gerundet.', oberflaeche: 'Matte, pralle Flächen.',
        tiefe: 'Innerer Glanz oben links, innerer Schatten unten rechts, großer weicher Außenschatten.', komponente: 'Pralle Pille, die beim Drücken einsinkt.',
        raster: 'Wenige große Elemente.', bewegung: 'Federnd, wie Gummi.',
      },
      achtung: 'Pastell auf Pastell wird blass. Schrift und Zustände kräftig absetzen.',
      quellen: [
        { titel: 'Claymorphism in User Interfaces', von: 'Michal Malewicz, SquarePlanet (hype4.academy)', url: 'https://hype4.academy/articles/design/claymorphism-in-user-interfaces' },
      ],
    },

    glassmorphism: {
      leitidee: 'Milchglas über Farbe: durchscheinende, unscharfe Flächen mit heller Kante vor bunten Flecken (2020 bis 2021).',
      tokens: {
        '--w-grund': '#ece6ff', '--w-text': '#2a2140', '--w-akzent': '#b08bff', '--w-p1': '#ff8bd1', '--w-p2': '#b08bff', '--w-p3': '#6f9dff', '--w-p4': '#7af0ff', '--w-p5': '#ffffff',
        '--w-font': '"Avenir Next", "Helvetica Neue", sans-serif', '--w-titel-gewicht': '600', '--w-titel-transform': 'none', '--w-titel-sperrung': '-0.015em', '--w-text-schatten': 'none',
        '--w-radius': '20px', '--w-kante': '1px', '--w-kantenfarbe': 'rgba(255,255,255,.65)',
        '--w-flaeche': 'rgba(255,255,255,.26)', '--w-blur': '14px', '--w-textur': 'none',
        '--w-schatten': '0 8px 32px rgba(31,38,135,.18)',
        '--w-knopf-grund': 'rgba(255,255,255,.38)', '--w-knopf-text': '#2a2140', '--w-knopf-radius': '12px', '--w-knopf-schatten': '0 4px 16px rgba(31,38,135,.16)', '--w-knopf-kante': '1px solid rgba(255,255,255,.7)', '--w-knopf-transform': 'none',
        '--w-spalten': '4', '--w-abstand': '20px', '--w-rasterlinie': 'rgba(42,33,64,.06)',
        '--w-dauer': '400ms', '--w-kurve': 'ease-out',
      },
      regeln: {
        farbe: 'Bunte, weiche Flecken im Grund, Flächen selbst fast weiß.', schrift: 'Geometrische Grotesk, dunkel auf hellem Glas.',
        form: 'Große Radien, 1 px helle Kante.', oberflaeche: 'Weiß 20 bis 40 %, Unschärfe 10 bis 20 px.',
        tiefe: 'Weicher, bläulicher Schatten.', komponente: 'Glas-Knopf mit heller Kante.',
        raster: 'Wenige schwebende Karten über dem Grund.', bewegung: 'Weich auslaufend.',
      },
      achtung: 'Kontrast hängt vom Grund ab (NN/g). Hinter Text die Unschärfe erhöhen oder die Fläche weißer machen.',
      quellen: [
        { titel: 'Glassmorphism: Definition and Best Practices', von: 'Nielsen Norman Group', url: 'https://www.nngroup.com/articles/glassmorphism/' },
        { titel: 'Glassmorphism in user interfaces', von: 'Michal Malewicz, SquarePlanet (hype4.academy)', url: 'https://hype4.academy/articles/design/glassmorphism-in-user-interfaces' },
        { titel: 'css.glass (Generator)', von: 'css.glass', url: 'https://css.glass/' },
      ],
    },

    liquid: {
      leitidee: 'Flüssiges Glas: Bedienelemente als lichtbrechende Glaskörper über dem Inhalt, Kanten fangen das Licht (Apple, 2025).',
      tokens: {
        '--w-grund': '#1b2a6b', '--w-text': '#ffffff', '--w-akzent': '#0a84ff', '--w-p1': '#0a84ff', '--w-p2': '#5e5ce6', '--w-p3': '#ff375f', '--w-p4': '#30d158', '--w-p5': '#ffffff',
        '--w-font': '-apple-system, "SF Pro Display", system-ui, sans-serif', '--w-titel-gewicht': '700', '--w-titel-transform': 'none', '--w-titel-sperrung': '-0.02em', '--w-text-schatten': '0 1px 12px rgba(0,0,0,.25)',
        '--w-radius': '28px', '--w-kante': '1px', '--w-kantenfarbe': 'rgba(255,255,255,.55)',
        '--w-flaeche': 'rgba(255,255,255,.16)', '--w-blur': '18px', '--w-textur': 'none',
        '--w-schatten': '0 10px 30px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.7)',
        '--w-knopf-grund': 'rgba(255,255,255,.22)', '--w-knopf-text': '#ffffff', '--w-knopf-radius': '999px', '--w-knopf-schatten': 'inset 0 1px 0 rgba(255,255,255,.75), 0 6px 18px rgba(0,0,0,.25)', '--w-knopf-kante': '1px solid rgba(255,255,255,.5)', '--w-knopf-transform': 'none',
        '--w-spalten': '4', '--w-abstand': '16px', '--w-rasterlinie': 'rgba(255,255,255,.06)',
        '--w-dauer': '520ms', '--w-kurve': 'cubic-bezier(.2,.9,.3,1.15)',
      },
      regeln: {
        farbe: 'Farbe kommt vom Inhalt darunter, das Glas selbst bleibt farblos.', schrift: 'SF Pro, kräftig, mit leichtem Schatten für Lesbarkeit.',
        form: 'Kapseln und große Radien, die Form folgt den Fingern.', oberflaeche: 'Klares Glas mit Lichtbrechung am Rand, Unschärfe 16 bis 24 px.',
        tiefe: 'Glanz an der Oberkante, weicher Schatten nach unten.', komponente: 'Glaskapsel als Knopf, Leisten schweben über dem Inhalt.',
        raster: 'Inhalt füllt die Fläche, Bedienung schwebt darüber.', bewegung: 'Flüssig federnd, Formen verschmelzen.',
      },
      achtung: 'Glas nur dort, wo es bewusst gewählt ist. Leisten aus Glas müssen bedienbar sein (Katalog, Abschnitt 4 und 6).',
      quellen: [
        { titel: 'Apple introduces a delightful and elegant new software design', von: 'Apple Newsroom, Juni 2025', url: 'https://www.apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/' },
        { titel: 'Materials (Human Interface Guidelines)', von: 'Apple', url: 'https://developer.apple.com/design/human-interface-guidelines/materials' },
        { titel: 'Getting Clarity on Apple’s Liquid Glass', von: 'CSS-Tricks', url: 'https://css-tricks.com/getting-clarity-on-apples-liquid-glass/' },
      ],
    },
  },
};
