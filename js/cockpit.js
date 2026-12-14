import * as THREE from 'three';
import { state } from './state.js';
import { canvasTex, still } from './utils.js';

export const cm=(c,r=.6,m=.15)=>still(new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m}));
export const cbox=(w,h,d,x,y,z,m,p=state.cab)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);p.add(o);return o};
export const ccyl=(rt,rb,h,x,y,z,m,p=state.cab,seg=12)=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),m);o.position.set(x,y,z);p.add(o);return o};
export const rod=(a,b,r,m,p=state.cab)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),o=ccyl(r,r,A.distanceTo(B),0,0,0,m,p,8);o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.sub(A).normalize());return o};
export const needle=x=>{const g=new THREE.Group();g.position.set(x,4.132,-.3);cbox(.016,.19,.008,0,.08,0,still(new THREE.MeshBasicMaterial({color:0xff3b30})),g);ccyl(.025,.025,.02,0,0,0,state.blk,g).rotation.x=Math.PI/2;state.cab.add(g);return g};
export const stretch=(o,a,b)=>{o.position.copy(a).add(b).multiplyScalar(.5);o.scale.y=a.distanceTo(b);o.quaternion.setFromUnitVectors(state.UP,state.vm.copy(b).sub(a).normalize())};
export function drawMirrors(){const on=state.cab.visible&&state.Q.mirror>0&&!state.openOn;for(const m of state.mirrors)m.o.material=on?m.live:state.mirrorOff;
 if(!on||state.frame%state.Q.mirror)return;const px=state.player.position.x;state.cab.visible=false;const sm=state.renderer.shadowMap.autoUpdate;state.renderer.shadowMap.autoUpdate=false;
 for(const m of state.mirrors){m.cam.position.set(px+m.side*3.2,4.2,-.5);m.cam.lookAt(px+m.side*9,2,70);state.renderer.setRenderTarget(m.rt);state.renderer.render(state.scene,m.cam)}
 state.renderer.setRenderTarget(null);state.renderer.shadowMap.autoUpdate=sm;state.cab.visible=true}
export function updateCab(dt){const v=Math.abs(state.speed);
 state.cab.position.set(state.player.position.x,state.running&&!state.paused?Math.sin(performance.now()*.031)*v*.00009:0,0);
 const turnA=-state.steer*1.9;state.wheelG.rotation.z=turnA;state.column.updateMatrix();
 state.nSpeed.rotation.z=(Math.PI*.75)-Math.min(1,v/120)*Math.PI*1.5;state.nRpm.rotation.z=(Math.PI*.75)-Math.min(1,.22+v/130)*Math.PI*1.5;
 state.charm.rotation.z=THREE.MathUtils.damp(state.charm.rotation.z,state.steer*.45+Math.sin(performance.now()*.006)*v*.001,3,dt);
 state.hands.forEach((h,i)=>{const s=state.armRigs[i].s,a=(s<0?2.5:.64)+Math.max(-.7,Math.min(.7,turnA*.55));
  state.va.set(Math.cos(a)*.68,Math.sin(a)*.68,.03).applyMatrix4(state.column.matrix);h.position.copy(state.va);h.rotation.z=a-(s<0?Math.PI:0);
  state.vb.set(state.DX+s*.85,3.05,.95);const mid=state.va.clone().lerp(state.vb,.55);mid.x+=s*.12;mid.y-=.08;stretch(state.armRigs[i].fore,state.va,mid);stretch(state.armRigs[i].sleeve,mid,state.vb)})}

export function bootCockpit() {
state.cab=new THREE.Group();
state.cab.visible=false;
state.scene.add(state.cab);
state.dashM=cm(0x56636f,.55,.3);
state.dash2=cm(0x3f4a55,.6,.3);
state.blk=cm(0x121316,.45,.2);
state.steelM=cm(0xaab2bc,.25,.8);
state.khaki=cm(0x9a8560,.9,0);
state.skinM=cm(0xb77e58,.7,0);
state.roofM=cm(0x2d3a40,.8,.1);
state.trim=cm(0x1d5a66,.6,.3);
state.redM=cm(0xc4161c,.7,0);
state.lime=cm(0xc9d21c,.7,0);
state.chili=cm(0x2f7d22,.7,0);
state.DX=.95;
cbox(5,.2,.75,.25,4.02,-.5,state.dashM).rotation.x=.12;
cbox(5,1.1,.2,.25,3.45,-.1,state.dash2);
cbox(5,.14,.3,.25,4.06,-.84,state.blk);
cbox(5,2,.2,.25,2.4,-.75,state.blk);
cbox(1.5,.05,.55,-.95,4.14,-.48,state.dash2).rotation.x=.12;
cbox(1.2,.05,.4,-.95,4.17,-.47,state.dashM).rotation.x=.12;
cbox(.34,.06,.08,-.95,4.19,-.27,state.blk);
for(const x of [-1.62,-.28])ccyl(.03,.03,.5,x,4.17,-.46,state.blk).rotation.x=Math.PI/2+.12;
ccyl(.05,.07,.22,-.02,4.22,-.5,state.blk);
ccyl(.08,.08,.08,-.02,4.36,-.5,state.blk);
cbox(.24,.05,.16,.22,4.16,-.3,state.blk);
for(let x=-1.9;x<-.4;x+=.14)cbox(.06,.02,.3,x,4.15,-.66,state.blk);
state.gaugeTex=canvasTex(512,192,g=>{g.fillStyle='#0d1114';g.fillRect(0,0,512,192);const dial=(x,y,r,max,label,step)=>{g.fillStyle='#e9ecef';g.beginPath();g.arc(x,y,r,0,7);g.fill();g.strokeStyle='#14181c';g.fillStyle='#14181c';g.font=`bold ${r*.2|0}px Arial`;g.textAlign='center';g.textBaseline='middle';for(let v=0;v<=max;v+=step){const a=Math.PI*(.75+1.5*v/max);g.lineWidth=3;g.beginPath();g.moveTo(x+Math.cos(a)*r*.92,y+Math.sin(a)*r*.92);g.lineTo(x+Math.cos(a)*r*.76,y+Math.sin(a)*r*.76);g.stroke();g.fillText(v,x+Math.cos(a)*r*.58,y+Math.sin(a)*r*.58)}g.fillText(label,x,y+r*.55)};
 dial(150,98,86,120,'km/h',20);dial(362,98,86,30,'RPM×100',5);dial(40,52,30,2,'FUEL',1);dial(40,140,30,2,'TEMP',1);dial(472,52,30,2,'AIR',1);dial(472,140,30,2,'OIL',1)});
cbox(1.5,.56,.2,state.DX,4.14,-.42,state.blk);
cbox(1.62,.09,.34,state.DX,4.45,-.38,state.dash2);
state.face=new THREE.Mesh(new THREE.PlaneGeometry(1.4,.525),still(new THREE.MeshBasicMaterial({map:state.gaugeTex,toneMapped:false})));
state.face.position.set(state.DX,4.14,-.315);
state.cab.add(state.face);
state.nSpeed=needle(state.DX-.29);
state.nRpm=needle(state.DX+.29);
state.column=new THREE.Group();
state.column.position.set(state.DX,3.72,.32);
state.column.rotation.x=-.62;
state.cab.add(state.column);
state.wheelG=new THREE.Group();
state.column.add(state.wheelG);
state.wheelG.add(new THREE.Mesh(new THREE.TorusGeometry(.68,.052,10,48),state.blk));
for(const a of [-.32,Math.PI+.32,-Math.PI/2])rod([0,0,0],[Math.cos(a)*.66,Math.sin(a)*.66,0],.045,state.blk,state.wheelG);
cbox(.36,.2,.1,0,0,.03,state.blk,state.wheelG);
state.logo=new THREE.Mesh(new THREE.PlaneGeometry(.3,.09),still(new THREE.MeshBasicMaterial({map:canvasTex(128,40,g=>{g.fillStyle='#121316';g.fillRect(0,0,128,40);g.fillStyle='#c9ced6';g.font='italic bold 24px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('Zombie Village',64,21,120)})})));
state.logo.position.z=.085;
state.wheelG.add(state.logo);
rod([state.DX,3.72,.32],[state.DX,3.0,-.35],.09,state.blk);
rod([state.DX+.1,3.66,.18],[state.DX+.75,3.78,.2],.028,state.blk);
state.hands=[];
state.armRigs=[];
for(const s of [-1,1]){const hand=new THREE.Group();const palm=new THREE.Mesh(new THREE.SphereGeometry(.085,10,8),state.skinM);palm.scale.set(.85,1.15,.8);hand.add(palm);for(let i=0;i<4;i++)rod([s*.01,-.07+i*.045,.04],[-s*.085,-.06+i*.045,.01],.021,state.skinM,hand);state.cab.add(hand);state.hands.push(hand);
 state.armRigs.push({s,fore:ccyl(.07,.11,1,0,0,0,state.skinM),sleeve:ccyl(.11,.15,1,0,0,0,state.khaki)})}
state.va=new THREE.Vector3();
state.vb=new THREE.Vector3();
state.vm=new THREE.Vector3();
state.UP=new THREE.Vector3(0,1,0);
for(const x of [-.42,.42]){rod([state.DX+x,3.0,1.5],[state.DX+x*1.25,3.05,.35],.19,state.khaki);rod([state.DX+x*1.25,3.05,.35],[state.DX+x*1.2,2.0,-.2],.15,state.khaki)}
rod([.1,2.4,.3],[-.05,3.55,.5],.035,state.blk);
ccyl(.09,.07,.18,-.05,3.6,.5,state.blk);
state.PL=-1.95;
state.Rr=2.75;
cbox(5.4,.3,.2,.4,6.18,-.95,state.roofM);
cbox(5.4,.1,.1,.4,6.0,-.93,state.blk);
cbox(5.4,.12,1.8,.4,6.4,-.05,state.roofM);
cbox(4.6,.14,.18,.4,4.13,-.95,state.blk);
for(const x of [state.PL,state.Rr]){rod([x,4.05,-.95],[x*.985,6.18,-.9],.085,state.trim);rod([x,3.95,-.2],[x,6.1,.55],.07,state.trim);cbox(.14,1.9,2.6,x+(x<0?-.05:.05),3.05,.5,state.trim);cbox(.16,.12,2.6,x,4.02,.5,state.blk)}
for(const x of [-.8,1.5]){rod([x,4.16,-.98],[x+1.25,4.3,-.97],.018,state.blk);rod([x+.45,4.21,-.99],[x+1.4,4.36,-.99],.032,state.blk)}
state.visor=new THREE.Mesh(new THREE.PlaneGeometry(4.6,.2),still(new THREE.MeshBasicMaterial({map:canvasTex(1024,48,g=>{g.fillStyle='#7d1218';g.fillRect(0,0,1024,48);g.fillStyle='#ffd34d';g.font='bold 30px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('•  SAFE JOURNEY  •  GOODS CARRIER  •  DRIVE SAFE  •',512,26,1000)})})));
state.visor.position.set(.4,5.92,-.86);
state.cab.add(state.visor);
state.charm=new THREE.Group();
state.charm.position.set(.25,5.86,-.7);
state.cab.add(state.charm);
rod([0,0,0],[0,-.42,0],.006,state.blk,state.charm);
state.lem=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),state.lime);
state.lem.position.y=-.47;
state.charm.add(state.lem);
for(let i=0;i<5;i++)rod([(i-2)*.025,-.52,0],[(i-2)*.07,-.7,0],.017,i===2?state.redM:state.chili,state.charm);
state.mirrorOff=cm(0x5a7482,.1,.9);
state.mirrors=[];
for(const [x,y,z,w,h,side] of [[-2.5,4.75,-1.35,.46,.8,-1],[3.3,4.8,-1.35,.46,.8,1]]){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=Math.atan2(state.DX-x,1.5-z);state.cab.add(g);
 cbox(w+.1,h+.1,.08,0,0,-.06,state.blk,g);const rt=new THREE.WebGLRenderTarget(128,224),live=still(new THREE.MeshBasicMaterial({map:rt.texture,toneMapped:false}));rt.texture.repeat.x=-1;rt.texture.offset.x=1;
 const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),live);g.add(o);const cam=new THREE.PerspectiveCamera(32,w/h,1,260);state.mirrors.push({o,live,rt,cam,side});rod([x,y+h/2,z-.06],[side<0?state.PL:state.Rr,y+.75,-.95],.025,state.blk)}
state.frame=0;
}
