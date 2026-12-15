import * as THREE from 'three';
import { state } from './state.js';
import { equip } from './combat.js';
import { feed, hudAmmo } from './hud.js';

export function makeLoot(L){const root=new THREE.Group(),spin=new THREE.Group(),m=new THREE.Mesh(state.WG[L.type],state.gunMat);m.castShadow=false;
 const k=L.type==='ammo'?1.65:L.type==='pistol'||L.type==='deagle'?1.75:1.45;
 m.scale.setScalar(k);if(L.type!=='ammo')m.rotation.z=Math.PI/2;
 m.geometry.computeBoundingBox();
 const minY=m.geometry.boundingBox?m.geometry.boundingBox.min.y:0;
 root.position.set(L.x,Math.max(0,L.y||0)-minY*k+.04,L.z);
 spin.add(m);root.add(spin);
 const beam=new THREE.Mesh(state.beamGeo,state.beamMats[L.type==='ammo'?'ammo':L.type==='knife'?'knife':'gun']);beam.position.y=6.7;root.add(beam);
 state.fxRoot.add(root);return{root,spin,L}}
export function lootSync(){const want=new Map();for(const c of state.ochunks.values())for(const it of c.items)if(it.loot)for(const L of it.loot)if(!state.taken.has(L.id))want.set(L.id,L);
 for(const [id,o] of state.lootObjs)if(!want.has(id)){state.fxRoot.remove(o.root);state.lootObjs.delete(id)}
 for(const [id,L] of want)if(!state.lootObjs.has(id))state.lootObjs.set(id,makeLoot(L))}
export function nearLoot(){if(!state.openOn||!state.foot)return null;let best=null,bd=4.6;const p=state.man.position;if(state.gi&&!state.inv.med&&state.med&&Math.hypot(state.med.position.x-p.x,state.med.position.z-p.z)<3)return{L:{type:'med'}};for(const o of state.lootObjs.values()){const L=o.L;if(L.type==='knife'&&state.inv.knife)continue;const d=Math.hypot(L.x-p.x,L.z-p.z);if(d<bd){bd=d;best=o}}return best}
export function lootName(t){return t==='med'?'MEDICINE':t==='ammo'?'AMMO BOX':state.WS[t].name}
export function lootHouse(){const o=nearLoot();if(!o||!state.running||state.paused)return false;const L=o.L,t=L.type;
 if(t==='med'){state.inv.med=true;state.med.visible=false;feed('GREEN MEDICINE ADDED TO BACKPACK','pick');state.sfx.pick();return true}
 if(t==='ammo'){let any=false;for(const k of ['pistol','pdw','rifle','deagle'])if(state.inv[k]){state.inv[k].res=Math.min(state.WS[k].max,state.inv[k].res+state.WS[k].box);any=true}
  if(!any){feed('NEED A GUN FOR THIS AMMO','warn');return true}feed('AMMO RESUPPLIED','ammo')}
 else if(t==='knife'){state.inv.knife={};feed('RED FANG KNIFE ACQUIRED','pick');if(!state.cur)equip('knife')}
 else{const w=state.WS[t];if(state.inv[t]){state.inv[t].res=Math.min(w.max,state.inv[t].res+w.give);feed('+'+w.give+' RDS · '+w.name,'ammo')}else{state.inv[t]={mag:w.mag,res:w.give};feed(w.name+' ACQUIRED','pick');equip(t)}}
 state.taken.add(L.id);state.fxRoot.remove(o.root);state.lootObjs.delete(L.id);state.sfx.pick();hudAmmo();return true}

export function bootLoot() {
state.lootObjs=new Map();
state.beamGeo=new THREE.CylinderGeometry(.45,.45,13,10,1,true);
state.beamMats={gun:new THREE.MeshBasicMaterial({color:0xffbe4d,transparent:true,opacity:.17,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}),
 knife:new THREE.MeshBasicMaterial({color:0xff4a3d,transparent:true,opacity:.2,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false}),
 ammo:new THREE.MeshBasicMaterial({color:0x6dff8a,transparent:true,opacity:.17,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false})};
}
