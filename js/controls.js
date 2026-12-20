import { gx, gy, rectOf } from './view.js';
import { state } from './state.js';
import { horn } from './audio.js';
import { cycle, equip, fire, stab, startReload } from './combat.js';
import { togglePause } from './game.js';
import { feed } from './hud.js';
import { toggleFps } from './fps.js';
import { lootHouse } from './loot.js';
import { tryInteract } from './interact.js';
import { jump, toggleSeat } from './movement.js';

export const $=id=>document.getElementById(id);
export function setKey(k,v){state.keys[k]=v}
export function bindButton(id,key){const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();setKey(key,true);b.classList.add('active');if(b.setPointerCapture)b.setPointerCapture(e.pointerId)});const off=e=>{setKey(key,false);b.classList.remove('active')};b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('lostpointercapture',off)}
export const at=e=>{const b=rectOf(state.WL);return Math.atan2(gy(e)-b.top-b.height/2,gx(e)-b.left-b.width/2)*180/Math.PI};
export const show=()=>{state.WL.style.transform=`rotate(${state.ang}deg)`;state.turn=Math.max(-1,Math.min(1,state.ang/90))};
export const letGo=()=>{state.prev=null;state.ang=0;state.WL.style.transition='transform .2s';show()};
export const applyCtl=()=>{document.body.classList.toggle('wheel',state.CFG.ctl==='wheel');letGo()};
export function goLand(){try{if(window.parent&&window.parent!==window){window.parent.postMessage('zv-land','*');return}const d=document.documentElement;if(!(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||!d.requestFullscreen)return;
 (document.fullscreenElement?Promise.resolve():d.requestFullscreen()).then(()=>screen.orientation.lock('landscape')).catch(()=>{})}catch(e){}}
export function release(){for(const k in state.keys)state.keys[k]=false;document.querySelectorAll&&document.querySelectorAll('.ctrl').forEach(b=>b.classList.remove('active'))}
export const knob=v=>{const c=state.joy.children&&state.joy.children[0];if(c)c.style.transform=v};
export const steerJoy=e=>{const b=rectOf(state.joy);let x=(gx(e)-b.left-b.width/2)/45,y=(gy(e)-b.top-b.height/2)/45;const n=Math.max(1,Math.hypot(x,y));state.jx=x/n;state.jy=y/n;knob(`translate(${state.jx*38}px,${state.jy*38}px)`)};
export const clickFire=e=>{if(e.button!==undefined&&e.button>0)return;state.firing=true;fire()};

export function bootDrivingKeys() {
state.traffic=[];
state.odo=0;
state.running=false;
state.paused=false;
state.gameOver=false;
state.speed=0;
state.distance=0;
state.score=0;
state.steer=0;
state.keys={left:false,right:false,gas:false,brake:false};
state.keyMap={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'gas',w:'gas',ArrowDown:'brake',s:'brake'};
addEventListener('keydown',e=>{if(state.home)return;const km=state.keyMap[e.key]||state.keyMap[(e.key||'').toLowerCase()];if(km){e.preventDefault();setKey(km,true)}if(e.code==='Space'){e.preventDefault();togglePause()}});
addEventListener('keyup',e=>{const km=state.keyMap[e.key]||state.keyMap[(e.key||'').toLowerCase()];if(km)setKey(km,false)});
bindButton('left','left');
bindButton('right','right');
bindButton('gas','gas');
bindButton('brake','brake');
}

export function bootSteeringWheel() {
state.WL=$('wheel');
state.ang=0;
state.prev=null;
state.WL.addEventListener('pointerdown',e=>{e.preventDefault();state.WL.setPointerCapture(e.pointerId);state.WL.style.transition='';state.prev=at(e)});
state.WL.addEventListener('pointermove',e=>{if(state.prev===null)return;const a=at(e);state.ang=Math.max(-120,Math.min(120,state.ang+((a-state.prev+540)%360-180)));state.prev=a;show()});
for(const n of ['pointerup','pointercancel','lostpointercapture'])state.WL.addEventListener(n,letGo);
}

export function bootScreenEvents() {
addEventListener('resize',release);
addEventListener('blur',release);
addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('button');if(b)b.blur()});
}

export function bootJoystickAndKeys() {
state.joy=$('joy');
state.touching=false;
state.joy.addEventListener('pointerdown',e=>{state.touching=true;state.joy.setPointerCapture(e.pointerId);steerJoy(e)});
state.joy.addEventListener('pointermove',e=>state.touching&&steerJoy(e));
for(const n of ['pointerup','pointercancel','lostpointercapture'])state.joy.addEventListener(n,()=>{state.touching=false;state.jx=state.jy=0;knob('')});
addEventListener('keydown',e=>{const k=(e.key||'').toLowerCase();if(state.home||e.target&&e.target.tagName==='INPUT')return;state.held[k]=true;if(k==='e'&&!e.repeat){if(tryInteract())return;if(!(state.openOn&&state.foot&&lootHouse()))toggleSeat()}if(state.foot&&k===' '){jump();e.stopImmediatePropagation&&e.stopImmediatePropagation();e.preventDefault()}},true);
addEventListener('keyup',e=>{state.held[(e.key||'').toLowerCase()]=false});
addEventListener('blur',()=>{for(const k in state.held)state.held[k]=false;state.jx=state.jy=0});
}

export function bootHotkeys() {
addEventListener('keydown',e=>{const k=(e.key||'').toLowerCase();if(k==='h'&&!state.home)horn();if(k==='g'){state.showStats=!state.showStats;$('stats').style.display=state.showStats?'block':'none'}});
$('horn').addEventListener('pointerdown',e=>{e.preventDefault();horn()});
document.querySelector&&document.querySelector('.brand').addEventListener('dblclick',()=>{state.showStats=!state.showStats;$('stats').style.display=state.showStats?'block':'none'});
}

export function bootCombatInput() {
state.fb=$('fireBtn');
state.fb.addEventListener('pointerdown',e=>{e.preventDefault();state.fb.setPointerCapture&&state.fb.setPointerCapture(e.pointerId);if(state.cur&&state.WS[state.cur].melee){stab();return}if(!state.cur){feed('NO WEAPON · SEARCH THE HOUSES','warn');return}state.firing=true;fire()});
for(const n of ['pointerup','pointercancel','lostpointercapture'])state.fb.addEventListener(n,()=>{state.firing=false});
$('meleeBtn').addEventListener('pointerdown',e=>{e.preventDefault();if(!state.inv.knife){feed('NO KNIFE YET · SEARCH THE HOUSES','warn');return}stab()});
$('reloadBtn').addEventListener('pointerdown',e=>{e.preventDefault();startReload()});
$('closeBtn').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();toggleFps()});
addEventListener('pointerdown',e=>{if(e.target===state.renderer.domElement&&state.openOn&&state.foot&&e.pointerType==='mouse'&&e.button===0){if(!state.cur)return;if(state.WS[state.cur].melee)stab();else{state.firing=true;fire()}}});
addEventListener('pointerup',e=>{if(e.pointerType==='mouse')state.firing=false});
addEventListener('keydown',e=>{if(state.home||!state.openOn||!state.foot)return;const k=e.key.toLowerCase();
 if(k==='f'){if(!e.repeat){if(state.inv.knife)stab();else feed('NO KNIFE YET · SEARCH THE HOUSES','warn')}e.preventDefault();return}else if(e.repeat)return;
 if(k==='q'){if(state.inv.knife)stab();else feed('NO KNIFE YET','warn')}
 if(k==='r')startReload();
 if(k==='v'&&!e.repeat)toggleFps();
 if(k>='1'&&k<='5'){const w=state.ORDER[+k-1];if(state.inv[w])equip(w);else feed(state.WS[w].name+' NOT FOUND YET','warn')}},true);
addEventListener('keyup',e=>{if((e.key||'').toLowerCase()==='f')state.firing=false});
addEventListener('wheel',e=>{if(state.openOn&&state.foot&&!state.home)cycle(e.deltaY>0?1:-1)},{passive:true});
$('act').addEventListener('click',()=>{});
}
