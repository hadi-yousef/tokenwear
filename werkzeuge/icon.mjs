#!/usr/bin/env node
// Symbol der App, an einer Stelle für app/bauen.sh, app/dev.mjs und werkzeuge/mac-paket.mjs: Ein Bild app/icon.png (1024 × 1024) geht vor
// app/icon.swift (im Code gezeichnet). Wer das Symbol tauschen will, legt nur app/icon.png ab. Ohne beides bekommt die App das Standard-Symbol.
// Daraus entstehen AppIcon.icns (alle Größen) und auf Wunsch public/favicon.png (64 px) für den Browser-Tab.
//   node werkzeuge/icon.mjs <app-ordner> --icns <ziel.icns> --bild <icon-1024.png> --arbeit <ordner> [--favicon <png>] [--immer]
//   Rückgabe: 0 Symbol da (neu gezeichnet oder aktuell), 3 kein Symbol (weder icon.png noch icon.swift), 1 Fehler
// Programme: swift, sips und iconutil aus dem PATH (Prüfungen legen Ersatz-Programme davor).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

export const GROESSEN = [16, 32, 128, 256, 512];
export function iconQuelle(app) {
  for (const [art, name] of [['bild', 'icon.png'], ['code', 'icon.swift']]) { const datei = join(app, name); if (existsSync(datei)) return { art, datei }; }
  return null;
}
const standardLauf = (prog, args, opt = {}) => {
  const r = spawnSync(prog, args, { encoding: 'utf8', ...opt });
  if (r.error || r.status !== 0) throw new Error(`${prog} ${args.join(' ')}: ${r.error?.message ?? (r.stderr || r.stdout).trim().split('\n').slice(-3).join(' ')}`);
  return r;
};
const zeit = (p) => (existsSync(p) ? statSync(p).mtimeMs : 0);

// Zeichnet nur neu, wenn die Quelle neuer ist als icns (oder immer). Gibt { quelle, neu, icns, bild } zurück oder null ohne Quelle.
export function iconBauen(app, { icns, bild, arbeit, favicon = null, immer = false, lauf = standardLauf } = {}) {
  const q = iconQuelle(app); if (!q) return null;
  const neu = immer || !existsSync(icns) || !existsSync(bild) || zeit(q.datei) > zeit(icns);
  if (neu) {
    mkdirSync(arbeit, { recursive: true });
    if (q.art === 'bild') lauf('sips', ['-z', '1024', '1024', q.datei, '--out', bild]);
    else lauf('swift', [q.datei, bild], { cwd: app, timeout: 300e3 });
    const set = join(arbeit, 'AppIcon.iconset'); rmSync(set, { recursive: true, force: true }); mkdirSync(set, { recursive: true });
    for (const s of GROESSEN) {
      lauf('sips', ['-z', String(s), String(s), bild, '--out', join(set, `icon_${s}x${s}.png`)]);
      lauf('sips', ['-z', String(2 * s), String(2 * s), bild, '--out', join(set, `icon_${s}x${s}@2x.png`)]);
    }
    lauf('iconutil', ['-c', 'icns', set, '-o', icns]);
  }
  // Browser-Tab bei jedem Bau aus demselben Bild, auch wenn das Symbol schon gezeichnet war
  if (favicon && existsSync(bild)) lauf('sips', ['-z', '64', '64', bild, '--out', favicon]);
  return { quelle: q, neu, icns, bild };
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  const { values: v, positionals: p } = parseArgs({ allowPositionals: true, options: { icns: { type: 'string' }, bild: { type: 'string' }, arbeit: { type: 'string' }, favicon: { type: 'string' }, immer: { type: 'boolean' } } });
  if (p.length !== 1 || !v.icns || !v.bild || !v.arbeit) { console.error('Aufruf: node werkzeuge/icon.mjs <app-ordner> --icns <ziel> --bild <png> --arbeit <ordner> [--favicon <png>] [--immer]'); process.exit(2); }
  try {
    const r = iconBauen(resolve(p[0]), { icns: resolve(v.icns), bild: resolve(v.bild), arbeit: resolve(v.arbeit), favicon: v.favicon ? resolve(v.favicon) : null, immer: !!v.immer });
    if (!r) process.exitCode = 3;
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
