import { fork, spawn, spawnSync } from 'node:child_process';
import { closeSync, mkdirSync, openSync } from 'node:fs';
import { dirname } from 'node:path';

const lauf = (prog, args, { timeout = 20000, input } = {}) => {
  const r = spawnSync(prog, args, { encoding: 'utf8', timeout, input, maxBuffer: 64 * 1024 * 1024 });
  return { code: r.error ? -1 : r.status, aus: r.stdout ?? '', fehler: r.error ? r.error.message : (r.stderr ?? '') };
};

export const istMac = process.platform === 'darwin';
export function prozesse() {
  const r = lauf('ps', ['-axww', '-o', 'pid=,ppid=,command=']);
  if (r.code !== 0) return [];
  return r.aus.split('\n').map((z) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(z)).filter(Boolean).map(([, pid, ppid, befehl]) => ({ pid: Number(pid), ppid: Number(ppid), befehl }));
}
export function plistWert(datei, schluessel) {
  const r = lauf('plutil', ['-extract', schluessel, 'raw', '-o', '-', datei]);
  return r.code === 0 ? r.aus.trim() : null;
}

export function zipAuspacken(zip, ziel) {
  const r = lauf('ditto', ['-x', '-k', zip, ziel], { timeout: 600000 });
  return { ok: r.code === 0, text: (r.fehler || r.aus).trim() };
}
// Team-Kennung (Developer ID) einer signierten App; null bei ad hoc oder ohne Signatur. Nur lesen.
export function teamKennung(app) {
  const r = lauf('codesign', ['-dv', '--verbose=2', app], { timeout: 60000 });
  const m = /^TeamIdentifier=([A-Z0-9]{10})$/m.exec(`${r.fehler}\n${r.aus}`);
  return m && /^Authority=Developer ID Application:/m.test(r.fehler) ? m[1] : null;
}
// Signatur eines App-Pakets prüfen (alles im Paket, streng); nur prüfen, nichts ändern. Mit team und kennung zusätzlich: genau dieser Entwickler
// (Developer ID, Zertifikatskette von Apple) hat genau diese App signiert. Ohne diese Bedingung bestand eine ad hoc signierte Fremd-App mit gleicher
// Kennung.
export function appPruefen(app, { team = null, kennung = null } = {}) {
  const a = ['--verify', '--deep', '--strict'];
  if (team !== null || kennung !== null) {
    if (!/^[A-Z0-9]{10}$/.test(String(team)) || !/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(String(kennung))) return { ok: false, text: 'Team-Kennung oder Kennung fehlt oder hat eine falsche Form' };
    a.push(`-R=anchor apple generic and certificate leaf[field.1.2.840.113635.100.6.1.13] exists and certificate leaf[subject.OU] = "${team}" and identifier "${kennung}"`);
  }
  const r = lauf('codesign', [...a, app], { timeout: 120000 });
  return { ok: r.code === 0, text: (r.fehler || r.aus).trim() };
}
// Die eigene App durch eine geprüfte neue Fassung ersetzen. Ausnahme von „nie Prozesse beenden“: nur auf Klick des Nutzers und nur die Prozesse,
// deren Programm in genau diesem App-Paket liegt (Hülle, Server, Befehle), keine fremden. Ein Helfer in eigener Prozessgruppe wartet kurz, beendet
// sie, legt die alte Fassung zur Seite (die vorige bleibt zum Zurückgehen), legt die neue an ihren Platz und öffnet sie. Misslingt das Ersetzen, kommt
// die alte Fassung zurück. Protokoll: <protokoll>.
export function selbstErsetzen({ alt, neu, ziel = alt, vorige, pids, protokoll }) {
  if (process.env.ENGINE_NICHT_OEFFNEN === '1') return { ok: true, text: `Würde ersetzen: ${alt} durch ${neu} an ${ziel} (vorige nach ${vorige})` };
  if (!istMac) return { ok: false, text: 'Aktualisieren braucht macOS.' };
  if (pids.some(p => !Number.isInteger(p) || p <= 1)) return { ok: false, text: 'Ungültige Prozessnummer' };
  const eigene = pids.filter(p => p !== process.pid).map(String);
  const skript = `
alt="$1"; neu="$2"; ziel="$3"; vorige="$4"; oeffnen="$5"
shift 5
frei() { [ ! -e "$1" ] && [ ! -L "$1" ]; }
zielePruefen() {
  frei "$vorige" || { echo "Sicherungsziel schon belegt: $vorige"; exit 1; }
  [ "$alt" = "$ziel" ] || frei "$ziel" || { echo "Ziel schon belegt: $ziel"; exit 1; }
}
zurueck() {
  if frei "$alt" && mv -hn "$vorige" "$alt" && frei "$vorige"; then
    "$oeffnen" "$alt"
  else
    echo "Alte Fassung liegt in $vorige"
  fi
  exit 1
}
sleep 1
mkdir -p "$(dirname "$vorige")" || exit 1
sperre="$vorige.sperre"
mkdir "$sperre" || { echo "Sicherungsziel bereits in Benutzung: $vorige"; exit 1; }
trap 'rmdir "$sperre"' EXIT
zielePruefen
for p do kill -TERM "$p" 2>/dev/null; done
for i in $(seq 1 40); do
  weg=1
  for p do kill -0 "$p" 2>/dev/null && weg=0; done
  [ "$weg" = 1 ] && break
  sleep 0.5
done
[ "$weg" = 1 ] || { echo "App läuft noch"; exit 1; }
zielePruefen
mv -hn "$alt" "$vorige" && frei "$alt" || { echo "Alte Fassung ließ sich nicht verschieben"; exit 1; }
# Bei gleichem Dateinamen verhindert das Elternverzeichnis als Ziel ein Verschachteln der Apps.
if [ "$(basename "$neu")" = "$(basename "$ziel")" ]; then
  mv -n "$neu" "$(dirname "$ziel")/"
else
  frei "$ziel" && mv -hn "$neu" "$ziel"
fi
if [ "$?" != 0 ] || ! frei "$neu"; then
  echo "Neue Fassung ließ sich nicht nach $ziel legen"
  zurueck
fi
if ! "$oeffnen" "$ziel"; then
  echo "Öffnen fehlgeschlagen: $ziel"
  mv -hn "$ziel" "$neu" && frei "$ziel" && zurueck
  exit 1
fi
echo "fertig: $ziel"`;
  mkdirSync(dirname(protokoll), { recursive: true });
  const aus = openSync(protokoll, 'w');
  const k = spawn('/bin/sh', ['-c', skript, 'aktualisieren', alt, neu, ziel, vorige, process.env.TOKENWEAR_OEFFNEN_ERSATZ || 'open', ...eigene], { detached: true, stdio: ['ignore', aus, aus] });
  k.unref(); closeSync(aus);
  return { ok: true, pid: k.pid, text: `Helfer gestartet (Protokoll ${protokoll})` };
}
// Quarantäne-Markierung von einer schon geprüften neuen Fassung nehmen (nach SHA-256, Kennung, Version und Signatur). Sonst blockt Gatekeeper eine nicht
// notarisierte Fassung beim ersten Öffnen, wenn das Auspacken die Markierung gesetzt hat (gemessen am 11.12.2026: aus einer Sitzung von T3 ausgepackt trug
// die App com.apple.quarantine). Nur diese App, nur dieses Attribut.
export function quarantaeneEntfernen(app) {
  const r = lauf('xattr', ['-dr', 'com.apple.quarantine', app], { timeout: 120000 });
  return { ok: r.code === 0, text: (r.fehler || r.aus).trim() };
}

export function lebt(pid) {
  if (!Number.isSafeInteger(pid) || pid <= 1) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

// Ohne Shell. Beim Abbrechen oder Zeitablauf die ganze Prozessgruppe beenden.
function renderProgramm(render, auftrag, signal) {
  const [programm, ...args] = render.befehl.map(x => x.replaceAll('{auftrag}', () => auftrag));
  return new Promise((ok, nein) => {
    signal.throwIfAborted();
    const gruppe = process.platform !== 'win32';
    const kind = spawn(programm, args, { stdio: ['ignore', 'ignore', 'pipe'], detached: gruppe });
    let text = '', grund = '';
    kind.stderr.setEncoding('utf8').on('data', s => { text = (text + s).slice(-2000); });
    function beenden(meldung) {
      grund = meldung;
      if (!kind.pid) return;
      try { process.kill(gruppe ? -kind.pid : kind.pid, 'SIGKILL'); } catch (e) { if (e.code !== 'ESRCH') throw e; }
    }
    const abbrechen = () => beenden('Rendern abgebrochen');
    const frist = setTimeout(() => beenden('Frist des Render-Rechners überschritten'), render.frist * 1000);
    signal.addEventListener('abort', abbrechen, { once: true });
    kind.once('error', nein);
    kind.once('close', code => {
      clearTimeout(frist);
      signal.removeEventListener('abort', abbrechen);
      if (code === 0 && !grund) ok();
      else nein(new Error(grund || 'Render-Befehl fehlgeschlagen: ' + (text.trim() || code)));
    });
  });
}

// Die IPC-Leitung schließt auch bei einem Absturz der App. Der Helfer beendet dann den lokalen Render-Befehl.
export function renderBefehl(render, auftrag, signal, registrieren) {
  return new Promise((ok, nein) => {
    const kind = fork(new URL(import.meta.url), ['--render-helfer'], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'], execArgv: [] });
    let meldung;
    const abbrechen = () => { if (kind.connected) kind.disconnect(); };
    kind.once('error', nein);
    kind.once('message', m => { meldung = m; });
    kind.once('exit', () => {
      signal.removeEventListener('abort', abbrechen);
      if (meldung?.ok) ok(); else nein(new Error(meldung?.fehler || 'Render-Helfer beendet'));
    });
    try {
      registrieren(kind.pid);
      signal.throwIfAborted();
      signal.addEventListener('abort', abbrechen, { once: true });
      kind.send({ render, auftrag });
    } catch (e) { abbrechen(); nein(e); }
  });
}

if (process.argv[2] === '--render-helfer' && process.send) {
  const controller = new AbortController();
  process.once('disconnect', () => controller.abort());
  process.once('message', async ({ render, auftrag }) => {
    let antwort;
    try { await renderProgramm(render, auftrag, controller.signal); antwort = { ok: true }; }
    catch (e) { antwort = { fehler: e.message }; }
    if (process.connected) process.send(antwort, () => { if (process.connected) process.disconnect(); });
  });
}
