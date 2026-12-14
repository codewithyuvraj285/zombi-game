// Modular character integration: drop a GLB into public/characters/ and list it in public/characters/manifest.json.
// prepareCharacter() normalises scale + ground contact, tidies PBR materials and maps animation clips to
// idle / walk / run / attack / death, so any rigged GLB can be used without touching game code.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const base = () => new URL('./characters/', document.baseURI).href;
const PATTERNS = {
  idle: /idle|stand|breath|rest/i, walk: /walk|shamble|limp|crawl/i, run: /run|sprint|chase|jog/i,
  attack: /attack|punch|bite|claw|swipe|strike|slash/i, death: /death|die|dying|dead|fall/i,
};

// manifest.json: { "characters": [ { id, role, file, height, weight, tint, enabled, clips:{idle:["Idle"],...} } ] }
export async function loadManifest() {
  try {
    const r = await fetch(base() + 'manifest.json', { cache: 'no-cache' });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.characters || []).filter(c => c && c.file && c.enabled !== false);
  } catch (e) { return [] }
}
export const loadModel = file => new Promise((res, rej) => new GLTFLoader().load(base() + file, res, undefined, rej));

function findClip(clips, key, cfg) {
  const want = cfg.clips && cfg.clips[key];
  if (want) for (const w of [].concat(want)) { const c = clips.find(c => c.name === w || c.name.toLowerCase() === String(w).toLowerCase()); if (c) return c }
  return clips.find(c => PATTERNS[key].test(c.name)) || null;
}

export function prepareCharacter(gltf, cfg = {}) {
  const scene = gltf.scene;
  let material = null;
  scene.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
    const m = o.material; if (!m) return;
    for (const k of ['map', 'emissiveMap']) if (m[k]) { m[k].encoding = THREE.LinearEncoding; m[k].anisotropy = 4 } // same colour handling as the hero / zombie / dog
    if (m.isMeshStandardMaterial) {
      if (!m.metalnessMap) m.metalness = Math.min(m.metalness, .1); // FBX->GLB exports often arrive fully metallic (black skin)
      if (!m.roughnessMap) m.roughness = Math.max(m.roughness, .6);
      if (cfg.tint) m.color.set(cfg.tint);
      m.needsUpdate = true;
    }
    material = material || m;
  });
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene), h = Math.max(.01, box.max.y - box.min.y);
  const scale = (cfg.height || 3.1) / h; // the player stands 3.28 units tall
  const clips = {};
  for (const k of Object.keys(PATTERNS)) { const c = findClip(gltf.animations, k, cfg); if (c) clips[k] = c }
  if (!clips.idle && gltf.animations[0]) clips.idle = gltf.animations[0];
  return { scene, material, scale, offsetY: -box.min.y * scale, clips, id: cfg.id, weight: cfg.weight || 1 };
}
