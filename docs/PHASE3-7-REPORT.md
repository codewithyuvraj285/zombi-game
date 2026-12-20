# Phase 3-7 report (UNTESTED - written without a working `three`/`vite` install)

Checked only with esbuild (syntax) and eslint `no-undef` across `js/`. Nothing below has been run in a browser.

## Done in code
- **Phase 3 enemies** - `js/characters/EnemyRigs.js` + `EnemyAnimator.js`: procedural humanoid zombies (normal, fast, heavy, armored, mutated, boss + old senior/brute), goblins (small, warrior, archer, chief, king), slimes (green, blue, poison, giant boss) and the dog. `zombieModel.js` / `dog.js` no longer load GLBs. Rigs are pooled per kind.
- **AI** (`zombieAI.js`): idle/wander, detect, chase, attack, stagger, die; gunshot hearing; pack alerts; archers keep distance and fire arrows; chief/king war-cry speed buff; slimes move only while hopping; boss phases (3) with slam and charge patterns; poison DOT.
- **Combat** (`combat.js`, `combatfx.js`): 12% crits, knockback, stagger, floating damage numbers, enemy/boss health bars, rewards (score, coins, ammo, boss heal).
- **Phase 4 vehicles** - `js/vehicles/ProceduralVehicle.js`: army truck, GMC pickup, jeep, sedan, motorcycle (no GLB). Wheels spin, front hubs steer, body suspension. `vehicleStatus.js`: fuel + hull damage, smoke, refuel/repair next to the Guild. Lobby previews use the procedural models.
- **Phase 5 (partial)** - `js/landmarks.js`: military base, abandoned hospital, ancient ruins, goblin caves. Procedural, solid (rpgBlockers), shown only within 520 units, announce on arrival (+250 score), and each area spawns its own enemies and a rare boss (Tyrant / Giant Slime / Goblin King).
- **Phase 6** - `rank.js`: Beginner..Legend from XP (kills give XP), shown in the Guild header. `contracts.js`: repeatable rank-scaled Guild bounties (kill zombie/goblin/slime, boss, collect medicine/resources, deliver, explore, clear dungeon, defend guild) with progress, claim-at-guild rewards, persisted in localStorage; shown under the story missions. `dungeonRun.js`: dungeon difficulty by rank (EASY..NIGHTMARE), enemy waves, spike traps, hidden treasure, boss and completion reward, driven by a data config.

- **Phase 7 (partial)** - `survival.js`: hunger + energy (HUD bars, starvation/exhaustion damage, rest by standing still), item bag with 5 rarities (food, medicine, materials), enemy loot drops scaled by enemy tier, quick-use keys V (food) / N (medicine), weapon upgrades (5 levels, +12% damage each, paid in scrap/circuit/alloy/core). Inventory screen lists items with USE / UPGRADE buttons and shows guild rank. Save now stores bag, upgrades, hunger, energy, vehicle fuel/hull, discovered areas and dungeon clears (`save.extra`).
- Whole project bundles with esbuild (three external) with no errors or warnings.

## Not done / needs your decision
- No new Settings / Map screens (only the existing pause, minimap and quality options); no armour slots (equipment upgrade = weapons only).
- Phase 5 remaining: terrain height generator, mountains, rivers/lakes/bridges, underground dungeon variants. Existing terrain and chunk streaming untouched.
- Story missions (the original 7) are not rank-gated; bounties are. Rescue survivors and escort NPC contracts do not exist yet.
- The dungeon is still the single existing room (partitions) - waves/traps/boss run inside it; no separate multi-room maps or portals.
- Goblins do not fight zombies (all enemies target the player).
- Vehicle fuel/hull are not saved; only the 5 vehicle kinds in the lobby are drivable (jeep/sedan/bike use the GMC-class hull).
- Old GLBs (zombie, dog, army, gmc) are now unused at runtime and can be deleted from `assets/`.
- `tests/` and `dist/` were not updated; run `npm ci && npm run build` first.

## First things to test
1. `npm run build` - fix any import typo. 2. Open world on foot: zombies/goblins/slimes appear, bars and damage numbers show. 3. Boss spawn (after 8 kills, rare). 4. Lobby > vehicle tab (5 vehicles). 5. Drive: wheels, steering, fuel/hull bar, refuel at Guild.
