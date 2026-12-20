// Terrain height for the open world.
//
// ONE analytic hill function drives BOTH the hill mesh (world.js -> hillMesh) and every
// collision / grounding query (heightAt). Because the picture and the physics share the same
// formula, the player's boots can never sink into a hill or float above it.
//
// Pure math: no three.js import, so it can be unit-tested headlessly (tests/terrain.test.mjs).
import { state } from './state.js';

export const HILL_R0 = 9;      // base radius of a hill in local units (scaled by the item's `sc`)
export const HILL_H = 3.3;     // summit height in local units
export const HILL_SINK = .25;  // mesh is sunk this far (local) so its rim hides below the ground plane
export const FEET_LIFT = .18;  // boots stand this far above the drawn surface (same as flat ground, which is drawn at -.18)
const MAX_R = HILL_R0 * 1.3;   // widest reach of the irregular outline (local)

// outline radius at angle th: not a perfect circle, so hills look like natural ridges
export const hillRadius = th => HILL_R0 * (1 + .16 * Math.sin(2 * th + .7) + .1 * Math.sin(3 * th + 2.1));

// height of the hill surface at local (lx,lz); 0 outside the outline
export function hillF(lx, lz) {
  const d = Math.hypot(lx, lz), R = hillRadius(Math.atan2(lz, lx)), u = d / R;
  if (u >= 1) return 0;
  const t = 1 - u * u;
  return HILL_H * t * t * (1 + .035 * Math.sin(lx * .6 + 1) * Math.cos(lz * .5));
}

// ---- spatial index: hills filed by the 64 m chunk cells their footprint touches ----
const CELL = 64;
let grid = new Map();
const ck = (i, j) => (i + 32768) * 65536 + (j + 32768);

// Call whenever the set of loaded chunks changes.
export function rebuildHills() {
  grid = new Map();
  if (!state.ochunks) return;
  for (const c of state.ochunks.values()) {
    for (const it of c.items) {
      if (it.p !== 'mound') continue;
      const r = MAX_R * it.sc, m = { x: it.x, z: it.z, sc: it.sc, co: Math.cos(it.ry), si: Math.sin(it.ry), r2: r * r };
      for (let i = Math.floor((it.x - r) / CELL); i <= Math.floor((it.x + r) / CELL); i++)
        for (let j = Math.floor((it.z - r) / CELL); j <= Math.floor((it.z + r) / CELL); j++) {
          const k = ck(i, j), a = grid.get(k); if (a) a.push(m); else grid.set(k, [m]);
        }
    }
  }
}

// Walkable ground height at world (x,z). 0 on flat land, in the dungeon and in the highway mode.
export function heightAt(x, z) {
  if (!state.openOn || state.inDungeon) return 0;
  const list = grid.get(ck(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!list) return 0;
  let h = 0;
  for (let n = 0; n < list.length; n++) {
    const m = list[n], dx = x - m.x, dz = z - m.z;
    if (dx * dx + dz * dz >= m.r2) continue;
    const lx = (dx * m.co - dz * m.si) / m.sc, lz = (dx * m.si + dz * m.co) / m.sc;
    const f = hillF(lx, lz); if (f <= 0) continue;
    const y = m.sc * (f - HILL_SINK) + FEET_LIFT;
    if (y > h) h = y;
  }
  return h;
}

// rise over run in the direction (dx,dz) (unit vector) from (x,z)
export function slopeAlong(x, z, dx, dz, step = .9) { return (heightAt(x + dx * step, z + dz * step) - heightAt(x, z)) / step }

// Pose for a vehicle: ride height + nose pitch (radians, negative = nose up, three.js rotation.x convention)
// Samples the surface under the front, middle and rear of the hull.
export function vehiclePose(x, z, yaw, half) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const hf = heightAt(x + fx * half, z + fz * half), hb = heightAt(x - fx * half, z - fz * half), hc = heightAt(x, z);
  return { y: Math.max((hf + hb) / 2, hc), pitch: -Math.atan2(hf - hb, half * 2) };
}

// Mesh data for one hill (non-indexed triangles, smooth analytic normals, height/slope vertex colours).
// Local space: centre at the origin, y = hillF - HILL_SINK.
export function hillMeshData(rings = 16, segs = 40) {
  const pos = [], nrm = [], col = [], uv = [];
  const grass = [[.34, .41, .18], [.40, .49, .21]], rock = [.47, .46, .42], e = .04;
  const vtx = (i, j) => {
    const th = (j % segs) / segs * Math.PI * 2, u = i / rings, r = hillRadius(th) * u, lx = Math.cos(th) * r, lz = Math.sin(th) * r, f = hillF(lx, lz);
    const gx = (hillF(lx + e, lz) - hillF(lx - e, lz)) / (2 * e), gz = (hillF(lx, lz + e) - hillF(lx, lz - e)) / (2 * e), nl = Math.hypot(gx, 1, gz);
    const slope = Math.hypot(gx, gz), ff = f / HILL_H;
    const rk = Math.min(1, Math.max(0, (slope - .32) / .3)) * .75 + Math.min(1, Math.max(0, (ff - .72) / .25)) * .5; // rock on steep faces and the summit
    const n = Math.sin(lx * 3.1) * Math.cos(lz * 2.7) * .06, g0 = grass[0], g1 = grass[1], rr = Math.min(1, rk);
    const c = [0, 1, 2].map(k => (g0[k] + (g1[k] - g0[k]) * ff) * (1 - rr) + rock[k] * rr).map(v => Math.max(0, v * (1 + n)));
    return { p: [lx, f - HILL_SINK, lz], n: [-gx / nl, 1 / nl, -gz / nl], c };
  };
  const push = v => { pos.push(...v.p); nrm.push(...v.n); col.push(...v.c); uv.push(.125, .875) };
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = vtx(i, j), b = vtx(i + 1, j), c = vtx(i + 1, j + 1), d = vtx(i, j + 1);
    // counter-clockwise seen from above (+y)
    push(a); push(c); push(b);
    if (i > 0) { push(a); push(d); push(c) }
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), col: new Float32Array(col), uv: new Float32Array(uv) };
}
