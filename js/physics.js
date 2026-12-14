import { state } from './state.js';

export function houseHit(it,x,z,pad){const dx=x-it.x,dz=z-it.z,s=it.sc;if(dx*dx+dz*dz>(6.5*s+pad)**2)return false;const c=Math.cos(it.ry),n=Math.sin(it.ry),lx=(dx*c-dz*n)/s,lz=(dx*n+dz*c)/s,p=pad/s;
 for(const r of state.HW)if(lx>r[0]-p&&lx<r[1]+p&&lz>r[2]-p&&lz<r[3]+p)return true;return false}
// flat-box colliders [minX,maxX,minZ,maxZ] in the prop's own space, so walls have no gaps at their ends
const BOX={wall:[-.3,.3,-3.55,3.55],fence:[-.12,.12,-3.1,3.1],h:[-2.75,4.15,-3.45,3.45],s:[-2.2,2.3,-2.9,2.9]};
function boxHit(it,b,x,z,pad){const dx=x-it.x,dz=z-it.z,s=it.sc||1,c=Math.cos(it.ry||0),n=Math.sin(it.ry||0),lx=(dx*c-dz*n)/s,lz=(dx*n+dz*c)/s,p=pad/s;return lx>b[0]-p&&lx<b[1]+p&&lz>b[2]-p&&lz<b[3]+p}
export function openHit(x,z,pad){for(const c of state.ochunks.values()){if(Math.abs(x-c.i*state.OC-32)>48||Math.abs(z-c.j*state.OC-32)>48)continue;
  for(const it of c.items){if(it.p.length===2&&it.p[0]==='e'){if(houseHit(it,x,z,pad))return true;continue}const b=BOX[/^[hs]\d/.test(it.p)?it.p[0]:it.p];if(b){if(boxHit(it,b,x,z,pad))return true;continue}const r=state.SOLID[it.p];const inArmory=false;if(r&&!inArmory&&!(it.p==='rock'&&it.sc<.7)&&Math.hypot(x-it.x,z-it.z)<r*it.sc+pad)return true}}
 return false}
export function blocked(x,z,pad,self){if(openHit(x,z,pad))return true;
 for(const [v,[ds,r]] of state.HULL)if(v!==self){const a=v.userData.yaw||0;for(const d of ds)if(Math.hypot(x-v.position.x+Math.sin(a)*d,z-v.position.z+Math.cos(a)*d)<r+pad)return true}
 return false}
export const focus=()=>state.foot?state.man.position:state.ride.position;
export const nearRide=()=>{let best=null,bd=1e9;for(const [v,[,r]] of state.HULL){if(!v.visible&&v!==state.player)continue;const d=Math.hypot(state.man.position.x-v.position.x,state.man.position.z-v.position.z)-r*3.5;if(d<bd){bd=d;best=v}}return bd<1.5?best:null};

export function bootHouseColliders() {
state.HW=[[-2.5,-2.2,-3.2,3.2],[-2.5,2.5,-3.2,-2.9],[-2.5,2.5,2.9,3.2],[2.2,2.5,-3.2,-1],[2.2,2.5,1,3.2]];
}

export function bootOpenColliders() {
state.SOLID={neem:.8,mango:.8,banyan:2,palm:.6,pine:.6,rock:1.1,temple:3,pond:7,wall:1.6,barrel:.8,pole:.3,hay:1.8};
}

export function bootVehicleHulls() {
const A=[[4,0,-4],2],G=[[2.6,-2.6],1.8],a=state.CFG.veh==='army';
state.HULL=new Map([[state.player,a?A:G],[state.car,[[1.4,-1.4],1.1]],[state.alt,a?G:A]]);
}
