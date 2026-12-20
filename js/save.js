// Versioned persistent progress for the open-world sandbox RPG.
//
// The old game only kept a best score and the truck colours. This module owns the
// RPG save: completed/unlocked missions, active mission, objective progress,
// inventory, rewards and a safe player checkpoint. It never clears completed
// missions when a new browser session starts.
import { state } from './state.js';
import { H } from './highway.js';

export const SAVE_KEY = 'zv_rpg_save';
export const SAVE_VERSION = 2;
const CORRUPT_PREFIX = 'zv_rpg_save_corrupt_';
const WEAPONS = ['pistol', 'pdw', 'rifle', 'deagle', 'knife'];

const copy = o => { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return null; } };
const finite = (n, d = 0) => Number.isFinite(+n) ? +n : d;
const clampId = n => { const v = Math.round(+n); return Number.isSafeInteger(v) && v >= 1 && v <= 99999 ? v : null; };

export function defaultSave() {
  return {
    v: SAVE_VERSION,
    createdAt: Date.now(),
    updatedAt: 0,
    garageDone: false,
    active: null,
    unlocked: [1],
    completed: [],
    missions: {},
    inv: {
      weapons: { pistol: null, pdw: null, rifle: null, deagle: null, knife: null },
      med: false,
      cur: null,
      taken: []
    },
    rewards: { coins: 0, xp: 0 },
    checkpoint: null,
    world: {
      slimes: { killed: [] },
      fruit: { taken: [] },
      crates: { opened: [], med: 0 },
      race: { best: null },
      rescue: { killed: [], gathered: false }
    },
    story: null,
    extra: {},
    stats: { kills: 0, best: 0 }
  };
}

function normMission(raw) {
  const d = {
    status: 'locked',
    progress: {},
    startedAt: 0,
    completedAt: 0,
    replays: 0
  };
  if (!raw || typeof raw !== 'object') return d;
  if (typeof raw.status === 'string') d.status = raw.status;
  if (raw.progress && typeof raw.progress === 'object') {
    for (const k of Object.keys(raw.progress)) {
      const v = raw.progress[k];
      if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') d.progress[k] = v;
    }
  }
  d.startedAt = finite(raw.startedAt);
  d.completedAt = finite(raw.completedAt);
  d.replays = Math.max(0, Math.round(finite(raw.replays)));
  return d;
}

function normWeapon(g) {
  if (!g || typeof g !== 'object') return null;
  return { mag: Math.max(0, Math.round(finite(g.mag))), res: Math.max(0, Math.round(finite(g.res))) };
}

// Accept older / partially written saves and fill every field with a safe value.
function migrate(raw) {
  const out = defaultSave();
  if (!raw || typeof raw !== 'object') return out;

  out.createdAt = finite(raw.createdAt, out.createdAt);
  out.updatedAt = finite(raw.updatedAt);
  out.garageDone = !!raw.garageDone;
  out.active = clampId(raw.active);

  if (Array.isArray(raw.unlocked)) out.unlocked = raw.unlocked.map(clampId).filter(Boolean);
  if (Array.isArray(raw.completed)) out.completed = raw.completed.map(clampId).filter(Boolean);
  if (!out.unlocked.includes(1)) out.unlocked.unshift(1);
  out.unlocked = [...new Set(out.unlocked)].sort((a, b) => a - b);
  out.completed = [...new Set(out.completed)].sort((a, b) => a - b);
  if (out.completed.includes(1)) out.garageDone = true;

  if (raw.missions && typeof raw.missions === 'object') {
    for (const [key, value] of Object.entries(raw.missions)) { const id = clampId(key); if (id && value) out.missions[id] = normMission(value); }
  }
  for (const id of out.completed) {
    if (!out.missions[id]) out.missions[id] = normMission(null);
    out.missions[id].status = 'completed';
  }

  const inv = raw.inv && typeof raw.inv === 'object' ? raw.inv : {};
  const weapons = inv.weapons && typeof inv.weapons === 'object' ? inv.weapons : {};
  for (const k of WEAPONS) {
    // v1 stored weapon objects at inv.pistol etc. Accept both shapes.
    const g = weapons[k] !== undefined ? weapons[k] : inv[k];
    out.inv.weapons[k] = normWeapon(g);
  }
  out.inv.med = !!inv.med;
  out.inv.cur = WEAPONS.includes(inv.cur) ? inv.cur : null;
  if (Array.isArray(inv.taken)) out.inv.taken = inv.taken.filter(v => typeof v === 'string').slice(0, 2500);

  if (raw.extra && typeof raw.extra === 'object') { try { const t = JSON.stringify(raw.extra); if (t.length < 20000) out.extra = JSON.parse(t) } catch (e) { out.extra = {} } }

  const rw = raw.rewards && typeof raw.rewards === 'object' ? raw.rewards : {};
  out.rewards.coins = Math.max(0, Math.round(finite(rw.coins)));
  out.rewards.xp = Math.max(0, Math.round(finite(rw.xp)));

  if (raw.checkpoint && typeof raw.checkpoint === 'object') {
    const cp = raw.checkpoint;
    if (Number.isFinite(+cp.x) && Number.isFinite(+cp.z)) {
      out.checkpoint = {
        x: +(+cp.x).toFixed(2), z: +(+cp.z).toFixed(2),
        yaw: finite(cp.yaw), foot: !!cp.foot, s: Math.max(0, finite(cp.s))
      };
    }
  }

  const w = raw.world && typeof raw.world === 'object' ? raw.world : {};
  if (w.slimes && Array.isArray(w.slimes.killed)) out.world.slimes.killed = w.slimes.killed.filter(v => typeof v === 'string').slice(0, 200);
  if (w.fruit && Array.isArray(w.fruit.taken)) out.world.fruit.taken = w.fruit.taken.filter(v => typeof v === 'string').slice(0, 200);
  if (w.crates) {
    if (Array.isArray(w.crates.opened)) out.world.crates.opened = w.crates.opened.filter(v => typeof v === 'string').slice(0, 200);
    out.world.crates.med = Math.max(0, Math.round(finite(w.crates.med)));
  }
  if (w.race && Number.isFinite(+w.race.best)) out.world.race.best = +(+w.race.best).toFixed(2);
  if (w.rescue) {
    if (Array.isArray(w.rescue.killed)) out.world.rescue.killed = w.rescue.killed.filter(v => typeof v === 'string').slice(0, 200);
    out.world.rescue.gathered = !!w.rescue.gathered;
  }

  if (raw.story && typeof raw.story === 'object' && raw.story.custom) {
    out.story = {
      custom: true,
      stage: typeof raw.story.stage === 'string' ? raw.story.stage : 'travel',
      village: 0,
      dead: {
        normal: Math.max(0, finite(raw.story.dead && raw.story.dead.normal)),
        dog: Math.max(0, finite(raw.story.dead && raw.story.dead.dog)),
        senior: Math.max(0, finite(raw.story.dead && raw.story.dead.senior))
      }
    };
  }

  const st = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  out.stats.kills = Math.max(0, Math.round(finite(st.kills)));
  out.stats.best = Math.max(0, Math.round(finite(st.best)));
  return out;
}

let data = null;
let loaded = false;
let timer = 0;

export function loadSave() {
  let text = '';
  let raw = null;
  try { text = localStorage.getItem(SAVE_KEY) || ''; } catch (e) { text = ''; }
  if (text) {
    try { raw = JSON.parse(text); }
    catch (e) {
      raw = null;
      // Keep the damaged payload instead of silently throwing the player's run away.
      try { localStorage.setItem(CORRUPT_PREFIX + Date.now(), text); } catch (x) {}
      console.warn('RPG save was corrupted; a backup copy was kept and a fresh save was started.');
    }
  }
  data = migrate(raw);
  if (!raw && !text) {
    // Carry the old arcade best score over to the new profile.
    try { data.stats.best = Math.max(0, +localStorage.getItem('itg_best') || 0); } catch (e) {}
  }
  loaded = true;
  return data;
}

export function getSave() {
  if (!loaded || !data) loadSave();
  return data;
}

export function hasProgress() {
  const s = getSave();
  return !!(s.garageDone || s.completed.length || s.active || s.unlocked.length > 1);
}

export function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
}

// Copy the live game state into the save payload. Only safe checkpoints are kept:
// a position inside the garage or on the home screen is never written over the
// last good open-world checkpoint.
function capture() {
  if (!data) return;
  // On the home screen / before a run starts the live inventory is empty; never
  // let that wipe the stored profile (kills, weapons, coins).
  if (state.home || !state.inv || (!state.running && !state.openOn)) return;
  if (state.inv) {
    data.inv.weapons = data.inv.weapons || {};
    for (const k of WEAPONS) {
      const g = state.inv[k];
      data.inv.weapons[k] = g && typeof g === 'object' ? { mag: Math.max(0, g.mag | 0), res: Math.max(0, g.res | 0) } : null;
    }
    data.inv.med = !!state.inv.med;
    data.inv.cur = WEAPONS.includes(state.cur) ? state.cur : null;
    if (state.taken && typeof state.taken.forEach === 'function') data.inv.taken = [...state.taken].slice(0, 2500);
  }
  if (state.saveHooks) { try { data.extra = Object.assign({}, data.extra, state.saveHooks.capture()) } catch (e) { /* keep previous extra */ } }
  data.rewards.coins = Math.max(0, Math.round(Number.isFinite(state.coins) ? state.coins : data.rewards.coins || 0));
  data.rewards.xp = Math.max(0, Math.round(Number.isFinite(state.xp) ? state.xp : data.rewards.xp || 0));
  data.stats.kills = Math.max(0, state.kills | 0);

  if (state.running && state.openOn && !state.gi && !state.home) {
    const p = state.foot ? state.man.position : state.player.position;
    if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) {
      data.checkpoint = {
        x: +p.x.toFixed(2),
        z: +p.z.toFixed(2),
        yaw: +Number(state.yaw || 0).toFixed(3),
        foot: !!state.foot,
        s: +Math.max(0, H && Number.isFinite(H.at) ? H.at : 0).toFixed(1)
      };
    }
  }

  if (state.story && state.story.custom) {
    data.story = {
      custom: true,
      stage: state.story.stage || 'travel',
      village: 0,
      dead: {
        normal: Math.max(0, state.story.dead?.normal | 0),
        dog: Math.max(0, state.story.dead?.dog | 0),
        senior: Math.max(0, state.story.dead?.senior | 0)
      }
    };
  } else if (state.running && state.openOn) {
    data.story = null;
  }
}

export function commit() {
  if (!loaded || !data) loadSave();
  capture();
  data.updatedAt = Date.now();
  if (timer) { clearTimeout(timer); timer = 0; }
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); }
  catch (e) { console.warn('Could not write RPG save', e); }
  return data;
}

export function scheduleSave(delay = 900) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { timer = 0; try { commit(); } catch (e) { console.warn(e); } }, Math.max(0, delay));
}

export function resetSave() {
  data = defaultSave();
  loaded = true;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  return data;
}

export function bootSave() {
  getSave();
  const flush = () => { try { commit(); } catch (e) {} };
  addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  addEventListener('pagehide', flush);
  addEventListener('beforeunload', flush);
}
