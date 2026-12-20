// Debrief card shown after every mission: what you earned, and exactly what to do next.
import { state } from './state.js';
import { missionById, completedCount, MISSION_COUNT } from './missions.js';

// Per-mission "what now" text. Keyed by the mission that was just completed.
const NEXT = {
  1: { title: 'Medicine delivered', next: 'Go to the Adventurer Guild notice board and take the next contract.',
       how: ['The gold beacon points at the guild on the highway.', 'Stand at the board and press E to open the contract list.', 'Zombies on the road are now alive: keep your health up.'] },
  2: { title: 'The road is clear', next: 'Visit the guild board and accept "Slime Hunting".',
       how: ['Drive back to the gold beacon.', 'Slimes take many hits now: keep moving and use ammo wisely.', 'Heal with medicine crates when you can.'] },
  3: { title: 'Orchard cleared', next: 'Accept "Fruit Collection" at the guild board.',
       how: ['Glowing fruit hangs in the orchard trees.', 'Walk close and press E to pick each one.'] },
  4: { title: 'Kitchen restocked', next: 'Accept "Medicine Search" and find three crates around the clinic.',
       how: ['Marked crates sit outside the guild.', 'Each crate heals you a little, so open them when hurt.'] },
  5: { title: 'Fever medicine found', next: 'Accept "Vehicle Racing": 5 checkpoints in 125 seconds.',
       how: ['Get into a vehicle first, then drive to checkpoint 1.', 'Do not crash: hitting things slows you and costs time.'] },
  6: { title: 'Road proven safe', next: 'Accept the final mission, "Final Rescue".',
       how: ['Three survivors are trapped in the horde, away from the guild.', 'Reach each one and press E, then bring all of them to the evac point.', 'Stock up on ammo and health first. This is the hardest fight.'] },
  7: { title: 'Everyone is safe', next: 'All missions are done. Free roam is unlocked.',
       how: ['Hunt bosses, clear dungeons and take repeatable guild bounties.', 'Upgrade your weapons from the inventory screen.'] }
};

let el = null, timer = 0;
function build() {
  if (el) return el;
  el = document.createElement('div');
  el.id = 'rpgBrief';
  el.innerHTML = '<div class="bf-panel"><div class="bf-tag"></div><h2 class="bf-title"></h2><div class="bf-reward"></div>' +
    '<div class="bf-next-l">NEXT OBJECTIVE</div><div class="bf-next"></div><ul class="bf-how"></ul>' +
    '<button class="bf-go" type="button">CONTINUE</button></div>';
  document.body.appendChild(el);
  el.querySelector('.bf-go').addEventListener('click', hide);
  el.addEventListener('pointerdown', e => e.stopPropagation());
  return el;
}
export function hide() {
  clearTimeout(timer);
  if (el) el.classList.remove('on');
  document.body.classList.remove('rpgbrief');
  if (state.briefPaused) { state.briefPaused = false; state.paused = false; }
}
export function showBriefing(id, reward) {
  const n = NEXT[id], m = missionById(id);
  if (!n || !m) return;
  const e = build();
  e.querySelector('.bf-tag').textContent = 'MISSION ' + id + ' / ' + MISSION_COUNT + ' COMPLETE · ' + m.name.toUpperCase();
  e.querySelector('.bf-title').textContent = n.title;
  e.querySelector('.bf-reward').textContent = reward ? '+' + reward.coins + ' coins · +' + reward.xp + ' xp' : 'Replay: no reward';
  e.querySelector('.bf-next').textContent = n.next;
  const ul = e.querySelector('.bf-how'); ul.textContent = '';
  for (const t of n.how) { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); }
  e.querySelector('.bf-go').textContent = completedCount() >= MISSION_COUNT ? 'FREE ROAM' : 'CONTINUE';
  e.classList.add('on');
  document.body.classList.add('rpgbrief');
  clearTimeout(timer);
  timer = setTimeout(hide, 20000); // never blocks the game: it also closes itself
}
