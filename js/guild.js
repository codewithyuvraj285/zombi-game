// Procedural Adventurer Guild: building, receptionist, notice board and the
// contract board UI. Everything is built from Three.js geometry at runtime, so
// the guild needs no extra assets and streams with the rest of the open world.
import * as THREE from 'three';
import { state } from './state.js';
import { point } from './highway.js';
import { addInteraction } from './interact.js';
import {
  allMissions, acceptMission, failMission, completeMission, missionStatus, missionProgress,
  activeId, completedCount, missionSummary, MISSION_COUNT, onMission
} from './missions.js';
import { rankInfo } from './rank.js';
import { bountyHtml, acceptContract, dropContract, claimContract } from './contracts.js';

const AT = 262;          // distance along the highway
const SIDE = 34;         // metres to the right of the road
const G = {
  group: null,
  pos: new THREE.Vector3(),
  yaw: 0,
  npc: null,
  board: null,
  emblem: null,
  ui: null,
  open: false,
  mode: 'board',
  t: 0
};

const mat = (c, r = .92, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const box = (parent, w, h, d, x, y, z, material) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
};

function signTexture(text, sub) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 220;
  const g = c.getContext('2d');
  g.fillStyle = '#1b2a22'; g.fillRect(0, 0, 1024, 220);
  const grd = g.createLinearGradient(0, 0, 0, 220);
  grd.addColorStop(0, '#2c4436'); grd.addColorStop(1, '#101a15');
  g.fillStyle = grd; g.fillRect(6, 6, 1012, 208);
  g.strokeStyle = '#c9a45a'; g.lineWidth = 7; g.strokeRect(17, 17, 990, 186);
  g.strokeStyle = '#c9a45a55'; g.lineWidth = 2; g.strokeRect(31, 31, 962, 158);
  g.fillStyle = '#ffd98a'; g.font = '900 74px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 512, 94, 930);
  g.fillStyle = '#c9d8c2'; g.font = '700 27px Arial'; g.fillText(sub, 512, 158, 930);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function buildReceptionist() {
  const g = new THREE.Group();
  const skin = mat(0xb9815c), cloth = mat(0x2f5c46), leather = mat(0x3a2a20), gold = mat(0xc9a45a, .5, .4);
  box(g, .24, .9, .26, -.15, .45, 0, leather);
  box(g, .24, .9, .26, .15, .45, 0, leather);
  box(g, .78, .86, .42, 0, 1.28, 0, cloth);
  box(g, .18, .78, .2, -.46, 1.24, 0, cloth);
  box(g, .18, .78, .2, .46, 1.24, 0, cloth);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.24, 12, 10), skin);
  head.position.y = 1.92; head.castShadow = true; g.add(head);
  box(g, .46, .12, .46, 0, 2.15, 0, mat(0x4a3a28));
  box(g, .58, .05, .58, 0, 2.1, 0, mat(0x4a3a28));
  const badge = new THREE.Mesh(new THREE.CircleGeometry(.07, 12), gold);
  badge.position.set(.2, 1.5, .22); g.add(badge);
  g.userData.head = head;
  g.userData.arms = [];
  return g;
}

function buildNoticeBoard() {
  const g = new THREE.Group();
  const wood = mat(0x6b4a2e), dark = mat(0x3d2a1a), paper = mat(0xd9d2b8), ink = mat(0x25301f);
  for (const x of [-1.9, 1.9]) box(g, .18, 3.1, .18, x, 1.55, 0, dark);
  box(g, 4.6, 2.5, .18, 0, 2.4, 0, wood);
  box(g, 4.9, .22, .3, 0, 3.72, 0, dark);
  box(g, 4.2, 1.9, .05, 0, 2.4, .13, mat(0xc8b48a));
  for (let i = 0; i < 5; i++) {
    const w = .62 + (i % 2) * .12, h = .82 + (i % 3) * .12;
    box(g, w, h, .03, -1.55 + i * .78, 2.35 + ((i * 7) % 3) * .12, .17, paper);
    for (let l = 0; l < 4; l++) box(g, w * .7, .035, .012, -1.55 + i * .78, 2.62 + ((i * 7) % 3) * .12 - l * .14, .19, ink);
  }
  return g;
}

function buildGuild() {
  const spot = guildSpot();
  const g = new THREE.Group();
  g.position.set(spot.x, 0, spot.z);
  g.rotation.y = spot.yaw;

  const stone = mat(0x8a8376, .95), wall = mat(0xd8c9a8, .95), beam = mat(0x4a3524, .9);
  const roof = mat(0x6d2f24, .9), wood = mat(0x5a3d26, .9), gold = mat(0xc9a45a, .45, .5);
  const glow = new THREE.MeshBasicMaterial({ color: 0xffc46a });

  // stone platform and steps
  box(g, 28, .5, 22, 0, .25, 0, stone);
  box(g, 12, .26, 1.4, 0, .13, 10.6, mat(0x9a9282));
  box(g, 10, .26, 1.2, 0, .4, 9.5, mat(0xa39a8a));

  // timber frame hall
  box(g, 20, .35, 15, 0, .6, -1, wood);
  box(g, 18, .5, 12, 0, 6.4, -2, beam);
  for (const [x, z] of [[-8.6, -7.6], [8.6, -7.6], [-8.6, 3.6], [8.6, 3.6]]) box(g, .65, 6.4, .65, x, 3.4, z, beam);

  // back, sides and split front wall (open doorway)
  box(g, 18, 6.2, .5, 0, 3.4, -8, wall);
  box(g, .5, 6.2, 12, -8.7, 3.4, -2, wall);
  box(g, .5, 6.2, 12, 8.7, 3.4, -2, wall);
  box(g, 6.3, 6.2, .5, -5.6, 3.4, 4, wall);
  box(g, 6.3, 6.2, .5, 5.6, 3.4, 4, wall);
  box(g, 5.2, 1.8, .5, 0, 5.5, 4, wall);

  // gable roof: two heavy slabs + ridge
  for (const s of [-1, 1]) {
    const slab = box(g, 11.2, .5, 16.4, s * 4.9, 8.15, -2, roof);
    slab.rotation.z = -s * .46;
  }
  box(g, 1.1, .7, 16.6, 0, 10.1, -2, beam);
  for (const z of [-9.6, -2, 5.6]) box(g, 1.2, .4, 1.2, 0, 10.3, z, gold);

  // interior: counter, shelves, warm lamps, hanging banner
  box(g, 7.2, 1.15, 1.5, 0, 1.3, 1.4, wood);
  box(g, 7.6, .16, 1.7, 0, 1.92, 1.4, mat(0x7a5636));
  for (const x of [-6.8, 6.8]) box(g, 2.2, 3.2, 1, x, 2.1, -6.9, wood);
  box(g, 3.4, 2.6, .8, 6.6, 2.1, -6.9, wood);
  for (let i = 0; i < 5; i++) box(g, .5, .7, .5, 6.6 + ((i % 2) - .5) * 1.1, 1.2 + (i / 2 | 0) * .8, -6.4, mat([0x8a5a2a, 0x2e5a44, 0x9a3b2e][i % 3]));
  const banner = box(g, 5.2, 3.4, .06, 0, 5, -7.6, mat(0x1f3d2c));
  banner.material.side = THREE.DoubleSide;
  box(g, 4.2, .5, .1, 0, 3.5, -7.5, gold);

  for (const x of [-2.7, 2.7]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), glow);
    l.position.set(x, 3.3, 3.2); g.add(l);
  }

  // hanging guild sign above the entrance
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.6), new THREE.MeshBasicMaterial({ map: signTexture('ADVENTURER GUILD', 'CONTRACTS · RESCUE · HUNT') }));
  sign.position.set(0, 7.45, 4.55); g.add(sign);

  // banners and torches along the porch
  for (const x of [-7.6, 7.6]) {
    box(g, .18, 6.4, .18, x, 3.2, 5.5, beam);
    const flag = box(g, .06, 2.6, 2.1, x, 5.4, 6.3, mat(0x1f5a3a));
    flag.material.side = THREE.DoubleSide;
    box(g, .1, .5, .5, x, 6.9, 7.35, gold);
  }

  // reception desk and receptionist on the porch
  box(g, 5.4, 1.15, 1.4, 3, .95, 7, wood);
  box(g, 5.7, .16, 1.65, 3, 1.58, 7, mat(0x7a5636));
  box(g, .5, .12, .4, 1.6, 1.72, 7, mat(0xe8e2cc));
  box(g, .34, .5, .26, 4.4, 1.9, 7.1, gold);

  const npc = buildReceptionist();
  npc.position.set(3, .5, 8.1);
  npc.rotation.y = 0;
  g.add(npc);

  const board = buildNoticeBoard();
  board.position.set(-9.4, .5, 8.6);
  board.rotation.y = -.5;
  g.add(board);

  // floating guild emblem, visible from far away
  const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 0), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  emblem.position.set(0, 13.5, 0);
  g.add(emblem);
  const halo = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.4, 32), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .36, side: THREE.DoubleSide, depthWrite: false }));
  halo.position.set(0, 13.5, 0);
  halo.rotation.x = Math.PI / 2;
  g.add(halo);

  g.visible = false;
  state.scene.add(g);
  state.guild = g;
  G.group = g;
  G.npc = npc;
  G.board = board;
  G.emblem = emblem;
  G.pos.set(spot.x, 0, spot.z);
  G.yaw = spot.yaw;

  // Solid hall: the player can use the porch but not walk through the walls.
  const blocker = (x, z, pad = 0) => {
    const dx = x - G.pos.x, dz = z - G.pos.z;
    const c = Math.cos(-G.yaw), s = Math.sin(-G.yaw);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.abs(lx) < 9.4 + pad && lz > -8.7 - pad && lz < 4.5 + pad;
  };
  state.rpgBlockers = state.rpgBlockers || [];
  state.rpgBlockers.push(blocker);
  // Highway streaming keeps this plot clear of procedural houses and trees.
  state.rpgClear = [{ x: G.pos.x, z: G.pos.z, r: 20 }];

  return g;
}

export function guildSpot() {
  const p = point(AT);
  return { x: p.x + p.dz * SIDE, z: p.z - p.dx * SIDE, yaw: Math.atan2(-p.dz, p.dx) };
}

export function guildMarker() {
  return { x: G.pos.x, z: G.pos.z, y: 15.5 };
}

export function guildVisible(on) {
  if (G.group) G.group.visible = !!on;
}

export function guildTick(dt) {
  if (!G.group || !G.group.visible) return;
  G.t += dt;
  if (G.emblem) {
    G.emblem.rotation.y += dt * .9;
    G.emblem.position.y = 13.5 + Math.sin(G.t * 1.5) * .3;
  }
  if (G.npc) {
    const h = G.npc.userData.head;
    if (h) h.rotation.y = Math.sin(G.t * .7) * .32;
    G.npc.position.y = .5 + Math.sin(G.t * 1.1) * .015;
  }
}

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const statusLabel = { completed: 'CLEARED', active: 'ACTIVE', available: 'AVAILABLE', locked: 'LOCKED' };

export function renderGuildUI() {
  if (!G.ui) return;
  const sum = missionSummary();
  const list = allMissions().map(m => {
    const st = missionStatus(m.id);
    const p = missionProgress(m.id);
    const o = st === 'active' ? m.objective(p) : null;
    const pct = o ? Math.max(0, Math.min(100, o.done / Math.max(1, o.total) * 100)) : (st === 'completed' ? 100 : 0);
    let action = '';
    if (st === 'available' && activeId() && activeId() !== m.id) action = `<span class="gbtn lock">ABANDON ACTIVE CONTRACT FIRST</span>`;
    else if (st === 'available') action = `<button class="gbtn go" data-mid="${m.id}" data-act="accept">START MISSION</button>`;
    else if (st === 'active') action = `<button class="gbtn warn" data-mid="${m.id}" data-act="abandon">ABANDON</button>`;
    else if (st === 'completed') action = `<span class="gbtn done">CLEARED</span>`;
    else action = `<span class="gbtn lock">AVAILABLE</span>`;
    const progress = o
      ? `<div class="gbar"><i style="width:${pct}%"></i></div><small class="gobj">${esc(o.text)}</small>`
      : st === 'completed'
        ? `<small class="gobj">Contract complete${p && p.kills ? ' · ' + p.kills + ' kills' : ''}</small>`
        : `<small class="gobj">${esc(m.where)}</small>`;
    return `<article class="grow st-${st}">
      <div class="gnum">${String(m.id).padStart(2, '0')}</div>
      <div class="ginfo"><b>${esc(m.name)}</b><small>${esc(m.tag)} · ${esc(m.where)}</small><p>${esc(m.brief)}</p>${progress}</div>
      <div class="gside"><span class="chip ${st}">${statusLabel[st]}</span><em>${m.reward.coins} c · ${m.reward.xp} xp</em>${action}</div>
    </article>`;
  }).join('');

  if (G.mode === 'dialogue') {
    G.ui.innerHTML = `<div class="guild-panel" role="dialog" aria-modal="true" aria-label="Receptionist Mira">
      <header class="ghead"><div class="gmark">M</div><div class="gtitle"><b>RECEPTIONIST MIRA</b><small>ADVENTURER GUILD · WELCOME, ADVENTURER</small></div><button class="gclose" id="guildClose" aria-label="Close dialogue">✕</button></header>
      <div class="guild-list"><article class="grow" style="display:block;padding:24px"><b style="font-size:17px;color:#ffe9bd">“Welcome, Adventurer! You are free to explore this world.”</b><p>“If you want some challenges, visit the Mission Board and select any mission you like.”</p><p>“You can explore the mountains, discover dungeons, fight monsters, drive any available vehicle or simply travel around. No mission is required.”</p><p>“Choose a contract only when you feel ready. You can abandon it and return to free roam whenever you wish.”</p><button class="gbtn go" data-act="board">VIEW MISSION BOARD</button></article></div>
      <footer class="gfoot"><span>The world is yours to explore.</span><b>MIRA · GUILD RECEPTION</b></footer></div>`;
    return;
  }
  G.ui.innerHTML = `<div class="guild-panel" role="dialog" aria-modal="true" aria-label="Adventurer Guild">
    <header class="ghead">
      <div class="gmark">⚔</div>
      <div class="gtitle"><b>ADVENTURER GUILD</b><small>Receptionist Mira · “Every legend starts with a small job.”</small></div>
      <div class="gmini"><span>RANK ${rankInfo().name.toUpperCase()}${rankInfo().next ? ' · ' + rankInfo().pct + '% TO ' + rankInfo().next.toUpperCase() : ' · MAX'}</span><span>${sum.completed}/${MISSION_COUNT} CLEARED</span><b>${sum.coins} c</b><em>${sum.xp} xp</em></div>
      <button class="gclose" id="guildClose" aria-label="Close guild board">✕</button>
    </header>
    <div class="guild-list">${list}${bountyHtml()}</div>
    <footer class="gfoot"><span>Choose any contract. Free roam is always available.</span><b>${sum.active ? 'ACTIVE · ' + esc(sum.active.name) : 'NO ACTIVE CONTRACT'}</b></footer>
  </div>`;
}

export function openGuildUI() {
  if (G.open || !G.ui) return;
  G.mode = 'board';
  if (!state.openOn || state.home || state.gameOver || state.invOpen) return;
  G.open = true;
  state.rpgModal = true;
  state.paused = true;
  state.firing = false;
  if (state.held) for (const k in state.held) state.held[k] = false;
  renderGuildUI();
  G.ui.style.display = 'flex';
  document.body.classList.add('rpgmodal');
}

export function openReceptionistDialogue() {
  if (G.open || !G.ui) return;
  if (!state.openOn || state.home || state.gameOver || state.invOpen) return;
  G.open = true; G.mode = 'dialogue'; state.rpgModal = true; state.paused = true; state.firing = false;
  renderGuildUI(); G.ui.style.display = 'flex'; document.body.classList.add('rpgmodal');
}

export function closeGuildUI() {
  if (!G.open) return;
  G.open = false;
  state.rpgModal = false;
  state.paused = false;
  G.ui.style.display = 'none';
  document.body.classList.remove('rpgmodal');
}

const near = (a, b, d) => Math.hypot(a.x - b.x, a.z - b.z) < d;

export function bootGuild() {
  buildGuild();

  G.ui = document.createElement('div');
  G.ui.id = 'guild';
  G.ui.style.display = 'none';
  document.body.appendChild(G.ui);

  G.ui.addEventListener('pointerdown', e => e.stopPropagation());
  G.ui.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button');
    if (!b) return;
    if (b.id === 'guildClose') return closeGuildUI();
    if (b.dataset.act === 'board') { G.mode = 'board'; renderGuildUI(); return; }
    if (b.dataset.bact) { const bid = +b.dataset.bid; if (b.dataset.bact === 'accept') acceptContract(bid); else if (b.dataset.bact === 'drop') dropContract(bid); else claimContract(bid); renderGuildUI(); return; }
    const id = +b.dataset.mid;
    if (!id) return;
    if (b.dataset.act === 'accept') {
      closeGuildUI();
      const ok = acceptMission(id);
      if (!ok) renderGuildUI();
    } else if (b.dataset.act === 'abandon') {
      failMission(activeId(), 'abandoned');
      renderGuildUI();
    }
  });

  addEventListener('keydown', e => {
    if (G.open && (e.key === 'Escape' || e.key === 'e' || e.key === 'E')) {
      e.preventDefault(); e.stopImmediatePropagation(); closeGuildUI();
    }
  }, true);

  onMission(() => { if (G.open) renderGuildUI(); });

  addInteraction({
    priority: 50,
    prompt() {
      if (!state.openOn || !state.foot || state.home) return '';
      const p = state.man.position;
      const npcWorld = new THREE.Vector3();
      G.npc.getWorldPosition(npcWorld);
      if (near(p, npcWorld, 3.6) && activeId() === 1 && state.inv && state.inv.med && missionProgress(1).escaped) return 'DELIVER MEDICINE TO GUILD';
      if (near(p, npcWorld, 3.6)) return 'TALK TO RECEPTIONIST MIRA';
      const boardWorld = new THREE.Vector3();
      G.board.getWorldPosition(boardWorld);
      if (near(p, boardWorld, 3.8)) return 'READ THE GUILD BOARD';
      return '';
    },
    run() {
      const p = state.man.position, npcWorld = new THREE.Vector3(), boardWorld = new THREE.Vector3();
      G.npc.getWorldPosition(npcWorld); G.board.getWorldPosition(boardWorld);
      if (near(p, npcWorld, 3.6) && activeId() === 1 && state.inv && state.inv.med && missionProgress(1).escaped) {
        state.inv.med = false;
        completeMission(1);
        return true;
      }
      if (near(p, npcWorld, 3.6)) openReceptionistDialogue();
      else if (near(p, boardWorld, 3.8)) openGuildUI();
      return true;
    }
  });
}
