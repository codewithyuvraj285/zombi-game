// The seven connected main missions of the open-world RPG.
//
// This module owns mission data and the mission state machine only: which mission
// is active, what is unlocked, how far the objectives are and what the player is
// rewarded. Creating world objects (slimes, crates, gates, ...) is the job of the
// runtime layer (rpg.js), which registers itself with setMissionRuntime().
//
// Progress is stored inside the versioned save (save.js) and is never wiped by a
// normal page load: completed missions stay completed.
import { state } from './state.js';
import { getSave, commit, scheduleSave } from './save.js';

export let MISSION_COUNT = 7;

const MISSIONS = [
  {
    id: 1,
    name: 'Garage Escape',
    tag: 'THE BEGINNING',
    where: 'Old garage · Ponsara road',
    brief: 'Find the green medicine in the garage, escape the village and deliver it to Adventurer Guild.',
    hint: 'Keep the medicine safe. If you die before reaching the guild, you will restart at the garage.',
    reward: { coins: 60, xp: 40 },
    defaults: { med: false, escaped: false },
    objective(p) {
      if (!p.med) return { text: 'Find the green medicine in the garage', done: 0, total: 3 };
      if (!p.escaped) return { text: 'Drive the medicine truck out of the garage', done: 1, total: 3 };
      return { text: 'Deliver the medicine to Adventurer Guild receptionist', done: 2, total: 3 };
    }
  },
  {
    id: 2,
    name: 'Zombie Village',
    tag: 'DEFEND THE ROAD',
    where: 'Village outskirts',
    brief: 'The dead have blocked the highway. Put them down and clear the road out of the village.',
    hint: 'Shoot or knife the zombies. Kills with the truck also count.',
    reward: { coins: 120, xp: 80 },
    defaults: { kills: 0 },
    quota: 15,
    objective(p) {
      const n = Math.min(15, p.kills | 0);
      return { text: 'Clear the zombies on the road', done: n, total: 15 };
    }
  },
  {
    id: 3,
    name: 'Slime Hunting',
    tag: 'GUILD CONTRACT',
    where: 'Orchard behind the guild',
    brief: 'Bouncing slimes are ruining the guild orchard. Hunt six of them before they multiply.',
    hint: 'Slimes take a few hits. Keep moving, they burn on contact.',
    reward: { coins: 90, xp: 70 },
    defaults: { kills: 0 },
    quota: 6,
    objective(p) {
      const n = Math.min(6, p.kills | 0);
      return { text: 'Hunt the orchard slimes', done: n, total: 6 };
    }
  },
  {
    id: 4,
    name: 'Fruit Collection',
    tag: 'GUILD CONTRACT',
    where: 'Guild orchard',
    brief: 'The guild kitchen is empty. Gather five ripe fruit from the orchard trees.',
    hint: 'Walk close to a glowing fruit and press E / the action button.',
    reward: { coins: 80, xp: 60 },
    defaults: { count: 0 },
    quota: 5,
    objective(p) {
      const n = Math.min(5, p.count | 0);
      return { text: 'Collect ripe fruit', done: n, total: 5 };
    }
  },
  {
    id: 5,
    name: 'Medicine Search',
    tag: 'GUILD CONTRACT',
    where: 'Guild clinic stores',
    brief: 'A fever is spreading through the village. Find the three green medicine crates the guild stored outside.',
    hint: 'Search the marked crates around the guild. Press E to open one.',
    reward: { coins: 110, xp: 80 },
    defaults: { count: 0 },
    quota: 3,
    objective(p) {
      const n = Math.min(3, p.count | 0);
      return { text: 'Recover medicine crates', done: n, total: 3 };
    }
  },
  {
    id: 6,
    name: 'Vehicle Racing',
    tag: 'GUILD CONTRACT',
    where: 'Highway time trial',
    brief: 'Prove the road is safe again: drive through five checkpoints before the clock runs out.',
    hint: 'You must be in a vehicle. Checkpoints appear one after another.',
    reward: { coins: 150, xp: 120 },
    defaults: { gate: 0, time: 0, started: 0, total: 5 },
    quota: 5,
    limit: 150,
    objective(p) {
      const n = Math.min(5, p.gate | 0);
      const t = Math.max(0, Math.round((p.time | 0)));
      return { text: (p.started ? 'Checkpoint ' + Math.min(5, n + 1) + ' of 5 · ' + t + 's' : 'Reach the first checkpoint in a vehicle'), done: n, total: 5 };
    }
  },
  {
    id: 7,
    name: 'Final Rescue',
    tag: 'FINAL MISSION',
    where: 'Burning village outskirts',
    brief: 'Three survivors are trapped in the horde. Reach them, bring them back and get everyone to the guild.',
    hint: 'Rescue each survivor with E, then reach the evac marker at the guild.',
    reward: { coins: 250, xp: 200 },
    defaults: { rescued: 0, evac: false },
    quota: 3,
    objective(p) {
      const n = Math.min(3, p.rescued | 0);
      return p.evac
        ? { text: 'Everyone is safe. Mission complete', done: 4, total: 4 }
        : { text: n >= 3 ? 'Escort the survivors to the guild evac point' : 'Rescue trapped survivors', done: n, total: 4 };
    }
  }
];

const byId = new Map(MISSIONS.map(m => [m.id, m]));

export function registerMission(definition) {
  if (!definition || !Number.isInteger(Number(definition.id)) || Number(definition.id) < 1 || byId.has(Number(definition.id)) || typeof definition.objective !== 'function') return false;
  const mission = { tag: 'GUILD CONTRACT', where: 'Unknown location', brief: '', hint: '', defaults: {}, reward: { coins: 0, xp: 0 }, ...definition, id: Number(definition.id) };
  mission.reward = { coins: Math.max(0, Number(mission.reward?.coins) || 0), xp: Math.max(0, Number(mission.reward?.xp) || 0) };
  MISSIONS.push(mission); MISSIONS.sort((a,b)=>a.id-b.id); byId.set(mission.id, mission); MISSION_COUNT = MISSIONS.length;
  if (data) { data.missions[mission.id] = blank(); data.unlocked = [...new Set([...data.unlocked, mission.id])]; commit(); }
  notify('register', mission.id); return true;
}

let data = null;
let active = null;
let runtime = null;
const listeners = new Set();

const blank = () => ({ status: 'available', progress: {}, startedAt: 0, completedAt: 0, replays: 0 });
const copy = o => { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return {}; } };

export const missionById = id => byId.get(Number(id)) || null;
export const allMissions = () => MISSIONS.slice();
export const setMissionRuntime = r => { runtime = r || null; };

export function onMission(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function notify(type, id, extra) {
  for (const fn of [...listeners]) {
    try { fn(type, id, extra); } catch (e) { console.warn('mission listener failed', e); }
  }
}

function record(id) {
  const m = missionById(id);
  if (!m) return null;
  if (!data.missions[id] || typeof data.missions[id] !== 'object') data.missions[id] = blank();
  return data.missions[id];
}

// Rebuild a consistent state machine from whatever the save contains. Old or
// hand-edited saves cannot leave a mission locked after its prerequisite is done.
export function bootMissions() {
  data = getSave();
  if (!data.missions || typeof data.missions !== 'object') data.missions = {};
  if (!Array.isArray(data.unlocked)) data.unlocked = [];
  if (!Array.isArray(data.completed)) data.completed = [];
  data.completed = [...new Set(data.completed.map(Number))].filter(id => byId.has(id)).sort((a, b) => a - b);

  for (const m of MISSIONS) {
    const rec = data.missions[m.id] || (data.missions[m.id] = blank());
    if (typeof rec.progress !== 'object' || !rec.progress) rec.progress = {};
    if (data.completed.includes(m.id)) rec.status = 'completed';
  }

  // Every registered mission is independently available from the beginning.
  for (const m of MISSIONS) {
    const rec = data.missions[m.id];
    if (data.completed.includes(m.id)) rec.status = 'completed';
    else if (rec.status !== 'active' || Number(data.active) !== m.id) rec.status = 'available';
  }

  active = Number(data.active) || null;
  if (!active || !byId.has(active) || data.missions[active].status !== 'active') {
    active = null;
    data.active = null;
  }

  data.unlocked = MISSIONS.map(m => m.id);
  if (active && !data.unlocked.includes(active)) data.unlocked.push(active);
  data.garageDone = !!data.garageDone || data.completed.includes(1);
  commit();
  return data;
}

export const activeMission = () => (active ? byId.get(active) : null);
export const activeId = () => active;
export const missionStatus = id => { const r = record(id); return r ? r.status : 'locked'; };
export const missionProgress = id => { const r = record(id); return r ? copy(r.progress) : {}; };
export const isActive = id => active === Number(id);
export const completedCount = () => (data ? data.completed.length : 0);
export const unlockedCount = () => MISSIONS.filter(m => data && data.missions[m.id] && data.missions[m.id].status !== 'locked').length;
export const anyActive = () => !!active;

export function trackerInfo() {
  const m = activeMission();
  if (!m) {
    const done = completedCount();
    if (done >= MISSION_COUNT) {
      return { id: 0, name: 'FREE ROAM', tag: 'ALL MISSIONS COMPLETE', text: 'The road is yours. Explore, hunt and drive.', hint: 'All registered guild contracts are finished.', done: MISSION_COUNT, total: MISSION_COUNT, reward: null };
    }
    const next = MISSIONS.find(o => missionStatus(o.id) === 'available');
    return {
      id: 0,
      name: next ? 'NEW CONTRACT' : 'NO CONTRACT',
      tag: next ? next.tag : 'GUILD',
      text: next ? 'Accept "' + next.name + '" at the Adventurer Guild.' : 'Return to the Adventurer Guild.',
      hint: 'The guild board is on the highway, marked by a gold beacon.',
      done: 0,
      total: 1,
      reward: null
    };
  }
  const p = missionProgress(m.id);
  const o = m.objective(p);
  return { id: m.id, name: m.name, tag: m.tag, text: o.text, hint: m.hint, done: o.done, total: o.total, reward: m.reward, where: m.where };
}

function setDefaults(rec, m) {
  rec.progress = copy(m.defaults || {});
}

export function acceptMission(id, opts = {}) {
  id = Number(id);
  const m = missionById(id);
  if (!m || !data) return false;
  const rec = record(id);
  if (!rec) return false;
  if (rec.status === 'completed') return false;
  if (rec.status === 'locked') return false;
  if (active && active !== id) return false;
  if (active === id) return true;

  // A fresh attempt always starts with clean objective counters.
  setDefaults(rec, m);
  rec.status = 'active';
  rec.startedAt = Date.now();
  active = id;
  data.active = id;
  if (!data.unlocked.includes(id)) data.unlocked.push(id);

  if (state.inv) rec.progress.med = !!state.inv.med;
  try {
    if (runtime && runtime.start) runtime.start(id, opts);
  } catch (e) {
    console.warn('mission start failed', e);
    rec.status = 'available';
    active = null;
    data.active = null;
    return false;
  }
  notify('start', id);
  scheduleSave(150);
  return true;
}

export function setProgress(id, key, value) {
  const rec = record(Number(id));
  if (!rec || rec.status !== 'active') return false;
  rec.progress[key] = value;
  scheduleSave(700);
  return true;
}

export function bumpProgress(id, key, n = 1) {
  const rec = record(Number(id));
  if (!rec || rec.status !== 'active') return null;
  rec.progress[key] = Math.max(0, (rec.progress[key] | 0) + n);
  scheduleSave(500);
  return rec.progress[key];
}

export function completeMission(id) {
  id = Number(id);
  const m = missionById(id);
  if (!m || !data) return false;
  const rec = record(id);
  if (!rec || rec.status === 'completed') return false;
  rec.status = 'completed';
  rec.completedAt = Date.now();
  if (!data.completed.includes(id)) data.completed.push(id);
  data.completed.sort((a, b) => a - b);
  if (m.id === 1) data.garageDone = true;

  // The final objective is recorded as complete even if the tick that triggered
  // the mission did not write it first.
  if (m.id === 2 || m.id === 3) rec.progress.kills = Math.max(rec.progress.kills | 0, m.quota || 0);
  if (m.id === 4) rec.progress.count = Math.max(rec.progress.count | 0, m.quota || 0);
  if (m.id === 5) rec.progress.count = Math.max(rec.progress.count | 0, m.quota || 0);
  if (m.id === 6) rec.progress.gate = Math.max(rec.progress.gate | 0, m.quota || 0);
  if (m.id === 7) rec.progress.rescued = Math.max(rec.progress.rescued | 0, m.quota || 0);

  const first = (rec.replays | 0) === 0;
  if (first) {
    data.rewards.coins = Math.max(0, (data.rewards.coins | 0) + (m.reward.coins | 0));
    data.rewards.xp = Math.max(0, (data.rewards.xp | 0) + (m.reward.xp | 0));
    state.coins = data.rewards.coins;
    state.xp = data.rewards.xp;
  }

  if (active === id) { active = null; data.active = null; }
  // Completing a contract never gates other missions or free exploration.
  data.unlocked = MISSIONS.map(o => o.id);
  try { if (runtime && runtime.stop) runtime.stop(id, 'complete'); }
  catch (e) { console.warn('mission stop failed', e); }
  notify('complete', id, { reward: first ? m.reward : null, next: missionById(id + 1) });
  commit();
  return true;
}

export function failMission(id, reason) {
  id = Number(id);
  const rec = record(id);
  if (!rec || rec.status !== 'active') return false;
  rec.status = 'available';
  rec.progress = copy((missionById(id) || {}).defaults || {});
  if (active === id) { active = null; data.active = null; }
  try { if (runtime && runtime.stop) runtime.stop(id, reason || 'fail'); }
  catch (e) { console.warn('mission stop failed', e); }
  notify('fail', id, { reason });
  commit();
  return true;
}

export function resetMissionProgress() {
  if (!data) return;
  for (const m of MISSIONS) {
    const rec = record(m.id);
    if (rec.status !== 'completed') {
      rec.status = 'available';
      rec.progress = copy(m.defaults || {});
    }
  }
  active = null;
  data.active = null;
  commit();
}

export function missionSummary() {
  if (!data) return { completed: 0, unlocked: 0, coins: 0, xp: 0, active: null };
  return {
    completed: data.completed.length,
    unlocked: unlockedCount(),
    coins: data.rewards.coins | 0,
    xp: data.rewards.xp | 0,
    active: activeMission()
  };
}

// A compact list for the inventory panel: active mission first, then the rest.
export function missionRows() {
  const rows = [];
  for (const m of MISSIONS) {
    const st = missionStatus(m.id);
    const p = missionProgress(m.id);
    const o = st === 'active' ? m.objective(p) : null;
    rows.push({ id: m.id, name: m.name, status: st, done: o ? o.done : 0, total: o ? o.total : (m.quota || 1), text: o ? o.text : '' });
  }
  return rows;
}
