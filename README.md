# Zombie Apocalypse: The Last Survivor (Phase 1)

Status: Phase 1 only (first-person movement, camera, mobile controls, post-processing, quality presets).
Not yet implemented: zombie AI, combat, inventory, survival stats, districts, missions, saves, multiplayer, localization (EN / BM).

## Run
ES modules do not load from file://, so serve the folder:

    npx serve .        # or
    python3 -m http.server 8080

Then open http://localhost:8080. On a phone on the same Wi-Fi, use the PC's LAN IP.

## Controls
- Desktop: WASD move, mouse look (pointer lock), Shift sprint, Space jump, C or Ctrl toggle crouch.
- Mobile: left half = joystick (push far forward to sprint), right half = drag to look, JUMP and CROUCH buttons.

## Libraries
- `vendor/postprocessing.js`: built from pmndrs/postprocessing v6.39.6 (source in repo). Bundled with esbuild; `three` is external (peer range >=0.168 <0.188).
- `vendor/nipplejs.js`: built from yoannmoinet/nipplejs packages/nipplejs (v1.0.4), TypeScript compiled with esbuild.
- three.js r180 is loaded from jsDelivr via the import map in index.html.

## Quality
Auto: desktop = High, mobile = Medium (or Low on low-memory devices). Change it in the menu (page reloads).
