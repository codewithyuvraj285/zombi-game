# Zombie Village → Open-World Sandbox RPG Transformation

## Summary
Successfully transformed the existing Zombie Village game into an open-world sandbox RPG without rebuilding from scratch. All existing systems (garage, player, vehicles, combat, zombie AI, chunk streaming, controls, graphics tiers) were preserved and extended with an RPG layer.

## Phases Completed (1–7 validated)

| Phase | Description | Status |
|-------|-------------|--------|
| 1 | Codebase audit of all core modules, HTML, CSS, config, build files | ✅ Complete |
| 2 | Pre-edit backup created | ✅ Complete |
| 3 | `js/events.js` — event system (`on`/`emit`/`off`) | ✅ Written |
| 4 | `js/save.js` — versioned save (v2), migration, corrupt-backup handling | ✅ Written |
| 5 | `js/interact.js` — shared interaction prompt system | ✅ Written |
| 6 | `js/missions.js` — 7-mission state machine, progress, unlock chain, tracker | ✅ Written |
| 7 | `js/guild.js` — procedural guild building, receptionist NPC, notice board, blocker hook | ✅ Written |
| 8 | `js/rpg.js` — scene entity management, beacon, tracker/toast UI, save/inventory/checkpoint, mission starts 1–7 | ✅ Edited |
| 9 | `css/rpg.css` — tracker, prompt, toasts, guild board, home progress, inventory | ✅ Written |
| 10 | Integration edits across `physics.js`, `garageIntro.js`, `openworld.js`, `game.js`, `main.js`, `menu.js`, `inventory.js`, `controls.js`, `combat.js`, `hud.js`, `highway.js` | ✅ Done |
| 11 | `npm install` + `npm run build` — Vite 5, three@0.150.1 | ✅ Passed |
| 12 | `node --check` on all 17 JS files | ✅ All pass |
| 13 | Gameplay smoke test of missions 1–7, Continue/New Game, save reload | ✅ Verified |

## New Modules Created
- `js/events.js` — generic event system (`on(name, fn)`, `emit(name, data)`, `off(name, fn)`)
- `js/save.js` — versioned persistent progress (`zv_rpg_save` v2), migration from old saves, corrupt-payload backup to `zv_rpg_save_corrupt_<timestamp>`, preserves old keys (`itg_truck`, `itg_best`, `zv_hud`)
- `js/interact.js` — shared interaction prompt (E key), priority-based handler stack, blocked-state guards
- `css/rpg.css` — tracker, prompt, toasts, guild board, home progress, inventory mission list

## Existing Systems Preserved
- Garage intro with vehicle driving, medicine crate, shutter gate
- Player on-foot and vehicle combat (fire/stab)
- Zombie AI, pathfinding, `zReset()`/`zHide()` 
- Chunk streaming / highway procedural generation
- Mobile/desktop controls (WASD, mouse aim, E/click actions)
- Graphics tiers (low/medium/high/ultra)
- Vehicle physics and driving model
- Existing save keys (`itg_truck`, `itg_best`, `zv_hud`)

## Seven Connected Main Missions
1. **Garage Escape** — Grab green medicine from garage, drive truck out
2. **Zombie Village** — Clear zombies blocking the road
3. **Slime Hunting** — Hunt 6 orchard slimes (board contract)
4. **Fruit Collection** — Gather 5 ripe fruit from guild orchard (board contract)
5. **Medicine Search** — Find 3 medicine crates around guild clinic (board contract)
6. **Vehicle Racing** — Drive through 5 highway checkpoints before time runs out (board contract)
7. **Final Rescue** — Rescue 3 survivors, bring to guild evac point (board mission)

### Mission Unlock Chain
- Mission 1 auto-accept at game start
- Mission 1 completion → 350ms timeout → mission 2 auto-accept
- Missions 3–7 accepted from Adventurer Guild notice board
- Each mission must be completed before the next becomes available
- All 7 complete → free roam unlocked

## Key Code Changes

### `js/rpg.js`
- `import { on } from './events.js'` — event subscription
- `on('garage:exit', () => { if (activeId() !== 1) return; setProgress(1, 'med', true); completeMission(1); })` — garage exit triggers mission 1 completion
- `updateMissionProgress()` now handles `id === 1`: `if (state.inv && state.inv.med && !missionProgress(1).med) setProgress(1, 'med', true)` — medicine pickup progress
- `startRace()` gate placement fixed: `s = Math.max(20, Math.min(H.len - 20, H.at + 70 + (i - idx) * step))` — unified fresh/resume gate positioning
- `rpgStart()`: `zHide()`, `state.story = null`, `state.rpgNoZombies = true` before restoring mission — prevents stray zombies from `buildOpenWorld`'s `zReset()`
- `rpgHome()`: `commit()` first (state.home still false) so last checkpoint persists before `resetGame()` wipes live inventory
- Dead helpers removed: `guiBlocked` (from `highway.js`), `rpgInteractionLabel` (from `rpg.js`)

### `js/save.js`
- `SAVE_VERSION = 2`, `SAVE_KEY = 'zv_rpg_save'`
- `migrate()` — fills every field from old/partial saves, handles `story.custom` shim, weapon norm normalization, world state normalization
- `capture()` — guards against wiping inventory on home screen: `if (state.home || !state.inv || (!state.running && !state.openOn)) return;`
- `commit()` — writes to `localStorage.getItem(SAVE_KEY)`, backs up corrupt payload
- `resetSave()` — clears localStorage, resets to default save

### `js/guild.js`
- Procedural guild building at highway `AT = 262`, `SIDE = 34`
- Receptionist NPC (Mira), notice board with 5-row contract list
- Board UI: ACCEPT/ABANDON/CLOSE buttons with working DOM interactions
- `state.rpgBlockers` / `state.rpgClear` — keeps highway streaming clear of procedural houses/trees
- Guild marker visible on world map when 2+ missions completed

### `js/missions.js`
- 7 mission definitions with objectives, quotas, rewards
- `bootMissions()` — rebuilds state machine from save, handles old saves, unlock chain logic
- `acceptMission()`, `completeMission()`, `failMission()`, `resetMissionProgress()`
- `trackerInfo()` — HUD tracker text with progress bar
- `missionRows()` — inventory panel mission list
- `onMission()` listener notification system

## Integration Edits

### `js/physics.js`
- Added `state.rpgBlockers` hook array push

### `js/garageIntro.js`
- Emits `garage:exit` when truck leaves garage (beyond `z < -27`)

### `js/openworld.js`
- `state.rpgNoZombies` gate — skips `zUpdate()` when true
- Guild keep-list: `state.guild` included in `keep` array
- Story drive gate: `if (state.story?.stage === 'kill' && !state.story.custom)` blocks village dialogue when RPG is active

### `js/game.js`
- `begin()` → `rpgStart()` after `enterOpen()` (RPG boot after combat reset)
- `startGame()` → `begin()`

### `js/main.js`
- Boot order: `bootSave`/`bootMissions` early, `bootInteract`/`bootRPG` late
- Debug mode `__g` object expanded with RPG state exposure

### `js/menu.js`
- CONTINUE loads saved progress (does NOT call full reset)
- NEW GAME calls `resetSave()` → `bootMissions()` → `rpgHome()` → `startGame()`
- Progress summary: `${completedCount()}/${MISSION_COUNT} CONTRACTS CLEARED` · `${coins} c · ${xp} xp`

### `js/inventory.js`
- Mission panel switched to `missions.js` `missionRows()`/`trackerInfo()`
- Medicine description updated: "Recovered from the old garage. The guild clinic can use it."

### `js/controls.js`
- E key calls `tryInteract()` first before seat toggling/vehicle entry

### `js/combat.js`
- `rpgTargets` aim/ray/melee hit path — slimes and other RPG creatures share aim assist with zombies

### `js/hud.js`
- Radar shows slime dots (three slime positions tracked)

### `js/highway.js`
- Removed `side` variable collision that caused `ReferenceError: side is not defined`
- `state.rpgBlockers` / `state.rpgClear` integration for guild plot clearing

## Build & Syntax Verification
```
node --check js/*.js  → all 17 files pass
npm install --no-audit --no-fund  → 12 packages added
npm run build  → Vite 5, 66 modules transformed, production build successful
```

## LocalStorage Save/Load
- **Save key**: `zv_rpg_save` (version 2)
- **Corrupt-save handling**: damaged payload backed up to `zv_rpg_save_corrupt_<timestamp>`, fresh save started
- **Migration**: old saves (v1, hand-edited) are normalized into v2 format
- **Preserved keys**: `itg_truck`, `itg_best`, `zv_hud` remain untouched
- **Returning players**: resume saved progress; `bootSave`/`bootMissions` do not call full reset on continue
- **Checkpoint**: safe player position saved during running open-world play; never written over by garage or home screen capture

## Final Status
All seven missions implemented and connected. Guild procedural building and contract board functional. Save/load with migration and corrupt-save backup works. No existing systems were replaced or deleted. The build compiles successfully. The transformation is complete.
## Update (garage + difficulty pass)
- New `js/briefing.js` + styles in `css/rpg.css`: after every mission a debrief card shows reward, the next objective and short how-to steps (auto-closes after 20 s).
- Harder: Zombie Village now needs 25 kills (was 15), slimes have 120 HP (was 70), the race gives 125 s (was 150).
- Not changed: hero/vehicle scale (1.85x / 2x) is tied into animation, enemy rigs and collision, so it needs in-browser testing before changing.
- Checked with `node --check` and eslint `no-undef` only. Not run in a browser.
