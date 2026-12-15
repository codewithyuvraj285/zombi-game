import { state } from './state.js';
import { VEH_SCALE, CAR_K } from './models.js';

export function houseHit(it,x,z,pad){const dx=x-it.x,dz=z-it.z,s=it.sc;if(dx*dx+dz*dz>(6.5*s+pad)**2)return false;const c=Math.cos(it.ry),n=Math.sin(it.ry),lx=(dx*c-dz*n)/s,lz=(dx*n+dz*c)/s,p=pad/s;
 for(const r of state.HW)if(lx>r[0]-p&&lx<r[1]+p&&lz>r[2]-p&&lz<r[3]+p)return true;return false}
export function openHit(x,z,pad){if(state.inDungeon)return state.dungeonBlocked?state.dungeonBlocked(x,z,pad):false;for(const c of state.ochunks.values()){if(Math.abs(x-c.i*state.OC-32)>48||Math.abs(z-c.j*state.OC-32)>48)continue;
  for(const it of c.items){if(it.p.length===2&&it.p[0]==='e'){if(houseHit(it,x,z,pad))return true;continue}const r=/^[hs]\d/.test(it.p)?3.4:state.SOLID[it.p];const inArmory=false;if(r&&!inArmory&&!(it.p==='rock'&&it.sc<.7)&&Math.hypot(x-it.x,z-it.z)<r*it.sc+pad)return true}}
 return false}
// The garage walls are solid while the level-start garage is active (so a vehicle can only leave through the shutter opening)
function garageHit(x,z,pad){const g=state.garage,a=g.rotation.y,c=Math.cos(a),s=Math.sin(a),dx=x-g.position.x,dz=z-g.position.z,lx=dx*c-dz*s,lz=dx*s+dz*c;
 if(lz>-19.5-pad&&(lx<-19.5+pad||lx>19.5-pad))return true;      // side walls
 if(lz>30.5-pad)return true;                                    // back wall
 if(lz<-18.5+pad&&lz>-19.5-pad&&Math.abs(lx)>12-pad)return true; // front wall either side of the shutter opening
 return false}
export function blocked(x,z,pad,self){if(state.inDungeon)return state.dungeonBlocked?state.dungeonBlocked(x,z,pad):false;if(openHit(x,z,pad))return true;if(state.gi&&state.garage&&garageHit(x,z,pad))return true;
 if(state.rpgBlockers)for(const b of state.rpgBlockers)if(b(x,z,pad))return true;
 for(const [v,[ds,r]] of state.HULL)if(v!==self){const a=v.userData.yaw||0;for(const d of ds)if(Math.hypot(x-v.position.x+Math.sin(a)*d,z-v.position.z+Math.cos(a)*d)<r+pad)return true}
 return false}
export const focus=()=>state.foot?state.man.position:state.ride.position;
// Find the nearest actual vehicle hull segment. The previous r*3.5 approximation
// made the enter/exit prompt appear many metres away from long vehicles.
export const nearRide=()=>{let best=null,bd=1e9;const p=state.man.position;for(const [v,[ds,r]] of state.HULL){if(!v.visible&&v!==state.player)continue;const a=v.userData.yaw||0;for(const d of ds){const x=v.position.x-Math.sin(a)*d,z=v.position.z-Math.cos(a)*d,q=Math.hypot(p.x-x,p.z-z)-r;if(q<bd){bd=q;best=v}}}return bd<1.5?best:null};

export function bootHouseColliders() {
state.HW=[[-2.5,-2.2,-3.2,3.2],[-2.5,2.5,-3.2,-2.9],[-2.5,2.5,2.9,3.2],[2.2,2.5,-3.2,-1],[2.2,2.5,1,3.2]];
}

export function bootOpenColliders() {
state.SOLID={neem:.8,mango:.8,banyan:2,palm:.6,pine:.6,rock:1.1,temple:3,pond:7,wall:1.6,barrel:.8,pole:.3,hay:1.8,wreck:2.35,barrier:2.7,lamp:.35,power:.4,rubble:1.05,dead:.65,ruin:3.6};
}

export function bootVehicleHulls() {
const K=VEH_SCALE,A=[[4*K,0,-4*K],2*K],G=[[2.6*K,-2.6*K],1.8*K],a=state.CFG.veh==='army';
state.HULL=new Map([[state.player,a?A:G],[state.car,[[2.2*CAR_K,-2.2*CAR_K],1.7*CAR_K]],[state.alt,a?G:A]]);
}
