#!/bin/sh
# Baut die Mac-Hülle als App: app/build/<Name>.app, lokal signiert (ad hoc). Name aus engine.json, Symbol aus app/icon.png oder app/icon.swift
# (werkzeuge/icon.mjs, wird nur neu gezeichnet, wenn sich die Quelle ändert; ohne beides bekommt die App das Standard-Symbol). Dabei entsteht auch
# public/favicon.png (64 px), damit der Browser-Tab dasselbe Symbol zeigt.
#   sh app/bauen.sh              → nur bauen (app/build/)
#   sh app/bauen.sh --einbauen   → danach nach ~/Applications kopieren (Spotlight, Dock)
#   sh app/bauen.sh --einbauen --neue-kennung   → auch, wenn die eingebaute App eine andere Kennung hat (sie verliert dann ihre Daten)
# Einen Probebau neben der echten App startet man mit eigenem Port: open -n --env ENGINE_PORT=3140 "app/build/<Name>.app"
set -e
cd "$(dirname "$0")"
ORDNER="$(cd .. && pwd)"
NAME="$(node -p 'require("../engine.json").name' 2>/dev/null || echo Engine)"
EINBAUEN=0; NEUE_KENNUNG=0
for a in "$@"; do case "$a" in --einbauen) EINBAUEN=1 ;; --neue-kennung) NEUE_KENNUNG=1 ;; esac; done
# Kennung: Anfang (tests/kennung.test.mjs führt diesen Block aus)
# Eine neue Kennung ist für macOS eine neue App (Dock, WebKit-Daten unter ~/Library/WebKit/<Kennung>, Einträge im Schlüsselbund).
# Umlaute vorher umschreiben (ü → ue), sonst fallen sie aus der Kennung: tr arbeitet mit Bytes.
ENDE="$(echo "$NAME" | sed 's/ä/ae/g; s/Ä/ae/g; s/ö/oe/g; s/Ö/oe/g; s/ü/ue/g; s/Ü/ue/g; s/ß/ss/g' | tr 'A-Z' 'a-z' | tr -cd 'a-z0-9')"
# Vorsilbe: engine.json → app.vorsilbe (etwa "org.beispiel"), sonst die Kennung der schon eingebauten App aus diesem Ordner (~/Applications/<Name>.app
# mit EngineOrdner = dieser Ordner; so behält sie ihre Daten), sonst local.engine. Pakete für andere Leute haben ihre eigene (engine.json → paket.kennung).
VORSILBE="$(node -e 'let v; try { v = require("../engine.json").app?.vorsilbe; } catch { v = undefined; }
if (v === undefined || v === null) process.exit(0);
if (typeof v !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)*$/.test(v)) { console.error("engine.json: app.vorsilbe muss etwa \"org.beispiel\" sein (klein, Punkte)"); process.exit(1); }
process.stdout.write(v);')" || exit 1
PLIST_DA="$HOME/Applications/$NAME.app/Contents/Info.plist"; INSTALLIERT=""; EIGEN=""
if [ -f "$PLIST_DA" ]; then
  INSTALLIERT="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$PLIST_DA" 2>/dev/null || true)"
  [ "$(/usr/libexec/PlistBuddy -c 'Print :EngineOrdner' "$PLIST_DA" 2>/dev/null || true)" = "$ORDNER" ] && EIGEN="$INSTALLIERT"
fi
if [ -z "$VORSILBE" ] && [ -n "$EIGEN" ]; then KENNUNG="$EIGEN"; else KENNUNG="${VORSILBE:-local.engine}.$ENDE"; fi
# Einbauen ersetzt die App unter diesem Namen: mit anderer Kennung verlöre sie ihre Daten. Nur mit --neue-kennung bewusst.
if [ "$EINBAUEN" = 1 ] && [ -n "$INSTALLIERT" ] && [ "$INSTALLIERT" != "$KENNUNG" ] && [ "$NEUE_KENNUNG" != 1 ]; then
  echo "Die eingebaute App ~/Applications/$NAME.app hat die Kennung $INSTALLIERT, dieser Bau hätte $KENNUNG." >&2
  echo "Eine neue Kennung trennt sie von ihren WebKit-Daten und dem Schlüsselbund. Vorsilbe in engine.json → app.vorsilbe eintragen oder bewusst mit --neue-kennung bauen." >&2
  exit 3
fi
# Kennung: Ende
swift build -c release --product Engine >build.log 2>&1 || { tail -30 build.log; exit 1; }
APP="build/$NAME.app"
rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS"
cp "$(swift build -c release --show-bin-path)/Engine" "$APP/Contents/MacOS/Engine"
SYMBOL=""
# Symbol: app/icon.png geht vor app/icon.swift (werkzeuge/icon.mjs, dieselbe Regel wie app/dev.mjs und werkzeuge/mac-paket.mjs)
ICNS=build/AppIcon.icns
set +e; node ../werkzeuge/icon.mjs . --icns "$ICNS" --bild build/icon-1024.png --arbeit build --favicon ../public/favicon.png; ICON=$?; set -e
if [ "$ICON" = 0 ]; then
  mkdir -p "$APP/Contents/Resources"; cp "$ICNS" "$APP/Contents/Resources/AppIcon.icns"
  SYMBOL="<key>CFBundleIconFile</key><string>AppIcon</string>"
elif [ "$ICON" != 3 ]; then exit 1; fi
cat >"$APP/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>$NAME</string>
  <key>CFBundleIdentifier</key><string>$KENNUNG</string>
  <key>CFBundleExecutable</key><string>Engine</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  $SYMBOL
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
  <key>EngineOrdner</key><string>$ORDNER</string>
</dict></plist>
PLIST
codesign --force --sign - "$APP" >/dev/null 2>&1
echo "gebaut: app/$APP"
if [ "$EINBAUEN" = 1 ]; then mkdir -p "$HOME/Applications"; rm -rf "$HOME/Applications/$NAME.app"; cp -R "$APP" "$HOME/Applications/"; echo "eingebaut: ~/Applications/$NAME.app"; fi
