import * as THREE from 'three';
import { loadDog, hideDog, poseDog } from './dog.js';
import { loadZombie, hideZombies, poseZombie } from './zombieModel.js';
import { state } from './state.js';
import { hurt } from './health.js';
import { say } from './hud.js';
import { blocked, focus, openHit } from './physics.js';
import { R } from './utils.js';
import { PB, PC, PS, mergeGeo } from './world.js';

export const zGeo=f=>{const l=[];f(l);return mergeGeo(l)};
export const zPart=(geo,cap)=>{const m=new THREE.InstancedMesh(geo,state.kitMat,cap);m.frustumCulled=false;m.visible=false;m.castShadow=true;state.scene.add(m);return m};
export const node=(p,x,y,z)=>{const o=new THREE.Object3D();o.position.set(x,y,z);p.add(o);return o};
export const zCount=()=>state.tierName==='low'?8:state.tierName==='medium'?12:16;
// normal dies to one hit; dog and senior are rare (one of each at most) and much tougher
export const KINDS={normal:{hp:30,run:6.2,dmg:10,y:2,r:1},dog:{hp:4,run:9,dmg:8,y:1,r:.9},senior:{hp:8,run:4.8,dmg:22,y:2,r:1.1},brute:{hp:110,run:3.7,dmg:28,y:3,r:1.5}};
// per village: 50 in total = 35 normal + 12 dogs + 3 seniors
export const TOTAL={normal:35,dog:12,senior:3},AT_ONCE={normal:16,dog:3,senior:1};
function pickKind(z){const q=state.story;if(!q){const roll=Math.random();return roll<.055?'brute':roll<.13?'dog':roll<.18?'senior':'normal'}if(q.stage!=='kill')return null;
 const left=Object.keys(TOTAL).map(k=>{const alive=state.zombies.filter(o=>o!==z&&o.kind===k&&o.state!=='gone'&&o.state!=='down').length;
  return[k,alive<AT_ONCE[k]?Math.max(0,TOTAL[k]-q.dead[k]-alive):0]});
 let r=Math.random()*left.reduce((n,l)=>n+l[1],0);for(const [k,n] of left)if((r-=n)<0)return k;return null}
export function died(z){state.kills++;if(state.story&&state.story.dead[z.kind]!=null)state.story.dead[z.kind]++}
export function zSpawn(z){const kind=pickKind(z);if(!kind){z.state='gone';z.t=1;return}const f=focus();for(let i=0;i<12;i++){const a=R(0,6.28),d=state.inDungeon?R(4,9):R(34,70),x=f.x+Math.cos(a)*d,y=f.z+Math.sin(a)*d;if(!openHit(x,y,1)){Object.assign(z,{x,z:y,a:R(0,6.28),state:'walk',t:R(1,5),cool:0,down:0,kind,hp:KINDS[kind].hp,ph:R(0,6),s:kind==='brute'?2.65:kind==='senior'?2.5:R(1.72,1.95)});return}}z.state='gone';z.t=1}
export function zReset(){state.zombies.length=0;for(let i=0;i<state.ZMAX;i++){const z={x:0,z:0};zSpawn(z);state.zombies.push(z)}for(const m of state.zMeshes)m.visible=true;zUpdate(0)}
export function zHide(){hideDog();hideZombies();for(const m of state.zMeshes)m.visible=false}
export function zUpdate(dt){const n=zCount(),f=focus(),driving=!state.foot,hull=driving&&state.HULL.get(state.ride);if(driving)state.ride.userData.yaw=state.yaw;hideDog();hideZombies();
 const noise=driving?(Math.abs(state.speed)>4?34:10):state.runOn||state.held.shift||Math.hypot(state.jx,state.jy)>.95?22:8;
 for(let i=0;i<n;i++){const z=state.zombies[i];let dx=f.x-z.x,dz=f.z-z.z,d=Math.hypot(dx,dz)||.01,gap=d;
  if(hull)for(const o of hull[0]){const px=state.ride.position.x-Math.sin(state.yaw)*o,pz=state.ride.position.z-Math.cos(state.yaw)*o,q=Math.hypot(px-z.x,pz-z.z)-hull[1];if(q<gap)gap=q}
  z.t-=dt;z.cool-=dt;
  if(z.state==='gone'||d>110){if(z.t<=0||d>110)zSpawn(z)}
  else if(z.state==='down'){z.down+=dt;if(z.down>6)zSpawn(z)}
  else if(driving&&z.kind==='normal'&&Math.abs(state.speed)>15&&gap<.7){z.state='down';z.down=0;died(z);state.speed*=.96;state.vx*=.93;state.vz*=.93}
  else{const sees=d<30&&(Math.sin(z.a)*dx+Math.cos(z.a)*dz)/d>.3;
   if(z.state==='walk'&&(sees||d<noise)){z.state='chase';if(d<30)say('A zombie spotted you!')}
   else if(z.state==='chase'&&d>48)z.state='walk';
   const reach=driving?1.4:2.3,attack=z.state==='chase'&&gap<reach;
   const lure=state.story?.stage==='kill'&&z.state==='walk'?state.player.position:null; // the truck pulls them in
   if(z.state==='chase')z.a=Math.atan2(dx,dz);else if(lure){z.a=Math.atan2(lure.x-z.x,lure.z-z.z)}else if(z.t<=0){z.a=R(0,6.28);z.t=R(2,6)}
   if(attack){if(z.cool<=0){z.cool=1.2;if(state.man.position.y<1.5||driving)hurt(driving?4:KINDS[z.kind].dmg*(1+.35*((state.level||1)-1)))}}
   else if(!lure||Math.hypot(lure.x-z.x,lure.z-z.z)>9){const v=(z.state==='chase'?KINDS[z.kind].run:lure?2.4:1.3)*dt;let moved=false;
    for(const turnBy of [0,.9,-.9]){const a=z.a+turnBy,x=z.x+Math.sin(a)*v,y=z.z+Math.cos(a)*v;if(!blocked(x,y,.5,null)){z.x=x;z.z=y;moved=true;break}}
    if(!moved)z.a+=2.5;z.ph+=dt*(z.state==='chase'?9:3.2)}
   for(let j=0;j<i;j++){const o=state.zombies[j],ox=z.x-o.x,oz=z.z-o.z,q=Math.hypot(ox,oz);if(q>.01&&q<1.3){z.x+=ox/q*dt*2;z.z+=oz/q*dt*2}}
   z.attack=attack}
  // pose the shared rig, then copy its joints into the instances
  const dead=z.state==='down',run=z.state==='chase'&&!z.attack,sw=dead||z.attack?0:Math.sin(z.ph)*(run?.8:.4),k=z.state==='gone'||z.kind==='dog'||state.zModels?0:z.s;
  if(z.kind==='dog')poseDog(z,dt);
  else if(state.zModels)poseZombie(z,i,dt); // the box zombie below only shows until the model has loaded
  const tint=state.tint.setHex(z.kind==='brute'?0x9a5638:z.kind==='senior'?0xff6a5a:0xffffff);
  state.zTorso.setColorAt(i,tint);state.zHead.setColorAt(i,tint);for(const s of [0,1]){state.zArm.setColorAt(i*2+s,tint);state.zLeg.setColorAt(i*2+s,tint)}
  state.rig.position.set(z.x,dead?Math.min(.3,z.down):0,z.z);state.rig.rotation.set(dead?-Math.min(1.55,z.down*5):0,z.a,0);state.rig.scale.setScalar(k);
  state.hips.rotation.set(run?.42:.18,0,Math.sin(z.ph*.5)*.08);state.headJ.rotation.set(-.1,0,Math.sin(z.ph*.7+i)*.22);
  const reachArm=z.state==='chase'?-1.55:-.25,claw=z.attack?Math.sin(Math.max(0,z.cool)*9)*.7:0;
  state.armJ.forEach((a,s)=>a.rotation.set(reachArm+claw*(s?1:-1)+(s?sw:-sw)*.3,0,(s?.08:-.08)));
  state.legJ.forEach((l,s)=>l.rotation.x=(s?sw:-sw));
  state.rig.updateMatrixWorld(true);state.zTorso.setMatrixAt(i,state.hips.matrixWorld);state.zHead.setMatrixAt(i,state.headJ.matrixWorld);
  state.armJ.forEach((a,s)=>state.zArm.setMatrixAt(i*2+s,a.matrixWorld));state.legJ.forEach((l,s)=>state.zLeg.setMatrixAt(i*2+s,l.matrixWorld))}
 state.zTorso.count=state.zHead.count=n;state.zArm.count=state.zLeg.count=n*2;for(const m of state.zMeshes){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}

export function bootZombies() {
state.tint=new THREE.Color();state.ZMAX=16;loadDog();loadZombie();
state.zombies=[];
state.zTorso=zPart(zGeo(l=>{PS(l,.27,0,.33,0,0x5b6350,1,1.35,.65);PB(l,.36,.2,.22,0,.03,0,0x2e2c2a);PS(l,.09,.1,.34,.15,0x6e1712,1,1.6,.4)}),state.ZMAX);
state.zHead=zPart(zGeo(l=>{PS(l,.16,0,.14,0,0x8fa17a,.95,1.15,1);for(const x of [-.055,.055])PS(l,.028,x,.17,.14,0xd8e04a);PB(l,.1,.045,.04,0,.06,.14,0x3a0d0a);PS(l,.165,0,.2,-.035,0x1d1a14,1,.8,1)}),state.ZMAX);
state.zArm=zPart(zGeo(l=>{PC(l,.075,.062,.34,6,0,-.17,0,0x50573f);PC(l,.052,.042,.32,6,0,-.48,0,0x8fa17a);PS(l,.06,0,-.67,0,0x7d8f6a,.8,1.3,.8)}),state.ZMAX*2);
state.zLeg=zPart(zGeo(l=>{PC(l,.1,.078,.45,6,0,-.22,0,0x34394a);PC(l,.078,.062,.42,6,0,-.64,0,0x2b2f3d);PB(l,.15,.1,.3,0,-.85,.06,0x231d18)}),state.ZMAX*2);
state.zMeshes=[state.zTorso,state.zHead,state.zArm,state.zLeg];
state.rig=new THREE.Object3D();
state.hips=node(state.rig,0,.9,0);
state.headJ=node(state.hips,0,.62,.04);
state.armJ=[-1,1].map(s=>node(state.hips,s*.3,.52,0));
state.legJ=[-1,1].map(s=>node(state.rig,s*.12,.9,0));
}
