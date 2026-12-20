import * as THREE from 'three';
import { fpsOn } from './fps.js';
import { state } from './state.js';
import { canvasTex } from './utils.js';
import { buildPlayer } from './characters/ProceduralPlayer.js';
import { PlayerAnimator } from './characters/CharacterAnimator.js';

// ---------------------------------------------------------------------------------------------
// The hero is a fully procedural articulated character (see js/characters/). There is no GLB,
// no download and no async step: loadAvatar() builds it synchronously from Three.js geometry.
// ---------------------------------------------------------------------------------------------
export function loadAvatar(){
 const rig=buildPlayer(state.CFG.hero==='old'?'old':'new');
 state.heroRig=rig;state.bones=rig.J;                    // same bone names the IK / camera code already uses
 state.pivot=new THREE.Group();state.pivot.add(rig.root);state.man.add(state.pivot);
 state.avatar=rig.root;state.anim=new PlayerAnimator(rig,state.pivot);
 state.crawlW=0;state.runW=state.airW=0;state.body.visible=false;
 state.man.updateMatrixWorld(true);
 // rest pose so the very first frame is valid (never a T-pose)
 state.anim.update(.016,{speed:0,grounded:true,hp:100});state.anim.groundFix(state.man,0,.016,false);
}

export function aimBone(bone,child,target){bone.getWorldPosition(state._a);child.getWorldPosition(state._b);state._c.copy(state._b).sub(state._a).normalize();state._d.copy(target).sub(state._a).normalize();
 state._q1.setFromUnitVectors(state._c,state._d);bone.getWorldQuaternion(state._q2);state._q2.premultiply(state._q1);bone.parent.getWorldQuaternion(state._q1);state._q1.invert();bone.quaternion.copy(state._q1.multiply(state._q2));bone.updateMatrixWorld(true)}
export function solveArm(side,target,pole){const up=state.bones[side+'Arm'],fo=state.bones[side+'ForeArm'],ha=state.bones[side+'Hand'];if(!up||!fo||!ha)return;
 up.getWorldPosition(state._S);fo.getWorldPosition(state._E0);ha.getWorldPosition(state._H0);const L1=state._S.distanceTo(state._E0),L2=state._E0.distanceTo(state._H0);
 state._dir.copy(target).sub(state._S);let d=state._dir.length();state._dir.divideScalar(d||1);d=Math.min(d,(L1+L2)*.999);d=Math.max(d,Math.abs(L1-L2)+.001);
 const x=(L1*L1-L2*L2+d*d)/(2*d),h=Math.sqrt(Math.max(0,L1*L1-x*x));
 state._pp.copy(pole).addScaledVector(state._dir,-pole.dot(state._dir)).normalize();state._E.copy(state._S).addScaledVector(state._dir,x).addScaledVector(state._pp,h);state._T.copy(state._S).addScaledVector(state._dir,d);
 aimBone(up,fo,state._E);aimBone(fo,ha,state._T)}
export function setCurl(on,amt=1){if(on===false&&!state.curled)return;for(const b of state.curlBones){if(on){state.curlQ.setFromAxisAngle(state.curlAxis,b.userData.curl*amt*(b.name.startsWith('Left')?1:1));b.quaternion.copy(b.userData.bq).multiply(state.curlQ)}else b.quaternion.copy(b.userData.bq)}state.curled=!!on}
export function updateHold(dt,move,fast){const w=state.cur&&state.WS[state.cur];const show=!!w&&state.foot&&state.openOn&&state.man.visible&&!(state.crawlW>.2)&&state.hp>0&&!fpsOn();state.hold.visible=show;if(!show){if(state.curled)setCurl(false);return}
 state.bobT+=dt*(move?(fast?12:7.5):1.6);const bob=move?Math.sin(state.bobT)*(fast?.016:.008):Math.sin(state.bobT)*.003;
 let [x,y,z]=w.hold,rx=0,ry=0,rz=0;
 if(fast){y-=.05;rx+=.22;x+=.03}
 if(w.melee){if(state.meleeT>0){const p=1-state.meleeT/.34,e=Math.sin(p*Math.PI);x=-.34+.62*p;z=.18+.34*e;y=1.3+.1*e-.12*p;rx=-.9+1.5*p;rz=-.5+1.2*p;ry=.5-1.0*p}else{rx=-.55;rz=-.15}}
 else{z-=state.recoil*.05;rx-=state.recoil*.1;if(state.reloadT>0){const p=1-state.reloadT/w.rel,s=Math.sin(Math.min(1,p)*Math.PI);y-=.13*s;rx+=.65*s;x+=.04*s}}
 state.hold.position.set(x,y+bob,z);state.hold.rotation.set(rx,ry,rz);
 if(state.flashT>0){state.flash.visible=true;state.flash.position.set(...(w.muz||[0,0,0]).map((v,i)=>v-(w.grip?w.grip[i]:0)))}else state.flash.visible=false}
// Called once per frame while on foot. move/fast keep the old signature (vehicle boarding uses it);
// the real driver of the animation is the measured speed, so feet match the ground exactly.
export function pose(move,fast,dt){if(!state.avatar||!state.anim)return;
 const sp=state.speedNow!=null?state.speedNow:(move?(fast?11:4.5):0);
 const w=state.cur&&state.WS[state.cur],armed=!!w&&state.foot&&state.openOn&&!fpsOn();
 const mp=state.meleeT>0?1-state.meleeT/.34:-1,rp=state.reloadT>0&&w?1-state.reloadT/w.rel:-1;
 const gy=state.groundY||0,air=state.man.position.y>gy+.06;
 state.anim.update(dt,{speed:state.crawl?Math.min(sp,1.6):sp,vy:state.vy||0,grounded:!air,crawl:!!state.crawl,armed,recoil:state.recoil||0,reloadP:rp,meleeP:mp,hp:state.hp});
 state.anim.groundFix(state.man,gy,dt,air); // plant the boots: bent knees lower the hips, straight legs never float
 state.crawlW=state.anim.crawlW;state.airW=state.anim.air;state.animState=state.anim.state;
 updateHold(dt,move,fast);
 // the arms are re-solved by IK toward the weapon grip AFTER the base pose; skipped while prone / dead
 if(state.hold.visible){const w=state.WS[state.cur];state.man.updateMatrixWorld(true);
  state.heldMesh.geometry=state.WG[state.cur];
  const weaponScale=state.cur==='pistol'?1.35:state.cur==='deagle'?1.6:state.cur==='knife'?1.25:1.15;
  state.heldMesh.scale.setScalar(weaponScale);
  state.pole.set(-.5,-.9,-.35).applyQuaternion(state.man.quaternion);
  state.hold.localToWorld(state.gripW.set(0,0,0));solveArm('Right',state.gripW,state.pole);
  if(w.melee){setCurl(true,.9)}
  else{state.hold.localToWorld(state.supW.set(...w.sup));state.pole.set(.5,-.9,-.35).applyQuaternion(state.man.quaternion);solveArm('Left',state.supW,state.pole);setCurl(true,.85)}}
}

export function bootAvatar() {
state.curlBones=[];
state._a=new state.V3();
state._b=new state.V3();
state._c=new state.V3();
state._d=new state.V3();
state._q1=new THREE.Quaternion();
state._q2=new THREE.Quaternion();
state._S=new state.V3();
state._E0=new state.V3();
state._H0=new state.V3();
state._dir=new state.V3();
state._pp=new state.V3();
state._E=new state.V3();
state._T=new state.V3();
state.curlQ=new THREE.Quaternion();
state.curlAxis=new state.V3(1,0,0);
state.curled=false;
state.hold=new THREE.Group();
state.man.add(state.hold);
state.hold.visible=false;
state.heldMesh=new THREE.Mesh(state.WG.pistol,state.gunMat);
state.heldMesh.castShadow=true;
state.hold.add(state.heldMesh);
state.flashTex=canvasTex(64,64,(g,w,h)=>{const r=g.createRadialGradient(32,32,1,32,32,31);r.addColorStop(0,'#fff');r.addColorStop(.25,'#ffd37a');r.addColorStop(.6,'#ff8a1f88');r.addColorStop(1,'#0000');g.fillStyle=r;g.fillRect(0,0,64,64)});
state.flash=new THREE.Sprite(new THREE.SpriteMaterial({map:state.flashTex,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,fog:false}));
state.flash.visible=false;
state.flash.scale.set(.32,.32,.32);
state.hold.add(state.flash);
state.pole=new state.V3();
state.gripW=new state.V3();
state.supW=new state.V3();
}