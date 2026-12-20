// Survival inventory screen: missions, loadout silhouette, backpack grid, belt. Opens with I / Tab or the bag button.
import { state } from './state.js';
import { icon as uiIcon } from './icons.js';
import { equip, startReload } from './combat.js';
import { hudAmmo } from './hud.js';
import { release } from './controls.js';
import { ITEMS, RARITY, count, useItem, upgradeWeapon, upgradeLevel, upgradeCost, MAX_UPGRADE, scrapValue } from './survival.js';
import { rankInfo } from './rank.js';
import { missionRows, missionSummary, trackerInfo, MISSION_COUNT } from './missions.js';

const $ = id => document.getElementById(id);
const WEIGHT = { pistol: 1.2, pdw: 2.6, rifle: 3.8, deagle: 1.9, knife: .4 }, CAP = 40, CELLS = 15;
const AMMO_NAME = { pistol: '9MM ROUNDS', pdw: 'PDW ROUNDS', rifle: '5.56 ROUNDS', deagle: '.50 AE ROUNDS' };
let sel = null;

const guns = () => ['pistol', 'pdw', 'rifle', 'deagle'].filter(k => state.inv[k]);
function items() {
  const l = [];
  for (const k of state.ORDER) if (state.inv[k]) l.push({ id: 'w:' + k, kind: 'weapon', k });
  for (const k of guns()) l.push({ id: 'a:' + k, kind: 'ammo', k });
  for (const id in ITEMS) if (count(id) > 0) l.push({ id: 'i:' + id, kind: 'item', k: id });
  if (state.inv.med) l.unshift({ id: 'm:med', kind: 'med' });
  return l;
}
const weight = () => state.ORDER.reduce((n, k) => n + (state.inv[k] ? WEIGHT[k] + (state.inv[k].res || 0) * .015 + (state.inv[k].mag || 0) * .015 : 0), 0);
const icon = k => '<svg viewBox="0 0 100 44">' + (state.SVG && state.SVG[k] || '') + '</svg>';
const ammoIcon = '<svg viewBox="0 0 100 44"><path d="M22 10h56v24H22z"/><path d="M28 14h8v16h-8zm12 0h8v16h-8zm12 0h8v16h-8zm12 0h8v16h-8z" fill="#0008"/></svg>';

function missions() {
  const t = trackerInfo(), sum = missionSummary(), rows = missionRows();
  const stTag = { completed: 'CLEARED', active: 'ACTIVE', available: 'OPEN', locked: 'LOCKED' };
  const list = rows.map(r => {
    const pct = r.total ? Math.min(100, (r.done / r.total) * 100) : 0;
    return `<div class="mrow mr-${r.status}"><span>${String(r.id).padStart(2, '0')} ${r.name}<em>${stTag[r.status] || ''}</em></span><b>${r.status === 'active' ? r.done + '/' + r.total : ''}</b>${r.status === 'active' ? `<i><u style="width:${pct}%"></u></i>` : '<i></i>'}</div>`;
  }).join('');
  return `<h3>MISSIONS</h3><div class="mhead"><small>LEVEL ${state.level || 1} · GUILD ${rankInfo().name.toUpperCase()} · ${sum.completed}/${MISSION_COUNT} CLEARED</small><b>${t.name}</b><p class="mobj">${t.text}</p></div>`
    + `<div class="mlist">${list}</div>`
    + `<div class="mstats"><div><small>COINS</small><b>${sum.coins}</b></div><div><small>XP</small><b>${sum.xp}</b></div><div><small>KILLS</small><b>${state.kills | 0}</b></div><div><small>HEALTH</small><b>${Math.ceil(state.hp)}</b></div></div>`;
}
function body() {
  const slot = (l, v, on) => `<div class="eq${on ? ' on' : ''}"><small>${l}</small><span>${v}</span></div>`;
  return `<div class="eqcol">${slot('HEAD', 'CAP', 1)}${slot('TORSO', 'JACKET', 1)}${slot('LEGS', 'TROUSERS', 1)}${slot('FEET', 'SNEAKERS', 1)}</div>
  <svg class="man" viewBox="0 0 120 260"><g fill="#cfc7b4" opacity=".92"><circle cx="60" cy="30" r="17"/><path d="M60 11c-14 0-22 7-22 15h44c0-8-8-15-22-15z" fill="#4a5440"/><path d="M36 56h48l8 70-12 4-4-34-8 64h-14l-2-50-2 50H36l-8-64-4 34-12-4z"/><path d="M42 130h36l4 108H66l-6-70-6 70H38z" fill="#3a4250"/><rect x="38" y="234" width="18" height="14" rx="4" fill="#d8d2c2"/><rect x="64" y="234" width="18" height="14" rx="4" fill="#d8d2c2"/></g><rect x="84" y="62" width="22" height="46" rx="6" fill="#3f4a2c"/></svg>
  <div class="eqcol">${slot('FLASHLIGHT', '—', 0)}${slot('BACKPACK', 'FIELD PACK', 1)}${slot('HANDS', state.cur ? state.WS[state.cur].name : 'EMPTY', !!state.cur)}</div>`;
}
const medIcon = '<svg viewBox="0 0 100 44"><rect x="28" y="8" width="44" height="30" rx="5" fill="#17a84b"/><path d="M46 14h8v5h6v8h-6v5h-8v-5h-6v-8h6z" fill="#fff"/></svg>';
function detail(it) {
  if (it && it.kind === 'item') { const d = ITEMS[it.k], r = RARITY[d.rarity], fx = [d.heal ? '+' + d.heal + ' HEALTH' : '', d.hunger ? '+' + d.hunger + ' HUNGER' : '', d.energy ? '+' + d.energy + ' ENERGY' : ''].filter(Boolean).join(' · ');
    return `<div class="dname" style="color:${r.col}">${d.name} <em>${r.name}</em></div><p>${d.desc}${fx ? '<br>' + fx : ''}</p>` + (d.type === 'material' ? `<p>Scrap value in bag: ${scrapValue()}</p>` : `<div class="dbtn"><button data-act="use">USE (${d.type === 'food' ? 'V' : 'N'})</button></div>`) }
  const base = detail0(it);
  if (it && it.kind === 'weapon') { const lv = upgradeLevel(it.k); return base + `<p style="margin-top:8px">UPGRADE LV ${lv}/${MAX_UPGRADE} · +${lv * 12}% DMG</p><div class="dbtn"><button data-act="upgrade"${lv >= MAX_UPGRADE ? ' disabled' : ''}>UPGRADE · ${lv >= MAX_UPGRADE ? 'MAX' : upgradeCost(it.k) + ' SCRAP (HAVE ' + scrapValue() + ')'}</button></div>` }
  return base;
}
function detail0(it) {
  if (it && it.kind === 'med') return '<div class="dname">GREEN MEDICINE</div><p>Recovered from the old garage. The guild clinic can use it.</p>';
  if (!it) return '<div class="dname">BACKPACK EMPTY</div><p>Search the houses for guns, a knife and ammo. Glowing beams mark loot.</p>';
  const w = state.WS[it.k], g = state.inv[it.k];
  if (it.kind === 'ammo') return `<div class="dname">${AMMO_NAME[it.k]}</div><p>${g.res} in reserve · magazine ${g.mag}/${w.mag}. Reserve cap ${w.max}.</p><div class="dbtn"><button data-act="reload"${state.cur === it.k && g.res > 0 && g.mag < w.mag ? '' : ' disabled'}>RELOAD</button></div>`;
  const st = w.melee ? `DMG ${w.dmg} · MELEE · RANGE ${w.range}` : `DMG ${w.dmg} · ${w.auto ? 'AUTO' : 'SEMI'} · ${Math.round(60 / w.cd)} RPM · RANGE ${w.range} · MAG ${g.mag}/${w.mag}`;
  return `<div class="dname">${w.name}${state.cur === it.k ? ' <em>EQUIPPED</em>' : ''}</div><p>${st}</p><div class="dbtn"><button data-act="equip"${state.cur === it.k ? ' disabled' : ''}>EQUIP</button>${w.melee ? '' : `<button data-act="reload"${state.cur === it.k && g.res > 0 && g.mag < w.mag ? '' : ' disabled'}>RELOAD</button>`}</div>`;
}
function render() {
  const list = items(); if (!list.find(i => i.id === sel)) sel = state.cur ? 'w:' + state.cur : (list[0] && list[0].id) || null;
  const cur = list.find(i => i.id === sel);
  // PUBG style item list: one row per item (icon, name, count)
  const rows = list.length ? list.map(it => {
    const on = it.id === sel ? ' sel' : '', eq = it.kind === 'weapon' && state.cur === it.k ? ' eqd' : '';
    if (it.kind === 'item') { const d = ITEMS[it.k], c = RARITY[d.rarity].col; return `<button class="irow${on}" data-id="${it.id}" style="border-left:4px solid ${c}"><svg viewBox="0 0 100 44"><rect x="30" y="8" width="40" height="28" rx="6" fill="${c}"/></svg><span style="color:${c}">${d.name}</span><b>${count(it.k)}</b></button>` }
    if (it.kind === 'med') return `<button class="irow${on}" data-id="${it.id}">${medIcon}<span>GREEN MEDICINE</span><b>1</b></button>`;
    if (it.kind === 'ammo') return `<button class="irow${on}" data-id="${it.id}">${ammoIcon}<span>${AMMO_NAME[it.k]}</span><b>${state.inv[it.k].res}</b></button>`;
    const w = state.WS[it.k];
    return `<button class="irow${on}${eq}" data-id="${it.id}">${icon(it.k)}<span>${w.name}</span><b>${w.melee ? '' : state.inv[it.k].mag}</b></button>`;
  }).join('') : '<p class="mnote">Backpack is empty.</p>';
  // weapon slots on the right, like the numbered PUBG weapon boxes
  const belt = state.ORDER.map(k => {
    const w = state.WS[k], g = state.inv[k];
    return `<button class="wslot${g ? '' : ' off'}${state.cur === k ? ' on' : ''}" data-belt="${k}"><u>${w.key}</u><strong>${w.name}</strong>${g && !w.melee ? `<em>${g.mag}<small>${g.res}</small></em>` : ''}${icon(k)}</button>`;
  }).join('');
  $('inv').innerHTML = `<div class="inv-top"><b>INVENTORY</b><span>MISSIONS · LOADOUT</span><button id="invClose" aria-label="Close">${uiIcon('close')}</button></div>
  <div class="inv-grid"><section class="pn left">${missions()}</section>
  <section class="pn list"><h3>BACKPACK <b>${weight().toFixed(1)} / ${CAP} KG</b></h3><div class="irows">${rows}</div></section>
  <section class="pn mid"><div class="bodywrap">${body()}</div></section>
  <section class="pn right"><div class="wslots">${belt}</div><div class="detail">${detail(cur)}</div></section></div>`;
}
export function openInv() {
  if (state.invOpen || !state.openOn || !state.running || state.paused || state.gameOver || state.home || state.board) return;
  state.invOpen = true; state.paused = true; state.firing = false; state.jx = state.jy = 0;
  for (const k in state.held) state.held[k] = false; release();
  render(); $('inv').style.display = 'flex'; document.body.classList.add('inv');
}
export function closeInv() {
  if (!state.invOpen) return;
  state.invOpen = false; state.paused = false; $('inv').style.display = 'none'; document.body.classList.remove('inv');
}
export const toggleInv = () => state.invOpen ? closeInv() : openInv();

export function bootInventory() {
  state.invOpen = false;
  const root = $('inv');
  root.addEventListener('pointerdown', e => e.stopPropagation());
  root.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('button'); if (!t) return;
    if (t.id === 'invClose') return closeInv();
    if (t.dataset.id) { sel = t.dataset.id; return render() }
    if (t.dataset.belt) { if (state.inv[t.dataset.belt]) { equip(t.dataset.belt); sel = 'w:' + t.dataset.belt; render() } return }
    if (t.dataset.act === 'equip') { const it = items().find(i => i.id === sel); if (it) equip(it.k); render() }
    if (t.dataset.act === 'use') { const it = items().find(i => i.id === sel); if (it && it.kind === 'item') useItem(it.k); render() }
    if (t.dataset.act === 'upgrade') { const it = items().find(i => i.id === sel); if (it && it.kind === 'weapon') upgradeWeapon(it.k); render() }
    if (t.dataset.act === 'reload') { startReload(); closeInv() }
    hudAmmo();
  });
  const b = $('invBtn');
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); toggleInv() });
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    const k = (e.key || '').toLowerCase();
    if (k === 'i' || k === 'b') { if (state.home) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) toggleInv() }
    else if (k === 'escape' && state.invOpen) closeInv();
  }, true);
}
