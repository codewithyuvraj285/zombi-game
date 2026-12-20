// Zombie dog: procedural quadruped (js/characters/EnemyRigs.js buildDog), pooled with the other enemies.
import { poseZombie } from './zombieModel.js';
export function loadDog() {}
export function hideDog() {} // zombieModel's hideZombies() rewinds every pool, dogs included
export function poseDog(z, dt) { poseZombie(z, 0, dt) }
