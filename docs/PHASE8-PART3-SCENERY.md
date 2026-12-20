# Phase 8 - Part 3: better looking houses, trees, land and mountains

Rule kept: no collision change, no new textures, small triangle / draw-call cost (4 GB phone).

- Mountains (`js/scenery.js`, `environment.js`): the old flat pyramids are replaced by low-poly mountains with sub-peaks,
  an uneven outline, flat-shaded faces lit from the sun side, tree-line green -> rock -> snow caps on the tall back range,
  and paler colours for farther ranges. 66 mountains = about 4,150 triangles, one draw call per range, tinted for day/night.
- Land (`environment.js` `landShade`): big slow colour patches (lush / dark / dry) on the ground in world space, so the grass
  is no longer one repeating green carpet. A few lines in the ground shader; no extra texture.
- Trees, grass, bushes, houses, rocks (`scenery.js` `tint`, `world.js`, `openworld.js`): every instance gets its own small,
  stable colour shift (from the item's own random number), so a forest is no longer made of identical copies. Poles, walls,
  temple, wreck, hills and ponds are not tinted.
- Houses (`world.js` `ehouse`): stone plinth, corner pillars, window shutters, door lintel and step, rain pipe. All inside
  the old footprint, so walls/collision from Part 2 are unchanged.

Tests: `node tests/scenery.test.mjs` (mountain mesh sanity, snow, triangle budget, tint range and stability),
`terrain.test.mjs` and `walls.test.mjs` still pass. `player-rig.test.mjs` needs `npm install` (three.js) to run.
Not run in a browser here: please check the look on the phone (mountain colours, ground patches, house detail).
