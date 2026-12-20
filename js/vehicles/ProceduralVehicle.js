// Procedural vehicles (no GLB). Every vehicle faces +Z, is centred on x/z = 0 and sits on y = 0, exactly like the
// GLB models it replaces, so the existing driving / camera / hull code keeps working unchanged.
//
//   root (Group)
//    |- body  (Group)  chassis, cab, bed, glass, lights, interior   <- suspension moves this
//    |- hub*  (Group)  one per wheel, at the axle; FRONT hubs yaw to steer, the inner `w` group spins
//
// root.userData: { wheels: [spinning groups], front: [steering hubs], body, door, kind }
// Each spinning group carries userData.r (tyre radius) so callers can spin it at the right rate.
import * as THREE from 'three';

const geos = new Map(), mats = new Map();
const bg = (w, h, d) => { const k = w + ',' + h + ',' + d; let g = geos.get(k); if (!g) geos.set(k, g = new THREE.BoxGeometry(w, h, d)); return g };
const cg = (rt, rb, h, s = 16) => { const k = 'c' + rt + ',' + rb + ',' + h + ',' + s; let g = geos.get(k); if (!g) geos.set(k, g = new THREE.CylinderGeometry(rt, rb, h, s)); return g };
export const vmat = (c, rough = .7, metal = .15, o = {}) => {
  const k = c + '|' + rough + '|' + metal + '|' + (o.emissive || 0) + '|' + (o.opacity || 1); let m = mats.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, emissive: o.emissive || 0, transparent: !!o.opacity, opacity: o.opacity || 1 }); mats.set(k, m) }
  return m;
};
function box(g, w, h, d, x, y, z, m, shadow = true) { const o = new THREE.Mesh(bg(w, h, d), m); o.position.set(x, y, z); o.castShadow = shadow; g.add(o); return o }
function cyl(g, rt, rb, h, x, y, z, m, rx = 0, rz = 0, s = 16) { const o = new THREE.Mesh(cg(rt, rb, h, s), m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o }

const TYRE = vmat(0x15161a, .95, 0), RIM = vmat(0x8b9199, .35, .8), DARK = vmat(0x1a1c20, .8, .2), GLASS = vmat(0x5f8aa6, .08, .9, { opacity: .55 }),
  CHROME = vmat(0xd5dbe2, .2, .9), LAMP = vmat(0xfff3c4, .2, .2, { emissive: 0xffe9a0 }), TAIL = vmat(0xb3121f, .3, .2, { emissive: 0x500808 }),
  SEAT = vmat(0x2a2622, .9, 0), INTERIOR = vmat(0x3a3a38, .85, .05);

// ---- wheel: tyre + rim + treads/spokes so the rotation is visible ----
function wheel(root, x, y, z, R, wid, steer, list, front) {
  const hub = new THREE.Group(); hub.position.set(x, y, z);
  const w = new THREE.Group(); w.userData.r = R;
  cyl(w, R, R, wid, 0, 0, 0, TYRE, 0, Math.PI / 2, 20);
  cyl(w, R * .62, R * .62, wid * 1.04, 0, 0, 0, RIM, 0, Math.PI / 2, 12);
  cyl(w, R * .2, R * .2, wid * 1.12, 0, 0, 0, DARK, 0, Math.PI / 2, 8);
  for (let i = 0; i < 4; i++) { const s = box(w, wid * 1.06, R * .12, R * 1.15, 0, 0, 0, DARK, false); s.rotation.x = i * Math.PI / 4 }
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; box(w, wid * .96, R * .12, R * .22, 0, Math.sin(a) * R * .98, Math.cos(a) * R * .98, TYRE, false).rotation.x = -a } // tread blocks
  hub.add(w); root.add(hub); list.push(w); if (front) front.push(hub); return hub;
}
// mudguard over a wheel
function fender(body, x, y, z, R, wid, m, side) { box(body, wid * 1.15, R * .12, R * 2.1, x + side * wid * .05, y + R * 1.12, z, m) }

function newVehicle(kind) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  root.userData = { wheels: [], front: [], body, kind };
  return { root, body, wheels: root.userData.wheels, front: root.userData.front };
}
function lights(body, y, zf, zr, spread, w = .5, h = .3) {
  for (const s of [-1, 1]) { box(body, w, h, .12, s * spread, y, zf, LAMP, false); box(body, w * .7, h * .9, .1, s * spread, y, zr, TAIL, false) }
}
function seats(body, y, z, w, n = 2) { for (let i = 0; i < n; i++) { const x = n === 1 ? 0 : (i ? 1 : -1) * w * .5; box(body, w * .8, .18, .9, x, y, z, SEAT); box(body, w * .8, .75, .18, x, y + .45, z - .45, SEAT) } }
function steeringWheel(body, x, y, z) { cyl(body, .26, .26, .05, x, y, z, DARK, 1.0, 0, 14); cyl(body, .04, .04, .5, x, y - .12, z + .12, DARK, 1.0) }

// ---------------------------------------------------------------------------------------------
// Army truck: 6x6 cargo truck with a canvas tilt. Height 5.2, length ~13, width ~4.6.
// ---------------------------------------------------------------------------------------------
function army() {
  const { root, body, wheels, front } = newVehicle('army');
  const paint = vmat(0x56603f, .85, .1), paint2 = vmat(0x474f33, .9, .1), canvas = vmat(0x6f7550, .95, 0), frame = vmat(0x2b2d28, .8, .4);
  const R = 1.05, wid = .8;
  box(body, 3.0, .45, 12.4, 0, 1.55, -.2, frame);                                   // chassis rails
  box(body, 3.3, .22, 12.2, 0, 1.85, -.2, paint2);                                   // deck
  // cab (front, +z)
  box(body, 3.9, 2.0, 3.4, 0, 3.0, 4.0, paint);                                      // lower cab
  box(body, 3.7, 1.7, 2.7, 0, 4.65, 3.65, paint);                                    // upper cab
  box(body, 3.78, 1.0, .08, 0, 4.9, 5.0, GLASS, false).rotation.x = -.12;           // windscreen
  for (const s of [-1, 1]) box(body, .06, 1.0, 1.9, s * 1.88, 4.9, 3.6, GLASS, false);// side windows
  box(body, 3.4, .9, .08, 0, 4.9, 2.3, GLASS, false);                                // rear window
  box(body, 3.7, .2, 3.0, 0, 5.58, 3.65, paint2);                                    // roof
  box(body, 3.3, 1.1, 1.7, 0, 2.7, 6.0, paint);                                      // hood
  box(body, 3.0, .85, .15, 0, 2.55, 6.88, frame);                                    // grille
  for (let i = 0; i < 4; i++) box(body, 2.7, .06, .08, 0, 2.3 + i * .2, 6.96, DARK, false);
  box(body, 4.2, .4, .45, 0, 1.75, 6.75, frame);                                     // bumper
  lights(body, 2.95, 6.9, -6.35, 1.2, .5, .38);
  for (const s of [-1, 1]) { box(body, .5, .06, .08, s * 1.95, 3.0, 4.1, DARK, false); box(body, .16, .7, .1, s * 2.2, 4.6, 5.0, frame); box(body, .08, .1, .12, s * 1.85, 3.9, 5.3, DARK); }
  for (const s of [-1, 1]) box(body, .08, 1.6, .9, s * 1.96, 3.1, 4.1, paint2);      // doors (panel line)
  cyl(body, .12, .12, 2.2, 1.7, 4.8, 2.3, frame, 0, 0, 8);                           // exhaust stack
  box(body, 3.0, .22, .9, 0, 1.4, 5.9, frame);
  // cargo bed + canvas tilt
  for (const s of [-1, 1]) box(body, .14, 1.0, 8.1, s * 1.7, 2.45, -2.4, paint2);
  box(body, 3.5, 1.0, .14, 0, 2.45, -6.4, paint2); box(body, 3.5, 1.0, .14, 0, 2.45, 1.7, paint2);
  for (let i = 0; i < 4; i++) { const o = box(body, 3.4, .1, .12, 0, 3.0 + i * .0, -5.6 + i * 2.2, frame, false); o.visible = true }
  box(body, 3.4, 1.2, 8.0, 0, 3.4, -2.35, canvas);                                   // canvas body
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 8.0, 14, 1, false, -Math.PI / 2, Math.PI), canvas); arch.rotation.x = -Math.PI / 2; arch.scale.set(1, 1, .45); arch.position.set(0, 4.0, -2.35); arch.castShadow = true; body.add(arch);
  for (let i = 0; i < 5; i++) box(body, 3.46, 1.2, .06, 0, 3.4, -5.6 + i * 1.6, vmat(0x5d6344, .95, 0), false); // tie-down ribs
  // interior glimpse: seats + wheel
  seats(body, 3.0, 3.6, 3.0, 2); steeringWheel(body, -.8, 3.9, 4.55);
  cyl(body, .55, .55, .42, 0, 2.45, -6.75, DARK, 0, Math.PI / 2, 12);               // spare wheel on rear
  // wheels: front steered axle + 2 rear axles
  for (const z of [4.9]) for (const s of [-1, 1]) { wheel(root, s * 1.85, R, z, R, wid, true, wheels, front); fender(body, s * 1.85, R * .55, z, R, wid, paint2, s) }
  for (const z of [-1.5, -4.3]) for (const s of [-1, 1]) { wheel(root, s * 1.85, R, z, R, wid, false, wheels); fender(body, s * 1.85, R * .55, z, R, wid, paint2, s) }
  root.userData.door = [3.5, 0, 4.0]; return root;
}

// ---------------------------------------------------------------------------------------------
// GMC pickup (civilian truck). Height 3.9, length ~8.6, width ~3.6.
// ---------------------------------------------------------------------------------------------
function pickup(color = 0xb23a2e) {
  const { root, body, wheels, front } = newVehicle('gmc');
  const paint = vmat(color, .35, .5), paint2 = vmat(color, .45, .4), frame = vmat(0x222428, .7, .4);
  const R = .82, wid = .62;
  box(body, 2.9, .4, 8.2, 0, 1.2, 0, frame);                                         // frame
  box(body, 3.5, .8, 3.2, 0, 1.95, 2.6, paint);                                      // front lower
  box(body, 3.5, .55, 1.8, 0, 2.45, 3.9, paint);                                     // hood
  box(body, 3.4, 1.45, 2.4, 0, 3.15, 1.35, paint);                                   // cab
  box(body, 3.3, .85, .06, 0, 3.35, 2.5, GLASS, false).rotation.x = -.35;
  for (const s of [-1, 1]) box(body, .06, .8, 1.9, s * 1.72, 3.4, 1.35, GLASS, false);
  box(body, 3.0, .8, .06, 0, 3.4, .2, GLASS, false);
  box(body, 3.3, .14, 2.4, 0, 3.9, 1.3, paint2);                                      // roof
  // bed
  box(body, 3.5, .2, 4.2, 0, 1.75, -2.4, paint2);
  for (const s of [-1, 1]) box(body, .18, .95, 4.2, s * 1.66, 2.2, -2.4, paint);
  box(body, 3.5, .95, .18, 0, 2.2, -4.45, paint); box(body, 3.5, .95, .18, 0, 2.2, -.35, paint);
  box(body, 3.8, .35, .4, 0, 1.45, 4.85, CHROME); box(body, 3.8, .3, .4, 0, 1.45, -4.65, CHROME);
  box(body, 2.2, .7, .12, 0, 2.15, 4.7, DARK, false);                                 // grille
  lights(body, 2.15, 4.68, -4.55, 1.35, .6, .35);
  for (const s of [-1, 1]) { box(body, .16, .5, .1, s * 1.98, 3.3, 2.3, frame); box(body, .06, 1.3, .8, s * 1.75, 2.85, 1.2, paint2) }
  seats(body, 2.55, 1.4, 3.0, 2); steeringWheel(body, -.75, 3.2, 2.15);
  for (const s of [-1, 1]) { wheel(root, s * 1.65, R, 3.0, R, wid, true, wheels, front); wheel(root, s * 1.65, R, -2.9, R, wid, false, wheels) }
  for (const s of [-1, 1]) for (const z of [3.0, -2.9]) fender(body, s * 1.65, R * .55, z, R, wid, paint2, s);
  root.userData.door = [2.5, 0, 1.4]; return root;
}

// ---------------------------------------------------------------------------------------------
// Jeep: open top, roll bar, spare on the back. Height 3.4, length ~6.8, width ~3.4.
// ---------------------------------------------------------------------------------------------
function jeep() {
  const { root, body, wheels, front } = newVehicle('jeep');
  const paint = vmat(0x4a5a34, .75, .1), paint2 = vmat(0x3a4728, .8, .1), frame = vmat(0x222428, .7, .4);
  const R = .74, wid = .6;
  box(body, 2.7, .36, 6.4, 0, 1.15, 0, frame);
  box(body, 3.0, .85, 4.5, 0, 1.75, -.55, paint);                                    // tub
  box(body, 3.1, .6, 1.9, 0, 1.95, 2.45, paint);                                     // hood
  box(body, 3.1, .12, 1.9, 0, 2.28, 2.45, paint2);
  box(body, 3.0, .08, 4.3, 0, 1.4, -.55, INTERIOR);
  for (const s of [-1, 1]) box(body, .12, .55, 4.3, s * 1.5, 2.3, -.55, paint2);     // side rails
  box(body, 3.0, .9, .12, 0, 2.7, 1.3, GLASS, false).rotation.x = -.18;              // windscreen
  box(body, .1, 1.0, .1, -1.45, 2.7, 1.3, frame); box(body, .1, 1.0, .1, 1.45, 2.7, 1.3, frame);
  for (const s of [-1, 1]) { box(body, .12, 1.3, .12, s * 1.4, 2.9, -2.2, frame); }   // roll bar
  box(body, 2.9, .12, .12, 0, 3.5, -2.2, frame); for (const s of [-1, 1]) box(body, .12, .12, 3.4, s * 1.4, 3.5, -.5, frame);
  box(body, 3.4, .3, .4, 0, 1.35, 3.55, frame); box(body, 3.3, .3, .35, 0, 1.4, -3.3, frame);
  for (let i = 0; i < 5; i++) box(body, .1, .6, .08, -.8 + i * .4, 2.0, 3.43, DARK, false); // grille slots
  lights(body, 2.15, 3.4, -3.15, 1.2, .5, .5);
  cyl(body, .62, .62, .4, 0, 2.2, -3.55, TYRE, Math.PI / 2, 0, 14);                  // spare
  seats(body, 2.0, .35, 3.0, 2); seats(body, 2.0, -1.5, 3.0, 1); steeringWheel(body, -.75, 2.75, 1.0);
  for (const s of [-1, 1]) { wheel(root, s * 1.62, R, 2.3, R, wid, true, wheels, front); wheel(root, s * 1.62, R, -2.2, R, wid, false, wheels); fender(body, s * 1.62, R * .6, 2.3, R, wid, paint2, s); fender(body, s * 1.62, R * .6, -2.2, R, wid, paint2, s) }
  root.userData.door = [2.2, 0, .3]; return root;
}

// ---------------------------------------------------------------------------------------------
// Civilian car (sedan). Height 2.9, length ~7.4, width ~3.3.
// ---------------------------------------------------------------------------------------------
function sedan(color = 0x2a5ea8) {
  const { root, body, wheels, front } = newVehicle('sedan');
  const paint = vmat(color, .25, .6), frame = vmat(0x1c1e22, .7, .3);
  const R = .62, wid = .5;
  box(body, 3.2, .7, 7.0, 0, 1.25, 0, paint);                                         // lower body
  box(body, 3.1, .5, 2.2, 0, 1.75, 2.4, paint);                                       // hood
  box(body, 3.1, .5, 1.8, 0, 1.78, -2.8, paint);                                      // trunk
  box(body, 2.9, .95, 3.0, 0, 2.3, -.2, paint);                                       // cabin
  box(body, 2.8, .7, .06, 0, 2.3, 1.38, GLASS, false).rotation.x = -.5;
  box(body, 2.7, .7, .06, 0, 2.3, -1.8, GLASS, false).rotation.x = .5;
  for (const s of [-1, 1]) box(body, .06, .65, 2.6, s * 1.46, 2.35, -.2, GLASS, false);
  box(body, 2.8, .1, 2.9, 0, 2.8, -.2, paint);
  box(body, 3.4, .3, .35, 0, 1.0, 3.55, CHROME); box(body, 3.4, .3, .35, 0, 1.0, -3.55, CHROME);
  lights(body, 1.55, 3.52, -3.5, 1.2, .55, .22);
  for (const s of [-1, 1]) box(body, .12, .6, .06, s * 1.62, 1.55, .7, frame, false);
  seats(body, 1.85, .1, 2.8, 2); steeringWheel(body, -.7, 2.45, 1.0);
  for (const s of [-1, 1]) { wheel(root, s * 1.55, R, 2.35, R, wid, true, wheels, front); wheel(root, s * 1.55, R, -2.25, R, wid, false, wheels); fender(body, s * 1.55, R * .6, 2.35, R, wid, paint, s); fender(body, s * 1.55, R * .6, -2.25, R, wid, paint, s) }
  root.userData.door = [2.1, 0, .1]; return root;
}

// ---------------------------------------------------------------------------------------------
// Motorcycle: front fork steers (hub yaws), two big wheels. Height 2.6, length ~4.2.
// ---------------------------------------------------------------------------------------------
function motorcycle() {
  const { root, body, wheels, front } = newVehicle('bike');
  const paint = vmat(0xc4161c, .3, .6), frame = vmat(0x1c1e22, .6, .5);
  const R = .66, wid = .42;
  box(body, .5, .55, 1.6, 0, 1.45, .2, frame);                                        // engine block
  box(body, .6, .7, 1.4, 0, 2.05, .75, paint);                                        // tank
  box(body, .55, .2, 1.7, 0, 2.05, -.95, SEAT);                                       // seat
  box(body, .5, .35, .9, 0, 1.95, -1.75, paint);                                      // tail
  box(body, .1, .1, 2.4, .32, 1.1, -.3, CHROME); cyl(body, .12, .1, .9, .32, 1.1, -1.75, CHROME, Math.PI / 2, 0, 8); // exhaust
  box(body, .1, 1.5, .1, 0, 1.35, 1.35, frame).rotation.x = .38;                      // fork (fixed upper part)
  box(body, 1.3, .08, .08, 0, 2.55, 1.15, frame);                                     // handlebars
  box(body, .35, .25, .2, 0, 2.2, 1.45, LAMP, false); box(body, .26, .14, .1, 0, 1.95, -2.2, TAIL, false);
  box(body, .22, .3, .12, 0, 2.5, 1.0, vmat(0x20262c, .3, .5, {opacity:.7}), false);  // dash
  wheel(root, 0, R, 1.75, R, wid, true, wheels, front); wheel(root, 0, R, -1.65, R, wid, false, wheels);
  box(body, .1, .55, .1, .2, 1.1, 1.62, frame, false); box(body, .1, .55, .1, -.2, 1.1, 1.62, frame, false);
  root.userData.door = [1.2, 0, 0]; return root;
}

export const VEHICLE_KINDS = {
  army: { build: army, label: 'ARMY TRUCK', cls: 'army', h: 5.2 },
  gmc: { build: () => pickup(0xb23a2e), label: 'GMC PICKUP', cls: 'gmc', h: 3.9 },
  jeep: { build: jeep, label: 'MILITARY JEEP', cls: 'gmc', h: 3.4 },
  sedan: { build: () => sedan(0x2a5ea8), label: 'CIVILIAN CAR', cls: 'gmc', h: 2.9 },
  bike: { build: motorcycle, label: 'MOTORCYCLE', cls: 'gmc', h: 2.6 },
};
export function buildVehicle(kind) { return (VEHICLE_KINDS[kind] || VEHICLE_KINDS.army).build() }
// Pickup in a chosen colour for traffic / loot variety.
export const buildPickup = c => pickup(c);

// Spring-damper body motion: pitches with acceleration, rolls in corners, shakes over rough ground.
export function suspension(root, speed, steer, rough, dt) {
  const b = root.userData.body; if (!b) return;
  const u = root.userData.susp || (root.userData.susp = { y: 0, vy: 0, last: speed });
  const acc = (speed - u.last) / Math.max(dt, .001); u.last = speed;
  const target = Math.max(-.06, Math.min(.06, -acc * .0012)) + (rough ? Math.sin(performance.now() * .03) * .02 * Math.min(1, Math.abs(speed) / 15) : 0);
  const k = 90, c = 11; u.vy += ((target - u.y) * k - u.vy * c) * dt; u.y += u.vy * dt;
  b.position.y = u.y * 2; b.rotation.x = u.y * .8; b.rotation.z = Math.max(-.05, Math.min(.05, -steer * speed * .0012));
}
