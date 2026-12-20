import * as THREE from 'three';
import { loadDog, hideDog, poseDog } from './dog.js';
import { loadZombie, hideZombies, poseZombie } from './zombieModel.js';
import { state } from './state.js';
import { hurt } from './health.js';
import { say, feed } from './hud.js';
import { blocked, focus, openHit, rayHit, sweepOK } from './physics.js';
import { heightAt } from './terrain.js';
const upY=()=>state.man.position.y-(state.groundY||0); // how far the player is above the terrain (jumping), not absolute y
import { R } from './utils.js';
import { PB, PC, PS, mergeGeo } from './world.js';
import { ATK_TIME } from './characters/EnemyAnimator.js';
import { fxUpdate, fxClear, ringFx } from './combatfx.js';
import { addXp } from './rank.js';
import { landmarkSpawn } from './landmarks.js';
import { dungeonKind, dungeonKill } from './dungeonRun.js';
import { contractKill } from './contracts.js';
import { rollDrop } from './survival.js';
import { scheduleSave } from './save.js';

export const zGeo=f=>{const l=[];f(l);return mergeGeo(l)};
export const zPart=(geo,cap)=>{const m=new THREE.InstancedMesh(geo,state.kitMat,cap);m.frustumCulled=false;m.visible=false;m.castShadow=true;state.scene.add(m);return m};
export const node=(p,x,y,z)=>{const o=new THREE.Object3D();o.position.set(x,y,z);p.add(o);return o};
export const zCount=()=>state.tierName==='low'?8:state.tierName==='medium'?12:16;

// ---------------------------------------------------------------------------------------------
// Enemy catalogue.  hp = hit points (weapon damage is 45-95, knife 60), dm = damage multiplier (armour),
// run = chase speed, walk = wander speed, y/r = ray-hit height and radius, reward = score + coins.
// `flat` kinds (the original dog / senior / brute) keep their old "1 damage per hit" balance.
// ---------------------------------------------------------------------------------------------
export const KINDS={
 // --- zombies ---
 normal:{hp:30,run:6.2,dmg:10,y:2,r:1,name:'ZOMBIE',reward:100,fam:'z',squash:1},
 fast:{hp:28,run:9.6,walk:1.9,dmg:8,y:2,r:.9,name:'RUNNER',reward:140,fam:'z',squash:1},
 heavy:{hp:240,run:3.9,dmg:30,y:2.9,r:1.45,dm:.85,name:'HEAVY ZOMBIE',reward:350,fam:'z',kb:.35},
 armored:{hp:150,run:4.7,dmg:20,y:2.2,r:1.1,dm:.5,name:'ARMORED ZOMBIE',reward:300,fam:'z',kb:.6},
 mutated:{hp:140,run:7,dmg:26,y:2.3,r:1.25,name:'MUTANT',reward:380,fam:'z',kb:.7},
 zboss:{hp:2600,run:5,dmg:42,y:3.8,r:2.3,name:'ZOMBIE TYRANT',reward:2500,coins:400,fam:'z',boss:1,kb:0,reach:4.6},
 // original kinds (kept as they were)
 dog:{hp:4,run:9,dmg:8,y:1,r:.9,flat:1,name:'ZOMBIE DOG',reward:80,fam:'d'},
 senior:{hp:8,run:4.8,dmg:22,y:2,r:1.1,flat:1,name:'SENIOR ZOMBIE',reward:200,fam:'z'},
 brute:{hp:110,run:3.7,dmg:28,y:3,r:1.5,flat:1,name:'BRUTE',reward:300,fam:'z'},
 // --- goblins ---
 gsmall:{hp:30,run:7.6,walk:1.8,dmg:6,y:1.1,r:.75,name:'GOBLIN',reward:90,fam:'g',reach:1.7,squash:1},
 gwar:{hp:85,run:6.4,dmg:13,y:1.7,r:.95,dm:.8,name:'GOBLIN WARRIOR',reward:200,fam:'g',reach:2.1},
 garcher:{hp:55,run:6,dmg:11,y:1.6,r:.9,name:'GOBLIN ARCHER',reward:190,fam:'g',ranged:1,range:26,reach:1.8},
 gchief:{hp:320,run:5.4,dmg:28,y:2.5,r:1.35,dm:.8,name:'GOBLIN CHIEF',reward:600,coins:60,fam:'g',reach:2.9,kb:.4},
 gking:{hp:1400,run:5.2,dmg:36,y:3.4,r:1.95,name:'GOBLIN KING',reward:2000,coins:350,fam:'g',boss:1,kb:0,reach:4},
 // --- slimes (hop to move; only the hop phase carries them forward) ---
 slime_g:{hp:45,run:5,walk:1.2,dmg:8,y:1.2,r:1.2,name:'GREEN SLIME',reward:70,fam:'s',reach:2.1,squash:1,hopMove:1},
 slime_b:{hp:80,run:5.4,walk:1.2,dmg:11,y:1.4,r:1.35,name:'BLUE SLIME',reward:110,fam:'s',reach:2.3,hopMove:1,slow:1},
 slime_p:{hp:70,run:5,walk:1.2,dmg:9,y:1.3,r:1.3,name:'POISON SLIME',reward:130,fam:'s',reach:2.2,hopMove:1,poison:1},
 slime_boss:{hp:1500,run:3.8,dmg:34,y:3,r:4.2,name:'GIANT SLIME',reward:2200,coins:300,fam:'s',boss:1,kb:0,reach:6,hopMove:1},
};
// per village: 50 in total = 35 normal + 12 dogs + 3 seniors
export const TOTAL={normal:35,dog:12,senior:3},AT_ONCE={normal:16,dog:3,senior:1};
const SPAWN=[ // open-world roll table: [kind, weight]
 ['normal',34],['fast',8],['heavy',3],['armored',4],['mutated',3],['senior',3],['brute',2],['dog',6],
 ['gsmall',7],['gwar',4],['garcher',4],['gchief',1.5],['slime_g',5],['slime_b',2],['slime_p',2]];
const BOSSES=['zboss','gking','slime_boss'];
const DUNGEON=[['normal',20],['fast',8],['armored',6],['mutated',5],['gsmall',14],['gwar',10],['garcher',8],['gchief',3],['slime_g',6],['slime_p',3]];
const bossAlive=()=>state.zombies.some(o=>o.state!=='gone'&&o.state!=='down'&&KINDS[o.kind].boss);
function rollFrom(table){let r=Math.random()*table.reduce((n,t)=>n+t[1],0);for(const [k,w] of table)if((r-=w)<0)return k;return table[0][0]}
function pickKind(z){const q=state.story;const dk=state.inDungeon?dungeonKind(rollFrom):undefined;if(dk!==undefined)return dk;
 if(!q){if(state.inDungeon)return Math.random()<.03&&!bossAlive()?BOSSES[1]:rollFrom(DUNGEON);
  if(Math.random()<.012&&!bossAlive()&&state.kills>=8)return BOSSES[(Math.random()*3)|0];return rollFrom(SPAWN)}
 if(q.stage!=='kill')return null;
 const left=Object.keys(TOTAL).map(k=>{const alive=state.zombies.filter(o=>o!==z&&o.kind===k&&o.state!=='gone'&&o.state!=='down').length;
  return[k,alive<AT_ONCE[k]?Math.max(0,TOTAL[k]-q.dead[k]-alive):0]});
 let r=Math.random()*left.reduce((n,l)=>n+l[1],0);for(const [k,n] of left)if((r-=n)<0)return k;return null}
export function died(z){state.kills++;if(state.story&&state.story.dead[z.kind]!=null)state.story.dead[z.kind]++}
export function zSpawn(z){const lm=!state.story&&!state.inDungeon?landmarkSpawn(focus(),bossAlive()):null,kind=lm?lm.kind:pickKind(z);if(!kind){z.state='gone';z.t=1;return}const f=focus(),K=KINDS[kind];
 for(let i=0;i<12;i++){const a=R(0,6.28),d=state.inDungeon?R(4,9):R(34,70),x=lm?lm.cx+Math.cos(a)*R(6,lm.r*.85):f.x+Math.cos(a)*d,y=lm?lm.cz+Math.sin(a)*R(6,lm.r*.85):f.z+Math.sin(a)*d;
  if(lm&&Math.hypot(x-f.x,y-f.z)<20)continue;if(!openHit(x,y,1)){Object.assign(z,{x,z:y,a:R(0,6.28),state:'walk',t:R(1,5),cool:0,down:0,kind,hp:K.hp,hpMax:K.hp,ph:R(0,6),s:1,
   spd:0,atk:0,hurtT:0,stag:0,kx:0,kz:0,hop:R(0,1),draw:0,pat:null,patT:0,patCd:R(3,6),shotCd:R(1.5,3.5),phase:1,barT:0,lift:0,attack:false,charge:0,slamDone:false});
   if(K.boss)say(K.name+' APPEARS!');return}}
 z.state='gone';z.t=1}
export function zReset(){state.zombies.length=0;for(let i=0;i<state.ZMAX;i++){const z={x:0,z:0};zSpawn(z);state.zombies.push(z)}state.arrows=state.arrows||[];for(const a of state.arrows)a.on=false;state.poison={t:0,tick:0};state.shotT=0;zUpdate(0)}
export function zHide(){hideDog();hideZombies();fxClear();for(const a of state.arrows||[]){a.on=false;a.m.visible=false}}

// Wakes every sleeping/wandering enemy of the same family near a point (group combat, gunshots).
export function alertNear(x,zp,rad,fam){for(const o of state.zombies){if(o.state!=='walk')continue;const K=KINDS[o.kind];if(fam&&K.fam!==fam)continue;if(Math.hypot(o.x-x,o.z-zp)<rad)o.state='chase'}}
// Called by combat.js for every shot (position of the shooter): gunfire draws zombies and goblins.
export function noiseShot(x,zp){state.shotT=1.5;state.shotX=x;state.shotZ=zp}

// ---- arrows (goblin archers): small pooled meshes ----
let arrowGeo=null,arrowMat=null;
function fireArrow(z,tx,tz,dmg){state.arrows=state.arrows||[];let a=state.arrows.find(o=>!o.on);
 if(!a){if(state.arrows.length>=10)return;arrowGeo=arrowGeo||new THREE.BoxGeometry(.06,.06,1.5);arrowMat=arrowMat||new THREE.MeshStandardMaterial({color:0xcbb68a,roughness:.7});
  const m=new THREE.Mesh(arrowGeo,arrowMat);m.castShadow=true;m.frustumCulled=false;state.scene.add(m);a={m,on:false,x:0,y:0,z:0,vx:0,vy:0,vz:0,t:0,dmg:0};state.arrows.push(a)}
 const sy=KINDS[z.kind].y+.2,dx=tx-z.x,dz=tz-z.z,d=Math.hypot(dx,dz)||1,sp=30,ty=1.6,tt=d/sp;
 Object.assign(a,{on:true,x:z.x,y:sy,z:z.z,vx:dx/tt,vz:dz/tt,vy:(ty-sy)/tt+.5*14*tt,t:3,dmg});a.m.visible=true}
function updateArrows(dt,f,driving){for(const a of state.arrows||[]){if(!a.on)continue;a.t-=dt;a.vy-=14*dt;const px0=a.x,pz0=a.z;a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt;
  a.m.position.set(a.x,a.y,a.z);a.m.lookAt(a.x+a.vx,a.y+a.vy,a.z+a.vz);
  const hr=driving?2.6:.95,py=driving?2:1.6,onFoot=upY()<3||driving;
  if(onFoot&&Math.hypot(a.x-f.x,a.z-f.z)<hr&&Math.abs(a.y-py)<1.9){hurt(driving?Math.ceil(a.dmg*.4):a.dmg);a.on=false;a.m.visible=false;continue}
  if(a.t<=0||a.y<heightAt(a.x,a.z)||rayHit(px0,pz0,a.x,a.z,.08)<1||blocked(a.x,a.z,.08,null)){a.on=false;a.m.visible=false}}}

export function zUpdate(dt){const n=zCount(),f=focus(),driving=!state.foot,hull=driving&&state.HULL.get(state.ride);if(driving)state.ride.userData.yaw=state.yaw;hideDog();hideZombies();
 const noise=driving?(Math.abs(state.speed)>4?34:10):state.runOn||state.held.shift||Math.hypot(state.jx,state.jy)>.95?22:8;
 state.shotT=Math.max(0,(state.shotT||0)-dt);
 if(state.poison&&state.poison.t>0){state.poison.t-=dt;state.poison.tick-=dt;if(state.poison.tick<=0){state.poison.tick=1;hurt(2)}}
 for(let i=0;i<n;i++){const z=state.zombies[i];const K=KINDS[z.kind]||KINDS.normal;let dx=f.x-z.x,dz=f.z-z.z,d=Math.hypot(dx,dz)||.01,gap=d;
  if(hull)for(const o of hull[0]){const px=state.ride.position.x-Math.sin(state.yaw)*o,pz=state.ride.position.z-Math.cos(state.yaw)*o,q=Math.hypot(px-z.x,pz-z.z)-hull[1];if(q<gap)gap=q}
  z.t-=dt;z.cool-=dt;z.atk=Math.max(0,(z.atk||0)-dt);z.hurtT=Math.max(0,(z.hurtT||0)-dt);z.barT=Math.max(0,(z.barT||0)-dt);z.spd=0;
  if(z.state==='gone'||d>110){if(z.t<=0||d>110)zSpawn(z)}
  else if(z.state==='down'){z.down+=dt;if(z.down>(K.boss?12:6))zSpawn(z)}
  else if(driving&&K.squash&&Math.abs(state.speed)>15&&gap<.7){z.state='down';z.down=0;z.hp=0;died(z);rewardKill(z,false);state.speed*=.96;state.vx*=.93;state.vz*=.93}
  else{
   // --- knockback impulse (decays) ---
   if(Math.abs(z.kx)+Math.abs(z.kz)>.15){const nx=z.x+z.kx*dt,nz=z.z+z.kz*dt;if(sweepOK(z.x,z.z,nx,nz,.5,null)){z.x=nx;z.z=nz}z.kx*=Math.exp(-6*dt);z.kz*=Math.exp(-6*dt)}
   // --- perception: sight, footsteps/engine noise and (new) recent gunfire ---
   const aggro=K.fam==='s'?16:K.fam==='g'?34:30,sees=d<aggro&&(Math.sin(z.a)*dx+Math.cos(z.a)*dz)/d>.3;
   const heardShot=state.shotT>0&&K.fam!=='s'&&Math.hypot(z.x-state.shotX,z.z-state.shotZ)<58;
   if(z.state==='walk'&&(sees||d<(K.fam==='s'?6:noise)||heardShot)){z.state='chase';if(d<30&&!K.boss)say(K.fam==='g'?'Goblins spotted you!':K.fam==='s'?'A slime is coming!':'A zombie spotted you!');
    if(K.fam==='g')alertNear(z.x,z.z,26,'g');else if(K.fam==='z')alertNear(z.x,z.z,14,'z')}
   else if(z.state==='chase'&&d>(K.fam==='s'?34:48))z.state='walk';
   const stunned=z.stag>0;z.stag=Math.max(0,(z.stag||0)-dt);
   // --- boss phases: more speed and faster patterns as health drops ---
   if(K.boss){const fr=z.hp/z.hpMax,ph=fr<.25?3:fr<.55?2:1;if(ph!==z.phase){z.phase=ph;if(ph>1)say(K.name+' IS ENRAGED!');ringFx(z.x,z.z,5,0xff4a2a)}}
   const phaseMul=K.boss?(1+.2*(z.phase-1)):1;
   // war cry: goblins near a chief or king run faster
   let buff=1;if(K.fam==='g'&&!K.boss&&z.kind!=='gchief')for(const o of state.zombies)if((o.kind==='gchief'||o.kind==='gking')&&o.state==='chase'&&Math.hypot(o.x-z.x,o.z-z.z)<16){buff=1.2;break}
   const reach=(driving?1.4:K.reach||2.3),attack=z.state==='chase'&&gap<reach&&!stunned;
   const lure=state.story?.stage==='kill'&&z.state==='walk'?state.player.position:null; // the truck pulls them in
   if(z.state==='chase'){z.a=Math.atan2(dx,dz)}else if(lure){z.a=Math.atan2(lure.x-z.x,lure.z-z.z)}else if(z.t<=0){z.a=R(0,6.28);z.t=R(2,6)}
   if(z.state!=='chase')z.pat=null,z.draw=0;
   // --- ranged attack (goblin archers): keep distance, draw, loose an arrow ---
   let holdPos=false,backoff=false;
   if(K.ranged&&z.state==='chase'&&!stunned){const inR=d<K.range&&d>5;z.shotCd-=dt;
    if(inR){holdPos=true;if(z.shotCd<=0){z.draw=Math.min(1,(z.draw||0)+dt/.9);if(z.draw>=1){fireArrow(z,f.x,f.z,K.dmg*(1+.35*((state.level||1)-1)));z.draw=0;z.shotCd=R(1.6,2.8);z.atk=0}}else z.draw=Math.max(0,z.draw-dt*2)}
    else z.draw=Math.max(0,z.draw-dt*3);
    if(d<8)backoff=true}
   // --- boss patterns ---
   let bossBusy=false;
   if(K.boss&&z.state==='chase'&&!stunned){z.patCd-=dt;
    if(!z.pat&&z.patCd<=0){if(gap<10&&Math.random()<.65){z.pat='slam';z.patT=0;z.slamDone=false}else if(gap>9){z.pat='charge';z.patT=0;z.charge=1.5;z.cx=dx/d;z.cz=dz/d}else z.patCd=1}
    if(z.pat==='slam'){bossBusy=true;z.patT+=dt/(1.1/phaseMul);if(z.patT>=1&&!z.slamDone){z.slamDone=true;z.atk=ATK_TIME;ringFx(z.x,z.z,7,0xffaa40);
      if(gap<7.5&&(upY()<2.5||driving))hurt(Math.round(K.dmg*1.4*(1+.35*((state.level||1)-1))));
      z.patCd=R(3,5.5)/phaseMul;setTimeout(()=>{if(z.pat==='slam')z.pat=null},350)}}
    else if(z.pat==='charge'){bossBusy=true;z.charge-=dt;const v=K.run*2.7*phaseMul*dt,x=z.x+z.cx*v,y=z.z+z.cz*v;
     if(sweepOK(z.x,z.z,x,y,.8,null)){z.x=x;z.z=y;z.a=Math.atan2(z.cx,z.cz);z.ph+=dt*11;z.spd=K.run*2.7}else z.charge=0;
     if(gap<K.reach*.9&&z.charge>0){z.charge=0;z.atk=ATK_TIME;hurt(Math.round(K.dmg*(1+.35*((state.level||1)-1))))}
     if(z.charge<=0){z.pat=null;z.patCd=R(3,5)/phaseMul}}}
   // --- melee / touch attack ---
   if(attack&&!bossBusy&&!holdPos){if(z.cool<=0){z.cool=K.boss?1.5:K.fam==='s'?1.3:K.fam==='g'?1:1.2;z.atk=ATK_TIME;
     setTimeout(()=>{if(z.state==='chase'&&(upY()<1.5||driving)&&Math.hypot(f.x-z.x,f.z-z.z)<(K.reach||2.3)+1.8)hurt(driving?4:Math.round(K.dmg*(1+.35*((state.level||1)-1))));
      if(K.poison&&z.state==='chase'&&!driving&&state.poison&&state.poison.t<=0){state.poison.t=5;state.poison.tick=1;feed('POISONED','warn')}},180)}}
   else if(!bossBusy&&!stunned&&(!lure||Math.hypot(lure.x-z.x,lure.z-z.z)>9)){
    let sp=z.state==='chase'?K.run:lure?2.4:(K.walk||1.3);sp*=buff*phaseMul;
    if(K.hopMove){z.hop+=dt*(z.state==='chase'?1.15:.5);const f2=z.hop%1;sp*=(f2>.22&&f2<.78)?2.2:0}
    if(holdPos)sp=0;if(backoff)sp=-K.run*.6;
    const v=sp*dt;let moved=false;
    for(const turnBy of backoff?[0]:[0,.9,-.9]){const a=z.a+turnBy,x=z.x+Math.sin(a)*v,y=z.z+Math.cos(a)*v;if(sweepOK(z.x,z.z,x,y,.5,null)){z.x=x;z.z=y;moved=true;break}}
    if(!moved&&!holdPos)z.a+=2.5;
    z.spd=Math.abs(sp);z.ph+=dt*(z.state==='chase'?(K.fam==='g'?11:9):3.2)*(K.hopMove?0:1)*(z.spd>.05||z.state==='chase'?1:0)}
   else if(K.hopMove&&!bossBusy)z.hop+=dt*.4;
   const sepR=K.boss?3:K.kb===undefined?1.3:1.5;
   for(let j=0;j<i;j++){const o=state.zombies[j];if(o.state==='gone'||o.state==='down')continue;const ox=z.x-o.x,oz=z.z-o.z,q=Math.hypot(ox,oz);if(q>.01&&q<sepR){z.x+=ox/q*dt*2;z.z+=oz/q*dt*2}}
   z.attack=attack}
  // pose the procedural rig for this enemy
  if(z.kind==='dog')poseDog(z,dt);else poseZombie(z,i,dt)}
 updateArrows(dt,f,driving);fxUpdate(dt);
 // the legacy instanced box zombies are no longer drawn
 state.zTorso.count=state.zHead.count=0;state.zArm.count=state.zLeg.count=0}

// Score, coins, ammo and healing for a kill. Bosses give a big bundle.
export function rewardKill(z,byPlayer=true){const K=KINDS[z.kind];if(!K)return;if(byPlayer){dungeonKill(z);contractKill(z,K);rollDrop(K)}state.pts+=K.reward||100;addXp((K.reward||100)/8);
 if(K.coins){state.coins=(state.coins||0)+K.coins;feed('+'+K.coins+' COINS','heal')}
 if(byPlayer&&(K.boss||Math.random()<.18)){let given=false;for(const k of state.ORDER||[]){const g=state.inv[k],w=state.WS[k];if(g&&w&&!w.melee&&typeof g.res==='number'){g.res+=Math.max(2,Math.round(w.mag*(K.boss?1.5:.4)));given=true}}if(given)feed(K.boss?'BOSS LOOT · +AMMO':'+AMMO','heal')}
 if(K.boss){state.hp=100;say(K.name+' DEFEATED!')}
 if(K.coins||K.boss)scheduleSave()}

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
