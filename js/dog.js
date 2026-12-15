// Zombie dog: static model given a skeleton at load time, animated in code
import * as SU from 'three/addons/utils/SkeletonUtils.js';
import { state } from './state.js';
import { load, rig, DOG } from './models.js';
import * as THREE from 'three';

export function loadDog(){window.createImageBitmap=undefined;load('characters/dog2.glb',4e5,g=>{const base=rig(g,2.2,DOG);
 state.dogs=[0,1,2].map(i=>{const body=i?SU.clone(base):base,root=new THREE.Group(),b={};body.traverse(o=>{if(o.isBone)b[o.name]=o});root.add(body);root.rotation.order='YXZ';root.visible=false;state.scene.add(root);return{root,b,t:i}});state.dogN=0})}
export function hideDog(){state.dogN=0;for(const d of state.dogs||[])d.root.visible=false}
export function poseDog(z,dt){if(z.state==='gone'||!state.dogs)return;const d=state.dogs[state.dogN++];if(!d)return;d.root.visible=true;d.root.position.set(z.x,0,z.z);
 const dead=z.state==='down';d.root.rotation.set(0,z.a,dead?Math.min(1.5,z.down*5):0);if(dead)return;
 const run=z.state==='chase';d.t+=dt*(run?13:5);const a=run?.7:.35,B=d.b;
 [['FL',0],['BR',.5],['FR',Math.PI],['BL',Math.PI+.5]].forEach(([n,p])=>{B[n].rotation.x=Math.sin(d.t+p)*a;B[n+'2'].rotation.x=Math.max(0,Math.cos(d.t+p))*a});
 B.head.rotation.x=z.attack?Math.sin(d.t*1.5)*.45:Math.sin(d.t*.5)*.08;B.tail.rotation.y=Math.sin(d.t*.8)*.4;B.spine.rotation.x=run?Math.sin(d.t)*.07:0}
