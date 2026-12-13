// Kleine Fehler, je ein Test, der gegen den alten Stand rot war:
//  - neustart.mjs: 0 neu gestartet, 3 abgelehnt (es arbeitet noch etwas), 1 Fehler, dazu --json
//  - sym() verbirgt Symbole vor Vorleseprogrammen
// Die Engine wird dafür nicht gestartet: ein kleiner Ersatz-Server antwortet auf /api/app/neustart wie der echte.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { freierPort } from './freier-port.mjs';

const wurzel = join(import.meta.dirname, '..');
const lauf = (datei, args, env = {}) => new Promise((ok) => {
  const k = spawn(process.execPath, [join(wurzel, 'werkzeuge', datei), ...args], { cwd: wurzel, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let aus = ''; k.stdout.on('data', (d) => { aus += d; }); k.stderr.on('data', (d) => { aus += d; });
  k.on('close', (code) => ok({ code, aus }));
});

// Ersatz für den Web-Server: antwortet auf POST /api/app/neustart mit dem gegebenen Status und Körper
async function ersatz(status, koerper) {
  const s = createServer((req, res) => { req.resume(); req.on('end', () => { res.writeHead(status, { 'Content-Type': 'application/json', Connection: 'close' }); res.end(JSON.stringify(koerper)); }); });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  return { port: s.address().port, zu: () => new Promise((ok) => s.close(ok)) };
}

test('neustart.mjs: Rückgabe 0 bei Erfolg, 3 bei „es arbeitet noch etwas“, 1 bei Fehler', async () => {
  const faelle = [
    [200, { ok: true, web: { ms: 12, pid: 2, vorher: 1 }, dienst: { stand: 'aktuell' }, waechter: {} }, 0, 'neu'],
    // Erfolgsmeldung mit „arbeitet“ im Text (Dienst wartet auf einen Chat): trotzdem 0, der Web-Server ist neu
    [200, { ok: true, web: { ms: 12, pid: 2, vorher: 1 }, dienst: { stand: 'wartet', wartetAuf: [{ titel: 'x', status: 'arbeitet' }] }, waechter: {} }, 0, 'neu'],
    [409, { fehler: 'Im Web-Server läuft noch: 3D-Render. Neu starten, wenn es fertig ist, oder mit „trotzdem“.', laeuft: ['3D-Render'] }, 3, 'besetzt'],
    [200, { ok: false, web: { fehler: 'kaputt. Der alte Web-Server läuft weiter.' }, dienst: { stand: 'aktuell' }, waechter: {} }, 1, 'fehler'],
  ];
  for (const [status, koerper, code, ergebnis] of faelle) {
    const e = await ersatz(status, koerper);
    try {
      const t = await lauf('neustart.mjs', ['--port', String(e.port)]);
      assert.equal(t.code, code, `Text-Modus, HTTP ${status}: ${t.aus}`);
      const j = await lauf('neustart.mjs', ['--port', String(e.port), '--json']);
      assert.equal(j.code, code, `JSON-Modus, HTTP ${status}: ${j.aus}`);
      assert.equal(JSON.parse(j.aus.trim().split('\n').pop()).ergebnis, ergebnis);
    } finally { await e.zu(); }
  }
  // keine Engine auf dem Port: Fehler (1)
  const leer = await freierPort();
  const t = await lauf('neustart.mjs', ['--port', String(leer), '--json']);
  assert.equal(t.code, 1, t.aus);
  assert.equal(JSON.parse(t.aus.trim()).ergebnis, 'fehler');
});

test('Symbole: sym() setzt aria-hidden="true", auch mit Klasse und gefüllt', async () => {
  const { sym } = await import('../public/symbole.js');
  for (const s of [sym('box'), sym('box', 'ok'), sym('box', 'voll')]) assert.match(s, /^<svg [^>]*aria-hidden="true"/);
});

test('Projektkopie der Server-Tests: alle Dateien, die Git kennt, nichts Ignoriertes, keine Testdateien', async () => {
  const { projektKopie } = await import('./projekt-kopie.mjs');
  const { mkdirSync, writeFileSync, existsSync } = await import('node:fs');
  const { spawnSync } = await import('node:child_process');
  const t = mkdtempSync(join(tmpdir(), 'kopie-')), q = join(t, 'q'), z = join(t, 'z');
  try {
    for (const [f, inhalt] of [['server.mjs', '//'], ['web/werkzeuge/stile.mjs', '//'], ['werkzeuge/a.mjs', '//'], ['werkzeuge/.venv/gross.bin', 'x'], ['tests/a.test.mjs', '//'], ['tests/hilfe.mjs', '//'], ['.gitignore', '.venv/\n']]) {
      mkdirSync(join(q, f, '..'), { recursive: true }); writeFileSync(join(q, f), inhalt);
    }
    spawnSync('git', ['init', '-q'], { cwd: q });
    projektKopie(q, z);
    assert.ok(existsSync(join(z, 'web', 'werkzeuge', 'stile.mjs')), 'Datei aus einem weiteren Ordner');
    assert.ok(existsSync(join(z, 'werkzeuge', 'a.mjs')) && existsSync(join(z, 'server.mjs')) && existsSync(join(z, 'tests', 'hilfe.mjs')));
    assert.ok(!existsSync(join(z, 'werkzeuge', '.venv')), 'was .gitignore ausschließt, bleibt weg');
    assert.ok(!existsSync(join(z, 'tests', 'a.test.mjs')), 'keine Testdateien');
  } finally { rmSync(t, { recursive: true, force: true }); }
});

test('Mac-Hülle: Bildvorschau wartet nach der festen Zeit auf Schriften und sichtbare Bilder', () => {
  // Am Gerät nur mit gebauter App nachstellbar (sieben Apps mit --vorschau zugleich); hier am Text von bild(_:) in main.swift
  const m = readFileSync(join(wurzel, 'app', 'Sources', 'Engine', 'main.swift'), 'utf8'), bild = m.slice(m.indexOf('func bild('), m.indexOf('takeSnapshot', m.indexOf('func bild(')));
  assert.match(bild, /document\.fonts\.status/); assert.match(bild, /document\.images/);
});
