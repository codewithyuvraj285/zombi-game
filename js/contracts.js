// Phase 6: repeatable Guild bounties that scale with guild rank (js/rank.js). They sit next to the 7 story
// missions (missions.js, untouched). Every type is driven by a real game event:
//   kill_zombie / kill_goblin / kill_slime  - enemy family kills      boss     - kill any boss
//   collect_medicine / collect_resources / deliver - supply drops from kills (35% chance), handed in at the guild
//   explore  - discover a landmark area (landmarks.js)                clear_dungeon - finish a dungeon run
//   defend   - kills made within 80 units of the guild hall
// Rewards are paid on CLAIM (at the guild). Progress persists in localStorage.
import { state } from './state.js';
import { feed, say } from './hud.js';
import { rankIndex, addXp, RANKS } from './rank.js';
import { scheduleSave } from './save.js';

const KEY = 'zv_contracts_v1';
const T = [ // minRank = first rank that can see it; base = amount at Beginner
  { type: 'kill_zombie', min: 0, base: 8, name: n => `Cull the Dead ×${n}`, desc: 'Put down zombies anywhere in the open world.', loc: 'Open world', fam: 'z', coin: 12, xp: 10 },
  { type: 'kill_slime', min: 0, base: 5, name: n => `Slime Control ×${n}`, desc: 'Slimes of every colour are spreading. Hop-kill them.', loc: 'Open world · Ruins', fam: 's', coin: 14, xp: 12 },
  { type: 'collect_medicine', min: 0, base: 3, name: n => `Medicine Run ×${n}`, desc: 'Enemies carry medicine. Take it from them and bring it to the guild.', loc: 'Open world', coin: 30, xp: 22 },
  { type: 'explore', min: 0, base: 1, name: () => 'Scout a Landmark', desc: 'Find and enter one of the marked areas: base, hospital, ruins or goblin caves.', loc: 'Highway', coin: 70, xp: 60 },
  { type: 'kill_goblin', min: 1, base: 8, name: n => `Goblin Bounty ×${n}`, desc: 'Goblins raid the roads. Drive them back.', loc: 'Goblin caves', fam: 'g', coin: 16, xp: 14 },
  { type: 'collect_resources', min: 1, base: 6, name: n => `Salvage Materials ×${n}`, desc: 'Scavenge crafting scrap dropped by enemies.', loc: 'Open world', coin: 22, xp: 16 },
  { type: 'defend', min: 1, base: 10, name: n => `Defend the Guild ×${n}`, desc: 'Hold the line: kill attackers near the guild hall.', loc: 'Guild hall', coin: 18, xp: 16 },
  { type: 'deliver', min: 2, base: 5, name: n => `Supply Delivery ×${n}`, desc: 'Gather supply crates from enemies and deliver them.', loc: 'Open world → Guild', coin: 34, xp: 26 },
  { type: 'clear_dungeon', min: 2, base: 1, name: () => 'Clear the Dungeon', desc: 'Survive every wave and defeat the boss underground.', loc: 'Underground dungeon', coin: 190, xp: 160 },
  { type: 'boss', min: 3, base: 1, name: () => 'Defeat a Boss', desc: 'Hunt a Tyrant, a Giant Slime or the Goblin King.', loc: 'Landmark areas', coin: 420, xp: 320 },
];
const DIFF = ['ROOKIE', 'EASY', 'MEDIUM', 'HARD', 'HARD+', 'EXTREME', 'LEGEND'];
let D = null, nid = 1;

function load() {
  if (D) return D;
  try { D = JSON.parse(localStorage.getItem(KEY)); } catch (e) { D = null }
  if (!D || !Array.isArray(D.list)) D = { list: [], claimed: 0 };
  nid = 1 + D.list.reduce((m, c) => Math.max(m, c.id), 0); return D;
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)) } catch (e) { /* storage full / private mode */ } };

function make(t, r) {
  const n = t.type === 'explore' || t.type === 'clear_dungeon' || t.type === 'boss' ? t.base : Math.round(t.base * (1 + .4 * r)), tier = Math.max(t.min, r);
  return { id: nid++, type: t.type, name: t.name(n), desc: t.desc, loc: t.loc, need: n, prog: 0, status: 'offer', diff: DIFF[Math.min(DIFF.length - 1, tier)], minRank: t.min,
    coins: Math.round(t.coin * n * (1 + .25 * r)), xp: Math.round(t.xp * n * (1 + .2 * r)) };
}
// Keeps the board stocked: 4 offers the player's rank qualifies for (harder ones appear as rank rises).
export function refillBoard() {
  load(); const r = rankIndex(), open = D.list.filter(c => c.status === 'offer');
  const pool = T.filter(t => t.min <= r); let guard = 20;
  while (open.length < 4 && guard--) {
    const t = pool[(Math.random() * pool.length) | 0]; if (D.list.some(c => c.type === t.type && c.status !== 'claimed')) continue;
    const c = make(t, r); D.list.push(c); open.push(c);
  }
  D.list = D.list.filter(c => c.status !== 'claimed').slice(-14); save();
}
export const activeContracts = () => (load(), D.list.filter(c => c.status === 'active' || c.status === 'ready'));

function bump(match, n = 1) {
  load(); let changed = false;
  for (const c of D.list) {
    if (c.status !== 'active' || !match(c)) continue;
    c.prog = Math.min(c.need, c.prog + n); changed = true;
    if (c.prog >= c.need) { c.status = 'ready'; say('CONTRACT COMPLETE: ' + c.name + ' · CLAIM AT THE GUILD'); feed('BOUNTY READY', 'heal') }
  }
  if (changed) save();
}
export function contractKill(z, K) {
  if (!D && !localStorage.getItem(KEY)) return; load();
  bump(c => (c.type === 'kill_zombie' && K.fam === 'z') || (c.type === 'kill_goblin' && K.fam === 'g') || (c.type === 'kill_slime' && K.fam === 's') || (c.type === 'boss' && K.boss));
  const g = state.guild && state.guild.position;
  if (g && Math.hypot(z.x - g.x, z.z - g.z) < 80) bump(c => c.type === 'defend');
  if (Math.random() < .35) { // supply drop
    const want = D.list.find(c => c.status === 'active' && /^(collect_|deliver)/.test(c.type));
    if (want) { bump(c => c === want); feed(want.type === 'collect_medicine' ? '+1 MEDICINE' : want.type === 'deliver' ? '+1 SUPPLY CRATE' : '+1 SCRAP', 'pick') }
  }
}
export function contractEvent(name) { if (!D && !localStorage.getItem(KEY)) return; bump(c => (name === 'explore' && c.type === 'explore') || (name === 'dungeon' && c.type === 'clear_dungeon')) }

export function acceptContract(id) { load(); const c = D.list.find(o => o.id === id); if (!c || c.status !== 'offer' || c.minRank > rankIndex()) return false; if (D.list.filter(o => o.status === 'active').length >= 3) return false; c.status = 'active'; c.prog = 0; save(); return true }
export function dropContract(id) { load(); const c = D.list.find(o => o.id === id); if (!c || c.status !== 'active') return false; c.status = 'offer'; c.prog = 0; save(); return true }
export function claimContract(id) {
  load(); const c = D.list.find(o => o.id === id); if (!c || c.status !== 'ready') return false;
  c.status = 'claimed'; D.claimed++; state.coins = (state.coins || 0) + c.coins; addXp(c.xp);
  feed('BOUNTY PAID · +' + c.coins + ' COINS · +' + c.xp + ' XP', 'pick'); scheduleSave(); refillBoard(); return true;
}

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
// HTML for the guild board's bounty section (buttons use data-bact / data-bid, handled in guild.js).
export function bountyHtml() {
  refillBoard(); const r = rankIndex(), rows = D.list.filter(c => c.status !== 'claimed').map(c => {
    const pct = Math.round(c.prog / c.need * 100);
    const act = c.status === 'offer' ? `<button class="gbtn go" data-bact="accept" data-bid="${c.id}">ACCEPT</button>`
      : c.status === 'active' ? `<button class="gbtn warn" data-bact="drop" data-bid="${c.id}">DROP</button>` : `<button class="gbtn go" data-bact="claim" data-bid="${c.id}">CLAIM REWARD</button>`;
    return `<article class="grow st-${c.status === 'ready' ? 'completed' : c.status === 'active' ? 'active' : 'available'}"><div class="gnum">★</div>
      <div class="ginfo"><b>${esc(c.name)}</b><small>${esc(c.diff)} · ${esc(c.loc)}</small><p>${esc(c.desc)}</p>
      ${c.status !== 'offer' ? `<div class="gbar"><i style="width:${pct}%"></i></div><small class="gobj">${c.prog}/${c.need}</small>` : ''}</div>
      <div class="gside"><em>${c.coins} c · ${c.xp} xp</em>${act}</div></article>`;
  }).join('');
  const next = RANKS[r + 1];
  return `<div style="padding:10px 16px;font:800 12px system-ui;letter-spacing:.1em;color:#ffe9bd">GUILD BOUNTIES · RANK ${RANKS[r].name.toUpperCase()}${next ? ' · HARDER CONTRACTS AT ' + next.name.toUpperCase() : ''}</div>${rows}`;
}
