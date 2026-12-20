# Phase 8 audit - full-game check and fixes

Checked (offline, no browser): syntax of all 65 modules, every import/export pair, undefined variables, every
`state.*` property that is read but never set, every DOM id the code looks up, all asset paths, the three.js calls
against the pinned version (0.150.1), and the pure-logic tests (scenery, terrain, walls).

## Fixed
1. Driving keys were case-sensitive (`controls.js`). With Caps Lock on, or Shift held with W/A/S/D, the key did not
   register, and releasing W while Shift was down left the gas stuck on. Keys are now matched in lower case.
2. Holding E repeated the key event and flipped in and out of the vehicle (`controls.js`). E now fires once per press.
3. A knife hit that landed 0.11 s after the swing could hit a zombie that had already despawned and give a second
   kill reward (`combat.js`). Despawned ('gone') enemies are now skipped.
4. Auto quality could drop resolution / tier for no reason (`performance.js`). One long frame (tab switch, resume)
   counted as "slow FPS"; two of them lowered the quality for good. Frames longer than 0.25 s are now ignored.
5. The Vite build (GitHub Actions deploy) left out `assets/` (weapon, truck and character GLBs), because they are loaded
   by file name at run time (`vite.config.js`). A small plugin now copies the folder into `dist/assets`.
6. On-screen help said F = stats; F is the knife and G is stats (`game.html`).

## Not changed - please look at it on the phone
- three.js is pinned to 0.150.1, but `scene.js`, `route.js`, `vehicles.js`, `guild.js` and `weather.js` use the newer
  `renderer.outputColorSpace` / `THREE.SRGBColorSpace` / `texture.colorSpace` names (three.js r152+). In r150 they do
  nothing, so the main scene renders with no sRGB conversion (the lobby preview uses the r150 `outputEncoding`). The look was
  tuned this way, so switching would change every colour; decide by eye, then either keep it or move to r152+.
- Everything above was checked by reading and static analysis. three.js could not be loaded here, so nothing was run in a
  browser: please test a normal run (drive, walk, shoot, inventory, pause, save/continue).
