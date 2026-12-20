// Procedural enemy bodies (no GLB): zombies, goblins, slimes and the zombie dog.
// Humanoids use the same joint naming as the player rig (Hips/Spine/Chest/Neck/Head/LeftArm/...),
// so one animator (EnemyAnimator.js) can drive every one of them. Geometry + materials are shared
// through the CharacterRig caches, so spawning many enemies allocates almost nothing.
import * as THREE from 'three';
import { boxGeo, capGeo, cylGeo, sphGeo, charMat, part, joint } from './CharacterRig.js';

const WORLD = 1.85; // the player is drawn 1.85x bigger than rig units inside the game world

// ---------------------------------------------------------------------------------------------
// Specs. size 1 = player height. Every field is optional.
// ---------------------------------------------------------------------------------------------
const Z = { skin: 0x8fa17a, shirt: 0x5b6350, pants: 0x34394a, boots: 0x231d18, hair: 0x1d1a14, eye: 0xd8e04a, accent: 0x6e1712 };
export const SPECS = {
  normal:  { ...Z, size: 1, feat: ['rags'] },
  fast:    { ...Z, skin: 0xa9b58a, shirt: 0x7a3b2e, pants: 0x2d3a4a, size: .93, w: .82, thick: .8, arm: 1.12, leg: 1.1, eye: 0xff5a3a, feat: ['rags'] },
  heavy:   { ...Z, skin: 0x7d8f6a, shirt: 0x4a4038, pants: 0x2b2f3d, size: 1.25, w: 1.55, d: 1.45, thick: 1.5, head: .8, arm: .95, feat: ['rags', 'belly'] },
  armored: { ...Z, skin: 0x7f8f72, shirt: 0x39404a, pants: 0x2b303a, size: 1.1, w: 1.15, d: 1.1, armor: 0x6c747d, feat: ['helmet', 'vest', 'pauldrons'] },
  mutated: { ...Z, skin: 0x6fa08a, shirt: 0x3a4a3f, pants: 0x30403a, size: 1.15, w: 1.1, arm: 1.2, eye: 0x7dffb0, feat: ['bigarm', 'tumor', 'spikes'] },
  senior:  { ...Z, skin: 0xa88f82, shirt: 0xb9b6a8, pants: 0x4a4a52, size: 1.05, eye: 0xff6a5a, feat: ['rags', 'tie'] },
  brute:   { ...Z, skin: 0x9a5638, shirt: 0x4a2f22, pants: 0x2b2420, size: 1.45, w: 1.5, d: 1.4, thick: 1.5, head: .8, arm: 1.05, eye: 0xffa040, feat: ['belly', 'spikes'] },
  zboss:   { ...Z, skin: 0x5d7f68, shirt: 0x2a2f36, pants: 0x1c2026, size: 1.9, w: 1.55, d: 1.45, thick: 1.5, head: .85, arm: 1.15, armor: 0x4d555e, eye: 0xff3030, feat: ['bigarm', 'tumor', 'spikes', 'helmet', 'pauldrons', 'horns'] },
  gsmall:  { skin: 0x5da04a, shirt: 0x6a4a2a, pants: 0x4a3a28, boots: 0x2a2018, hair: 0x20301a, eye: 0xffe040, accent: 0xc9a14a, size: .55, head: 1.55, w: .8, thick: .8, arm: .9, leg: .8, feat: ['ears', 'nose', 'dagger'] },
  gwar:    { skin: 0x4e8f3e, shirt: 0x7a3a2a, pants: 0x3a3228, boots: 0x201a14, hair: 0x20301a, eye: 0xffd030, accent: 0xb0b6bd, armor: 0x7b6a52, size: .72, head: 1.35, w: 1.05, thick: 1.1, feat: ['ears', 'nose', 'sword', 'helmet', 'vest', 'shield'] },
  garcher: { skin: 0x6aa84f, shirt: 0x3f5a2e, pants: 0x4a3f2a, boots: 0x2a2018, hair: 0x20301a, eye: 0xffe040, accent: 0x8a6a3a, size: .68, head: 1.4, w: .85, thick: .85, feat: ['ears', 'nose', 'bow', 'hood'] },
  gchief:  { skin: 0x3f7f35, shirt: 0x5a2a22, pants: 0x2f2a24, boots: 0x181410, hair: 0x14200f, eye: 0xff8030, accent: 0xd0b060, armor: 0x5f5a52, size: 1.05, head: 1.15, w: 1.5, d: 1.3, thick: 1.4, feat: ['ears', 'nose', 'tusks', 'axe', 'vest', 'pauldrons', 'helmet'] },
  gking:   { skin: 0x356b2e, shirt: 0x4a1f55, pants: 0x241a2c, boots: 0x120e14, hair: 0x14200f, eye: 0xff4060, accent: 0xf0c030, armor: 0x8a7a3a, size: 1.45, head: 1.05, w: 1.6, d: 1.4, thick: 1.5, feat: ['ears', 'nose', 'tusks', 'crown', 'cape', 'scepter', 'pauldrons', 'vest'] },
};

const eyeMat = c => charMat(c, .4, { emissive: c, grain: 0 });

// ---------------------------------------------------------------------------------------------
// Humanoid
// ---------------------------------------------------------------------------------------------
export function buildHumanoid(kind) {
  const S = SPECS[kind] || SPECS.normal;
  const W = S.w || 1, Dp = S.d || 1, HS = S.head || 1, AL = S.arm || 1, LL = S.leg || 1, T = S.thick || 1;
  const feat = new Set(S.feat || []);
  const thigh = .44 * LL, shin = .42 * LL, upper = .30 * AL, fore = .28 * AL, hipY = .05 + thigh + shin + .09;
  const skin = charMat(S.skin, .8), shirt = charMat(S.shirt, .92), pants = charMat(S.pants, .9), boots = charMat(S.boots, .8),
    hair = charMat(S.hair, .9), acc = charMat(S.accent, .5), dark = charMat(0x14120f, .9, { grain: 0 }),
    armor = S.armor ? charMat(S.armor, .45, { metal: .5 }) : null, eye = eyeMat(S.eye), tooth = charMat(0xe6dcc0, .6, { grain: 0 });
  const root = new THREE.Group(); root.name = 'enemy_' + kind;
  const J = {};
  J.Hips = joint(root, 0, hipY, 0, 'hips');
  part(J.Hips, boxGeo(.34 * W, .17, .21 * Dp), pants, 0, 0, 0);
  J.Spine = joint(J.Hips, 0, .09, 0, 'spine');
  part(J.Spine, boxGeo(.31 * W, .12, .2 * Dp), shirt, 0, .06, 0);
  if (feat.has('belly')) part(J.Spine, boxGeo(.40 * W, .22, .30 * Dp), shirt, 0, .05, .06);
  J.Chest = joint(J.Spine, 0, .12, 0, 'chest');
  part(J.Chest, boxGeo(.38 * W, .34, .23 * Dp), shirt, 0, .13, 0);
  part(J.Chest, boxGeo(.43 * W, .07, .26 * Dp), shirt, 0, .3, 0);
  if (feat.has('rags')) { // torn strips of cloth + exposed skin patch
    part(J.Chest, boxGeo(.12 * W, .2, .01), skin, .08 * W, .12, .12 * Dp);
    for (let i = 0; i < 3; i++) part(J.Spine, boxGeo(.07 * W, .16, .02), shirt, (-.1 + i * .1) * W, -.08, .105 * Dp).rotation.z = (i - 1) * .12;
  }
  if (feat.has('tie')) { part(J.Chest, boxGeo(.045, .22, .02), acc, 0, .17, .12 * Dp); }
  if (feat.has('vest') && armor) { part(J.Chest, boxGeo(.41 * W, .3, .25 * Dp), armor, 0, .14, 0); part(J.Chest, boxGeo(.3 * W, .05, .27 * Dp), acc, 0, .05, 0) }
  if (feat.has('spikes')) for (let i = 0; i < 4; i++) { const s = part(J.Chest, cylGeo(0, .035, .16, 5), charMat(0xcfc7b0, .6, { grain: 0 }), 0, .27 - i * .075, -.14 * Dp); s.rotation.x = -1.1 }
  if (feat.has('tumor')) { part(J.Chest, sphGeo(.13), charMat(0x7a9a52, .5, { emissive: 0x1d3a10 }), -.13 * W, .2, -.15 * Dp); part(J.Chest, sphGeo(.07), charMat(0xb8d070, .4, { emissive: 0x405a20 }), -.05 * W, .09, -.17 * Dp) }
  if (feat.has('cape')) { const c = part(J.Chest, boxGeo(.42 * W, .78, .03), charMat(0x7a1530, .85), 0, -.15, -.17 * Dp); c.rotation.x = .08; part(J.Chest, boxGeo(.46 * W, .05, .04), charMat(0xe8e0d0, .8, { grain: 0 }), 0, .27, -.14 * Dp) }
  // neck / head
  J.Neck = joint(J.Chest, 0, .3, 0, 'neck');
  part(J.Neck, cylGeo(.055 * T, .06 * T, .09, 8), skin, 0, .04, 0);
  J.Head = joint(J.Neck, 0, .075, 0, 'head');
  const hw = .235 * HS;
  part(J.Head, boxGeo(hw, .25 * HS, hw), skin, 0, .125 * HS, 0);
  part(J.Head, boxGeo(hw * .92, .05, hw * .92), skin, 0, .01, 0);
  part(J.Head, boxGeo(.05 * HS, .05 * HS, .05 * HS), skin, 0, .105 * HS, hw * .6);                     // nose
  if (feat.has('nose')) part(J.Head, boxGeo(.05 * HS, .09 * HS, .1 * HS), skin, 0, .1 * HS, hw * .72).rotation.x = .35;
  for (const s of [-1, 1]) {
    part(J.Head, boxGeo(.055 * HS, .04 * HS, .02), eye, s * .06 * HS, .15 * HS, hw / 2 + .004, false);
    part(J.Head, boxGeo(.075 * HS, .016, .02), dark, s * .06 * HS, .185 * HS, hw / 2 + .006, false).rotation.z = -s * .25; // angry brow
    if (feat.has('ears')) { const e = part(J.Head, boxGeo(.2 * HS, .05 * HS, .02), skin, s * (hw / 2 + .09 * HS), .17 * HS, -.01); e.rotation.z = s * .45 }
    else part(J.Head, boxGeo(.03, .05, .04), skin, s * hw / 2, .12 * HS, 0);
    if (feat.has('tusks')) part(J.Head, boxGeo(.025, .08, .025), tooth, s * .05 * HS, .05 * HS, hw / 2 + .01).rotation.x = -.2;
  }
  part(J.Head, boxGeo(.08 * HS, .018, .015), dark, 0, .055 * HS, hw / 2 + .004, false); // mouth
  if (kind !== 'gsmall' && !feat.has('helmet') && !feat.has('crown') && !feat.has('hood')) { // scruffy hair
    part(J.Head, boxGeo(hw * 1.02, .06, hw * 1.02), hair, 0, .25 * HS, -.005);
    part(J.Head, boxGeo(hw * 1.02, .14, .05), hair, 0, .17 * HS, -hw / 2);
  }
  if (feat.has('helmet')) {
    const hm = armor || charMat(0x6a5a40, .6);
    part(J.Head, boxGeo(hw * 1.08, .09 * HS, hw * 1.08), hm, 0, .255 * HS, 0);
    part(J.Head, boxGeo(hw * 1.08, .14 * HS, .04), hm, 0, .2 * HS, -hw / 2);
    part(J.Head, boxGeo(.03, .1 * HS, .03), hm, 0, .17 * HS, hw / 2 + .012); // nose guard
  }
  if (feat.has('hood')) { const hd = charMat(S.shirt, .95); part(J.Head, boxGeo(hw * 1.1, .15 * HS, hw * 1.1), hd, 0, .22 * HS, -.01); part(J.Head, boxGeo(hw * 1.1, .24 * HS, .05), hd, 0, .13 * HS, -hw / 2) }
  if (feat.has('crown')) { const g = acc; part(J.Head, boxGeo(hw * 1.05, .05, hw * 1.05), g, 0, .27 * HS, 0); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1]]) part(J.Head, boxGeo(.04, .09, .04), g, x * hw * .42, .33 * HS, z * hw * .42); part(J.Head, boxGeo(.04, .04, .04), charMat(0xd02040, .3, { emissive: 0x500010, grain: 0 }), 0, .3 * HS, hw * .5) }
  if (feat.has('horns')) for (const s of [-1, 1]) { const h = part(J.Head, cylGeo(.0, .04, .2, 6), charMat(0xcfc7b0, .6, { grain: 0 }), s * .1 * HS, .3 * HS, 0); h.rotation.z = -s * .5 }
  J.HeadEnd = joint(J.Head, 0, .28 * HS, 0, 'headEnd');

  // arms
  const armSpec = [['Left', 1], ['Right', -1]];
  for (const [side, s] of armSpec) {
    const big = feat.has('bigarm') && side === 'Right', B = big ? 1.55 : 1;
    const sh = J[side + 'Arm'] = joint(J.Chest, s * (.27 * W + (big ? .03 : 0)), .27, 0, side + 'Shoulder');
    part(sh, boxGeo(.115 * T * B, .11, .14 * T * B), feat.has('pauldrons') && armor ? armor : shirt, s * .015, .01, 0);
    part(sh, boxGeo(.105 * T * B, upper - .02, .125 * T * B), shirt, 0, -upper / 2, 0);
    const el = J[side + 'ForeArm'] = joint(sh, 0, -upper, 0, side + 'Elbow');
    part(el, boxGeo(.092 * T * B, fore - .02, .105 * T * B), skin, 0, -fore / 2 + .01, 0);
    const wr = J[side + 'Hand'] = joint(el, 0, -fore, 0, side + 'Wrist');
    part(wr, boxGeo(.092 * T * B, .07, .105 * T * B), skin, 0, -.035, 0);
    const nails = (feat.has('bigarm') && big) || kind.startsWith('g') === false;
    if (nails) for (let i = 0; i < 3; i++) part(wr, boxGeo(.015, .08 * B, .015), tooth, (-.03 + i * .03) * B, -.1 * B, .03).rotation.x = -.15;
  }
  // legs
  for (const [side, s] of armSpec) {
    const hip = J[side + 'UpLeg'] = joint(J.Hips, s * .105 * W, -.05, 0, side + 'Hip');
    part(hip, boxGeo(.155 * T, thigh, .17 * T), pants, 0, -thigh / 2 + .01, 0);
    const kn = J[side + 'Leg'] = joint(hip, 0, -thigh, 0, side + 'Knee');
    part(kn, boxGeo(.135 * T, shin - .02, .15 * T), pants, 0, -shin / 2 + .01, 0);
    const an = J[side + 'Foot'] = joint(kn, 0, -shin, 0, side + 'Ankle');
    part(an, boxGeo(.15 * T, .07, .27), boots, 0, -.045, .055);
    part(an, boxGeo(.15 * T, .12, .15), boots, 0, .02, -.01);
  }

  // handheld items live on the right (weapon) / left (shield, bow) hand
  const RH = J.RightHand, LH = J.LeftHand;
  const steel = charMat(0xb4bac1, .3, { metal: .8, grain: 0 }), wood = charMat(0x6a4a2c, .85), iron = charMat(0x4a4e55, .5, { metal: .6, grain: 0 });
  if (feat.has('dagger')) { part(RH, boxGeo(.03, .22, .06), steel, 0, -.2, .04); part(RH, boxGeo(.06, .03, .04), iron, 0, -.09, .04) }
  if (feat.has('sword')) { const b = part(RH, boxGeo(.04, .62, .1), steel, 0, -.4, .06); b.rotation.x = -.15; part(RH, boxGeo(.2, .04, .05), iron, 0, -.1, .06) }
  if (feat.has('shield')) { part(LH, boxGeo(.04, .38, .32), wood, -.05, -.1, .05); part(LH, boxGeo(.045, .1, .1), iron, -.06, -.1, .05) }
  if (feat.has('axe')) { const h = part(RH, boxGeo(.05, .95, .05), wood, 0, -.4, .06); h.rotation.x = -.1; part(RH, boxGeo(.08, .3, .34), iron, 0, -.78, .16); part(RH, boxGeo(.06, .18, .2), steel, 0, -.78, .34) }
  if (feat.has('scepter')) { part(RH, boxGeo(.05, 1.0, .05), charMat(0x3a2a14, .6), 0, -.4, .06); part(RH, sphGeo(.1), charMat(0x8a2ad0, .25, { emissive: 0x4a1080, grain: 0 }), 0, -.95, .06) }
  if (feat.has('bow')) { // drawn by the animator (string moves with the draw hand)
    const arc = part(LH, capGeo(.018, .55), wood, 0, -.1, .1); 
    part(LH, boxGeo(.012, .72, .012), charMat(0xe0d8c0, .8, { grain: 0 }), 0, -.1, .02);
  }
  root.userData.hasBow = feat.has('bow');

  // normalise to the requested size (size 1 == the player)
  root.updateMatrixWorld(true);
  const top = new THREE.Vector3(); J.HeadEnd.getWorldPosition(top);
  const k = (1.75 * (S.size || 1) / top.y) * WORLD; root.scale.setScalar(k); root.updateMatrixWorld(true);
  root.traverse(o => { if (o.isMesh) o.frustumCulled = true });
  return { root, J, kind, type: 'humanoid', k, hipY, thigh, shin, legLen: thigh + shin, S, t: Math.random() * 20, lastHp: null, lastCool: 0, atkT: 9, hitT: 0, lastPh: 0 };
}

// ---------------------------------------------------------------------------------------------
// Slimes: translucent blobs with eyes, a core and (for the boss) a crown. The whole `body` group is
// squashed / stretched by the animator.
// ---------------------------------------------------------------------------------------------
export const SLIME_SPECS = {
  slime_g: { col: 0x4fd06a, emi: 0x0d2a12, size: 1 },
  slime_b: { col: 0x4aa0ff, emi: 0x0a1a3a, size: 1.15, ice: true },
  slime_p: { col: 0x9a4ad8, emi: 0x2a0a3a, size: 1.1, poison: true },
  slime_boss: { col: 0x3ad06a, emi: 0x0a3a1a, size: 3.4, crown: true },
};
export function buildSlime(kind) {
  const S = SLIME_SPECS[kind] || SLIME_SPECS.slime_g;
  const mat = new THREE.MeshStandardMaterial({ color: S.col, roughness: .25, metalness: 0, emissive: S.emi, transparent: true, opacity: .88 });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const blob = new THREE.Mesh(sphGeo(.8), mat); blob.position.y = .7; blob.scale.set(1, .85, 1); blob.castShadow = true; blob.userData.own = false; body.add(blob);
  const core = new THREE.Mesh(sphGeo(.22), charMat(S.col, .3, { emissive: S.col, grain: 0 })); core.position.set(0, .6, -.1); body.add(core);
  const dark = charMat(0x10180f, .5, { grain: 0 }), shine = charMat(0xe8ffe8, .2, { emissive: 0xaaffaa, grain: 0 });
  for (const s of [-1, 1]) { const e = part(body, sphGeo(.13), dark, s * .28, .88, .66, false); e.scale.set(1, 1.2, .6); part(body, sphGeo(.04), shine, s * .26, .93, .73, false) }
  part(body, boxGeo(.22, .035, .03), dark, 0, .62, .76, false);
  if (S.crown) { const g = charMat(0xf0c030, .35, { metal: .6, grain: 0 }); part(body, boxGeo(.9, .12, .9), g, 0, 1.5, 0); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) part(body, boxGeo(.14, .3, .14), g, x * .38, 1.72, z * .38) }
  if (S.poison) for (let i = 0; i < 3; i++) part(body, sphGeo(.09), charMat(0xd8ff60, .3, { emissive: 0x6a9a20, grain: 0 }), Math.cos(i * 2.1) * .5, 1.1 + i * .05, Math.sin(i * 2.1) * .5, false);
  if (S.ice) for (let i = 0; i < 4; i++) { const c = part(body, cylGeo(0, .07, .3, 5), charMat(0xcfeaff, .2, { grain: 0 }), Math.cos(i * 1.6) * .45, 1.25, Math.sin(i * 1.6) * .45 - .1, false); c.rotation.z = Math.cos(i * 1.6) * .4 }
  const WORLD_SLIME = 1.35;
  root.scale.setScalar(S.size * WORLD_SLIME);
  return { root, body, J: {}, kind, type: 'slime', k: S.size * WORLD_SLIME, S, hopV: 0, t: Math.random() * 10 };
}

// ---------------------------------------------------------------------------------------------
// Zombie dog (quadruped): body, head with jaw, tail, four two-segment legs.
// ---------------------------------------------------------------------------------------------
export function buildDog() {
  const fur = charMat(0x4e4638, .95), fur2 = charMat(0x2e2a22, .95), flesh = charMat(0x7a3a34, .8, { grain: 0 }), eye = eyeMat(0xffd040), tooth = charMat(0xe6dcc0, .6, { grain: 0 });
  const root = new THREE.Group(), J = {};
  J.hips = joint(root, 0, .55, -.22);
  part(J.hips, boxGeo(.3, .3, .42), fur, 0, 0, 0);
  J.spine = joint(J.hips, 0, 0, .2);
  part(J.spine, boxGeo(.32, .34, .46), fur2, 0, .01, .18);
  part(J.spine, boxGeo(.08, .12, .3), flesh, .08, .15, .2); // open wound
  J.head = joint(J.spine, 0, .1, .44);
  part(J.head, boxGeo(.24, .22, .26), fur, 0, .08, .08);
  part(J.head, boxGeo(.15, .1, .22), fur2, 0, .03, .28);
  J.jaw = joint(J.head, 0, -.02, .2); part(J.jaw, boxGeo(.13, .04, .2), flesh, 0, -.02, .1);
  for (const s of [-1, 1]) { part(J.head, boxGeo(.04, .04, .02), eye, s * .08, .15, .2, false); part(J.head, boxGeo(.05, .12, .04), fur2, s * .1, .22, .0).rotation.z = -s * .3; part(J.jaw, boxGeo(.015, .04, .015), tooth, s * .05, .02, .15, false) }
  J.tail = joint(J.hips, 0, .1, -.22); part(J.tail, boxGeo(.06, .06, .3), fur2, 0, 0, -.15).rotation.x = .3;
  for (const [n, x, z, p] of [['FL', .11, .26, J.spine], ['FR', -.11, .26, J.spine], ['BL', .11, -.08, J.hips], ['BR', -.11, -.08, J.hips]]) {
    const up = J[n] = joint(p, x, -.12, z); part(up, boxGeo(.09, .24, .1), fur, 0, -.1, 0);
    const lo = J[n + '2'] = joint(up, 0, -.22, 0); part(lo, boxGeo(.07, .22, .08), fur2, 0, -.1, 0); part(lo, boxGeo(.09, .04, .13), fur2, 0, -.22, .03);
  }
  root.scale.setScalar(1.7 * 1.0);
  return { root, J, kind: 'dog', type: 'dog', k: 1.7, t: Math.random() * 10 };
}

export function buildEnemy(kind) {
  if (kind === 'dog') return buildDog();
  if (kind.startsWith('slime')) return buildSlime(kind);
  return buildHumanoid(kind);
}
