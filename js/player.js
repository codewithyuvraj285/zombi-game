import * as THREE from 'three';
import { state } from './state.js';
import { mat } from './environment.js';

export const pm=(c,ro)=>mat(c,ro,.05);
export const put=(parent,geo,m,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o};
export const cap=(p,ra,len,m,y)=>put(p,new THREE.CapsuleGeometry(ra,len,6,14),m,0,y,0);
export const bit=(p,w,h,d,m,x,y,z)=>put(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
export const joint=(p,x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g};

export function bootHero() {
state.foot=false;
state.jx=0;
state.jy=0;
state.runOn=false;
state.vy=0;
state.phase=0;
state.held={};
state.skin=pm(0xc98d66,.65);
state.jacket=pm(0x141416,.6);
state.tee=pm(0xf4f4f4,.8);
state.pants=pm(0x5c101c,.85);
state.shoe=pm(0xf5f5f5,.45);
state.ink=pm(0x0b0b0d,.7);
state.hairM=pm(0x17100d,.95);
state.man=new THREE.Group();
state.body=new THREE.Group();
state.man.add(state.body);
state.scene.add(state.man);
cap(state.body,.17,.34,state.jacket,1.22).scale.z=.7;
cap(state.body,.14,.08,state.pants,.93).scale.z=.75;
bit(state.body,.13,.5,.03,state.tee,0,1.22,.117);
bit(state.body,.27,.05,.2,state.tee,0,.99,0);
for(const x of [-.072,.072])bit(state.body,.012,.5,.02,state.ink,x,1.22,.13);
put(state.body,new THREE.CylinderGeometry(.075,.09,.09,16,1,true),state.jacket,0,1.52,0);
cap(state.body,.052,.06,state.skin,1.55);
state.skull=joint(state.body,0,1.69,0);
put(state.skull,new THREE.SphereGeometry(.115,24,20),state.skin,0,0,0).scale.set(.92,1.12,.98);
put(state.skull,new THREE.SphereGeometry(.112,20,12,0,6.3,1.7,1),state.ink,0,.004,.012);
for(const x of [-.04,.04]){put(state.skull,new THREE.SphereGeometry(.012,8,8),state.ink,x,.02,.105);bit(state.skull,.045,.01,.012,state.hairM,x,.047,.108).rotation.z=x*4}
for(const x of [-.108,.108])put(state.skull,new THREE.SphereGeometry(.027,10,8),state.skin,x,0,0).scale.x=.5;
state.curl=new THREE.TorusGeometry(.024,.014,6,10);
for(let i=0;i<150;i++){const u=Math.random()*6.28,v=Math.random()*1.9,x=Math.sin(v)*Math.sin(u)*.112,y=Math.cos(v)*.13+.012,z=Math.sin(v)*Math.cos(u)*.115-.008;
 if(z>.055&&y<.075)continue;put(state.skull,state.curl,state.hairM,x,y,z).rotation.set(Math.random()*3,Math.random()*3,0)}
state.arms=[];
state.legs=[];
for(const side of [-1,1]){
 const sh=joint(state.body,side*.215,1.42,0);cap(sh,.062,.22,state.jacket,-.14);const el=joint(sh,0,-.29,0);cap(el,.054,.07,state.jacket,-.05);cap(el,.036,.18,state.skin,-.18);
 put(el,new THREE.SphereGeometry(.045,12,10),state.skin,0,-.32,0).scale.set(.7,1.2,.9);
 for(const a of [-.7,.7])bit(sh,.012,.3,.034,state.tee,side*.062,-.15,0).rotation.x=a;
 if(side>0){put(el,new THREE.CylinderGeometry(.043,.043,.035,14),state.ink,0,-.24,0);bit(el,.02,.05,.05,state.ink,.045,-.24,0)}
 sh.rotation.z=side*.1;state.arms.push({sh,el});
 const hip=joint(state.body,side*.095,.9,0);cap(hip,.083,.28,state.pants,-.2);bit(hip,.05,.16,.12,state.pants,side*.085,-.26,0);bit(hip,.056,.035,.128,state.ink,side*.085,-.18,0);
 const knee=joint(hip,0,-.42,0);cap(knee,.063,.27,state.pants,-.18);put(knee,new THREE.CylinderGeometry(.052,.052,.07,12),state.pants,0,-.38,0);
 const foot_=joint(knee,0,-.43,0);cap(foot_,.062,.14,state.shoe,0).rotation.x=Math.PI/2;foot_.children[0].position.z=.055;bit(foot_,.135,.03,.27,state.tee,0,-.052,.055);bit(foot_,.13,.03,.09,state.ink,0,.005,.04);bit(foot_,.09,.07,.09,state.shoe,0,.05,-.01);
 state.legs.push({hip,knee})}
state.pack=pm(0x3f4a2c,.9);
bit(state.body,.29,.38,.15,state.pack,0,1.24,-.2);
bit(state.body,.22,.14,.06,state.pack,0,1.14,-.3);
put(state.body,new THREE.CylinderGeometry(.065,.065,.34,12),pm(0x6a5a40,.9),0,1.47,-.2).rotation.z=Math.PI/2;
for(const x of [-.1,.1])bit(state.body,.035,.42,.02,state.pack,x,1.27,.135);
state.man.scale.setScalar(1.85);
}
