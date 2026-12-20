import { garageStep } from './garageIntro.js';
import { icon } from './icons.js';
import { boardStep } from './drive.js';
import * as THREE from 'three';
import { state } from './state.js';
import { pose } from './animation.js';
import { $, release } from './controls.js';
import { showVitals, vitals } from './health.js';
import { combatTick, say } from './hud.js';
import { lootHouse, nearLoot } from './loot.js';
import { blocked, nearRide } from './physics.js';
import { openSeat } from './vehicles.js';
import { heightAt, slopeAlong } from './terrain.js';

export const nearDoor=()=>state.openOn?!!nearRide():Math.hypot(state.man.position.x-state.player.position.x-3.6,state.man.position.z-.4)<4.5;
export function ui(){document.body.classList.toggle('foot',state.foot&&!state.home);if(!state.foot||state.home)document.body.classList.remove('nearveh')}
export function startFoot(){state.foot=true;state.man.visible=true;state.man.position.set(6.5,0,3);state.man.rotation.y=-1.9;state.vy=state.orbit=state.jx=state.jy=0;state.vx=state.vz=state.speedNow=0;state.crawl=false;state.board=null;state.firing=false;const cb=$('crawl');cb&&cb.classList.remove('on');release();ui();say('Walk to the truck door')}
export function toggleSeat(){if(state.home||!state.running||state.paused)return;
 if(state.board)return;if(state.crawl)toggleCrawl();if(state.openOn)return openSeat();
 if(state.foot){if(!nearDoor())return;state.foot=false;state.man.visible=false;state.orbit=0;release();say('GO!')}
 else{if(Math.abs(state.speed)>3||state.intro<1.2)return;state.foot=true;state.speed=0;state.man.visible=true;state.man.position.set(state.player.position.x+4,0,.4);state.man.rotation.y=1.57;if(state.openOn){const ex=state.player.position.x+Math.cos(state.yaw)*4.5,ez=state.player.position.z-Math.sin(state.yaw)*4.5;state.man.position.set(ex,heightAt(ex,ez),ez)}state.grounded=true;state.orbit=0;release()}
 ui()}
export function walkStep(dt){if(state.board)return boardStep(dt);const go=state.running&&!state.paused&&state.foot;
 if(state.home){state.man.visible=false;return}
 const k=(a,b)=>state.held[a]||state.held[b]?1:0;let x=state.jx+k('d','arrowright')-k('a','arrowleft'),y=state.jy+k('s','arrowdown')-k('w','arrowup'),n=Math.hypot(x,y);
 if(n>1){x/=n;y/=n;n=1}const move=go&&n>.12,fast=move&&!state.crawl&&(state.runOn||state.held.shift||Math.hypot(state.jx,state.jy)>.95);
 if(state.running&&!state.paused)vitals(fast,dt);
 if(!go){state.vx=state.vz=0;state.speedNow=0}
 if(go){const gy0=heightAt(state.man.position.x,state.man.position.z);state.groundY=gy0;const tier=state.crawl?1.6:(fast&&state.held.shift?11:fast?8:4.5),cs=Math.cos(state.orbit),sn=Math.sin(state.orbit),ix=x*cs+y*sn,iz=-x*sn+y*cs,air=state.man.position.y>gy0+.02,
  // climbing a slope costs speed: 0.5 at ~45 degrees, never below 55%
  slopeK=move&&state.openOn&&!air?Math.max(.55,1-Math.max(0,slopeAlong(state.man.position.x,state.man.position.z,ix,iz))*.5):1;
  // Smooth acceleration / deceleration toward the wanted velocity (weaker air control, so jumps keep their momentum).
  // Tiers: walk 4.5, run 8 (run toggle / full stick), sprint 11 (Shift).
  {const vx0=state.vx||0,vz0=state.vz||0,tvx=move?ix*tier*slopeK:0,tvz=move?iz*tier*slopeK:0,ex=tvx-vx0,ez=tvz-vz0,len=Math.hypot(ex,ez),acc=air?12:(move?(Math.hypot(tvx,tvz)>=Math.hypot(vx0,vz0)?44:64):72),st=acc*dt;
   if(len<=st){state.vx=tvx;state.vz=tvz}else{state.vx=vx0+ex/len*st;state.vz=vz0+ez/len*st}}
  const px0=state.man.position.x,pz0=state.man.position.z;
  if(move||Math.hypot(state.vx,state.vz)>.05){const v=dt,dx=state.vx,dz=state.vz,p=state.man.position,indoors=state.garage.visible&&state.garage.position.z<1;
   let nx=THREE.MathUtils.clamp(p.x+dx*v,indoors?-18.5:-9,indoors?18.5:10),nz=THREE.MathUtils.clamp(p.z+dz*v,-16,27);
   const hit=(a,b)=>Math.abs(a-state.player.position.x)<2.9&&b>-2&&b<13;if(state.man.position.y<3){if(hit(nx,p.z))nx=p.x;if(hit(nx,nz))nz=p.z}
   {
     // Sweep the character capsule in every on-foot area (not only the streamed
     // open-world mode). This prevents tunnelling through thin walls at sprint speed.
     const tx=p.x+dx*v,tz=p.z+dz*v,dist=Math.hypot(tx-p.x,tz-p.z),steps=Math.max(1,Math.ceil(dist/.18));
     let sx=p.x,sz=p.z;
     for(let q=1;q<=steps;q++){
       const cx=p.x+(tx-p.x)*q/steps,cz=p.z+(tz-p.z)*q/steps;
       if(!blocked(cx,sz,.48,state.man))sx=cx;
       if(!blocked(sx,cz,.48,state.man))sz=cz;
     }
     nx=sx;nz=sz;
   }
   if(state.gi)garageStep(p,p.x+dx*v,p.z+dz*v);else{p.x=nx;p.z=nz}}
  // turn smoothly toward the direction of travel instead of snapping
  if(move){const a=Math.atan2(ix,iz),d=Math.atan2(Math.sin(a-state.man.rotation.y),Math.cos(a-state.man.rotation.y));state.man.rotation.y+=d*(1-Math.exp(-18*dt))}
  // the real (post-collision) velocity drives the animation, so a character pushed against a wall stands instead of running on the spot
  {const m=state.man.position,id=1/Math.max(dt,1e-4);state.vx=(m.x-px0)*id;state.vz=(m.z-pz0)*id;state.speedNow=Math.hypot(state.vx,state.vz);if(!move&&state.speedNow<.05){state.vx=state.vz=0;state.speedNow=0}}
  // Vertical: stand on the terrain. On the ground the body follows the surface up AND down a slope
  // (snaps within 0.6 m); in the air gravity applies and landing happens on the terrain height, not on y=0.
  {const p=state.man.position,g=heightAt(p.x,p.z);state.groundY=g;
   if(state.grounded&&state.vy<=0&&p.y-g<.6){p.y=g;state.vy=0}
   else{state.vy-=26*dt;p.y+=state.vy*dt;if(p.y<=g){p.y=g;state.vy=0;state.grounded=true}else state.grounded=false}}
  pose(move,fast,dt)}else if(state.foot&&state.hp<=0&&state.man.visible)pose(false,false,dt);
 const b=$('act'),can=state.running&&!state.paused&&(state.foot?nearDoor():state.intro>=1.2&&Math.abs(state.speed)<=3);
 b.style.display=can?'block':'none';document.body.classList.toggle('nearveh',!!(state.foot&&can&&!state.home));if(can){const ico=(state.openOn&&(state.foot?nearRide():state.ride)===state.car?'pickup':'truck')+(state.foot?'|ENTER':'|EXIT');if(b.dataset.k!==ico){b.dataset.k=ico;const [im,lb]=ico.split('|');b.innerHTML=icon(im)+'<span>'+lb+'</span>';b.setAttribute('aria-label',state.foot?'Enter vehicle':'Exit vehicle')}}}
export const jump=()=>{if(!state.crawl&&!state.board&&state.foot&&state.running&&!state.paused&&state.grounded&&state.st>=10){state.vy=9;state.grounded=false;state.st-=10;state.rest=.8;showVitals()}};
export function walk(dt){walkStep(dt);combatTick(dt)}

export function toggleCrawl(){if(!state.foot||!state.running||state.paused||!state.grounded)return;state.crawl=!state.crawl;state.firing=false;$('crawl').classList.toggle('on',state.crawl)}
export function bootOnFoot() {
$('crawl').addEventListener('pointerdown',toggleCrawl);
addEventListener('keydown',e=>{if(!e.repeat&&(e.key||'').toLowerCase()==='z')toggleCrawl()});
$('act').onclick=()=>{if(state.openOn&&nearLoot())lootHouse();else toggleSeat()};
$('jump').addEventListener('pointerdown',jump);
$('run').addEventListener('pointerdown',()=>{state.runOn=!state.runOn;$('run').classList.toggle('on',state.runOn)});
}
