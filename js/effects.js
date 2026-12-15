import * as THREE from 'three';
import { state } from './state.js';

export function tracer(a,b){const t=state.tracers.find(o=>o.t<=0)||state.tracers[0];const p=t.l.geometry.attributes.position;p.setXYZ(0,a.x,a.y,a.z);p.setXYZ(1,b.x,b.y,b.z);p.needsUpdate=true;t.t=.07;t.l.visible=true;t.l.material.opacity=.9}
export function puff(x,y,z,color,n=3){for(let k=0;k<n;k++){const p=state.puffs.find(o=>o.t<=0);if(!p)return;p.t=.35;p.m.position.set(x+(Math.random()-.5)*.5,y+(Math.random()-.5)*.5,z+(Math.random()-.5)*.5);p.m.material.color.setHex(color);p.v.set((Math.random()-.5)*5,Math.random()*3+1,(Math.random()-.5)*5);p.m.visible=true;p.m.scale.setScalar(.7)}}
export function updateFx(dt){for(const t of state.tracers)if(t.t>0){t.t-=dt;t.l.material.opacity=Math.max(0,t.t/.07)*.9;if(t.t<=0)t.l.visible=false}
 for(const p of state.puffs)if(p.t>0){p.t-=dt;p.m.position.addScaledVector(p.v,dt);p.v.y-=9*dt;p.m.scale.multiplyScalar(1+dt*2);p.m.material.opacity=Math.max(0,p.t/.35)*.85;if(p.t<=0)p.m.visible=false}}

export function bootEffects() {
state.tracers=[];
state.puffs=[];
for(let i=0;i<8;i++){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(6,3));const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:0xffe2a0,transparent:true,opacity:.9,fog:false}));l.frustumCulled=false;l.visible=false;state.fxRoot.add(l);state.tracers.push({l,t:0})}
state.puffGeo=new THREE.SphereGeometry(.22,8,6);
for(let i=0;i<14;i++){const m=new THREE.Mesh(state.puffGeo,new THREE.MeshBasicMaterial({color:0x8a0f0f,transparent:true,opacity:.9,fog:false}));m.visible=false;state.fxRoot.add(m);state.puffs.push({m,t:0,v:new state.V3()})}
}
