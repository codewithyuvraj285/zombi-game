// Guild ranks, driven by total XP (state.xp is already saved/loaded by save.js).
import { state } from './state.js';
import { say } from './hud.js';

export const RANKS = [
  { name: 'Beginner', xp: 0 }, { name: 'Bronze', xp: 150 }, { name: 'Silver', xp: 500 }, { name: 'Gold', xp: 1200 },
  { name: 'Platinum', xp: 2500 }, { name: 'Diamond', xp: 5000 }, { name: 'Legend', xp: 10000 },
];
export function rankIndex(xp = state.xp || 0) { let r = 0; for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i].xp) r = i; return r }
export const rankName = xp => RANKS[rankIndex(xp)].name;
// Progress to the next rank as { name, next, pct } (pct = 100 at Legend).
export function rankInfo(xp = state.xp || 0) {
  const i = rankIndex(xp), cur = RANKS[i], nx = RANKS[i + 1];
  return { name: cur.name, next: nx ? nx.name : null, pct: nx ? Math.round((xp - cur.xp) / (nx.xp - cur.xp) * 100) : 100, need: nx ? nx.xp - xp : 0 };
}
// Mission difficulty gate: contracts of tier t need rank index >= t (tier 0 = Beginner).
export const meetsRank = tier => rankIndex() >= (tier | 0);
export function addXp(n) {
  const before = rankIndex(); state.xp = Math.max(0, (state.xp || 0) + Math.round(n));
  const after = rankIndex(); if (after > before) say('GUILD RANK UP: ' + RANKS[after].name.toUpperCase() + '!');
}
