// Verzeichnis der Aktionen: Jede Aktion der App ist ein Werkzeug für Agenten (Claude Code, Codex und andere über den MCP-Server „engine“,
// engine-mcp.mjs), damit der Nutzer sieht, was passiert, und Agenten die App unmittelbar bedienen. Ein Eintrag:
//   name          a–z, 0–9, _ (vorn ein Buchstabe), höchstens 40 Zeichen; heißt bei Claude Code mcp__engine__<name>
//   beschreibung  was es tut, für den Agenten
//   eingabe       Felder als { feld: "Beschreibung" } (Text, Pflicht) oder schema: ein volles JSON-Schema
//   weg           "POST /api/app/lager/neu" oder "POST /api/app/lager/:id/oeffnen": ein Weg des Web-Servers. :feld kommt aus der Eingabe in den Pfad,
//                 der Rest bei GET in die Abfrage, sonst als JSON in den Körper (abfrage: [felder] auch bei POST in die Abfrage).
//                 Ohne weg führt die offene App es aus (public/app-werkzeuge.js, eigene in public/app-werkzeuge-eigen.js).
//   aendert       true: ändert etwas (Daten, Ansicht, öffnet etwas auf dem Bildschirm). Fehlt es: bei GET false, sonst true.
//   stufe         harmlos (Vorgabe) | fragt: Riskantes (löschen, veröffentlichen, senden, hochladen, Geld) fragt den Nutzer IMMER mit einer Karte
//                 im Fenster, auf jeder Stufe der Rechte, nie mit „Immer“
//   satz          eine Zeile für die Live-Anzeige, {feld} wird ersetzt („legt im Lager »{titel}« an“)
//   braucht       (0.6.2) nur anbieten, wenn es diese Datei in der Engine gibt ("werkzeuge/lernen.mjs"): Kurse, Notizbücher und Aufbauten hängen am Modul,
//                 nicht an einem Bereich. Wer sie nicht will: aktionen.ohne
//   bereich       nur anbieten, wenn engine.json diesen Bereich hat; zeigt: { bereich, markiere } öffnet nach dem Erfolg den Bereich und markiert kurz
//                 die Zeile, deren Kennung im Ergebnis unter markiere steht (Pfad mit Punkten, z. B. "eintrag.id")
//   befehl statt weg: ein Befehl der Engine als feste Liste, nie als Shell-Text: ["node", "werkzeuge/drucker.mjs", "pause"].
//                 Eingaben gehen nur als einzelne Argumente hinein, über Platzhalter, die ein ganzes Element sind:
//                   "{feld}"            Pflicht, ein Argument            "{?feld}"            freiwillig, fehlt es, fällt es weg
//                   "{--name:feld}"     --name und der Wert; bei true nur --name, bei false oder ohne Wert nichts
//                   "{--name:feld...}"  je Wert einer Liste --name und der Wert          "{feld...}"  jeder Wert einer Liste ein Argument
//                 Werte, die mit „-“ beginnen, sind keine Eingabe (sonst würden sie zu Schaltern); die ersten zwei Elemente sind fest (Programm und
//                 Skript), hinter -e, -c, --eval steht nie ein Platzhalter, kein Shell-Programm. Der Agenten-Dienst führt ihn im Ordner der Engine aus,
//                 zeigt jede Zeile der Ausgabe live und lässt ihn weiterlaufen, wenn er länger braucht als warten (Sekunden, Vorgabe 50: unter der
//                 Vorgabe von Codex für Werkzeuge, 60 s); Stand und Abbruch mit befehl_stand und befehl_abbrechen. frist (Sekunden, Vorgabe 1800)
//                 beendet ihn hart. aendert fehlt: ja.
// Eigene Aktionen einer Engine stehen in engine.json unter aktionen.eigene (dieselben Felder; Liste agent.werkzeuge von Fassung 1 gilt weiter). Eine eigene
// Aktion mit dem Namen einer eingebauten ersetzt sie; aktionen.ohne: ["asset_oeffnen", …] nimmt eingebaute
// ohne Ersatz heraus (ihr Weg braucht dann einen Grund in aktionen.keinWerkzeug, wenn es ihn noch gibt). Wege
// ohne Werkzeug mit Grund unter aktionen.keinWerkzeug: [{ "weg": "POST /api/app/x/*", "grund": "…" }]. Die Pflichtprüfung verlangt, dass jeder Weg des
import { bereicheMitNamen } from './paket-namen.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { anrede } from './nutzer.mjs';

export const NAME = /^[a-z][a-z0-9_]{1,39}$/;
export const STUFEN = ['harmlos', 'fragt'];
// Wege, die nur der Nutzer im Fenster darf: nie ein Werkzeug.
// Ein Werkzeug darauf wird abgewiesen; sonst gälte ein Aufruf dort wie aus dem Fenster (fenster.mjs, agentWegErlauben).
export const VORBEHALTEN = ['* /api/app/fenster', '* /api/app/fenster/*', '* /api/app/aktionen', '* /api/app/aktionen/*'];
export const WEG = /^(GET|POST|PUT|PATCH|DELETE) (\/api\/[\w\-./:*]*)$/;
const NUR_LESEN = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const kurz = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
// Felder als JSON-Schema: { titel: 'Beschreibung' } Pflicht, { '?art': 'Beschreibung' } freiwillig, Wert als [Beschreibung, Typ] für andere Typen
function felder(o = {}) {
  const props = {}, pflicht = [];
  for (const [k0, v] of Object.entries(o)) {
    const frei = k0.startsWith('?'), k = frei ? k0.slice(1) : k0, [b, typ = 'string'] = Array.isArray(v) ? v : [v];
    props[k] = { type: typ, description: kurz(b, 300), ...(typ === 'array' ? { items: { type: 'string' } } : {}) }; if (!frei) pflicht.push(k);
  }
  return { type: 'object', properties: props, ...(pflicht.length ? { required: pflicht } : {}) };
}

// Eingebaute Aktionen der Vorlage. Wege des Servers: werkzeuge/web.mjs und die Module dort. Ohne weg: die offene App oder der Chat (ort).
function eingebaut(N, bereiche) {
  const b = (id) => bereiche.find((x) => x.id === id);
  const bereichName = (id) => b(id)?.name ?? kurz(id, 40);
  const w = [
    // ── App (ohne Weg): was der Nutzer sieht, Ansicht wechseln, Rückfragen mit einem Klick ──
    { name: 'frage_stellen', ort: 'chat', aendert: false,
      beschreibung: `Stellt ${N.wem} eine Rückfrage als Karte (im Chat oder im Fenster der Engine). Er antwortet mit einem Klick auf eine der Antworten oder schreibt selbst etwas. Nimm es für jede Frage mit festen Antworten, statt im Text zu fragen, und arbeite erst mit seiner Antwort weiter. Ergebnis: { ok, antwort }.`,
      schema: { type: 'object', properties: {
        frage: { type: 'string', description: 'Die Frage, ein kurzer Satz' },
        antworten: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 6, description: '2 bis 6 kurze Antworten zum Antippen, z. B. ["Ja", "Nein"]' },
        kopf: { type: 'string', description: 'Stichwort über der Frage (freiwillig, höchstens drei Wörter)' } }, required: ['frage', 'antworten'] },
      satz: (a) => `fragt dich: ${kurz(a.frage, 200) || 'eine Frage mit Auswahl'}` },
    { name: 'ansicht_lesen', ort: 'seite', aendert: false, beschreibung: `Beschreibt kurz, was ${N.wer} gerade in der App sieht: Bereich, gewählter Eintrag, offene Blätter.`,
      schema: felder(), satz: () => 'sieht nach, was du siehst' },
    { name: 'zustand_lesen', ort: 'seite', aendert: false,
      beschreibung: 'Liest den Zustand der offenen App: Bereich, die gewählte Zeile links mit allen wählbaren Zeilen (links.angebot) und die Werte, die der Bereich selbst meldet. Ergebnis: { ok, zustand }.',
      schema: felder(), satz: () => 'liest den Zustand der App' },
    { name: 'zustand_setzen', ort: 'seite', aendert: true,
      beschreibung: `Ändert den Zustand der offenen App: Bereich wechseln, eine Zeile links wählen (ein Wert aus links.angebot von zustand_lesen) und Werte, die der Bereich kennt. Im Agent-Chat erlaubt ${N.wer} es auf einer Karte, außer er hat dir das Arbeiten ohne Karte erlaubt. Ergebnis: { ok, zustand }.`,
      schema: { type: 'object', properties: {
        ...(bereiche.length ? { bereich: { type: 'string', enum: bereiche.map((x) => x.id) } } : {}),
        links: { type: 'string', description: 'Wert der Zeile links (links.angebot[].wert aus zustand_lesen)' },
        werte: { type: 'object', description: 'Werte, die der Bereich selbst kennt (zustand.bereichWerte aus zustand_lesen)' } } },
      satz: (a) => `ändert die Ansicht: ${[a.bereich && `öffnet ${bereichName(a.bereich)}`, a.links && `wählt ${kurz(a.links, 60)}`, a.werte && 'setzt Werte'].filter(Boolean).join(', ') || 'nichts'}`,
      pruefen: (a) => (a.bereich !== undefined && !b(a.bereich) ? `Bereich unbekannt: ${kurz(a.bereich, 40)}. Möglich: ${bereiche.map((x) => x.id).join(', ')}`
        : a.bereich === undefined && a.links === undefined && a.werte === undefined ? 'zustand_setzen braucht bereich, links oder werte.' : '') },
    ...(bereiche.length ? [{ name: 'ansicht_oeffnen', ort: 'seite', aendert: false,
      beschreibung: `Öffnet einen Bereich der App: ${bereiche.map((x) => `${x.id} (${x.name})`).join(', ')}. Ergebnis: was ${N.wer} danach sieht.`,
      schema: { type: 'object', properties: { bereich: { type: 'string', enum: bereiche.map((x) => x.id) } }, required: ['bereich'] },
      satz: (a) => `öffnet ${b(a.bereich)?.name ?? (kurz(a.bereich, 40) || 'einen Bereich')}`,
      pruefen: (a) => (b(a.bereich) ? '' : `Bereich unbekannt: ${kurz(a.bereich, 40) || '(leer)'}. Möglich: ${bereiche.map((x) => x.id).join(', ')}`) }] : []),

    // ── Engine ──
    { name: 'engine_lesen', weg: 'GET /api/engine', beschreibung: 'Name, Zweck und Bereiche dieser Engine.', satz: 'liest, was die Engine kann' },
    { name: 'engine_stand_lesen', weg: 'GET /api/app/neustart', beschreibung: 'Stand der Prozesse der Engine: Wächter, Web-Server, Agenten-Dienst (laufen sie, ist der Code aktuell).', satz: 'liest den Stand der Engine' },
    { name: 'engine_neustarten', weg: 'POST /api/app/neustart', stufe: 'fragt', eingabe: { '?dienst': ['true: auch den Agenten-Dienst neu starten (wartet, bis kein Chat arbeitet)', 'boolean'] },
      beschreibung: `Startet den Web-Server der Engine neu, damit geänderter Code gilt (laufende Chats bleiben). ${N.Wer} erlaubt es jedes Mal auf einer Karte.`, satz: 'startet die Engine neu' },

    // ── Befehle: was Agenten sonst im Terminal riefen, jetzt sichtbar und mit Stand ──
    { name: 'pflicht_pruefen', befehl: ['node', 'werkzeuge/check.mjs'], frist: 1800,   // Frist: das Zehnfache des längsten gemessenen Laufs der Vorlage
      beschreibung: 'Startet die Pflichtprüfung (npm run check): Syntax, engine.json, Werkzeuge, Probelauf, alle Tests. Läuft sie länger als die Wartezeit, kommt eine Kennung des Laufs: Stand mit befehl_stand, Abbruch mit befehl_abbrechen.', satz: 'startet die Pflichtprüfung' },
  ];
  return w;
}

// Wege und Befehle ohne Werkzeug, mit Grund (eingebaut). Eine Engine ergänzt eigene in engine.json → aktionen.keinWerkzeug:
//   { "weg": "POST /api/app/x/*", "grund": "…" } oder { "befehl": "werkzeuge/x.mjs", "grund": "…" } (Skript, das ein Agent laut AGENTS.md ruft)
export const KEIN_WERKZEUG = [
  { weg: '* /api/app/fenster', grund: 'Fenster-Schlüssel: nie für Agenten' },
  { weg: '* /api/app/fenster/*', grund: 'Fenster-Schlüssel: nie für Agenten' },
  { weg: '* /api/app/aktionen', grund: 'die Werkzeuge selbst: Live-Anzeige und Karten im Fenster' },
  { weg: '* /api/app/aktionen/*', grund: 'die Werkzeuge selbst: Live-Anzeige, Karten im Fenster, Ergebnisse der App, letzte Aktionen' },
  { befehl: 'werkzeuge/neustart.mjs', grund: 'Werkzeug engine_neustarten (Weg POST /api/app/neustart) tut dasselbe' },
];

// Befehle: Platzhalter (siehe oben) und was nie mit einer Eingabe stehen darf
const PLATZ = /^\{(\?)?(?:(--?[A-Za-z][\w-]*):)?([A-Za-z_]\w*)(\.\.\.)?\}$/;
// sh, bash, zsh: nur mit einem festen Skript an zweiter Stelle, das nicht mit „-“ beginnt (also nie -c, -s, -i);
// alles danach geht an das Skript. Andere Shells (cmd, PowerShell, fish …) nie.
const SKRIPT_SHELL = /(^|[\\/])(sh|bash|zsh)$/i;
const SHELL = /(^|[\\/])(fish|dash|ksh|csh|tcsh|cmd(\.exe)?|powershell(\.exe)?|pwsh(\.exe)?)$/i;
const AUSFUEHREN = /^(-e|-c|-p|--eval|--print|-r|--require|--import|--loader|-m)$/;
export function befehlPruefen(t, felder = {}) {
  if (!Array.isArray(t) || t.length < 2 || !t.every((x) => typeof x === 'string' && x.length && x.length <= 300 && !x.includes('\0'))) return 'befehl muss eine Liste aus mindestens zwei Texten sein (Programm, Skript, …)';
  if (PLATZ.test(t[0]) || PLATZ.test(t[1]) || /[{}]/.test(t[0] + t[1])) return 'Programm und Skript (die ersten zwei Elemente) müssen fest sein';
  if (SHELL.test(t[0])) return 'kein Shell-Programm: den Befehl als Liste schreiben';
  if (SKRIPT_SHELL.test(t[0]) && (t[1].startsWith('-') || !/\.(sh|zsh|bash)$|(^|\/)werkzeuge\//.test(t[1]))) return `${t[0]} nur mit einem Skript an zweiter Stelle (etwa "werkzeuge/x.sh"), nie mit Schaltern wie -c`;
  for (let i = 2; i < t.length; i++) {
    if (!/[{}]/.test(t[i])) continue;
    const m = PLATZ.exec(t[i]); if (!m) return `„${t[i]}“: ein Platzhalter ist ein ganzes Element wie "{feld}", "{?feld}", "{--name:feld}"`;
    if (AUSFUEHREN.test(t[i - 1])) return `kein Platzhalter hinter ${t[i - 1]} (das wäre Code als Eingabe)`;
    if (!Object.hasOwn(felder, m[3])) return `Platzhalter {${m[3]}} ohne Feld in eingabe`;
  }
  return '';
}
// Argumente aus der Vorlage und den Eingaben. Wirft mit einem Satz für den Agenten, wenn eine Eingabe nicht passt.
export function befehlArgumente(t, args = {}) {
  const a = args && typeof args === 'object' && !Array.isArray(args) ? args : {}, aus = [];
  const wert = (feld, v) => {
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
    if (typeof v !== 'string') throw new Error(`${feld}: nur Text oder Zahl`);
    if (v.startsWith('-')) throw new Error(`${feld}: ein Wert darf nicht mit „-“ beginnen`);
    if (v.includes('\0') || v.length > 8000) throw new Error(`${feld}: Wert zu lang oder mit Nullzeichen`);
    return v;
  };
  for (const x of t) {
    const m = PLATZ.exec(x); if (!m) { aus.push(x); continue; }
    const [, frei, schalter, feld, viele] = m, v = a[feld];
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) { if (frei || schalter) continue; throw new Error(`${feld} fehlt`); }
    if (schalter && typeof v === 'boolean') { if (v) aus.push(schalter); continue; }
    for (const w of viele ? [v].flat() : [v]) aus.push(...(schalter ? [schalter, wert(feld, w)] : [wert(feld, w)]));
  }
  return aus;
}
// Skript eines Befehls (für die Abdeckung): das erste Element mit werkzeuge/ oder einer Endung eines Skripts
export const befehlSkript = (t) => (Array.isArray(t) ? t : []).slice(1).find((x) => /(^|\/)werkzeuge\/|\.(mjs|js|cjs|py|sh)$/.test(x))?.replace(/^\.\//, '') ?? null;

// Muster eines Wegs: "POST /api/app/lager/:id/oeffnen" → { methode, teile }; * als Methode heißt jede, * als letztes Teil alles darunter
export function wegMuster(weg) {
  const m = /^(\*|GET|POST|PUT|PATCH|DELETE) (\/\S*)$/.exec(String(weg ?? '').trim()); if (!m) return null;
  return { methode: m[1], teile: m[2].split('/').filter(Boolean) };
}
// Passt ein Weg (Methode, Pfad ohne Abfrage) auf ein Muster? :x passt auf ein Teil, * am Ende auf alles darunter (mindestens ein Teil)
export function passt(muster, methode, pfad) {
  if (!muster || (muster.methode !== '*' && muster.methode !== methode && !(methode === 'HEAD' && muster.methode === 'GET'))) return false;
  const p = String(pfad).split('?')[0].split('/').filter(Boolean), t = muster.teile;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '*' && i === t.length - 1) return p.length > i;
    if (i >= p.length) return false;
    if (t[i] !== p[i] && !t[i].startsWith(':')) return false;
  }
  return p.length === t.length;
}

// Das Verzeichnis einer Engine: eingebaute Aktionen und eigene aus engine.json (aktionen.eigene, alt: agent.werkzeuge). fehler: übersprungene Einträge
export function aktionen(wurzel, { engine: e = null } = {}) {
  let engine = e;
  if (!engine) try { engine = JSON.parse(readFileSync(join(wurzel, 'engine.json'), 'utf8')); } catch { engine = {}; }
  const N = anrede(engine.nutzer);
  const bereiche = bereicheMitNamen(engine).filter((x) => x && typeof x.id === 'string').map((x) => ({ id: x.id, name: kurz(x.name ?? x.id, 40) }));
  const fehler = [], alle = [];
  let vonAussen = engine.aktionen?.vonAussen;
  if (vonAussen === undefined) vonAussen = 'selbst';   // ältere Konfigurationen ohne diesen Eintrag
  if (!['selbst', 'fragen', 'lesen'].includes(vonAussen)) {
    fehler.push('aktionen.vonAussen muss selbst, fragen oder lesen sein. Bis zur Korrektur gilt lesen.');
    vonAussen = 'lesen';
  }
  const eintragen = (roh, eigen) => {
    const name = String(roh?.name ?? ''), weg = roh?.weg === undefined ? null : wegMuster(roh.weg), befehl = roh?.befehl === undefined ? null : roh.befehl;
    const grund = !NAME.test(name) ? 'Name nur aus a–z, 0–9 und _, mit einem Buchstaben vorn'
      : alle.some((x) => x.name === name) ? 'Name doppelt'
      : !kurz(roh.beschreibung, 1) ? 'Beschreibung fehlt'
      : roh.weg !== undefined && (!weg || weg.methode === '*' || !WEG.test(String(roh.weg).trim()) || weg.teiles?.includes('*')) ? `weg „${kurz(roh.weg, 80)}“ ist kein Weg wie "POST /api/app/x/:id"`
      : roh.stufe !== undefined && !STUFEN.includes(roh.stufe) ? `stufe nur ${STUFEN.join(' oder ')}`
      : weg && befehl ? 'weg oder befehl, nicht beides'
      : weg && VORBEHALTEN.some((v) => { const m = wegMuster(v), p = '/' + weg.teile.map((t) => (t.startsWith(':') ? 'x' : t)).join('/'); return passt(m, weg.methode, p) || passt(m, weg.methode, p.replace(/\/\*$/, '/x')); }) ? 'dieser Weg gehört nur dem Nutzer im Fenster (Karten, Rechte, Agent-Chat), kein Werkzeug' : '';
    if (grund) { fehler.push(`${name || '(ohne Name)'}: ${grund}`); return; }
    const schema = roh.schema && typeof roh.schema === 'object' ? roh.schema : felder(roh.eingabe && typeof roh.eingabe === 'object' ? roh.eingabe : {});
    const befehlFehler = befehl ? befehlPruefen(befehl, schema.properties ?? {}) : '';
    if (befehlFehler) { fehler.push(`${name}: ${befehlFehler}`); return; }
    const sek = (v, vorgabe) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.min(Number(v), 7 * 86400) : vorgabe);
    const satzVorlage = typeof roh.satz === 'function' ? null : kurz(roh.satz, 160) || name;
    alle.push({
      name, eigen: !!eigen, beschreibung: kurz(roh.beschreibung, 1500), schema, inputSchema: schema,
      ort: weg ? 'weg' : befehl ? 'befehl' : ['chat', 'lauf'].includes(roh.ort) ? roh.ort : 'seite',
      weg: weg ? String(roh.weg).trim() : null, muster: weg,
      befehl: befehl ? [...befehl] : null, skript: befehl ? befehlSkript(befehl) : null, warten: sek(roh.warten, 50), frist: sek(roh.frist, 1800),
      abfrage: Array.isArray(roh.abfrage) ? roh.abfrage.map(String) : [],
      aendert: roh.aendert === undefined ? (weg ? weg.methode !== 'GET' : !!befehl) : !!roh.aendert,
      stufe: roh.stufe ?? 'harmlos', stufeVon: typeof roh.stufeVon === 'function' ? roh.stufeVon : null,
      bereich: typeof roh.bereich === 'string' ? roh.bereich : null, braucht: typeof roh.braucht === 'string' ? roh.braucht : null,
      zeigt: roh.zeigt && typeof roh.zeigt === 'object' && typeof roh.zeigt.bereich === 'string' ? { bereich: roh.zeigt.bereich, markiere: typeof roh.zeigt.markiere === 'string' ? roh.zeigt.markiere : null } : null,
      satz: typeof roh.satz === 'function' ? roh.satz : (a) => satzVorlage.replace(/\{(\w+)\}/g, (_, k) => kurz(a[k], 80) || '…'),
      pruefen: typeof roh.pruefen === 'function' ? roh.pruefen : null,
    });
  };
  const eigene = [...(Array.isArray(engine.aktionen?.eigene) ? engine.aktionen.eigene : []), ...(Array.isArray(engine.agent?.werkzeuge) ? engine.agent.werkzeuge : [])];
  const ohne = new Set([...(Array.isArray(engine.aktionen?.ohne) ? engine.aktionen.ohne : []), ...eigene.map((x) => x?.name)].filter((n) => typeof n === 'string'));
  for (const x of eingebaut(N, bereiche)) if (!ohne.has(x.name)) eintragen(x, false);   // eigene ersetzen eingebaute gleichen Namens, ohne nimmt sie heraus
  // Stand und Abbruch langer Befehle: nur, wenn es Befehle gibt; der Agenten-Dienst führt sie selbst aus (ort „lauf“). Vor den eigenen,
  // die eigenen stehen am Ende der Liste
  if (alle.some((x) => x.ort === 'befehl') || eigene.some((x) => Array.isArray(x?.befehl))) for (const x of [
    { name: 'befehl_stand', ort: 'lauf', aendert: false, eingabe: { lauf: 'Kennung des Laufs (aus dem Ergebnis des Befehls)', '?ab': ['nur Zeilen ab dieser Nummer', 'number'] },
      beschreibung: 'Stand eines Befehls, der noch läuft oder fertig ist: läuft er, Ende, Dauer und die letzten Zeilen seiner Ausgabe.', satz: 'sieht nach, wie weit der Lauf ist' },
    { name: 'befehl_abbrechen', ort: 'lauf', aendert: true, eingabe: { lauf: 'Kennung des Laufs' }, beschreibung: 'Bricht einen laufenden Befehl ab (er und seine Kinder enden).', satz: 'bricht einen Lauf ab' },
    { name: 'befehle_lesen', ort: 'lauf', aendert: false, beschreibung: 'Die Befehle, die gerade laufen oder eben fertig wurden, mit Kennung, Zustand und letzter Zeile.', satz: 'sieht nach, welche Befehle laufen' },
  ]) eintragen(x, false);
  for (const x of eigene) eintragen(x && typeof x === 'object' ? x : {}, true);
  const kein = [...KEIN_WERKZEUG, ...(Array.isArray(engine.aktionen?.keinWerkzeug) ? engine.aktionen.keinWerkzeug : [])].map((k, i) => {
    const nr = `aktionen.keinWerkzeug[${i - KEIN_WERKZEUG.length}]`, g = kurz(k?.grund, 300);
    if (typeof k?.befehl === 'string') {
      const skript = k.befehl.trim().replace(/^\.\//, '');
      if (!skript || /\s/.test(skript) || !g) { fehler.push(`${nr}: ${!g ? 'grund fehlt' : `befehl „${kurz(k.befehl, 80)}“ ist kein Skript wie "werkzeuge/x.mjs"`}`); return null; }
      return { befehl: skript, grund: g };
    }
    const m = wegMuster(k?.weg);
    if (!m || !g) { fehler.push(`${nr}: ${!m ? `weg „${kurz(k?.weg, 80)}“ ist kein Weg wie "POST /api/app/x/*"` : 'grund fehlt'}`); return null; }
    return { weg: String(k.weg).trim(), muster: m, grund: g };
  }).filter(Boolean);
  // Angeboten wird, was zu den Bereichen der Engine passt; im Verzeichnis (für die Abdeckung) steht alles
  const angebot = alle.filter((x) => (!x.bereich || bereiche.some((b) => b.id === x.bereich)) && (!x.braucht || existsSync(join(wurzel, x.braucht))));
  const finde = (n) => angebot.find((x) => x.name === n) ?? null;
  const stufeVon = (x, a = {}) => (x.stufe === 'fragt' ? 'fragt' : x.stufeVon ? (x.stufeVon(a) === 'fragt' ? 'fragt' : 'harmlos') : 'harmlos');
  return {
    fehler, vonAussen, alle, kein, angebot, finde, stufeVon,
    // Liste für MCP (tools/list): name, description, inputSchema, annotations
    liste: () => angebot.map((x) => ({ name: x.name, description: x.beschreibung, inputSchema: x.schema,
      annotations: x.aendert ? { readOnlyHint: false, destructiveHint: x.stufe === 'fragt', openWorldHint: false } : NUR_LESEN })),
    satz: (n, a) => { try { return finde(n)?.satz(a && typeof a === 'object' ? a : {}) ?? n; } catch { return n; } },
    // Welche Aktion oder welcher Eintrag ohne Werkzeug passt auf diesen Weg? null: keiner (Lücke im Verzeichnis)
    wegVon: (methode, pfad) => alle.find((x) => x.muster && passt(x.muster, methode, pfad)) ?? kein.find((k) => k.muster && passt(k.muster, methode, pfad)) ?? null,
    // Welche Aktion (Befehl) oder welcher Eintrag ohne Werkzeug deckt dieses Skript? (Prüfregel 2c)
    skriptVon: (skript) => alle.find((x) => x.skript === skript || x.befehl?.includes(skript)) ?? kein.find((k) => k.befehl === skript) ?? null,
  };
}

// Anfrage an den Web-Server für eine Aktion mit Weg: Methode, Pfad mit :feldern, Abfrage, Körper
export function wegAnfrage(x, args = {}) {
  const a = args && typeof args === 'object' && !Array.isArray(args) ? { ...args } : {};
  const [methode, pfad0] = x.weg.split(' ');
  const pfad = pfad0.split('/').map((t) => { if (!t.startsWith(':')) return t; const k = t.slice(1), v = a[k]; delete a[k]; return encodeURIComponent(String(v ?? '')); }).join('/');
  const q = new URLSearchParams();
  for (const k of methode === 'GET' ? Object.keys(a) : x.abfrage) if (a[k] !== undefined) { q.set(k, typeof a[k] === 'object' ? JSON.stringify(a[k]) : String(a[k])); delete a[k]; }
  return { methode, pfad: `${pfad}${[...q].length ? `?${q}` : ''}`, koerper: methode === 'GET' ? null : JSON.stringify(a) };
}
