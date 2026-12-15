import { rpgStart, rpgTick } from './rpg.js';
import { icon } from './icons.js';
import * as THREE from 'three';
import { state } from './state.js';
import { engine, initSound } from './audio.js';
import { $, applyCtl, goLand } from './controls.js';
import { setHome } from './environment.js';
import { showVitals } from './health.js';
import { say, toggleMute, setHudMode } from './hud.js';
import { setTier } from './performance.js';
import { autoTier, ultraOK } from './scene.js';

import { combatReset } from './melee.js';
import { showHome } from './menu.js';
import { startFoot } from './movement.js';
import { enterOpen, updateOpen } from './openworld.js';
import { placeTraffic, spawnTraffic, updateTraffic } from './traffic.js';

export function begin(){state.modal=false;state.invOpen=false;goLand();applyCtl();state.home=false;document.body.classList.remove('home');$('overlay').className='';setHome(false);state.intro=0;state.garage.visible=true;state.garage.position.z=0;state.door.position.y=0;state.factory.visible=false;for(const t of state.traffic)t.mesh.visible=true;startFoot();initSound();$('overlay').style.display='none';$('pause').style.display='block';$('pause').textContent='Ⅱ';state.running=true;state.paused=false;if(state.CFG.world==='open')enterOpen();rpgStart()}
export function restart(){resetGame();begin()}
// START button: ask for landscape right now (needs the tap), show the loading percentage, then start.
export function startGame(){if(state.loading)return;goLand();begin()}
export function showOverlay(title,copy,button,onClick){
 $('overlay').style.display='grid';
 $('overlay').innerHTML=`<div class="panel"><div class="logo-big"><div class="brand-mark">Z</div><b>Zombie Village</b></div><h1>${title}</h1><p>${copy}</p><button class="primary" id="again">${button}</button><button class="primary" id="homeBtn">HOME</button><div class="hint">Distance: ${state.distance.toFixed(2)} km · Score: ${Math.floor(state.score)} · Best: ${state.best}</div></div>`;
 $('homeBtn').onclick=showHome;$('again').onclick=onClick||restart;
}
export function resetGame(){if(typeof combatReset==='function'&&state.__cr)combatReset();
 state.speed=0;state.odo=0;state.hp=state.st=100;state.tired=false;showVitals();state.stream.at=-1e9;state.distance=0;state.score=0;state.steer=0;state.gameOver=false;state.goal=4;state.left=300;state.safe=0;$('distance').textContent='4.00';$('score').textContent=0;$('speed').textContent=0;state.combo=1;state.comboT=0;$('health').textContent='5:00';clearTimeout(state.msgT);$('message').style.opacity=0;state.player.position.set(0,0,5);
 state.traffic.forEach(t=>state.scene.remove(t.mesh));state.traffic.length=0;
 for(let i=0;i<9;i++)spawnTraffic(-90-i*58);
}
export function togglePause(){if(!state.running||state.gameOver||state.modal||state.invOpen)return;state.paused=!state.paused;if(state.paused){showOverlay('PAUSED','Take a break. Your truck is waiting on the highway.','RESUME',()=>{$('overlay').style.display='none';state.paused=false;$('pause').textContent='Ⅱ'});pauseSettings()}else $('overlay').style.display='none';$('pause').innerHTML=state.paused?icon('play'):'Ⅱ'}
// quality, dashboard and sound controls inside the pause menu
function pauseSettings(){
 const p=document.querySelector('#overlay .panel'),h=p&&p.querySelector('.hint');if(!p||!h)return;
 const b=(k,v,t,on,cls='')=>`<button data-pk="${k}" data-v="${v}" class="${on?'on':''} ${cls}">${t}</button>`,ok=ultraOK();
 const box=document.createElement('div');box.className='setbox';
 box.innerHTML=`<small>GRAPHICS · <b>${state.tierName.toUpperCase()}</b></small><div class="opt">${[['auto','Auto'],['low','Low'],['medium','Med'],['high','High'],['ultra','Ultra']].map(([v,t])=>b('gfx',v,t,state.CFG.gfx===v,v==='ultra'&&!ok?'soft':'')).join('')}</div><small>DASHBOARD · SOUND</small><div class="opt">${b('hud','min','Minimal',state.hudMode!=='full')}${b('hud','full','Full',state.hudMode==='full')}${b('snd','1','Sound on',state.sound)}${b('snd','0','Off',!state.sound)}</div>`;
 p.insertBefore(box,h);
}
function bootPauseSettings(){$('overlay').addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-pk]');if(!t||!state.paused)return;
 const k=t.dataset.pk,v=t.dataset.v;
 if(k==='gfx'){state.CFG.gfx=v;try{localStorage.setItem('itg_truck',JSON.stringify(state.CFG))}catch(x){}setTier(autoTier())}
 else if(k==='hud')setHudMode(v);
 else if(k==='snd'){if(state.sound!==(v==='1'))toggleMute()}
 const old=document.querySelector('#overlay .setbox');if(old)old.remove();pauseSettings()})}
export function crash(t){
 if(state.safe>0)return;state.safe=1.5;state.combo=1;state.speed*=.35;state.goal+=.25;say('CRASH! +250 m');
 placeTraffic(t,-380-Math.random()*150)}
export function finish(title,copy){state.gameOver=true;state.running=false;state.speed=0;engine();showOverlay(title,copy,'PLAY AGAIN')}
export function update(dt){
 engine();
 if(!state.running||state.paused||state.gameOver)return;
 if(state.openOn){rpgTick(dt);return updateOpen(dt)}
 state.safe=Math.max(0,state.safe-dt);
 if(state.foot){state.speed=0;if(state.intro>=1.2){state.left=Math.max(0,state.left-dt);$('health').textContent=Math.floor(state.left/60)+':'+String(Math.floor(state.left%60)).padStart(2,'0');if(state.left<=0)finish('TIME UP','The container did not reach the depot in time.')}return}
 if(state.intro<1.2){state.intro+=dt;state.speed=0;return}
 state.left=Math.max(0,state.left-dt);$('health').textContent=Math.floor(state.left/60)+':'+String(Math.floor(state.left%60)).padStart(2,'0');
 if(state.distance>=state.goal){state.score+=Math.floor(state.left)*10;return finish('DELIVERY COMPLETE','The container reached Niyati Transport, Nougai. Remaining time was added to your score.')}
 if(state.left<=0)return finish('TIME UP','The container did not arrive in time. Avoid crashes and keep your speed up.');state.comboT-=dt;if(state.comboT<=0)state.combo=1;
 const target=state.keys.brake?(state.speed>2?0:-15):state.keys.gas?95:42;
 state.speed=THREE.MathUtils.damp(state.speed,target,state.keys.gas?1.1:state.keys.brake?3:0.45,dt);
 const steerInput=(state.keys.right?1:0)-(state.keys.left?1:0)||state.turn;
 state.steer=THREE.MathUtils.damp(state.steer,steerInput,5,dt);
 state.player.position.x+=state.steer*(3.5+state.speed*.045)*dt*4;
 state.player.position.x=THREE.MathUtils.clamp(state.player.position.x,-6.6,6.6);
 state.player.rotation.z=THREE.MathUtils.damp(state.player.rotation.z,state.steer*.06,5,dt);
 const move=state.speed*.23*dt;
 state.distance+=Math.max(move,0)/1000;state.score+=Math.max(move,0)*2*state.combo;
 state.odo=Math.max(0,state.odo+move*2.5);
 updateTraffic(dt,move);if(state.gameOver)return;
 $('speed').textContent=Math.round(Math.abs(state.speed));
 $('distance').textContent=Math.max(0,state.goal-state.distance).toFixed(2);
 const sc=Math.floor(state.score);$('score').textContent=sc.toLocaleString('en-IN');
 if(sc>state.best){state.best=sc;try{localStorage.setItem('itg_best',state.best)}catch(e){}}$('best').textContent=state.best.toLocaleString('en-IN');
}

export function bootFlow() {
$('mute').onclick=toggleMute;
bootPauseSettings();
addEventListener('keydown',e=>{if(state.home||e.repeat)return;const k=e.key.toLowerCase();if(k==='m')toggleMute();if(k==='r'&&!state.openOn)restart()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.running&&!state.paused)togglePause()});
$('pause').onclick=togglePause;
$('start').onclick=startGame;
}
