# Changelog

All notable changes to Tokenwear. Versions follow `engine.json` → `version`.

## 0.11.1 – Fixes

- Multi-window and connection safety: if another window deletes the open outfit or the local server is briefly unreachable, the view no longer crashes and unsaved edits stay intact; opening an outfit from Style Worlds refreshes the saved list first.
- Blueprint and `DESIGN.md`: use the saved outfit's name only while unmodified, and name the current mix once layers change; an accessory layer set back to the base skin is labelled as coming from the skin.
- Styles with four-corner radii (Art Nouveau, Psychedelic Poster, Wabi-Sabi) keep rounded corners on switches, album covers and lists.
- Skeuomorphism: light text on the dark leather card in the live code preview.
- Windows: saving retries brief file locks instead of failing immediately. Render queue: show measured duration for command renderers too.
- Updates: stream downloads directly to disk instead of holding the full archive in memory, with clear messages on a full disk, a dropped connection or an oversized package.
- Updates: check up front whether a backup of the current version already exists in `vorige`, instead of failing silently in the background.

## 0.11.0 – Fifty more styles

- 50 more styles across all eight design layers, with verified sources, stage decorations and figure images in three poses (Suprematism, Analytical Cubism, Fauvism, Woodcut Expressionism, Vorticism, Minimalist Art, Color Field, Plakatstil, Rococo Salon, Chiaroscuro Baroque, Cyanotype, Paper Marbling, Copperplate Engraving, Chromolithography, Pochoir Stencil, Sumi-e Ink Wash, Celestial Atlas, Geological Strata, Gilt Bookbinding, Chrome Airbrush, Vacuum Fluorescent, Nixie Tube, Vector CRT, Punched Card, Segment LCD, ANSI BBS, Split-Flap Board, Microfiche Reader, Radar PPI Scope, Thermal Receipt, Azulejo Tilework, Kintsugi Lacquer, Wood Marquetry, Enamel Sign, Cork Pinboard, Cross-Stitch, Metabolist Capsule, Streamline Moderne, High-Tech Structural, Deconstructivism, Fresnel Lens, Venetian Millefiori, Vaseline Glass, Silica Aerogel, Cobalt Glass, Bioluminescence, Anaglyph Stereo, False-Color Infrared, Polar Aurora, Volcanic Obsidian). Tokenwear now has 128 styles plus the blank figure.
- The filter "New" shows only these 50 styles.
- Windows test script (`windows/probe.ps1`): guard `$pr.seite` under strict mode when `/probe` exits before loading the page.
- README: new screenshots, including the wall of all 128 styles and the blank figure.

## 0.10.0 – Fifty more styles

- Fifty more styles across all eight design layers, with verified sources, stage decorations and figure images in three poses (De Stijl, Wiener Secession, Dada Collage, Psychedelic Poster, Ukiyo-e, Arts & Crafts, Futurism, Surrealism, Op Art, Stained Glass, 1-Bit Dither, Teletext, Amber CRT, Workbench, NeXTSTEP, Metro, Frutiger Aero, Vaporwave, Synthwave, E-Ink Paper, Functionalism, Cassette Futurism, Aerospace Manual, Solarpunk, Dieselpunk, Googie, Wayfinding, Oscilloscope, Y2K Chrome, Brutalist Concrete, Letterpress, Halftone Manga, Papercraft, Linocut, Punk Zine, Chalkboard, Botanical Archive, Topographic Map, Guilloche, Screenprint, Terrazzo, Blue Porcelain, Dichroic Acrylic, Iridescent Holo, Frosted Ice, Neon Noir, Dark Craft, Modular Synth, Wabi-Sabi, High Contrast). Tokenwear now has 78 styles plus the blank figure.
- The filter "New" shows only these 50 styles.
- Start page: figure images load lazily (`loading="lazy"`).
- Windows test script (`windows/probe.ps1`): tolerate a briefly locked update helper log while waiting for an in-app update to finish.
- README: new screenshots.

## 0.9.0 – Eight more styles

- Eight more styles across all eight design layers, with verified sources, stage decorations and figure images in three poses: Art Nouveau, Constructivism, Pop Art, Mid-Century Modern, Blueprint, Risograph, Steampunk and Grunge. Tokenwear now has 28 styles plus the blank figure.
- The filter "New" shows only these eight.
- README: new screenshots, and the Mac requirements (Apple silicon, macOS 14 or newer).

## 0.8.0 – More styles

- Eight new styles across all eight design layers, with checked sources, stage decorations and figure images in three poses: Art Deco, Terminal, Pixel / 8-Bit, Retro-Desktop, Cyberpunk, Editorial, Skizze (hand-drawn) and Japandi. Tokenwear now has 20 styles plus the blank figure.
- README: new screenshots.

## 0.7.0 – Windows

- Windows version for Windows 10 (version 1809) or newer, 64-bit: an installer for your user only, without administrator rights. The window uses Microsoft Edge WebView2, and the release brings its own Node.js.
- Updates on Windows come from GitHub Releases with their own manifest `tokenwear-windows.json`, signed with the same release key. The signed text names the platform, so a Mac manifest is never taken for a Windows one. The Mac manifest `tokenwear.json` keeps its format.
- On Windows an update keeps the previous version and restores it if a step fails.
- README: install and data locations for Windows, authors.

## 0.6.0 – first public version

- Style worlds: the start page shows the twelve styles and the blank figure, each rendered live from its tokens.
- Figure: pick a skin, mix accessories from other styles layer by layer (colour, type, shape, surface, depth, components, grid, motion), save outfits, mark favourites.
- Blueprint for every style and mix: `DESIGN.md`, `tokens.css`, checked sources, a design sheet and a live preview of a website, a desktop program and a phone app; export `DESIGN.md` into a folder of your choice.
- Two looks for the app itself: standard and Neumorphism.
- Tools for agents: an MCP server and a JSON command line (`werkzeuge/tokenwear.mjs`) with the same commands; every call is shown live in the window, risky ones need a click there.
- Updates from GitHub Releases, checked with the project's own Ed25519 release key, the checksum, the bundle identifier and the version.
- Optional: copy outfits once from an older data folder on first start (setting `uebernahme`).
