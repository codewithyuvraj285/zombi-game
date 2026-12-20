// Headless check of wall collision: nothing thin can be walked or shot through.  Run: node tests/walls.test.mjs
import { state } from '../js/state.js';
import { openHit, rayHit } from '../js/solids.js';

let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } else console.log('ok  ', m) };
state.SOLID = { neem: .8, pine: .6, rock: 1.1, pond: 7, hay: 1.8, barrel: .8, rubble: 1.05 };
state.HW = [[-2.5, -2.2, -3.2, 3.2], [-2.5, 2.5, -3.2, -2.9], [-2.5, 2.5, 2.9, 3.2], [2.2, 2.5, -3.2, -1], [2.2, 2.5, 1, 3.2]];
const put = items => { state.OC = 64; state.ochunks = new Map([['0,0', { i: 0, j: 0, items }]]) };
const mk = (p, x, z, ry = 0, sc = 1) => ({ p, x, z, ry, sc, r: .5 });
const PAD = .48;

// the player's real movement rule (movement.js): 18 cm sub-steps, axis-separated sliding
function walk(x, z, dx, dz) {
  const dist = Math.hypot(dx, dz), steps = Math.max(1, Math.ceil(dist / .18)); let sx = x, sz = z;
  for (let q = 1; q <= steps; q++) { const cx = x + dx * q / steps, cz = z + dz * q / steps; if (!openHit(cx, sz, PAD)) sx = cx; if (!openHit(sx, cz, PAD)) sz = cz }
  return [sx, sz];
}
// A wall at (30,30) rotated; try to cross its centre line from random places at sprint speed with lag-spike frames (dt = .1)
function crossTest(name, item, halfLen, n = 4000, longX = false) {
  put([item]); const c = Math.cos(item.ry), s = Math.sin(item.ry), LX = [c, -s], LZ = [s, c], u = longX ? LX : LZ, nrm = longX ? LZ : LX; // u = along the object's long side, nrm = across it
  let crossed = 0, rnd = 12345; const R = () => (rnd = (Math.imul(rnd, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let k = 0; k < n; k++) {
    const along = (R() * 2 - 1) * (halfLen * item.sc - 1.2), // start well inside the length: walking round a tip is legitimate
       side = (R() < .5 ? -1 : 1) * (1.5 + R() * 3), a = (R() - .5) * 2.4; // approach angle +-70 deg from the normal
    let x = item.x + u[0] * along + nrm[0] * side, z = item.z + u[1] * along + nrm[1] * side;
    if (openHit(x, z, PAD)) continue; const x0s = x, z0s = z;
    const dirx = -Math.sign(side) * nrm[0], dirz = -Math.sign(side) * nrm[1], ca = Math.cos(a), sa = Math.sin(a);
    const mx = (dirx * ca - dirz * sa) * 11, mz = (dirx * sa + dirz * ca) * 11;
    for (let f = 0; f < 40; f++) [x, z] = walk(x, z, mx * .1, mz * .1);
    const sd = (x - item.x) * nrm[0] + (z - item.z) * nrm[1], al = (x - item.x) * u[0] + (z - item.z) * u[1];
    if (Math.sign(sd) !== Math.sign(side) && Math.abs(al) < halfLen * item.sc - .3) { crossed++; if (process.env.DBG && crossed < 3) console.log('   leak', name, { along: +along.toFixed(2), side: +side.toFixed(2), a: +a.toFixed(2), start: [x0s, z0s].map(v => +v.toFixed(2)), end: [+x.toFixed(2), +z.toFixed(2)], sd: +sd.toFixed(2), al: +al.toFixed(2) }) } // sliding round an end is allowed;
  }
  ok(crossed === 0, name + ': ' + n + ' sprints at lag-spike speed, ' + crossed + ' got through');
}
crossTest('thin wall (7 m)', mk('wall', 30, 30, .7), 3.5);
crossTest('wall rotated, scaled x1.3', mk('wall', 30, 30, 2.2, 1.3), 3.5);
crossTest('road barrier', mk('barrier', 30, 30, 1.9), 2.5, 4000, true);
crossTest('fence', mk('fence', 30, 30, 4.1), 3.1);
crossTest('fallen log', mk('log', 30, 30, 5.5), 2);
crossTest('wreck', mk('wreck', 30, 30, .3), 2.4, 4000, true);

// the ends of a long wall used to be open (circle of 1.6 around a 7 m wall)
put([mk('wall', 30, 30, 0)]);
ok(openHit(30, 33.2, PAD) && openHit(30, 26.8, PAD) && openHit(30.3, 33.6, PAD), 'both ends of a 7 m wall are solid');
ok(!openHit(30, 35, PAD) && !openHit(32, 30, PAD), 'open ground beside / beyond the wall is free');
// ruin: walls solid, inside walkable
put([mk('ruin', 30, 30, 0)]);
ok(openHit(27.65, 30, PAD) && openHit(32.35, 31, PAD), 'ruin side walls solid');
ok(!openHit(30, 30, PAD) && !openHit(30, 28, PAD), 'you can walk inside a ruin');

// house: walls solid, doorway open
put([mk('e0', 50, 50, 0, 1.7)]);
ok(openHit(50 - 2.35 * 1.7, 50, PAD) && openHit(50, 50 + 3.05 * 1.7, PAD) && openHit(50, 50 - 3.05 * 1.7, PAD), 'house back and side walls solid');
ok(!openHit(50 + 2.35 * 1.7, 50, PAD), 'house doorway is open');

// bullets: sampled every 12 cm now, a 25 cm wall always stops them
function bulletTest(name, item, halfLen, n = 3000, longX = false) {
  put([item]); const c = Math.cos(item.ry), s = Math.sin(item.ry), LX = [c, -s], LZ = [s, c], u = longX ? LX : LZ, nrm = longX ? LZ : LX; let leaked = 0, rnd = 777; const R = () => (rnd = (Math.imul(rnd, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let k = 0; k < n; k++) {
    const al0 = (R() * 2 - 1) * halfLen * item.sc * .9, al1 = (R() * 2 - 1) * halfLen * item.sc * .9, d0 = 5 + R() * 40, d1 = 5 + R() * 40;
    const x0 = item.x + u[0] * al0 - nrm[0] * d0, z0 = item.z + u[1] * al0 - nrm[1] * d0, x1 = item.x + u[0] * al1 + nrm[0] * d1, z1 = item.z + u[1] * al1 + nrm[1] * d1;
    if (rayHit(x0, z0, x1, z1) >= 1) leaked++;
  }
  ok(leaked === 0, name + ': ' + n + ' shots across it, ' + leaked + ' passed through');
}
bulletTest('thin wall', mk('wall', 30, 30, .7), 3.5);
bulletTest('barrier', mk('barrier', 30, 30, 1.9), 2.5, 3000, true);
bulletTest('fence', mk('fence', 30, 30, 4.1), 3.1);
put([mk('e0', 50, 50, .4, 1.7)]);
let leaked = 0; { const c = Math.cos(.4), s = Math.sin(.4); for (let k = 0; k < 400; k++) { const z = (k / 399 * 2 - 1) * 4; // lateral line across the BACK wall (x = -2.35 local)
  const lx0 = -30, lx1 = 10, lz = z; const w = (lx, lz) => [50 + (lx * c + lz * s) * 1.7, 50 + (-lx * s + lz * c) * 1.7];
  const [a, b] = w(lx0 / 1.7, lz / 1.7), [e, f] = w(lx1 / 1.7, lz / 1.7); if (Math.abs(lz / 1.7) < 3 && rayHit(a, b, e, f) >= 1) leaked++ } }
ok(leaked === 0, 'bullets cannot pass through the back wall of a house (' + leaked + ' leaks)');
put([]); ok(rayHit(0, 0, 50, 0) === 1, 'empty field: bullets fly the full distance');

console.log(fails ? '\n' + fails + ' FAILED' : '\nwalls: all checks passed'); process.exit(fails ? 1 : 0);
