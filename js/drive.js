// Phase 3: pedal smoothing, body tilt, and the get-in / get-out transition
import { state } from './state.js';
import { blocked } from './physics.js';
import { pose } from './animation.js';
import { VEH_SCALE, CAR_K } from './models.js';
import { heightAt } from './terrain.js';

const ramp=(a,on,dt,up,down)=>a+((on?1:0)-a)*(1-Math.exp(-(on?up:down)*dt));
export function pedals(dt){state.gas=ramp(state.gas||0,state.keys.gas,dt,4,9);state.brk=ramp(state.brk||0,state.keys.brake,dt,7,12)}

// nose lifts on acceleration, dips on braking, body leans out of corners (v = speed in units/s)
export function tilt(veh,v,dt,pitch=0){const u=veh.userData,k=1-Math.exp(-6*dt),acc=(v-(u.lastV||0))/Math.max(dt,.001),c=(n,m)=>Math.max(-m,Math.min(m,n));u.lastV=v;
 veh.rotation.order='YXZ';veh.rotation.x+=(c(-acc*.0016,.035)+pitch-veh.rotation.x)*k;veh.rotation.z+=(c(-state.steer*v*.0022,.045)-veh.rotation.z)*k}
export function levelOut(veh){veh.rotation.x=veh.rotation.z=0;veh.userData.lastV=0}

// point beside a vehicle: side +1 right / -1 left, "out" units from its centre line
function beside(v,side,out){const y=v.userData.yaw||0,fwd=v===state.player&&state.CFG.veh==='army'?3.5*VEH_SCALE:0;
 return{x:v.position.x-Math.sin(y)*fwd+Math.cos(y)*side*out,z:v.position.z-Math.cos(y)*fwd-Math.sin(y)*side*out}}
const width=v=>v===state.car?3.4*CAR_K:((state.CFG.veh==='army')===(v===state.alt)?3.4:4.5)*VEH_SCALE;

export function boardIn(v,done){const y=v.userData.yaw||0,m=state.man.position,
 side=(m.x-v.position.x)*Math.cos(y)-(m.z-v.position.z)*Math.sin(y)<0?-1:1;
 state.board={t:0,dur:.6,from:{x:m.x,z:m.z},to:beside(v,side,width(v)-1),done};state.firing=false}

// returns false when both doors are blocked
export function boardOut(v){const side=[1,-1].find(s=>{const p=beside(v,s,width(v));return !blocked(p.x,p.z,.4)});if(!side)return false;
 const from=beside(v,side,width(v)-1),m=state.man.position;m.set(from.x,heightAt(from.x,from.z),from.z);state.man.visible=true;
 state.board={t:0,dur:.45,from,to:beside(v,side,width(v))};return true}

export function boardStep(dt){const b=state.board;if(!state.running||state.paused)return;
 b.t=Math.min(1,b.t+dt/b.dur);const e=b.t*b.t*(3-2*b.t),dx=b.to.x-b.from.x,dz=b.to.z-b.from.z;
 {const bx=b.from.x+dx*e,bz=b.from.z+dz*e;state.man.position.set(bx,heightAt(bx,bz),bz);state.groundY=state.man.position.y;state.grounded=true}if(Math.hypot(dx,dz)>.05)state.man.rotation.y=Math.atan2(dx,dz);
 state.speedNow=b.t<1?4.5:0;pose(b.t<1,false,dt);if(b.t>=1){state.board=null;if(b.done)b.done()}}
