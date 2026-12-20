// Phase 5: four hand-built explorable areas placed beside the open-world highway. Everything is procedural
// (Three.js primitives, shared materials), solid (via state.rpgBlockers), announces itself on arrival, and
// biases enemy spawns so each place has its own population:
//   military base -> armored/heavy zombies   hospital -> fast/mutated zombies
//   ancient ruins -> slimes + warriors       goblin caves -> goblins, archers, chiefs
// Groups are only visible while the player is within SHOW units, so far-away areas cost nothing to draw.
import * as THREE from 'three';
import { state } from './state.js';
import { H, point } from './highway.js';
import { say, feed } from './hud.js';
import { contractEvent } from './contracts.js';

const SHOW = 520;
const DEFS = [
  { id: 'military', name: 'MILITARY BASE', f: .12, side: -85, r: 46, boss: 'zboss', table: [['armored', 30], ['heavy', 10], ['normal', 20], ['mutated', 6], ['fast', 6]] },
  { id: 'hospital', name: 'ABANDONED HOSPITAL', f: .32, side: 90, r: 38, boss: 'zboss', table: [['normal', 30], ['fast', 16], ['mutated', 12], ['senior', 8], ['dog', 4]] },
  { id: 'ruins', name: 'ANCIENT RUINS', f: .68, side: -90, r: 40, boss: 'slime_boss', table: [['slime_g', 14], ['slime_b', 8], ['slime_p', 8], ['gwar', 6], ['gsmall', 6]] },
  { id: 'goblin', name: 'GOBLIN CAVES', f: .9, side: 85, r: 38, boss: 'gking', table: [['gsmall', 24], ['gwar', 14], ['garcher', 12], ['gchief', 5]] },
];
export const LANDMARKS = [];
const mats = new Map();
const M = (c, r = .85, o = {}) => { const k = c + '|' + r + '|' + (o.e || 0); let m = mats.get(k); if (!m) mats.set(k, m = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: o.m || 0, emissive: o.e || 0, flatShading: !!o.flat })); return m };

function B(g, w, h, d, x, y, z, m, cast = true, ry = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = cast; o.receiveShadow = true; g.add(o); return o }
function C(g, rt, rb, h, x, y, z, m, s = 10) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o }

// ---------------------------------------------------------------------------------------------
function military(g, hit) {
  const con = M(0x8c8f8a), olive = M(0x56603f), dark = M(0x3a3f2c), sand = M(0xb9a77a), steel = M(0x5a5f66, .5, { m: .5 });
  B(g, 92, .15, 92, 0, .02, 0, M(0x7b7a70), false);                                     // tarmac
  for (const s of [-1, 1]) { B(g, 92, 5, 1.2, 0, 2.5, s * 46, con); B(g, 1.2, 5, 36, s * 46, 2.5, -28, con); B(g, 1.2, 5, 36, s * 46, 2.5, 28, con) } // perimeter walls (gaps = gates)
  hit.push([0, -46, 46, .8], [0, 46, 46, .8], [-46, -28, .8, 18], [-46, 28, .8, 18], [46, -28, .8, 18], [46, 28, .8, 18]);
  for (const [x, z] of [[-42, -42], [42, -42], [-42, 42], [42, 42]]) { for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B(g, .5, 12, .5, x + dx * 2, 6, z + dz * 2, dark); B(g, 6.5, .5, 6.5, x, 12, z, dark); B(g, 6.5, 2.2, 6.5, x, 13.2, z, olive); B(g, 7.2, .4, 7.2, x, 14.5, z, dark); hit.push([x, z, 3.4, 3.4]) }
  B(g, 34, 12, 20, -14, 6, -22, olive); B(g, 35, 1, 21, -14, 12.4, -22, dark); hit.push([-14, -22, 17.5, 10.5]);        // hangar block
  for (const z of [4, 14]) { B(g, 24, 5, 7, 22, 2.5, z, olive); B(g, 25, .6, 8, 22, 5.3, z, dark); hit.push([22, z, 12.5, 4]) }         // barracks
  for (const [x, z] of [[-30, 20], [-24, 28], [-36, 30]]) { const t = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.6, 4), M(0x6f7a4a)); t.rotation.y = Math.PI / 4; t.position.set(x, 2.3, z); t.castShadow = true; g.add(t); hit.push([x, z, 2.8, 2.8]) }
  for (let i = 0; i < 12; i++) B(g, 2.4, 1, 1, -6 + i * 2.5, .5 + (i % 2) * .8, -4 + ((i % 3) - 1) * .2, sand);                      // sandbag wall
  for (let i = 0; i < 6; i++) B(g, 2.4, 1.6, 2.4, 8 + (i % 3) * 2.6, .8 + ((i / 3) | 0) * 1.6, 12 + ((i / 3) | 0), M(0x6b5a3a));            // crates
  C(g, .25, .25, 18, 0, 9, 36, steel, 8); B(g, 5, 3, .1, 2.5, 16, 36, M(0x9a2a2a), false);                                                   // flag
  const fuel = C(g, 2.4, 2.4, 6, 12, 3, -34, M(0x8f3b2a, .6, { m: .3 }), 14); fuel.rotation.z = Math.PI / 2; hit.push([12, -34, 3, 2.6]);
  for (let i = 0; i < 3; i++) B(g, 3, .2, 40, -12 + i * 12, .13, 20, M(0xe8e0a0), false);                                                    // runway stripes
}
function hospital(g, hit) {
  const wall = M(0xc9ccc4), dirt = M(0x5a5a52), glass = M(0x1a2630, .2, { m: .6 }), red = M(0xb3262a, .5, { e: 0x300808 }), white = M(0xf1f1ec), pave = M(0x6a6a64);
  B(g, 80, .15, 70, 0, .02, 0, pave, false);
  B(g, 46, 24, 20, 0, 12, -8, wall); B(g, 47, 1, 21, 0, 24.5, -8, dirt); hit.push([0, -8, 23.5, 10.5]);                                        // main block
  B(g, 14, 18, 28, -30, 9, 6, wall); hit.push([-30, 6, 7.5, 14.5]); B(g, 14, 14, 24, 30, 7, 4, wall); hit.push([30, 4, 7.5, 12.5]);              // wings
  for (let r = 0; r < 4; r++) for (let c = 0; c < 11; c++) { const lit = ((r * 7 + c * 3) % 11) === 0; B(g, 2.4, 2.6, .2, -20 + c * 4, 4 + r * 5.5, 2.15, lit ? M(0xffd98a, .3, { e: 0x7a5a20 }) : glass, false) }
  B(g, 14, .8, 9, 0, 6, 8, dirt); for (const x of [-6, 6]) B(g, .8, 6, .8, x, 3, 11.5, wall);                                                   // entrance canopy
  B(g, 12, 1, 12, 0, 26, -8, white, false); B(g, 9, 3, 1, 0, 28, -8, red, false); B(g, 3, 9, 1, 0, 28, -8, red, false);                          // roof cross
  for (const [x, z, r] of [[-30, 28, .3], [14, 20, -.4], [-10, 26, .1]]) { // ambulances
    B(g, 5, 3.4, 9, x, 2.1, z, white, true, r); B(g, 5.1, .6, 9.1, x, 2.6, z, red, false, r); B(g, 4.4, 1.2, .1, x + Math.sin(r) * 4.6, 3, z + Math.cos(r) * 4.6, glass, false, r); hit.push([x, z, 3, 4.8]) }
  for (let i = 0; i < 10; i++) B(g, 6, 3, .3, -38 + i * 8.4, 1.5, 34 + (i % 3) * .4, M(0x777770), true, (i % 3 - 1) * .15);                // broken fence
  for (let i = 0; i < 5; i++) B(g, 1.6, .4, 3.4, -4 + i * 2.2, .5, 18 + (i % 2), M(0xcfcfc8), false, .2 * (i - 2));                            // dropped gurneys
}
function ruins(g, hit) {
  const stone = M(0x8e8a7c, .95, { flat: true }), moss = M(0x5f7a4a, .95), dark = M(0x5b574c, .95, { flat: true }), rune = M(0x6cffb0, .3, { e: 0x2a9a60 });
  B(g, 70, 1.2, 70, 0, .6, 0, dark); for (let i = 0; i < 4; i++) B(g, 24 - i * 3, .6, 6 - i * 0, 0, 1.5 + i * .6, 38 - i * 1.6, stone);   // platform + steps
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, x = Math.cos(a) * 26, z = Math.sin(a) * 26, broken = i % 3 === 0, h = broken ? 5 + (i % 4) : 14; C(g, 1.5, 1.7, h, x, 1.2 + h / 2, z, stone, 9); B(g, 4, 1, 4, x, 1.2 + h + .5, z, stone, true, a); hit.push([x, z, 2, 2]) }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4, x = Math.cos(a) * 14, z = Math.sin(a) * 14; B(g, 3, 16, 3, x - 3, 9, z, stone); B(g, 3, 16, 3, x + 3, 9, z, stone); B(g, 10, 3, 3.4, x, 17.5, z, dark); hit.push([x - 3, z, 1.7, 1.7], [x + 3, z, 1.7, 1.7]) }
  B(g, 8, 3, 4, 0, 3, 0, dark); hit.push([0, 0, 4.2, 2.2]); B(g, 5, .3, 1.5, 0, 4.7, 0, rune, false); B(g, 1.5, .3, 5, 0, 4.72, 0, rune, false);        // altar with glowing runes
  for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 30 + (i % 5) * 3; B(g, 2 + (i % 3), 1.4, 2.4, Math.cos(a) * d, 1.4, Math.sin(a) * d, i % 2 ? stone : moss, true, a) }  // fallen blocks
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 1), rune); orb.position.set(0, 8, 0); g.add(orb); g.userData.orb = orb;
}
function goblin(g, hit) {
  const rock = M(0x6c655a, .98, { flat: true }), rock2 = M(0x4f4a42, .98, { flat: true }), wood = M(0x6a4a2c), hide = M(0x7a5a38), bone = M(0xd6cdb0), fire = M(0xff8a2a, .4, { e: 0xff5a10 }), dark = M(0x0b0a09, 1);
  B(g, 80, .12, 80, 0, .02, 0, M(0x4a4030), false);
  for (let i = 0; i < 12; i++) { const a = -2.7 + i * .45, d = 30, x = Math.cos(a) * d, z = -20 + Math.sin(a) * 12 - 10, s = 7 + (i % 4) * 2; const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), i % 2 ? rock : rock2); r.scale.y = 1.2 + (i % 3) * .3; r.position.set(x, s * .9, z); r.rotation.set(0, i, 0); r.castShadow = true; g.add(r); hit.push([x, z, s * .85, s * .85]) }
  B(g, 12, 10, 3, 0, 5, -36, dark, false);                                             // cave mouth (dark void between the rocks)
  for (const s of [-1, 1]) { B(g, 3, 12, 4, s * 7.5, 6, -35, rock2); } B(g, 18, 3, 4, 0, 11.5, -35, rock2); hit.push([-7.5, -35, 1.8, 2.2], [7.5, -35, 1.8, 2.2]);
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; if (Math.abs(a - Math.PI * 1.5) < .5) continue; const x = Math.cos(a) * 34, z = Math.sin(a) * 34; C(g, .45, .6, 5.5, x, 2.7, z, wood, 6); const t = new THREE.Mesh(new THREE.ConeGeometry(.6, 1.4, 6), wood); t.position.set(x, 6.2, z); g.add(t) }  // palisade
  hit.push([0, 34, 34, 1], [-34, 0, 1, 34], [34, 0, 1, 34]);
  for (const [x, z] of [[-14, 6], [10, 14], [16, -6], [-8, 18]]) { const t = new THREE.Mesh(new THREE.ConeGeometry(4, 5.2, 7), hide); t.position.set(x, 2.6, z); t.castShadow = true; g.add(t); hit.push([x, z, 3, 3]) }
  const f = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.6, 7), fire); f.position.set(0, 1.5, 4); g.add(f); g.userData.fire = f; for (let i = 0; i < 6; i++) B(g, .4, .4, 2.4, Math.cos(i) * 1.5, .4, 4 + Math.sin(i) * 1.5, wood, false, i);
  for (const [x, z] of [[-6, -12], [6, -14], [-20, -4], [22, 2]]) { C(g, .2, .2, 7, x, 3.5, z, wood, 6); const sk = new THREE.Mesh(new THREE.SphereGeometry(.7, 8, 6), bone); sk.position.set(x, 7.4, z); g.add(sk); B(g, 1.6, .15, .15, x, 6.4, z, bone, false) }
  for (let i = 0; i < 10; i++) { const a = i * 1.9; B(g, .9, .9, .9, Math.cos(a) * (8 + i), .5, Math.sin(a) * (8 + i) + 8, M(0x7a6a44), true, a) }
}
const BUILD = { military, hospital, ruins, goblin };

let built = false, lastKey = '';
function build() {
  if (built || !(H.len > 0) || !state.scene) return; built = true;
  state.rpgBlockers = state.rpgBlockers || [];
  for (const d of DEFS) {
    const p = point(d.f * H.len), cx = p.x + p.dz * d.side, cz = p.z - p.dx * d.side, hit = [];
    const g = new THREE.Group(); g.position.set(cx, 0, cz); g.visible = false; state.scene.add(g);
    BUILD[d.id](g, hit);
    // collision boxes are stored relative to the group; one blocker function per landmark
    state.rpgBlockers.push((x, z, pad = 0) => { if (Math.abs(x - cx) > d.r + 6 + pad || Math.abs(z - cz) > d.r + 6 + pad) return false; const m = Math.max(.6, pad); for (const [bx, bz, hw, hd] of hit) if (Math.abs(x - cx - bx) < hw + m && Math.abs(z - cz - bz) < hd + m) return true; return false });
    state.rpgClear = state.rpgClear || []; state.rpgClear.push({ x: cx, z: cz, r: d.r + 10 }); // keep procedural houses / trees off the plot
    LANDMARKS.push({ ...d, cx, cz, group: g, seen: false });
  }
}

// Called every frame while the open world runs.
export function landmarkTick(dt) {
  build(); if (!built) return;
  const f = state.foot ? state.man.position : state.ride ? state.ride.position : state.player.position, active = state.openOn && !state.inDungeon;
  for (const l of LANDMARKS) {
    const d = Math.hypot(f.x - l.cx, f.z - l.cz);
    l.group.visible = active && d < SHOW;
    if (!l.group.visible) continue;
    if (l.group.userData.orb) { l.group.userData.orb.rotation.y += dt; l.group.userData.orb.position.y = 8 + Math.sin(performance.now() * .002) * .5 }
    if (l.group.userData.fire) l.group.userData.fire.scale.setScalar(1 + Math.sin(performance.now() * .02) * .12);
    if (!l.seen && d < l.r + 30) { l.seen = true; say('ENTERING · ' + l.name); feed('DISCOVERED: ' + l.name, 'heal'); state.pts += 250; state.discovered = state.discovered || {}; state.discovered[l.id] = true; contractEvent('explore') }
    else if (l.seen && d > l.r + 120) l.seen = false;
  }
}

// Spawn hook for zombieAI: returns { kind, cx, cz, r } when the player is near an area (so it fills with its own enemies).
export function landmarkSpawn(f, bossAlive) {
  if (!built || Math.random() > .45) return null;
  let best = null, bd = 150; for (const l of LANDMARKS) { const d = Math.hypot(f.x - l.cx, f.z - l.cz); if (d < bd) { bd = d; best = l } }
  if (!best) return null;
  if (!bossAlive && Math.random() < .015) return { kind: best.boss, cx: best.cx, cz: best.cz, r: best.r };
  let r = Math.random() * best.table.reduce((n, t) => n + t[1], 0); let kind = best.table[0][0];
  for (const [k, w] of best.table) if ((r -= w) < 0) { kind = k; break }
  return { kind, cx: best.cx, cz: best.cz, r: best.r };
}
