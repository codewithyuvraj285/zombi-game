// Headless check of the procedural player: rig integrity + animation sanity (no DOM / GPU needed).
import * as THREE from 'three';
import { buildPlayer } from '../js/characters/ProceduralPlayer.js';
import { PlayerAnimator } from '../js/characters/CharacterAnimator.js';

let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } else console.log('ok  ', m) };
const man = new THREE.Group(); man.scale.setScalar(1.85);
const pivot = new THREE.Group(); man.add(pivot);
const rig = buildPlayer('new'); pivot.add(rig.root);
const an = new PlayerAnimator(rig, pivot); an.worldScale = 1.85 * rig.scale;
man.updateMatrixWorld(true);

// --- structure
const need = ['Hips','Spine','Chest','Neck','Head','HeadEnd','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand','LeftUpLeg','LeftLeg','LeftFoot','LeftBall','RightUpLeg','RightLeg','RightFoot','RightBall','Eye'];
ok(need.every(n => rig.J[n]), 'all named joints exist');
let meshes = 0, boxes = 0, other = 0; rig.root.traverse(o => { if (o.isMesh) { meshes++; o.geometry.type === 'BoxGeometry' ? boxes++ : other++ } });
console.log('     meshes', meshes, 'box', boxes, 'other', other);
ok(meshes > 60, 'body has many distinct parts (not a single cube): ' + meshes);
const top = new THREE.Vector3(); rig.J.HeadEnd.getWorldPosition(top);
ok(Math.abs(top.y / 1.85 - 1.75) < .02, 'height normalised to 1.75 (got ' + (top.y / 1.85).toFixed(3) + ')');

// --- simulate
const worst = { sole: 1e9, nan: false, maxHip: 0, maxKnee: 0 };
const sim = (secs, fn) => { const dt = 1 / 60; for (let i = 0; i < secs * 60; i++) {
  const I = fn(i * dt, dt); an.update(dt, I);
  an.groundFix(man, man.position.y, dt, man.position.y > .06); man.updateMatrixWorld(true);
  let low = 1e9; for (const m of an.soles) { const v = new THREE.Vector3(); m.getWorldPosition(v); low = Math.min(low, v.y - man.position.y) }
  if (man.position.y <= .001 && !(I.crawl || I.hp <= 0) && an.crawlW < .02 && an.deadT === 0) worst.sole = Math.min(worst.sole, low);
  for (const k in an.P) for (const c of an.P[k]) if (!Number.isFinite(c)) worst.nan = true;
  worst.maxHip = Math.max(worst.maxHip, Math.abs(an.P.LeftUpLeg[0])); worst.maxKnee = Math.max(worst.maxKnee, an.P.LeftLeg[0]);
} };
const states = new Set();
sim(2, () => ({ speed: 0, grounded: true, hp: 100 })); states.add(an.state);
sim(2, () => ({ speed: 4.5, grounded: true, hp: 100 })); states.add(an.state);
sim(2, () => ({ speed: 8, grounded: true, hp: 100 })); states.add(an.state);
sim(2, () => ({ speed: 11, grounded: true, hp: 100, armed: true, recoil: .8 })); states.add(an.state);
// jump
let vy = 9, y = 0, seenAir = false, seenLand = false;
for (let i = 0; i < 120; i++) { const dt = 1 / 60; vy -= 26 * dt; y = Math.max(0, y + vy * dt); const g = y <= 0; if (g) vy = 0; man.position.y = y;
  an.update(dt, { speed: 6, vy, grounded: g, hp: 100 }); an.groundFix(man, y, dt, y > .06); man.updateMatrixWorld(true);
  if (!g) seenAir = true; if (an.state === 'land') seenLand = true; if (i === 10) states.add(an.state); }
man.position.y = 0;
sim(1, () => ({ speed: 0, grounded: true, hp: 100, meleeP: .5 }));
sim(1, () => ({ speed: 0, grounded: true, hp: 100, reloadP: .5 }));
sim(1, () => ({ speed: 2, grounded: true, hp: 100, crawl: true })); states.add(an.state);
sim(.3, () => ({ speed: 0, grounded: true, hp: 100, crawl: false }));
sim(.5, (t) => ({ speed: 0, grounded: true, hp: t < .05 ? 100 : 60 })); // damage flinch
sim(2, () => ({ speed: 0, grounded: true, hp: 0 })); states.add(an.state);
console.log('     states seen:', [...states].join(','));
ok(!worst.nan, 'no NaN joint values');
ok(worst.sole > -.02, 'boots never sink below the floor while standing/walking/running (min sole y = ' + worst.sole.toFixed(4) + ')');
ok(seenAir && seenLand, 'jump produced airborne and landing states');
ok(['idle','walk','run','sprint','jump','land','crawl','dead'].every(s => states.has(s) || s === 'land'), 'idle/walk/run/sprint/jump/crawl/dead states reached');
ok(worst.maxHip < 1.3 && worst.maxKnee < 2.2, `joint ranges sane (hip ${worst.maxHip.toFixed(2)}, knee ${worst.maxKnee.toFixed(2)})`);
ok(Math.abs(pivot.rotation.x + 1.5) < .05, 'death ends lying on the back (pivot.x=' + pivot.rotation.x.toFixed(2) + ')');
// foot slide estimate: stance foot speed relative to ground while walking at constant speed
man.position.set(0, 0, 0); pivot.rotation.x = 0; an.deadT = 0; an.lastHp = 100; an.crawlW = 0; an.sp = 4.5; an.landT = 0;
let slide = 0, n = 0, prevZ = null, prevName = null; const dt = 1 / 60; const v = new THREE.Vector3(), cps = [];
for (let i = 0; i < 480; i++) { man.position.z += 4.5 * dt; an.update(dt, { speed: 4.5, grounded: true, hp: 100 }); an.groundFix(man, 0, dt, false); man.updateMatrixWorld(true);
  let lo = null, ly = 1e9; for (const m of an.soles) { m.getWorldPosition(v); if (v.y < ly) { ly = v.y; lo = m } }
  lo.getWorldPosition(v); if (i > 150 && prevName === lo.uuid && ly < .02) { slide += Math.abs(v.z - prevZ); n++ } prevZ = v.z; prevName = lo.uuid }
console.log('     contact-point drift per frame (world units):', (slide / Math.max(1, n)).toFixed(4), 'vs body motion', (4.5 * dt).toFixed(4), 'samples', n);
ok(slide / Math.max(1, n) < 4.5 * dt * .25, 'planted boot drifts < 25% of body speed (little foot sliding)');
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
