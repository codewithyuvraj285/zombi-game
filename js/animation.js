import * as THREE from 'three';
import { fpsOn } from './fps.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { state } from './state.js';
import { canvasTex } from './utils.js';
import { track } from './loading.js';
import { createProceduralHero } from './animeModels.js';

const heroFile=()=>state.CFG.hero==='old'?'hero':'hero2';

export function loadAvatar(){const t=track('hero',1);try{setupProceduralAvatar()}catch(e){console.error('Procedural hero setup failed',e)}finally{t.finish()}}
// Renderpeople "Nathan" rig: bone names look like rp_nathan_animated_003_walking_upperarm_r_049

function setupProceduralAvatar() {
  const built=createProceduralHero(),sc=built.root,B=state.bones=built.bones;
  const q=a=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),a),tracks=[];
  for(const [name,phase] of [['LeftUpLeg',0],['RightUpLeg',Math.PI],['LeftArm',Math.PI],['RightArm',0]]){const vals=[];for(const t of [0,.5,1]){const v=q(Math.sin(t*Math.PI*2+phase)*.42);vals.push(v.x,v.y,v.z,v.w)}tracks.push(new THREE.QuaternionKeyframeTrack(name+'.quaternion',[0,.5,1],vals))}
  const walk=new THREE.AnimationClip('walk',1,tracks),idleTracks=Object.keys(B).map(n=>new THREE.QuaternionKeyframeTrack(n+'.quaternion',[0,1],[0,0,0,1,0,0,0,1]));
  const idle=new THREE.AnimationClip('idle',1,idleTracks);state.mixer=new THREE.AnimationMixer(sc);
  const wa=state.mixer.clipAction(walk),ia=state.mixer.clipAction(idle);wa.play();ia.play();ia.setEffectiveWeight(1);wa.setEffectiveWeight(0);
  state.AC.idle=ia;state.AC.walk=wa;state.AW={idle:1,walk:0};
  state.adjust=['Head','Spine','LeftUpLeg','LeftLeg','RightUpLeg','RightLeg','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand'].map(n=>({b:B[n],q:B[n].quaternion.clone()}));
  state.runW=state.airW=0;state.avatar=sc;state.pivot=new THREE.Group();state.pivot.add(sc);state.man.add(state.pivot);if(state.hold)state.pivot.add(state.hold);
  state.pivot.position.y=.02;state.crawlW=state.crawlT=0;state.body.visible=false;state.mixer.update(0);
}

const ALIAS={RightArm:'upperarm_r',RightForeArm:'lowerarm_r',RightHand:'hand_r',LeftArm:'upperarm_l',LeftForeArm:'lowerarm_l',LeftHand:'hand_l',
 LeftUpLeg:'upperleg_l',LeftLeg:'lowerleg_l',LeftFoot:'foot_l',LeftBall:'ball_l',RightUpLeg:'upperleg_r',RightLeg:'lowerleg_r',RightFoot:'foot_r',RightBall:'ball_r',
 Hips:'hip',Spine:'spine_01',Head:'head',HeadEnd:'head_end'};
const UE={LeftUpLeg:'thigh_l',LeftLeg:'calf_l',RightUpLeg:'thigh_r',RightLeg:'calf_r',Hips:'pelvis',HeadEnd:'head_leaf'};
// lowest world-space Y of every skinned vertex in the current pose (falls back to plain geometry for static meshes)
function posedMinY(root){
 root.updateMatrixWorld(true);const v=new THREE.Vector3();let min=Infinity;
 root.traverse(o=>{if(!o.isMesh||!o.geometry)return;const P=o.geometry.attributes.position;if(!P)return;
  if(o.isSkinnedMesh&&o.skeleton){o.skeleton.update();for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i);o.boneTransform(i,v);v.applyMatrix4(o.matrixWorld);if(v.y<min)min=v.y}}
  else for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);if(v.y<min)min=v.y}});
 return min}
export function setupAvatar(g){const sc=g.scene,B=state.bones,V=()=>new state.V3();
 sc.traverse(o=>{if(o.isBone)for(const k in ALIAS)if(o.name===(UE[k]||ALIAS[k])||new RegExp('walking_'+ALIAS[k]+'_\\d+$').test(o.name))B[k]=o;
  if(o.isMesh){o.frustumCulled=false;o.castShadow=true;
  for(const m of [].concat(o.material)){for(const k of ['map','emissiveMap'])if(m[k]){m[k].encoding=THREE.LinearEncoding;m[k].anisotropy=2;m[k].needsUpdate=true}
   if('metalness' in m){m.metalness=Math.min(m.metalness,.12);m.roughness=Math.max(m.roughness,.62)}m.needsUpdate=true}}});
 addCuteHeroDetails(B.Head);
 const src=g.animations.find(a=>/^walk$/i.test(a.name))||g.animations[0],hipT=B.Hips.name+'.position';
 // in-place walk: keep rotations and the hip bob, drop root motion (the game moves the character itself)
 const walk=new THREE.AnimationClip('walk',src.duration,src.tracks.filter(t=>t.name.endsWith('.quaternion')||(state.CFG.hero==='old'&&t.name===hipT)));
 state.mixer=new THREE.AnimationMixer(sc);const act=state.mixer.clipAction(walk);act.play();
 const at=t=>{state.mixer.setTime(t);sc.updateMatrixWorld(true)},w=n=>B[n].getWorldPosition(V());
 // normalise height to 1.75, face +z, feet on the ground
 at(0);sc.scale.multiplyScalar(1.75/(w('HeadEnd').y-Math.min(w('LeftBall').y,w('RightBall').y)));sc.updateMatrixWorld(true);
 const fwd=w('LeftBall').sub(w('LeftFoot')).add(w('RightBall').sub(w('RightFoot')));sc.rotation.y-=Math.atan2(fwd.x,fwd.z);
 let ground=1e9,passT=0,best=1e9;
 for(let t=0;t<walk.duration;t+=.04){at(t);const l=w('LeftFoot'),r=w('RightFoot'),d=Math.abs(l.z-r.z);ground=Math.min(ground,w('LeftBall').y,w('RightBall').y);if(d<best){best=d;passT=t}}
 // idle pose (the file has no idle): legs straight, arms relaxed
 at(passT);const down=(a,b,x,z)=>aimBone(B[a],B[b],w(a).add(state._d.set(x,-1,z).clone()));
 for(const [s,x] of [['Left',1],['Right',-1]]){down(s+'UpLeg',s+'Leg',x*.03,0);down(s+'Leg',s+'Foot',0,-.02);down(s+'Arm',s+'ForeArm',x*.14,0);down(s+'ForeArm',s+'Hand',x*.06,.12)}
 const hp=w('Hips');hp.y-=Math.min(w('LeftBall').y,w('RightBall').y)-ground;B.Hips.position.copy(B.Hips.parent.worldToLocal(hp));
 const idle=new THREE.AnimationClip('idle',1,walk.tracks.map(tr=>{const n=tr.name.split('.'),o=THREE.PropertyBinding.findNode(sc,n[0]),v=o[n[1]].toArray();
  return new tr.constructor(tr.name,[0,1],v.concat(v))}));
 state.mixer.stopAllAction();sc.position.y=.025-ground;
 state.AC.idle=state.mixer.clipAction(idle);state.AC.walk=act;
 for(const k in state.AC){state.AC[k].play();state.AC[k].setEffectiveWeight(k==='idle'?1:0)}
 state.mixer.update(0);
 // Snap the complete skinned model's lowest point to the character origin.
 // This also accounts for imported GLB pivots that are not at the soles.
 sc.updateMatrixWorld(true);
 // Box3.setFromObject() reads the un-posed bind pose of skinned meshes, so shoes ended up below the floor.
 // Measure the real skinned vertices in the idle pose instead and rest the soles just above the floor.
 const floorY = posedMinY(sc);
 if (Number.isFinite(floorY)) sc.position.y -= floorY - .018;
 state.adjust=['Head','Spine','LeftUpLeg','LeftLeg','RightUpLeg','RightLeg','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand'].map(n=>({b:B[n],q:B[n].quaternion.clone()}));
 state.runW=state.airW=0;state.avatar=sc;state.pivot=new THREE.Group();state.pivot.add(sc);state.man.add(state.pivot);state.crawlW=state.crawlT=0;state.body.visible=false}
// rotate a bone about the character's left-right axis, whatever its local axes are
function swing(name,angle){const b=state.bones[name];state._pp.set(1,0,0).applyQuaternion(state.man.quaternion);
 b.parent.getWorldQuaternion(state._q2);state._pp.applyQuaternion(state._q2.invert());b.quaternion.premultiply(state._q1.setFromAxisAngle(state._pp,angle));b.updateMatrixWorld(true)}
export function aimBone(bone,child,target){bone.getWorldPosition(state._a);child.getWorldPosition(state._b);state._c.copy(state._b).sub(state._a).normalize();state._d.copy(target).sub(state._a).normalize();
 state._q1.setFromUnitVectors(state._c,state._d);bone.getWorldQuaternion(state._q2);state._q2.premultiply(state._q1);bone.parent.getWorldQuaternion(state._q1);state._q1.invert();bone.quaternion.copy(state._q1.multiply(state._q2));bone.updateMatrixWorld(true)}
export function solveArm(side,target,pole){const up=state.bones[side+'Arm'],fo=state.bones[side+'ForeArm'],ha=state.bones[side+'Hand'];if(!up||!fo||!ha)return;
 up.getWorldPosition(state._S);fo.getWorldPosition(state._E0);ha.getWorldPosition(state._H0);const L1=state._S.distanceTo(state._E0),L2=state._E0.distanceTo(state._H0);
 state._dir.copy(target).sub(state._S);let d=state._dir.length();state._dir.divideScalar(d||1);d=Math.min(d,(L1+L2)*.999);d=Math.max(d,Math.abs(L1-L2)+.001);
 const x=(L1*L1-L2*L2+d*d)/(2*d),h=Math.sqrt(Math.max(0,L1*L1-x*x));
 state._pp.copy(pole).addScaledVector(state._dir,-pole.dot(state._dir)).normalize();state._E.copy(state._S).addScaledVector(state._dir,x).addScaledVector(state._pp,h);state._T.copy(state._S).addScaledVector(state._dir,d);
 aimBone(up,fo,state._E);aimBone(fo,ha,state._T)}
export function setCurl(on,amt=1){if(on===false&&!state.curled)return;for(const b of state.curlBones){if(on){state.curlQ.setFromAxisAngle(state.curlAxis,b.userData.curl*amt*(b.name.startsWith('Left')?1:1));b.quaternion.copy(b.userData.bq).multiply(state.curlQ)}else b.quaternion.copy(b.userData.bq)}state.curled=!!on}
export function updateHold(dt,move,fast){const w=state.cur&&state.WS[state.cur];const show=!!w&&state.foot&&state.openOn&&state.man.visible&&!fpsOn();state.hold.visible=show;if(!show){if(state.curled)setCurl(false);return}
 state.bobT+=dt*(move?(fast?12:7.5):1.6);const bob=move?Math.sin(state.bobT)*(fast?.016:.008):Math.sin(state.bobT)*.003;
 let [x,y,z]=w.hold,rx=0,ry=0,rz=0;
 if(fast){y-=.05;rx+=.22;x+=.03}
 if(w.melee){if(state.meleeT>0){const p=1-state.meleeT/.34,e=Math.sin(p*Math.PI);x=-.34+.62*p;z=.18+.34*e;y=1.3+.1*e-.12*p;rx=-.9+1.5*p;rz=-.5+1.2*p;ry=.5-1.0*p}else{rx=-.55;rz=-.15}}
 else{z-=state.recoil*.05;rx-=state.recoil*.1;if(state.reloadT>0){const p=1-state.reloadT/w.rel,s=Math.sin(Math.min(1,p)*Math.PI);y-=.13*s;rx+=.65*s;x+=.04*s}}
 state.hold.position.set(x,y+bob,z);state.hold.rotation.set(rx,ry,rz);
 if(state.flashT>0){state.flash.visible=true;state.flash.position.set(...(w.muz||[0,0,0]).map((v,i)=>v-(w.grip?w.grip[i]:0)))}else state.flash.visible=false}
export function pose(move,fast,dt){if(!state.avatar)return;
 const air=state.man.position.y>.06,tgt=move&&!state.crawl?'walk':'idle',k=Math.min(1,dt*12);
 // undo last frame's extra rotations so they never accumulate
 for(const a of state.adjust)a.b.quaternion.copy(a.q);
 for(const n in state.AC){state.AW[n]+=((n===tgt?1:0)-state.AW[n])*k;state.AC[n].setEffectiveWeight(state.AW[n])}
 state.runW+=((move&&fast?1:0)-state.runW)*k;state.airW+=((air?1:0)-state.airW)*k;
 state.AC.walk.timeScale=1.7+state.runW*.9;state.mixer.update(dt);
 for(const a of state.adjust)a.q.copy(a.b.quaternion);
 // crawl: tip the whole model onto its front, then paddle arms and legs
 state.crawlW+=((state.crawl?1:0)-state.crawlW)*Math.min(1,dt*7);const c=state.crawlW;if(move)state.crawlT+=dt*5;
 state.pivot.rotation.x=1.45*c;state.pivot.position.set(0,.2*c,-.9*c);
 state.man.updateMatrixWorld(true);
 if(c>.01){swing('Head',-1*c);for(const [s,i] of [['Left',1],['Right',-1]]){const p=Math.sin(state.crawlT)*i;
  swing(s+'Arm',(-2.5+.4*p)*c);swing(s+'ForeArm',-.5*c);swing(s+'Leg',(.15+Math.max(0,-p)*.8)*c)}}
 const r=state.runW,j=state.airW;
 if(r>.01){swing('Spine',.22*r);for(const s of ['Left','Right'])swing(s+'ForeArm',-1.1*r)}
 if(j>.01)for(const [s,i] of [['Left',0],['Right',1]]){swing(s+'UpLeg',(-.6+i*.35)*j);swing(s+'Leg',.9*j);swing(s+'Arm',-.5*j)}
 updateHold(dt,move,fast);
 // Walk/run clips can dip a foot below the origin even when the character root
 // is on the floor. Correct the pivot from the live foot-bone world positions.
 state.man.updateMatrixWorld(true);
 const lf=state.bones.LeftFoot,rf=state.bones.RightFoot;
 if(lf&&rf){
   lf.getWorldPosition(state._a);rf.getWorldPosition(state._b);
   const lowest=Math.min(state._a.y,state._b.y);
   if(lowest<0)state.pivot.position.y+=-lowest;
 }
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
state.avatar=null;
state.mixer=null;
state.AC={};
state.AW={idle:1,walk:0};
state.bones={};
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
