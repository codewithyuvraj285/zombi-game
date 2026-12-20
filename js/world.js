import * as THREE from 'three';
import { state } from './state.js';
import { R, canvasTex, pick, rnd } from './utils.js';
import { hillMeshData } from './terrain.js';

export const uvRect=i=>{const c=i%4,r=i/4|0,p=.004;return[c/4+p,1-(r+1)/4+p,c/4+.25-p,1-r/4-p]};
export function paintGeo(geo,color,cell=0,faces){const g=geo.index?geo.toNonIndexed():geo,n=g.attributes.position.count,col=new Float32Array(n*3),uv=g.attributes.uv.array,c=new THREE.Color(color),w=new THREE.Color(0xffffff);
 const a=uvRect(cell),blank=uvRect(0);
 for(let i=0;i<n;i++){const textured=cell&&(!faces||faces.includes(i/6|0)),q=textured?a:blank,cc=textured&&faces?w:c;
  uv[i*2]=q[0]+uv[i*2]*(q[2]-q[0]);uv[i*2+1]=q[1]+uv[i*2+1]*(q[3]-q[1]);col[i*3]=cc.r;col[i*3+1]=cc.g;col[i*3+2]=cc.b}
 g.setAttribute('color',new THREE.BufferAttribute(col,3));return g}
export function mergeGeo(list){const out=new THREE.BufferGeometry();for(const [k,size] of [['position',3],['normal',3],['uv',2],['color',3]]){let n=0;for(const g of list)n+=g.attributes[k].array.length;const all=new Float32Array(n);let at=0;for(const g of list){all.set(g.attributes[k].array,at);at+=g.attributes[k].array.length}out.setAttribute(k,new THREE.BufferAttribute(all,size))}return out}
export const PB=(l,w,h,d,x,y,z,color,cell,faces,rz)=>{const g=new THREE.BoxGeometry(w,h,d);if(rz)g.rotateZ(rz);g.translate(x,y,z);l.push(paintGeo(g,color,cell,faces))};
export const PC=(l,rt,rb,h,seg,x,y,z,color,cell,rx,rz)=>{const g=new THREE.CylinderGeometry(rt,rb,h,seg);if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);g.translate(x,y,z);l.push(paintGeo(g,color,cell))};
export const PS=(l,r,x,y,z,color,sx=1,sy=1,sz=1)=>{const g=new THREE.SphereGeometry(r,8,6);g.scale(sx,sy,sz);g.translate(x,y,z);l.push(paintGeo(g,color))};
export function card(list,w,h,pos,rot,uvq,tint,center){const g=new THREE.PlaneGeometry(w,h).toNonIndexed();g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...pos);
 const P=g.attributes.position.array,U=g.attributes.uv.array,p=[],u=[],n=[],col=[],c=new THREE.Color(tint),order=[0,1,2,3,4,5,0,2,1,3,5,4];
 for(const i of order){const x=P[i*3],y=P[i*3+1],z=P[i*3+2];p.push(x,y,z);u.push(uvq[0]+U[i*2]*(uvq[2]-uvq[0]),uvq[1]+U[i*2+1]*(uvq[3]-uvq[1]));
  let nx=x-center[0],ny=y-center[1]+1.2,nz=z-center[2];const d=Math.hypot(nx,ny,nz)||1;n.push(nx/d,ny/d,nz/d);const s=Math.max(.6,Math.min(1.15,.86+(y-center[1])*.1));col.push(c.r*s,c.g*s,c.b*s)}
 const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(p,3));o.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));o.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));o.setAttribute('color',new THREE.Float32BufferAttribute(col,3));list.push(o)}
export function crown(list,n,size,c,rx,ry,tint){for(let i=0;i<n;i++){const a=R(0,6.28),v=R(-1,1),r=Math.sqrt(R(.15,1)),s=Math.sqrt(1-v*v);
 card(list,size*R(.8,1.2),size*R(.8,1.2),[c[0]+Math.cos(a)*s*r*rx,c[1]+v*r*ry,c[2]+Math.sin(a)*s*r*rx],[R(-1,1),R(0,6.28),R(-.6,.6)],state.LEAF,tint,c)}}
export function proto(name,cap,parts,farParts,opt={}){const make=ps=>ps.filter(p=>p[0].length).map(([list,m,solid])=>({geo:mergeGeo(list),mat:m,solid}));state.protos[name]={cap,near:make(parts),far:farParts&&make(farParts),...opt}}
export function tree_(name,cap,trunkH,trunkR,cy,rx,ry,n,size,tint,extra){const t=[],f=[],ft=[],ff=[];
 PC(t,trunkR*.6,trunkR,trunkH,8,0,trunkH/2,0,0x6a5038);PC(t,trunkR,trunkR*1.8,.5,8,0,.25,0,0x5a4430);for(let i=0;i<3;i++)PC(t,trunkR*.25,trunkR*.45,trunkH*.6,5,Math.cos(i*2.1)*.7,trunkH*1.05,Math.sin(i*2.1)*.7,0x6a5038,0,Math.sin(i*2.1)*.55,-Math.cos(i*2.1)*.55);
 if(extra)extra(t);crown(f,n,size,[0,cy,0],rx,ry,tint);
 PC(ft,trunkR*.6,trunkR,trunkH,5,0,trunkH/2,0,0x6a5038);crown(ff,Math.round(n/5),size*1.9,[0,cy,0],rx*.75,ry*.75,tint);
 proto(name,cap,[[t,state.kitMat,true],[f,state.leafMat,true]],[[ft,state.kitMat],[ff,state.leafMat]])}
export function rawGeo(P,N,color){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(P.length/3*2).fill(.5),2));return paintGeo(g,color)}
export function house(name,cell,roof){const a=[],f=[];
 PB(a,5,3.4,6.4,0,1.7,0,0xe4d9c4,cell,[0]);PB(a,5.5,.3,6.8,0,.15,0,0x8d8275);
 if(roof==='flat'){PB(a,5.4,.28,6.8,0,3.5,0,0xd9cfbd);for(const z of [-3.3,3.3])PB(a,5.2,.55,.18,0,3.9,z,0xc9b8a0);PB(a,.18,.55,6.6,2.6,3.9,0,0xc98d80);PC(a,.55,.55,1,10,-1.2,4.4,1.8,0x1c1d20)}
 else{const th=roof==='thatch';for(const s of [-1,1])PB(a,3.25,.24,7.4,s*1.4,4.15,0,th?0xc2a868:0xb0563a,th?13:12,[2],-s*.52);PB(a,.3,.2,7.5,0,4.98,0,0x4a3428)}
 PB(a,1.7,.12,6.6,3.35,2.95,0,0x7c5a40,12,[2],-.2);for(const z of [-3,0,3])PB(a,.14,2.9,.14,4.05,1.45,z,0x5f4632);PB(a,1.6,.35,6.4,3.3,.17,0,0x9a8a74);
 PB(f,5,3.4,6.4,0,1.7,0,0xe4d9c4,cell,[0]);if(roof!=='flat')for(const s of [-1,1])PB(f,3.25,.24,7.4,s*1.4,4.15,0,roof==='thatch'?0xa08a54:0x94452e,0,null,-s*.52);
 if(roof!=='flat'){for(const z of [-3.2,3.2]){const n=z>0?1:-1,P=n>0?[-2.5,3.4,z,2.5,3.4,z,0,4.85,z]:[2.5,3.4,z,-2.5,3.4,z,0,4.85,z];for(const l of [a,f])l.push(rawGeo(P,[0,0,n,0,0,n,0,0,n],0xc9b89a))}
  if(roof==='tile'){PB(a,.5,1.3,.5,-1.2,4.8,-1.9,0x8a4a36);PB(a,.66,.14,.66,-1.2,5.5,-1.9,0x4a3428)}}
 const W=0x4a3424;for(const z of [-2.05,2.05]){if(cell===15)PB(a,.04,.72,1.1,2.51,1.5,z,0x1c2a30);for(const y of [1.08,1.92])PB(a,.16,.09,1.36,2.56,y,z,W);for(const d of [-.62,0,.62])PB(a,.09,.84,.07,2.56,1.5,z+d,W)}
 PB(a,.14,.12,1.6,2.56,2.05,0,W);for(const z of [-.74,.74])PB(a,.14,1.85,.12,2.56,1.1,z,W);PB(a,.9,.18,1.8,4.9,.09,0,0x8d8275);
 if(name==='h2'||name==='h4')for(const t of [-.45,.4]){const g=new THREE.BoxGeometry(.07,.16,1.5);g.rotateX(t);g.translate(2.66,1.5+t*.3,2.05);a.push(paintGeo(g,0x7a5c3c))}
 proto(name,40,[[a,state.kitMat,true]],[[f,state.kitMat]])}
export function ehouse(name,cell,roof){const a=[],f=[],T=.3,WALL=0xe4d9c4;
 const both=fn=>{fn(a);fn(f)};
 both(l=>{PB(l,T,3.4,6.4,-2.35,1.7,0,WALL);for(const s of [-1,1])PB(l,5,3.4,T,0,1.7,s*3.05,WALL)});
 PB(a,5.6,.05,6.8,0,.02,0,0x8d7a62);
 const fw=(l,z0,z1,y0,y1)=>{const g=paintGeo(new THREE.BoxGeometry(T,y1-y0,z1-z0).translate(2.35,(y0+y1)/2,(z0+z1)/2),WALL,cell,[0]),q=uvRect(cell),uv=g.attributes.uv.array,P=g.attributes.position.array;
  for(let i=0;i<6;i++){uv[i*2]=q[0]+(P[i*3+2]+3.2)/6.4*(q[2]-q[0]);uv[i*2+1]=q[1]+P[i*3+1]/3.4*(q[3]-q[1])}l.push(g)};
 both(l=>{fw(l,-3.2,-1,0,3.4);fw(l,1,3.2,0,3.4);fw(l,-1,1,2.3,3.4)});
 if(roof==='flat'){PB(a,5.4,.28,6.8,0,3.5,0,0xd9cfbd);for(const z of [-3.3,3.3])PB(a,5.2,.55,.18,0,3.9,z,0xc9b8a0);PB(a,.18,.55,6.6,2.6,3.9,0,0xc98d80);PC(a,.55,.55,1,10,-1.2,4.4,1.8,0x1c1d20);PB(f,5.4,.28,6.8,0,3.5,0,0xd9cfbd)}
 else{const th=roof==='thatch';for(const s of [-1,1]){PB(a,3.25,.24,7.4,s*1.4,4.15,0,th?0xc2a868:0xb0563a,th?13:12,[2],-s*.52);PB(f,3.25,.24,7.4,s*1.4,4.15,0,th?0xa08a54:0x94452e,0,null,-s*.52)}PB(a,.3,.2,7.5,0,4.98,0,0x4a3428);
  for(const z of [-3.2,3.2]){const n=z>0?1:-1,P=n>0?[-2.5,3.4,z,2.5,3.4,z,0,4.85,z]:[2.5,3.4,z,-2.5,3.4,z,0,4.85,z];for(const l of [a,f])l.push(rawGeo(P,[0,0,n,0,0,n,0,0,n],0xc9b89a));
   const zi=z-n*.3,Q=n>0?[2.5,3.4,zi,-2.5,3.4,zi,0,4.85,zi]:[-2.5,3.4,zi,2.5,3.4,zi,0,4.85,zi];a.push(rawGeo(Q,[0,0,-n,0,0,-n,0,0,-n],0xc9b89a))}
  if(roof==='tile'){PB(a,.5,1.3,.5,-1.2,4.8,-1.9,0x8a4a36);PB(a,.66,.14,.66,-1.2,5.5,-1.9,0x4a3428)}}
 const W=0x4a3424;for(const z of [-2.05,2.05]){if(cell===15)PB(a,.04,.72,1.1,2.51,1.5,z,0x1c2a30);for(const y of [1.08,1.92])PB(a,.16,.09,1.36,2.56,y,z,W);for(const d of [-.62,0,.62])PB(a,.09,.84,.07,2.56,1.5,z+d,W)}
 PB(a,.14,.12,2.3,2.56,2.36,0,W);for(const z of [-1.08,1.08])PB(a,.14,2.3,.12,2.56,1.2,z,W);
 PB(a,1.7,.12,6.6,3.35,2.95,0,0x7c5a40,12,[2],-.2);for(const z of [-3,3])PB(a,.14,2.9,.14,4.05,1.45,z,0x5f4632);PB(a,1.6,.05,6.4,3.3,.02,0,0x9a8a74);
 PB(a,1.1,.08,1.7,-1.55,.82,-1.55,0x6b5038);for(const [x,z] of [[-2,-2.3],[-1.1,-2.3],[-2,-.8],[-1.1,-.8]])PB(a,.08,.8,.08,x,.41,z,0x5f4632);
 PB(a,1.9,.3,1.1,-1.3,.2,1.9,0x5a4a3a);PB(a,1.8,.14,1.0,-1.3,.42,1.9,0xbfae8c);PB(a,.5,.12,.8,-2,.55,1.9,0xe8e2d2);PB(a,.5,1.6,1,-2.15,.8,.2,0x5c4630);
 // Part 3 detail (all inside the old footprint, so collision is unchanged): stone plinth, corner pillars, shutters, door step, rain pipe
 {const PL=0x857a6a,PI=0xcbbfa6,SH=[0x3f5f4a,0x6a3b2e,0x2f4f6a][cell%3];
  PB(a,.12,.4,6.54,-2.56,.2,0,PL);for(const z of [-3.26,3.26])PB(a,5.14,.4,.12,0,.2,z,PL);for(const [z0,z1] of [[-3.26,-1.05],[1.05,3.26]])PB(a,.12,.4,z1-z0,2.56,.2,(z0+z1)/2,PL);
  for(const x of [-2.5,2.5])for(const z of [-3.2,3.2])PB(a,.28,3.5,.28,x,1.75,z,PI);
  for(const z of [-2.05,2.05])for(const d of [-.92,.92])PB(a,.06,1.02,.34,2.6,1.5,z+d,SH);
  PB(a,.55,.14,2.2,2.82,.07,0,0x8d8275);PB(a,.22,.16,2.3,2.6,2.5,0,PI);
  PC(a,.07,.07,3.4,6,2.62,1.7,-3.15,0x6a6258)}
 proto(name,120,[[a,state.kitMat,true]],[[f,state.kitMat]])}
export function placeLoot(ci,cj,items){let n=0;for(const it of items){if(!/^e\d$/.test(it.p))continue;const k=n++;
 let s=(Math.imul(ci,73856093)^Math.imul(cj,19349663)^Math.imul(k+1,83492791))>>>0;const r=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 const near=Math.hypot(it.x,it.z+32)<110,c=Math.cos(it.ry),sn=Math.sin(it.ry),S=it.sc,at=(lx,ly,lz)=>({x:it.x+(lx*c+lz*sn)*S,y:ly*S,z:it.z+(-lx*sn+lz*c)*S});
 const id=ci+','+cj+':'+k,list=[];let type;const u=r(),w=r();
 if(near)type=['rifle','pistol','pdw','deagle','knife'][k%5];else if(u<.8)type=w<.26?'pistol':w<.46?'pdw':w<.6?'deagle':w<.84?'rifle':'knife';else type='ammo';
 list.push({id:id+'a',type,...at(-1.55,.82+.62/S*1.0,-1.55)});
 if(near||r()<.45)list.push({id:id+'b',type:'ammo',...at(-1.4,.1+.4/S,1.9)});
 it.loot=list}}
export function animal(name,body,horn){const a=[];PS(a,1,0,1.45,0,body,.7,.75,1.35);PS(a,.42,0,1.95,1.5,body,1,1,1.2);PS(a,.25,0,1.75,1.95,0x8a7a70);for(const x of [-.42,.42]){for(const z of [-.85,.85])PC(a,.11,.09,1.15,5,x,.57,z,body);PC(a,.02,.09,.55,5,x*.8,2.35,1.4,horn,0,0,-x*1.6)}PC(a,.03,.05,1.1,4,0,1.3,-1.4,body);a.forEach(g=>g.scale(0,0,0));proto(name,30,[[a,state.kitMat,true]],null,{range:180})}
export function person(name,shirt,low){const a=[];for(const x of [-.17,.17])PC(a,.13,.1,.9,6,x,.45,0,low);PS(a,.36,0,1.3,0,shirt,1,1.35,.7);for(const x of [-.4,.4])PC(a,.07,.07,.8,5,x,1.25,0,shirt);PS(a,.21,0,1.99,0,0xb07a54);PS(a,.22,0,2.07,-.03,0x17100d,1,.75,1);proto(name,30,[[a,state.kitMat,true]],null,{range:150})}
export const lump=(l,r,y,color,top,squash)=>{const g=new THREE.IcosahedronGeometry(r,1),P=g.attributes.position.array;for(let i=0;i<P.length;i+=3){const k=1+.3*Math.sin(P[i]*5.1/r+P[i+1]*3.3/r)*Math.cos(P[i+2]*4.7/r);P[i]*=k;P[i+1]*=k*squash;P[i+2]*=k}g.computeVertexNormals();g.translate(0,y,0);g.attributes.uv.array.fill(.5);paintGeo(g,color);
 const N=g.attributes.normal.array,C=g.attributes.color.array,m=new THREE.Color(top);for(let i=0;i<N.length;i+=3)if(N[i+1]>.6){C[i]=m.r;C[i+1]=m.g;C[i+2]=m.b}l.push(g)};
export const zoneOf=s=>{const page=2+Math.min(1,s/state.WORLD)*78;return(page>11&&page<27)||(page>34&&page<49)||(page>53&&page<58)?'village':page<=11||(page>26&&page<=34)||(page>48&&page<=53)?'edge':'fields'};
export function buildChunk(k){state.seed=(k*7919+104729)|0;const s0=k*state.CH,zone=zoneOf(s0+state.CH/2),items=[];
 const add=(p,x,ds,ry=0,sc=1,pri=0)=>{if(s0+ds>34)items.push({p,x,s:s0+ds,ry,sc,pri,r:rnd()})};
 for(let d=10;d<state.CH;d+=28)add('pole',-12,d);
 add('stone',11.6,R(0,state.CH));
 for(const side of [-1,1]){
  for(let d=R(0,6);d<state.CH;d+=R(7,13))add(pick(['neem','neem','neem','mango']),side*R(15,19),d,R(0,6.3),R(.85,1.25));
  for(let d=R(0,3);d<state.CH;d+=R(1.6,3.6))add('bush',side*R(12.6,15.5),d,R(0,6.3),R(.6,1.35),1);
  for(let d=0;d<state.CH;d+=1.5)add('grass',side*R(9.6,13.6),d,R(0,6.3),R(.55,1.2),2);
  const face=side<0?0:Math.PI;
  if(zone!=='fields'){const step=zone==='village'?R(10,13):R(26,40);for(let d=R(2,8);d<state.CH-4;d+=step){
    if(zone==='village'&&rnd()<.28)add('s'+(rnd()*6|0),side*R(22,23),d,face);else add('h'+(rnd()*6|0),side*R(22.5,26),d,face,R(.95,1.15));
    if(rnd()<.5)add(pick(['man','woman','boy']),side*R(16,18),d+R(-3,3),R(0,6.3),1,1);
    if(rnd()<.3)add('wall',side*20,d+6);if(rnd()<.35)add('hay',side*R(31,36),d);if(rnd()<.25)add(pick(['cow','buffalo']),side*R(16.5,19),d+4,R(0,6.3),1,1)}}
  for(let i=0;i<(zone==='fields'?9:7);i++)add(pick(['neem','mango','palm','neem']),side*R(32,75),R(0,state.CH),R(0,6.3),R(.9,1.4),1);
  if(zone==='fields'){for(let d=R(0,20);d<state.CH;d+=34)add('fence',side*16.5,d);if(rnd()<.35){const d=R(14,state.CH-14);add('pond',side*R(30,40),d,0,R(1,1.5));add('buffalo',side*28,d+3,R(0,6.3));add('palm',side*R(26,29),d-9)}
   if(rnd()<.4)add('hay',side*R(20,26),R(0,state.CH))}}
 if(rnd()<.18)add('temple',pick([-1,1])*R(27,32),R(20,state.CH-20));
 if(rnd()<.14)add('banyan',pick([-1,1])*19,R(20,state.CH-20),R(0,6));
 if(rnd()<.3)add('flag',pick([-1,1])*12.4,R(0,state.CH));
 for(const side of [-1,1]){const open=zone!=='village';
  for(let d=R(0,14);d<state.CH;d+=14)add('post',side*9.2,d);
  for(let i=0;i<(open?11:5);i++)add('pine',side*R(open?44:40,82),R(0,state.CH),R(0,6.3),R(.8,1.35),1);
  if(zone==='edge')for(let i=0;i<3;i++)add('pine',side*R(31,42),R(0,state.CH),R(0,6.3),R(.7,1.1),1);
  for(let i=0;i<4;i++)add('rock',side*R(14,17)+(i>1?side*R(16,30):0),R(0,state.CH),R(0,6.3),R(.3,i>1?1.5:.7),1);
  for(let i=0;i<2;i++)add('mound',side*R(62,95),R(0,state.CH),R(0,6.3),R(.7,1.5),1);
  if(rnd()<.6)add('log',side*R(14,18),R(0,state.CH),R(0,6.3),R(.8,1.2),1);
  if(zone!=='fields'&&rnd()<.5)add('barrel',side*R(14,16),R(0,state.CH),R(0,6.3))}
 return{k,items}}
export function fillInstances(S){state.stream.origin=state.stream.at=S;const n={},end=state.goal*2500;
 for(const c of state.chunks.values())for(const it of c.items){const p=state.protos[it.p],z=5-(it.s-S);
  if(z>90||z<-(p.range||state.Q.ahead*state.CH)||(it.pri&&it.r>state.Q.density)||(it.pri&&Math.abs(it.x)>28&&state.tierName==='low'))continue;
  if(Math.abs(it.s-end)<45&&Math.abs(it.x)<45)continue;                       // factory yard
  if(Math.abs(it.x)>13&&it.p!=='grass'&&it.p!=='bush'&&state.markSpots.some(f=>Math.abs(it.s-f*end)<24))continue; // landmark plots
  const near=!p.far||(z>-state.Q.lod&&z<60),key=it.p+(near?':near':':far'),i=n[key]|0;if(i>=p.cap)continue;n[key]=i+1;
  state.dummy.position.set(it.x,0,-(it.s-state.stream.origin));state.dummy.rotation.set(0,it.ry,0);state.dummy.scale.setScalar(it.sc);state.dummy.updateMatrix();for(const m of p[near?'near':'far'])m.setMatrixAt(i,state.dummy.matrix)}
 state.stream.count=0;for(const [name,p] of Object.entries(state.protos))for(const level of ['near','far'])if(p[level])for(const m of p[level]){m.count=n[name+':'+level]|0;m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;state.stream.count+=m.count}}
export function updateStream(S,v,all){const cur=Math.floor(S/state.CH),ahead=state.Q.ahead+(v>60?1:0),lo=cur-1,hi=cur+ahead;let changed=false;
 for(const k of state.chunks.keys())if(k<lo||k>hi){state.chunks.delete(k);changed=true}
 state.buildQueue.length=0;for(let k=cur;k<=hi;k++)if(k>=0&&!state.chunks.has(k))state.buildQueue.push(k);if(lo>=0&&!state.chunks.has(lo))state.buildQueue.push(lo);
 while(state.buildQueue.length){const k=state.buildQueue.shift();state.chunks.set(k,buildChunk(k));changed=true;if(!all)break}
 const key=state.tierName+'|'+Math.round(state.goal*100);
 if(changed||Math.abs(S-state.stream.at)>14||key!==state.stream.key){state.stream.key=key;fillInstances(S)}
 state.world.position.z=5+S-state.stream.origin}

export function bootPrototypes() {
state.atlas=canvasTex(1024,1024,g=>{const cell=(i,draw)=>{g.save();g.translate(i%4*256,(i/4|0)*256);g.beginPath();g.rect(0,0,256,256);g.clip();draw();g.restore()};
 const rect=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)},dirt=()=>{for(let i=0;i<900;i++)rect(Math.random()<.5?'#00000018':'#ffffff18',Math.random()*256,Math.random()*256,3,4);const gr=g.createLinearGradient(0,190,0,256);gr.addColorStop(0,'rgba(120,80,50,0)');gr.addColorStop(1,'rgba(120,80,50,.55)');g.fillStyle=gr;g.fillRect(0,190,256,66)};
 const bricks=()=>{rect('#bfa98e',0,0,256,256);for(let y=0;y<256;y+=14)for(let x=-30;x<256;x+=32)rect(['#98482f','#a65a3d','#864030','#ab654a'][Math.random()*4|0],x+(y%28?15:0),y,29,11)};
 const door=(x,c)=>{rect('#3d3128',x-5,104,66,152);const gg=g.createLinearGradient(0,110,0,256);gg.addColorStop(0,'#0c0907');gg.addColorStop(1,'#241a12');g.fillStyle=gg;g.fillRect(x,110,56,146)};
 const win=x=>{rect('#4a3a2c',x-4,112,54,62);rect('#1c2a30',x,116,46,54);g.fillStyle='#8a7a62';for(let i=1;i<5;i++)g.fillRect(x+i*9,116,3,54);rect('#6a5a46',x-6,172,58,6)};
 cell(0,()=>rect('#ffffff',0,0,256,256));
 cell(1,()=>{bricks();door(100,'#4a6b7a');win(24);win(186);dirt()});
 ['#e8e2d2','#d7a3ac','#e3bf5c','#9dbdd3'].forEach((c,k)=>cell(2+k,()=>{rect(c,0,0,256,256);rect('#00000022',0,0,256,16);rect('#8a6a55',0,232,256,24);door(100,['#2f6f8f','#7a3b2e','#2e6b47','#8a5a2a'][k]);win(26);win(184);dirt()}));
 [['GROCERY STORE','#8c1d18','#ffd34d'],['MEDICAL HALL','#f2f2f2','#c4161c'],['MOBILE RECHARGE','#c4161c','#fff'],['TEA & SNACKS','#1d6b45','#fff'],['CYCLE REPAIR','#1f5fa8','#fff'],['PUNCTURE SHOP','#e0a41c','#222']].forEach(([n,bg,ink],k)=>cell(6+k,()=>{rect('#d6ccba',0,0,256,256);rect(bg,6,22,244,66);g.fillStyle=ink;g.font='bold 32px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(n,128,57,232);rect('#2a231c',16,104,224,152);
   for(const y of [140,178,216]){rect('#6b5038',20,y,216,5);for(let i=0;i<12;i++)rect(['#e5b23c','#d9534f','#4a90d9','#7bc67b','#eee','#c77bd0'][Math.random()*6|0],24+i*18,y-22-Math.random()*6,13,24+Math.random()*4)}rect('#7a6248',16,226,224,30);dirt()}));
 cell(12,()=>{rect('#8e4129',0,0,256,256);for(let y=0;y<256;y+=22)for(let x=0;x<256;x+=20)rect(['#a9502f','#7c3824','#b86040','#944630'][Math.random()*4|0],x+2,y+2,16,19)});
 cell(13,()=>{rect('#c4a65c',0,0,256,256);for(let i=0;i<2600;i++)rect(['#d9bd72','#a08444','#e8cf8a','#b39652'][i%4],Math.random()*256,Math.random()*256,2,14)});
 cell(14,()=>{bricks();dirt()});
 cell(15,()=>{rect('#c9b48f',0,0,256,256);for(let y=20;y<256;y+=40)rect('#00000022',0,y,256,3);dirt()})});
state.kitMat=new THREE.MeshLambertMaterial({map:state.atlas,vertexColors:true});
state.waterMat=new THREE.MeshStandardMaterial({color:0x4d6f6a,roughness:.08,metalness:.6});
state.leafTex=canvasTex(512,512,g=>{const leaf=(x,y,l,w,a,c)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle=c;g.beginPath();g.ellipse(0,0,l,w,0,0,7);g.fill();g.restore()},greens=['#2f5a24','#3f7030','#56873a','#6d9c45','#365f29'];
 for(let i=0;i<520;i++){const a=Math.random()*7,r=Math.sqrt(Math.random())*108;leaf(128+Math.cos(a)*r,128+Math.sin(a)*r,13,5,Math.random()*7,greens[Math.random()*5|0])}
 g.strokeStyle='#5d7a2c';g.lineWidth=6;g.beginPath();g.moveTo(258,128);g.lineTo(506,128);g.stroke();for(let x=270;x<500;x+=9){const l=56*Math.sin((x-256)/256*Math.PI)+8;for(const d of [-1,1])leaf(x+10,128+d*l*.55,l*.62,4,d*1.05,greens[Math.random()*4|0])}
 for(let i=0;i<150;i++){const x=20+Math.random()*216,h=60+Math.random()*190;g.strokeStyle=['#5f7d2e','#7e9a3c','#99a04c','#4c6a28'][i%4];g.lineWidth=4;g.beginPath();g.moveTo(x,512);g.quadraticCurveTo(x,512-h*.6,x+(Math.random()-.5)*90,512-h);g.stroke()}});
state.leafMat=new THREE.MeshLambertMaterial({map:state.leafTex,alphaTest:.45,vertexColors:true,emissive:0x0d1607});
state.WHITE=[0,.0,.0];
state.LEAF=[0,.5,.5,1];
state.FROND=[.5,.5,1,1];
state.GRASS=[0,0,.5,.5];
state.protos={};
state.seed=7;
tree_('neem',220,3.8,.45,6,3.2,2.3,46,2.4,0xffffff);
tree_('mango',160,3,.55,5,3,2.6,44,2.5,0xbfd8a8);
tree_('banyan',24,4.6,1.2,7.4,5.4,2.6,80,3,0xcfe0b0,t=>{for(let i=0;i<9;i++)PC(t,.07,.09,5.2,4,Math.cos(i*.7)*R(1.5,3.4),2.6,Math.sin(i*.7)*R(1.5,3.4),0x7a6248)});
{const t=[],f=[],ft=[],ff=[];PC(t,.22,.36,8,7,0,4,0,0x8a735a);for(let i=0;i<11;i++){const a=i*.571;card(f,4.6,1.7,[Math.cos(a)*1.9,8-(i%3)*.3,Math.sin(a)*1.9],[-Math.PI/2,0,0],state.FROND,0xffffff,[0,7,0]);const q=f[f.length-1],P=q.attributes.position.array;
  for(let k=0;k<P.length;k+=3){const x=P[k]-Math.cos(a)*1.9,z=P[k+2]-Math.sin(a)*1.9,ca=Math.cos(a),sa=Math.sin(a);P[k]=ca*1.9+x*ca-z*sa;P[k+2]=sa*1.9+x*sa+z*ca;P[k+1]-=Math.max(0,Math.hypot(P[k],P[k+2])-2)*.45}}
 PC(ft,.22,.36,8,5,0,4,0,0x8a735a);for(let i=0;i<4;i++)card(ff,5,2.4,[0,8,0],[-1.2,i*.8,0],state.FROND,0xffffff,[0,7,0]);proto('palm',60,[[t,state.kitMat,true],[f,state.leafMat,true]],[[ft,state.kitMat],[ff,state.leafMat]])}
{const f=[],ff=[];crown(f,9,1.5,[0,.8,0],1.1,.6,0xd8e8c0);card(ff,2.6,1.6,[0,.7,0],[0,0,0],state.LEAF,0xd8e8c0,[0,.5,0]);card(ff,2.6,1.6,[0,.7,0],[0,1.57,0],state.LEAF,0xd8e8c0,[0,.5,0]);proto('bush',420,[[f,state.leafMat]],[[ff,state.leafMat]],{range:200})}
{const a=[];for(const tint of [0x5c7c2c,0x7d9440,0x99954c]){const P=[],N=[];for(let i=0;i<6;i++){const x=R(-.6,.6),z=R(-.6,.6),h=R(.35,.85),an=R(0,6.3),dx=Math.cos(an)*.06,dz=Math.sin(an)*.06,tx=x+R(-.25,.25),tz=z+R(-.25,.25);
  P.push(x-dx,0,z-dz,x+dx,0,z+dz,tx,h,tz, x+dx,0,z+dz,x-dx,0,z-dz,tx,h,tz);for(let k=0;k<6;k++)N.push(0,1,0)}a.push(rawGeo(P,N,tint))}proto('grass',650,[[a,state.kitMat]],null,{range:100})}
house('h0',1,'tile');
house('h1',2,'flat');
house('h2',3,'tile');
house('h3',4,'flat');
house('h4',5,'tile');
house('h5',15,'thatch');
}

export function bootOpenHouses() {
ehouse('e0',1,'tile');
ehouse('e1',2,'flat');
ehouse('e2',3,'tile');
ehouse('e3',4,'flat');
ehouse('e4',5,'tile');
ehouse('e5',15,'thatch');
for(let k=0;k<6;k++){const a=[],f=[];PB(a,4,3.3,5.4,0,1.65,0,0xcfc5b2,6+k,[0]);PB(a,4.4,.25,5.8,0,3.42,0,0x9a8f80);PB(a,1.8,.08,5.6,2.8,2.85,0,[0x1f5fc4,0x1c8a5a,0x8b929a,0xc4411c,0x8b929a,0x2b6cb0][k],0,null,-.22);for(const z of [-2.6,2.6])PB(a,.1,2.7,.1,3.6,1.35,z,0x5f4632);PB(a,.7,.12,2.6,3.3,.65,1,0x6b5038);for(const z of [0,2])PB(a,.55,.6,.1,3.3,.3,z,0x4a3828);
 PB(f,4,3.3,5.4,0,1.65,0,0xcfc5b2,6+k,[0]);proto('s'+k,14,[[a,state.kitMat,true]],[[f,state.kitMat]])}
{const a=[];PC(a,.14,.2,11,6,0,5.5,0,0x8a8278);PB(a,2.4,.16,.18,0,10.6,0,0x3a332c);PB(a,1.6,.14,.14,0,9.8,0,0x3a332c);for(const x of [-1,-.2,1])PC(a,.08,.08,.24,5,x,10.82,0,0x6a8a9a);proto('pole',40,[[a,state.kitMat,true]])}
{const a=[];PB(a,.7,.8,.35,0,.4,0,0xf2efe6);PC(a,.35,.35,.35,10,0,.8,0,0xf2b31c,0,Math.PI/2);proto('stone',20,[[a,state.kitMat]],null,{range:140})}
{const a=[];PC(a,.05,.07,6,5,0,3,0,0xb89a5c);PB(a,.04,1.3,.9,0,5.3,.48,0xd6141c);proto('flag',14,[[a,state.kitMat]])}
{const a=[];PC(a,.2,2,2.4,10,0,1.2,0,0xd9b765,13);PC(a,1.7,1.9,.7,10,0,.35,0,0xc9a756,13);PC(a,.06,.06,1,4,0,2.8,0,0x6b5038);proto('hay',40,[[a,state.kitMat,true]])}
animal('cow',0xd9d2c4,0x8a7a60);
animal('buffalo',0x2a2624,0x55504a);
person('man',0xe9e6dc,0x4a4a52);
person('woman',0xc22b5a,0xc22b5a);
person('boy',0x2f6fb5,0x26304a);
{const a=[];const g=new THREE.CircleGeometry(7,22);g.rotateX(-Math.PI/2);g.translate(0,.06,0);a.push(paintGeo(g,0xffffff));const rim=[];const r=new THREE.RingGeometry(6.8,8.4,22);r.rotateX(-Math.PI/2);r.translate(0,.08,0);rim.push(paintGeo(r,0x8a6a46));proto('pond',8,[[a,state.waterMat],[rim,state.kitMat]])}
{const a=[];for(let z=-3;z<=3;z+=1.5)PB(a,.12,1.3,.12,0,.65,z,0x7a6248);for(const y of [.55,1.05])PB(a,.07,.09,6.2,0,y,0,0x8a7250);proto('fence',60,[[a,state.kitMat]],null,{range:140})}
{const a=[];PB(a,.5,1.9,7,0,.95,0,0xcdb9a0,14,[0,1]);PB(a,.65,.2,7.1,0,2,0,0xb9a892);proto('wall',30,[[a,state.kitMat,true]])}
{const a=[];PB(a,4,3,4,0,1.5,0,0xf1eadc);for(const [r,h,y,c] of [[2.4,1.4,3.7,0xf1eadc],[1.7,1.6,5,0xe0762a],[.95,1.8,6.5,0xf1eadc]])PC(a,r*.45,r,h,8,0,y,0,c);PC(a,.03,.03,2,4,0,8.2,0,0x333333);PB(a,.04,.6,1,0,8.9,.5,0xf07a1a);PB(a,.1,2,1.3,2.02,1,0,0x3a1d14);proto('temple',6,[[a,state.kitMat,true]])}
{const t=[],f=[],ff=[],ft=[];PC(t,.08,.34,11,7,0,5.5,0,0x55402e);
 for(let i=0;i<7;i++){const L=3.3-i*.38,y=2.4+i*1.35;for(let k=0;k<5;k++){card(f,L,L*.62,[L/2,0,0],[-Math.PI/2,0,0],state.FROND,0x86b090,[0,0,0]);const g=f[f.length-1];g.rotateZ(-.32);g.rotateY(k*1.257+i*.6);g.translate(0,y,0)}}
 card(f,1.6,1,[.6,0,0],[0,0,0],state.FROND,0x86b090,[0,0,0]);f[f.length-1].rotateZ(1.57);f[f.length-1].translate(0,10.8,0);
 PC(ft,.2,.3,3,4,0,1.5,0,0x55402e);PC(ff,0,2.9,5.5,6,0,4.6,0,0x27452c);PC(ff,0,2,5,6,0,8.2,0,0x2e5233);
 proto('pine',180,[[t,state.kitMat,true],[f,state.leafMat,true]],[[ft,state.kitMat],[ff,state.kitMat]])}
{const a=[];lump(a,1.4,.55,0x6d6a63,0x55682f,.7);proto('rock',90,[[a,state.kitMat,true]],null,{range:200})}
// Hills: generated from the SAME formula the collision uses (terrain.js), so what you see is what you stand on.
{const D=hillMeshData(),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(D.pos,3));g.setAttribute('normal',new THREE.BufferAttribute(D.nrm,3));g.setAttribute('uv',new THREE.BufferAttribute(D.uv,2));g.setAttribute('color',new THREE.BufferAttribute(D.col,3));
 proto('mound',200,[[[g],state.kitMat]])}
{const a=[];PC(a,.32,.38,4,8,0,.34,0,0x5e452f,0,Math.PI/2);for(const z of [-2.01,2.01])PC(a,.24,.24,.03,8,0,.34,z,0xc4a070,0,Math.PI/2);PC(a,.07,.11,.9,5,.3,.7,.6,0x5e452f,0,0,-.8);proto('log',50,[[a,state.kitMat,true]],null,{range:160})}
{const a=[];for(const [x,z,c] of [[0,0,0x7a3b24],[.75,.2,0x2f4f5c]]){PC(a,.34,.34,1,10,x,.5,z,c);for(const y of [.25,.75])PC(a,.36,.36,.06,10,x,y,z,0x3a2a22)}proto('barrel',30,[[a,state.kitMat,true]],null,{range:130})}
{const a=[];PB(a,.16,.9,.16,0,.45,0,0xe8e4d8);PB(a,.18,.18,.18,0,.86,0,0xc4241c);proto('post',90,[[a,state.kitMat]],null,{range:150})}
// Premium open-world set dressing: wrecks, broken infrastructure and abandoned-village debris.
{const a=[];PB(a,4.8,.72,2.15,0,.82,0,0x343638);PB(a,2.55,1.05,1.82,-.25,1.63,0,0x4a4d4c);PB(a,1.8,.68,.12,-.25,1.7,-.94,0x18272b);PB(a,1.8,.68,.12,-.25,1.7,.94,0x18272b);PB(a,.72,.12,2.2,1.95,1.05,0,0x5b241c);for(const x of [-1.55,1.45])for(const z of [-1.02,1.02]){PC(a,.48,.48,.28,10,x,.48,z,0x17191b,0,Math.PI/2);PC(a,.23,.23,.3,10,x,.48,z,0x77736a,0,Math.PI/2)}PB(a,1.2,.12,1.8,-.1,2.22,0,0x25292b);proto('wreck',18,[[a,state.kitMat,true]],null,{range:175})}
{const a=[];PB(a,5,.9,.65,0,.45,0,0x8a8980);PB(a,4.2,.12,.72,0,.95,0,0xb6b1a3);for(let x=-1.8;x<=1.81;x+=.9)PB(a,.35,.9,.68,x,.45,0,(Math.round(x*10)%2)?0xc33b2c:0xe5dfca);proto('barrier',45,[[a,state.kitMat,true]],null,{range:150})}
{const a=[];PC(a,.13,.16,8.5,8,0,4.25,0,0x4a4134);PC(a,.19,.22,.35,8,0,8.35,0,0x393b3c);PB(a,1.5,.12,.16,.65,8.15,0,0x4a4134);PB(a,.8,.1,.55,1.2,8.05,0,0x5a5041);PB(a,.38,.18,.48,1.2,7.95,0,0xffd69a);proto('lamp',30,[[a,state.kitMat]],null,{range:190})}
{const a=[];PC(a,.16,.18,10,8,0,5,0,0x584b39);PB(a,3.2,.18,.22,0,9.7,0,0x554a3b);for(const x of [-1.1,0,1.1]){PC(a,.09,.11,.45,6,x,9.95,0,0x77715f);PC(a,.025,.03,1.1,5,x,9.6,0,0x333b3b)}proto('power',24,[[a,state.kitMat,true]],null,{range:210})}
{const a=[];for(let i=0;i<7;i++){const x=(i%3-1)*.7,z=(i/3|0)*.55;const g=new THREE.IcosahedronGeometry(.45+((i*7)%4)*.12,0);g.scale(1.1,.7,.9);g.rotateY(i*.73);g.translate(x,.22,z);a.push(paintGeo(g,[0x77756c,0x625f58,0x9a9282,0x514f4b][i%4]))}proto('rubble',90,[[a,state.kitMat,true]],null,{range:150})}
{const a=[];PC(a,.34,.42,5.5,7,0,2.75,0,0x514538);for(const x of [-1,1]){PC(a,.13,.16,2.5,5,x,4.3,0,0x514538,0,0,x*.55);PC(a,.1,.12,2.1,5,x*1.35,5.1,0,0x514538,0,0,-x*.8)}proto('dead',42,[[a,state.kitMat,true]],null,{range:180})}
{const a=[];PB(a,5,.25,6,0,.15,0,0x77756e);PB(a,.25,3.2,6,-2.35,1.7,0,0x6e6b63);PB(a,.25,2.2,6,2.35,1.2,0,0x77736a);PB(a,5,.25,1.2,0,3.3,-2.4,0x625d54);PB(a,2.8,.2,1.4,-1.2,3.6,.2,0x514d46);PB(a,.8,1.8,.18,1.8,1,3.05,0x292b2b);proto('ruin',16,[[a,state.kitMat,true]],null,{range:180})}
}

export function bootStreaming() {
state.CH=112;
state.WORLD=10000;
state.world=new THREE.Group();
state.chunks=new Map();
state.buildQueue=[];
state.scene.add(state.world);
for(const [name,p] of Object.entries(state.protos))for(const level of ['near','far'])if(p[level])p[level]=p[level].map(({geo,mat,solid})=>{const m=new THREE.InstancedMesh(geo,mat,p.cap);m.count=0;m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(p.cap*3).fill(1),3);m.frustumCulled=false;m.castShadow=!!solid;m.receiveShadow=mat===state.kitMat;m.visible=false;state.world.add(m);return m});
state.dummy=new THREE.Object3D();
state.stream={origin:0,at:-1e9,key:'',count:0};
}
