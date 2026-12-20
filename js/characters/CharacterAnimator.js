// Time-based procedural animator for the articulated player rig (see ProceduralPlayer.js).
// Everything is driven by delta time and blended through continuous weights, so states never
// pop: idle <-> walk <-> run <-> sprint is a continuous function of speed, and air / land /
// crawl / death are cross-faded layers on top. Joint rotations are written as absolute values every
// frame, so nothing accumulates (the game's arm IK is applied afterwards by animation.js).
//
// Conventions (character faces +Z, limbs hang along -Y):
//   rotation.x  > 0 : spine/head pitch FORWARD; hanging limbs (arms/legs) swing BACKWARD
//   rotation.x  < 0 : hanging limbs swing FORWARD
//   shoulder.z = side * a : arm opens outward by a radians (side = +1 left, -1 right)
import * as THREE from 'three';
import { DIMS } from './ProceduralPlayer.js';

const KEYS = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
const damp = (cur, tgt, rate, dt) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));

// speed (world units / s) -> locomotion shape. 4.5 = walk, 8 = run, 11 = sprint in the game.
const TABLE = [
  //  speed  A(hip swing) K(knee)  arm   elbow lean  twist
  [0, 0, 0, 0, 0, 0, 0],
  [1.5, .2, .35, .18, .2, .01, .03],
  [4.5, .46, .85, .55, .4, .05, .09],
  [8, .78, 1.3, 1.0, 1.25, .17, .17],
  [11, .95, 1.55, 1.2, 1.6, .3, .2],
  [14, 1.05, 1.65, 1.3, 1.7, .34, .22],
];
const SHAPE = { A: 0, K: 0, arm: 0, elb: 0, lean: 0, twist: 0 };
function shapeAt(sp) {
  let i = 1; while (i < TABLE.length - 1 && sp > TABLE[i][0]) i++;
  const a = TABLE[i - 1], b = TABLE[i], t = clamp((sp - a[0]) / (b[0] - a[0]), 0, 1);
  const f = j => a[j] + (b[j] - a[j]) * t;
  SHAPE.A = f(1); SHAPE.K = f(2); SHAPE.arm = f(3); SHAPE.elb = f(4); SHAPE.lean = f(5); SHAPE.twist = f(6); return SHAPE;
}

// near-triangular swing (smooth at the turn-arounds): the stance foot then travels backwards at an almost
// constant speed relative to the body, which is what keeps the planted boot from sliding on the ground.
const TRI = .92, TRI_N = Math.asin(TRI);
const tri = x => Math.asin(TRI * Math.sin(x)) / TRI_N;

const _v = new THREE.Vector3();

export class PlayerAnimator {
  constructor(rig, pivot) {
    this.rig = rig; this.J = rig.J; this.pivot = pivot || rig.root.parent;
    this.P = {}; for (const k of KEYS) this.P[k] = [0, 0, 0];
    this.t = Math.random() * 10; this.phase = 0; this.sp = 0;
    this.air = 0; this.crawlW = 0; this.crawlT = 0; this.armedW = 0;
    this.landT = 0; this.landAmt = 0; this.wasGrounded = true; this.lastVy = 0;
    this.hurtT = 0; this.lastHp = null; this.deadT = 0; this.worldScale = 1.85 * rig.scale;
    this.pivotY = 0; this.soles = ['LeftBall', 'LeftHeel', 'RightBall', 'RightHeel'].map(n => rig.J[n]);
    this.legLen = (DIMS.thigh + DIMS.shin);
    this.state = 'idle';
  }

  // I = { speed, vy, grounded, crawl, armed, recoil, reloadP(-1 = none), meleeP(-1 = none), hp }
  update(dt, I) {
    dt = clamp(dt, 0, .1); const P = this.P, J = this.J;
    for (const k of KEYS) { const p = P[k]; p[0] = p[1] = p[2] = 0 }
    const mix = (k, x, y, z, w) => { const p = P[k]; p[0] += (x - p[0]) * w; p[1] += (y - p[1]) * w; p[2] += (z - p[2]) * w };
    const add = (k, x, y, z) => { const p = P[k]; p[0] += x; p[1] += y; p[2] += z };
    this.t += dt;

    // ---------- state tracking ----------
    const dead = I.hp != null && I.hp <= 0, grounded = I.grounded !== false;
    if (this.lastHp != null && I.hp != null && I.hp < this.lastHp - .01 && !dead) this.hurtT = .42;
    this.lastHp = I.hp; this.hurtT = Math.max(0, this.hurtT - dt);
    if (dead) this.deadT += dt; else this.deadT = 0;
    if (grounded && !this.wasGrounded) { this.landAmt = clamp(-this.lastVy / 13, .3, 1); this.landT = .3 }
    this.wasGrounded = grounded; this.lastVy = I.vy || 0; this.landT = Math.max(0, this.landT - dt);
    this.sp = damp(this.sp, Math.max(0, I.speed || 0), 14, dt);
    this.air = damp(this.air, grounded ? 0 : 1, grounded ? 16 : 20, dt);
    this.crawlW = damp(this.crawlW, I.crawl && !dead ? 1 : 0, 7, dt);
    this.armedW = damp(this.armedW, I.armed ? 1 : 0, 9, dt);
    const sp = this.sp, S = shapeAt(sp), t = this.t;

    // ---------- locomotion phase: advances by distance travelled so feet do not slide ----------
    const Aeff = Math.max(.3, S.A), stride = Math.max(.6, 1.2 * 4 * this.legLen * this.worldScale * Math.sin(Aeff));
    if (sp > .15) this.phase += (Math.PI * 2) * sp * dt / stride;
    const ph = this.phase, sL = tri(ph), sR = -sL;
    const wIdle = 1 - sstep(.1, 1.6, sp);

    // ---------- idle (breathing, weight shift, glances) ----------
    const br = Math.sin(t * 1.9), sway = Math.sin(t * .55), look = Math.sin(t * .37) * Math.max(0, Math.sin(t * .13)) * .35;
    P.Chest[0] += br * .014 * wIdle; P.Spine[0] += .01 * wIdle; P.Head[0] += -br * .008 * wIdle; P.Head[1] += look * wIdle;
    P.Hips[2] += sway * .018 * wIdle; P.Spine[2] += -sway * .012 * wIdle; P.Chest[1] += Math.sin(t * .4) * .015 * wIdle;
    for (const [side, s] of [['Left', 1], ['Right', -1]]) {
      add(side + 'Arm', (-.03 + br * .012) * wIdle, 0, s * (.07 + br * .01) * wIdle);
      add(side + 'ForeArm', -.14 * wIdle, 0, 0); add(side + 'Hand', -.1 * wIdle, 0, 0);
      add(side + 'UpLeg', -.02 * wIdle, 0, s * .03 * wIdle); add(side + 'Leg', .05 * wIdle, 0, 0);
    }
    P.LeftUpLeg[0] += sway * .02 * wIdle; P.RightUpLeg[0] -= sway * .02 * wIdle;

    // ---------- walk / run / sprint (continuous in speed) ----------
    const wl = 1 - wIdle, lean = S.lean;
    add('Spine', lean * .55, S.twist * .45 * sL, -sL * .03 * wl); add('Chest', lean * .45, -S.twist * .9 * sL, 0);
    add('Hips', 0, S.twist * .5 * sL, sL * .04 * wl);
    add('Head', -lean * .85, S.twist * .45 * sL, sL * .02 * wl);
    const legs = [['Left', sL, 1], ['Right', sR, -1]];
    for (const [side, s, side1] of legs) {
      const hx = -(S.A * s);                                                 // thigh swing (negative = forward)
      const kn = S.K * Math.pow(Math.max(0, Math.cos(ph + (side === 'Left' ? 0 : Math.PI) + .35)), 1.1) + (.05 + S.K * .1) * wl;
      add(side + 'UpLeg', hx, 0, side1 * .02 * wl); add(side + 'Leg', kn, 0, 0);
      add(side + 'Foot', Math.max(0, -s) * .5 * S.A * wl, 0, 0); // toe-off push (plantar flex) as the leg trails
    }
    for (const [side, s, side1] of [['Left', sR, 1], ['Right', sL, -1]]) { // arms swing against the legs
      add(side + 'Arm', -S.arm * s, 0, side1 * (.05 + S.arm * .08) * wl);
      add(side + 'ForeArm', -(S.elb * (.55 + .45 * s) + .08) * wl, 0, 0);
      add(side + 'Hand', -.1 * wl, 0, 0);
    }
    // the arm opposite to the forward leg swings forward (shoulder.x negative)

    // ---------- air: tucked while rising, reaching while falling ----------
    if (this.air > .01) {
      const rise = clamp((I.vy || 0) / 9, -1, 1), r = .5 + .5 * rise, w = this.air;
      const tk = (a, b) => a * r + b * (1 - r);
      mix('LeftUpLeg', tk(-.75, -.35), 0, .08, w); mix('RightUpLeg', tk(-.25, -.05), 0, -.08, w);
      mix('LeftLeg', tk(1.2, .4), 0, 0, w); mix('RightLeg', tk(.8, .2), 0, 0, w);
      for (const [side, s] of [['Left', 1], ['Right', -1]]) {
        mix(side + 'Arm', tk(-1.3, -.5), 0, s * tk(.35, .9), w); mix(side + 'ForeArm', tk(-.7, -.25), 0, 0, w);
      }
      mix('Spine', tk(.12, .02), 0, 0, w * .6); mix('Chest', tk(.08, -.04), 0, 0, w * .6); mix('Head', tk(-.12, -.02), 0, 0, w * .6);
    }

    // ---------- landing: impact crouch that eases out ----------
    if (this.landT > 0) {
      const e = Math.pow(this.landT / .3, 1.35) * this.landAmt * (1 - this.air);
      add('LeftUpLeg', -.85 * e, 0, .08 * e); add('RightUpLeg', -.85 * e, 0, -.08 * e); add('LeftLeg', 1.5 * e, 0, 0); add('RightLeg', 1.5 * e, 0, 0);
      add('Spine', .3 * e, 0, 0); add('Chest', .12 * e, 0, 0); add('Head', -.2 * e, 0, 0);
      add('LeftArm', -.2 * e, 0, .45 * e); add('RightArm', -.2 * e, 0, -.45 * e);
    }

    // ---------- crawl (prone) ----------
    const cw = this.crawlW;
    if (cw > .005) {
      if (sp > .2) this.crawlT += dt * 5;
      const p = Math.sin(this.crawlT);
      mix('Head', -1.0, 0, 0, cw);
      for (const [side, i] of [['Left', 1], ['Right', -1]]) {
        const q = Math.sin(this.crawlT) * i;
        mix(side + 'Arm', -2.5 + .4 * q, 0, i * .25, cw); mix(side + 'ForeArm', -.5, 0, 0, cw);
        mix(side + 'UpLeg', 0, 0, i * .12, cw); mix(side + 'Leg', .15 + Math.max(0, -q) * .8, 0, 0, cw); mix(side + 'Foot', .4, 0, 0, cw);
      }
      mix('Spine', .0, .08 * p, 0, cw * .5);
    }

    // ---------- additive actions (not while prone) ----------
    const act = 1 - cw;
    const rc = clamp(I.recoil || 0, 0, 1.6) * act;
    if (rc > 0) { add('Chest', -.05 * rc, 0, 0); add('Spine', -.04 * rc, 0, 0); add('Head', -.035 * rc, 0, 0); add('Hips', .01 * rc, 0, 0) }
    if (this.armedW > .01) { // armed stance: slightly squared shoulders, head up on target
      const a = this.armedW * act; add('Spine', .03 * a, -.08 * a, 0); add('Chest', .02 * a, -.07 * a, 0); add('Head', -.03 * a, .15 * a, 0);
    }
    if (I.reloadP != null && I.reloadP >= 0) {
      const s = Math.sin(Math.min(1, I.reloadP) * Math.PI) * act;
      add('Chest', .1 * s, .14 * s, 0); add('Spine', .05 * s, 0, 0); add('Head', .22 * s, -.12 * s, 0);
    }
    if (I.meleeP != null && I.meleeP >= 0) {
      const p = clamp(I.meleeP, 0, 1), e = Math.sin(p * Math.PI) * act, tw = (.55 - 1.4 * sstep(.05, .8, p)) * act;
      add('Spine', .12 * e, tw * .6, 0); add('Chest', .1 * e, tw * .6, 0); add('Hips', 0, tw * .25, 0); add('Head', -.1 * e, -tw * .5, 0);
      add('RightUpLeg', -.5 * e, 0, 0); add('LeftUpLeg', .35 * e, 0, 0); add('RightLeg', .35 * e, 0, 0); add('LeftLeg', .2 * e, 0, 0);
      add('LeftArm', .5 * e, 0, .3 * e); // off-hand swings back for balance
    }
    if (this.hurtT > 0) {
      const p = 1 - this.hurtT / .42, e = Math.sin(Math.PI * Math.min(1, p * 1.25)) * act;
      add('Spine', -.28 * e, .1 * e, .08 * e); add('Chest', -.2 * e, 0, 0); add('Head', .22 * e, -.2 * e, 0);
      add('LeftArm', .4 * e, 0, .55 * e); add('RightArm', .4 * e, 0, -.55 * e); add('LeftUpLeg', -.18 * e, 0, 0); add('RightUpLeg', .12 * e, 0, 0);
    }

    // ---------- death: knees buckle, then topple backwards and the limbs go slack ----------
    let pivotRotX = 1.45 * cw, pivotY = .12 * cw, pivotZ = -.9 * cw, dw = 0;
    if (this.deadT > 0 || dead) {
      const dtm = this.deadT, buckle = sstep(0, .35, dtm), fall = sstep(.18, .95, dtm); dw = sstep(0, .4, dtm);
      mix('LeftUpLeg', -.7 * buckle + .25 * fall, 0, .12, dw); mix('RightUpLeg', -.55 * buckle + .1 * fall, 0, -.12, dw);
      mix('LeftLeg', 1.3 * buckle * (1 - fall * .7), 0, 0, dw); mix('RightLeg', 1.1 * buckle * (1 - fall * .7), 0, 0, dw);
      mix('Spine', .35 * buckle - .3 * fall, 0, 0, dw); mix('Chest', .2 * buckle - .15 * fall, 0, 0, dw);
      mix('Head', .3 - .55 * fall, 0, .25, dw);
      mix('LeftArm', -.3 + .5 * fall, 0, .9 + .3 * fall, dw); mix('RightArm', -.1 + .4 * fall, 0, -(.8 + .4 * fall), dw);
      mix('LeftForeArm', -.4, 0, 0, dw); mix('RightForeArm', -.25, 0, 0, dw);
      pivotRotX = -1.5 * fall; pivotY = .27 * fall; pivotZ = .25 * fall;
    }
    this.state = dead ? 'dead' : cw > .5 ? 'crawl' : this.landT > .05 ? 'land' : this.air > .5 ? ((I.vy || 0) > 0 ? 'jump' : 'fall') : sp > 9.5 ? 'sprint' : sp > 6 ? 'run' : sp > 1.2 ? 'walk' : 'idle';

    // ---------- feet stay flat (computed last, from the final hip/knee angles) ----------
    for (const side of ['Left', 'Right']) {
      const p = P[side + 'Foot'], flat = 1 - this.air * .4 - dw * .5 - cw * .6;
      p[0] += -(P[side + 'UpLeg'][0] + P[side + 'Leg'][0]) * flat;
    }

    for (const k of KEYS) J[k].rotation.set(P[k][0], P[k][1], P[k][2]);
    const pv = this.pivot; pv.rotation.x = pivotRotX; pv.position.z = pivotZ; this._baseY = pivotY;
    return this.state;
  }

  // Plants the lowest part of either boot on the floor: bent knees lower the hips instead of
  // sinking feet into the ground, and straight legs never float. man = the root object that
  // carries the world position/scale (state.man). groundY = world height of the floor.
  groundFix(man, groundY, dt, airborne) {
    const pv = this.pivot, add = this._baseY || 0;
    if (this.crawlW > .1 || this.deadT > 0) { this._lastY = pv.position.y = damp(pv.position.y, add, 30, dt); return }
    if (airborne) { this._lastY = pv.position.y = damp(pv.position.y, 0, 25, dt); return }
    pv.position.y = 0; man.updateMatrixWorld(true);
    let low = Infinity; for (const m of this.soles) { m.getWorldPosition(_v); if (_v.y < low) low = _v.y }
    const ms = man.scale.y || 1, want = (groundY + .012 - low) / ms; // local units; negative lowers the body
    const cur = this._lastY == null ? want : this._lastY;
    const y = want > cur ? want : damp(cur, want, 28, dt); // never let a boot dip into the floor, ease the drop
    this._lastY = pv.position.y = y;
  }
}
