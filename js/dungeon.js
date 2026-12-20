import * as THREE from 'three';
import { state } from './state.js';
import { point } from './highway.js';
import { addInteraction } from './interact.js';
import { say, feed } from './hud.js';
import { zReset, zHide } from './zombieAI.js';
import { startDungeonRun, endDungeonRun } from './dungeonRun.js';

const BOX = (parent,w,h,d,x,y,z,material) => {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  mesh.position.set(x,y,z); mesh.receiveShadow=true; mesh.castShadow=true; parent.add(mesh); return mesh;
};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function bootDungeon(){
  const stone=new THREE.MeshStandardMaterial({color:0x343b3a,roughness:.96});
  const edge=new THREE.MeshStandardMaterial({color:0x59645d,roughness:.9});
  const floor=new THREE.MeshStandardMaterial({color:0x252a29,roughness:1});
  const gold=new THREE.MeshStandardMaterial({color:0xe5a83b,emissive:0x6b3508,emissiveIntensity:1.1,roughness:.45});
  const lamp=new THREE.PointLight(0xffb45b,1.5,18,2);
  state.dungeonRoot=new THREE.Group(); state.dungeonRoot.visible=false;
  state.scene.add(state.dungeonRoot);
  // Compact room/corridor layout sized for the existing on-foot movement bounds.
  BOX(state.dungeonRoot,18,.6,36,0,-.35,0,floor);
  BOX(state.dungeonRoot,18,5,.8,0,2.5,-18,stone);
  BOX(state.dungeonRoot,.8,5,36,-9,2.5,0,stone);
  BOX(state.dungeonRoot,.8,5,36,9,2.5,0,stone);
  BOX(state.dungeonRoot,18,5,.8,0,2.5,18,stone);
  // Broken inner partitions create a branching, maze-like route without blocking the central path.
  BOX(state.dungeonRoot,5,4,.65,-6.5,2,5,edge);
  BOX(state.dungeonRoot,5,4,.65,6.5,2,-5,edge);
  BOX(state.dungeonRoot,.65,4,7,2.5,2,8,edge);
  BOX(state.dungeonRoot,.65,4,7,-2.5,2,-9,edge);
  for(const [x,z] of [[-6,-13],[6,-13],[-6,12],[6,12],[0,-3],[0,5]]){
    const pillar=BOX(state.dungeonRoot,.8,4,.8,x,2,z,edge);
    const cap=BOX(state.dungeonRoot,1.15,.22,1.15,x,4.1,z,gold);
  }
  // Ceiling ribs and warm low-power lights keep the dungeon readable on mobile GPUs.
  for(let z=-15;z<=15;z+=6) BOX(state.dungeonRoot,18,.22,.35,0,4.85,z,edge);
  for(const [x,z] of [[-5,-12],[5,-2],[-5,10]]){
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(.18,8,6),gold);bulb.position.set(x,4.15,z);state.dungeonRoot.add(bulb);
    const light=new THREE.PointLight(0xffb76b,.75,13,2);light.position.set(x,3.8,z);state.dungeonRoot.add(light);
  }
  const chest=new THREE.Group();chest.position.set(5,0,10);state.dungeonRoot.add(chest);
  BOX(chest,1.5,.8,1.1,0,.55,0,edge);BOX(chest,1.55,.25,1.15,0,1.05,0,gold);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,5,8,1,true),new THREE.MeshBasicMaterial({color:0xffc45c,transparent:true,opacity:.13,depthWrite:false}));
  beam.position.y=3.4;chest.add(beam);
  const p=point(0);
  const ex={x:p.x-p.dz*14,z:p.z+p.dx*14};
  state.dungeonEntrance=new THREE.Group();state.dungeonEntrance.position.set(ex.x,0,ex.z);
  state.scene.add(state.dungeonEntrance);
  const archMat=new THREE.MeshStandardMaterial({color:0x4b514b,roughness:.9});
  BOX(state.dungeonEntrance,1,4,1,-2,2,0,archMat);BOX(state.dungeonEntrance,1,4,1,2,2,0,archMat);
  BOX(state.dungeonEntrance,5,.8,1,0,4,0,gold);
  const gate=new THREE.Mesh(new THREE.TorusGeometry(1.45,.12,8,24),gold);gate.position.set(0,1.9,.1);state.dungeonEntrance.add(gate);
  const sign=new THREE.Mesh(new THREE.BoxGeometry(3.6,.65,.12),stone);sign.position.set(0,4.8,0);state.dungeonEntrance.add(sign);
  lamp.position.set(0,3.8,0);state.dungeonEntrance.add(lamp);
  state.dungeonEntrance.userData.pos=ex;
  state.dungeonOutside=null;state.dungeonVis=null;state.dungeonLooted=false;
  // Every solid in the room as [centreX, centreZ, halfX, halfZ] (matches the BOX() meshes above). Rounded by the walker's radius,
  // so the four partitions' ends, the six pillars and the chest are solid too (pillars and ends used to be walk-through).
  const SOLIDS=[[-6.5,5,2.5,.325],[6.5,-5,2.5,.325],[2.5,8,.325,3.5],[-2.5,-9,.325,3.5],
    ...[[-6,-13],[6,-13],[-6,12],[6,12],[0,-3],[0,5]].map(([x,z])=>[x,z,.4,.4]),[5,10,.75,.55,true]];
  state.dungeonBlocked=(x,z,pad=0)=>{
    const r=pad||0;
    if(x < -8.55+r || x > 8.55-r || z < -17.5+r || z > 17.5-r) return true;
    for(const [cx,cz,hx,hz,chest] of SOLIDS){if(chest&&state.dungeonLooted)continue;const ex=Math.max(Math.abs(x-cx)-hx,0),ez=Math.max(Math.abs(z-cz)-hz,0);if(ex*ex+ez*ez<=r*r&&(r>0||(ex===0&&ez===0)))return true}
    return false;
  };
  const enter=()=>{
    if(!state.foot||!state.openOn||state.inDungeon)return false;
    state.dungeonOutside={x:state.man.position.x,y:state.man.position.y,z:state.man.position.z};
    state.dungeonVis=new Map();
    for(const obj of state.scene.children){
      if(obj===state.dungeonRoot||obj===state.man||obj.isLight||obj===state.sun.target)continue;
      state.dungeonVis.set(obj,obj.visible);obj.visible=false;
    }
    state.dungeonEntrance.visible=false;state.dungeonRoot.visible=true;
    state.inDungeon=true;state.man.position.set(0,0,13);state.man.rotation.y=Math.PI;
    state.orbit=0;state.pitch=.18;state.rpgNoZombies=false;startDungeonRun();zReset();
    say('UNDERGROUND · SEARCH THE RUINS');return true;
  };
  const leave=()=>{
    if(!state.inDungeon||!state.dungeonOutside)return false;
    state.inDungeon=false;endDungeonRun();zHide();state.dungeonRoot.visible=false;
    for(const [obj,visible] of state.dungeonVis||[])obj.visible=visible;
    state.dungeonEntrance.visible=true;
    state.man.position.copy?state.man.position.copy(state.dungeonOutside):state.man.position.set(state.dungeonOutside.x,0,state.dungeonOutside.z);
    state.dungeonOutside=null;state.dungeonVis=null;state.rpgNoZombies=false;zReset();
    say('BACK TO THE OPEN WORLD');return true;
  };
  state.dungeonEnter=enter;state.dungeonExit=leave;
  addInteraction({
    priority:80,
    prompt(){
      if(!state.openOn||!state.foot)return '';
      const pos=state.man.position;
      if(state.inDungeon)return distance(pos,{x:0,z:15.2})<3.2?'EXIT THE DUNGEON':'';
      return distance(pos,ex)<4.5?'ENTER THE UNDERGROUND DUNGEON':'';
    },
    run(){return state.inDungeon?leave():enter()}
  });
  addInteraction({
    priority:25,
    prompt(){return state.inDungeon&&!state.dungeonLooted&&distance(state.man.position,{x:5,z:10})<3?'OPEN SUPPLY CHEST':''},
    run(){
      if(!state.inDungeon||state.dungeonLooted)return false;
      state.dungeonLooted=true;chest.visible=false;
      state.hp=Math.min(100,state.hp+25);
      for(const k of ['pistol','pdw','rifle','deagle'])if(state.inv&&state.inv[k])state.inv[k].res=Math.min(state.WS[k].max,state.inv[k].res+state.WS[k].box);
      feed('DUNGEON CACHE · HEALTH +25 · AMMO RESTOCKED','pick');
      return true;
    }
  });
}
