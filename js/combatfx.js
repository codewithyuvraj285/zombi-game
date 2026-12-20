// Combat feedback: floating damage numbers, enemy health bars and shock-wave rings.
// DOM elements and meshes are pooled (nothing is created per hit after warm-up).
import * as THREE from 'three';
import { state } from './state.js';
import { heightAt } from './terrain.js';

const nums = [], bars = [], rings = [], v = new THREE.Vector3();
let host = null, ringGeo = null;

function root() {
  if (host) return host;
  host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:30;overflow:hidden;font-family:system-ui,sans-serif';
  document.body.appendChild(host); return host;
}
function toScreen(x, y, z) {
  const c = state.camera, r = state.renderer && state.renderer.domElement.getBoundingClientRect(); if (!c || !r) return null;
  v.set(x, y + heightAt(x, z), z).project(c); // y is measured from the ground under (x,z) if (v.z > 1 || v.z < -1) return null;
  return [r.left + (v.x * .5 + .5) * r.width, r.top + (-v.y * .5 + .5) * r.height];
}

export function damageNumber(x, y, z, text, crit) {
  let n = nums.find(o => o.t <= 0);
  if (!n) { if (nums.length >= 14) return; const el = document.createElement('div'); el.style.cssText = 'position:absolute;font-weight:900;text-shadow:0 2px 4px #000;white-space:nowrap;will-change:transform,opacity'; root().appendChild(el); n = { el, t: 0 }; nums.push(n) }
  Object.assign(n, { t: .8, x: x + (Math.random() - .5) * .8, y, z, age: 0 });
  n.el.textContent = crit ? text + '!' : text; n.el.style.color = crit ? '#ffd24a' : '#fff'; n.el.style.fontSize = crit ? '26px' : '18px'; n.el.style.display = 'block';
}

export function ringFx(x, z, radius, color = 0xffaa40) {
  if (!state.scene) return;
  let r = rings.find(o => o.t <= 0);
  if (!r) {
    if (rings.length >= 4) return; ringGeo = ringGeo || new THREE.RingGeometry(.85, 1, 40);
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.frustumCulled = false; state.scene.add(m); r = { m, t: 0 }; rings.push(r);
  }
  r.t = .5; r.max = radius; r.m.material.color.setHex(color); r.m.position.set(x, .15 + heightAt(x, z), z); r.m.visible = true;
}

function bar(i) {
  if (bars[i]) return bars[i];
  const el = document.createElement('div'); el.style.cssText = 'position:absolute;width:64px;height:8px;margin:-4px 0 0 -32px;background:#000a;border:1px solid #000;border-radius:3px;overflow:hidden;display:none';
  const fill = document.createElement('div'); fill.style.cssText = 'height:100%;width:100%;background:#e23b3b'; el.appendChild(fill);
  const lab = document.createElement('div'); lab.style.cssText = 'position:absolute;left:50%;top:-16px;transform:translateX(-50%);font:800 11px system-ui;color:#fff;text-shadow:0 1px 3px #000;white-space:nowrap;display:none';
  root().appendChild(el); root().appendChild(lab); return (bars[i] = { el, fill, lab });
}

export function fxUpdate(dt) {
  for (const n of nums) {
    if (n.t <= 0) continue; n.t -= dt; n.age += dt;
    const s = toScreen(n.x, n.y + n.age * 1.6, n.z);
    if (n.t <= 0 || !s) { n.el.style.display = 'none'; n.t = 0; continue }
    n.el.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,-50%)`; n.el.style.opacity = Math.min(1, n.t * 3);
  }
  for (const r of rings) {
    if (r.t <= 0) continue; r.t -= dt; const p = 1 - Math.max(0, r.t) / .5;
    r.m.scale.setScalar(Math.max(.1, r.max * p)); r.m.material.opacity = (1 - p) * .8; if (r.t <= 0) r.m.visible = false;
  }
  // health bars: enemies hit in the last few seconds, plus any boss that is hunting the player
  let k = 0; const list = state.zombies || [];
  if (!state.running || state.paused || state.home) { for (const b of bars) { b.el.style.display = 'none'; b.lab.style.display = 'none' } return }
  for (const z of list) {
    if (k >= 6) break; if (z.state === 'down' || z.state === 'gone' || !z.hpMax) continue;
    const boss = z.hpMax > 800, show = z.barT > 0 || (boss && z.state === 'chase'); if (!show) continue;
    const s = toScreen(z.x, (z.hpMax > 800 ? 7 : 4.2) * (z.kind.startsWith('g') ? .6 : 1), z.z); if (!s) continue;
    const b = bar(k++), pct = Math.max(0, z.hp / z.hpMax);
    b.el.style.display = 'block'; b.el.style.transform = `translate(${s[0]}px,${s[1]}px)`; b.fill.style.width = pct * 100 + '%'; b.fill.style.background = boss ? '#c02bd8' : pct > .5 ? '#e23b3b' : '#ff8a2b';
    b.el.style.width = boss ? '120px' : '64px'; b.el.style.marginLeft = boss ? '-60px' : '-32px';
    b.lab.style.display = boss ? 'block' : 'none'; if (boss) { b.lab.textContent = (z.kind === 'zboss' ? 'ZOMBIE TYRANT' : z.kind === 'gking' ? 'GOBLIN KING' : 'GIANT SLIME'); b.lab.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,0)` }
  }
  for (let i = k; i < bars.length; i++) { bars[i].el.style.display = 'none'; bars[i].lab.style.display = 'none' }
}
export function fxClear() { for (const n of nums) { n.t = 0; n.el.style.display = 'none' } for (const b of bars) { b.el.style.display = 'none'; b.lab.style.display = 'none' } for (const r of rings) { r.t = 0; r.m.visible = false } }
