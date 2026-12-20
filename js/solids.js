// Static collision shapes of the open world (pure functions: no three.js, unit-tested in tests/walls.test.mjs).
import { state } from './state.js';

export function houseHit(it,x,z,pad){const dx=x-it.x,dz=z-it.z,s=it.sc;if(dx*dx+dz*dz>(6.5*s+pad)**2)return false;const c=Math.cos(it.ry),n=Math.sin(it.ry),lx=(dx*c-dz*n)/s,lz=(dx*n+dz*c)/s,p=pad/s;
 for(const r of state.HW)if(lx>r[0]-p&&lx<r[1]+p&&lz>r[2]-p&&lz<r[3]+p)return true;return false}
// Real footprints of long / thin objects: oriented boxes [cx, cz, halfX, halfZ] in the item's own units (before scale).
// A circle around the centre let you walk through the ends of a 7 m wall, so these are boxes now.
const FOOT={
 wall:{reach:4,boxes:[[0,0,.25,3.5]]},
 barrier:{reach:3,boxes:[[0,0,2.5,.33]]},
 ruin:{reach:4.5,boxes:[[-2.35,0,.13,3],[2.35,0,.13,3],[1.8,3.05,.4,.1]]},   // two side walls + door slab, so you can walk inside
 temple:{reach:3,boxes:[[0,0,2,2]]},
 wreck:{reach:3,boxes:[[0,0,2.4,1.08]]},
 log:{reach:2.6,boxes:[[0,0,.4,2]]},
 fence:{reach:3.4,boxes:[[0,0,.12,3.1]]}
};
export const rounded=(px,pz,cx,cz,hx,hz,pad)=>{const ex=Math.max(Math.abs(px-cx)-hx,0),ez=Math.max(Math.abs(pz-cz)-hz,0);return ex*ex+ez*ez<=pad*pad};
function boxHit(it,F,x,z,pad){const s=it.sc,dx=x-it.x,dz=z-it.z;if(dx*dx+dz*dz>(F.reach*s+pad)**2)return false;
 if(it.co===undefined){it.co=Math.cos(it.ry);it.si=Math.sin(it.ry)}
 const lx=(dx*it.co-dz*it.si)/s,lz=(dx*it.si+dz*it.co)/s,p=pad/s;
 for(const b of F.boxes)if(rounded(lx,lz,b[0],b[1],b[2],b[3],p))return true;return false}
// bounding reach of an item for solid tests (0 = not solid); cached on the item
function reachOf(it){if(it.rr!==undefined)return it.rr;let r=0;
 if(it.p.length===2&&it.p[0]==='e')r=6.5*it.sc;else if(FOOT[it.p])r=FOOT[it.p].reach*it.sc;else{const c=/^[hs]\d/.test(it.p)?3.4:state.SOLID[it.p];if(c&&!(it.p==='rock'&&it.sc<.7))r=c*it.sc}
 return it.rr=r}
function itemHit(it,x,z,pad){if(it.p.length===2&&it.p[0]==='e')return houseHit(it,x,z,pad);
 const F=FOOT[it.p];if(F)return boxHit(it,F,x,z,pad);const r=reachOf(it);return r>0&&Math.hypot(x-it.x,z-it.z)<r+pad}
export function openHit(x,z,pad){if(state.inDungeon)return state.dungeonBlocked?state.dungeonBlocked(x,z,pad):false;for(const c of state.ochunks.values()){if(Math.abs(x-c.i*state.OC-32)>48||Math.abs(z-c.j*state.OC-32)>48)continue;
  for(const it of c.items)if(reachOf(it)>0&&itemHit(it,x,z,pad))return true}
 return false}
// First blocked point along a segment as a fraction 0..1 (1 = clear). Samples every 12 cm inside each solid's reach,
// so a bullet cannot slip through a 25 cm wall (the old test sampled every 1.1 m).
export function rayHit(x0,z0,x1,z1,pad=.05){const len=Math.hypot(x1-x0,z1-z0);if(len<1e-6)return 1;
 if(state.inDungeon){if(!state.dungeonBlocked)return 1;for(let t=.15;t<=len;t+=.15)if(state.dungeonBlocked(x0+(x1-x0)*t/len,z0+(z1-z0)*t/len,pad))return t/len;return 1}
 const ux=(x1-x0)/len,uz=(z1-z0)/len;let best=len;
 const bx0=Math.min(x0,x1)-20,bx1=Math.max(x0,x1)+20,bz0=Math.min(z0,z1)-20,bz1=Math.max(z0,z1)+20;
 for(const c of state.ochunks.values()){const cx=c.i*state.OC,cz=c.j*state.OC;if(cx>bx1||cx+state.OC<bx0||cz>bz1||cz+state.OC<bz0)continue;
  for(const it of c.items){const r=reachOf(it);if(!(r>0))continue;r2:{const R=r+pad,t0=(it.x-x0)*ux+(it.z-z0)*uz,tc=Math.max(0,Math.min(len,t0)),dx=x0+ux*tc-it.x,dz=z0+uz*tc-it.z;if(dx*dx+dz*dz>R*R)break r2;
    for(let t=Math.max(0,t0-R);t<=Math.min(best,t0+R);t+=.12)if(itemHit(it,x0+ux*t,z0+uz*t,pad)){if(t<best)best=t;break}}}}
 if(state.rpgBlockers)for(const b of state.rpgBlockers)for(let t=.4;t<best;t+=.4)if(b(x0+ux*t,z0+uz*t,pad)){best=t;break}
 return best/len}
