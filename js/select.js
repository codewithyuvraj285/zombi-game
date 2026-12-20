// Free Fire style lobby: swipe (or arrows) through 3D characters and vehicles
import * as THREE from 'three';
import { state } from './state.js';
import { gx } from './view.js';
import { VEH, VEH_IDS } from './models.js';
import { buildVehicle } from './vehicles/ProceduralVehicle.js';
import { buildPlayer } from './characters/ProceduralPlayer.js';
import { PlayerAnimator } from './characters/CharacterAnimator.js';

const LIST = {
  hero: [['new', 'ROOKIE', null], ['old', 'NATHAN', null]], // procedural characters: nothing to download
  veh: VEH_IDS.map(id => [id, VEH[id].label, null]), // procedural vehicles: nothing to download
};
// Everything in the lobby is procedural now, so there is nothing to preload.
export function warmSelect() { return Promise.resolve() }
export function openSelect() {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;z-index:200;background:radial-gradient(circle at 50% 55%,#3b4a63,#0b0e16 75%);color:#fff;font-family:system-ui,sans-serif;touch-action:none';
  const b = 'position:absolute;border:0;border-radius:10px;color:#fff;background:#fff2;font:700 15px system-ui;padding:10px 18px;';
  el.innerHTML = `<button data-t="hero" style="${b}left:16px;top:12px">CHARACTER</button><button data-t="veh" style="${b}left:150px;top:12px">VEHICLE</button><button data-x style="${b}right:16px;top:12px">BACK</button>
  <button data-d="-1" style="${b}left:12px;top:45%;font-size:30px">‹</button><button data-d="1" style="${b}right:12px;top:45%;font-size:30px">›</button>
  <div style="position:absolute;left:0;right:0;bottom:70px;text-align:center;font:800 24px system-ui;pointer-events:none"></div><button data-ok style="${b}left:50%;bottom:16px;transform:translateX(-50%);background:#f2a81c;color:#111;min-width:180px"></button>`;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.outputEncoding = THREE.sRGBEncoding; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(innerWidth, innerHeight);
  r.domElement.style.cssText = 'position:absolute;inset:0'; el.prepend(r.domElement); document.body.appendChild(el);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, .1, 100), stage = new THREE.Group();
  const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(3, 5, 6);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, .2, 48), new THREE.MeshStandardMaterial({ color: 0x222a3a })); pad.position.y = -.11;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334466, 1.4), sun, pad, stage); cam.position.set(0, 2.1, 8.5); cam.lookAt(0, 1.2, 0);
  let tab = 'hero', i = 0, mixer = null, preview = null, slide = 0, last = performance.now(), from = null, open = true;
  const name = el.querySelector('div'), ok = el.querySelector('[data-ok]');
  function show(dir = 0) {
    const [id, label, file] = LIST[tab][i];
    name.textContent = label; ok.textContent = state.CFG[tab] === id ? 'SELECTED ✓' : 'SELECT'; stage.clear(); mixer = null; slide = dir * 4;
    preview = null;
    if (tab === 'hero') { // procedural hero: built instantly and walked in place with the real gait animator
      const rig = buildPlayer(id), pv = new THREE.Group(), w = new THREE.Group(); pv.add(rig.root); w.add(pv); w.scale.setScalar(2.7 / 1.75);
      const an = new PlayerAnimator(rig, pv); an.worldScale = w.scale.x * rig.scale; stage.add(w); preview = { an, w }; return;
    }
    if (tab === 'veh') { // procedural vehicle: built instantly, wheels spin on the turntable
      const v = buildVehicle(id), w = new THREE.Group(); w.add(v);
      const size = new THREE.Box3().setFromObject(v).getSize(new THREE.Vector3());
      w.scale.setScalar(4.8 / Math.max(size.x, size.z)); w.updateMatrixWorld(true);
      const b2 = new THREE.Box3().setFromObject(w), c = b2.getCenter(new THREE.Vector3()); w.position.set(-c.x, -b2.min.y, -c.z);
      stage.add(w); preview = { spin: v.userData.wheels };
    }
  }
  const move = d => { i = (i + d + LIST[tab].length) % LIST[tab].length; show(d) };
  const close = () => { open = false; r.dispose(); r.forceContextLoss(); el.remove() };
  el.onclick = e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.t) { tab = t.dataset.t; i = Math.max(0, LIST[tab].findIndex(x => x[0] === state.CFG[tab])); show() }
    else if (t.dataset.d) move(+t.dataset.d);
    else if (t.hasAttribute('data-x')) { const changed = el.dataset.changed; close(); if (changed) location.reload() }
    else { const id = LIST[tab][i][0]; if (state.CFG[tab] !== id) { state.CFG[tab] = id; el.dataset.changed = 1; try { localStorage.setItem('itg_truck', JSON.stringify(state.CFG)) } catch (x) {} } ok.textContent = 'SELECTED ✓' }
  };
  r.domElement.onpointerdown = e => { from = gx(e); r.domElement.setPointerCapture(e.pointerId) };
  r.domElement.onpointerup = e => { if (from === null) return; const d = gx(e) - from; from = null; if (Math.abs(d) > 40) move(d < 0 ? 1 : -1) };
  (function loop(now) {
    if (!open) return; requestAnimationFrame(loop);
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000 || 0)); last = now;
    slide *= Math.exp(-8 * dt); stage.position.x = slide; if (mixer) mixer.update(dt);
    if (preview && preview.an) { preview.an.update(dt, { speed: 3.4, grounded: true, hp: 100 }); preview.an.groundFix(preview.w, 0, dt, false) }
    if (preview && preview.spin) for (const x of preview.spin) x.rotation.x += dt * 4;
    if (stage.children[0]) stage.rotation.y += dt * .5;
    r.render(scene, cam);
  })(last);
  i = Math.max(0, LIST.hero.findIndex(x => x[0] === state.CFG.hero)); show();
}
