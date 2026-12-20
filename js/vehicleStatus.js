// Fuel + damage for the player's vehicle. Fuel burns with the throttle, impacts wear the hull down,
// a wrecked hull smokes and the engine dies at 0. Parking next to the Guild hall refuels and repairs.
import { state } from './state.js';
import { puff } from './effects.js';
import { heightAt } from './terrain.js';
import { feed, say } from './hud.js';

let el = null, smokeT = 0, warned = 0;
const bar = (v, c) => `<span style="display:inline-block;width:70px;height:7px;background:#0008;border:1px solid #000;border-radius:3px;vertical-align:middle;overflow:hidden"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, v))}%;background:${c}"></i></span>`;

export function initVehicleState() { if (state.fuel == null) state.fuel = 100; if (state.vhp == null) state.vhp = 100 }
export const canDrive = () => (state.fuel == null || state.fuel > 0) && (state.vhp == null || state.vhp > 0);

// impact = speed lost in a crash (game speed units). Returns damage dealt to the hull.
export function vehicleHit(impact) {
  initVehicleState(); const d = Math.max(0, (impact - 14) * .55); if (d <= 0) return 0;
  state.vhp = Math.max(0, state.vhp - d); if (state.vhp <= 0) say('ENGINE DEAD · REPAIR AT THE GUILD'); return d;
}

export function vehicleTick(dt, driving) {
  if (!el) {
    el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:50%;bottom:92px;transform:translateX(-50%);z-index:25;display:none;padding:6px 12px;border-radius:10px;background:#000a;color:#fff;font:800 12px system-ui;letter-spacing:.06em;pointer-events:none;white-space:nowrap';
    document.body.appendChild(el);
  }
  if (!driving || !state.running || state.home) { el.style.display = 'none'; return }
  initVehicleState(); const p = state.player.position, sp = Math.abs(state.speed || 0);
  // burn: idle trickle + throttle
  if (state.fuel > 0) state.fuel = Math.max(0, state.fuel - dt * (.05 + (state.keys && state.keys.gas ? .05 + sp * .0016 : 0)));
  if (state.fuel <= 0 && warned !== 1) { warned = 1; say('OUT OF FUEL · REFUEL AT THE GUILD') }
  else if (state.fuel < 15 && state.fuel > 0 && warned !== 2) { warned = 2; feed('LOW FUEL', 'warn') }
  if (state.fuel > 20) warned = 0;
  // service station: park at the guild hall
  const g = state.guild && state.guild.position;
  if (g && sp < 3 && Math.hypot(p.x - g.x, p.z - g.z) < 34 && (state.fuel < 100 || state.vhp < 100)) {
    const f = state.fuel < 100; state.fuel = Math.min(100, state.fuel + 22 * dt); state.vhp = Math.min(100, state.vhp + 12 * dt);
    if (f && warned !== 3) { warned = 3; feed('REFUELLING + REPAIRS', 'heal') }
  }
  if (state.vhp < 35) { smokeT -= dt; if (smokeT <= 0) { smokeT = .22; puff(p.x, 3.2 + heightAt(p.x, p.z), p.z, state.vhp < 15 ? 0x1a1a1a : 0x6a6a6a, 2) } }
  el.style.display = 'block';
  el.innerHTML = 'FUEL ' + bar(state.fuel, state.fuel < 20 ? '#e23b3b' : '#e2b13b') + ' &nbsp; HULL ' + bar(state.vhp, state.vhp < 35 ? '#e23b3b' : '#5fd06a');
}
