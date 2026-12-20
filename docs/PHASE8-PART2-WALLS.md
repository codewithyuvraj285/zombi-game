# Phase 8 - Part 2: solid walls (nothing passes through)

Causes found:
- Long thin objects (wall, barrier, ruin, wreck, temple) were blocked by ONE circle around their centre, so the
  ends of a 7 m wall were open. Logs and fences had no collision at all.
- Bullets and arrows tested for walls only every 1.1 m, so a 25 cm wall was usually skipped.
- Zombie steps / charges / knockback checked only the end point of each move (lag spikes could jump a wall).
- Dungeon: the six pillars and the chest were not solid; partition ends ignored the walker's radius.
- Landmark and guild blockers ignored the collider radius, so the wide truck drove into them.

Fix:
- `js/solids.js` (new, pure): real footprints as oriented boxes (rounded by the walker's radius); `rayHit` samples
  every 12 cm inside each solid's reach; ruins keep an open interior with solid side walls and door slab.
- `physics.js`: re-exports them; `sweepOK` checks every 25 cm along a move (used by zombies and boss charge).
- `combat.js`, `zombieAI.js`: bullets/arrows use `rayHit`; zombie moves use `sweepOK`.
- `dungeon.js`: partitions, pillars and chest are rounded boxes (chest stops blocking once looted).
- `landmarks.js`, `guild.js`: blockers take the collider radius.

Test: `node tests/walls.test.mjs` (4000 lag-spike sprints per wall type + thousands of shots; all blocked).
