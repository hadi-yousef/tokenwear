import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ersetzen } from '../plattform.mjs';
import { lebt } from './plattform.mjs';

export class TokenwearFehler extends Error {
  constructor(text, code, status = 409) { super(text); this.code = code; this.status = status; }
}
export function lesen(datei, anfang) {
  try { return JSON.parse(readFileSync(datei, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return anfang(); throw e; }
}
export function schreiben(datei, wert) {
  writeFileSync(datei + '.teil', JSON.stringify(wert, null, 2) + '\n', { mode: 0o600 });
  ersetzen(datei + '.teil', datei);
}

// Kurze Schreibvorgänge nach Ticketnummer ordnen (Lamports Bäckerei-Algorithmus).
// Jeder Teilnehmer entfernt nur sein eigenes Ticket. Eine tote Prozessnummer hält niemanden auf.
export function gesperrt(daten, aktion) {
  const ordner = join(daten, '.schreibsperre');
  mkdirSync(ordner, { recursive: true });
  const ich = process.pid + '-' + randomUUID(), datei = join(ordner, ich);
  function tickets() {
    const aus = [];
    for (const id of readdirSync(ordner)) {
      if (id === ich || id.endsWith('.teil')) continue;
      if (!lebt(Number(id.split('-')[0]))) { rmSync(join(ordner, id), { force: true }); continue; }
      try { aus.push({ id, nr: Number(readFileSync(join(ordner, id), 'utf8')) }); }
      catch (e) {
        if (e.code === 'ENOENT') continue;
        if (e.code === 'EBUSY' || e.code === 'EPERM' || e.code === 'EACCES') { aus.push({ id, nr: 0 }); continue; }
        throw e;
      }
    }
    return aus;
  }
  writeFileSync(datei, '0', { flag: 'wx' });
  try {
    const nr = 1 + Math.max(0, ...tickets().map(t => t.nr));
    schreiben(datei, nr);
    const bis = Date.now() + 5000, pause = new Int32Array(new SharedArrayBuffer(4));
    while (tickets().some(t => !t.nr || t.nr < nr || (t.nr === nr && t.id < ich))) {
      if (Date.now() >= bis) throw new TokenwearFehler('Daten werden gerade geschrieben', 'gesperrt');
      Atomics.wait(pause, 0, 0, 10);
    }
    return aktion();
  } finally { rmSync(datei, { force: true }); }
}
