// Procedural player: a detailed blocky/low-poly humanoid built from Box / Capsule / Cylinder / Sphere geometry.
// No GLB involved. Facing +Z, feet on y = 0, standing height ≈ 1.75.
//
// Joint hierarchy (all THREE.Groups, limbs hang along -Y):
//   root > hips > spine > chest > neck > head  (+ eyes, hair)
//                         chest > shoulder L/R > elbow L/R > wrist L/R > hand (fingers)
//                 hips  > hip L/R > knee L/R > ankle L/R > foot (boot) + toe/heel markers
import * as THREE from 'three';
import { boxGeo, capGeo, cylGeo, sphGeo, charMat, part, joint, marker } from './CharacterRig.js';

// Outfit palettes: 'new' = ROOKIE survivor, 'old' = NATHAN (hoodie + cap look)
export const OUTFITS = {
  new: { skin: 0xd9a779, hair: 0x2a1c12, shirt: 0x3d6b52, jacket: 0x5b4a33, pants: 0x2f3b54, boots: 0x2a2018, belt: 0x161412, glove: 0x1d1d1f, pack: 0x4b5a3a, accent: 0xe0a82e, cap: null },
  old: { skin: 0xc58f66, hair: 0x15110e, shirt: 0x7a2f2a, jacket: 0x32363d, pants: 0x4a4f57, boots: 0x3a2f26, belt: 0x201a14, glove: 0x2a2a2a, pack: 0x2f3138, accent: 0xd8d8d8, cap: 0x1c2a3d },
};

export const DIMS = { thigh: .44, shin: .42, ankle: .09, upperArm: .30, foreArm: .28, hipY: 1.0, hipX: .105, shoulderX: .27 };

export function buildPlayer(variant = 'new') {
  const O = OUTFITS[variant] || OUTFITS.new, D = DIMS;
  const skin = charMat(O.skin, .8), hair = charMat(O.hair, .9), shirt = charMat(O.shirt, .9), jacket = charMat(O.jacket, .92),
    pants = charMat(O.pants, .9), boots = charMat(O.boots, .75), belt = charMat(O.belt, .6), glove = charMat(O.glove, .8),
    pack = charMat(O.pack, .9), accent = charMat(O.accent, .5), white = charMat(0xf2f2f2, .5, { grain: 0 }), pupil = charMat(0x14202c, .4, { grain: 0 }),
    sole = charMat(0x0e0d0c, .95, { grain: 0 });
  const root = new THREE.Group(); root.name = 'ProceduralPlayer';
  const J = {}; // named joints, in the same naming the game's IK / camera code already uses

  // ---------- pelvis / spine / chest ----------
  J.Hips = joint(root, 0, D.hipY, 0, 'hips');
  part(J.Hips, boxGeo(.34, .17, .21), pants, 0, 0, 0);
  part(J.Hips, boxGeo(.355, .045, .225), belt, 0, .085, 0);
  part(J.Hips, boxGeo(.06, .05, .02), accent, 0, .085, .115); // belt buckle
  J.Spine = joint(J.Hips, 0, .09, 0, 'spine');
  part(J.Spine, boxGeo(.31, .12, .2), shirt, 0, .06, 0); // waist
  J.Chest = joint(J.Spine, 0, .12, 0, 'chest');
  part(J.Chest, boxGeo(.38, .34, .23), shirt, 0, .13, 0);                 // torso
  part(J.Chest, boxGeo(.395, .30, .245), jacket, 0, .15, -.004);          // jacket layer
  part(J.Chest, boxGeo(.10, .30, .252), shirt, 0, .15, .003);             // open jacket front
  part(J.Chest, boxGeo(.43, .07, .26), jacket, 0, .3, 0);                 // shoulder yoke
  part(J.Chest, boxGeo(.30, .26, .13), pack, 0, .15, -.17);               // backpack
  part(J.Chest, boxGeo(.26, .09, .10), jacket, 0, .26, -.17);             // pack flap
  part(J.Chest, boxGeo(.07, .1, .04), accent, 0, .1, .13).rotation.z = .3; // chest patch
  // ---------- neck + head ----------
  J.Neck = joint(J.Chest, 0, .3, 0, 'neck');
  part(J.Neck, cylGeo(.055, .06, .09, 8), skin, 0, .04, 0);
  J.Head = joint(J.Neck, 0, .075, 0, 'head');
  part(J.Head, boxGeo(.235, .25, .235), skin, 0, .125, 0);                // head block
  part(J.Head, boxGeo(.215, .05, .215), skin, 0, .01, 0.0);               // jaw
  part(J.Head, boxGeo(.05, .05, .05), skin, 0, .105, .14);                // nose
  for (const s of [-1, 1]) {                                              // eyes: white + pupil + brow
    part(J.Head, boxGeo(.055, .04, .012), white, s * .06, .15, .119, false);
    part(J.Head, boxGeo(.026, .034, .014), pupil, s * .06 + s * -.004, .15, .122, false);
    part(J.Head, boxGeo(.07, .016, .02), hair, s * .06, .185, .12, false);
    part(J.Head, boxGeo(.03, .05, .04), skin, s * .125, .12, 0);           // ears
  }
  part(J.Head, boxGeo(.07, .014, .012), charMat(0x8a4a3d, .8, { grain: 0 }), 0, .055, .119, false); // mouth
  if (O.cap) { // cap
    const cap = charMat(O.cap, .8);
    part(J.Head, boxGeo(.25, .09, .25), cap, 0, .255, 0);
    part(J.Head, boxGeo(.25, .03, .12), cap, 0, .225, .17);
  } else {   // hair
    part(J.Head, boxGeo(.25, .07, .25), hair, 0, .255, -.005);
    part(J.Head, boxGeo(.25, .15, .06), hair, 0, .17, -.12);
    part(J.Head, boxGeo(.23, .05, .05), hair, 0, .225, .118);
    for (const s of [-1, 1]) part(J.Head, boxGeo(.03, .12, .20), hair, s * .122, .19, -.02);
  }
  J.HeadEnd = marker(J.Head, 0, .28, 0, 'headEnd');
  J.Eye = marker(J.Head, 0, .15, .1, 'eye');

  // ---------- arms ----------
  for (const [side, s] of [['Left', 1], ['Right', -1]]) {
    const sh = J[side + 'Arm'] = joint(J.Chest, s * D.shoulderX, .27, 0, side + 'Shoulder');
    part(sh, boxGeo(.115, .11, .14), jacket, s * .015, .01, 0);            // shoulder pad
    part(sh, boxGeo(.105, D.upperArm - .02, .125), jacket, 0, -.15, 0);     // sleeve
    part(sh, boxGeo(.11, .05, .13), shirt, 0, -.285, 0);                    // cuff
    const el = J[side + 'ForeArm'] = joint(sh, 0, -D.upperArm, 0, side + 'Elbow');
    part(el, boxGeo(.085, .07, .085), jacket, 0, 0, 0);                      // elbow block
    part(el, boxGeo(.092, D.foreArm - .07, .105), skin, 0, -.15, 0);        // forearm
    part(el, boxGeo(.10, .09, .115), glove, 0, -.205, 0);                   // glove cuff
    const wr = J[side + 'Hand'] = joint(el, 0, -D.foreArm, 0, side + 'Wrist');
    part(wr, boxGeo(.092, .06, .115), glove, 0, -.035, 0);                  // palm
    for (let i = 0; i < 4; i++) part(wr, boxGeo(.019, .055, .022), glove, -.033 + i * .022, -.085, .045, false); // fingers
    part(wr, boxGeo(.026, .045, .028), glove, s * .052, -.045, .045, false).rotation.z = -s * .4;               // thumb
  }

  // ---------- legs ----------
  for (const [side, s] of [['Left', 1], ['Right', -1]]) {
    const hip = J[side + 'UpLeg'] = joint(J.Hips, s * D.hipX, -.05, 0, side + 'Hip');
    part(hip, boxGeo(.155, D.thigh, .17), pants, 0, -D.thigh / 2 + .01, 0);
    part(hip, boxGeo(.04, .1, .03), pants, s * .085, -.14, 0, false);        // cargo pocket
    const kn = J[side + 'Leg'] = joint(hip, 0, -D.thigh, 0, side + 'Knee');
    part(kn, boxGeo(.135, .075, .15), charMat(0x24282b, .9), 0, 0, .012);   // knee pad
    part(kn, boxGeo(.135, D.shin - .02, .15), pants, 0, -D.shin / 2 + .01, 0);
    part(kn, boxGeo(.15, .16, .165), boots, 0, -D.shin + .09, 0);           // boot shaft
    const an = J[side + 'Foot'] = joint(kn, 0, -D.shin, 0, side + 'Ankle');
    part(an, boxGeo(.15, .07, .27), boots, 0, -.045, .055);                  // boot body
    part(an, boxGeo(.13, .05, .09), boots, 0, -.06, .17);                    // toe cap
    part(an, boxGeo(.155, .03, .29), sole, 0, -.075, .05);                   // sole
    J[side + 'Ball'] = marker(an, 0, -D.ankle, .17, side + 'Toe');
    J[side + 'Heel'] = marker(an, 0, -D.ankle, -.07, side + 'Heel');
  }
  // dashed trim so the avatar reads as 'clothing', not primitive cubes: accent stripe on boots
  for (const side of ['Left', 'Right']) part(J[side + 'Foot'], boxGeo(.152, .012, .1), accent, 0, -.03, .02, false);

  // normalise the stylised proportions to a 1.75 tall character
  root.updateMatrixWorld(true);
  const top = new THREE.Vector3(); J.HeadEnd.getWorldPosition(top);
  const k = 1.75 / top.y; root.scale.setScalar(k); root.updateMatrixWorld(true);
  root.traverse(o => { if (o.isMesh) o.frustumCulled = true });
  return { root, J, scale: k, variant };
}
