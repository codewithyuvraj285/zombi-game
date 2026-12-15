// Free Fire style lobby: swipe (or arrows) through 3D characters and vehicles
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { state } from './state.js';
import { gx } from './view.js';
import { VEH } from './models.js';
import { track } from './loading.js';

const LIST = {
  hero: [['new', 'ROOKIE', 'characters/hero2'], ['old', 'NATHAN', 'characters/hero']],
  veh: [['army', 'ARMY TRUCK', 'vehicles/army'], ['gmc', 'GMC PICKUP', 'vehicles/gmc']],
};
const cache = {};
// One shared loader for the lobby: every model is downloaded once, parsed once and kept in memory.
// Cache.enabled also lets the game's own loaders reuse the same downloaded bytes.
THREE.Cache.enabled = true;
const pend = {}, listeners = {}, glbUrl = f => new URL('../assets/' + f + '.glb', import.meta.url).href;
export function getGLB(file, onProgress) {
  if (cache[file]) return Promise.resolve(cache[file]);
  if (onProgress) (listeners[file] = listeners[file] || new Set()).add(onProgress);
  return pend[file] || (pend[file] = new Promise((res, rej) => new GLTFLoader().load(glbUrl(file),
    g => { cache[file] = g; delete pend[file]; res(g) },
    e => { const L = listeners[file]; if (L) L.forEach(f => f(e)) },
    e => { delete pend[file]; rej(e) })));
}
// Called once after the home screen is up: fetch the vehicles (small first) in the background,
// so opening CHARACTER · VEHICLE shows them instantly instead of starting the download on tap.
export function warmSelect() {
  // Preload both character choices and both vehicle choices before the main menu
  // appears. Each task participates in the same 100% loading gate as gameplay models.
  const files = [...LIST.hero, ...LIST.veh].map(([, , file]) => file);
  return Promise.all(files.map(async file => {
    const t = track('lobby:' + file, 1);
    try { await getGLB(file); }
    catch (e) { console.warn('Lobby asset failed: ' + file, e); }
    finally { t.finish(); }
  }));
}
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
  let tab = 'hero', i = 0, mixer = null, slide = 0, last = performance.now(), from = null, open = true;
  const name = el.querySelector('div'), ok = el.querySelector('[data-ok]');
  function show(dir = 0) {
    const [id, label, file] = LIST[tab][i];
    name.textContent = label; ok.textContent = state.CFG[tab] === id ? 'SELECTED ✓' : 'SELECT'; stage.clear(); mixer = null; slide = dir * 4;
    const put = g => {
      if (LIST[tab][i][2] !== file) return;
      const s = g.scene, w = new THREE.Group(); w.add(s);
      if (tab === 'veh') w.rotation.y = VEH[id].rot;
      mixer = null;
      const clip = g.animations.find(a => /^walk$/i.test(a.name)) || g.animations[0];
      if (clip) { mixer = new THREE.AnimationMixer(s); mixer.clipAction(new THREE.AnimationClip('w', clip.duration, clip.tracks.filter(t => t.name.endsWith('.quaternion')))).play(); mixer.update(0) }
      const measure = () => { w.updateMatrixWorld(true); const bx = new THREE.Box3(), v = new THREE.Vector3();
        s.traverse(o => { if (o.isBone) bx.expandByPoint(o.getWorldPosition(v)) });
        return bx.isEmpty() ? bx.setFromObject(w) : bx };
      let box = measure(); const size = box.getSize(new THREE.Vector3());
      w.scale.multiplyScalar(tab === 'hero' ? 2.7 / size.y : 4.8 / Math.max(size.x, size.z));
      box = measure(); const c = box.getCenter(new THREE.Vector3());
      w.position.sub(new THREE.Vector3(c.x, box.min.y - (tab === 'hero' ? .08 : 0), c.z));
      stage.clear(); stage.add(w);
    };
    const ref = LIST[tab][i];
    if (cache[file]) put(cache[file]);
    else {
      name.textContent = label + '  ·  Loading…';
      getGLB(file, e => { if (LIST[tab][i] === ref && e.total) name.textContent = label + '  ·  ' + Math.round(e.loaded / e.total * 100) + '%' })
        .then(g => { if (LIST[tab][i] === ref) { name.textContent = label; put(g) } })
        .catch(() => { if (LIST[tab][i] === ref) name.textContent = label + '  ·  failed, swipe to retry' });
    }
    // start the neighbours downloading right away so the next swipe is instant
    for (const [, , f] of LIST[tab]) if (!cache[f] && !pend[f]) getGLB(f).catch(() => {});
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
    if (stage.children[0]) stage.rotation.y += dt * .5;
    r.render(scene, cam);
  })(last);
  i = Math.max(0, LIST.hero.findIndex(x => x[0] === state.CFG.hero)); show();
}
