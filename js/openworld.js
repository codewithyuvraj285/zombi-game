import { garageTick } from './garageIntro.js';
import { VEH_SCALE } from './models.js';
import { landmarkTick } from './landmarks.js';
import { survivalTick } from './survival.js';
import { dungeonRunTick } from './dungeonRun.js';
import { suspension } from './vehicles/ProceduralVehicle.js';
import { canDrive, vehicleHit, vehicleTick, initVehicleState } from './vehicleStatus.js';
import { pedals, tilt } from './drive.js';
import * as THREE from 'three';
import { state } from './state.js';
import { $ } from './controls.js';
import { hudVitals, say } from './hud.js';
import { lootSync } from './loot.js';
import { combatReset } from './melee.js';
import { ui } from './movement.js';
import { blocked, focus } from './physics.js';
import { driveCar } from './vehicles.js';
import { zHide, zReset, zUpdate } from './zombieAI.js';
import { H, chunkItems, gap, hideMarks, point, track, updateMarks } from './highway.js';
import { heightAt, rebuildHills, vehiclePose } from './terrain.js';
import { tint } from './scenery.js';

const TMP=[1,1,1];
export function openFill(){const px=focus().x,pz=focus().z,n={},d2=c=>(c.i*state.OC+32-px)**2+(c.j*state.OC+32-pz)**2;
 for(const c of [...state.ochunks.values()].sort((a,b)=>d2(a)-d2(b))){
  for(const it of c.items){const p=state.protos[it.p],d=Math.hypot(it.x-px,it.z-pz);if(d>(p.range||999)||(it.p==='grass'&&it.r>state.Q.density))continue;
   const near=!p.far||d<state.Q.lod,key=it.p+(near?':near':':far'),k=n[key]|0;if(k>=p.cap)continue;n[key]=k+1;
   state.dummy.position.set(it.x,it.p==='mound'||it.p==='pond'?0:heightAt(it.x,it.z),it.z);state.dummy.rotation.set(0,it.ry,0);state.dummy.scale.setScalar(it.sc);state.dummy.updateMatrix();const t=tint(it.p,it.r,TMP);for(const m of p[near?'near':'far']){m.setMatrixAt(k,state.dummy.matrix);const c=m.instanceColor.array;c[k*3]=t[0];c[k*3+1]=t[1];c[k*3+2]=t[2]}}}
 state.stream.count=0;
 for(const [name,p] of Object.entries(state.protos))for(const level of ['near','far'])if(p[level])for(const m of p[level]){m.count=n[name+':'+level]|0;m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;state.stream.count+=m.count}}
// Where the vehicle will be in ~2.5 s: chunks in that direction are built first, so they exist before the camera arrives (prefetch).
export function aheadPoint(){const f=focus();if(state.foot)return f;
 let vx=state.vx||0,vz=state.vz||0;if(state.ride===state.player){const m=state.speed*.45;vx=-Math.sin(state.yaw)*m;vz=-Math.cos(state.yaw)*m}
 const k=Math.min(2.5,120/Math.max(1,Math.hypot(vx,vz)));return{x:f.x+vx*k,z:f.z+vz*k}}
export function openStream(all){const f=focus(),A=aheadPoint(),ci=Math.floor(f.x/state.OC),cj=Math.floor(f.z/state.OC),ai=Math.floor(A.x/state.OC),aj=Math.floor(A.z/state.OC),rad=state.tierName==='low'?2:3;let changed=false,made=0;const t0=performance.now();
 // despawn: chunks far from both the player and the look-ahead point are dropped (what you cannot see is not kept in memory)
 for(const [k,c] of state.ochunks)if((Math.abs(c.i-ci)>rad+1||Math.abs(c.j-cj)>rad+1)&&(Math.abs(c.i-ai)>rad+1||Math.abs(c.j-aj)>rad+1)){state.ochunks.delete(k);changed=true}
 // build nearest first around the player, then the chunks ahead; at most ~3 ms of chunk generation per frame so driving never hitches
 const want=[];for(const [ox,oz,r] of [[ci,cj,rad],[ai,aj,Math.max(1,rad-1)]])for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){const i=ox+a,j=oz+b,k=i+','+j;if(!state.ochunks.has(k))want.push([k,i,j,Math.hypot(i*state.OC+32-f.x,j*state.OC+32-f.z)])}
 want.sort((p,q)=>p[3]-q[3]);
 for(const [k,i,j] of want){if(!all&&made>=1&&performance.now()-t0>3)break;if(state.ochunks.has(k))continue;state.ochunks.set(k,chunkItems(i,j));made++;changed=true}
 const key=state.tierName+'|'+Math.floor(f.x/16)+'|'+Math.floor(f.z/16);
 if(changed){rebuildHills();lootSync()}if(changed||key!==state.okey){state.okey=key;openFill()}}
// Keeps the sun's shadow map locked to whole texels while the player moves, so shadow edges do not crawl or shimmer.
export function snapSun(p){const sh=state.sun.shadow,cam=sh.camera,size=sh.mapSize.x||1024,tx=(cam.right-cam.left)/size,ty=(cam.top-cam.bottom)/size,d=state.sunOff.clone().normalize();
 const r=new THREE.Vector3(0,1,0).cross(d).normalize(),u=new THREE.Vector3().crossVectors(d,r).normalize(),a=p.x*r.x+p.z*r.z,b=p.x*u.x+p.z*u.z+0*p.y,sa=Math.round(a/tx)*tx-a,sb=Math.round(b/ty)*ty-b;
 return{x:p.x+r.x*sa+u.x*sb,y:r.y*sa+u.y*sb,z:p.z+r.z*sa+u.z*sb}}
export function parkAlt(c){state.alt.visible=true;state.alt.position.set(c.x+c.dz*7,0,c.z-c.dx*7);state.alt.userData.yaw=c.yaw;state.alt.rotation.y=Math.PI+c.yaw}
export function buildOpenWorld(){initVehicleState();state.openOn=true;state.yaw=0;state.okm=0;state.okey='';state.speed=0;state.intro=2;state.foot=false;state.man.visible=false;state.BEND.value=0;
 const keep=[...state.zMeshes,state.car,state.alt,state.player,state.man,state.sky,state.hills,state.cab,state.ground,state.world,state.hwy,state.sun.target,state.lootCrate,state.fxRoot,state.dungeonEntrance,...(state.guild?[state.guild]:[])];
 for(const o of state.scene.children)if(!keep.includes(o)&&!o.isLight&&!o.isPoints){if(!('ow' in o.userData))o.userData.ow=o.visible;o.visible=false}
 H.at=0;const a=point(0),b=point(22);state.yaw=a.yaw;state.player.position.set(a.x,0,a.z);state.player.rotation.set(0,Math.PI+a.yaw,0);state.ride=state.player;state.vx=state.vz=0;state.player.userData.yaw=a.yaw;state.car.userData.yaw=b.yaw;state.car.position.set(b.x-b.dz*5,0,b.z+b.dx*5);state.car.rotation.y=Math.PI+b.yaw;state.car.visible=true;parkAlt(a);state.world.visible=state.hwy.visible=state.ground.visible=true;state.world.position.set(0,0,0);
 document.body.classList.add('open');$('health').textContent='∞';$('distance').textContent='0.00';ui();openStream(true);zReset();say('Watch out for zombies!')}
export function leaveOpen(){if(!state.openOn)return;state.openOn=false;zHide();state.car.visible=state.alt.visible=false;state.ride=state.player;
 for(const o of state.scene.children)if('ow' in o.userData){o.visible=o.userData.ow;delete o.userData.ow}
 state.hwy.visible=false;state.player.position.y=0;hideMarks();state.ground.position.set(0,-.18,0);state.grassTex.offset.set(0,0);state.hills.position.set(0,0,0);state.cab.rotation.y=0;state.cab.position.set(0,0,0);
 state.sun.position.copy(state.sunOff);state.sun.target.position.set(0,0,0);state.player.position.set(0,0,5);state.player.rotation.set(0,Math.PI,0);
 state.stream.key='';state.stream.at=-1e9;document.body.classList.remove('open')}
export function updateOpen(dt){if(garageTick(dt))return;if(state.foot){state.speed=0;vehicleTick(dt,false);return}
 if(state.ride!==state.player)return driveCar(dt);
 pedals(dt);let sp=state.speed;
 if(state.keys.brake)sp=sp>2?Math.max(0,sp-55*state.brk*dt):Math.max(-20,sp-12*state.brk*dt);
 else if(state.keys.gas&&canDrive())sp+=24*state.gas*Math.max(0,1-sp/75)*dt;
 else sp-=Math.sign(sp)*Math.min(Math.abs(sp),(4+Math.abs(sp)*.12)*dt);
 state.speed=sp;
 state.steer=THREE.MathUtils.damp(state.steer,(state.keys.right?1:0)-(state.keys.left?1:0)||state.turn,5,dt);
 const v=state.speed*.45*dt,ny=state.yaw-state.steer*dt*1.3*Math.max(-1,Math.min(1,state.speed/18)),fx=-Math.sin(ny),fz=-Math.cos(ny),nx=state.player.position.x+fx*v,nz=state.player.position.z+fz*v;
 if([6*VEH_SCALE,0,-6*VEH_SCALE].some(d=>blocked(nx+fx*d,nz+fz*d,1.9*VEH_SCALE,state.player))){vehicleHit(Math.abs(state.speed));state.speed=0}
 else{state.yaw=ny;state.player.position.x=nx;state.player.position.z=nz;state.player.rotation.y=Math.PI+state.yaw;state.okm+=Math.abs(v)/1000}
 const vp=vehiclePose(state.player.position.x,state.player.position.z,state.yaw,5*VEH_SCALE);state.player.position.y=vp.y;
 tilt(state.player,state.speed*.45,dt,vp.pitch);suspension(state.player,state.speed*.45,state.steer,false,dt);vehicleTick(dt,true);
 $('speed').textContent=Math.round(Math.abs(state.speed));$('distance').textContent=state.okm.toFixed(2)}
export function openFx(dt){landmarkTick(dt);dungeonRunTick(dt);survivalTick(dt);const p=focus(),step=state.ride!==state.player?0:state.running&&!state.paused?state.speed*.45*dt:0;
 for(const w of state.player.children)if(w.userData.wheel)w.rotation.x+=step/.82;
 for(const w of state.player.userData.wheels||[])w.rotation.x+=step/(w.userData.r||.82);for(const h of state.player.userData.front||[])h.rotation.y=-(state.steer||0)*.45;
 if(state.gi)state.garage.visible=true;track(state.gi?state.ride.position:focus());updateMarks(p);openStream();if(!state.gi&&state.running&&!state.paused&&!state.gameOver&&!state.rpgNoZombies)zUpdate(dt);state.ground.position.set(p.x,-.18,p.z);state.grassTex.offset.set((p.x/12.5)%1,(-p.z/12.5)%1);
 state.hills.position.set(p.x,0,p.z);const sp=snapSun(p);state.sun.position.copy(state.sunOff).add(new THREE.Vector3(sp.x,sp.y,sp.z));state.sun.target.position.set(sp.x,sp.y,sp.z)}
export function enterOpen(){buildOpenWorld();combatReset();lootSync();hudVitals();$('help').textContent='WASD MOVE · SHIFT RUN · E PICK UP / ENTER VEHICLE · CLICK FIRE · R RELOAD · F or Q MELEE · SPACE JUMP · 1-5 / WHEEL SWITCH WEAPON · V CLOSE 3D VIEW · DRAG TO AIM'}

export function bootOpenWorld() {
state.openOn=false;
state.yaw=0;
state.okm=0;
state.okey='';
state.OC=64;
state.ochunks=new Map();
state.sunOff=state.sun.position.clone();
state.oRoadTex=state.roadTex.clone();
state.oRoadTex.repeat.set(1,4);
state.oRoadTex.needsUpdate=true;
state.oRoad=new THREE.InstancedMesh(new THREE.PlaneGeometry(12,state.OC).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({map:state.oRoadTex,color:0xc4c2bc}),100);
state.oRoad.frustumCulled=false;
state.oRoad.receiveShadow=true;
state.oRoad.visible=false;
state.scene.add(state.oRoad,state.sun.target);
}
