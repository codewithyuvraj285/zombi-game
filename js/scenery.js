// Phase 8 - Part 3: pure scenery helpers (no three.js import, so they are unit-tested headlessly: tests/scenery.test.mjs).
//  - mountainMeshData: one low-poly, flat-shaded mountain with sub-peaks, tree-line / rock / snow colours and sun-side shading
//  - tint: tiny per-instance colour variation so repeated trees / houses / grass do not look like copies

// deterministic PRNG so every mountain layer looks the same on each run
export function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 } }

const SUN = (() => { const v = [-.55, .7, .45], l = Math.hypot(...v); return v.map(a => a / l) })();
const FOREST = [.34, .47, .42], ROCK = [.52, .53, .57], DARK = [.40, .42, .48], SNOW = [.94, .96, 1];
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) };

// A mountain centred at (cx, cz): base half-width w, base depth d, summit height h, sunk to y = base.
// Triangles are non-indexed with ONE colour per face (flat shaded), counter-clockwise seen from outside.
export function mountainMeshData(cx, cz, w, d, h, base, seed, rings = 4, segs = 9) {
  const r = rng(seed), ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const sub = [[0, 0, 1]]; // sub-peaks: [dx, dz (fractions of w,d), height factor]
  for (let k = 0; k < 2; k++) sub.push([(r() - .5) * 1.1, (r() - .5) * .8, .45 + r() * .3]);
  const snow = h >= 105; // snow only on the tall back range
  const vt = (i, j) => {
    const th = (j % segs) / segs * Math.PI * 2, u = i / rings;
    const rad = 1 + .22 * Math.sin(3 * th + ph[0]) + .12 * Math.sin(5 * th + ph[1]);
    const x = cx + Math.cos(th) * w * rad * u, z = cz + Math.sin(th) * d * rad * u;
    // height: tallest of the cone profiles of the main peak and sub-peaks, plus a ridge ripple
    let y = 0;
    for (const [sx, sz, sh] of sub) {
      const dx = (x - cx) / w - sx, dz = (z - cz) / d - sz, q = Math.min(1, Math.hypot(dx, dz) / (sh > .99 ? 1 : .6));
      y = Math.max(y, sh * Math.pow(1 - q, 1.25));
    }
    y = Math.min(1, y * (1 + .12 * Math.sin(7 * th + ph[2]) * (1 - u)));
    return [x, base + y * (h - base), z];
  };
  const pos = [], col = [];
  const tri = (a, b, c) => {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
    if (n[1] < 0 && (a[1] + b[1] + c[1]) / 3 < base + 1) return; // skip degenerate underside
    const f = ((a[1] + b[1] + c[1]) / 3 - base) / (h - base), lit = .72 + .38 * Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]);
    let c0 = mixc(FOREST, ROCK, sm(.18, .5, f)); c0 = mixc(c0, DARK, sm(.35, .8, f) * .25 * (1 - n[1]));
    if (snow) c0 = mixc(c0, SNOW, sm(.7, .86, f) * (.55 + .45 * n[1]));
    for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); col.push(Math.min(1, c0[0] * lit), Math.min(1, c0[1] * lit), Math.min(1, c0[2] * lit)) }
  };
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = vt(i, j), b = vt(i + 1, j), c = vt(i + 1, j + 1), e = vt(i, j + 1);
    // wound so the normal points outward / up
    tri(a, c, b); if (i > 0) tri(a, e, c);
  }
  return { pos: new Float32Array(pos), col: new Float32Array(col) };
}

// A whole range: n mountains across x in [-600, 600] at depth z; returns merged arrays.
export function mountainRange(z, top, n, seed) {
  const r = rng(seed), P = [], C = [];
  for (let i = 0; i < n; i++) {
    const x = -600 + r() * 1200, w = 30 + r() * 60, d = 24 + r() * 40, h = top * (.4 + r() * .6);
    const m = mountainMeshData(x, z + (r() - .5) * 22, w, d, h, -7, (seed ^ (i * 2654435761)) >>> 0);
    for (let k = 0; k < m.pos.length; k++) { P.push(m.pos[k]); C.push(m.col[k]) }
  }
  return { pos: new Float32Array(P), col: new Float32Array(C) };
}

// Per-instance colour multiplier for a repeated prop; r is the item's stable random number in [0,1).
export function tint(proto, r, out = [1, 1, 1]) {
  const k = proto === 'neem' || proto === 'mango' || proto === 'palm' || proto === 'banyan' || proto === 'pine' || proto === 'bush' ? 'tree'
    : proto === 'grass' ? 'grass' : /^e\d$/.test(proto) || /^[hs]\d$/.test(proto) ? 'house' : proto === 'rock' || proto === 'rubble' ? 'rock' : '';
  if (!k) { out[0] = out[1] = out[2] = 1; return out }
  const a = (r * 7.31) % 1, b = (r * 13.17) % 1;       // two independent-looking values from one stable number
  if (k === 'tree') { const g = .86 + .26 * a, w = (b - .5) * .16; out[0] = g + w; out[1] = g + .04; out[2] = g - w * .8 }
  else if (k === 'grass') { const g = .85 + .3 * a, w = (b - .5) * .2; out[0] = g + w; out[1] = g; out[2] = g - w }
  else if (k === 'house') { const g = .88 + .16 * a, w = (b - .5) * .08; out[0] = g + w; out[1] = g; out[2] = g - w }
  else { const g = .85 + .25 * a; out[0] = out[1] = out[2] = g }
  return out;
}
