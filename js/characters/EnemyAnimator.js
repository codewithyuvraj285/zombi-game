// Procedural animation for every enemy rig built in EnemyRigs.js. It is a pure function of the enemy's
// simulation record `z` (written by zombieAI.js) so nothing here owns gameplay state:
//   z.state  walk | chase | down        z.ph   gait phase (advanced by the AI, faster when chasing)
//   z.spd    current move speed         z.atk  seconds left of the attack swing (0 = none)
//   z.hurtT  seconds left of the hit flinch / stagger      z.down  seconds since death
//   z.draw   archer bow draw 0..1       z.pat/patT  boss pattern ('slam' | 'charge') and its wind-up 0..1
//   z.hop    slime hop phase (1 = one full hop)

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
const KEYS = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const P = {}; for (const k of KEYS) P[k] = [0, 0, 0];
const add = (k, x, y, zz) => { const p = P[k]; p[0] += x; p[1] += y; p[2] += zz };

export const ATK_TIME = .55;

function humanoid(r, z, dt) {
  const J = r.J, kind = r.kind, gob = kind[0] === 'g' && kind !== 'garcher' ? 'g' : kind === 'garcher' ? 'a' : '';
  const isG = !!gob, heavy = kind === 'heavy' || kind === 'brute' || kind === 'zboss' || kind === 'gchief' || kind === 'gking';
  r.t += dt;
  for (const k of KEYS) { const p = P[k]; p[0] = p[1] = p[2] = 0 }
  const dead = z.state === 'down', chase = z.state === 'chase';
  const spd = z.spd || 0, amp = clamp(spd / 6, 0, 1), ph = z.ph || 0, s = Math.sin(ph), c = Math.cos(ph);
  const t = r.t, breathe = Math.sin(t * 1.7 + r.k * 3);
  const idle = 1 - amp;

  // ---- base posture ----
  if (isG) { add('Spine', .28, 0, 0); add('Chest', .12, 0, 0); add('Head', -.22, 0, 0); add('LeftUpLeg', -.22, 0, 0); add('RightUpLeg', -.22, 0, 0); add('LeftLeg', .42, 0, 0); add('RightLeg', .42, 0, 0) }
  else { // zombie hunch + head loll
    const hunch = kind === 'fast' ? .3 : heavy ? .16 : .2;
    add('Spine', hunch + (chase ? .12 : 0), 0, 0); add('Chest', .08, 0, 0); add('Head', -.1 + Math.sin(t * .8 + r.k) * .05, Math.sin(t * .5 + r.k * 2) * .35 * idle, Math.sin(t * .9 + r.k) * .18);
  }
  add('Chest', breathe * .015 * idle, 0, 0); add('Hips', 0, 0, breathe * .01 * idle);

  // ---- locomotion ----
  const A = (isG ? .62 : .42) * (.35 + .65 * amp) * (kind === 'fast' ? 1.4 : 1) * (heavy ? .8 : 1);
  const sw = s * A, kneeL = Math.max(0, c) * A * 1.6 * amp, kneeR = Math.max(0, -c) * A * 1.6 * amp;
  add('LeftUpLeg', -sw * amp, 0, 0); add('RightUpLeg', sw * amp, 0, 0); add('LeftLeg', kneeL, 0, 0); add('RightLeg', kneeR, 0, 0);
  add('Hips', 0, s * .12 * amp * (heavy ? 1.4 : 1), s * (heavy ? .11 : .05) * amp); add('Chest', 0, -s * .14 * amp, -s * .04 * amp);
  // arms
  let armBase = isG ? (chase ? -.7 : -.15) : (chase ? -1.45 : -.55 - .15 * Math.sin(t * .9 + r.k));
  if (gob === 'a') armBase = -.35;
  const swingArm = isG ? .75 * amp : .22 * amp, elbow = isG ? (chase ? -1.1 : -.5) : (chase ? -.25 : -.55);
  add('LeftArm', armBase + s * swingArm * (isG ? 1 : .6), 0, .08); add('RightArm', armBase - s * swingArm * (isG ? 1 : .6), 0, -.08);
  add('LeftForeArm', elbow, 0, 0); add('RightForeArm', elbow, 0, 0);
  if (!isG) { add('LeftHand', -.3, 0, 0); add('RightHand', -.3, 0, 0) }
  if (kind === 'mutated' || kind === 'zboss') { add('RightArm', -.25, 0, -.35); add('RightForeArm', -.3 + Math.sin(t * 3) * .08, 0, 0) }

  // ---- ranged draw (archer) ----
  if (z.draw > 0) {
    const d = z.draw;
    add('LeftArm', (-1.45 - armBase) * d, 0, 0); add('LeftForeArm', (-.1 - elbow) * d, 0, 0);
    add('RightArm', (-1.4 - armBase) * d, -.25 * d, 0); add('RightForeArm', (-2.0 - elbow) * d, 0, 0);
    add('Chest', -.1 * d, .35 * d, 0); add('Head', 0, -.35 * d, 0);
  }
  // ---- boss patterns: slam wind-up lifts both arms; charge leans in ----
  if (z.pat === 'slam' && z.patT > 0) { const p = clamp(z.patT, 0, 1); add('LeftArm', -2.5 * p - armBase * p, 0, .15); add('RightArm', -2.5 * p - armBase * p, 0, -.15); add('Spine', -.35 * p, 0, 0); add('Chest', -.2 * p, 0, 0) }
  if (z.pat === 'charge') { add('Spine', .35, 0, 0); add('Chest', .15, 0, 0); add('LeftArm', -.9, 0, .2); add('RightArm', -.9, 0, -.2) }

  // ---- attack swing ----
  if (z.atk > 0) {
    const p = 1 - z.atk / ATK_TIME, wind = sstep(0, .38, p), strike = sstep(.38, .62, p), e = Math.sin(clamp(p, 0, 1) * Math.PI);
    const up = -2.55, hit = -.35;
    const rx = (up * wind + (hit - up) * strike) - armBase * (wind * (1 - strike) + strike * .0);
    add('RightArm', rx - (isG ? 0 : 0), 0, -.12 * e); add('RightForeArm', -.4 * e, 0, 0);
    if (!isG || kind === 'gchief' || kind === 'gking') { add('LeftArm', rx, 0, .12 * e); add('LeftForeArm', -.4 * e, 0, 0) }
    add('Spine', (-.3 * wind + .6 * strike) * (1 - Math.max(0, p - .8) * 2), 0, 0); add('Chest', .12 * e, 0, 0); add('Head', .1 * e, 0, 0);
    add('Hips', 0, .12 * e * (strike > .5 ? -1 : 1), 0);
  }
  // ---- flinch / stagger ----
  if (z.hurtT > 0 && !dead) {
    const e = clamp(z.hurtT / .35, 0, 1), k = Math.sin(e * Math.PI * .9 + .2);
    add('Spine', -.42 * k, 0, .1 * k); add('Chest', -.2 * k, 0, 0); add('Head', .3 * k, 0, -.18 * k);
    add('LeftArm', .55 * k, 0, .5 * k); add('RightArm', .55 * k, 0, -.5 * k);
  }
  // ---- death: knees buckle, slump, limbs go slack ----
  let fall = 0;
  if (dead) {
    const d = z.down; fall = sstep(.05, .6, d); const buckle = sstep(0, .25, d);
    add('LeftUpLeg', -.7 * buckle, 0, .15 * fall); add('RightUpLeg', -.4 * buckle, 0, -.15 * fall); add('LeftLeg', 1.2 * buckle, 0, 0); add('RightLeg', .9 * buckle, 0, 0);
    add('LeftArm', 1.1 * fall, 0, .9 * fall); add('RightArm', .7 * fall, 0, -1.0 * fall); add('Head', .35 * fall, 0, .25 * fall);
  }
  r.root.rotation.x = -1.52 * fall;
  r.root.position.y = fall * .14 * r.k;

  // ---- plant the lower foot: hips follow the leg extension so bent knees lower the body ----
  const ext = (u, l) => r.thigh * Math.cos(P[u][0]) + r.shin * Math.cos(P[u][0] + P[l][0]);
  const low = Math.max(ext('LeftUpLeg', 'LeftLeg'), ext('RightUpLeg', 'RightLeg'));
  J.Hips.position.y = .14 + low;
  for (const k of KEYS) { const p = P[k], j = J[k]; if (j) j.rotation.set(p[0], p[1], p[2]) }
  // feet stay flat
  for (const side of ['Left', 'Right']) J[side + 'Foot'].rotation.x = -(P[side + 'UpLeg'][0] + P[side + 'Leg'][0]) * .85;
}

function slime(r, z, dt) {
  r.t += dt;
  const dead = z.state === 'down', b = r.body, big = r.S.size;
  let sy = 1, lift = 0, tilt = 0;
  if (dead) { const f = sstep(0, .4, z.down); sy = 1 - .75 * f; b.scale.set(1 + .6 * f, sy, 1 + .6 * f); b.position.y = 0; b.rotation.x = 0; return }
  const f = (z.hop || 0) % 1;
  if (f < .22) sy = 1 - .38 * sstep(0, .22, f);                                    // crouch
  else if (f < .78) { const a = (f - .22) / .56; lift = Math.sin(a * Math.PI) * 1.5 * big * .55; sy = 1 + .28 * Math.sin(a * Math.PI) } // airborne, stretched
  else sy = 1 - .4 * Math.sin(sstep(.78, 1, f) * Math.PI) * (1 - sstep(.78, 1, f) * .3);                                    // landing squash
  sy += Math.sin(r.t * 2.2) * .02;
  if (z.atk > 0) { const p = 1 - z.atk / ATK_TIME; sy *= 1 + .3 * Math.sin(p * Math.PI); tilt = .5 * Math.sin(p * Math.PI) }
  if (z.hurtT > 0) { const e = clamp(z.hurtT / .35, 0, 1); sy *= 1 - .25 * e }
  const xz = 1 / Math.sqrt(Math.max(.3, sy));
  b.scale.set(xz, sy, xz); b.position.y = lift; b.rotation.x = tilt;
}

function dog(r, z, dt) {
  r.t += dt;
  const J = r.J, dead = z.state === 'down', run = z.state === 'chase', t = (z.ph || 0), a = run ? .75 : .35;
  r.root.rotation.z = dead ? Math.min(1.5, z.down * 5) : 0;
  if (dead) return;
  [['FL', 0], ['BR', .5], ['FR', Math.PI], ['BL', Math.PI + .5]].forEach(([n, p]) => { J[n].rotation.x = Math.sin(t + p) * a; J[n + '2'].rotation.x = Math.max(0, Math.cos(t + p)) * a });
  J.head.rotation.x = z.atk > 0 ? Math.sin(r.t * 14) * .45 : Math.sin(r.t * .5) * .08 + (run ? .2 : 0);
  J.jaw.rotation.x = z.atk > 0 ? .55 + Math.sin(r.t * 20) * .2 : .05;
  J.tail.rotation.y = Math.sin(r.t * 3) * .4; J.spine.rotation.x = run ? Math.sin(t) * .07 : 0;
}

export function animateEnemy(r, z, dt) {
  if (r.type === 'humanoid') humanoid(r, z, dt);
  else if (r.type === 'slime') slime(r, z, dt);
  else dog(r, z, dt);
}
