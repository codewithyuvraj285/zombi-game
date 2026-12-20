// Phase 6: a configurable run layered on the existing underground room (js/dungeon.js):
//   waves of enemies -> traps -> hidden treasure -> boss -> completion reward.
// The layout/spawn table is generated from a DIFFICULTY config, so new difficulties or dungeon themes are just data.
import * as THREE from 'three';
import { state } from './state.js';
import { hurt } from './health.js';
import { say, feed } from './hud.js';
import { addInteraction } from './interact.js';
import { addXp, rankIndex } from './rank.js';
import { scheduleSave } from './save.js';
import { contractEvent } from './contracts.js';

export const DIFFS = [
  { name: 'EASY', waves: [6, 8], traps: 2, boss: 'gchief', table: [['normal', 20], ['gsmall', 14], ['slime_g', 8]], coins: 90, xp: 90, trapDmg: 8 },
  { name: 'NORMAL', waves: [8, 10, 12], traps: 3, boss: 'mutated', table: [['normal', 20], ['fast', 8], ['gsmall', 10], ['gwar', 10], ['garcher', 6], ['slime_p', 4]], coins: 180, xp: 180, trapDmg: 12 },
  { name: 'HARD', waves: [10, 12, 14, 16], traps: 4, boss: 'gking', table: [['armored', 12], ['fast', 10], ['gwar', 12], ['garcher', 10], ['gchief', 3], ['mutated', 6], ['slime_b', 6]], coins: 360, xp: 360, trapDmg: 16 },
  { name: 'NIGHTMARE', waves: [12, 14, 16, 18, 20], traps: 5, boss: 'zboss', table: [['armored', 14], ['heavy', 8], ['mutated', 10], ['gchief', 6], ['garcher', 10], ['slime_boss', 0.4]], coins: 700, xp: 700, trapDmg: 22 },
];
export const TRAP_SPOTS = [[0, 0], [-6, 8], [6, -8], [0, -14], [6, 12]];
const TREASURE = { x: -6.6, z: -15.6 };

let traps = [], treasure = null, el = null;

// Difficulty follows guild rank (Beginner/Bronze = EASY ... Platinum+ = NIGHTMARE) unless forced via state.dungeonDiff.
export const pickDifficulty = () => Math.min(DIFFS.length - 1, state.dungeonDiff != null ? state.dungeonDiff : Math.floor(rankIndex() / 2));

function ensureProps() {
  if (traps.length || !state.dungeonRoot) return;
  const plate = new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: .8 }), spike = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, roughness: .35, metalness: .7 });
  for (const [x, z] of TRAP_SPOTS) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.visible = false;
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.6, .12, 2.6), plate.clone()); p.position.y = .06; g.add(p);
    const sp = new THREE.Group(); for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.16, 1.1, 6), spike); c.position.set((i % 3 - 1) * .8, .55, ((i / 3 | 0) - 1) * .8); sp.add(c) } sp.scale.y = .02; g.add(sp);
    state.dungeonRoot.add(g); traps.push({ g, p, sp, x, z, t: Math.random() * 3, hit: false });
  }
  treasure = new THREE.Group(); treasure.position.set(TREASURE.x, 0, TREASURE.z); treasure.visible = false;
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: .8 }), gold = new THREE.MeshStandardMaterial({ color: 0xd4a72c, roughness: .35, metalness: .6, emissive: 0x3a2a00 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, .7, .9), wood); b.position.y = .45; treasure.add(b);
  const l = new THREE.Mesh(new THREE.BoxGeometry(1.25, .22, .95), gold); l.position.y = .9; treasure.add(l);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe08a })); glow.position.y = 1.4; treasure.add(glow);
  state.dungeonRoot.add(treasure);
  addInteraction({
    priority: 26,
    prompt() { const r = state.dungeonRun; return r && !r.treasureTaken && state.inDungeon && Math.hypot(state.man.position.x - TREASURE.x, state.man.position.z - TREASURE.z) < 2.4 ? 'OPEN HIDDEN TREASURE' : '' },
    run() {
      const r = state.dungeonRun; if (!r || r.treasureTaken) return false; r.treasureTaken = true; treasure.visible = false;
      const c = 40 * (r.diff + 1); state.coins = (state.coins || 0) + c; addXp(25 * (r.diff + 1)); state.hp = Math.min(100, state.hp + 30);
      feed('HIDDEN TREASURE · +' + c + ' COINS · HEALTH +30', 'pick'); scheduleSave(); return true;
    }
  });
}

function startWave(r) {
  r.wave++; r.phase = 'wave'; r.waveSize = r.cfg.waves[r.wave - 1]; r.spawnLeft = r.waveSize; r.killed = 0;
  say('WAVE ' + r.wave + ' / ' + r.cfg.waves.length);
}
export function startDungeonRun() {
  ensureProps(); const diff = pickDifficulty(), cfg = DIFFS[diff];
  state.dungeonRun = { diff, cfg, wave: 0, phase: 'wave', spawnLeft: 0, waveSize: 0, killed: 0, bossPending: false, done: false, treasureTaken: false };
  startWave(state.dungeonRun);
  traps.forEach((t, i) => { t.g.visible = i < cfg.traps; t.hit = false; t.t = i * .7 });
  if (treasure) treasure.visible = true;
  feed('DUNGEON · ' + cfg.name + ' · ' + cfg.waves.length + ' WAVES + BOSS', 'warn');
}
export function endDungeonRun() { state.dungeonRun = null; for (const t of traps) t.g.visible = false; if (treasure) treasure.visible = false; if (el) el.style.display = 'none' }

// Spawn gate used by zombieAI.pickKind while a run is active. Returns a kind or null (= wait).
export function dungeonKind(rollFrom) {
  const r = state.dungeonRun; if (!r) return undefined;
  if (r.bossPending) { r.bossPending = false; r.bossAlive = true; return r.cfg.boss }
  if (r.phase === 'wave' && r.spawnLeft > 0) { r.spawnLeft--; return rollFrom(r.cfg.table.filter(t => t[1] >= 1)) }
  return null;
}
// Called from zombieAI.rewardKill for every enemy the player kills.
export function dungeonKill(z) {
  const r = state.dungeonRun; if (!r || r.done || !state.inDungeon) return;
  if (r.phase === 'boss') { if (z.kind === r.cfg.boss) completeRun(r); return }
  r.killed++;
  if (r.killed >= r.waveSize) {
    if (r.wave < r.cfg.waves.length) { say('WAVE CLEARED'); startWave(r) }
    else { r.phase = 'boss'; r.bossPending = true; say('THE BOSS AWAKENS!') }
  }
}
function completeRun(r) {
  r.done = true; r.phase = 'done';
  state.coins = (state.coins || 0) + r.cfg.coins; addXp(r.cfg.xp); state.pts += r.cfg.coins * 5;
  state.dungeonClears = (state.dungeonClears || 0) + 1; contractEvent('dungeon');
  say('DUNGEON CLEARED · ' + r.cfg.name); feed('REWARD · +' + r.cfg.coins + ' COINS · +' + r.cfg.xp + ' XP', 'pick'); scheduleSave();
}

export function dungeonRunTick(dt) {
  const r = state.dungeonRun;
  if (!r || !state.inDungeon) { if (el) el.style.display = 'none'; return }
  if (!el) { el = document.createElement('div'); el.style.cssText = 'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:25;padding:6px 14px;border-radius:10px;background:#000a;color:#ffe9bd;font:800 12px system-ui;letter-spacing:.08em;pointer-events:none'; document.body.appendChild(el) }
  const alive = state.zombies.filter(z => z.state !== 'gone' && z.state !== 'down').length;
  el.style.display = 'block';
  el.textContent = 'DUNGEON · ' + r.cfg.name + ' · ' + (r.done ? 'CLEARED - LEAVE VIA THE EXIT' : r.phase === 'boss' ? 'BOSS FIGHT' : 'WAVE ' + r.wave + '/' + r.cfg.waves.length + ' · ' + Math.max(0, r.waveSize - r.killed) + ' LEFT');
  if (state.foot && !state.gameOver) for (const t of traps) { // spike cycle: 1.4s armed (red) -> 0.7s spikes up -> rest
    if (!t.g.visible) continue;
    t.t = (t.t + dt) % 3.2; const up = t.t > 1.4 && t.t < 2.1, armed = t.t > .6 && t.t <= 1.4;
    t.sp.scale.y = THREE.MathUtils.damp(t.sp.scale.y, up ? 1 : .02, 18, dt); t.p.material.emissive.setHex(armed ? 0x661010 : 0x000000);
    if (up && !t.hit && Math.abs(state.man.position.x - t.x) < 1.5 && Math.abs(state.man.position.z - t.z) < 1.5 && state.man.position.y < .9) { t.hit = true; hurt(r.cfg.trapDmg) }
    if (!up) t.hit = false;
  }
}
