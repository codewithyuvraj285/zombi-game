# Zombie Village

3D open-world zombie survival + truck delivery game (Three.js r150). Static website, no backend.

## Easiest way: GitHub Pages, nothing to install

1. Sign in to github.com, then **New repository** → name it `Zombie-Village` → **Public** → Create.
2. On the repository page click **uploading an existing file**. Unzip the project and drag **everything inside** the `Zombie-Village` folder (index.html, css, js, assets and the other files) into it → **Commit changes**.
3. **Settings → Pages → Build and deployment → Source: Deploy from a branch** → Branch `main`, folder `/ (root)` → **Save**.
4. After 1-3 minutes the same page shows your link: `https://USERNAME.github.io/Zombie-Village/`
5. Share that link with friends. On a phone the game opens in landscape automatically (`index.html` shell + `game.html` game).

**Updating:** in the repository choose **Add file → Upload files**, upload the changed files into the same folder and commit. The link updates in 1-2 minutes (hard refresh if you still see the old version).

Note: opening `index.html` by double-click (`file://`) will not work because the browser blocks ES modules. You need a server or GitHub Pages. Three.js is loaded from the jsDelivr CDN, so an internet connection is required.

## Running on your computer (Node.js 18+ required)

```bash
cd Zombie-Village
npm install      # dependencies
npm run dev      # local server; open the link shown in the terminal
npm run build    # production build into dist/
npm run preview  # test the build
```

## Deploying the Vite build (optional)

Settings → Pages → Source: **GitHub Actions**, then **Actions → Deploy (Vite build) → Run workflow**. Run it again after every update.

## Structure

| File | Purpose |
|---|---|
| `js/main.js` | Boot order |
| `js/state.js` | Shared game state |
| `js/scene.js`, `performance.js` | Renderer, lights, graphics tiers |
| `js/environment.js`, `world.js`, `route.js` | Sky, ground, village, highway route |
| `js/openworld.js` | Open world streaming |
| `js/physics.js` | Collision |
| `js/player.js`, `movement.js`, `animation.js` | Character, walk/jump, skeleton animation |
| `js/camera.js`, `cockpit.js` | Camera views, truck cabin |
| `js/vehicles.js`, `traffic.js` | Tanker truck (the only truck), pickup, traffic |
| `js/weapons.js`, `combat.js`, `melee.js`, `loot.js`, `effects.js` | Combat |
| `js/zombieAI.js` | Zombies |
| `js/health.js`, `hud.js`, `menu.js`, `game.js`, `controls.js`, `audio.js` | Health, HUD, menus, game flow, input, sound |
| `js/config.js`, `utils.js` | Settings, helpers |
| `assets/characters/hero.glb` | Hero model (1 walking animation; idle, run and jump are made in code) |

**Truck colour:** type `color` (or `colour`) into the input box at the bottom of the home screen to open the colour panel. Change the cabin and tank colour there; the dashed circle is the custom colour picker.

**Graphics:** choose 75/100/125/150 % under Graphics > Resolution; the actual canvas size (for example 2560×1440) is shown below it. Auto-scaling no longer drops below the tier floor (85-90 %).

Append `#debug` to the URL to get the testing helpers (`window.__g`).

## Multiplayer

This is a single-player game. Sharing the link gives each friend their own separate game. Real multiplayer needs a separate WebSocket server (it cannot be hosted on GitHub Pages).

## Roadmap

- [x] **Phase 1:** modular project, GitHub Pages ready
- [ ] **Phase 2:** character animation, crouch/crawl, movement, camera, combat and new weapons, controls
- [ ] **Phase 3:** zombie AI, vehicles, graphics, performance, final testing

## Still to do / external assets

- Shotgun, sniper, sword, baseball bat and axe are not in the game yet.
- The hero model has no Idle, Crouch, Shoot, Reload, melee, hit, death, vehicle enter/exit or driving clips (idle is built from Walk and the hands use IK). A `Crawl` clip exists but is not used.
- There is no rigged zombie model (zombies are built in code).
- There are no audio files; every sound is generated in code.


## Credits

"Man Carecter Modeling Animated Walking" by Juwel_Mahmud (https://sketchfab.com/3d-models/man-carecter-modeling-animated-walking-073ddbcb491f47eab15ddbc3c54ac484), licensed under CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/). Animations adapted in code.

"Zombie Dog" by LostBoyz2078 (https://sketchfab.com/3d-models/zombie-dog-b06341d813b0422d900efb5fd07a7551), CC BY 4.0.

## v8 changes
- Realistic pass: overcast sky + fog, low warm sun, weathered/rusty truck paint, floating dust, film grain + vignette, gritty colour grade
- New survival inventory (key `I` / `Tab` / bag button): missions, loadout, backpack grid, belt, equip / reload
- Radar now has a health ring
- Bug fixes: stray text in the home menu, crawl/boarding state kept after restart, Space key skipping the village prompt, knife hit and auto-reload timers firing after pause or death

## v10 changes
- Big ENTER button near the truck; sitting in the truck inside the garage opens the shutter at once

## v9 changes
- Game is always landscape: Android locks the screen on START; anywhere else (iPhone, in-app browsers, artifact) a phone held upright draws the whole game rotated
- Walking up to a vehicle shows steering, accelerator and brake; tapping one gets you in

## v9 changes
- Game is always landscape: Android locks the screen on START; anywhere else (iPhone, in-app browsers, artifact) a phone held upright draws the whole game rotated
- Walking up to a vehicle shows steering, accelerator and brake; tapping one gets you in

## v11 - premium pass
- **Dashboard**: only vitals, weapon / ammo, crosshair and prompts are shown by default. Button in the top-right dock or `Tab` opens the full dashboard (radar, compass, kills, objective; driving stats and route while driving). The choice is remembered for the session; during combat the full HUD folds away and returns 5 s later.
- **Glass UI**: start menu (collapsible Truck / World / Graphics groups), pause menu with settings (quality, dashboard, sound), inventory, loading screen with tips, game-over screen, vehicle dial.
- **Quality tiers**: Auto / Low / Medium / High / Ultra. Ultra needs a desktop GPU with 8 GB+ memory and 8+ cores; Auto picks it only when supported. Frame rate watching still lowers resolution and then the tier on slow devices.
- **Visuals**: reflection environment (paint, glass and metal reflect the sky), road and ground relief, contact shadows under characters, drifting smoke from burning wrecks (High / Ultra), dust (scaled by tier), night flashlight (`L` or the torch button), larger shadow maps on Ultra.
- **Your own characters**: drop a GLB in `public/characters/`, add it to `public/characters/manifest.json` (see README there). Zombie characters join the zombie pool automatically with scale, ground contact, PBR cleanup and an idle / walk / run / attack / death animation state machine.
- Keys: `Tab` dashboard, `I` or `B` inventory, `L` flashlight.

## v9 changes
- Game is always landscape: Android locks the screen on START; anywhere else (iPhone, in-app browsers, artifact) a phone held upright draws the whole game rotated
- Walking up to a vehicle shows steering, accelerator and brake; tapping one gets you in


## Premium environment update (v0.2.0)

This update expands the streamed open-world environment while preserving the existing player, zombie AI, GMC/army vehicles, combat, controls and map flow.

- Added layered 3D mountain silhouettes to give the horizon depth in open-world mode.
- Added abandoned-world props: wrecked cars, broken concrete barriers, damaged street lamps, utility poles, rubble piles, dead trees and ruined structures.
- Increased forest and rural-scene variation with additional vegetation, debris and roadside infrastructure.
- Added weathered asphalt detail including tar patches, wear marks and fine cracks.
- Kept the new props instanced through the existing chunk-streaming system to limit draw-call growth.

### Validation
All JavaScript modules pass Node syntax checks. A Vite production build was not run in this environment because the project dependencies (including Three.js and Vite) are not installed and package installation could not complete. Run `npm install` followed by `npm run build` before deployment.
