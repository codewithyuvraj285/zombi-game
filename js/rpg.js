// Open-world RPG runtime: mission markers, guild integration, slimes, fruits,
// medicine crates, race checkpoints and survivor rescues. The module also
// applies the save file when a run starts and writes safe checkpoints back.
import * as THREE from 'three';
import { state } from './state.js';
import { getSave, commit } from './save.js';
import { showBriefing } from './briefing.js';
import { onMission, setMissionRuntime, acceptMission, completeMission, failMission, setProgress, activeId, missionStatus, missionProgress, trackerInfo, completedCount, MISSION_COUNT } from './missions.js';
import { addInteraction, updatePrompt } from './interact.js';
import { on } from './events.js';
import { garageStart } from './garageIntro.js';
import { zReset, zHide } from './zombieAI.js';
import { say, feed, hudAmmo, hudTally } from './hud.js';
import { hurt, showVitals } from './health.js';
import { blocked } from './physics.js';
import { point, H } from './highway.js';
import { openStream } from './openworld.js';
import { ui } from './movement.js';
import { bootGuild, guildSpot, guildMarker, guildTick, guildVisible, closeGuildUI } from './guild.js';

const RT = {
  ready: false,
  started: false,
  entities: null,
  slimes: [],
  fruits: [],
  crates: [],
  survivors: [],
  gates: [],
  race: null,
  killsBase: 0,
  marker: null,
  beacon: null,
  trackerEl: null,
  toastEl: null,
  paintT: 0,
  promptT: 0,
  saveT: 0,
  lastTrack: '',
  evac: null,
  garageAnchor: null,
  garageYaw: 0
};

let M = {};
let save = null;
const customMissionHandlers = new Map();
export function registerMissionHandler(id, handler) { id = Number(id); if (!Number.isInteger(id) || id < 1 || !handler || typeof handler.start !== 'function') return false; customMissionHandlers.set(id, handler); return true; }

const focus = () => (state.foot ? state.man.position : (state.ride || state.player).position);
const localToWorld = (spot, lx, lz) => {
  const c = Math.cos(spot.yaw), s = Math.sin(spot.yaw);
  return { x: spot.x + lx * c + lz * s, z: spot.z - lx * s + lz * c };
};

/* ------------------------------------------------------------------ scene */

function newEntityGroup() {
  if (RT.entities) {
    state.rpgRoot.remove(RT.entities);
    RT.entities.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  }
  RT.entities = new THREE.Group();
  state.rpgRoot.add(RT.entities);
  return RT.entities;
}

function clearEntities() {
  newEntityGroup();
  RT.slimes.length = 0;
  RT.fruits.length = 0;
  RT.crates.length = 0;
  RT.survivors.length = 0;
  RT.gates.length = 0;
  RT.race = null;
  RT.evac = null;
  if (state.rpgTargets) state.rpgTargets.length = 0;
}

function makeBeacon() {
  const g = new THREE.Group();
  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 1.9, 64, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .14, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })
  );
  col.position.y = 32; g.add(col);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.6, 36),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false, fog: false })
  );
  ring.rotation.x = -Math.PI / 2; ring.position.y = .12; g.add(ring);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.95, 0), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  gem.position.y = 4.2; g.add(gem);
  g.visible = false;
  g.userData.col = col; g.userData.ring = ring; g.userData.gem = gem;
  state.rpgRoot.add(g);
  RT.beacon = g;
}

function setBeacon(pos, color) {
  const b = RT.beacon;
  if (!b) return;
  if (!pos) { b.visible = false; RT.marker = null; return; }
  RT.marker = pos;
  b.visible = true;
  b.position.set(pos.x, 0, pos.z);
  const c = new THREE.Color(color || 0xffd27a);
  b.userData.col.material.color.copy(c);
  b.userData.ring.material.color.copy(c);
  b.userData.gem.material.color.copy(c);
}

/* ------------------------------------------------------------------- ui */

function toast(text, kind) {
  const host = RT.toastEl;
  if (!host) return;
  const d = document.createElement('div');
  d.className = 'rtoast ' + (kind || '');
  d.textContent = text;
  host.appendChild(d);
  while (host.children.length > 4) host.firstChild.remove();
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 400); }, 3400);
}

function paintTracker(force) {
  const el = RT.trackerEl;
  if (!el) return;
  const t = trackerInfo();
  const key = t.id + '|' + t.text + '|' + t.name + '|' + t.done + '|' + t.total;
  if (!force && key === RT.lastTrack) return;
  RT.lastTrack = key;
  const pct = Math.max(0, Math.min(100, (t.done / Math.max(1, t.total)) * 100));
  el.innerHTML =
    '<div class="rt-top"><span class="rt-tag">' + (t.id ? 'MISSION ' + t.id + '/' + MISSION_COUNT + ' · ' + t.tag : t.tag) + '</span></div>' +
    '<b class="rt-name">' + t.name + '</b>' +
    '<div class="rt-obj">' + t.text + '</div>' +
    '<div class="rt-bar"><i style="width:' + pct + '%"></i></div>' +
    (t.hint ? '<div class="rt-hint">' + t.hint + '</div>' : '');
}

/* ------------------------------------------------------------- inventory */

function applyInventory() {
  save = getSave();
  const inv = state.inv, w = save.inv.weapons || {};
  for (const k of state.ORDER) {
    const g = w[k];
    inv[k] = g && typeof g === 'object' ? { mag: Math.max(0, g.mag | 0), res: Math.max(0, g.res | 0) } : null;
  }
  inv.med = !!save.inv.med;
  state.taken = new Set(Array.isArray(save.inv.taken) ? save.inv.taken : []);
  state.taken.size; // keep the Set instance used by lootSync
  state.kills = Math.max(0, save.stats.kills | 0);
  state.coins = Math.max(0, save.rewards.coins | 0);
  state.xp = Math.max(0, save.rewards.xp | 0);
  if (state.saveHooks) state.saveHooks.restore(save.extra);
  state.level = Math.min(99, completedCount() + 1);

  let cur = save.inv.cur && inv[save.inv.cur] ? save.inv.cur : null;
  if (!cur) cur = state.ORDER.find(k => inv[k]) || null;
  state.cur = cur;
  if (cur && state.heldMesh && state.WG[cur]) state.heldMesh.geometry = state.WG[cur];
  hudAmmo();
  hudTally();
}

function applyCheckpoint() {
  const cp = save && save.checkpoint;
  if (!cp || !Number.isFinite(+cp.x) || !Number.isFinite(+cp.z)) return false;
  const s = Number.isFinite(+cp.s) ? +cp.s : H.at;
  H.at = s;
  const road = point(s);
  state.yaw = Number(cp.yaw) || 0;
  state.ride = state.player;
  state.car.visible = false;
  state.alt.visible = false;
  state.vx = state.vz = state.speed = state.steer = 0;
  if (cp.foot) {
    state.foot = true;
    state.man.visible = true;
    state.man.position.set(+cp.x, 0, +cp.z);
    state.player.position.set(road.x, 0, road.z);
  } else {
    state.foot = false;
    state.man.visible = false;
    state.player.position.set(+cp.x, 0, +cp.z);
  }
  state.player.rotation.y = Math.PI + state.yaw;
  state.player.userData.yaw = state.yaw;
  try { openStream(true); } catch (e) {}
  return true;
}

/* ------------------------------------------------------------ mission data */

function startVillage(fresh) {
  const p = missionProgress(2);
  RT.killsBase = fresh ? 0 : Math.min(24, Math.max(0, p.kills | 0));
  state.story = { village: 0, stage: 'kill', custom: true, dead: { normal: 0, dog: 0, senior: 0 } };
  state.rpgNoZombies = false;
  zReset();
  if (fresh) {
    say('The dead are blocking the road');
    toast('ZOMBIE VILLAGE · clear 25 of the dead', 'danger');
  }
}

function startSlimes(fresh) {
  const killed = fresh ? [] : (Array.isArray(save.world.slimes.killed) ? save.world.slimes.killed.slice() : []);
  if (fresh) { save.world.slimes.killed = []; }
  save.world.slimes.killed = killed;
  const rec = missionProgress(3);
  if (fresh) { /* progress reset by acceptMission */ }
  const spot = guildSpot();
  const spots = [[-17, -16], [-7, -21], [4, -17], [15, -21], [21, -10], [-22, -6]];
  const grp = RT.entities;
  for (let i = 0; i < spots.length; i++) {
    const id = 's' + i;
    if (killed.includes(id)) continue;
    const at = localToWorld(spot, spots[i][0], spots[i][1]);
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(.75, 12, 10), M.slime);
    body.scale.set(1.15, .82, 1.15); body.position.y = .62; body.castShadow = true; g.add(body);
    for (const x of [-.25, .25]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), M.slimeEye);
      e.position.set(x, .78, .62); g.add(e);
    }
    const shine = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), M.slimeShine);
    shine.position.set(-.32, .9, .42); g.add(shine);
    g.position.set(at.x, .15, at.z);
    grp.add(g);
    const slime = {
      id, group: g, body, x: at.x, z: at.z, hp: 120, alive: true, phase: Math.random() * 6.28, cd: 0,
      rpg: true, r: 1.05, y: 1.0, home: at, flash: 0
    };
    slime.hit = (dmg) => damageSlime(slime, dmg);
    RT.slimes.push(slime);
    state.rpgTargets.push(slime);
  }
  if (!fresh) {
    const n = Math.max(0, (rec.kills | 0));
    toast('SLIME HUNT RESUMED · ' + n + '/6', 'info');
  }
}

function damageSlime(s, dmg) {
  if (!s.alive) return;
  s.hp -= Math.max(6, dmg | 0);
  s.flash = .14;
  if (s.hp <= 0) {
    s.alive = false;
    s.group.visible = false;
    const killed = Array.isArray(save.world.slimes.killed) ? save.world.slimes.killed : (save.world.slimes.killed = []);
    if (!killed.includes(s.id)) killed.push(s.id);
    const n = killed.length;
    if (activeId() === 3) {
      setProgress(3, 'kills', n);
      toast('SLIME DOWN · ' + n + '/6', 'good');
      if (n >= 6) completeMission(3);
    }
  } else {
    say('SLIME HIT');
  }
}

function startFruits(fresh) {
  if (fresh) save.world.fruit.taken = [];
  const taken = Array.isArray(save.world.fruit.taken) ? save.world.fruit.taken : (save.world.fruit.taken = []);
  const spot = guildSpot();
  const spots = [[-14, -13], [-4, -17], [7, -14], [17, -10], [1, -23]];
  for (let i = 0; i < spots.length; i++) {
    const id = 'f' + i;
    const at = localToWorld(spot, spots[i][0], spots[i][1]);
    const g = new THREE.Group();
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(.34, 12, 10), M.fruit);
    fruit.position.y = 1.5; fruit.castShadow = true; g.add(fruit);
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(.2, .34, 6), M.leaf);
    leaf.position.set(.1, 1.86, 0); leaf.rotation.z = -.5; g.add(leaf);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, 9, 8, 1, true), M.fruitBeam);
    beam.position.y = 5.2; g.add(beam);
    g.position.set(at.x, 0, at.z);
    g.visible = !taken.includes(id);
    RT.entities.add(g);
    RT.fruits.push({ id, group: g, x: at.x, z: at.z, taken: taken.includes(id) });
  }
  if (!fresh) toast('FRUIT BASKET RESUMED · ' + taken.length + '/5', 'info');
}

function startCrates(fresh) {
  if (fresh) { save.world.crates.opened = []; save.world.crates.med = 0; }
  const opened = Array.isArray(save.world.crates.opened) ? save.world.crates.opened : (save.world.crates.opened = []);
  const spot = guildSpot();
  const spots = [[17, 7], [-17, 8], [19, -9]];
  for (let i = 0; i < spots.length; i++) {
    const id = 'c' + i;
    const at = localToWorld(spot, spots[i][0], spots[i][1]);
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.2), M.crateWood);
    box.position.y = .6; box.castShadow = true; g.add(box);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.6, .16, 1.3), M.crateLid);
    lid.position.set(0, 1.2, 0); g.add(lid);
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(.5, .13, .02), M.cross);
    crossA.position.set(0, .68, .61); g.add(crossA);
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(.13, .5, .02), M.cross);
    crossB.position.set(0, .68, .61); g.add(crossB);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 8, 8, 1, true), M.medBeam);
    beam.position.y = 4.6; g.add(beam);
    g.position.set(at.x, 0, at.z);
    if (opened.includes(id)) {
      lid.rotation.x = -1.2; lid.position.y = 1.3; lid.position.z = -.5;
      crossA.visible = crossB.visible = false; beam.visible = false;
    }
    RT.entities.add(g);
    RT.crates.push({ id, group: g, lid, x: at.x, z: at.z, opened: opened.includes(id) });
  }
}

function startRace(fresh) {
  const p = missionProgress(6);
  const idx = fresh ? 0 : Math.min(4, Math.max(0, p.gate | 0));
  const step = 68;
  RT.race = { idx, t0: 0, time: 0, lastUi: 0 };
  RT.gates.length = 0;
  for (let i = 0; i < 5; i++) {
    // Gate `idx` (the next one to cross) always sits ~70 m ahead of the player,
    // so both a fresh race and a resumed race are reachable while driving.
    const s = Math.max(20, Math.min(H.len - 20, H.at + 70 + (i - idx) * step));
    const c = point(s);
    const g = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x59d7ff, transparent: true, opacity: .85, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, .32, 10, 40), ringMat);
    ring.position.y = 5.4; g.add(ring);
    const matP = new THREE.MeshBasicMaterial({ color: 0x2a6a86 });
    for (const x of [-6.2, 6.2]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 6.4, 8), matP);
      pole.position.set(x, 3.2, 0); g.add(pole);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.6, 0), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
    gem.position.y = 11.6; g.add(gem);
    g.position.set(c.x, 0, c.z);
    g.rotation.y = c.yaw;
    g.visible = i >= idx;
    RT.entities.add(g);
    RT.gates.push({ i, s, x: c.x, z: c.z, group: g, ring, ringMat, gem });
  }
  if (!fresh && idx > 0) toast('RACE RESUMED · checkpoint ' + (idx + 1) + '/5', 'info');
}

function buildSurvivorMesh() {
  const g = new THREE.Group();
  const skin = M.survivorSkin, cloth = M.survivorCloth, pants = M.survivorPants;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(.2, .85, .24), pants); legL.position.set(-.13, .43, 0); g.add(legL);
  const legR = legL.clone(); legR.position.x = .13; g.add(legR);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(.62, .8, .38), cloth); torso.position.y = 1.25; g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.21, 10, 8), skin); head.position.y = 1.85; g.add(head);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(.15, .7, .18), cloth); armL.position.set(-.42, 1.3, 0); armL.rotation.z = .5; g.add(armL);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(.15, .7, .18), cloth); armR.position.set(.42, 1.3, 0); armR.rotation.z = -.5; g.add(armR);
  const mark = new THREE.Mesh(new THREE.ConeGeometry(.3, .7, 4), M.rescue);
  mark.position.y = 2.7; mark.rotation.x = Math.PI; g.add(mark);
  g.userData.mark = mark;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function startRescue(fresh) {
  if (fresh) { save.world.rescue.killed = []; save.world.rescue.gathered = false; }
  const killed = Array.isArray(save.world.rescue.killed) ? save.world.rescue.killed : (save.world.rescue.killed = []);
  const spot = guildSpot();
  const spots = [[-38, -34], [36, -40], [2, -58]];
  for (let i = 0; i < spots.length; i++) {
    const id = 'r' + i;
    if (killed.includes(id)) continue;
    const at = localToWorld(spot, spots[i][0], spots[i][1]);
    const g = buildSurvivorMesh();
    g.position.set(at.x, 0, at.z);
    RT.entities.add(g);
    RT.survivors.push({ id, group: g, x: at.x, z: at.z, rescued: false });
  }
  state.story = null;
  state.rpgNoZombies = false;
  zReset();
  RT.evac = { x: 0, z: 0, active: false, pos: null };
  const ev = localToWorld(spot, 0, 12);
  RT.evac.pos = ev;
  if (killed.length >= 3) {
    RT.evac.active = true;
    say('Get the survivors to the guild evac point');
    toast('ALL SURVIVORS RESCUED · reach the guild', 'good');
  } else if (!fresh) {
    toast('FINAL RESCUE RESUMED · ' + killed.length + '/3', 'danger');
  } else {
    toast('FINAL RESCUE · three survivors are trapped', 'danger');
  }
}

/* --------------------------------------------------------------- missions */

function startMission(id, fresh) {
  clearEntities();
  setBeacon(null);
  if (id === 1) {
    if (fresh || !state.gi) {
      // When resuming, only start garage intro if medicine wasn't already collected.
      // If medicine was already collected (from save), skip garage intro and keep progress.
      if (!fresh && state.inv && state.inv.med) {
        // Medicine already collected; progress will be set from save state below.
      } else {
        garageStart();
      }
    }
    // Restore medicine progress from inventory save state (do not reset it).
    if (state.inv) setProgress(1, 'med', !!state.inv.med);
  } else if (id === 2) {
    startVillage(fresh);
  } else if (id === 3) {
    startSlimes(fresh);
  } else if (id === 4) {
    startFruits(fresh);
  } else if (id === 5) {
    startCrates(fresh);
  } else if (id === 6) {
    startRace(fresh);
  } else if (id === 7) {
    startRescue(fresh);
  } else {
    const handler = customMissionHandlers.get(id);
    if (handler) handler.start({ fresh, state, save, runtime: RT });
  }
  return true;
}

function stopMission(id, reason) {
  if (id === 1) {
    // nothing world-bound: the garage intro itself owns its objects
  }
  const customHandler = customMissionHandlers.get(id);
  if (customHandler && typeof customHandler.stop === 'function') { try { customHandler.stop({ reason, state, save, runtime: RT }); } catch (e) { console.warn('custom mission stop failed', e); } }
  if (id === 2 || id === 7) {
    state.rpgNoZombies = true;
    if (id === 2 && state.story) state.story.stage = 'done';
    zHide();
  }
  clearEntities();
  setBeacon(null);
  paintTracker(true);
}

/* ---------------------------------------------------------------- updates */

function updateSlimes(dt) {
  if (!RT.slimes.length) return;
  const f = focus();
  for (const s of RT.slimes) {
    if (!s.alive) continue;
    s.cd = Math.max(0, s.cd - dt);
    s.flash = Math.max(0, s.flash - dt);
    s.phase += dt * 4.2;
    const dx = f.x - s.x, dz = f.z - s.z, d = Math.hypot(dx, dz) || .01;
    if (d < 48 && d > 2.1) {
      const v = 2.5 * dt;
      let nx = s.x + (dx / d) * v, nz = s.z + (dz / d) * v;
      if (!blocked(nx, s.z, .55, null)) s.x = nx;
      if (!blocked(s.x, nz, .55, null)) s.z = nz;
    }
    s.group.position.set(s.x, .12 + Math.abs(Math.sin(s.phase)) * .55, s.z);
    const sq = 1 + Math.sin(s.phase * 2) * .1;
    s.body.scale.set(1.15 / sq, .82 * sq, 1.15 / sq);
    if (s.flash > 0) s.body.material = M.slimeHit; else s.body.material = M.slime;
    if (d < 2.3 && s.cd <= 0 && !state.paused) {
      s.cd = 1.5;
      hurt(7);
      say('SLIME BURN!');
    }
  }
}

function updateFruits(dt) {
  for (const f of RT.fruits) {
    if (!f.group.visible) continue;
    f.group.rotation.y += dt * .8;
    f.group.children[0].position.y = 1.5 + Math.sin(performance.now() / 480 + f.x) * .08;
  }
}

function updateCrates(dt) {
  for (const c of RT.crates) if (!c.opened) c.group.rotation.y = Math.sin(performance.now() / 1600 + c.x) * .02;
}

function updateSurvivors(dt) {
  const f = focus();
  for (const s of RT.survivors) {
    if (!s.group.visible) continue;
    // If this survivor was rescued and has a follow target, move them toward it.
    if (s.followTarget) {
      const dx = s.followTarget.x - s.x, dz = s.followTarget.z - s.z, d = Math.hypot(dx, dz) || .01;
      if (d < 0.5) {
        // Close enough: mark position, keep invisible until evac check.
        s.x = s.followTarget.x; s.z = s.followTarget.z;
      } else {
        // Move closer to evac target.
        const v = 3.0 * dt;
        s.x += (dx / d) * v; s.z += (dz / d) * v;
        // Keep survivor at ground level.
        s.group.position.set(s.x, 0, s.z);
      }
      // Update mark position above survivor.
      const m = s.group.userData.mark;
      if (m) { m.position.y = 2.7; }
    } else {
      // Original animation for non-rescued survivors.
      const m = s.group.userData.mark;
      if (m) { m.position.y = 2.7 + Math.sin(performance.now() / 300 + s.x) * .18; m.rotation.y += dt * 2; }
    }
  }
  if (RT.evac && RT.evac.active && activeId() === 7) {
    const f = focus();
    let rescuedCount = 0;
    for (const s of RT.survivors) if (s.rescued) rescuedCount++;
    if (rescuedCount >= 3) {
      // Check if all rescued survivors are near the evac point.
      const allNear = RT.survivors.every(s => s.rescued && Math.hypot(s.x - RT.evac.pos.x, s.z - RT.evac.pos.z) < 11);
      if (allNear) {
        RT.evac.active = false;
        setProgress(7, 'evac', true);
        completeMission(7);
      }
    }
  }
}

function updateRace(dt) {
  if (!RT.race || activeId() !== 6) return;
  const r = RT.race;
  const p = missionProgress(6);
  if ((p.gate | 0) !== r.idx) r.idx = Math.min(4, p.gate | 0);
  const now = performance.now();
  if (r.t0) {
    r.time = (now - r.t0) / 1000;
    if (now - r.lastUi > 450) {
      r.lastUi = now;
      if (activeId() === 6) setProgress(6, 'time', Math.round(r.time));
    }
    if (r.time > 125) { toast('RACE FAILED · time ran out. Retry at the guild.', 'danger'); failMission(6, 'time'); return; }
  }
  // highlight the current gate
  for (const g of RT.gates) {
    const cur = g.i === r.idx;
    g.group.visible = g.i >= r.idx;
    g.ringMat.color.setHex(cur ? 0xffd27a : 0x59d7ff);
    g.ringMat.opacity = cur ? .95 : .3;
  }
  const g = RT.gates[r.idx];
  if (!g || state.foot) return;
  const f = focus();
  if (Math.hypot(f.x - g.x, f.z - g.z) < 10.5) {
    if (!r.t0) { r.t0 = performance.now(); setProgress(6, 'started', 1); }
    const next = r.idx + 1;
    g.group.visible = false;
    r.idx = next;
    if (activeId() !== 6) return;
    setProgress(6, 'gate', next);
    if (next >= 5) {
      setProgress(6, 'time', Math.round(r.time));
      save.world.race.best = Math.min(Number(save.world.race.best) || 1e9, Math.round(r.time));
      completeMission(6);
    } else {
      toast('CHECKPOINT ' + next + '/5', 'good');
    }
  }
}

function updateMissionProgress() {
  const id = activeId();
  if (id === 1) {
    // Picking the green medicine up is the first half of the garage escape.
    if (state.inv && state.inv.med && !missionProgress(1).med) setProgress(1, 'med', true);
  } else if (id === 2) {
    const st = state.story;
    if (st && st.dead) {
      const n = RT.killsBase + st.dead.normal + st.dead.dog + st.dead.senior;
      if (n >= 25) completeMission(2);
      else if (n !== (missionProgress(2).kills | 0)) {
        if (activeId() === 2) setProgress(2, 'kills', n);
      }
    }
  }
}

function markerFor() {
  const id = activeId();
  if (id === 1 && missionProgress(1).escaped) { const gm = guildMarker(); return { x: gm.x, z: gm.z, color: 0x4de0c0 }; }
  if (id === 3) {
    let best = null, bd = 1e9;
    const f = focus();
    for (const s of RT.slimes) if (s.alive) { const d = Math.hypot(f.x - s.x, f.z - s.z); if (d < bd) { bd = d; best = s; } }
    return best ? { x: best.x, z: best.z, color: 0x6dff8a } : null;
  }
  if (id === 4) {
    let best = null, bd = 1e9;
    const f = focus();
    for (const o of RT.fruits) if (!o.taken) { const d = Math.hypot(f.x - o.x, f.z - o.z); if (d < bd) { bd = d; best = o; } }
    return best ? { x: best.x, z: best.z, color: 0xffa94d } : null;
  }
  if (id === 5) {
    let best = null, bd = 1e9;
    const f = focus();
    for (const o of RT.crates) if (!o.opened) { const d = Math.hypot(f.x - o.x, f.z - o.z); if (d < bd) { bd = d; best = o; } }
    return best ? { x: best.x, z: best.z, color: 0x4de0c0 } : null;
  }
  if (id === 6) {
    const g = RT.race && RT.gates[RT.race.idx];
    return g ? { x: g.x, z: g.z, color: 0x59d7ff } : null;
  }
  if (id === 7) {
    const p = missionProgress(7);
    if ((p.rescued | 0) >= 3) {
      const ev = RT.evac ? RT.evac.pos : null;
      if (ev) return { x: ev.x, z: ev.z, color: 0xff6a4d };
      return null;
    }
    let best = null, bd = 1e9;
    const f = focus();
    for (const s of RT.survivors) if (!s.rescued) { const d = Math.hypot(f.x - s.x, f.z - s.z); if (d < bd) { bd = d; best = s; } }
    return best ? { x: best.x, z: best.z, color: 0xff6a4d } : null;
  }
  if (!id && completedCount() < MISSION_COUNT && completedCount() >= 2) {
    const gm = guildMarker();
    return { x: gm.x, z: gm.z, color: 0xffd27a };
  }
  return null;
}

/* ------------------------------------------------------------ interactions */

function nearestFruit() {
  if (activeId() !== 4 || !state.foot) return null;
  const p = state.man.position;
  let best = null, bd = 3.2;
  for (const f of RT.fruits) if (!f.taken) {
    const d = Math.hypot(f.x - p.x, f.z - p.z);
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}
function collectFruit(f) {
  if (!f || f.taken) return false;
  f.taken = true;
  f.group.visible = false;
  if (!save.world.fruit.taken.includes(f.id)) save.world.fruit.taken.push(f.id);
  const n = save.world.fruit.taken.length;
  say('FRUIT COLLECTED · ' + n + '/5');
  toast('+1 FRUIT · ' + n + '/5', 'good');
  setProgress(4, 'count', n);
  if (n >= 5) completeMission(4);
  return true;
}

function nearestCrate() {
  if (activeId() !== 5 || !state.foot) return null;
  const p = state.man.position;
  let best = null, bd = 3.2;
  for (const c of RT.crates) if (!c.opened) {
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
function openCrate(c) {
  if (!c || c.opened) return false;
  c.opened = true;
  c.lid.rotation.x = -1.2; c.lid.position.y = 1.3; c.lid.position.z = -.5;
  c.group.traverse(o => { if (o.material === M.cross) o.visible = false; });
  if (!save.world.crates.opened.includes(c.id)) save.world.crates.opened.push(c.id);
  const n = save.world.crates.opened.length;
  save.world.crates.med = (save.world.crates.med | 0) + 1;
  state.hp = Math.min(100, state.hp + 15);
  showVitals();
  say('MEDICINE FOUND · ' + n + '/3');
  toast('+15 HP · medicine ' + n + '/3', 'good');
  setProgress(5, 'count', n);
  if (n >= 3) completeMission(5);
  return true;
}

function nearestSurvivor() {
  if (activeId() !== 7 || !state.foot) return null;
  const p = state.man.position;
  let best = null, bd = 3.0;
  for (const s of RT.survivors) if (!s.rescued) {
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
function rescueSurvivor(s) {
  if (!s || s.rescued) return false;
  s.rescued = true;
  // Keep survivor visible so the update loop can move them toward evac.
  s.group.visible = true;
  // Mark as rescued in save so progress persists after reload.
  if (!save.world.rescue.killed.includes(s.id)) save.world.rescue.killed.push(s.id);
  // Prepare survivor to follow the player toward the evac point.
  s.followTarget = RT.evac ? RT.evac.pos : null;
  s.followSpeed = 2.0;
  const n = save.world.rescue.killed.length;
  say('SURVIVOR RESCUED · ' + n + '/3');
  toast('SURVIVOR SAFE · ' + n + '/3', 'good');
  if (n >= 3 && RT.evac) { RT.evac.active = true; say('Everyone is safe. Reach the guild evac point'); }
  setProgress(7, 'rescued', n);
  return true;
}

/* ------------------------------------------------------------------ boot */

export function bootRPG() {
  M = {
    slime: new THREE.MeshStandardMaterial({ color: 0x4fd06a, roughness: .5, emissive: 0x0d2a12 }),
    slimeHit: new THREE.MeshStandardMaterial({ color: 0xff8a5a, roughness: .5, emissive: 0x401208 }),
    slimeEye: new THREE.MeshBasicMaterial({ color: 0x101a10 }),
    slimeShine: new THREE.MeshBasicMaterial({ color: 0xd6ffd0, transparent: true, opacity: .6 }),
    fruit: new THREE.MeshStandardMaterial({ color: 0xff7a2a, roughness: .45, emissive: 0x4a1500 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x3f7a34, roughness: .8 }),
    fruitBeam: new THREE.MeshBasicMaterial({ color: 0xffa64d, transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }),
    medBeam: new THREE.MeshBasicMaterial({ color: 0x4de0c0, transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }),
    crateWood: new THREE.MeshStandardMaterial({ color: 0x6d4c2f, roughness: .9 }),
    crateLid: new THREE.MeshStandardMaterial({ color: 0x8a6238, roughness: .9 }),
    cross: new THREE.MeshBasicMaterial({ color: 0x4dff9a }),
    rescue: new THREE.MeshBasicMaterial({ color: 0xff4a3d }),
    survivorSkin: new THREE.MeshStandardMaterial({ color: 0xb9815c, roughness: .8 }),
    survivorCloth: new THREE.MeshStandardMaterial({ color: 0x3f6a86, roughness: .85 }),
    survivorPants: new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: .9 })
  };

  state.rpgTargets = state.rpgTargets || [];
  state.rpgRoot = new THREE.Group();
  state.rpgRoot.visible = false;
  state.scene.add(state.rpgRoot);
  state.rpgNoZombies = true;
  state.rpgModal = false;
  state.rpgBlockers = state.rpgBlockers || [];
  state.coins = state.coins || 0;
  state.xp = state.xp || 0;

  makeBeacon();

  RT.trackerEl = document.createElement('div');
  RT.trackerEl.id = 'rpgTracker';
  RT.trackerEl.style.display = 'none';
  document.body.appendChild(RT.trackerEl);

  RT.toastEl = document.createElement('div');
  RT.toastEl.id = 'rpgToast';
  document.body.appendChild(RT.toastEl);

  addInteraction({
    priority: 30,
    prompt() {
      const f = nearestFruit();
      if (f) return 'PICK FRUIT · ' + ((missionProgress(4).count | 0) + 1) + '/5';
      const c = nearestCrate();
      if (c) return 'SEARCH MEDICINE CRATE';
      const s = nearestSurvivor();
      if (s) return 'RESCUE SURVIVOR';
      return '';
    },
    run() {
      const f = nearestFruit(); if (f) return collectFruit(f);
      const c = nearestCrate(); if (c) return openCrate(c);
      const s = nearestSurvivor(); if (s) return rescueSurvivor(s);
      return false;
    }
  });

  setMissionRuntime({
    start(id, opts) { return startMission(id, true); },
    resume(id) { return startMission(id, false); },
    stop(id, reason) { stopMission(id, reason); }
  });

  onMission((type, id, extra) => {
    if (type === 'start') {
      const t = trackerInfo();
      toast('CONTRACT ACCEPTED · ' + t.name, 'info');
      paintTracker(true);
    } else if (type === 'complete') {
      const name = '';
      toast('MISSION COMPLETE · ' + (extra && extra.reward ? '+' + extra.reward.coins + ' c · +' + extra.reward.xp + ' xp' : '') + name, 'good');
      feed('CONTRACT COMPLETE', 'heal');
      if (id === 2) {
        toast('ADVENTURER GUILD UNLOCKED · follow the gold beacon', 'good');
      }
      paintTracker(true);
      setTimeout(() => showBriefing(id, extra && extra.reward), 900);
    } else if (type === 'fail') {
      toast('CONTRACT FAILED · return to the guild to retry', 'danger');
      paintTracker(true);
    }
  });

  // Garage escape: the existing garage intro reports when the truck has driven out.
  on('garage:exit', () => {
    if (activeId() !== 1) return;
    setProgress(1, 'med', !!(state.inv && state.inv.med));
    setProgress(1, 'escaped', true);
    state.rpgNoZombies = false;
    say('GARAGE ESCAPED · deliver the medicine to Adventurer Guild');
    toast('MEDICINE SECURED · follow the gold guild beacon', 'good');
    paintTracker(true);
  });

  // First-contract death is a checkpoint reset, not a game-over: return to the
  // original garage and retain the medicine if it was already collected.
  on('player:death', () => {
    if (activeId() !== 1 || !RT.garageAnchor) return;
    state.deathHandled = true;
    state.gameOver = false; state.running = true; state.paused = false;
    state.hp = 100; state.st = 100; state.tired = false; state.calm = 0;
    state.speed = state.vx = state.vz = state.steer = 0;
    state.fps = false; state.foot = true; state.ride = state.player;
    state.player.position.copy(RT.garageAnchor);
    state.yaw = RT.garageYaw;
    state.player.rotation.y = Math.PI + state.yaw;
    state.player.visible = true; state.man.visible = true;
    state.rpgNoZombies = true; zHide();
    garageStart();
    showVitals(); ui();
    say(state.inv && state.inv.med
      ? 'You were rescued. The medicine is safe. Return to the guild!'
      : 'You were rescued. Find the green medicine in the garage again.');
    toast('RESPAWNED AT STARTING GARAGE', 'info');
    try { commit(); } catch (e) {}
  });

  bootGuild();
  RT.ready = true;
}

export function rpgStart() {
  if (!RT.ready) return;
  save = getSave();
  if (!RT.garageAnchor) { RT.garageAnchor = state.player.position.clone(); RT.garageYaw = state.yaw || 0; }
  RT.started = true;
  clearEntities();
  applyInventory();
  state.rpgRoot.visible = true;
  guildVisible(true);
  state.story = null;
  // The story always begins in the garage: mission 1 starts by itself until it has been completed.
  if (!activeId() && missionStatus(1) !== 'completed') acceptMission(1);
  if (activeId()) { state.rpgNoZombies = true; zHide(); }
  else { state.rpgNoZombies = false; zReset(); }
  RT.trackerEl.style.display = 'block';
  paintTracker(true);

  const cpMission = activeId();
  if (!(cpMission === 1)) applyCheckpoint();
  // Checkpoint restore can switch between vehicle and on-foot mode after begin()
  // has already painted the initial HUD. Re-sync the touch controls to the final mode.
  ui();

  // Free roam is the default. Resume only a contract the player explicitly accepted.
  if (activeId()) startMission(activeId(), false);
  paintTracker(true);
}

export function rpgHome() {
  // Store the last good checkpoint before showHome() resets the live inventory.
  try { commit(); } catch (e) {}
  RT.started = false;
  closeGuildUI();
  if (RT.trackerEl) RT.trackerEl.style.display = 'none';
  setBeacon(null);
  guildVisible(false);
  if (state.rpgRoot) state.rpgRoot.visible = false;
  state.rpgModal = false;
  state.paused = false;
  if (state.rpgTargets) state.rpgTargets.length = 0;
  document.body.classList.remove('rpgmodal');
}

export function rpgTick(dt) {
  if (!RT.started || state.home || !state.openOn) return;
  if (state.rpgModal) return;

  guildTick(dt);
  updateSlimes(dt);
  updateFruits(dt);
  updateCrates(dt);
  updateSurvivors(dt);
  updateRace(dt);
  updateMissionProgress();

  const m = markerFor();
  if (m) setBeacon(m, m.color); else setBeacon(null);
  if (RT.beacon && RT.beacon.visible) {
    const t = performance.now() / 1000;
    RT.beacon.userData.ring.rotation.z = t * .8;
    RT.beacon.userData.gem.rotation.y = t * 1.4;
    RT.beacon.userData.gem.position.y = 4.2 + Math.sin(t * 2) * .3;
  }

  RT.paintT += dt;
  if (RT.paintT > .35) { RT.paintT = 0; paintTracker(false); }

  RT.promptT += dt;
  if (RT.promptT > .12) { RT.promptT = 0; updatePrompt(); }

  RT.saveT += dt;
  if (RT.saveT > 6) { RT.saveT = 0; try { commit(); } catch (e) {} }
}
