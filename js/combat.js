import { KINDS, died, rewardKill, alertNear, noiseShot } from './zombieAI.js';
import { damageNumber } from './combatfx.js';
import { state } from './state.js';
import { $ } from './controls.js';
import { puff, tracer } from './effects.js';
import { showVitals } from './health.js';
import { feed, hudAmmo, hudTally } from './hud.js';
import { openHit, rayHit } from './physics.js';
import { heightAt } from './terrain.js';
import { fpsOn, fpsMuzzle, fpsShot, fpsReload, fpsEquip } from './fps.js';
import { zCount } from './zombieAI.js';

export function equip(t){if(!t||(!state.inv[t]&&t!==null)){return}if(state.cur===t)return;state.cur=t;state.reloadT=0;state.heldMesh.geometry=state.WG[t];const w=state.WS[t];hudAmmo();state.sfx.pick();fpsEquip()}
export function cycle(dir){const have=state.ORDER.filter(k=>state.inv[k]);if(!have.length)return;let i=have.indexOf(state.cur);i=(i+dir+have.length)%have.length;equip(have[i])}
export function startReload(){const w=state.cur&&state.WS[state.cur],g=state.cur&&state.inv[state.cur];if(!w||w.melee||state.reloadT>0||g.res<=0||g.mag>=w.mag)return;state.reloadT=w.rel;state.sfx.reload();fpsReload();hudAmmo()}
export function finishReload(){const w=state.WS[state.cur],g=state.inv[state.cur];if(!w||!g)return;const n=Math.min(w.mag-g.mag,g.res);g.mag+=n;g.res-=n;hudAmmo()}
export function rayBlock(x0,z0,x1,z1){return rayHit(x0,z0,x1,z1,.05)} // 12 cm sampling inside each solid: thin walls stop bullets
export function healReward(n){const before=state.hp;state.hp=Math.min(100,state.hp+n);showVitals();const g=Math.round(state.hp-before);feed('+'+(g||0)+' HP','heal');state.sfx.heal()}
export function hitZombie(z,dmg,melee){const K=KINDS[z.kind]||KINDS.normal;let d=K.flat?1:dmg*(K.dm||1),crit=false;
 if(!K.flat&&Math.random()<.12){d*=2;crit=true} // 12% critical hit
 z.hp-=d;z.barT=4;z.hurtT=.35;if(z.state==='walk'){z.state='chase'}z.cool=Math.max(z.cool,.7);
 // stagger + knockback away from the player (bosses shrug both off)
 const p=state.man.position,dx=z.x-p.x,dz=z.z-p.z,q=Math.hypot(dx,dz)||1,kb=K.kb===undefined?1:K.kb;
 if(!K.boss){z.stag=Math.max(z.stag||0,(melee||crit?.45:.22)*Math.min(1,kb+.3));const m=(melee?9:4)*kb*(crit?1.5:1);z.kx=(z.kx||0)+dx/q*m;z.kz=(z.kz||0)+dz/q*m}
 if(K.fam==='z'||K.fam==='g')alertNear(z.x,z.z,16,K.fam); // nearby combat wakes the pack
 puff(z.x,2.2+heightAt(z.x,z.z),z.z,crit?0xffd24a:0x8a0f0f,melee?5:3);damageNumber(z.x,K.y*1.25,z.z,Math.max(1,Math.round(d)),crit);state.hitT=.16;$('hitm').className='on';
 if(z.hp<=0){z.state='down';z.down=0;z.cool=999;z.atk=0;z.pat=null;z.draw=0;died(z);rewardKill(z,true);if(!K.boss)healReward(melee?25:18);$('hitm').className='on kill';hudTally();return true}
 state.sfx.hit();return false}
export function shoot(){const w=state.WS[state.cur],g=state.inv[state.cur];state.camera.getWorldPosition(state.camPos);state.camera.getWorldDirection(state.camDir);
 state.man.rotation.y=Math.atan2(state.camDir.x,state.camDir.z);state.man.updateMatrixWorld(true);state.hold.updateMatrixWorld(true);
 const gr=w.grip||[0,0,0];state.mz.set(w.muz[0]-gr[0],w.muz[1]-gr[1],w.muz[2]-gr[2]);state.hold.localToWorld(state.mz);if(fpsOn())fpsMuzzle(state.mz); // CLOSE view: tracer leaves the 3D gun you see
 const f=state.man.position,toMan=Math.hypot(state.camPos.x-f.x,state.camPos.z-f.z);let best=null,bt=1e9;const n=zCount();
 for(let i=0;i<n;i++){const z=state.zombies[i];if(z.state==='down'||z.state==='gone')continue;const tx=z.x-state.camPos.x,ty=KINDS[z.kind].y-state.camPos.y,tz=z.z-state.camPos.z,t=tx*state.camDir.x+ty*state.camDir.y+tz*state.camDir.z;
  if(t<toMan*.8||t>w.range+toMan)continue;const perp=tx*tx+ty*ty+tz*tz-t*t,r=1.15*KINDS[z.kind].r+t*.022;if(perp<r*r&&t<bt){best=z;bt=t}}
 // RPG creatures (slimes) share the same aim assist and ray hit.
 for(const s of (state.rpgTargets||[])){if(!s.alive)continue;const tx=s.x-state.camPos.x,ty=(s.y||1.1)-state.camPos.y,tz=s.z-state.camPos.z,t=tx*state.camDir.x+ty*state.camDir.y+tz*state.camDir.z;
  if(t<toMan*.6||t>w.range+toMan)continue;const perp=tx*tx+ty*ty+tz*tz-t*t,r=(s.r||1.05)+t*.022;if(perp<r*r&&t<bt){best=s;bt=t}}
 let reach=w.range;if(best)reach=bt;state.endP.copy(state.camPos).addScaledVector(state.camDir,Math.min(bt<1e8?bt:w.range+toMan,w.range+toMan));
 const bl=rayBlock(state.mz.x,state.mz.z,state.endP.x,state.endP.z);let hit=null;
 if(bl<1){state.endP.x=state.mz.x+(state.endP.x-state.mz.x)*bl;state.endP.z=state.mz.z+(state.endP.z-state.mz.z)*bl;puff(state.endP.x,Math.max(.4,state.endP.y),state.endP.z,0xcdbb92,2)}else hit=best;
 if(state.endP.y<.1)state.endP.y=.1;tracer(state.mz,state.endP);if(hit){if(typeof hit.hit==='function')hit.hit(w.dmg,false);else hitZombie(hit,w.dmg,false)}}
export function fire(){if(state.crawl||!state.cur||!state.openOn||!state.foot||state.paused||!state.running||state.gameOver)return;const w=state.WS[state.cur];if(w.melee){return stab()}
 if(state.fireCd>0||state.reloadT>0)return;const g=state.inv[state.cur];
 if(g.mag<=0){state.fireCd=.3;if(g.res>0)startReload();else{state.sfx.empty();feed('OUT OF AMMO · FIND MORE','warn')}return}
 g.mag--;noiseShot(state.man.position.x,state.man.position.z);state.fireCd=w.cd;state.recoil=Math.min(1.6,state.recoil+w.kick);state.flashT=.05;state.sfx[state.cur]();shoot();fpsShot();hudAmmo();if(g.mag<=0&&g.res>0){const cw=state.cur;setTimeout(()=>{if(state.cur===cw&&state.running&&!state.paused)startReload()},260)}}
export function stab(){if(state.crawl||!state.inv.knife||!state.openOn||!state.foot||state.paused||!state.running)return;if(state.cur!=='knife'){equip('knife')}if(state.meleeCd>0)return;const w=state.WS.knife;state.meleeCd=w.cd;state.meleeT=.34;state.sfx.knife();
 const p=state.man.position;let best=null,bd=w.range;for(let i=0;i<zCount();i++){const z=state.zombies[i];if(z.state==='down'||z.state==='gone')continue;const d=Math.hypot(z.x-p.x,z.z-p.z);
  if(d<bd){const fx=Math.sin(state.man.rotation.y),fz=Math.cos(state.man.rotation.y);if(((z.x-p.x)*fx+(z.z-p.z)*fz)/(d||1)>-.1||d<2.2){bd=d;best=z}}}
 for(const s of (state.rpgTargets||[])){if(!s.alive)continue;const d=Math.hypot(s.x-p.x,s.z-p.z);if(d<bd){const fx=Math.sin(state.man.rotation.y),fz=Math.cos(state.man.rotation.y);if(((s.x-p.x)*fx+(s.z-p.z)*fz)/(d||1)>-.1||d<2.2){bd=d;best=s}}}
 if(best){state.man.rotation.y=Math.atan2(best.x-p.x,best.z-p.z);setTimeout(()=>{if(!state.running||state.paused)return;if(typeof best.hit==='function')best.hit(w.dmg,true);else if(best.state!=='down'&&best.state!=='gone')hitZombie(best,w.dmg,true);state.sfx.stab()},110)}}

export function bootCombat() {
state.camPos=new state.V3();
state.camDir=new state.V3();
state.mz=new state.V3();
state.endP=new state.V3();
}
