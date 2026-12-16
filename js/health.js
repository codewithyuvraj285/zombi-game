import { state } from './state.js';
import { $ } from './controls.js';
import { finish } from './game.js';
import { hudVitals } from './hud.js';
import { emit } from './events.js';

export const showVitals=()=>{$('hpb').style.width=state.hp+'%';$('stb').style.width=state.st+'%';$('stb').style.background=state.tired?'#e5243b':'#f2b31c';if(typeof hudVitals==='function'&&state.__cr)hudVitals()};
export function vitals(fast,dt){if(fast){state.st=Math.max(0,state.st-16*dt);state.rest=.8;if(!state.st)state.tired=true}else{state.rest-=dt;if(state.rest<=0)state.st=Math.min(100,state.st+14*dt);if(state.st>=30)state.tired=false}
 state.calm+=dt;if(state.calm>6&&state.hp>0)state.hp=Math.min(100,state.hp+3*dt);showVitals()}
export function hurt(n){if(state.gameOver||!state.running)return;state.hp=Math.max(0,state.hp-n);state.calm=0;const h=$('hurtfx');h.style.opacity=1;setTimeout(()=>h.style.opacity=0,180);showVitals();if(!state.hp){state.deathHandled=false;emit('player:death');if(!state.deathHandled)finish('YOU DIED','Your health ran out.')}}

export function bootSession() {
state.health=100;
state.safe=0;
state.combo=1;
state.comboT=0;
state.sound=true;
state.ac=null;
state.osc=undefined;
state.vol=undefined;
state.best=0;
state.msgT=undefined;
try{state.best=+localStorage.getItem('itg_best')||0}catch(e){}
$('best').textContent=state.best;
}

export function bootVitals() {
state.hp=100;
state.st=100;
state.tired=false;
state.rest=0;
state.calm=0;
state.pitch=.22;
state.lastY=0;
}
