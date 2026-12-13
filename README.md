# Tokenwear

Tokenwear shows design directions as outfits of one figure. Each style is a skin: Neo-Brutalism, Memphis, Aqua / Y2K, Swiss / Bauhaus, Flat Design, Material, Bento, Skeuomorphism, Neumorphism, Claymorphism, Glassmorphism and Liquid Glass, plus the blank base figure. Eight accessories stand for the layers of a design system: paint (colour), print (type), glasses (shape), jacket (surface), shoes (depth), tool (components), backpack (grid) and trail (motion). An accessory from another style replaces exactly the tokens of its layer, so you can mix styles one layer at a time.

For every style and every mix Tokenwear gives you a blueprint: `DESIGN.md`, `tokens.css`, checked sources and a live preview of a website, a desktop program and a phone app in that style. Saved mixes are called outfits.

Tokenwear is a Mac app. It runs locally, needs no account and sends nothing to a server. The user interface is in German.

## Install

1. Download the `.zip` from the [latest release](https://github.com/hadi-yousef/tokenwear/releases/latest) and unpack it.
2. Move `Tokenwear.app` to your Applications folder.
3. The app is not signed with an Apple Developer ID, so macOS stops it the first time. Open it once, then go to System Settings › Privacy & Security and choose "Open Anyway" ([Apple support](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac)). After that it opens normally.

The release contains its own copy of Node.js, nothing else needs to be installed.

## Updates

Tokenwear checks the latest GitHub release when you ask it to (gear icon › update). Every release carries a manifest signed with the project's own release key (Ed25519). The app only installs a package whose signature, SHA-256 checksum, bundle identifier and version match. The public key is built into the app (`engine.json` → `aktualisierung.schluessel`); its fingerprint is

```
73bd9310cdcea1e5
```

(the first 16 hex digits of the SHA-256 of the key in SPKI DER form).

## Data and settings

| What | Where |
|---|---|
| Outfits, favourites, rendered images | `~/Library/Application Support/Tokenwear/` |
| Settings (optional) | `~/.config/tokenwear/einstellungen.json`, created from [`einstellungen.beispiel.json`](einstellungen.beispiel.json) with `node werkzeuge/tokenwear.mjs einrichten` |
| Exported `DESIGN.md` files | `~/Downloads` unless the settings name another folder |

## Run from source

Requirements: macOS, Node.js 22 or newer, the Xcode command line tools for the app shell. There are no npm dependencies.

```bash
npm start            # local server: http://localhost:4400/app/
npm run check        # mandatory check: syntax, rules, a probe server, all tests
sh app/bauen.sh      # build the Mac app shell into app/build/ (add --einbauen to copy it to ~/Applications)
node app/dev.mjs     # build a separate "Dev" app with sample data and a stand-in renderer
```

Browser tests run when Google Chrome is installed (set `CHROME` to another binary); without it they are skipped and listed.

## Your own figure and icon

- **Figure:** the images are found by name only. Replace a file in `public/tokenwear/bilder/figur/`, `bueste/` (bust) or `kopf/` (head) with a WebP of the same name, for example `figur/flat.webp`, and the app shows yours. Names are `<skin>.webp` and `<skin>_<pose>.webp`.
- **App icon:** put a 1024 × 1024 PNG at `app/icon.png`. It takes precedence over the icon drawn in code (`app/icon.swift`) in `sh app/bauen.sh`, `node app/dev.mjs` and the release package (`werkzeuge/icon.mjs`).

## For agents

Agents (Claude Code, Codex and other MCP clients) can use Tokenwear while it runs. `.mcp.json` starts the MCP server `engine` (`node werkzeuge/engine-mcp.mjs`); it offers every action as a tool (`tokenwear_stile`, `tokenwear_bauplan`, `tokenwear_garnitur_sichern` …). Every call shows up live in the app window, and risky ones need a click in the window. The same commands work on the command line with JSON output:

```bash
node werkzeuge/tokenwear.mjs stile --json
node werkzeuge/tokenwear.mjs stil glassmorphism --json
node werkzeuge/tokenwear.mjs bauplan --belegung '{"skin":"flat","pose":"gerade"}' --json
node werkzeuge/tokenwear.mjs hilfe
```

## License

Apache License 2.0, see [LICENSE](LICENSE). Parts by others are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
