import * as THREE from 'three';
import { state } from './state.js';
import { mergeGeo, paintGeo } from './world.js';

export const gB=(w,h,d,x,y,z,c,rx)=>{const g=new THREE.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);g.translate(x,y,z);return paintGeo(g,c)};
export const gC=(r1,r2,len,x,y,z,c,seg=10)=>{const g=new THREE.CylinderGeometry(r1,r2,len,seg);g.rotateX(Math.PI/2);g.translate(x,y,z);return paintGeo(g,c)};
export function wGeo(parts,grip){const g=mergeGeo(parts);g.translate(-grip[0],-grip[1],-grip[2]);g.computeBoundingSphere();return g}
export function arParts(handLen,barrelEnd,stockKind){const L=[],hz=.08+handLen/2;
 L.push(gB(.042,.052,.30,0,.06,.0,0x23262b),gB(.016,.02,.05,.027,.066,.02,0x15171a),gB(.04,.07,.2,0,.0,-.02,0x1d2024),
  gB(.03,.15,.065,0,-.105,.03,0x16181b,-.12),gB(.032,.105,.05,0,-.065,-.095,0x1b1c1e,.32),gB(.008,.02,.08,0,-.035,.04,0x15171a),gB(.008,.026,.008,0,-.02,.0,0x15171a),
  gB(.052,.056,handLen,0,.06,hz,0x2a2d32),gB(.02,.008,.3+handLen+.1,0,.092,(.3+handLen+.1)/2-.16,0x15171a));
 for(let k=0;k<4;k++){const z=.12+k*(handLen-.08)/3;L.push(gB(.0545,.011,.035,0,.06,z,0x0b0c0e))}
 L.push(gC(.009,.009,.14,0,.06,.08+handLen+.03,0x111214,8),gC(.014,.014,.07,0,.06,barrelEnd,0x0d0d0e,8),gB(.008,.04,.01,0,.12,.08+handLen-.03,0x15171a),gB(.012,.035,.012,0,.115,-.1,0x15171a));
 if(stockKind==='rifle')L.push(gC(.016,.016,.2,0,.055,-.22,0x16181b),gB(.05,.085,.16,0,.04,-.27,0x2a2c2f),gB(.052,.09,.02,0,.04,-.355,0x0d0d0e));
 else L.push(gC(.015,.015,.14,0,.055,-.19,0x16181b),gB(.032,.09,.15,0,.045,-.235,0x1f2225),gB(.034,.03,.15,0,.095,-.235,0x15171a),gB(.034,.02,.15,0,-.0,-.235,0x15171a));
 return L}

export function bootWeaponModels() {
state.__cr=0;
state.fxRoot=new THREE.Group();
state.scene.add(state.fxRoot);
state.lootCrate.visible=false;
state.V3=THREE.Vector3;
state.WG={};
{ // 9mm pistol
 state.WG.pistol=wGeo([gB(.032,.034,.19,0,.062,.03,0x1c1e22),gB(.02,.008,.19,0,.082,.03,0x0d0e10),gB(.03,.026,.15,0,.032,.01,0x2a2d31),
  gB(.03,.11,.046,0,-.035,-.045,0x2a2d31,.2),gB(.034,.014,.06,0,-.095,-.062,0x131416,.2),gC(.009,.009,.03,0,.064,.135,0x0b0b0c,8),
  gB(.007,.006,.06,0,.0,.06,0x1a1b1d),gB(.007,.026,.006,0,.012,.092,0x1a1b1d),gB(.008,.02,.006,0,.014,.05,0x3a3a3a,.3),
  gB(.012,.012,.012,0,.094,-.055,0x0b0b0b),gB(.006,.01,.01,0,.092,.115,0x0b0b0b)],[0,-.03,-.045]);
}
state.WG.deagle=state.WG.pistol; // third-person model reuses the pistol shape (the real 3D Desert Eagle is used in CLOSE view)
state.WG.rifle=wGeo(arParts(.34,.575,'rifle'),[0,-.065,-.095]);
state.WG.pdw=wGeo(arParts(.2,.385,'pdw'),[0,-.065,-.095]);
{ // curved red/black knife (own design)
 const R=[[0,-.03],[.06,-.052],[.10,-.05],[.115,-.034],[.135,-.058],[.19,-.06],[.205,-.043],[.225,-.063],[.28,-.053],[.33,-.03],[.40,.035],[.30,.014],[.2,.012],[.1,.016],[0,.022]];
 const mk=(pts,depth,color)=>{const s=new THREE.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false});g.rotateY(-Math.PI/2);g.translate(depth/2,0,0);return paintGeo(g,color)};
 const cx=.2,cy=-.015,inner=R.map(p=>[cx+(p[0]-cx)*.72,cy+(p[1]-cy)*.5]);
 const L=[mk(R,.008,0xd7261e),mk(inner,.0105,0x111114),gC(.016,.014,.14,0,0,-.075,0x8f9396,10),gB(.014,.05,.03,0,.022,-.15,0x7a1c1c,.35),gB(.05,.014,.024,0,-.004,-.004,0x7a1c1c),gB(.024,.06,.03,0,.0,.012,0x7a1c1c)];
 for(let i=0;i<5;i++)L.push(gC(.0168,.0168,.004,0,0,-.03-i*.022,0x2a2a2d));
 state.WG.knife=wGeo(L,[0,0,-.075])}
state.WG.ammo=wGeo([gB(.26,.14,.18,0,0,0,0x4b5a2c),gB(.27,.03,.19,0,.055,0,0x2e381c),gB(.05,.03,.03,0,.07,.0,0x1f2614),gB(.12,.06,.004,0,.0,.092,0xd6b34a),gB(.22,.01,.004,0,-.05,.092,0x2e381c)],[0,0,0]);
state.gunMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.25});
state.WS={
 pistol:{name:'9MM PISTOL',grip:[0,-.03,-.045],key:1,mag:15,dmg:45,cd:.24,range:75,auto:false,give:30,box:30,max:150,kick:.8,rel:1.1,muz:[0,.064,.15],sup:[.032,-.02,-.02],hold:[-.09,1.40,.36]},
 pdw:{name:'COMPACT PDW',grip:[0,-.065,-.095],key:2,mag:30,dmg:34,cd:.085,range:90,auto:true,give:60,box:60,max:240,kick:.55,rel:1.5,muz:[0,.06,.43],sup:[0,.075,.2],hold:[-.12,1.36,.24]},
 rifle:{name:'ASSAULT RIFLE',grip:[0,-.065,-.095],key:3,mag:30,dmg:55,cd:.12,range:130,auto:true,give:60,box:60,max:240,kick:.8,rel:1.8,muz:[0,.06,.67],sup:[0,.075,.22],hold:[-.15,1.36,.235]},
 deagle:{name:'DESERT EAGLE',grip:[0,-.03,-.045],key:4,mag:7,dmg:95,cd:.42,range:95,auto:false,give:21,box:21,max:84,kick:1.7,rel:1.7,muz:[0,.064,.15],sup:[.032,-.02,-.02],hold:[-.09,1.40,.36]},
 knife:{name:'RED FANG KNIFE',key:5,melee:true,dmg:60,cd:.5,range:4.2,hold:[-.2,1.18,.3]}
};
state.ORDER=['pistol','pdw','rifle','deagle','knife'];
state.inv={pistol:null,pdw:null,rifle:null,deagle:null,knife:null};
state.cur=null;
state.reloadT=0;
state.recoil=0;
state.fireCd=0;
state.meleeCd=0;
state.meleeT=0;
state.firing=false;
state.kills=0;
state.pts=0;
state.flashT=0;
state.bobT=0;
state.hitT=0;
state.spread=10;
state.taken=new Set();
}
