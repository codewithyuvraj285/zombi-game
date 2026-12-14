// Dog zombie: one rigged GLB, shown for the single "dog" zombie
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SU from 'three/addons/utils/SkeletonUtils.js';
import { state } from './state.js';
import { track } from './loading.js';

const DOG_URL = new URL('../assets/characters/dog.glb', import.meta.url).href;

function setupDog(g){const sc=g.scene,V=()=>new THREE.Vector3();let head,tail;const bones=[];
 sc.traverse(o=>{if(o.isBone){bones.push(o);if(/WH_Head_/.test(o.name))head=o;if(/Tail_1_/.test(o.name))tail=o}
  if(o.isMesh){o.frustumCulled=false;o.castShadow=true;for(const m of [].concat(o.material)){if(m.map)m.map.encoding=THREE.LinearEncoding;if('metalness' in m){m.metalness=.05;m.roughness=.8}m.needsUpdate=true}}});
 const mixer=new THREE.AnimationMixer(sc);if(g.animations[0])mixer.clipAction(g.animations[0]).play();mixer.update(0);sc.updateMatrixWorld(true);
 const fwd=head.getWorldPosition(V()).sub(tail.getWorldPosition(V()));sc.rotation.y-=Math.atan2(fwd.x,fwd.z);sc.updateMatrixWorld(true);
 const box=new THREE.Box3();for(const b of bones)box.expandByPoint(b.getWorldPosition(V()));
 const size=box.getSize(V()),mid=box.getCenter(V()),k=3.2/Math.max(size.x,size.z),wrap=new THREE.Group();
 sc.position.set(-mid.x,-box.min.y,-mid.z);wrap.add(sc);const root=new THREE.Group();wrap.scale.setScalar(k);root.add(wrap);
 root.rotation.order='YXZ';mixer.stopAllAction();
 // one instance per dog that can be alive at once
 const clone=SU.clone||SU.SkeletonUtils.clone;state.dogs=[0,1,2].map(i=>{const r=i?clone(root):root,m=i?new THREE.AnimationMixer(r):new THREE.AnimationMixer(sc);
  if(g.animations[0]){m.clipAction(g.animations[0]).play();m.update(i*.7)}r.visible=false;state.scene.add(r);return{root:r,mixer:m}});state.dogN=0}
export function loadDog(){window.createImageBitmap=undefined;const t=track('dog',3305632);new GLTFLoader().load(DOG_URL,g=>{try{setupDog(g)}finally{t.finish()}},t.progress,e=>{t.finish();console.warn('Dog model load failed',e)})}

export function hideDog(){state.dogN=0;for(const d of state.dogs||[])d.root.visible=false}
export function poseDog(z,dt){if(z.state==='gone'||!state.dogs)return;const d=state.dogs[state.dogN++];if(!d)return;d.root.visible=true;d.root.position.set(z.x,0,z.z);
 const dead=z.state==='down';d.root.rotation.set(0,z.a,dead?Math.min(1.5,z.down*5):0);if(!dead)d.mixer.update(dt*(z.state==='chase'?2:.8))}
