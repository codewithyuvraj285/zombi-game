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
state.man=new THREE.Group();
state.body=new THREE.Group();
state.body.visible=false;
state.man.add(state.body);
state.arms=[];
state.legs=[];
state.man.visible=false; // hidden until the real character model has loaded
state.scene.add(state.man);
state.man.scale.setScalar(1.85);
}
