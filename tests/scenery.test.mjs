// Headless check of Part 3 scenery helpers. Run: node tests/scenery.test.mjs
import { mountainMeshData, mountainRange, tint } from '../js/scenery.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } else console.log('ok  ', m) };

const M = mountainMeshData(0, -500, 50, 35, 100, -7, 123);
const tris = M.pos.length / 9;
ok(tris > 40 && tris < 90, 'one mountain is low-poly (' + tris + ' triangles)');
ok(M.pos.every(Number.isFinite) && M.col.every(Number.isFinite), 'no NaN in positions or colours');
ok(M.col.every(v => v >= 0 && v <= 1), 'vertex colours stay in 0..1');
let top = -1e9, bot = 1e9; for (let i = 1; i < M.pos.length; i += 3) { top = Math.max(top, M.pos[i]); bot = Math.min(bot, M.pos[i]) }
ok(top > 60 && top <= 100.01, 'summit height is ' + top.toFixed(1) + ' (target 100)');
ok(bot >= -7.001, 'nothing goes below the base');
let up = 0; for (let t = 0; t < tris; t++) { const P = i => [M.pos[t * 9 + i * 3], M.pos[t * 9 + i * 3 + 1], M.pos[t * 9 + i * 3 + 2]], a = P(0), b = P(1), c = P(2); const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (ny >= 0) up++ }
ok(up / tris > .9, 'faces point up/outward (' + (up / tris * 100).toFixed(0) + '%)');
const A = mountainMeshData(0, 0, 50, 35, 100, -7, 9), B = mountainMeshData(0, 0, 50, 35, 100, -7, 9);
ok(A.pos.every((v, i) => v === B.pos[i]), 'same seed gives the same mountain');
const snowTall = mountainMeshData(0, 0, 50, 35, 140, -7, 5), noSnow = mountainMeshData(0, 0, 50, 35, 70, -7, 5);
const bright = m => { let s = 0; for (let i = 0; i < m.col.length; i++) s += m.col[i]; return s / m.col.length };
ok(bright(snowTall) > bright(noSnow), 'tall back range has snow caps (brighter than the low range)');
let total = 0; for (const [z, t, n, s] of [[-455, 76, 26, 941], [-525, 112, 22, 1731], [-635, 148, 18, 2881]]) total += mountainRange(z, t, n, s).pos.length / 9;
ok(total < 7000, 'three mountain layers cost ' + total + ' triangles (budget 7000 for a 4 GB phone)');

const names = ['neem', 'mango', 'palm', 'pine', 'bush', 'grass', 'e0', 'e5', 'h2', 'rock'];
let lo = 9, hi = 0, flat = true;
for (const n of names) for (let k = 0; k < 2000; k++) { const t = tint(n, k / 2000); for (const v of t) { lo = Math.min(lo, v); hi = Math.max(hi, v) } }
ok(lo > .7 && hi < 1.3, 'tints stay subtle (' + lo.toFixed(2) + '..' + hi.toFixed(2) + ')');
for (const n of ['pole', 'wall', 'temple', 'wreck', 'mound', 'pond']) { const t = tint(n, .37); if (t[0] !== 1 || t[1] !== 1 || t[2] !== 1) flat = false }
ok(flat, 'poles, walls, temple, wreck, hills and ponds are never tinted');
const a = tint('neem', .31), b = tint('neem', .31); ok(a.every((v, i) => v === b[i]), 'tint is stable for the same item (no flicker when chunks refill)');
const spread = new Set(Array.from({ length: 50 }, (_, k) => tint('neem', k / 50)[1].toFixed(2))).size; ok(spread > 15, 'trees get ' + spread + ' different shades');
console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASSED'); process.exit(fails ? 1 : 0);
