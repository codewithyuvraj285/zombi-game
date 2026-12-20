import * as THREE from 'three';
import { state } from './state.js';
import { updateEnv } from './weather.js';
import { $ } from './controls.js';
import { openFx } from './openworld.js';
import { route } from './route.js';
import { canvasTex, still } from './utils.js';
import { updateStream } from './world.js';
import { mountainRange } from './scenery.js';

// Big, slow colour patches on the ground (lush / dry / dark) so the land is not one repeating green carpet. World-space, so it never swims.
export function landShade(m){m.onBeforeCompile=sh=>{
 sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vLand;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLand=(modelMatrix*vec4(transformed,1.0)).xz;');
 sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vLand;').replace('#include <color_fragment>','#include <color_fragment>\n float ln=sin(vLand.x*.045)*sin(vLand.y*.038)+.5*sin(vLand.x*.11+vLand.y*.07)+.35*sin(vLand.y*.19-vLand.x*.13);\n diffuseColor.rgb*=vec3(1.0+.10*ln,1.0+.08*ln,1.0-.07*ln);\n float dry=smoothstep(.55,.95,sin(vLand.x*.021+1.7)*sin(vLand.y*.027)+.3*ln);\n diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,1.0,.72),dry*.55);')};
 m.customProgramCacheKey=()=>'land-p8p3'}
export const mat=(color,rough=.7,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
export const speck=(g,w,h,base,cols,n,s=2)=>{g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<n;i++){g.fillStyle=cols[Math.random()*cols.length|0];g.fillRect(Math.random()*w,Math.random()*h,s,s+Math.random()*s)}};
export const repeatTex=(t,x,y)=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(x,y);t.anisotropy=8;return t};
export const rn=(a,b)=>a+Math.random()*(b-a);
export const stroke=(g,c,w,x,y,dx,dy,n)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);for(let i=0;i<n;i++){x+=rn(-dx,dx);y+=rn(0,dy);g.lineTo(x,y)}g.stroke()};
export const glow=(c,i)=>new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i)});
export const box=(w,h,d,x,y,z,m,parent)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);parent.add(o);return o};
export const strip=(w,h,x,y,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,700,1,1,175),m);o.position.set(x,y,-280);o.frustumCulled=false;state.scene.add(o)};
export function fx(dt){if(state.openOn)return openFx(dt);const go=state.running&&!state.paused,step=go?state.speed*.575*dt:0;
 state.BEND.value=THREE.MathUtils.damp(state.BEND.value,route(go),2,dt);
 state.roadTex.offset.y=(state.odo/(700/44))%1;state.soilTex.offset.y=(state.odo/(700/88))%1;state.grassTex.offset.y=(state.odo/(1000/80))%1;
 for(const v of [state.player,...state.traffic.map(t=>t.mesh)])for(const w of v.children)if(w.userData.wheel)w.rotation.x+=step/.82;
 if(!state.home){state.door.position.y=Math.min(1,state.intro)*11;if(go)state.garage.position.z+=step;if(state.garage.position.z>90)state.garage.visible=false;
  const z=5-(state.goal*2500-state.odo);state.factory.position.z=z;state.factory.visible=z>-450}
 state.world.visible=!state.home;if(!state.home)updateStream(state.odo,state.speed);
 const rt=$('route');rt.style.setProperty&&rt.style.setProperty('--p',Math.min(1,state.distance/state.goal));
 $('dial').style['--v']=0;$('dial').style.setProperty&&$('dial').style.setProperty('--v',Math.min(1,Math.abs(state.speed)/95));
 $('health').style.color=state.left<60?'#ff3b4f':'#fff'}
export const sign=(text,w,parent,x,y,z)=>{const c=document.createElement('canvas');c.width=1024;c.height=180;const g=c.getContext('2d');g.fillStyle='#e5243b';g.fillRect(0,0,1024,180);g.fillStyle='#fff';g.font='bold 100px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(text,512,95,980);
 const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w*.176),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c)}));m.position.set(x,y,z);parent.add(m)};
export function setHome(h){for(const o of state.scene.children){if(o===state.player||o===state.garage||o===state.man||o===state.sky||o===state.cab||o.isLight)continue;
 if(h){if(!('v'in o.userData))o.userData.v=o.visible;o.visible=false}else if('v'in o.userData){o.visible=o.userData.v;delete o.userData.v}}
 if(h){state.garage.visible=true;state.garage.position.z=0;state.door.position.y=0}}
export function applySky(){const d=state.CFG.sky==='day';
 state.scene.background.set(d?0xb4bec0:0x071038);state.scene.fog.color.set(d?0xb4bdbd:0x0a1230);state.scene.fog.density=state.Q.fog*(d?1.35:1.15);state.skyMat.color.set(d?0xffffff:0x141c3c);state.hillMats[0].color.set(d?0xa9bccb:0x131a3a);state.hillMats[1].color.set(d?0x7f9a93:0x0d1430);if(state.mtnMat)state.mtnMat.color.set(d?0xffffff:0x2c3772);
 state.scene.traverse(o=>{if(o.isHemisphereLight){o.color.set(d?0xc6d4e2:0x7e92ff);o.groundColor.set(d?0x5a4e38:0x0a0f24);o.intensity=d?.85:1.5}if(o.isDirectionalLight){o.color.set(d?0xffd2a0:0x9fb4ff);o.intensity=d?1.9:1.3}if(o.isPoints)o.material.visible=!d});
 state.grassMat.color.set(d?0xd6dcc0:0x2a3352);for(const o of state.groundStrips)o.material.color.set(d?0xffffff:0x39406a);state.mountainMat.color.set(d?0x7a93ad:0x151d48);state.warm.color.set(d?0xd8d2c4:0xffc77a);state.head.intensity=d?0:900;state.renderer.toneMappingExposure=d?.96:1.15;updateEnv(d)}

export function bootGround() {
state.roadMat=mat(0x30343b,.95);
state.lineMat=mat(0xf4f2dc,.8);
state.grassMat=mat(0x4e7950,1);
state.ground=new THREE.Mesh(new THREE.PlaneGeometry(1000,1000,20,100),state.grassMat);
state.ground.rotation.x=-Math.PI/2;
state.ground.position.y=-.18;
state.ground.receiveShadow=true;
state.scene.add(state.ground);
state.road=new THREE.Mesh(new THREE.PlaneGeometry(17,700,4,175),state.roadMat);
state.road.rotation.x=-Math.PI/2;
state.road.position.set(0,-.08,-280);
state.road.receiveShadow=true;
state.scene.add(state.road);
state.mountainMat=mat(0x748a9c,1);
}

export function bootSkyAndTextures() {
state.skyTex=canvasTex(1024,512,(g,w,h)=>{const gr=g.createLinearGradient(0,0,0,h*.55);gr.addColorStop(0,'#52687c');gr.addColorStop(.5,'#8a9ba5');gr.addColorStop(.85,'#c3c6bf');gr.addColorStop(1,'#d9cfb8');g.fillStyle=gr;g.fillRect(0,0,w,h);
 for(let c=0;c<70;c++){const cx=Math.random()*w,cy=40+Math.random()*190;for(let i=0;i<28;i++){const x=cx+(Math.random()-.5)*130,y=cy+(Math.random()-.5)*28,r=8+Math.random()*24,p=g.createRadialGradient(x,y,0,x,y,r);p.addColorStop(0,'rgba(228,232,232,.3)');p.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=p;g.fillRect(x-r,y-r,r*2,r*2)}}});
state.skyMat=still(new THREE.MeshBasicMaterial({map:state.skyTex,side:THREE.BackSide,fog:false,depthWrite:false,toneMapped:false}));
state.sky=new THREE.Mesh(new THREE.SphereGeometry(640,32,16),state.skyMat);
state.sky.renderOrder=-2;
state.sky.frustumCulled=false;
state.scene.add(state.sky);
state.hills=new THREE.Group();
state.hillMats=[0xa9bccb,0x7f9a93].map(c=>still(new THREE.MeshBasicMaterial({color:c,fog:false,side:THREE.DoubleSide,toneMapped:false})));
[[-590,95,0],[-520,58,1]].forEach(([z,top,k])=>{const n=60,v=[];let h=top*.5;const hs=[];for(let i=0;i<=n;i++){h=Math.max(top*.18,Math.min(top,h+(Math.random()-.5)*top*.34));hs.push(h)}
 for(let i=0;i<n;i++){const a=-620+i*1240/n,b=a+1240/n;v.push(a,-5,z,b,-5,z,b,hs[i+1],z,a,-5,z,b,hs[i+1],z,a,hs[i],z)}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));const m=new THREE.Mesh(geo,state.hillMats[k]);m.renderOrder=-1;m.frustumCulled=false;state.hills.add(m)});
state.scene.add(state.hills);
// Layered low-poly mountains (scenery.js): sub-peaks, tree-line / rock / snow colours and sun-side shading, ~4k triangles in total.
state.mtnMat=still(new THREE.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false}));
for(const [z,top,n,seed,k] of [[-455,76,26,941,.9],[-525,112,22,1731,.82],[-635,148,18,2881,.74]]){const D=mountainRange(z,top,n,seed),g=new THREE.BufferGeometry();
 for(let i=0;i<D.col.length;i++)D.col[i]*=k; // farther ranges are paler (atmospheric haze)
 g.setAttribute('position',new THREE.BufferAttribute(D.pos,3));g.setAttribute('color',new THREE.BufferAttribute(D.col,3));const m=new THREE.Mesh(g,state.mtnMat);m.frustumCulled=false;m.renderOrder=-1;state.hills.add(m)}
state.roadTex=repeatTex(canvasTex(512,512,g=>{speck(g,512,512,'#85868a',['#6c6d72','#9c9da0','#7b7c80','#aaa8a2','#5f6065'],18000);
 for(let i=0;i<7;i++){g.fillStyle='rgba(35,35,38,.22)';g.fillRect(rn(20,440),rn(0,440),rn(20,60),rn(14,50))}
 g.fillStyle='rgba(30,30,34,.14)';for(const x of [95,175,335,415])g.fillRect(x-22,0,44,512);
 for(let i=0;i<26;i++)stroke(g,'rgba(25,24,24,.55)',rn(.8,2),rn(20,490),rn(0,420),14,12,8);
 for(let i=0;i<34;i++){const x=rn(36,476),y=rn(0,512),r=rn(5,24);g.fillStyle=`rgba(24,25,27,${rn(.035,.12)})`;g.beginPath();g.ellipse(x,y,r,r*rn(.35,1.2),rn(0,3),0,Math.PI*2);g.fill()}
 for(let i=0;i<14;i++){const x=rn(35,475),y=rn(0,512);stroke(g,'rgba(28,28,29,.45)',rn(.6,1.3),x,y,10,18,7)}
 g.fillStyle='#dedbcb';g.fillRect(17,0,9,512);g.fillRect(486,0,9,512);g.fillRect(251,40,10,230);
 for(let i=0;i<500;i++){g.fillStyle='rgba(110,111,115,.7)';g.fillRect([17,486,251][i%3]+rn(0,8),rn(0,512),rn(1,4),rn(1,5))}},state.tierName==='low'?1:2),1,44);
state.soilTex=repeatTex(canvasTex(256,256,g=>{speck(g,256,256,'#9c6142',['#84492f','#b4744f','#96583a','#754630','#b8906e','#6f6c42'],4500,3);
 for(let i=0;i<110;i++){const x=rn(0,250),y=rn(0,250),r=rn(1.5,4);for(const [c,o] of [['#4d3426',1.2],['#a8917a',0]]){g.fillStyle=c;g.beginPath();g.ellipse(x+o,y+o,r,r*.7,0,0,7);g.fill()}}}),1,88);
state.grassTex=repeatTex(canvasTex(512,512,g=>{speck(g,512,512,'#566a30',['#465a27','#66793a','#3d5123','#75703c','#6a5a38'],9000,4);
 for(let i=0;i<5200;i++){const x=rn(0,512),y=rn(0,512);stroke(g,['#6f8a38','#8a9c48','#4a6428','#a09a56','#59762f'][i%5],rn(1,2),x,y,3,6,2)}},state.tierName==='low'?1:2),80,80);
state.groundStrips=[];
for(const f of [-1,1]){const g=new THREE.PlaneGeometry(4.6,700,2,175),m=new THREE.MeshLambertMaterial({map:state.soilTex});const o=new THREE.Mesh(g,m);o.rotation.x=-Math.PI/2;o.position.set(f*10.7,-.09,-280);o.receiveShadow=true;o.frustumCulled=false;state.scene.add(o);state.groundStrips.push(o)}
}

export function bootRoadMaterials() {
state.roadMat.map=state.roadTex;
state.roadMat.roughness=.9;
state.roadMat.metalness=0;
state.roadMat.needsUpdate=true;
state.grassMat.map=state.grassTex;state.roadMat.bumpMap=state.roadTex;state.roadMat.bumpScale=1.4;state.grassMat.bumpMap=state.grassTex;state.grassMat.bumpScale=1.1;
landShade(state.grassMat);
state.grassMat.needsUpdate=true;
}

export function bootAtmosphere() {
state.scene.background.set(0x071038);
state.scene.fog=new THREE.FogExp2(0x0a1230,.0062);
state.scene.traverse(o=>{if(o.isHemisphereLight){o.color.set(0x7e92ff);o.groundColor.set(0x0a0f24);o.intensity=1.5}if(o.isDirectionalLight){o.color.set(0x9fb4ff);o.intensity=1.3}});
state.grassMat.color.set(0x070b1c);
state.roadMat.color.set(0x0b1024);
state.roadMat.roughness=.92;
state.roadMat.metalness=0;
state.mountainMat.color.set(0x151d48);
state.red=glow(0xff3b55,2);
state.blue=glow(0x9fb4ff,1);
state.warm=glow(0xffc77a,2);
state.walls=[0x141d44,0x23306a,0x2d2a66,0x18305a].map(c=>mat(c,.7,.3));
state.steel=mat(0xb8c2d0,.3,.85);
state.white=mat(0xe8ebf2,.6);
try{const env=new THREE.Scene(),part=(geo,o)=>{const m=new THREE.Mesh(geo,still(new THREE.MeshBasicMaterial(o)));env.add(m);return m};
 part(new THREE.SphereGeometry(20,24,12),{map:state.skyTex,side:THREE.BackSide});
 part(new THREE.CircleGeometry(19,24),{color:0x5a5038}).rotation.set(-Math.PI/2,0,0);env.children[1].position.y=-2;
 part(new THREE.SphereGeometry(1.6,12,8),{color:0xfff0cc}).position.set(-9,10,6);
 const pm=new THREE.PMREMGenerator(state.renderer);state.scene.environment=pm.fromScene(env,.04).texture;pm.dispose()}catch(e){}
state.mountainMat.visible=false;
state.star=[];
for(let i=0;i<500;i++)state.star.push((Math.random()-.5)*600,30+Math.random()*160,-350+Math.random()*120);
state.sg=new THREE.BufferGeometry();
state.sg.setAttribute('position',new THREE.Float32BufferAttribute(state.star,3));
state.scene.add(new THREE.Points(state.sg,new THREE.PointsMaterial({color:0xc9d4ff,size:1.6,sizeAttenuation:false,fog:false})));
}

export function bootDepot() {
state.goal=4;
state.left=300;
state.intro=0;
state.garage=new THREE.Group();
state.factory=new THREE.Group();
state.wall=mat(0x39476e,.8,.2);
state.floor=mat(0x2b3040,.35,.4);
state.lampM=glow(0xfff1d0,2);
state.stripe=glow(0xf2c230,1);
box(40,.1,50,0,-.02,6,state.floor,state.garage);
box(1,16,50,-20,8,6,state.wall,state.garage);
box(1,16,50,20,8,6,state.wall,state.garage);
box(40,16,1,0,8,31,state.wall,state.garage);
box(41,.6,50,0,16.3,6,state.wall,state.garage);
for(const x of [-16,16])box(8,16,1,x,8,-19,state.wall,state.garage);
box(24,5,1,0,13.5,-19,state.wall,state.garage);
for(const x of [-19.4,19.4])for(let z=-14;z<30;z+=9){box(.3,13,.8,x,6.5,z,state.floor,state.garage);box(.15,.4,5,x,9,z+4,state.lampM,state.garage)}
for(const x of [-9,9])for(let z=-12;z<28;z+=12)box(1.2,.2,6,x,15.8,z,state.lampM,state.garage);
for(const x of [-6,6])box(.3,.02,36,x,.05,6,state.stripe,state.garage);
state.door=new THREE.Group();
for(let y=.6;y<11;y+=1.1)box(24,1,.3,0,y,-19,state.floor,state.door);
state.garage.add(state.door);
sign('GAJANAN WELDING · PONSARA',18,state.garage,0,13.5,-18.4);
for(const x of [-12,12])box(2,14,2,x,7,0,state.wall,state.factory);
box(26,2,2,0,14,0,state.wall,state.factory);
sign('NIYATI TRANSPORT · NOUGAI',18,state.factory,0,14,1.05);
for(const x of [-24,24]){box(18,12,26,x,6,-6,state.wall,state.factory);for(let z=-16;z<5;z+=5)box(.2,2,3,x*.625,5,z,state.lampM,state.factory);for(const d of [-4,4]){box(2.4,16,2.4,x+d,20,-10,state.floor,state.factory);box(2.6,.8,2.6,x+d,28,-10,state.stripe,state.factory)}}
state.factory.visible=false;
state.scene.add(state.garage,state.factory);
}
