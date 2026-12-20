// Enemy models are fully procedural (see js/characters/EnemyRigs.js): no GLB, no download, no async step.
// Rigs are pooled per kind. zUpdate() calls hideZombies() at the start of every frame, which rewinds the
// pools; poseZombie() then hands out the next free rig of the kind and poses it, so the number of
// rigs ever created equals the largest number of that kind visible at once (never thousands).
import * as THREE from 'three';
import { state } from './state.js';
import { buildEnemy } from './characters/EnemyRigs.js';
import { animateEnemy } from './characters/EnemyAnimator.js';
import { contactShadow } from './weather.js';
import { heightAt } from './terrain.js';

const pools = new Map();
const POOL_MAX = 18;

export function loadZombie() { state.zModels = state.zModels || [] } // truthy: tells zombieAI the procedural rigs are ready
export function hideZombies() { for (const p of pools.values()) { for (const r of p.list) r.holder.visible = false; p.n = 0 } }

function acquire(kind) {
  let p = pools.get(kind); if (!p) { p = { list: [], n: 0 }; pools.set(kind, p) }
  if (p.n < p.list.length) return p.list[p.n++];
  if (p.list.length >= POOL_MAX) return null;
  const r = buildEnemy(kind), holder = new THREE.Group();
  holder.add(r.root); holder.rotation.order = 'YXZ';
  r.blob = contactShadow(1.7 * Math.max(.6, r.k / 1.85) * (r.type === 'slime' ? 1.1 : 1), .34); holder.add(r.blob);
  r.holder = holder; state.scene.add(holder); p.list.push(r); p.n++;
  return r;
}

// Optional hook for other systems (HUD, bosses) to find the rig drawn for a given enemy this frame.
export function poseZombie(z, i, dt) {
  if (z.state === 'gone') return;
  const r = acquire(z.kind); if (!r) return;
  const dead = z.state === 'down';
  r.holder.visible = true; r.blob.visible = !(dead && r.type === 'humanoid');
  r.holder.position.set(z.x, (z.lift || 0) + heightAt(z.x, z.z), z.z); r.holder.rotation.y = z.a;
  animateEnemy(r, z, dt);
}
