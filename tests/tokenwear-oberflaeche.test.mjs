// Bedienprobe der Oberfläche: Stilwelten und Tokenwear in Chrome ohne Fenster gegen einen abgeschirmten Probe-Server mit eigenen Einstellungen
// (Ersatz-Renderer, Daten und Exporte im Zwischenordner). Geklickt wird wie mit der Maus (Input.dispatchMouseEvent auf die
// Mitte des Knopfs, also nur, wenn nichts darüber liegt); die Knöpfe liegen im Shadow DOM der Bereiche (public/tokenwear/kern.js).
// Geprüft: Startseite mit 129 Welten und Filter, Welt öffnet die Figur mit ihrem Skin, Garnitur sichern und neu anlegen (auf dem Server),
// Favorit, fehlende Pose rendern bis „fertig“ mit neuem Bild auf der Bühne, gemischtes Bild aus dem Katalog, DESIGN.md exportieren,
// Einstellungen, ohne Render-Rechner der Hinweis mit Weg in die Einstellungen; hell und dunkel ohne Fehler in der Seite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chrome } from '../werkzeuge/plattform.mjs';
import { probeUmgebung } from '../werkzeuge/check-erweiterungen.mjs';
import { projektKopie } from './projekt-kopie.mjs';
import { freierPort } from './freier-port.mjs';
import { chromeBeenden, ordnerWeg, probenServerStarten } from './server-ende.mjs';
import { SCHLUESSEL, fenster, fensterSkript } from './fenster-kopf.mjs';
import { cdpWert } from './cdp-wert.mjs';

const wurzel = join(import.meta.dirname, '..'), programm = chrome();
const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));

test('Tokenwear in Chrome: Stilwelten, Garnituren, Favorit, Rendern, Export und Einstellungen mit echten Klicks, hell und dunkel', { skip: !programm && 'Chrome nicht gefunden (CHROME=<Programm>)', timeout: 180000 }, async (lauf) => {
  const t = mkdtempSync(join(tmpdir(), 'tokenwear-oberflaeche-')), datei = join(t, 'tokenwear.json'), daten = join(t, 'daten'), exporte = join(t, 'exporte');
  const einstellen = (render) => writeFileSync(datei, JSON.stringify({ daten, export: exporte, render }));
  einstellen({ art: 'ersatz', sekunden: 0.3 });
  const port = await freierPort(), basis = `http://localhost:${port}`;
  // Die umbenannte Kopie nutzt denselben Code und eigene Einstellungen für alle Bedienproben.
  const kopie = join(t, 'programm');
  projektKopie(wurzel, kopie);
  const manifest = join(kopie, 'engine.json');
  writeFileSync(manifest, JSON.stringify({ ...JSON.parse(readFileSync(manifest, 'utf8')), name: 'Probename' }));
  const beenden = probenServerStarten(join(kopie, 'server.mjs'), { cwd: kopie, schluessel: SCHLUESSEL,
    env: { ...process.env, ...probeUmgebung(join(t, 'engine'), port, kopie), TOKENWEAR_EINSTELLUNGEN: datei, CLAUDE_BIN: join(wurzel, 'tests', 'ersatz-claude.mjs') } });
  const profil = join(t, 'chrome'); mkdirSync(profil);
  let ch = null, ws = null;
  try {
    // Der Wächter startet Dienst und Web-Prozess; wie in den übrigen Tests bis 30 s Anlauf bei parallelem Pflichtlauf
    for (let i = 0; i < 300; i++) { try { if ((await fetch(`${basis}/api/engine`)).ok) break; } catch { /* startet */ } await warte(100); }
    const zustand = async () => (await fetch(`${basis}/api/app/tokenwear/zustand`)).json();
    ch = spawn(programm, ['--headless=new', '--use-mock-keychain', '--password-store=basic', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-extensions', `--user-data-dir=${profil}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
    let dport; for (let i = 0; i < 100 && !dport; i++) { await warte(100); try { dport = readFileSync(join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { /* startet noch */ } }
    let ziel; for (let i = 0; i < 50 && !ziel; i++) { try { ziel = (await (await fetch(`http://127.0.0.1:${dport}/json`)).json()).find((x) => x.type === 'page'); } catch { await warte(100); } }
    assert.ok(ziel, 'Chrome meldet sich');
    ws = new WebSocket(ziel.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
    let nr = 0; const offen = new Map(), fehler = [];
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && offen.has(m.id)) { offen.get(m.id)(m); offen.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') fehler.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); });
    const sende = (method, params = {}) => new Promise((ok) => { const i = ++nr; offen.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async (code) => cdpWert(await sende('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }), `Seite: ${code.slice(0, 80)}`);
    // Ausdrücke über den Shadow DOM des offenen Bereichs: R(sel) findet ein Element darin
    const R = (sel) => `document.querySelector('.sp-host')?.shadowRoot?.querySelector(${JSON.stringify(sel)})`;
    // Bis zur Frist 10 s: Ersatz-Renderer 0,3 s, Laden lokal; reicht auch bei vollem Pflichtlauf
    const bis = (bed, was, ms = 10000) => js(`(async()=>{ const a = Date.now(); while (Date.now() - a < ${ms}) { try { if(${bed}) return true; } catch {} await new Promise(r=>setTimeout(r,50)); } return false })()`).then((ok) => assert.ok(ok, was));
    // Klick wie mit der Maus auf die Mitte des Elements; vorher prüfen, dass dort genau dieses Element (oder ein Kind) liegt
    async function klick(sel, was = sel) {
      const p = await js(`(() => { const el = ${R(sel)}; if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const oben = document.querySelector('.sp-host').shadowRoot.elementFromPoint(x, y); return { x, y, frei: !!oben && (oben === el || el.contains(oben)) }; })()`);
      assert.ok(p, `${was}: Element fehlt`); assert.ok(p.frei, `${was}: etwas liegt über dem Knopf`);
      for (const type of ['mousePressed', 'mouseReleased']) await sende('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
    }
    const taste = async (key, code = key) => { for (const type of ['keyDown', 'keyUp']) await sende('Input.dispatchKeyEvent', { type, key, code, text: type === 'keyDown' && key.length === 1 ? key : undefined }); };
    await sende('Runtime.enable'); await sende('Page.enable'); await sende('Page.addScriptToEvaluateOnNewDocument', { source: fensterSkript(basis) });   // wie die Hülle
    await sende('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    await lauf.test('Der neue Name erreicht die Seite, beide Bereiche, die Einstellungen und das Menü der API', async () => {
      const engine = await (await fetch(basis + '/api/engine')).json();
      assert.equal(engine.name, 'Probename');
      assert.deepEqual(engine.bereiche.map(b => b.name), ['Stilwelten', 'Probename']);
      await sende('Page.navigate', { url: basis + '/app/?bereich=welten' });
      await bis(`window.engineBereit && ${R('.welt')}`, 'Stilwelten bereit');
      for (const id of ['welten', 'tokenwear']) {
        await bis(`document.body.dataset.bereich === '${id}' && ${R('.kopf h1')}?.innerText === 'Probename'`, 'Überschrift in ' + id);
        assert.equal(await js('document.title'), 'Probename');
        assert.doesNotMatch(await js("document.querySelector('.sp-host').shadowRoot.textContent"), /spind/i);
        await klick('#einst');
        await bis(`${R('#e-aussehen')}?.innerText.includes('Probename A')`, 'Name im Einstellungsblatt');
        assert.doesNotMatch(await js(`${R('#blatt')}.innerText`), /spind/i);
        await klick('#e-zu');
        if (id === 'welten') {
          assert.equal(await js(`${R('#tokenwear-oeffnen')}.innerText`), 'Probename öffnen');
          assert.match(await js(`${R('.oeffnen .sr')}.textContent`), /in Probename öffnen/);
          await klick('#tokenwear-oeffnen');
        }
      }
    });

    for (const schema of ['light', 'dark']) {
      await sende('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: schema }] });
      await lauf.test(`Bühne in ${schema}: Figur, Vorschau, Anprobe und Bauplan`, async () => {
        await sende('Page.navigate', { url: basis + '/app/?bereich=tokenwear&skin=swiss' });
        await bis(`window.engineBereit && ${R('#welttitel')}?.textContent === 'Swiss / Bauhaus'`, 'Bühne bereit');
        const ansichten = async (vorschau, plan) => {
          assert.deepEqual(await js(`[${R('.vorschau')}.checkVisibility(), ${R('#figur')}.checkVisibility(), ${R('#bauplan')}.checkVisibility(),
            ${R('#figur-ansicht')}.ariaPressed, ${R('#vorschau-ansicht')}.ariaPressed, ${R('#plan-ansicht')}.ariaPressed, ${R('#plan-ansicht')}.ariaExpanded]`),
            [vorschau, !vorschau, plan, String(!vorschau), String(vorschau), String(plan), String(plan)]);
        };
        await ansichten(false, true);
        await klick('#plan-ansicht'); await ansichten(false, false);
        await klick('#plan-ansicht'); await ansichten(false, true);
        await klick('#vorschau-ansicht'); await ansichten(true, true);
        await klick('#plan-zu'); await ansichten(true, false);
        await klick('#plan-ansicht'); await ansichten(true, true);
        await klick('#plan-ansicht'); await ansichten(true, false);
        await klick('#figur-ansicht'); await ansichten(false, false);
        await taste('v', 'KeyV'); await ansichten(true, false);
        await taste('v', 'KeyV'); await ansichten(false, false);
        for (const modifiers of [2, 4]) { // Ctrl+V und ⌘V gehören dem System.
          for (const type of ['keyDown', 'keyUp']) await sende('Input.dispatchKeyEvent', { type, key: 'v', code: 'KeyV', modifiers });
          await ansichten(false, false);
        }
        await klick('#vorschau-ansicht');
        assert.equal(await js("localStorage.getItem('tokenwear:buehne')"), 'vorschau');
        await sende('Page.reload');
        await bis(`window.engineBereit && ${R('.vs-gruppe')}?.style.transform.includes('scale')`, 'Geräte nach dem Neuladen eingepasst');
        await ansichten(true, true);
        // In der Übersicht sind die Geräte Bilder ohne Fokus; je Gerät ein Knopf, der es live öffnet
        assert.deepEqual(await js(`[...document.querySelector('.sp-host').shadowRoot.querySelectorAll('#vs-alle .vs-geraet')].map((g) => g.inert)`), [true, true, true]);
        assert.deepEqual(await js(`[...document.querySelector('.sp-host').shadowRoot.querySelectorAll('#vs-alle .vs-oeffnen')].map((k) => k.dataset.geraet)`), ['web', 'prog', 'handy']);
        assert.match(await js(`${R('#vs-beschreibung')}.textContent`), /Swiss .*Website, Programm und Handy-App/);

        // Ein Gerät live: Website rollt und springt zu Abschnitten, Handy wechselt Reiter, esc zeigt wieder alle drei
        await klick('#plan-ansicht'); await ansichten(true, false);
        await klick('.o-web .vs-oeffnen', 'Website live ansehen');
        await bis(`${R('.vs-live .vs-fluid')}?.checkVisibility() && !${R('#vs-alle')}.checkVisibility()`, 'Website live statt aller drei');
        // Erst klicken, wenn das Gerät steht: Einblenden vorbei und (Handy) eingepasst, sonst trifft der Klick bei voller Last daneben
        const ruhig = (was) => bis(`(() => { const l = ${R('.vs-live')}, g = l?.firstElementChild;
          return !!g && !l.getAnimations().length && (!g.dataset.b || g.style.transform.includes('scale')); })()`, was);
        await ruhig('Website steht');
        assert.equal(await js(`${R('.vs-wahl [data-geraet="web"]')}.ariaPressed`), 'true');
        assert.ok(await js(`(() => { const r = ${R('.vs-live .vs-rollt')}; return r.scrollHeight > r.clientHeight + 200; })()`), 'Website ist länger als ein Bildschirm');
        await klick('.vs-live [data-ziel="kuenstler"]', 'Menü Künstler');
        await bis(`${R('.vs-live .vs-rollt')}.scrollTop > 100`, 'Website rollt zum Abschnitt');
        await klick('.vs-wahl [data-geraet="handy"]', 'Handy-App wählen');
        await bis(`${R('.vs-live [data-tab="Suchen"]')}`, 'Handy live');
        await ruhig('Handy eingepasst');
        await klick('.vs-live [data-tab="Suchen"]', 'Reiter Suchen');
        await bis(`${R('.vs-live .vs-tabs [data-tab="Suchen"]')}.classList.contains('an') && ${R('.vs-live .vs-handysuche')}?.checkVisibility()`, 'Reiter Suchen aktiv');
        await taste('Escape');
        await bis(`${R('#vs-alle')}.checkVisibility() && !${R('.vs-fokus')}.checkVisibility()`, 'esc zeigt wieder alle drei');
        await klick('#plan-ansicht'); await ansichten(true, true);

        const farbe = () => js(`getComputedStyle(${R('.vs-web')}).getPropertyValue('--w-grund').trim()`);
        const swiss = await farbe();
        await klick('#alle-anzeigen');
        const memphis = '.kachel[data-wert="memphis"]';
        const mitte = (sel) => js(`(() => { const el = ${R(sel)}; el.scrollIntoView({block:'center'}); const r = el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
        // Überfahren mit der Maus probiert an; verlässt die Maus die Kacheln, steht wieder das Gewählte da
        await sende('Input.dispatchMouseEvent', { type: 'mouseMoved', ...(await mitte(memphis)) });
        await bis(`${R('.vs-kopf .anprobe')}.checkVisibility() && ${R('.vs-kopf h2')}.textContent === 'Memphis'`, 'Maus probiert an');
        assert.notEqual(await farbe(), swiss);
        assert.equal(await js(`${R('.ausrueste')}.checkVisibility()`), false, 'beim Überfahren ohne Ausrüsten und Verwerfen');
        await sende('Input.dispatchMouseEvent', { type: 'mouseMoved', ...(await mitte('.vs-kopf h2')) });
        await bis(`!${R('.vs-kopf .anprobe')}.checkVisibility() && ${R('.vs-kopf h2')}.textContent === 'Swiss / Bauhaus'`, 'nach dem Verlassen wieder das Gewählte');
        assert.equal(await farbe(), swiss);
        // Mit der Tastatur (Leertaste) bleibt die Anprobe stehen, bis man ausrüstet oder verwirft
        async function anprobieren() {
          await js(`${R(memphis)}.focus()`); await taste(' ', 'Space');
          await bis(`${R('.vs-kopf .anprobe')}.checkVisibility() && ${R('.vs-kopf h2')}.textContent === 'Memphis' && ${R('.ausrueste')}.checkVisibility()`, 'Anprobe steht im Vorschaukopf');
        }
        await anprobieren();
        assert.notEqual(await farbe(), swiss);
        await klick('#verwerfen');
        assert.equal(await farbe(), swiss);
        await anprobieren();
        await klick('#ausruesten');
        assert.equal(await js(`${R('.vs-kopf .anprobe')}.checkVisibility()`), false);
        assert.equal(await js(`${R('.vs-kopf h2')}.textContent`), 'Memphis');
        assert.notEqual(await farbe(), swiss);
        await taste('2', 'Digit2');
        await klick('.kachel[data-wert="swiss"]');
        assert.match(await js(`${R('.vs-kopf p')}.textContent`), /Lackierung aus Swiss/);
        assert.equal(await farbe(), swiss);
        assert.equal(await js(`${R('#mixhinweis')}.checkVisibility()`), false);
        assert.equal(await js(`${R('#fehlkarte')}.checkVisibility()`), false);
        await klick('#alle-anzeigen');
        await klick('#suche'); await taste('v', 'KeyV');
        assert.equal(await js(`${R('#suche')}.value`), 'v');
        await ansichten(true, true);
        await taste('Escape');
        await taste('Escape');
        await sende('Emulation.setDeviceMetricsOverride', { width: 820, height: 700, deviceScaleFactor: 1, mobile: false });
        await bis(`innerWidth === 820 && ${R('#app')}.classList.contains('planblatt')`, 'Bauplan liegt im schmalen Fenster als Blatt über der Bühne');
        await klick('#plan-zu');
        await ansichten(true, false);
        await bis(`(() => { const box = ${R('.vs-box')}.getBoundingClientRect(), bild = ${R('.vs-gruppe')}.getBoundingClientRect();
          return bild.width > 0 && bild.height > 0 && bild.right <= box.right + 1 && bild.bottom <= box.bottom + 1; })()`, 'Geräte passen in die schmale Bühne');
        await klick('#figur-ansicht'); await ansichten(false, false);
        await sende('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
      });
      await lauf.test(`Designblatt in ${schema}: blättern, groß ansehen, ohne Bilddateien`, async () => {
        await sende('Page.navigate', { url: basis + '/app/?bereich=tokenwear&skin=glassmorphism&ansicht=bauplan&seite=blatt' });
        await bis(`window.engineBereit && ${R('#planinhalt .db-seite[data-seite="1"]')}`, 'Designblatt Seite 1');
        assert.equal(await js(`${R('.planreiter [data-seite="blatt"]')}.ariaPressed`), 'true');
        assert.equal(await js(`${R('#planinhalt .db')}.querySelectorAll('img, picture, object, embed, iframe').length`), 0, 'Blatt ohne Bilddateien');
        assert.match(await js(`${R('#planinhalt .db-name')}.textContent`), /Glassmorphism/);
        await klick('#planinhalt [data-schritt="1"]', 'Nächste Seite');
        await bis(`${R('#planinhalt .db-seite[data-seite="2"]')}`, 'Seite 2 in der Spalte');
        await klick('#planinhalt [data-gross]', 'Als Blatt groß ansehen');
        await bis(`${R('#db-gross')}.checkVisibility() && ${R('#db-gross .db.a4 .db-seite[data-seite="2"]')}`, 'großes Blatt auf Seite 2');
        await taste('ArrowRight');
        await bis(`${R('#db-gross .db-seite[data-seite="3"]')} && ${R('#planinhalt .db-seite[data-seite="3"]')}`, 'Pfeil blättert groß und in der Spalte');
        await taste('1', 'Digit1');
        assert.equal(await js(`${R('#app')}.classList.contains('waehlt')`), false, 'über dem großen Blatt wirken die Kürzel dahinter nicht');
        await taste('Escape');
        await bis(`!${R('#db-gross')}.checkVisibility() && document.querySelector('.sp-host').shadowRoot.activeElement === ${R('#planinhalt [data-gross]')}`, 'esc schließt, Fokus zurück auf den Knopf');
        await klick('.planreiter [data-seite="md"]', 'Reiter DESIGN.md');
        await bis(`!${R('#planinhalt .db')}`, 'DESIGN.md statt Designblatt');
      });
      await sende('Page.navigate', { url: `${basis}/app/?bereich=welten` });
      await bis(`window.engineBereit && ${R('.welt')}`, `${schema}: Stilwelten geladen`);
      // 1 · Startseite: 129 Welten, Filter „Laut“ zeigt 30, „Alle“ wieder 129
      assert.equal(await js(`document.querySelector('.sp-host').shadowRoot.querySelectorAll('.welt').length`), 129);
      await klick('[data-familie="laut"]', 'Filter Laut');
      assert.equal(await js(`document.querySelector('.sp-host').shadowRoot.querySelectorAll('.welt:not([hidden])').length`), 30, 'Filter Laut');
      await klick('[data-familie="alle"]', 'Filter Alle');
      await klick('.welt[data-id="swiss"] .oeffnen', 'Welt Swiss');
      await bis(`document.body.dataset.bereich === 'tokenwear' && ${R('#welttitel')}?.textContent === 'Swiss / Bauhaus'`, `${schema}: Figur mit Swiss`);
      await bis(`${R('#figur')}?.complete && ${R('#figur')}.naturalWidth > 0`, 'Figur geladen');
      assert.equal(await js(`${R('.dev-marke')}.hidden`), false, 'Probe-Server läuft aus dem Arbeitsordner: Marke Dev');
      if (schema === 'light') {
        // 3 · Belegung geändert → sichern; auf dem Server hat die Garnitur jetzt Swiss und ist keine Vorlage mehr
        const aktiv = (await zustand()).aktiv;
        assert.equal(await js(`${R('#sichern')}.disabled`), false, 'Sichern ist an, solange nicht gesichert');
        await klick('#sichern', 'Garnitur sichern');
        await bis(`${R('#sichern')}.disabled`, 'nach dem Sichern: Gesichert');
        const g = (await zustand()).garnituren.find((x) => x.id === aktiv);
        assert.equal(g.belegung.skin, 'swiss'); assert.equal(g.vorlage, undefined); assert.ok(g.geaendert);
        // 4 · Neue Garnitur über „+“
        await klick('.neu-g', 'Neue Garnitur');
        await bis(`${R('#meldung')}?.textContent.startsWith('Neue Garnitur')`, 'Meldung neue Garnitur');
        assert.equal((await zustand()).garnituren.length, 6);
        // 5 · Favorit über die Auswahl (⌘K öffnet alle Skins)
        await klick('#alle-anzeigen', 'Alle anzeigen');
        await bis(`${R('.kachel[data-wert="memphis"]')}`, 'Auswahl offen');
        await klick('.kachel[data-wert="memphis"] .stern', 'Stern Memphis');
        await bis(`${R('.kachel[data-wert="memphis"] .stern.an')}`, 'Stern an');
        for (let i = 0; i < 50 && !(await zustand()).favoriten.includes('memphis'); i++) await warte(50);
        assert.ok((await zustand()).favoriten.includes('memphis'), 'Favorit auf dem Server');
        // 6 · Aqua ausrüsten, A-Pose fehlt → Rendern mit dem Ersatz-Renderer bis fertig, dann das neue Bild auf der Bühne
        await klick('.kachel[data-wert="aqua"]', 'Aqua ausrüsten');
        await bis(`${R('#welttitel')}.textContent === 'Aqua / Y2K'`, 'Aqua ausgerüstet');
        await taste('Escape');
        await klick('#pose-seg [data-pose="apose"]', 'A-Pose');
        await bis(`${R('#app')}.classList.contains('fehlt')`, 'Fehlkarte für Aqua in der A-Pose');
        await klick('#rendern', 'Rendern');
        await bis(`!${R('#app')}.classList.contains('fehlt') && ${R('#figur')}.getAttribute('src').includes('/api/app/tokenwear/bild/figur/aqua_apose.webp')`, 'gerendertes Bild auf der Bühne');
        const r = (await zustand()).renders.find((x) => x.bild === 'aqua_apose');
        assert.equal(r.zustand, 'fertig'); assert.equal(r.renderer, 'ersatz'); assert.ok(r.sekunden >= 0.3, `gemessen ${r.sekunden} s`);
        assert.match(await js(`${R('#renderliste')}.textContent`), /fertig/);
        // 7 · Mischung mit Bild aus dem Katalog: Neo-Brutalism mit der Jacke aus Glassmorphism
        await klick('#pose-seg [data-pose="gerade"]', 'Gerade');
        await taste('1', 'Digit1'); await bis(`${R('.kachel[data-wert="brutalism"]')}`, 'Fach Skin');
        await klick('.kachel[data-wert="brutalism"]', 'Neo-Brutalism');
        await taste('5', 'Digit5'); await bis(`${R('#reiter .an')}?.dataset.fach === 'oberflaeche'`, 'Fach Jacke');
        await klick('.kachel[data-wert="glassmorphism"]', 'Jacke aus Glassmorphism');
        await bis(`${R('#figur')}.getAttribute('src').includes('mix_brutalism_oberflaeche-glassmorphism')`, 'Mix-Bild auf der Bühne');
        await taste('Escape');
        // 8 · DESIGN.md exportieren (Bauplan steht bei 1440 px als Spalte da)
        await klick('#md-export', 'DESIGN.md exportieren');
        for (let i = 0; i < 100 && !(existsSync(exporte) && readdirSync(exporte).length); i++) await warte(50);
        const md = readdirSync(exporte);
        assert.equal(md.length, 1); assert.match(readFileSync(join(exporte, md[0]), 'utf8'), /Mix: Grundstil Neo-Brutalism · Oberfläche aus Glassmorphism/);
        // 9 · Einstellungen: Version und Fassung
        await klick('#einst', 'Einstellungen');
        await bis(`${R('#blatt.an')}?.textContent.includes('Dev, aus dem Arbeitsordner')`, 'Einstellungen offen');
        const radius = () => js(`getComputedStyle(${R('.panel')}).borderTopLeftRadius`);
        const vorher = await radius();
        await klick('[data-aussehen="neumorphism"]', 'Aussehen Neumorphism');
        await bis(`getComputedStyle(${R('.panel')}).borderTopLeftRadius === '26px'`, 'Neumorphism angewendet');
        assert.equal(await js(`localStorage.getItem('tokenwear:aussehen')`), 'neumorphism');
        await klick('#e-zu', 'Einstellungen schließen');
        await sende('Page.reload');
        await bis(`window.engineBereit && ${R('.panel')} && getComputedStyle(${R('.panel')}).borderTopLeftRadius === '26px'`, 'Neumorphism nach dem Neuladen');
        await klick('#einst', 'Einstellungen wieder');
        await bis(`${R('#blatt.an')}`, 'Einstellungen wieder offen');
        await klick('[data-aussehen="standard"]', 'Aussehen Standard');
        await bis(`getComputedStyle(${R('.panel')}).borderTopLeftRadius === ${JSON.stringify(vorher)}`, 'zurück zum Standard-Aussehen');
        await klick('#e-zu', 'Einstellungen schließen');
        // 10 · Ohne Render-Rechner: Hinweis in der Fehlkarte, der Knopf führt in die Einstellungen
        einstellen(null);
        await sende('Page.navigate', { url: `${basis}/app/?bereich=tokenwear&skin=flat&pose=apose` });
        await bis(`window.engineBereit && ${R('#app')}?.classList.contains('fehlt')`, 'Fehlkarte für Flat in der A-Pose');
        assert.match(await js(`${R('#fertig-text')}.textContent`), /keiner eingestellt/);
        assert.equal(await js(`${R('#rendern')}.textContent`), 'Einstellungen');
        assert.equal(await js(`${R('#pc-text')}.textContent`), 'Rendern aus');
        await klick('#rendern', 'Einstellungen aus der Fehlkarte');
        await bis(`${R('#blatt.an')}?.textContent.includes('Kein Render-Rechner eingestellt')`, 'Einstellungen nennen den fehlenden Rechner');
        einstellen({ art: 'ersatz', sekunden: 0.3 });
      }
      assert.deepEqual(fehler, [], `${schema}: keine Fehler in der Seite`);
    }

    // Ein zweites Fenster (oder ein Agent über die Schnittstelle) löscht die offene Garnitur: nichts stürzt ab, nichts geht still verloren
    await lauf.test('Offene Garnitur anderswo gelöscht: Sichern scheitert sichtbar, die Änderung bleibt stehen', async () => {
      const senden = (weg, koerper = {}) => fetch(`${basis}/api/app/tokenwear/${weg}`, { method: 'POST', headers: { ...fenster(basis), 'Content-Type': 'application/json' }, body: JSON.stringify(koerper) });
      const weg = (await zustand()).garnituren[1];
      assert.equal((await senden('aktiv', { id: weg.id })).status, 200);
      await sende('Page.navigate', { url: `${basis}/app/?bereich=tokenwear&garnitur=${weg.id}` });
      await bis(`window.engineBereit && ${R('#garnituren .garnitur')}`, 'Garnitur offen');
      await taste('1', 'Digit1'); await klick('.kachel[data-wert="cyberpunk"]', 'Cyberpunk'); await taste('Escape');
      await bis(`${R('#welttitel')}.textContent === 'Cyberpunk'`, 'Belegung geändert');
      assert.equal((await senden(`garnitur/${weg.id}/loeschen`)).status, 200);
      await klick('#garnituren .garnitur:not(.an):not(.neu-g)', 'andere Garnitur');
      await bis(`${R('#b-sichern')}?.checkVisibility()`, 'Frage vor dem Wechsel');
      await klick('#b-sichern', 'Sichern');
      await bis(`${R('#meldung')}.classList.contains('an') && /nicht gefunden/i.test(${R('#meldung')}.textContent)`, 'Meldung, dass es die Garnitur nicht mehr gibt');
      assert.equal(await js(`${R('#welttitel')}.textContent`), 'Cyberpunk', 'die ungesicherte Belegung steht noch da');
      await klick('#b-verwerfen', 'Verwerfen');
      await bis(`!${R('#blatt.an')} && ${R('#welttitel')}.textContent !== 'Cyberpunk'`, 'nach dem Verwerfen die andere Garnitur');
      const nachher = await zustand();
      assert.ok(nachher.garnituren.some((x) => x.id === nachher.aktiv && x.id !== weg.id), 'aktiv ist eine Garnitur, die es gibt');
    });
    await lauf.test('DESIGN.md heißt nur wie die Garnitur, solange nichts geändert ist', async () => {
      const g = (await zustand()).garnituren[0], titel = () => js(`${R('#planinhalt h2')}.textContent`);
      await sende('Page.navigate', { url: `${basis}/app/?bereich=tokenwear&garnitur=${g.id}&ansicht=bauplan&seite=md` });
      await bis(`window.engineBereit && ${R('#planinhalt h2')}`, 'DESIGN.md');
      assert.equal(await titel(), g.name);
      await taste('1', 'Digit1'); await klick('.kachel[data-wert="cyberpunk"]', 'Cyberpunk'); await taste('Escape');
      await bis(`${R('#planinhalt h2')}.textContent !== ${JSON.stringify(g.name)}`, 'geänderte Belegung heißt nach dem Mix');
      assert.match(await titel(), /^Grundstil Cyberpunk/);
    });
    await lauf.test('Stile mit vier verschiedenen Ecken sind auch in kleinen Teilen rund', async () => {
      const ecke = (sel) => js(`parseFloat(getComputedStyle(${R(sel)}).borderTopLeftRadius)`);
      await sende('Page.navigate', { url: `${basis}/app/?bereich=tokenwear&skin=artnouveau&buehne=vorschau&ansicht=bauplan&seite=blatt&blatt=2` });
      await bis(`window.engineBereit && ${R('.vs-kipp')} && ${R('#planinhalt .db-kipp')}`, 'Art Nouveau');
      for (const sel of ['.vs-kipp', '.vs-cover', '#planinhalt .db-kipp', '#planinhalt .db-segment']) assert.ok(await ecke(sel) > 0, `${sel} ist rund`);
      assert.equal(await js(`[...${R('#planinhalt .db')}.style].includes('--w-radius')`), true);
      await klick('.planreiter [data-seite="code"]', 'Reiter Code');
      assert.doesNotMatch(await js(`${R('#planinhalt')}.textContent`), /radius-einzel/, 'die Hilfsgröße steht nicht in tokens.css');
      await sende('Page.navigate', { url: `${basis}/app/?bereich=tokenwear&skin=swiss&buehne=vorschau` });
      await bis(`window.engineBereit && ${R('.vs-cover')} && ${R('#welttitel')}.textContent === 'Swiss / Bauhaus'`, 'Swiss');
      assert.equal(await ecke('.vs-cover'), 0, 'eckige Stile bleiben eckig');
    });
    await lauf.test('Leder: helle Schrift auch in der Live-Vorschau des Codes', async () => {
      await sende('Page.navigate', { url: `${basis}/app/?bereich=tokenwear&skin=skeuomorphism&ansicht=bauplan&seite=code` });
      await bis(`window.engineBereit && ${R('#codeprobe')}?.shadowRoot?.querySelector('.karte')`, 'Live-Vorschau');
      assert.equal(await js(`getComputedStyle(${R('#codeprobe')}.shadowRoot.querySelector('.karte')).color`), 'rgb(251, 243, 224)');
      assert.deepEqual(fehler, [], 'keine Fehler in der Seite');
    });

    // Nutzer-Fassung: Posen und Rendern gibt es nur für uns als Entwickler. Zweiter Probe-Server derselben
    // Kopie, der sich als Nutzer-App meldet (TOKENWEAR_FASSUNG=nutzer-probe, werkzeuge/tokenwear/version.mjs), mit eigenen Daten.
    await lauf.test('Nutzer-Fassung: ohne Posen, Renderliste, Fehlkarte und Render-Rechner', async () => {
      const datei2 = join(t, 'tokenwear-nutzer.json'), port2 = await freierPort(), basis2 = `http://localhost:${port2}`;
      writeFileSync(datei2, JSON.stringify({ daten: join(t, 'daten-nutzer'), export: join(t, 'exporte-nutzer'), render: { art: 'ersatz', sekunden: 0.3 } }));
      const ende2 = probenServerStarten(join(kopie, 'server.mjs'), { cwd: kopie, schluessel: SCHLUESSEL,
        env: { ...process.env, ...probeUmgebung(join(t, 'engine-nutzer'), port2, kopie), TOKENWEAR_EINSTELLUNGEN: datei2, TOKENWEAR_FASSUNG: 'nutzer-probe' } });
      try {
        for (let i = 0; i < 300; i++) { try { if ((await fetch(`${basis2}/api/engine`)).ok) break; } catch { /* startet */ } await warte(100); }
        await sende('Page.addScriptToEvaluateOnNewDocument', { source: fensterSkript(basis2) });
        await sende('Page.navigate', { url: basis2 + '/app/?bereich=tokenwear&skin=flat&pose=apose' });
        await bis(`window.engineBereit && ${R('#welttitel')}?.textContent.startsWith('Flat')`, 'Nutzer-Fassung bereit');
        assert.equal(await js(`${R('.dev-marke')}.hidden`), true, 'ohne Marke Dev');
        for (const sel of ['#pose-seg', '#renderliste', '#fehlkarte', '#mixhinweis', '#rendern']) assert.equal(await js(`!!${R(sel)}?.checkVisibility()`), false, `${sel} fehlt in der Nutzer-Fassung`);
        assert.equal(await js(`${R('#app')}.classList.contains('fehlt')`), false, 'pose=apose gilt nur in Dev');
        await klick('#einst', 'Einstellungen');
        await bis(`${R('#blatt.an')}`, 'Einstellungen offen');
        assert.doesNotMatch(await js(`${R('#blatt')}.innerText`), /Render-Rechner/);
        await klick('#e-zu');
        assert.deepEqual(fehler, [], 'Nutzer-Fassung: keine Fehler in der Seite');
      } finally { await ende2(); }
    });
  } finally {
    try { ws?.close(); } catch { /* zu */ }
    if (ch) await chromeBeenden(ch);
    await beenden();
    await ordnerWeg(t);
  }
});
