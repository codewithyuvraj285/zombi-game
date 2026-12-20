import { vehicleModel, VEH_SCALE, CAR_SCALE, CAR_K } from './models.js';
import { suspension } from './vehicles/ProceduralVehicle.js';
import { pedals, tilt, levelOut, boardIn, boardOut } from './drive.js';
import * as THREE from 'three';
import { state } from './state.js';
import { $, release } from './controls.js';
import { box, glow, mat } from './environment.js';
import { hurt } from './health.js';
import { hudAmmo, say } from './hud.js';
import { ui } from './movement.js';
import { gap } from './highway.js';
import { blocked, nearRide, openHit } from './physics.js';
import { canvasTex } from './utils.js';
import { grime } from './weather.js';
import { PB, PC, PS, mergeGeo } from './world.js';
import { vehiclePose } from './terrain.js';

// glossy car-paint style material (clear coat) used on the tanker
const pbr=(color,rough,metal,cc=0,ccr=.1)=>new THREE.MeshPhysicalMaterial({color,roughness:rough,metalness:metal,clearcoat:cc,clearcoatRoughness:ccr});
export function vehicle(build){const l=[],g=new THREE.Group();build(l);const m=new THREE.Mesh(mergeGeo(l),state.kitMat);m.castShadow=true;g.add(m);return g}
export const tyreAt=(l,x,y,z,r,w=.45)=>{PC(l,r,r,w,14,x,y,z,0x141416,0,0,Math.PI/2);PC(l,r*.5,r*.5,w+.04,10,x,y,z,0xb9bec6,0,0,Math.PI/2)};
export const busProto=c=>vehicle(l=>{PB(l,4,3.3,11,0,2.8,0,c);PB(l,3.8,.35,10.6,0,4.6,0,0xe9e6dc);PB(l,4.06,1.2,9.6,0,3.4,-.3,0x1b2b36);for(let z=-4.5;z<5;z+=1.35)PB(l,4.1,1.25,.14,0,3.4,z,c);PB(l,4.08,.4,11.05,0,2.2,0,0xf4f1e6);PB(l,3.6,1.5,.1,0,3.5,5.52,0x1b2b36);PB(l,2.6,.5,.12,0,4.55,5.5,0xf2c230);PB(l,4.1,.4,.3,0,1.2,5.55,0x222226);PB(l,4.1,.4,.3,0,1.2,-5.55,0x222226);
 for(const x of [-1.4,1.4]){PB(l,.5,.3,.1,x,1.8,5.55,0xfff2c9);PB(l,.4,.5,.1,x,1.9,-5.55,0xd01818)}for(let z=-4;z<=4;z+=1.6)PB(l,.1,.1,1.2,0,4.85,z,0x555555);for(const x of [-1.85,1.85])for(const z of [-3.6,3.6])tyreAt(l,x,.85,z,.85,.6)});
export const autoProto=c=>vehicle(l=>{PB(l,2.3,.9,3.2,0,1.05,-.2,0x1d7a3a);PB(l,2.35,.25,3.25,0,1.55,-.2,c);PB(l,2.2,.18,2.9,0,3.2,-.3,c);PB(l,2.2,1.6,.14,0,2.3,-1.75,c);PB(l,1.3,.55,.08,0,2.5,-1.84,0x1b2b36);for(const x of [-1.08,1.08]){PB(l,.1,1.7,.1,x,2.35,1,0x222222);PB(l,.1,1.7,.1,x,2.35,-.5,0x222222)}PB(l,1.2,1,.8,0,1.2,1.6,c);PB(l,1.9,1.1,.08,0,2.55,1.15,0x39505c);PB(l,.3,.22,.08,0,1.35,2.03,0xfff2c9);PS(l,.3,0,2.45,.3,0xb07a54);PS(l,.45,0,1.8,.3,0xc9b08a,1,1.2,.8);for(const x of [-.8,.8])PB(l,.25,.25,.1,x,1.25,-1.85,0xd01818);tyreAt(l,0,.55,1.7,.55,.35);for(const x of [-1.1,1.1])tyreAt(l,x,.6,-1.1,.6,.4)});
export const bikeProto=c=>vehicle(l=>{tyreAt(l,0,.6,1.05,.6,.2);tyreAt(l,0,.6,-1.05,.6,.22);PB(l,.35,.5,1.9,0,1,0,0x222226);PB(l,.5,.4,.8,0,1.35,.35,c);PB(l,.4,.2,1.2,0,1.3,-.6,0x111114);PC(l,.06,.06,1.4,6,0,1.35,1,0xb9bec6,0,-.35);PB(l,1,.09,.09,0,1.95,.75,0x222226);for(const x of [-.25,.25]){PC(l,.14,.11,.85,6,x,1.2,.1,0x30343c,0,1.1);PC(l,.09,.09,.9,5,x*1.5,2.15,.35,0xe9e6dc,0,.9)}PS(l,.34,0,2.25,-.15,0xe9e6dc,1,1.4,.75);PS(l,.23,0,2.95,.05,0xb07a54);PS(l,.27,0,3.05,.02,c)});
export const carProto=c=>vehicle(l=>{PB(l,3,.9,6,0,1.25,0,c);PB(l,2.8,1,3.2,0,2.15,-.3,c);PB(l,2.86,.65,2.9,0,2.2,-.3,0x1b2b36);PB(l,2.6,.65,3.26,0,2.2,-.3,0x1b2b36);PB(l,2.9,.12,2.4,0,2.7,-.3,c);for(const x of [-1,1]){PB(l,.55,.25,.08,x,1.4,3.02,0xfff2c9);PB(l,.5,.3,.08,x,1.4,-3.02,0xd01818)}PB(l,.9,.24,.06,0,.95,-3.02,0xf4f1e6);for(const x of [-1.4,1.4])for(const z of [-1.9,1.9])tyreAt(l,x,.65,z,.65,.45)});
export const tractorProto=c=>vehicle(l=>{PB(l,1.5,1,2.6,0,1.9,3.4,c);PB(l,1.6,.3,1.6,0,1.5,1.6,0x222226);PC(l,.1,.1,1.6,6,.45,3,3.9,0x333333);PS(l,.4,0,3.3,1.5,0xd9a520,1,.8,1);PS(l,.5,0,2.6,1.5,0x2f6fb5,1,1.2,.8);for(const x of [-1.5,1.5]){tyreAt(l,x,1.3,1.4,1.3,.6);PB(l,.7,.15,2,x,2.7,1.4,c);tyreAt(l,x*.8,.7,4.2,.7,.35)}
 PB(l,.2,.2,1.6,0,1.1,-.1,0x333333);PB(l,3.4,.2,5,0,1.5,-3.3,0x7a3020);for(const x of [-1.7,1.7])PB(l,.15,1.2,5,x,2.2,-3.3,0x1f5fc4);for(const z of [-5.8,-.8])PB(l,3.4,1.2,.15,0,2.2,z,0xc4411c);PC(l,1.5,1.9,2.2,10,0,3,-3.3,0xd9b765,13);for(const x of [-1.8,1.8])tyreAt(l,x,.85,-3.8,.85,.45)});
export function createTruck(isPlayer=false,color=0xd91f26){
 const g=new THREE.Group();
 const paint=pbr(isPlayer?state.CFG.cab:color,.34,.5,1,.06),black=mat(0x0c0d11,.5,.2),chrome=mat(0xdfe4ea,.18,.9),glass=mat(0x3d5568,.04,.95),rubber=mat(0x101116,.9);
 const style=isPlayer?0:Math.floor(Math.random()*3);
 const body=pbr(isPlayer?state.CFG.body:[0xf2f4f7,0x6d7178,0xc8232c][style],.34,.62,.8,.12);
 paint.map=body.map=grime();
 const add=(geo,m,x,y,z,shadow)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=!!shadow;g.add(o);return o};
 const bx=(w,h,d,x,y,z,m,sh)=>add(new THREE.BoxGeometry(w,h,d),m,x,y,z,sh);
 // side profile (z,y) extruded across the width, with rounded edges
 const solid=(pts,w,m)=>{const sh=new THREE.Shape();const n=pts.length,mid=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]),t=Math.min(.45,.35/d);return[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]};
  pts.forEach((q,i)=>{const i0=mid(q,pts[(i+n-1)%n]),o=mid(q,pts[(i+1)%n]);i?sh.lineTo(...i0):sh.moveTo(...i0);sh.quadraticCurveTo(q[0],q[1],o[0],o[1])});
  const geo=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:true,bevelSize:.12,bevelThickness:.12,bevelSegments:6,curveSegments:10});
  geo.rotateY(-Math.PI/2);geo.translate(w/2,0,0);return add(geo,m,0,0,0,true)};
 solid([[2.7,1.9],[6.05,1.9],[6.05,3.3],[5.7,5.05],[4.9,5.75],[2.7,5.85]],3.95,paint); // cab
 solid([[2.7,5.95],[5,5.85],[2.7,6.55]],3.7,paint); // roof deflector
 const ws=bx(3.75,1.6,.06,0,4.18,6.02,glass);ws.rotation.x=-.2;
 bx(4.15,.32,.55,0,5.12,5.8,black);bx(3.9,.34,.08,0,3.2,6.17,black);
 for(const x of [-1,1]){
  bx(.06,1.35,1.45,x*2.11,4.15,4.75,glass);bx(.05,2.9,.05,x*2.11,3.4,3.9,black);bx(.08,.12,.4,x*2.14,3.1,4.2,black);
  bx(.7,.09,.09,x*2.35,4.75,5.75,black);bx(.28,1.15,.35,x*2.72,4.25,5.75,black);bx(.3,.4,.36,x*2.72,3.4,5.75,black);
  bx(.75,.6,.2,x*1.58,1.38,6.14,chrome);                        // headlamp housing
  const tank=add(new THREE.CylinderGeometry(.55,.55,1.9,20),chrome,x*1.75,1.35,2.6,true);tank.rotation.x=Math.PI/2;
  for(const z of [2,3.2])bx(.08,1.16,.12,x*2.3,1.35,z,black);
  bx(.3,.18,2.1,x*2,2.05,4.8,black);                            // wheel arch
  bx(.1,.3,3.6,x*2.2,1.25,-.6,chrome);                          // side guard
 }
 bx(4.15,.85,.4,0,1.35,5.92,paint,true);bx(4.2,.28,.45,0,.82,5.95,paint);
 bx(2.2,.75,.1,0,1.4,6.15,black);bx(2.9,1.05,.1,0,2.4,6.18,black);
 for(const y of [1.2,1.55,2.05,2.4,2.75])bx(y<2?2.2:2.9,.07,.06,0,y,6.24,chrome);
 bx(1.1,.26,.06,0,.85,6.2,chrome);
 bx(2.6,.5,9.6,0,1.45,-1.6,black);
 // trailer
 {// tanker barrel: polished shell, domed ends, bands, manholes, walkway, ladder, discharge valves
 const steel=pbr(0xaab2bb,.3,.9,.4,.2),band=pbr(0xe5243b,.4,.1,.6,.1),dk=mat(0x15171c,.55,.35);
 const cyl=(r,r2,h,x,y,z,m,rx=Math.PI/2,sh=false)=>{const o=add(new THREE.CylinderGeometry(r,r2,h,24),m,x,y,z,sh);o.rotation.x=rx;return o};
 cyl(2.1,2.1,9.4,0,3.9,-2.65,body,Math.PI/2,true);
 for(const z of [-7.35,2.05]){const d=add(new THREE.SphereGeometry(2.1,32,14),body,0,3.9,z,true);d.scale.set(1,1,.16)}
 for(const z of [-6,-2.65,.7])cyl(2.14,2.14,.14,0,3.9,z,steel);
 for(const z of [-7.1,1.8])cyl(2.13,2.13,.5,0,3.9,z,band);
 // cradle under the barrel
 for(const z of [-6.2,-2.65,.6]){bx(3.6,.34,.5,0,1.88,z,dk);for(const x of [-1.6,1.6])bx(.3,.9,.5,x,2.2,z,dk)}
 // roof: three manholes, vent, walkway with hand rails
 for(const z of [-5.4,-2.65,.1]){cyl(.62,.66,.34,0,6.06,z,steel,0);cyl(.5,.5,.14,0,6.28,z,dk,0);for(let k=0;k<6;k++){const a=k*Math.PI/3;bx(.07,.1,.07,Math.sin(a)*.55,6.28,z+Math.cos(a)*.55,steel)}}
 cyl(.09,.09,.5,.9,6.2,-3.9,steel,0);bx(.7,.06,8.6,0,6.07,-2.65,dk);
 for(const x of [-.38,.38]){bx(.04,.04,8.6,x,6.6,-2.65,steel);for(let z=-6.8;z<=1.5;z+=1.45)bx(.04,.55,.04,x,6.32,z,steel)}
 // side stripe and hazard placard plates
 for(const x of [-1,1]){bx(.05,.16,8.8,x*2.1,3.1,-2.65,band);bx(.5,.5,.05,x*2.12,4.9,-5.9,mat(0xf2b81c,.5)).rotation.z=Math.PI/4}
 // rear: ladder and discharge valves
 for(const x of [-.35,.35])bx(.06,3.3,.07,x,3.7,-7.8,steel);for(let y=2.2;y<5.3;y+=.4)bx(.7,.05,.06,0,y,-7.8,steel);
 for(const x of [-1.1,1.1]){cyl(.17,.17,.9,x,1.55,-7.45,steel,Math.PI/2);cyl(.22,.22,.2,x,1.55,-7.95,dk);bx(.08,.5,.08,x,1.95,-7.45,band)}
 cyl(.14,.14,2.2,0,1.2,-7.4,steel,Math.PI/2);
 // side toolboxes and hose tray
 for(const x of [-1,1])bx(.5,.7,1.5,x*2.4,1.55,-4.8,dk);
 }
 const c=document.createElement('canvas');c.width=1024;c.height=512;const ctx=c.getContext('2d');
 const bc=isPlayer?state.CFG.body:'#f4f6fb',dark=new THREE.Color(bc).getHSL({}).l<.55,label=isPlayer?state.CFG.name:'Zombie Village';ctx.fillStyle=bc;ctx.fillRect(0,0,1024,512);ctx.fillStyle='#e5243b';ctx.fillRect(0,410,1024,102);
 ctx.fillStyle=dark?'#fff':'#0a1b4a';ctx.font='bold 112px Arial';ctx.textAlign='center';ctx.fillText(label,512,270,960);
 ctx.font='bold 28px Arial';ctx.fillStyle=dark?'#e4e9f5':'#52617e';ctx.fillText('VILLAGE CARRIERS',512,325);
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
 const sm=new THREE.MeshBasicMaterial({map:tex});sm.userData.board=true;
 for(const x of [-1,1]){
  for(const z of [3.95,5.55])bx(.03,2.7,.03,x*2.11,3.35,z,black);
  bx(.1,.09,.34,x*2.14,3.15,4.25,chrome);bx(.5,.1,1,x*1.9,1.05,5.55,chrome);bx(.5,.1,1,x*1.9,1.5,5.6,chrome);
  bx(.95,1,.08,x*1.6,.95,-7.3,black);bx(.5,.12,.1,x*1.58,1.05,6.2,glass);
  const w=bx(1.5,.05,.05,x*.8,3.55,6.2,black);w.rotation.z=x*.25}
 bx(1.2,.32,.04,0,.82,6.24,mat(0xf2f2ee,.5));
 /*truck-detail*/{const lens=mat(0xf4f1e4,.1,.6),amber=mat(0xf08a12,.3,.2),red=mat(0xb3121f,.3,.2);
  const disc=(r,d,x,y,z,m)=>{add(new THREE.CylinderGeometry(r,r,d,14),m,x,y,z).rotation.x=Math.PI/2};
  for(const x of [-1,1]){
   for(const dx of [-.17,.19]){disc(.18,.08,x*1.58+dx,1.38,6.26,chrome);disc(.13,.1,x*1.58+dx,1.38,6.28,lens)}
   bx(.3,.16,.08,x*1.85,1.95,6.19,amber);disc(.11,.08,x*1.7,.82,6.2,lens);bx(.34,.2,.06,x*1.6,1.05,-7.38,red);
   bx(.1,1.75,.09,x*1.9,4.18,6.06,black);                                   // windscreen seal
   for(const y of [3.45,4.85])bx(.07,.09,1.6,x*2.13,y,4.75,black);          // side window frame
   for(const z of [3.98,5.52])bx(.07,1.45,.09,x*2.13,4.15,z,black);
   for(const [wz,r] of [[4.8,1.08],[-4.45,1.02]])for(let i=0;i<=6;i++){const a=.35+i*.4,o=bx(.62,.09,.46,x*1.98,.83+Math.sin(a)*r,wz+Math.cos(a)*r,black);o.rotation.x=Math.PI/2-a} // curved mudguards
   bx(.85,.9,.07,x*1.75,.85,-7.05,black);
   add(new THREE.CylinderGeometry(.07,.16,.9,10),chrome,x*.7,5.98,4.2).rotation.x=Math.PI/2;
  }
  for(let i=-6;i<=6;i++)bx(.04,.9,.04,i*.22,2.4,6.25,black);
  for(const y of [1.82,2.98])bx(3.05,.09,.1,0,y,6.23,chrome);
  {bx(3.3,.12,.14,0,5.82,5.3,black);for(const x of [-1.2,-.4,.4,1.2]){disc(.21,.22,x,6.04,5.3,black);disc(.16,.06,x,6.04,5.43,lens)}}
  add(new THREE.CylinderGeometry(.17,.17,4.6,12),chrome,-1.9,3.8,2.32,true);add(new THREE.CylinderGeometry(.22,.22,1.5,12),black,-1.9,3,2.32);
 }
 const merge=grp=>{const sets=new Map();for(const o of [...grp.children])if(o.isMesh){o.updateMatrix();const q=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();q.applyMatrix4(o.matrix);(sets.get(o.material)||sets.set(o.material,[]).get(o.material)).push(q);grp.remove(o)}
  for(const [m,list] of sets){const geo=new THREE.BufferGeometry();for(const [k,size] of [['position',3],['normal',3],['uv',2]]){const all=new Float32Array(list.reduce((n,q)=>n+q.attributes[k].array.length,0));let at=0;for(const q of list){all.set(q.attributes[k].array,at);at+=q.attributes[k].array.length}geo.setAttribute(k,new THREE.BufferAttribute(all,size))}
   const o=new THREE.Mesh(geo,m);o.castShadow=m!==glass;grp.add(o)}};
 merge(g);
 // wheels with rounded tyres and hub nuts (one shared wheel for every truck)
 if(!createTruck.wheel){const tyre=new THREE.LatheGeometry([[.5,-.3],[.7,-.31],[.8,-.24],[.83,-.1],[.83,.1],[.8,.24],[.7,.31],[.5,.3]].map(q=>new THREE.Vector2(...q)),24),rim=new THREE.CylinderGeometry(.52,.52,.56,20),cap=new THREE.CylinderGeometry(.17,.2,.72,10),nut=new THREE.CylinderGeometry(.055,.055,.66,6);
  const w=new THREE.Group(),rubberW=mat(0x101116,.9),chromeW=mat(0xdfe4ea,.18,.9),blackW=mat(0x0c0d11,.5,.2);const part=(geo,m,y=0,zz=0)=>{const o=new THREE.Mesh(geo,m);o.rotation.z=Math.PI/2;o.position.set(0,y,zz);w.add(o)};
  part(tyre,rubberW);part(rim,chromeW);part(cap,blackW);for(let k=0;k<8;k++)part(nut,blackW,Math.sin(k*.785)*.34,Math.cos(k*.785)*.34);
  const block=new THREE.BoxGeometry(.5,.07,.11),slot=new THREE.BoxGeometry(.6,.09,.17);
  for(let k=0;k<22;k++){const a=k*Math.PI/11,o=new THREE.Mesh(block,rubberW);o.position.set(0,Math.cos(a)*.83,Math.sin(a)*.83);o.rotation.x=a;w.add(o)}
  for(let k=0;k<6;k++){const a=k*Math.PI/3+.4,o=new THREE.Mesh(slot,blackW);o.position.set(0,Math.cos(a)*.42,Math.sin(a)*.42);o.rotation.x=a;w.add(o)}
  merge(w);createTruck.wheel=w}
 for(const z of [-6.2,-4.45,-2.7,1,4.8])for(const x of [-1.95,1.95]){const w=createTruck.wheel.clone();w.position.set(x,.83,z);w.userData.wheel=true;g.add(w)}
 return g;
}
export function freeTree(root){const shared=new Set();createTruck.wheel.traverse(o=>{if(o.geometry){shared.add(o.geometry);shared.add(o.material)}});
 root.traverse(o=>{if(o.geometry&&!shared.has(o.geometry))o.geometry.dispose();const m=o.material;if(m&&!shared.has(m)&&m!==state.kitMat){if(m.map)m.map.dispose();m.dispose()}})}
export function rebuild(){const p=state.player;if(p.userData.model)return;p.clear();p.userData.model=vehicleModel(state.CFG.veh,p);p.add(state.head,state.head.target)}
export function seatSwap(){
 if(state.board)return;
 if(state.foot){const v=nearRide();if(!v)return;
  boardIn(v,()=>{state.ride=v;state.yaw=v.userData.yaw||0;state.foot=false;state.man.visible=false;say(v!==state.player?'DRIVE!':state.gi?(state.inv.med?'SHUTTER OPENING… THEN PRESS GAS':"You can't leave without the medicine. Find it first!"):'GO!');stop();hudAmmo();if(state.gi)state.gi.t=Math.max(state.gi.t,.05)})}
 else{if(Math.abs(state.speed)>3)return;state.ride.userData.yaw=state.yaw;
  if(!boardOut(state.ride)){say('DOOR BLOCKED');return}
  levelOut(state.ride);state.foot=true;stop()}}
function stop(){state.speed=state.vx=state.vz=state.steer=state.orbit=state.gas=state.brk=0;release();ui()}
export function driveCar(dt){const car=state.ride;if(!car)return;car.userData=car.userData||{};car.userData.wheels=car.userData.wheels||[];car.userData.front=car.userData.front||[];state.keys=state.keys||{};state.held=state.held||{};state.keys.gas=!!(state.keys.gas||state.held.w||state.held.arrowup);state.keys.brake=!!(state.keys.brake||state.held.s||state.held.arrowdown);state.keys.left=!!(state.keys.left||state.held.a||state.held.arrowleft);state.keys.right=!!(state.keys.right||state.held.d||state.held.arrowright);const f=()=>[-Math.sin(state.yaw),-Math.cos(state.yaw)];let [fx,fz]=f(),vf=state.vx*fx+state.vz*fz,vl=state.vx*-fz+state.vz*fx;
 pedals(dt);
 const rough=gap(car.position.x,car.position.z)>10;
 if(state.keys.brake)vf=vf>.5?Math.max(0,vf-28*state.brk*dt):Math.max(-9,vf-8*state.brk*dt);else if(state.keys.gas)vf+=15*state.gas*Math.max(0,1-vf/(rough?20:33))*dt;else vf-=Math.sign(vf)*Math.min(Math.abs(vf),1.6*dt);
 vf*=Math.exp(-(rough?.35:.08)*dt);vl*=Math.exp(-(rough?3.5:state.keys.brake&&vf>12?2.5:8)*dt);
 state.steer=THREE.MathUtils.damp(state.steer,(state.keys.right?1:0)-(state.keys.left?1:0)||state.turn,7,dt);
 const old=state.yaw;state.yaw-=vf*Math.tan(state.steer*.55/(1+Math.abs(vf)/14))/4.7*dt;
 state.vx=fx*vf-fz*vl;state.vz=fz*vf+fx*vl;[fx,fz]=f();
 const nx=car.position.x+state.vx*dt,nz=car.position.z+state.vz*dt;
 const K=car===state.car?CAR_K:VEH_SCALE;
 if([3*K,0,-3*K].some(d=>blocked(nx+fx*d,nz+fz*d,1.4*K,car))){const hit=Math.hypot(state.vx,state.vz);if(hit>12)hurt(Math.round((hit-12)*2));state.yaw=old;state.vx*=-.2;state.vz*=-.2;vf*=-.2}
 else{car.position.x=nx;car.position.z=nz;state.okm+=Math.abs(vf)*dt/1000}
 car.rotation.y=Math.PI+state.yaw;const vp=vehiclePose(car.position.x,car.position.z,state.yaw,3*K);car.position.y=vp.y;tilt(car,vf,dt,vp.pitch);for(const h of car.userData.front)h.rotation.y=-state.steer*.45;for(const w of car.userData.wheels)w.rotation.x+=vf*dt/(w.userData.r||.7);suspension(car,vf,state.steer,rough,dt);
 state.speed=vf*3.6;$('speed').textContent=Math.round(Math.abs(state.speed));$('distance').textContent=state.okm.toFixed(2)}
export function openSeat(){seatSwap();hudAmmo();state.firing=false}

export function bootTrafficModels() {
state.loadColors=[0xc9a46a,0xb98d50,0xd2b27a,0xa57c48];
state.carriers=[...[0xf1ede0,0xe08a1c,0xc81e24,0x2563a6].map((c,i)=>({g:createTruck(false,c),w:i<3?4:2,flip:true,speed:[11,22]})),
 ...[0xc8232c,0x1f6fb8].map(c=>({g:busProto(c),w:2,speed:[16,28]})),
 {g:autoProto(0xf2c230),w:4,speed:[10,16]},{g:bikeProto(0xc4161c),w:3,speed:[16,30]},{g:bikeProto(0x1d5fd0),w:2,speed:[14,26]},
 {g:carProto(0xe5e7eb),w:2,speed:[20,32]},{g:carProto(0x8d1f2c),w:1,speed:[20,32]},{g:tractorProto(0xc81e24),w:2,speed:[7,11]}];
for(const c of state.carriers){c.g.scale.setScalar(c.flip?.78:1);const b=new THREE.Box3().setFromObject(c.g);c.hw=Math.max(.6,(b.max.x-b.min.x)/2*(c.flip?.82:.95));c.len=[b.min.z,b.max.z]}
state.carrierBag=state.carriers.flatMap(c=>Array(c.w).fill(c));
}

export function bootPlayerTruck() {
state.player=new THREE.Group();
// Every drivable vehicle exposes wheel/steering arrays. GLB player trucks have no procedural wheel groups,
// so initialise empty arrays rather than letting driveCar throw while iterating undefined.
state.player.userData.wheels=[];
state.player.userData.front=[];
state.player.position.set(0,0,5);
state.player.rotation.y=Math.PI;
state.scene.add(state.player);
}

export function bootTruckLights() {
state.head=new THREE.SpotLight(0xffe7b8,900,120,.5,.6,1.6);
state.head.position.set(0,2.5,6.2);
state.head.target.position.set(0,0,40);
state.boardMat=null;
rebuild();
}

export function bootPickup() {
state.car=new THREE.Group();
state.ride=state.player;
state.vx=0;
state.vz=0;
state.lootCrate=new THREE.Group();
{const wood=mat(0x62452d,.82,.12),iron=mat(0x343b42,.45,.65),glow=mat(0xc99b43,.25,.5);const part=(g,m,x,y,z)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;state.lootCrate.add(o)};part(new THREE.BoxGeometry(1.25,.72,.85),wood,0,.38,0);part(new THREE.BoxGeometry(1.32,.09,.92),iron,0,.77,0);part(new THREE.BoxGeometry(.12,.78,.96),iron,0,.39,0);part(new THREE.BoxGeometry(.2,.2,.08),glow,0,.4,.49);state.lootCrate.position.set(16,.02,-35);state.scene.add(state.lootCrate);}
{const paint=mat(0xe2b33c,.32,.4),dark=mat(0x14161a,.6,.2),glass=mat(0x3d5568,.05,.95),chrome=mat(0xd5dbe2,.2,.9),lens=mat(0xf4f1e4,.1,.6),red=mat(0xb3121f,.3,.2);
 const add=(g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;state.car.add(o);return o};
 const bx=(w,h,d,x,y,z,m)=>add(new THREE.BoxGeometry(w,h,d),m,x,y,z);
 const side=(pts,w,m)=>{const sh=new THREE.Shape();pts.forEach((p,i)=>i?sh.lineTo(...p):sh.moveTo(...p));const g=new THREE.ExtrudeGeometry(sh,{depth:w,bevelEnabled:true,bevelSize:.07,bevelThickness:.07,bevelSegments:2});g.rotateY(-Math.PI/2);g.translate(w/2,0,0);return add(g,m)};
 side([[-.6,.6],[2.65,.6],[2.65,1.22],[1.35,1.45],[-.6,1.45]],2.15,paint);
 side([[-.6,1.42],[1.35,1.42],[.75,2.5],[-.6,2.5]],2.05,paint);
 side([[-.42,1.6],[1.08,1.6],[.68,2.32],[-.42,2.32]],2.22,glass);
 bx(1.85,1.05,.05,0,1.98,1.14,glass).rotation.x=-.5;bx(1.7,.6,.05,0,2.02,-.7,glass);
 bx(2.2,.22,2.15,0,.8,-1.65,dark);for(const x of [-1.08,1.08]){bx(.14,.6,2.15,x,1.15,-1.65,paint);bx(.2,.07,2.15,x,1.47,-1.65,dark)}
 bx(2.3,.6,.14,0,1.15,-2.72,paint);bx(2.4,.24,.22,0,.66,-2.78,chrome);bx(2.4,.26,.24,0,.68,2.72,chrome);bx(1.2,.34,.08,0,1.02,2.74,dark);
 for(const x of [-.85,.85]){bx(.36,.22,.08,x,1.04,2.74,lens);bx(.24,.3,.08,x*1.1,1.18,-2.81,red)}
 for(const x of [-1.27,1.27])bx(.2,.24,.14,x,1.72,1.12,dark);
 state.car.userData.wheels=[];state.car.userData.front=[];
 for(const z of [1.75,-1.75])for(const x of [-1.1,1.1]){const hub=new THREE.Group(),w=createTruck.wheel.clone();hub.position.set(x,.52,z);w.scale.setScalar(.62);hub.add(w);state.car.add(hub);state.car.userData.wheels.push(w);if(z>0)state.car.userData.front.push(hub)}}
state.car.scale.setScalar(CAR_SCALE);
state.car.visible=false;
state.scene.add(state.car);
state.alt=new THREE.Group();state.alt.userData={wheels:[],front:[]};vehicleModel(state.CFG.veh==='army'?'gmc':'army',state.alt);state.alt.visible=false;state.scene.add(state.alt);
}
