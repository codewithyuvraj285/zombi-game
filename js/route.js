import * as THREE from 'three';
import { state } from './state.js';
import { $ } from './controls.js';
import { box, mat, sign } from './environment.js';
import { zoneOf } from './world.js';

export const head_=i=>Math.atan2(state.RT[i+1][0]-state.RT[i][0],state.RT[i][1]-state.RT[i+1][1]);
export const tex2=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return new THREE.MeshStandardMaterial({map:t,roughness:.95})};
export const grain=(g,n=1200)=>{for(let i=0;i<n;i++){g.fillStyle=Math.random()<.5?'#0002':'#fff2';g.fillRect(Math.random()*256,Math.random()*256,3,3)}};
export const shopTex=(name,col,ink='#fff')=>tex2(256,256,g=>{g.fillStyle='#d8cfbd';g.fillRect(0,0,256,256);grain(g);g.fillStyle=col;g.fillRect(4,30,248,66);g.fillStyle=ink;g.font='bold 34px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(name,128,64,236);g.fillStyle='#2a231c';g.fillRect(18,112,220,128);for(let i=0;i<30;i++){g.fillStyle=['#e5b23c','#d9534f','#4a90d9','#7bc67b','#eee'][i%5];g.fillRect(30+(i%10)*20,128+(i/10|0)*30,15,22)}});
export const C=c=>mat(c,.95);
export const put2=(g,geo,m,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o};
export const blob=(g,m,x,y,z,rx,ry=rx)=>put2(g,state.ico,m,x,y,z).scale.set(rx,ry,rx);
export function tree(g,kind,x=0){const t=(h,w)=>put2(g,state.trunk,state.wood,x,h/2,0).scale.set(w,h,w);
 if(kind===0){t(4,.5);for(const [dx,dy,dz,r_] of [[0,5.6,0,2.4],[1.7,4.6,.6,1.6],[-1.6,4.8,-.7,1.8],[.3,6.8,.4,1.5]])blob(g,state.leaves[Math.random()*4|0],x+dx,dy,dz,r_,r_*.8)}
 else if(kind===1){t(5,1.3);for(let i=0;i<5;i++)put2(g,state.trunk,state.wood,x+Math.cos(i*1.3)*1.2,2,Math.sin(i*1.3)*1.2).scale.set(.15,4,.15);for(let i=0;i<8;i++)blob(g,state.leaves[i%3],x+Math.cos(i*.8)*3.2,6+(i%3),Math.sin(i*.8)*3.2,2.5,1.8)}
 else if(kind===2){t(3.6,.45);for(let i=0;i<6;i++){blob(g,state.leaves[i%2],x+Math.cos(i)*2,4.4+(i%2)*.6,Math.sin(i)*2,1.6,1);blob(g,state.gul,x+Math.cos(i+.5)*1.9,5.3,Math.sin(i+.5)*1.9,.9,.5)}}
 else{t(7,.35);for(let i=0;i<7;i++){const l=put2(g,state.ico,state.leaves[1],x+Math.cos(i*.9)*1.6,7,Math.sin(i*.9)*1.6);l.scale.set(2,.15,.45);l.rotation.set(0,-i*.9,-.35)}}}
export const bx2=(g,w,h,d,x,y,z,m)=>box(w,h,d,x,y,z,m,g);
export function gable(g,w,d,y,m=state.tileM){for(const f of [-1,1]){const o=bx2(g,w*.62,.22,d+.8,f*w*.25,y+.85,0,m);o.rotation.z=-f*.55}bx2(g,.3,.2,d+.9,0,y+1.75,0,state.dark)}
export function hut(g,i,side){const k=i%7,road=-side;
 if(k===0||k===3){bx2(g,6,3,7,0,1.5,0,state.brick);gable(g,6,7,3)}
 else if(k===1){bx2(g,6,3.6,7,0,1.8,0,state.shops[(i/7|0)%7]);const o=bx2(g,2.2,.12,7.2,road*3.9,3.3,0,i%2?state.tin:state.tileM);o.rotation.z=-road*.18;for(const z of [-3.2,3.2])bx2(g,.14,3,.14,road*4.7,1.5,z,state.wood)}
 else if(k===2){bx2(g,6,6.4,7,0,3.2,0,state.painted[i%6]);bx2(g,6.4,.3,7.4,0,3.4,0,state.whiteW);bx2(g,.2,.9,7,road*3,6.9,0,state.pink)}
 else if(k===4){bx2(g,6,3.4,7,0,1.7,0,state.painted[(i+2)%6]);gable(g,6,7,3.4)}
 else if(k===5){bx2(g,.6,2.6,9,road*2,1.3,0,i%2?state.brick:state.whiteW);bx2(g,5,3,5,-road*1,1.5,0,state.painted[5]);gable(g,5,5,3)}
 else{bx2(g,4,2.6,5,0,1.3,0,state.tin);const o=bx2(g,5,.2,6,0,3,0,i%2?state.tarp:state.net);o.rotation.z=.1;put2(g,state.conic,i%2?state.sand:state.gravel,road*3.4,.7,3.5).scale.set(1.8,1.4,1.8)}}
export const land=(f,build)=>{const g=new THREE.Group();g.visible=false;g.userData.f=f;g.userData.build=build;state.scene.add(g);return g};
export const board=(f,t)=>land(f,g=>{for(const x of [8,16])bx2(g,.2,5,.2,x+3,2.5,0,state.wood);sign(t,10,g,15,5.4,0)});
export const atPage=page=>(page-2)/78;
export const L=(page,fn)=>land(atPage(page),fn);
export const wallAd=(page,side,text,col,ink)=>L(page,g=>{const m=tex2(1024,200,c=>{c.fillStyle=col;c.fillRect(0,0,1024,200);c.fillStyle=ink;c.font='bold 90px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(text,512,105,980)});bx2(g,.6,3.6,18,side*13,1.8,0,state.whiteW);const o=put2(g,new THREE.PlaneGeometry(16,3),m,side*12.65,1.9,0);o.rotation.y=-side*Math.PI/2});
export const buffalo=(g,x,z)=>{blob(g,state.dark,x,1.5,z,.8,.8);g.children[g.children.length-1].scale.z=1.6;blob(g,state.dark,x,2,z+1.8,.45);for(const dx of [-.45,.45])for(const dz of [-.9,.9])bx2(g,.22,1.1,.22,x+dx,.55,z+dz,state.dark)};
export const school=(g,name)=>{bx2(g,9,10,24,19,5,0,state.whiteW);bx2(g,9.3,.4,24.3,19,3.4,0,state.pink);for(let z=-10;z<11;z+=3.4)for(const y of [2,5.4,8.4])bx2(g,.1,1.4,1.5,14.45,y,z,state.dark);for(const z of [-10,-4,4,10]){bx2(g,.12,7,.12,12.5,3.5,z,state.tin);bx2(g,.05,.8,1.4,12.5,6.8,z+.7,z%4?state.saffronM:state.net)}sign(name,13,g,14,11.4,12.1)};
export const temple=(g,x,roof)=>{bx2(g,8,4,8,x,2,0,state.whiteW);for(const [r_,h_,y] of [[3,3.4,5.6],[2,3.4,8.4],[1,2.6,11]])put2(g,state.conic,roof,x,y,0).scale.set(r_,h_,r_);bx2(g,.1,2.4,.1,x,13,0,state.dark);bx2(g,1.4,.8,.05,x+.7,13.8,0,state.saffronM)};
export const tank=(g,x,legs)=>{if(legs)for(const dx of [-2,2])for(const dz of [-2,2])bx2(g,.5,12,.5,x+dx,6,dz,state.gravel);else put2(g,state.trunk,state.whiteW,x,6,0).scale.set(1.6,12,1.6);put2(g,new THREE.CylinderGeometry(3.4,3,4,18),state.gravel,x,14,0);put2(g,state.conic,state.whiteW,x,16.6,0).scale.set(3.6,1.4,3.6)};
export function mat0(){return state.waterMat}
export function showMark(m,on){if(on&&!m.children.length)m.userData.build(m);
 else if(!on&&m.children.length){m.traverse(o=>{if(o!==m&&o.geometry){if(o.geometry!==state.ico&&o.geometry!==state.cone4&&o.geometry!==state.trunk&&o.geometry!==state.conic)o.geometry.dispose();const t=o.material;if(t&&!state.sharedRes.has(t)){if(t.map)t.map.dispose();t.dispose()}}});m.clear()}
 m.visible=on}
export function route(go){const f=Math.min(1,state.distance/state.goal);
 let k=state.RT.findIndex((_,i)=>state.cum[i+1]>=f*state.total);if(k<0)k=state.RT.length-2;const u=(f*state.total-state.cum[k])/(state.cum[k+1]-state.cum[k]);
 if($('me').setAttribute){$('me').setAttribute('cx',state.RT[k][0]+(state.RT[k+1][0]-state.RT[k][0])*u);$('me').setAttribute('cy',state.RT[k][1]+(state.RT[k+1][1]-state.RT[k][1])*u)}
  for(const m of state.marks){const z=5-(m.userData.f*state.goal*2500-state.odo);m.position.z=z;showMark(m,!state.home&&z>-420&&z<60&&!(state.garage.visible&&z>state.garage.position.z-28))}
 const page=2+f*78,village=zoneOf(state.odo)==='village';
 state.fields.visible=!state.home&&!village&&!(state.garage.visible&&state.garage.position.z<40);state.poles.visible=!state.home&&!(state.garage.visible&&state.garage.position.z<40);
 state.paddy.map.offset.y=(state.odo/25)%1;state.roadMat.color.set(page>76?0xc09878:state.CFG.sky==='day'?0xc4c2bc:0x3a4260);
 const t=state.turns.find(t=>t.f>f-.015),m=t?(t.f-f)*state.goal*1000:1e9,el=$('turn');
 el.style.display=!state.home&&m<400?'block':'none';if(m<400)el.textContent=(t.d>0?'↱ RIGHT ':'↰ LEFT ')+Math.max(0,Math.round(m/10)*10)+' m';
 return state.home?0:m<250?t.d*.002:Math.sin(state.distance*9)*.0004}

export function bootRoute() {
state.RT=[[295,985],[320,890],[315,850],[328,790],[322,740],[340,690],[383,628],[345,600],[290,560],[234,495],[270,460],[322,405],[334,320],[300,285],[260,245],[183,155],[313,100]];
state.cum=[0];
for(let i=1;i<state.RT.length;i++)state.cum.push(state.cum[i-1]+Math.hypot(state.RT[i][0]-state.RT[i-1][0],state.RT[i][1]-state.RT[i-1][1]));
state.total=state.cum[state.cum.length-1];
state.turns=[];
for(let i=1;i<state.RT.length-1;i++){const d=Math.atan2(Math.sin(head_(i)-head_(i-1)),Math.cos(head_(i)-head_(i-1)));if(Math.abs(d)>.6)state.turns.push({f:state.cum[i]/state.total,d:Math.sign(d)})}
$('line').setAttribute&&$('line').setAttribute('points',state.RT.join(' '));
state.brick=tex2(256,256,g=>{g.fillStyle='#c7b299';g.fillRect(0,0,256,256);for(let y=0;y<256;y+=16)for(let x=-32;x<256;x+=34){g.fillStyle=['#9b4a32','#a8573a','#8a3f2c','#b0644a'][Math.random()*4|0];g.fillRect(x+(y%32?17:0),y,31,13)}g.fillStyle='#4a2f20';g.fillRect(100,110,56,146);for(const x of [28,190]){g.fillStyle='#243540';g.fillRect(x,110,42,52)}});
state.painted=['#f1ece0','#d9a0b4','#e9c14a','#9fc0d8','#bfd8c4','#c9c4ba'].map(col=>tex2(256,256,g=>{g.fillStyle=col;g.fillRect(0,0,256,256);grain(g);g.fillStyle='#0002';g.fillRect(0,0,256,14);g.fillStyle='#7a6a58';g.fillRect(0,236,256,20);g.fillStyle='#35506b';g.fillRect(104,118,52,118);for(const x of [26,188]){g.fillStyle='#4a3a2c';g.fillRect(x-4,108,52,62);g.fillStyle='#1f3038';g.fillRect(x,112,44,54)}}));
state.tileM=tex2(256,256,g=>{g.fillStyle='#8e4129';g.fillRect(0,0,256,256);for(let y=0;y<256;y+=22)for(let x=0;x<256;x+=20){g.fillStyle=Math.random()<.5?'#a9502f':'#7c3824';g.fillRect(x+2,y+2,16,19)}grain(g)});
state.shops=[['OM GROCERY STORE','#8c1d18','#ffd34d'],['NITYA MEDICAL','#f4f4f4','#c4161c'],['MANOJ MOBILE','#c4161c'],['BOOT HOUSE','#b3541e'],['YOGESH GROCERY','#24324a'],['TEA & SNACKS','#1d6b45'],['CYCLE STORE','#1f5fa8']].map(a=>shopTex(...a));
state.wood=C(0x6b5038);
state.leaves=[0x3f6b2c,0x55823a,0x2f5a2a,0x6b8f3d].map(C);
state.gul=C(0xd9481f);
state.tarp=C(0x1f5fc4);
state.net=C(0x1c8a5a);
state.tin=mat(0x8b929a,.5,.6);
state.sand=C(0xd2b177);
state.gravel=C(0x8a8a86);
state.whiteW=C(0xf1eee6);
state.pink=C(0xd98a86);
state.gold=mat(0xe0a92e,.3,.8);
state.dark=C(0x22201d);
state.saffronM=C(0xf07a1a);
state.straw=C(0xcaa64f);
state.ico=new THREE.IcosahedronGeometry(1,1);
state.cone4=new THREE.ConeGeometry(1,1,4);
state.trunk=new THREE.CylinderGeometry(.6,1,1,7);
state.conic=new THREE.ConeGeometry(1,1,10);
state.mountainMat.visible=false;
state.lineMat.visible=false;
state.paddy=tex2(256,256,g=>{g.fillStyle='#7d9a3a';g.fillRect(0,0,256,256);for(let i=0;i<2600;i++){g.fillStyle=['#9cb040','#5f8430','#b0a244','#779a34'][i%4];g.fillRect(Math.random()*256,Math.random()*256,2,7)}g.fillStyle='#6b5a34';for(const y of [0,128])g.fillRect(0,y,256,5);g.fillRect(0,0,5,256)});
state.paddy.map.wrapS=state.paddy.map.wrapT=THREE.RepeatWrapping;
state.paddy.map.repeat.set(5,28);
state.fields=new THREE.Group();
for(const f of [-1,1]){const o=put2(state.fields,new THREE.PlaneGeometry(130,700,8,175),state.paddy,f*80,.03,-280);o.rotation.x=-Math.PI/2;o.frustumCulled=false}
state.scene.add(state.fields);
state.poles=new THREE.Group();
for(const x of [-13,-12.2,-11]){const w=new THREE.Mesh(new THREE.BoxGeometry(.04,.04,620,1,1,150),state.dark);w.position.set(x,10.75,-280);w.frustumCulled=false;state.poles.add(w)}
state.scene.add(state.poles);
state.sharedRes=new Set();
state.marks=[
 L(2,g=>{bx2(g,7,5,14,17,2.5,0,state.painted[0]);for(const z of [-3.4,3.4])bx2(g,.1,3.4,5,13.45,1.7,z,state.dark);const o=bx2(g,3.4,.15,15,12,4.3,0,state.tin);o.rotation.z=.12;for(const z of [-7,0,7])bx2(g,.14,4,.14,10.6,2,z,state.wood);bx2(g,.1,4,6,14,2,11,state.net);sign('WELDING · REPAIRING',11,g,13,5.9,7.2)}),
 L(6,g=>{buffalo(g,11.5,0);buffalo(g,13,5);buffalo(g,11,9)}),
 L(10,g=>{for(const z of [-2,2])bx2(g,.3,9,.3,-14,4.5,z,state.wood);bx2(g,2,2,3,-14,5.5,0,state.gravel);put2(g,state.conic,state.gravel,13,1,6).scale.set(3,2,3)}),
 wallAd(12,1,'ARKA JWALA · SURYAVANSHI','#eceae2','#b3261e'),wallAd(20,-1,'KEEP IT CLEAN · NO LITTERING','#f1efe6','#1f4e9a'),
 L(17,g=>{for(const z of [-4,0,4]){bx2(g,.15,3.4,.15,10.8,1.7,z,state.wood)}bx2(g,4,2.8,7,13.5,1.4,0,state.net);const o=bx2(g,4.6,.2,9,12.8,3.5,0,state.tarp);o.rotation.z=.15}),
 L(28,g=>{tree(g,1,14);tree(g,1,-16)}),
 L(30,g=>school(g,'S.S PUBLIC SCHOOL')),
 L(36,g=>{tree(g,1,-13);tree(g,1,14)}),
 L(37,g=>{bx2(g,6,3.6,28,16,1.8,0,state.painted[1]);const o=bx2(g,7,.3,29,15.5,4.2,0,state.tarp);o.rotation.z=.2;temple(g,-20,state.whiteW);sign('GOVT. HIGHER SECONDARY SCHOOL',11,g,13,5.6,14.2)}),
 L(38,g=>{tank(g,16,false);tree(g,2,-12)}),L(39,g=>tank(g,-17,true)),
 L(42,g=>{for(let x=-10;x<11;x+=2)put2(g,state.cone4,state.saffronM,x,10,0).scale.set(.6,1.4,.08);bx2(g,26,.05,.05,0,10.7,0,state.dark)}),
 L(45,g=>{for(const x of [24,31]){bx2(g,.3,26,.3,x,13,0,state.tin);for(let y=4;y<26;y+=4)bx2(g,2,.15,.15,x,y,0,state.tin)}}),
 L(46,g=>{for(const [side,n] of [[-1,0],[-1,2],[1,1],[1,5]]){const h=new THREE.Group();hut(h,1+7*n,side);h.position.set(side*14,0,n<2?-5:5);g.add(h)}}),
 L(57,g=>{for(let z=-12;z<13;z+=4){bx2(g,.6,3,3.4,-12,1.5,z,state.pink);bx2(g,.9,3.8,.7,-12,1.9,z+2,state.dark)}tree(g,3,-17)}),
 L(63,g=>{for(const x of [-11.5,11.5]){bx2(g,1.8,12,1.8,x,6,0,state.pink);for(const y of [2,5,8,11])bx2(g,2.2,.35,2.2,x,y,0,state.whiteW);bx2(g,2.4,2,2.4,x*.86,1,0,state.pink);blob(g,state.gold,x*.86,3,0,.9,1);blob(g,state.dark,x*.86,4.3,.3,.8);blob(g,state.gold,x*.86,4.3,.8,.5)}
   bx2(g,25,2,1.4,0,12,0,state.pink);for(const x of [-6,0,6])blob(g,x?state.net:state.gold,x,13.6,0,1.6,1);sign('MAA VAISHNO DARBAR NOUGAI',17,g,0,12,.75)}),
 L(66,g=>{temple(g,22,state.gold);tree(g,1,-18)}),
 wallAd(68,-1,'CEMENT · STEEL BARS · TMT','#c4211a','#ffffff'),
 L(70,g=>{for(const dx of [-3,3])for(const dz of [-3,3]){const o=bx2(g,.25,24,.25,-60+dx*.5,12,dz*.5,state.tin);o.rotation.z=dx*.02}for(const y of [18,21,24])bx2(g,12,.2,.2,-60,y,0,state.tin);tree(g,1,14)}),
 L(76,g=>{bx2(g,10,5,22,21,2.5,0,state.painted[2]);for(let z=-8;z<9;z+=5)bx2(g,.1,3.4,3.4,15.95,1.7,z,state.dark);sign('ASHUTOSH PETROLEUM',14,g,15.8,6.2,11.2)}),
 L(79.2,g=>{bx2(g,13,.9,15,-21,8,0,state.whiteW);bx2(g,13.4,.5,15.4,-21,8.6,0,state.tarp);bx2(g,13.3,.3,15.3,-21,7.6,0,state.gold);for(const z of [-4,4]){bx2(g,.8,7.6,.8,-21,3.8,z,state.whiteW);bx2(g,1.6,2.6,1,-19,1.3,z,state.tarp);bx2(g,1.2,.8,1.05,-19,2.2,z,state.gold)}bx2(g,16,.12,22,-19,.05,0,C(0x8d5a44));sign('PETROL PUMP',10,g,-14.3,9.8,7.8)}),
 board(.02,'MY PEACE IS HERE'),board(atPage(38),'BAIMA'),board(atPage(46),'NOUGAI'),
 ...state.turns.map(t=>board(t.f,t.d>0?'RIGHT TURN >>':'<< LEFT TURN'))];
state.markSpots=state.marks.map(m=>m.userData.f);
for(const m of [state.tileM,state.brick,...state.painted,...state.shops,state.whiteW,state.pink,state.gold,state.dark,state.saffronM,state.straw,state.wood,...state.leaves,state.gul,state.tarp,state.net,state.tin,state.sand,state.gravel,state.warm,mat0()])state.sharedRes.add(m);
}
