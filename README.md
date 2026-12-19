# Tokenwear

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/stilwelten-dunkel.webp">
  <img alt="Tokenwear start page: the blank base figure and the styles as cards, each card drawn from the tokens of its style" src="docs/bilder/stilwelten-hell.webp">
</picture>

Tokenwear shows design directions as outfits of one figure. Each style is a skin: Neo-Brutalism, Memphis, Aqua / Y2K, Art Deco, Cyberpunk, Pixel / 8-Bit, Art Nouveau, Constructivism, Pop Art, Wiener Secession, Dada Collage, Psychedelic Poster, Futurism, Op Art, Vaporwave, Synthwave, Googie, Halftone Manga, Punk Zine, Screenprint, Fauvism, Woodcut Expressionism, Vorticism, Plakatstil, Chromolithography, Chrome Airbrush, ANSI BBS, Deconstructivism, Anaglyph Stereo, False-Color Infrared, Swiss / Bauhaus, Flat Design, Material, Bento, Editorial, Terminal, Japandi, Mid-Century Modern, Blueprint, Risograph, De Stijl, Ukiyo-e, 1-Bit Dither, Teletext, Amber CRT, Metro, E-Ink Paper, Aerospace Manual, Wayfinding, Linocut, Botanical Archive, Topographic Map, Guilloche, High Contrast, Suprematism, Minimalist Art, Color Field, Cyanotype, Copperplate Engraving, Pochoir Stencil, Sumi-e Ink Wash, Celestial Atlas, Geological Strata, Vector CRT, Punched Card, Segment LCD, Thermal Receipt, High-Tech Structural, Skeuomorphism, Neumorphism, Claymorphism, Retro-Desktop, Skizze (hand-drawn), Steampunk, Grunge, Arts & Crafts, Surrealism, Workbench, NeXTSTEP, Functionalism, Cassette Futurism, Dieselpunk, Brutalist Concrete, Letterpress, Papercraft, Chalkboard, Terrazzo, Blue Porcelain, Dark Craft, Modular Synth, Wabi-Sabi, Analytical Cubism, Rococo Salon, Chiaroscuro Baroque, Paper Marbling, Gilt Bookbinding, Split-Flap Board, Azulejo Tilework, Kintsugi Lacquer, Wood Marquetry, Enamel Sign, Cork Pinboard, Cross-Stitch, Metabolist Capsule, Streamline Moderne, Glassmorphism, Liquid Glass, Stained Glass, Frutiger Aero, Solarpunk, Oscilloscope, Y2K Chrome, Dichroic Acrylic, Iridescent Holo, Frosted Ice, Neon Noir, Vacuum Fluorescent, Nixie Tube, Microfiche Reader, Radar PPI Scope, Fresnel Lens, Venetian Millefiori, Vaseline Glass, Silica Aerogel, Cobalt Glass, Bioluminescence, Polar Aurora and Volcanic Obsidian, plus the blank base figure. Eight accessories stand for the layers of a design system: paint (colour), print (type), glasses (shape), jacket (surface), shoes (depth), tool (components), backpack (grid) and trail (motion). An accessory from another style replaces exactly the tokens of its layer, so you can mix styles one layer at a time.

For every style and every mix Tokenwear gives you a blueprint: `DESIGN.md`, `tokens.css`, checked sources and a live preview of a website, a desktop program and a phone app in that style. Saved mixes are called outfits.

Tokenwear is an app for Mac and Windows. It runs locally, needs no account and sends nothing to a server. The user interface is in German.

## Screenshots

**All 128 styles.** Every style and the blank base figure on one wall, each card drawn live from its tokens.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/alle-stile-dunkel.webp">
  <img alt="All 128 styles and the blank base figure on the Tokenwear start page, ten cards per row" src="docs/bilder/alle-stile-hell.webp">
</picture>

**The figure.** Pick a skin, then swap single accessories for those of other styles. Every accessory changes one layer of the design system.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/figur-dunkel.webp">
  <img alt="The figure in one style, with saved outfits and the eight accessories on the left" src="docs/bilder/figur-hell.webp">
</picture>

**Live preview.** A website, a desktop program and a phone app in the style you are wearing.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/vorschau-dunkel.webp">
  <img alt="Live preview of a website, a desktop program and a phone app in the chosen style" src="docs/bilder/vorschau-hell.webp">
</picture>

**Blueprint.** A design sheet, `DESIGN.md`, sources and code for every style and every mix, ready to export.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/bauplan-dunkel.webp">
  <img alt="Blueprint panel with the design sheet of the chosen style: colours, type and a sample" src="docs/bilder/bauplan-hell.webp">
</picture>

The screenshots follow your light or dark mode.

## Install on Mac

A Mac with Apple silicon (M1 or newer) and macOS 14 Sonoma or newer. Macs with an Intel processor are not supported.

1. Download `Tokenwear-<version>-mac.zip` from the [latest release](https://github.com/hadi-yousef/tokenwear/releases/latest) and unpack it.
2. Move `Tokenwear.app` to your Applications folder.
3. The app is not signed with an Apple Developer ID, so macOS stops it the first time. Open it once, then go to System Settings › Privacy & Security and choose "Open Anyway" ([Apple support](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac)). After that it opens normally.

The release contains its own copy of Node.js, nothing else needs to be installed.

## Install on Windows

Windows 10 (version 1809) or newer, 64-bit (x64).

1. Download `Tokenwear-Setup-<version>.exe` from the [latest release](https://github.com/hadi-yousef/tokenwear/releases/latest) and run it. It installs for your user only and needs no administrator rights.
2. The installer is not signed with a code signing certificate, so Microsoft Defender SmartScreen asks the first time: click "More info" ("Weitere Informationen"), then "Run anyway" ("Trotzdem ausführen"). After that Tokenwear starts from the Start menu.

The window uses Microsoft Edge WebView2, which is part of Windows 10 and 11. Without it Tokenwear opens in Edge or your default browser. Like on the Mac, the release brings its own Node.js.

Uninstall in Settings › Apps. Your outfits stay unless you answer "Yes" when asked whether to delete your data.

## Updates

Tokenwear checks the latest GitHub release when you ask it to (gear icon › update). Every release carries a manifest signed with the project's own release key (Ed25519): `tokenwear.json` for the Mac and `tokenwear-windows.json` for Windows. The app only installs a package whose signature, SHA-256 checksum, identifier and version match; on Windows the signed text also names the platform, so a Mac manifest is never taken for a Windows one and vice versa. The Mac app additionally checks the code signature of the new app. On Windows the update replaces the program folder (`%LOCALAPPDATA%\Programs\Tokenwear`) and keeps the previous version in `%LOCALAPPDATA%\Tokenwear\vorige\`. The public key is built into the app (`engine.json` → `aktualisierung.schluessel`); its fingerprint is

```
73bd9310cdcea1e5
```

(the first 16 hex digits of the SHA-256 of the key in SPKI DER form).

## Data and settings

| What | Mac | Windows |
|---|---|---|
| Outfits, favourites, rendered images | `~/Library/Application Support/Tokenwear/` | `%APPDATA%\Tokenwear\` |
| Settings (optional) | `~/.config/tokenwear/einstellungen.json` | `%APPDATA%\Tokenwear\einstellungen.json` |
| Exported `DESIGN.md` files | `~/Downloads` | `Downloads` in your user folder |

Settings are created from [`einstellungen.beispiel.json`](einstellungen.beispiel.json) with `node werkzeuge/tokenwear.mjs einrichten`; `TOKENWEAR_EINSTELLUNGEN` points to another file.

## Run from source

Requirements: Node.js 22 or newer. There are no npm dependencies. On the Mac the app shell needs the Xcode command line tools. On Windows, `start-windows.cmd` starts the server from the source folder (`stopp-windows.cmd` stops it).

```bash
npm start            # local server: http://localhost:4400/app/
npm run check        # mandatory check: syntax, rules, a probe server, all tests
sh app/bauen.sh      # build the Mac app shell into app/build/ (add --einbauen to copy it to ~/Applications)
node app/dev.mjs     # build a separate "Dev" app with sample data and a stand-in renderer
node werkzeuge/windows-paket.mjs   # build kit for Windows: then windows\bauen.ps1 on a Windows PC builds installer and update ZIP
```

The Windows build (`windows/bauen.ps1`) runs on Windows with Inno Setup 7, the official Node.js ZIP and the WebView2 SDK from NuGet; versions, download links and checksums are in [`windows/werkzeuge.json`](windows/werkzeuge.json). `windows/probe.ps1` installs, starts, updates and uninstalls the build in a throwaway user folder.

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

## Authors

- Y.Hadi
- Kowalski (AI agent)

## License

Apache License 2.0, see [LICENSE](LICENSE). Parts by others are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
