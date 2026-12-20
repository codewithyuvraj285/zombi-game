# Zombie Village — Phase 1 (audit) + Phase 2 (procedural player)

## Source used
`zombi-game-main.zip` (superset of `Zombie-Village-update (2)`: adds `dungeon.js`, guild/mission fixes).
Three.js pinned to **0.150.1** (lock file + code use `texture.encoding`); the repo's package.json said 0.160.0, which would break those calls.

## Architecture (flat Vite project, `js/`)
state.js (shared state) · main.js (boot order, loop) · scene/world/openworld/highway/environment (world + chunk streaming) ·
player/animation/movement/camera/controls (on-foot) · combat/weapons/fps/health/hud · zombieAI/zombieModel/dog (enemies) ·
vehicles/drive/physics/models · rpg/guild/missions/dungeon/save/interact/events (RPG layer) · select/menu/loading (UI).

## GLB runtime dependencies
| File | Used by | Status |
|---|---|---|
| hero.glb, hero2.glb (15 MB) | animation.js, select.js | REMOVED — procedural player |
| zombie2.glb | zombieModel.js | Phase 3 |
| dog2.glb | dog.js | Phase 3 |
| army.glb, gmc.glb | models.js, select.js | Phase 4 |
| m4 / mark23 / desert_eagle .glb | fps.js (first-person viewmodels) | kept (allowed) |

## Risks found
1. `state.fps` was used for both the close-view flag and the measured frame rate, so first-person was always on. Fixed (`state.fpsRate`).
2. three version mismatch in package.json (fixed).
3. Bundled node_modules was a Windows copy, unusable on Linux/CI: run `npm ci`.
4. Dense modules share one `state` object: new code lives in `js/characters/` behind small interfaces.
5. Zombie/dog/vehicle GLBs remain until Phases 3-4.

## Plan
1 audit done · 2 procedural player done · 3 zombies/goblins/slimes/bosses + AI · 4 vehicles · 5 world · 6 guild/quests/dungeons (guild, 7 missions, basic dungeon already exist) · 7 inventory/save/UI/perf.

## Phase 2 changes
New: js/characters/CharacterRig.js, ProceduralPlayer.js (71-part articulated body, 2 outfits), CharacterAnimator.js
(idle, walk, run, sprint, jump, fall, land, crawl, shoot recoil, reload, melee, hurt, death; blended).
Edited: animation.js, movement.js (acceleration/deceleration; walk 4.5 / run 8 / sprint 11; smooth turning), camera.js, select.js,
controls.js (F = melee), drive.js, performance.js, main.js (debug hook).
Test: `node tests/player-rig.test.mjs`.
