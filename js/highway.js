// One continuous highway, shaped from the destination map, from Ponsara to the final depot.
import * as THREE from 'three';
import { state } from './state.js';
import { board, showMark } from './route.js';
import { R, pick, rnd, canvasTex } from './utils.js';
import { placeLoot } from './world.js';
import { HILL_R0 } from './terrain.js';

const K = 3, HALF = 9, CELL = 32;           // map units -> world units, road half width, lookup grid
export const STOPS = [{ name: 'Ponsara', f: 0 }, { name: 'Nougai', f: .56 }, { name: 'Kherwa', f: .82 }];
export const DEST = .995;
export const H = { pts: [], len: 0, step: 3, at: 0 };   // at = truck's distance along the road
const grid = new Map(), chunks = new Map(), HOUSES = [];   // HOUSES: every roadside house, so hills are never built over one
const key = (i, j) => i + ',' + j;

export function point(s) {
  const n = H.pts.length - 1, u = Math.max(0, Math.min(n - .001, s / H.step)), i = u | 0, a = H.pts[i], b = H.pts[i + 1], t = u - i;
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1;
  return { x: a.x + dx * t, z: a.z + dz * t, dx: dx / d, dz: dz / d, yaw: Math.atan2(-dx, -dz) };
}
// distance from (x,z) to the middle of the road (99 = far away)
export function gap(x, z) {
  let best = 99;
  const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++)
    for (const p of grid.get(key(i, j)) || []) best = Math.min(best, Math.hypot(x - p.x, z - p.z));
  return best;
}
export function track(pos) {                  // follow the truck along the road
  let best = 1e9, bi = H.at / H.step | 0;
  for (let i = Math.max(0, bi - 30), end = Math.min(H.pts.length - 1, bi + 30); i <= end; i++) {
    const d = Math.hypot(pos.x - H.pts[i].x, pos.z - H.pts[i].z);
    if (d < best) { best = d; bi = i }
  }
  if (best < 40) H.at = bi * H.step;
}
const inVillage = s => STOPS.some(v => Math.abs(s - v.f * H.len - 60) < 210);

// houses, poles and trees that line the road, filed by the chunk they stand in
function roadside() {
  const OC = state.OC, spots = state.marks.map(m => point(m.userData.f * H.len)), placed = [];
  const add = (p, s, off, ry, sc, clear) => {
    const c = point(s), x = c.x - c.dz * off, z = c.z + c.dx * off;
    if (gap(x, z) < clear) return;
    if (p[0] === 'e' && p.length === 2) {
      if (spots.some(m => Math.hypot(x - m.x, z - m.z) < 30) || placed.some(h => Math.hypot(x - h.x, z - h.z) < 14)) return;
      placed.push({ x, z }); HOUSES.push({ x, z });
    }
    const k = key(Math.floor(x / OC), Math.floor(z / OC));
    if (!chunks.has(k)) chunks.set(k, []);
    chunks.get(k).push({ p, x, z, ry, sc, r: rnd() });
  };
  state.seed = 4242;
  for (let s = 56, n = 0; s < H.len; s += 8, n++) {
    const c = point(s), village = inVillage(s);
    for (const side of [-1, 1]) {
      const face = Math.atan2(-c.dx * side, c.dz * side); // house front (+x) towards the road
      if (village && n % 2 === 0) {
        add('e' + (rnd() * 6 | 0), s, side * 17, face, 1.7, 15);
        if (rnd() < .5) add('e' + (rnd() * 6 | 0), s + 6, side * 36, face, 1.7, 15);
        if (rnd() < .35) add(pick(['man', 'woman', 'boy', 'cow', 'barrel', 'hay']), s + 4, side * 12.5, R(0, 6.3), 1, 11.5);
      } else if (!village && n % 2 === 0) add(pick(['neem', 'neem', 'mango', 'palm']), s + R(-3, 3), side * R(15, 18), R(0, 6.3), R(.85, 1.15), 14);
    }
    if (n % 6 === 0) add('pole', s, -12, c.yaw, 1, 11);
    if (n % 5 === 0) add('post', s, 10.6, c.yaw, 1, 10);
    if (n % 9 === 0) add('power', s + 3, 24, Math.atan2(-c.dx, c.dz), .9, 15);
    if (n % 11 === 0) add('lamp', s + 2, 13.5, Math.atan2(-c.dx, c.dz), .9, 10);
  }
  for (const v of STOPS) add('temple', v.f * H.len + 110, 58, 0, 1, 30);
}

export function chunkItems(i, j) {
  const OC = state.OC, x0 = i * OC, z0 = j * OC, items = (chunks.get(key(i, j)) || []).map(it => ({ ...it }));
  state.seed = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) | 0;
  // Stable biome bands keep adjacent chunks visually coherent and deterministic.
  const biomeNoise = Math.sin(i * .31 + j * .17) * .48 + Math.cos(j * .27 - i * .11) * .42;
  const biome = biomeNoise > .48 ? 'mountain' : biomeNoise < -.28 ? 'wetland' : rnd() < .56 ? 'forest' : 'plains';
  const any = (n, list, a, b, clear) => {
    for (let k = 0; k < n; k++) {
      const x = x0 + R(0, OC), z = z0 + R(0, OC), p = pick(list), ry = R(0, 6.3), sc = R(a, b), r = rnd();
      if (gap(x, z) >= clear && !items.some(h => h.p[0] === 'e' && h.p.length === 2 && Math.hypot(h.x - x, h.z - z) < 10)) items.push({ p, x, z, ry, sc, r });
    }
  };
  // Climbable hills (shape + collision live in terrain.js). Kept off the road, the spawn point, houses and the guild plot.
  const hills = (n, a, b) => {
    const o0 = H.pts[0], clr = state.rpgClear || [];
    for (let k = 0; k < n; k++) {
      const x = x0 + R(0, OC), z = z0 + R(0, OC), sc = R(a, b), ry = R(0, 6.3), r = rnd(), reach = HILL_R0 * 1.3 * sc;
      if (gap(x, z) < HILL_R0 * 1.1 * sc + 15) continue;
      if (Math.hypot(x - o0.x, z - o0.z) < reach + 36) continue;
      if (HOUSES.some(h => Math.hypot(h.x - x, h.z - z) < reach + 10)) continue;
      if (clr.some(c => Math.hypot(c.x - x, c.z - z) < c.r + reach)) continue;
      items.push({ p: 'mound', x, z, ry, sc, r });
    }
  };
  if (biome === 'mountain') {
    // Existing low-poly mound meshes create distant ridgelines at low render cost.
    hills(4, 1.4, 2.6);
    any(8, ['rock', 'rock', 'rubble'], .8, 1.9, 20);
    any(9, ['pine', 'pine', 'dead'], .85, 1.45, 18);
    any(4, ['log', 'bush'], .8, 1.3, 14);
  } else if (biome === 'forest') {
    if (rnd() < .45) hills(1, .9, 1.5);
    any(21, ['pine', 'pine', 'neem'], .75, 1.45, 21);
    any(7, ['rock'], .5, 1.5, 19);
    any(13, ['bush'], .7, 1.3, 12);
    any(4, ['dead', 'log'], .7, 1.2, 17);
    any(2, ['rubble'], .8, 1.3, 17);
  } else if (biome === 'wetland') {
    any(5, ['pond'], 1.7, 2.6, 30);
    any(8, ['palm', 'neem'], .85, 1.25, 22);
    any(7, ['bush'], .8, 1.35, 12);
    any(4, ['rock', 'log'], .7, 1.2, 18);
    any(3, ['ruin'], .8, 1.05, 28);
  } else {
    if (rnd() < .35) hills(1, .9, 1.4);
    any(5, ['neem', 'palm', 'mango'], .9, 1.2, 24);
    any(4, ['hay', 'cow', 'buffalo'], 1, 1, 22);
    any(5, ['fence'], 1, 1, 22);
    any(2, ['ruin'], .8, 1.05, 28);
    any(3, ['rubble'], .8, 1.3, 17);
    any(2, ['wreck'], .8, 1.1, 27);
    any(2, ['barrier'], .8, 1.1, 18);
  }
  any(1, ['lamp'], .8, 1.1, 24); any(1, ['power'], .85, 1.1, 24); any(110, ['grass'], .6, 1.2, 14);
  const o = H.pts[0];
  for (let k = items.length - 1; k >= 0; k--) if (Math.hypot(items[k].x - o.x, items[k].z - o.z) < 34) items.splice(k, 1);
  // Keep a clear plot around hand-placed RPG buildings (the Adventurer Guild).
  const clear = state.rpgClear || [];
  if (clear.length) for (let k = items.length - 1; k >= 0; k--) {
    const it = items[k];
    if (clear.some(c => Math.hypot(it.x - c.x, it.z - c.z) < c.r)) items.splice(k, 1);
  }
  placeLoot(i, j, items);
  return { i, j, items };
}

// flat strip following the road, between two sideways offsets
function ribbon(from, to, y, tex, rep) {
  const pos = [], uv = [], idx = [];
  H.pts.forEach((p, i) => {
    const c = point(i * H.step);
    for (const [off, u] of [[from, 0], [to, 1]]) { pos.push(p.x - c.dz * off, y, p.z + c.dx * off); uv.push(u, i * H.step / rep) }
    if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  m.receiveShadow = true; m.frustumCulled = false;
  return m;
}
function speckle(g, w, h, base, cols, n) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.random() * cols.length | 0]; g.fillRect(Math.random() * w, Math.random() * h, 2, 3) }
}

export function bootHighway() {
  const curve = new THREE.CatmullRomCurve3(state.RT.map(([x, y]) => new THREE.Vector3((x - state.RT[0][0]) * K, 0, (y - state.RT[0][1]) * K - 32)), false, 'centripetal');
  curve.arcLengthDivisions = 3000;
  H.len = curve.getLength();
  H.pts = curve.getSpacedPoints(Math.round(H.len / H.step));
  H.step = H.len / (H.pts.length - 1);
  for (const p of H.pts) { const k = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p) }
  state.marks.push(board(.045, 'PONSARA'), board(.79, 'KHERWA'), board(.97, 'RAMPUR 100 m'));
  roadside();

  const road = canvasTex(512, 512, g => {
    speckle(g, 512, 512, '#43464c', ['#373a40', '#53565c', '#4a4d52', '#5e6066'], 16000);
    g.fillStyle = '#0002'; for (const x of [70, 180, 300, 410]) g.fillRect(x, 0, 34, 512); // tyre tracks
    g.fillStyle = '#e9e7dc'; g.fillRect(16, 0, 9, 512); g.fillRect(487, 0, 9, 512);
    g.fillStyle = '#e8b23a'; g.fillRect(246, 0, 7, 512); g.fillRect(261, 0, 7, 512);
    g.fillStyle = '#e9e7dc'; for (const x of [132, 373]) g.fillRect(x, 0, 7, 260);
  });
  const soil = () => canvasTex(128, 128, g => speckle(g, 128, 128, '#9c7a55', ['#86664a', '#b4946c', '#73603f', '#a88a62'], 1400));
  state.hwy = new THREE.Group();
  state.hwy.add(ribbon(-HALF, HALF, -.06, road, 18), ribbon(-HALF - 4, -HALF, -.1, soil(), 6), ribbon(HALF, HALF + 4, -.1, soil(), 6));
  state.hwy.visible = false;
  state.scene.add(state.hwy);
}

// landmarks from the highway (school, petrol pump, temple gate, sign boards), built only when near
export function updateMarks(f) {
  for (const m of state.marks) {
    const p = point(m.userData.f * H.len), on = Math.hypot(p.x - f.x, p.z - f.z) < 300;
    m.position.set(p.x, 0, p.z); m.rotation.y = p.yaw; showMark(m, on);
  }
}
export function hideMarks() { for (const m of state.marks) showMark(m, false) }

// full destination map, shown while sitting in the truck
export function drawMap(g, W, Hh, next) {
  const [ox, oy] = state.RT[0], sc = Math.min(W / 270, Hh / 960);
  const X = x => W / 2 + ((x / K + ox) - 285) * sc, Y = z => Hh / 2 + (((z + 32) / K + oy) - 545) * sc;
  const line = (a, b, col, w) => {
    g.strokeStyle = col; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath();
    for (let s = a; s <= b; s += 12) { const p = point(s); s === a ? g.moveTo(X(p.x), Y(p.z)) : g.lineTo(X(p.x), Y(p.z)) }
    g.stroke();
  };
  g.clearRect(0, 0, W, Hh);
  line(0, H.len, '#6f7bff', 7); if (H.at > 12) line(0, H.at, '#ffd23f', 7);
  g.font = 'bold 17px Arial'; g.textBaseline = 'middle';
  [...STOPS, { name: 'RAMPUR', f: DEST }].forEach((v, i) => {
    const p = point(v.f * H.len), x = X(p.x), y = Y(p.z), end = i === STOPS.length;
    g.fillStyle = end ? '#ff3b4f' : i < next ? '#2fd27a' : '#fff'; g.beginPath(); g.arc(x, y, end ? 9 : 7, 0, 7); g.fill();
    g.textAlign = x > W / 2 ? 'right' : 'left'; g.fillText(v.name, x + (x > W / 2 ? -13 : 13), y);
  });
  const p = point(H.at);
  g.save(); g.translate(X(p.x), Y(p.z)); g.rotate(-p.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 9); g.lineTo(-9, 9); g.closePath(); g.stroke(); g.fill(); g.restore();
}
