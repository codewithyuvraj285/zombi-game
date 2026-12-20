// Reusable helpers for building articulated procedural characters (player, zombies, goblins ...).
// Every joint is a THREE.Group pivot; meshes hang from the pivot along -Y so a rotation of the
// joint swings the whole limb. Geometry and materials are cached so many characters share them.
import * as THREE from 'three';

const geoCache = new Map();
export function boxGeo(w, h, d) {
  const k = 'b' + w + ',' + h + ',' + d; let g = geoCache.get(k);
  if (!g) { g = new THREE.BoxGeometry(w, h, d); geoCache.set(k, g) } return g;
}
export function capGeo(r, len) {
  const k = 'c' + r + ',' + len; let g = geoCache.get(k);
  if (!g) { g = new THREE.CapsuleGeometry(r, len, 3, 8); geoCache.set(k, g) } return g;
}
export function cylGeo(rt, rb, h, seg = 8) {
  const k = 'y' + rt + ',' + rb + ',' + h + ',' + seg; let g = geoCache.get(k);
  if (!g) { g = new THREE.CylinderGeometry(rt, rb, h, seg); geoCache.set(k, g) } return g;
}
export function sphGeo(r) {
  const k = 's' + r; let g = geoCache.get(k);
  if (!g) { g = new THREE.SphereGeometry(r, 10, 8); geoCache.set(k, g) } return g;
}

// Tiny 8x8 "pixel" texture: gives flat colours a subtle blocky, Minecraft-like grain.
// Skipped automatically when there is no DOM (unit tests in Node).
const texCache = new Map();
export function pixelTex(base, amount = .08) {
  if (typeof document === 'undefined') return null;
  const k = base + amount; if (texCache.has(k)) return texCache.get(k);
  const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d');
  const col = new THREE.Color(base); let s = 1234567 + (col.getHex() % 997);
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const v = 1 + (r() - .5) * 2 * amount;
    g.fillStyle = `rgb(${Math.min(255, col.r * 255 * v) | 0},${Math.min(255, col.g * 255 * v) | 0},${Math.min(255, col.b * 255 * v) | 0})`;
    g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter;
  t.encoding = THREE.sRGBEncoding; texCache.set(k, t); return t;
}

const matCache = new Map();
export function charMat(color, rough = .85, opts = {}) {
  const k = color + '|' + rough + '|' + (opts.emissive || 0) + '|' + (opts.grain ?? .07); let m = matCache.get(k);
  if (!m) {
    const map = pixelTex(color, opts.grain ?? .07);
    m = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : color, map, roughness: rough, metalness: opts.metal || 0, emissive: opts.emissive || 0 });
    matCache.set(k, m);
  }
  return m;
}

// A mesh that hangs/sits relative to a joint
export function part(parent, geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; parent.add(m); return m;
}
export function joint(parent, x = 0, y = 0, z = 0, name = '') {
  const g = new THREE.Group(); g.position.set(x, y, z); if (name) g.name = name; parent.add(g); return g;
}
export function marker(parent, x, y, z, name) { return joint(parent, x, y, z, name) }

// Releases every geometry/material that is NOT shared through the caches above
export function disposeCharacter(root) {
  root.traverse(o => { if (o.isMesh && o.userData.own) { o.geometry.dispose(); if (o.material.dispose) o.material.dispose() } });
}
