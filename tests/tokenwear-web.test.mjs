import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as warten } from 'node:timers/promises';
import { probe, wurzel } from './tokenwear-hilfen.mjs';
import { freierPort } from './freier-port.mjs';
import { probenServerStarten } from './server-ende.mjs';
import { fenster, nurKoepfe, SCHLUESSEL } from './fenster-kopf.mjs';
import { probeUmgebung } from '../werkzeuge/check-erweiterungen.mjs';

test('Probe-Server: Zustand, Schreiben, Rendern, Bilder, Grenzen und Fenster-Schlüssel', async t => {
  const w = probe(t, { art: 'ersatz', sekunden: 0.03 }), port = await freierPort();
  const basis = 'http://127.0.0.1:' + port, api = basis + '/api/app/tokenwear/';
  const beenden = probenServerStarten(join(wurzel, 'server.mjs'), { cwd: wurzel, schluessel: SCHLUESSEL,
    env: { ...w.env, ...probeUmgebung(join(w.tmp, 'engine'), port, wurzel), CLAUDE_BIN: join(wurzel, 'tests/ersatz-claude.mjs') } });
  // Der Wächter startet Dienst und Web-Prozess. Auch die Vorlage lässt hierfür bei parallelen Tests 30 s Anlauf.
  try {
    const bis = Date.now() + 30000;
    for (;;) {
      try { if ((await fetch(basis + '/api/engine')).ok) break; } catch { /* Start läuft */ }
      assert.ok(Date.now() < bis, 'Probe-Server startet'); await warten(100);
    }
    const post = (weg, o, kopf = fenster(basis)) => fetch(api + weg, {
      method: 'POST', headers: { ...kopf, 'Content-Type': 'application/json' }, body: JSON.stringify(o)
    });
    const get = async weg => (await fetch(api + weg)).json();
    const s = await get('zustand'), b = { skin: 'flat', pose: 'apose' };
    assert.equal(s.garnituren.length, 5); assert.equal(s.aktiv, 'g2'); assert.equal(s.version.fassung, 'dev');
    assert.equal(s.renderer.text, 'Ersatz-Renderer (Probedaten)');
    assert.equal((await get('version')).kannAktualisieren, false);
    assert.equal((await post('garnitur', { name: 'Fremd', belegung: b }, { ...fenster(basis), Origin: 'https://probe.invalid' })).status, 403);
    assert.equal((await post('aktualisieren', { probe: true }, nurKoepfe(basis))).status, 403);
    const g = await (await post('garnitur', { name: 'Werkstatt', belegung: b })).json();
    assert.ok(g.ok, JSON.stringify(g)); assert.equal((await post('aktiv', { id: g.garnitur.id })).status, 200);
    assert.equal((await post('favorit', { skin: 'flat', an: true })).status, 200);
    assert.deepEqual((await get('zustand')).favoriten, ['flat']);
    // DESIGN.md exportieren: in den Ordner für Exporte, nie überschreiben; Im Finder zeigen: nur bekannte Bilder (im Probe-Server öffnet nichts)
    const ex1 = await (await post('export', { belegung: b, titel: 'Probe · Flat' })).json();
    assert.equal(ex1.datei, 'design-probe-flat.md', JSON.stringify(ex1));
    assert.ok(readFileSync(join(w.tmp, 'exporte', 'design-probe-flat.md'), 'utf8').startsWith('# Probe · Flat\n'));
    assert.equal((await (await post('export', { belegung: b, titel: 'Probe · Flat' })).json()).datei, 'design-probe-flat-2.md');
    assert.equal((await post('export', { belegung: { skin: 'gibtsnicht' } })).status, 400);
    assert.equal((await post('zeigen', { bild: 'flat' })).status, 200);
    assert.equal((await post('zeigen', { bild: '../flat' })).status, 404);
    assert.ok(!existsSync(join(w.tmp, 'exporte', 'design-probe-flat-3.md')));
    assert.equal((await post('garnitur/' + g.garnitur.id + '/loeschen', {})).status, 200);
    assert.deepEqual(await (await post('rendern', { belegung: { skin: 'flat' } })).json(), { ok: true, schonDa: true });
    const job = await (await post('rendern', { belegung: b })).json(); assert.ok(job.render?.id);
    // Ein lokaler Ersatz-Auftrag wartet 30 ms; großzügige Obergrenze für den parallelen Pflichtlauf.
    const ende = Date.now() + 10000;
    while ((await get('renders')).renders.at(-1)?.zustand !== 'fertig') { assert.ok(Date.now() < ende, 'Render fertig'); await warten(50); }
    const bild = (await get('zustand')).bilder.find(x => x.id === job.render.bild);
    assert.equal(bild.art, 'gerendert');
    const r = await fetch(basis + bild.figur); assert.equal(r.headers.get('content-type'), 'image/webp');
    assert.deepEqual(Buffer.from(await r.arrayBuffer()), readFileSync(join(wurzel, 'public/tokenwear/bilder/figur/flat.webp')));
    for (const weg of ['bild/andere/flat.webp', 'bild/figur/%2Fprobe.webp', 'bild/figur/..%2Fdatei.webp']) assert.equal((await fetch(api + weg)).status, 404);
    writeFileSync(w.datei, JSON.stringify({ daten: w.daten, export: join(w.tmp, 'exporte'), render: null }));
    const ohne = await post('rendern', { belegung: { skin: 'aqua', pose: 'apose' } });
    assert.equal(ohne.status, 409); assert.equal((await ohne.json()).code, 'kein-renderer');
  } finally { await beenden(); }
});
