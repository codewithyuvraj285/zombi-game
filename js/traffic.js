import * as THREE from 'three';
import { state } from './state.js';
import { crash } from './game.js';
import { say } from './hud.js';

export function placeTraffic(t,z){const kind=pick_(state.carrierBag),oneway=state.CFG.road==='one';t.dir=oneway||Math.random()<.55?1:-1;
 t.lane=oneway?(Math.random()<.5?-state.LANE:state.LANE):t.dir>0?-state.LANE:state.LANE;
 for(let i=0;i<20&&state.traffic.some(o=>o!==t&&o.lane===t.lane&&Math.abs(o.mesh.position.z-z)<60);i++)z-=62;
 if(t.kind!==kind){if(t.mesh)state.scene.remove(t.mesh);t.kind=kind;t.mesh=kind.g.clone();state.scene.add(t.mesh)}
 t.mesh.visible=!state.home;const faceBack=t.dir>0;t.mesh.rotation.y=faceBack?Math.PI:0;
 // clamp so the body never leaves the lane
 t.mesh.position.set(t.lane+(t.kind.hw<1.2?Math.sign(t.lane)*1.2:0),0,z);
 t.z0=faceBack?-kind.len[1]:kind.len[0];t.z1=faceBack?-kind.len[0]:kind.len[1];t.speed=kind.speed[0]+Math.random()*(kind.speed[1]-kind.speed[0]);t.passed=false;t.yield=0}
export const pick_=a=>a[Math.random()*a.length|0];
export function spawnTraffic(z){const t={};state.traffic.push(t);placeTraffic(t,z)}
export function updateTraffic(dt,move){const pz=state.player.position.z,px=state.player.position.x;
 for(const t of state.traffic){const p=t.mesh.position;
  if(p.z>-200){let lead=null;for(const o of state.traffic){if(o===t||o.lane!==t.lane||o.dir!==t.dir)continue;const gap=(p.z-o.mesh.position.z)*t.dir;if(gap>0&&gap<24){lead=o;break}}if(lead)t.speed=Math.min(t.speed,lead.speed*.97)}
  p.z+=move*2.5-t.dir*t.speed*dt*.55;
  if(t.yield>0){t.yield-=dt;p.x=THREE.MathUtils.damp(p.x,t.lane-2.4,2,dt)}
  const dx=Math.abs(p.x-px);
  if(dx<t.kind.hw+2&&p.z+t.z1>pz-5.8&&p.z+t.z0<pz+7){crash(t);if(state.gameOver)return}
  if(!t.passed&&p.z+t.z0>pz+7&&state.speed>5){t.passed=true;if(dx<t.kind.hw+3.6){state.combo=Math.min(5,state.combo+1);state.comboT=5;state.score+=50*state.combo;say('CLOSE PASS x'+state.combo)}else state.score+=10*state.combo}
  if(p.z<-620||p.z>70)placeTraffic(t,-360-Math.random()*200)}}

export function bootTraffic() {
state.LANE=4;
}
