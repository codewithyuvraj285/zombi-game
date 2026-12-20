# Phase 8 - Part 1: climbable hills (terrain height)

Problem: hills ("mound") were only a picture. The player was clamped to y = 0, so walking into a hill put the
character inside its surface and there was no way to climb it.

Fix:
- `js/terrain.js` (new): ONE analytic hill formula (`hillF`). `hillMeshData()` builds the mesh from it and
  `heightAt(x,z)` uses it for every grounding query, so the drawn surface and the walkable surface are identical.
- `world.js`: the `mound` prototype now uses that mesh (grass at the base, rock on steep faces and the summit).
- `movement.js`: the character follows the terrain up and down, lands on it after jumps, slows on steep climbs
  (to 55% at worst). Max hill slope is about 38 degrees, so every hill can be climbed.
- `animation.js`: boots are planted on the terrain height (not on y = 0).
- `camera.js`: third-person camera follows the height and is lifted over rising ground behind you.
- `openworld.js`: trees, rocks, grass etc. stand on the terrain; the hill index is rebuilt when chunks stream in;
  the truck rides over hills and pitches with the slope. `vehicles.js`: same for the pickup.
- `zombieModel.js`, `zombieAI.js`, `combat.js`, `combatfx.js`, `vehicleStatus.js`, `drive.js`: enemies, arrows,
  hit effects and boarding use terrain height.
- `highway.js`: more hills (mountain biome 4, forest/plains occasionally 1); kept away from the road, spawn point,
  houses and landmark plots.

Test: `node tests/terrain.test.mjs` (no browser needed): mesh and collision agree, climb/sprint simulation, vehicle pitch.
