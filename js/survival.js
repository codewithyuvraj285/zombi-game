// Phase 7: survival layer - hunger, energy, a stackable item bag (food / medicine / materials) with rarity,
// loot drops from enemies, weapon upgrades paid in scrap, and persistence through save.js (data.extra).
import { state } from './state.js';
import { feed, say } from './hud.js';
import { hurt } from './health.js';
import { scheduleSave, getSave } from './save.js';

export const RARITY = {
  common: { name: 'COMMON', col: '#cfd3d8', w: 60 }, uncommon: { name: 'UNCOMMON', col: '#5fd06a', w: 25 }, rare: { name: 'RARE', col: '#4aa0ff', w: 10 },
  epic: { name: 'EPIC', col: '#b45cff', w: 4 }, legendary: { name: 'LEGENDARY', col: '#ffb02e', w: 1 },
};
const RORDER = Object.keys(RARITY);
// type: food (hunger/energy), medicine (health), material (crafting). Values are restored when used.
export const ITEMS = {
  beans: { name: 'CANNED BEANS', type: 'food', rarity: 'common', hunger: 30, desc: 'Cold but filling.' },
  ration: { name: 'MILITARY RATION', type: 'food', rarity: 'uncommon', hunger: 55, energy: 15, desc: 'Dense field ration.' },
  stew: { name: 'GUILD STEW', type: 'food', rarity: 'rare', hunger: 80, energy: 35, desc: 'Hot meal from the guild kitchen.' },
  elixir: { name: 'ENERGY ELIXIR', type: 'food', rarity: 'epic', hunger: 20, energy: 100, desc: 'Fully restores energy.' },
  bandage: { name: 'BANDAGE', type: 'medicine', rarity: 'common', heal: 20, desc: 'Stops the bleeding.' },
  medkit: { name: 'MEDKIT', type: 'medicine', rarity: 'uncommon', heal: 50, desc: 'Proper field medicine.' },
  stim: { name: 'COMBAT STIM', type: 'medicine', rarity: 'rare', heal: 80, energy: 25, desc: 'Big heal and a rush of energy.' },
  phoenix: { name: 'PHOENIX SERUM', type: 'medicine', rarity: 'legendary', heal: 100, hunger: 40, energy: 60, desc: 'Brings you back from the brink.' },
  scrap: { name: 'SCRAP METAL', type: 'material', rarity: 'common', desc: 'Used to upgrade weapons.' },
  circuit: { name: 'CIRCUIT BOARD', type: 'material', rarity: 'uncommon', value: 3, desc: 'Counts as 3 scrap when upgrading.' },
  alloy: { name: 'RARE ALLOY', type: 'material', rarity: 'rare', value: 8, desc: 'Counts as 8 scrap when upgrading.' },
  core: { name: 'ANCIENT CORE', type: 'material', rarity: 'epic', value: 20, desc: 'Counts as 20 scrap when upgrading.' },
};
const BY_RARITY = Object.fromEntries(RORDER.map(r => [r, Object.keys(ITEMS).filter(k => ITEMS[k].rarity === r)]));
export const MAX_UPGRADE = 5;
let barEl = null, starveT = 0, lastLow = 0;

export const count = id => (state.bag && state.bag[id]) | 0;
export const scrapValue = () => count('scrap') + count('circuit') * 3 + count('alloy') * 8 + count('core') * 20;
export function addItem(id, n = 1, quiet) {
  const it = ITEMS[id]; if (!it) return; state.bag = state.bag || {}; state.bag[id] = count(id) + n;
  if (!quiet) feed('+' + n + ' ' + it.name + ' · ' + RARITY[it.rarity].name, 'pick');
  scheduleSave(2500);
}
const clamp = v => Math.max(0, Math.min(100, v));
export function useItem(id) {
  const it = ITEMS[id]; if (!it || !count(id) || it.type === 'material') return false;
  if (it.heal && state.hp >= 100 && !it.hunger && !it.energy) { feed('HEALTH ALREADY FULL', 'warn'); return false }
  if (it.hunger && !it.heal && state.hunger >= 98 && !it.energy) { feed('NOT HUNGRY', 'warn'); return false }
  state.bag[id]--; if (it.heal) state.hp = Math.min(100, state.hp + it.heal);
  if (it.hunger) state.hunger = clamp(state.hunger + it.hunger); if (it.energy) state.energy = clamp(state.energy + it.energy);
  feed('USED ' + it.name, 'heal'); scheduleSave(1500); return true;
}
// quick-use: best (highest value) item of a type
export function quickUse(type) {
  const list = Object.keys(ITEMS).filter(k => ITEMS[k].type === type && count(k)).sort((a, b) => (ITEMS[a].heal || ITEMS[a].hunger) - (ITEMS[b].heal || ITEMS[b].hunger));
  if (!list.length) { feed('NO ' + (type === 'food' ? 'FOOD' : 'MEDICINE'), 'warn'); return false }
  // use the smallest that is still useful so strong items are saved for emergencies
  const need = type === 'medicine' ? 100 - state.hp : 100 - state.hunger; const pick = list.find(k => (ITEMS[k].heal || ITEMS[k].hunger) >= Math.min(need, 40)) || list[list.length - 1];
  return useItem(pick);
}

// ---- loot drops ----
const tierOf = K => K.boss ? 3 : K.hp > 150 ? 2 : K.hp > 60 ? 1 : 0;
function rollRarity(tier) {
  const w = RORDER.map((r, i) => RARITY[r].w * (i === 0 ? Math.max(.25, 1 - tier * .25) : 1 + tier * i * .6)); let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) if ((x -= w[i]) < 0) return RORDER[i]; return 'common';
}
export function rollDrop(K) {
  const tier = tierOf(K), n = K.boss ? 4 : 1;
  if (!K.boss && Math.random() > .24 + tier * .12) return;
  for (let i = 0; i < n; i++) {
    let r = rollRarity(tier), id = null; while (r && !id) { const p = BY_RARITY[r]; if (p && p.length) id = p[(Math.random() * p.length) | 0]; else r = RORDER[RORDER.indexOf(r) - 1] }
    if (id) addItem(id, 1);
  }
}

// ---- weapon upgrades ----
const BASE = {};
export const upgradeLevel = k => (state.upg && state.upg[k]) | 0;
export const upgradeCost = k => 6 * (upgradeLevel(k) + 1);
export function applyUpgrades() { for (const k in state.WS) { const w = state.WS[k]; if (!w) continue; if (BASE[k] == null) BASE[k] = w.dmg; w.dmg = Math.round(BASE[k] * (1 + .12 * upgradeLevel(k))) } }
export function upgradeWeapon(k) {
  if (!state.inv[k] || !state.WS[k]) return false; const lvl = upgradeLevel(k); if (lvl >= MAX_UPGRADE) { feed('ALREADY MAX LEVEL', 'warn'); return false }
  const cost = upgradeCost(k); if (scrapValue() < cost) { feed('NEED ' + cost + ' SCRAP (HAVE ' + scrapValue() + ')', 'warn'); return false }
  let need = cost; for (const [id, v] of [['scrap', 1], ['circuit', 3], ['alloy', 8], ['core', 20]]) { while (need > 0 && count(id) > 0) { state.bag[id]--; need -= v } }
  state.upg = state.upg || {}; state.upg[k] = lvl + 1; applyUpgrades(); feed(state.WS[k].name + ' UPGRADED · LV ' + (lvl + 1) + ' · DMG ' + state.WS[k].dmg, 'pick'); scheduleSave(800); return true;
}

// ---- persistence (save.js calls these through state.saveHooks) ----
const hooks = {
  capture: () => ({ bag: state.bag || {}, upg: state.upg || {}, hunger: Math.round(state.hunger), energy: Math.round(state.energy), fuel: state.fuel == null ? 100 : Math.round(state.fuel), vhp: state.vhp == null ? 100 : Math.round(state.vhp), disc: state.discovered || {}, dclears: state.dungeonClears | 0 }),
  restore(x) {
    x = x || {}; state.bag = {}; for (const k in x.bag || {}) if (ITEMS[k] && x.bag[k] > 0) state.bag[k] = x.bag[k] | 0;
    state.upg = {}; for (const k in x.upg || {}) state.upg[k] = Math.max(0, Math.min(MAX_UPGRADE, x.upg[k] | 0));
    state.hunger = Number.isFinite(x.hunger) ? clamp(x.hunger) : 100; state.energy = Number.isFinite(x.energy) ? clamp(x.energy) : 100;
    if (Number.isFinite(x.fuel)) state.fuel = clamp(x.fuel); if (Number.isFinite(x.vhp)) state.vhp = clamp(x.vhp);
    state.discovered = x.disc && typeof x.disc === 'object' ? x.disc : {}; state.dungeonClears = x.dclears | 0; applyUpgrades();
  },
};

export function bootSurvival() {
  state.saveHooks = hooks; state.bag = state.bag || {}; state.hunger = 100; state.energy = 100;
  try { const s = getSave(); if (s && s.extra) hooks.restore(s.extra); else applyUpgrades() } catch (e) { applyUpgrades() }
  addEventListener('keydown', e => {
    if (state.home || state.paused || !state.running || !state.openOn || (e.target && e.target.tagName === 'INPUT')) return;
    const k = (e.key || '').toLowerCase(); if (k === 'v') quickUse('food'); else if (k === 'n') quickUse('medicine');
  });
}

function bars() {
  if (barEl) return barEl;
  barEl = document.createElement('div');
  barEl.style.cssText = 'position:fixed;left:12px;bottom:118px;z-index:24;display:none;font:800 10px system-ui;letter-spacing:.08em;color:#fff;pointer-events:none;text-shadow:0 1px 3px #000';
  document.body.appendChild(barEl); return barEl;
}
const row = (l, v, c) => `<div style="display:flex;align-items:center;gap:6px;margin-top:3px">${l}<span style="width:84px;height:7px;background:#0009;border:1px solid #000;border-radius:3px;overflow:hidden"><i style="display:block;height:100%;width:${v}%;background:${c}"></i></span></div>`;

export function survivalTick(dt) {
  const el = bars();
  if (!state.running || state.home || !state.openOn) { el.style.display = 'none'; return }
  if (state.gameOver) { state.hunger = Math.max(state.hunger, 60); state.energy = Math.max(state.energy, 60); return }
  if (state.paused || dt <= 0) return;
  if (state.hunger == null) { state.hunger = 100; state.energy = 100 }
  const moving = state.foot ? Math.hypot(state.jx || 0, state.jy || 0) > .1 || ['w', 'a', 's', 'd'].some(k => state.held[k]) : false;
  const sprint = state.foot && moving && (state.runOn || state.held.shift || Math.hypot(state.jx || 0, state.jy || 0) > .95);
  state.hunger = clamp(state.hunger - dt * (.035 + (sprint ? .03 : 0)));
  state.energy = clamp(state.energy + dt * (sprint ? -.35 : moving ? -.06 : state.foot ? 1.6 : .15) * (state.hunger < 10 ? .3 : 1) - dt * .02);
  // starvation / exhaustion bite slowly instead of instantly killing
  if (state.hunger <= 0 || state.energy <= 0) { starveT += dt; if (starveT >= 3) { starveT = 0; hurt(2); say(state.hunger <= 0 ? 'STARVING · EAT SOMETHING (V)' : 'EXHAUSTED · REST') } } else starveT = 0;
  if ((state.hunger < 20 || state.energy < 15) && performance.now() - lastLow > 25000) { lastLow = performance.now(); feed(state.hunger < 20 ? 'HUNGRY · PRESS V TO EAT' : 'LOW ENERGY · STAND STILL TO REST', 'warn') }
  el.style.display = 'block';
  el.innerHTML = row('HUNGER', state.hunger, state.hunger < 20 ? '#e23b3b' : '#e2913b') + row('ENERGY', state.energy, state.energy < 15 ? '#e23b3b' : '#4aa0ff');
}
