// Headless check of the terrain: mesh and collision agree, hills are climbable, nothing sinks.
// Run: node tests/terrain.test.mjs
import { state } from '../js/state.js';
import { HILL_H, FEET_LIFT, HILL_SINK, hillF, hillMeshData, rebuildHills, heightAt, slopeAlong, vehiclePose } from '../js/terrain.js';

let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } else console.log('ok  ', m) };

// --- 1. mesh sanity: every triangle faces up, smooth normals unit length
const M = hillMeshData(), n = M.pos.length / 9;
let down = 0, maxSlopeN = 0;
for (let t = 0; t < n; t++) {
  const P = i => [M.pos[t * 9 + i * 3], M.pos[t * 9 + i * 3 + 1], M.pos[t * 9 + i * 3 + 2]];
  const a = P(0), b = P(1), c = P(2), e1 = b.map((v, k) => v - a[k]), e2 = c.map((v, k) => v - a[k]);
  const ny = e1[2] * e2[0] - e1[0] * e2[2];
  if (ny < -1e-9) down++;
}
ok(down === 0, 'all ' + n + ' triangles face upward (' + down + ' face down)');
for (let i = 0; i < M.nrm.length; i += 3) maxSlopeN = Math.max(maxSlopeN, Math.hypot(M.nrm[i], M.nrm[i + 2]) / M.nrm[i + 1]);
console.log('     steepest slope on the hill: ' + maxSlopeN.toFixed(2) + ' (' + (Math.atan(maxSlopeN) * 180 / Math.PI).toFixed(0) + ' deg)');
ok(maxSlopeN < .9, 'hill is climbable everywhere (slope < 0.9 ~ 42 deg)');

// --- 2. a hill placed in the world with rotation + scale; mesh surface == heightAt
const SC = 2.1, RY = 1.1, X = 300, Z = -150;
state.openOn = true; state.inDungeon = false;
state.ochunks = new Map([['4,-3', { i: 4, j: -3, items: [{ p: 'mound', x: X, z: Z, sc: SC, ry: RY, r: .5 }] }]]);
rebuildHills();
const co = Math.cos(RY), si = Math.sin(RY);
let worst = 0, checked = 0, bad = 0;
for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { // vertices
  const lx = M.pos[t * 9 + k * 3], ly = M.pos[t * 9 + k * 3 + 1], lz = M.pos[t * 9 + k * 3 + 2];
  const wx = (lx * co + lz * si) * SC + X, wz = (-lx * si + lz * co) * SC + Z, wy = ly * SC;
  const h = heightAt(wx, wz), want = Math.max(0, wy + FEET_LIFT);
  worst = Math.max(worst, Math.abs(h - want)); checked++; if (Math.abs(h - want) > 1e-6) bad++;
}
ok(bad === 0, 'collision height equals drawn surface at all ' + checked + ' mesh vertices (worst diff ' + worst.toExponential(1) + ')');
// between vertices the triangle is flat, the analytic surface curves: error must be tiny
let worstMid = 0;
for (let t = 0; t < n; t += 7) {
  const V = k => [M.pos[t * 9 + k * 3], M.pos[t * 9 + k * 3 + 1], M.pos[t * 9 + k * 3 + 2]];
  const a = V(0), b = V(1), c = V(2), m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
  const wx = (m[0] * co + m[2] * si) * SC + X, wz = (-m[0] * si + m[2] * co) * SC + Z;
  const draw = Math.max(0, m[1] * SC + FEET_LIFT), h = heightAt(wx, wz);
  worstMid = Math.max(worstMid, Math.abs(h - draw));
}
ok(worstMid < .12, 'mid-triangle gap between boots and drawn surface < 12 cm (worst ' + (worstMid * 100).toFixed(1) + ' cm)');

// --- 3. walk straight over the summit: height continuous (no teleports), reaches the top, comes back down to 0
const top = SC * (HILL_H - HILL_SINK) + FEET_LIFT;
let prev = heightAt(X - 40, Z), maxJump = 0, peak = 0; const dx = 1, step = .1;
for (let s = -40; s <= 40; s += step) { const h = heightAt(X + s * dx, Z); maxJump = Math.max(maxJump, Math.abs(h - prev)); prev = h; peak = Math.max(peak, h) }
ok(maxJump < step * 1.2, 'ground never jumps while walking (largest step ' + maxJump.toFixed(3) + ' m per 10 cm)');
ok(peak > top * .8, 'summit is reachable: peak ' + peak.toFixed(2) + ' m of ' + top.toFixed(2) + ' m');
ok(heightAt(X + 60, Z) === 0 && heightAt(X, Z + 80) === 0, 'flat ground outside the hill is exactly 0');

// --- 4. simulate the real walkStep grounding rule while sprinting up and over the hill
const G = 26; let y = 0, vy = 0, grounded = true, minAbove = 1e9, airFrames = 0;
for (let f = 0, x = X - 40; x < X + 40; f++, x += 11 / 60) {
  const g = heightAt(x, Z);
  if (grounded && vy <= 0 && y - g < .6) { y = g; vy = 0 }
  else { vy -= G / 60; y += vy / 60; if (y <= g) { y = g; vy = 0; grounded = true } else grounded = false }
  if (!grounded) airFrames++;
  minAbove = Math.min(minAbove, y - g);
}
ok(minAbove > -1e-9, 'sprinting over the hill never puts the boots below the surface (min ' + minAbove.toFixed(4) + ')');
ok(airFrames < 12, 'sprint over the crest keeps contact with the ground (' + airFrames + ' airborne frames)');

// --- 5. rotation/scale of a second overlapping hill: union = max, vehicles pitch up the slope
state.ochunks.get('4,-3').items.push({ p: 'mound', x: X + 12, z: Z + 5, sc: 1.5, ry: 4, r: .2 }); rebuildHills();
let hMax = 0; for (let a = 0; a < 6.3; a += .3) for (let r = 0; r < 25; r += 1) hMax = Math.max(hMax, heightAt(X + 6 + Math.cos(a) * r, Z + 2 + Math.sin(a) * r));
ok(hMax >= top - .01, 'overlapping hills: surface is the higher of the two');
const vp = vehiclePose(X - 14, Z, Math.PI / 2, 5); // heading toward -x? forward = (-sin yaw, -cos yaw) = (-1,0): drives AWAY from the hill
const vq = vehiclePose(X - 14, Z, -Math.PI / 2, 5); // forward = (+1,0): drives up the hill
ok(vq.pitch < 0 && vp.pitch > 0, 'vehicle nose rises going up (' + vq.pitch.toFixed(2) + ') and dips going down (' + vp.pitch.toFixed(2) + ')');

// --- 6. other modes are untouched
state.openOn = false; ok(heightAt(X, Z) === 0, 'highway / garage mode: height is always 0');
state.openOn = true; state.inDungeon = true; ok(heightAt(X, Z) === 0, 'dungeon: height is always 0');

console.log(fails ? '\n' + fails + ' FAILED' : '\nterrain: all checks passed'); process.exit(fails ? 1 : 0);
