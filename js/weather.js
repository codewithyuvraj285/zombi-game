// Weathering and atmosphere: grime texture for vehicles, floating dust, film grain.
import * as THREE from 'three';
import { state } from './state.js';

let tex = null;
// white base with dirt at the bottom, rust specks and rain streaks; multiplies the paint colour
export function grime() {
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = (a, b) => a + Math.random() * (b - a);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(120,110,95,.0)'); gr.addColorStop(.55, 'rgba(120,105,85,.08)'); gr.addColorStop(1, 'rgba(70,56,42,.5)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) { // rain streaks running down
    const x = r(0, 256), y = r(0, 160), l = r(30, 110);
    const s = g.createLinearGradient(0, y, 0, y + l); s.addColorStop(0, 'rgba(60,45,35,.0)'); s.addColorStop(1, 'rgba(60,45,35,' + r(.05, .16) + ')');
    g.fillStyle = s; g.fillRect(x, y, r(1, 3), l);
  }
  for (let i = 0; i < 380; i++) { // rust and chipped paint
    g.fillStyle = Math.random() < .55 ? 'rgba(122,62,28,' + r(.2, .6) + ')' : 'rgba(40,34,30,' + r(.15, .4) + ')';
    g.beginPath(); g.ellipse(r(0, 256), r(80, 256), r(.6, 3), r(.5, 2.2), r(0, 3), 0, 7); g.fill();
  }
  tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- reflection environment (procedural sky -> PMREM) so paint, glass and metal reflect the sky ----------
let envRT = null;
export function updateEnv(day) {
  if (!state.renderer || !state.Q || !state.scene) return;
  if (!state.Q.fx) { state.scene.environment = null; return }
  if (day === undefined) day = state.CFG.sky === 'day';
  try {
    const sc = new THREE.Scene(), geo = new THREE.SphereGeometry(40, 24, 14), pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    const top = new THREE.Color(day ? 0x5f7f9c : 0x0a1030), mid = new THREE.Color(day ? 0xb6bfbd : 0x1a2250), low = new THREE.Color(day ? 0x4a4637 : 0x05070f), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 40;
      if (y > 0) c.copy(mid).lerp(top, Math.pow(y, .6)); else c.copy(mid).lerp(low, Math.min(1, -y * 3));
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sun = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8), new THREE.MeshBasicMaterial({ color: day ? 0xfff0cf : 0xaebcff }));
    sun.position.copy(state.sun.position).normalize().multiplyScalar(34); sc.add(sun);
    const pm = new THREE.PMREMGenerator(state.renderer), rt = pm.fromScene(sc, .02); pm.dispose();
    geo.dispose();
    if (envRT) envRT.dispose();
    envRT = rt; state.scene.environment = rt.texture;
  } catch (e) { console.warn('Reflection environment unavailable', e); state.scene.environment = null }
}

// ---------- soft contact shadow under characters ----------
let blobTex = null;
export function contactShadow(size = 1.6, opacity = .38) {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    r.addColorStop(0, 'rgba(0,0,0,.9)'); r.addColorStop(.55, 'rgba(0,0,0,.4)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = .04; m.renderOrder = 2; m.name = 'contact';
  return m;
}

// ---------- floating dust, drifting smoke from burning wrecks, flashlight ----------
const N = 260, BOX = 46, SC = 4, SP = 14, CELL = 120;
let pts, off, vel, smoke = [], cols = [], cellKey = '', torch;
const hash = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };

export function bootWeather() {
  const geo = new THREE.BufferGeometry();
  off = new Float32Array(N * 3); vel = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    off[i * 3] = (Math.random() - .5) * BOX; off[i * 3 + 1] = Math.random() * 14; off[i * 3 + 2] = (Math.random() - .5) * BOX;
    vel[i * 3] = (Math.random() - .3) * .5; vel[i * 3 + 1] = -.05 - Math.random() * .12; vel[i * 3 + 2] = (Math.random() - .5) * .4;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), rg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, 'rgba(255,255,255,.9)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 32, 32);
  const dot = new THREE.CanvasTexture(c);
  const m = new THREE.PointsMaterial({ map: dot, size: .26, transparent: true, opacity: .42, depthWrite: false, color: 0xe6e0cf, sizeAttenuation: true });
  pts = new THREE.Points(geo, m); pts.frustumCulled = false; pts.renderOrder = 5; pts.visible = false;
  state.scene.add(pts);

  const sc2 = document.createElement('canvas'); sc2.width = sc2.height = 64;
  const sg = sc2.getContext('2d'), sr = sg.createRadialGradient(32, 32, 4, 32, 32, 31);
  sr.addColorStop(0, 'rgba(70,66,62,.85)'); sr.addColorStop(.6, 'rgba(70,66,62,.35)'); sr.addColorStop(1, 'rgba(70,66,62,0)');
  sg.fillStyle = sr; sg.fillRect(0, 0, 64, 64);
  const st = new THREE.CanvasTexture(sc2);
  for (let i = 0; i < SC * SP; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0, fog: true }));
    sp.visible = false; sp.renderOrder = 4; sp.userData = { col: i / SP | 0, t: (i % SP) / SP, spin: Math.random() };
    state.scene.add(sp); smoke.push(sp);
  }
  torch = new THREE.SpotLight(0xfff0d2, 260, 60, .4, .6, 1.5);
  torch.visible = false; state.scene.add(torch, torch.target);
  state.torchOn = state.CFG && state.CFG.sky === 'night';
  addEventListener('keydown', e => { if ((e.key || '').toLowerCase() === 'l' && !(e.target && e.target.tagName === 'INPUT')) toggleTorch() });
  const tb = document.getElementById('torchBtn');
  if (tb) tb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); toggleTorch() });
  const hero = state.man; if (hero && !hero.getObjectByName('contact')) hero.add(contactShadow(1.9, .42));
}
export function toggleTorch() { state.torchOn = !state.torchOn; const b = document.getElementById('torchBtn'); if (b) b.classList.toggle('on', state.torchOn) }

function placeColumns(cp) {
  const cx = Math.floor(cp.x / CELL), cz = Math.floor(cp.z / CELL), key = cx + ',' + cz;
  if (key === cellKey) return; cellKey = key; cols = [];
  for (let gx = -2; gx <= 2; gx++) for (let gz = -2; gz <= 2; gz++) {
    const X = cx + gx, Z = cz + gz;
    if (hash(X, Z, 7) < .2) cols.push({ x: (X + .15 + hash(X, Z, 8) * .7) * CELL, z: (Z + .15 + hash(X, Z, 9) * .7) * CELL, d: Math.hypot(gx, gz) });
  }
  cols.sort((a, b) => a.d - b.d); cols.length = Math.min(cols.length, SC);
}

export function updateWeather(dt) {
  if (!pts) return;
  const fx = state.Q ? state.Q.fx : 1, live = !!state.openOn && !state.home && fx > 0;
  pts.visible = live;
  const cp = state.camera.position;
  if (live) {
    const n = Math.round(N * [0, .35, .7, 1][fx]), p = pts.geometry.attributes.position.array;
    pts.geometry.setDrawRange(0, n);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) off[i * 3 + k] += vel[i * 3 + k] * dt;
      if (off[i * 3 + 1] < 0) off[i * 3 + 1] += 14;
      for (const k of [0, 2]) { if (off[i * 3 + k] > BOX / 2) off[i * 3 + k] -= BOX; else if (off[i * 3 + k] < -BOX / 2) off[i * 3 + k] += BOX }
      p[i * 3] = cp.x + off[i * 3]; p[i * 3 + 1] = off[i * 3 + 1]; p[i * 3 + 2] = cp.z + off[i * 3 + 2];
    }
    pts.geometry.attributes.position.needsUpdate = true;
  }
  // smoke columns (high / ultra only)
  const smokeOn = live && fx >= 2 && !state.paused;
  if (live && fx >= 2) placeColumns(cp);
  for (const s of smoke) {
    const col = cols[s.userData.col];
    if (!live || fx < 2 || !col) { s.visible = false; continue }
    s.visible = true;
    if (smokeOn) s.userData.t = (s.userData.t + dt * .07) % 1;
    const t = s.userData.t;
    s.position.set(col.x + Math.sin(t * 6 + s.userData.spin * 9) * 1.2 + t * 9, .5 + t * 24, col.z + Math.cos(t * 5 + s.userData.spin * 9) * 1.2 + t * 3);
    s.scale.setScalar(3 + t * 11);
    s.material.opacity = Math.min(1, t * 7) * (1 - t) * .34;
    s.material.rotation = t * 2 + s.userData.spin * 6;
  }
  // flashlight follows the camera while on foot
  const on = !!state.torchOn && !!state.openOn && !!state.foot && !state.home;
  const want = fx > 0 && (on || state.CFG.sky === 'night'); if (torch.visible !== want) torch.visible = want; // stays lit-in-scene at night so toggling never recompiles shaders
  torch.intensity = on ? 260 : 0;
  if (on) {
    torch.position.copy(cp); torch.position.y -= .25;
    state.camera.getWorldDirection(torch.target.position).multiplyScalar(30).add(cp);
  }
  const tb = document.getElementById('torchBtn'); if (tb && tb.classList.contains('on') !== !!state.torchOn) tb.classList.toggle('on', !!state.torchOn);
}
