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

export const nearDoor=()=>state.openOn?!!nearRide():Math.hypot(state.man.position.x-state.player.position.x-3.6,state.man.position.z-.4)<4.5;
export function ui(){document.body.classList.toggle('foot',state.foot&&!state.home);if(!state.foot||state.home)document.body.classList.remove('nearveh')}
export function startFoot(){state.foot=true;state.man.visible=true;state.man.position.set(6.5,0,3);state.man.rotation.y=-1.9;state.vy=state.orbit=state.jx=state.jy=0;state.crawl=false;state.board=null;state.firing=false;const cb=$('crawl');cb&&cb.classList.remove('on');release();ui();say('Walk to the truck door')}
export function toggleSeat(){if(state.home||!state.running||state.paused)return;
 if(state.board)return;if(state.crawl)toggleCrawl();if(state.openOn)return openSeat();
 if(state.foot){if(!nearDoor())return;state.foot=false;state.man.visible=false;state.orbit=0;release();say('GO!')}
 else{if(Math.abs(state.speed)>3||state.intro<1.2)return;state.foot=true;state.speed=0;state.man.visible=true;state.man.position.set(state.player.position.x+4,0,.4);state.man.rotation.y=1.57;if(state.openOn)state.man.position.set(state.player.position.x+Math.cos(state.yaw)*4.5,0,state.player.position.z-Math.sin(state.yaw)*4.5);state.orbit=0;release()}
 ui()}
export function walkStep(dt){if(state.board)return boardStep(dt);const go=state.running&&!state.paused&&state.foot;
 if(state.home){state.man.visible=false;return}
 const k=(a,b)=>state.held[a]||state.held[b]?1:0;let x=state.jx+k('d','arrowright')-k('a','arrowleft'),y=state.jy+k('s','arrowdown')-k('w','arrowup'),n=Math.hypot(x,y);
 if(n>1){x/=n;y/=n;n=1}const move=go&&n>.12,fast=move&&!state.crawl&&!state.tired&&(state.runOn||state.held.shift||Math.hypot(state.jx,state.jy)>.95);
 if(state.running&&!state.paused)vitals(fast,dt);
 if(go){if(move){const v=(state.crawl?1.6:fast?11:4.5)*dt,cs=Math.cos(state.orbit),sn=Math.sin(state.orbit),dx=x*cs+y*sn,dz=-x*sn+y*cs,p=state.man.position,indoors=state.garage.visible&&state.garage.position.z<1;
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
   if(state.gi)garageStep(p,p.x+dx*v,p.z+dz*v);else{p.x=nx;p.z=nz}state.man.rotation.y=Math.atan2(dx,dz)}
  state.vy-=26*dt;state.man.position.y=Math.max(0,state.man.position.y+state.vy*dt);if(state.man.position.y<=0){state.man.position.y=0;state.vy=0}pose(move,fast,dt)}
 const b=$('act'),can=state.running&&!state.paused&&(state.foot?nearDoor():state.intro>=1.2&&Math.abs(state.speed)<=3);
 b.style.display=can?'block':'none';document.body.classList.toggle('nearveh',!!(state.foot&&can&&!state.home));if(can){const ico=(state.openOn&&(state.foot?nearRide():state.ride)===state.car?'pickup':'truck')+(state.foot?'|ENTER':'|EXIT');if(b.dataset.k!==ico){b.dataset.k=ico;const [im,lb]=ico.split('|');b.innerHTML=icon(im)+'<span>'+lb+'</span>';b.setAttribute('aria-label',state.foot?'Enter vehicle':'Exit vehicle')}}}
export const jump=()=>{if(!state.crawl&&!state.board&&state.foot&&state.running&&!state.paused&&!state.man.position.y&&state.st>=10){state.vy=9;state.st-=10;state.rest=.8;showVitals()}};
export function walk(dt){walkStep(dt);combatTick(dt)}

export function toggleCrawl(){if(!state.foot||!state.running||state.paused||state.man.position.y)return;state.crawl=!state.crawl;state.firing=false;$('crawl').classList.toggle('on',state.crawl)}
export function bootOnFoot() {
$('crawl').addEventListener('pointerdown',toggleCrawl);
addEventListener('keydown',e=>{if(!e.repeat&&(e.key||'').toLowerCase()==='z')toggleCrawl()});
$('act').onclick=()=>{if(state.openOn&&nearLoot())lootHouse();else toggleSeat()};
$('jump').addEventListener('pointerdown',jump);
$('run').addEventListener('pointerdown',()=>{state.runOn=!state.runOn;$('run').classList.toggle('on',state.runOn)});
}
