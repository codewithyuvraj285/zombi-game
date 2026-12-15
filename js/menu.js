import { openSelect } from './select.js';
import { rpgHome } from './rpg.js';
import { state } from './state.js';
import { engine } from './audio.js';
import { $ } from './controls.js';
import { applySky, setHome } from './environment.js';
import { startGame, resetGame } from './game.js';
import { ui } from './movement.js';
import { leaveOpen } from './openworld.js';
import { setTier, resizeView } from './performance.js';
import { autoTier, ultraOK } from './scene.js';
import { rebuild } from './vehicles.js';
import { hasProgress, resetSave } from './save.js';
import { completedCount, trackerInfo, missionSummary, bootMissions, MISSION_COUNT } from './missions.js';

// The only truck is the tanker. Its paint is hidden on purpose: type one of these words into the
// single input box on the home screen and the colour panel opens.
const COLOR_WORDS = ['color', 'colors', 'colour', 'colours', 'paint'];

export function showHome(){state.colorOpen=false;leaveOpen();rpgHome();state.home=true;state.running=false;state.paused=false;resetGame();engine();state.foot=false;setHome(true);ui();document.body.classList.add('home');
 const o=$('overlay');o.className='home';o.style.display='grid';
 const swatches=k=>`<div class="crow"><label>${k==='cab'?'Cabin':'Tank'}</label><div class="sws">${state.COL.map(c=>`<button class="sw${state.CFG[k].toLowerCase()===c?' on':''}" data-k="${k}" data-v="${c}" aria-label="${c}" style="--c:${c}"></button>`).join('')}<input class="cpick" type="color" data-c="${k}" value="${state.CFG[k]}" aria-label="Custom ${k} colour"></div></div>`;
 const btn=(k,v,label,cls='')=>`<button data-k="${k}" data-v="${v}" class="${state.CFG[k]===v?'on':''} ${cls}">${label}</button>`;
 const grp=(id,title,body)=>`<details class="grp" data-g="${id}"${(state.menuOpen||{})[id]?' open':''}><summary>${title}</summary>${body}</details>`;
 const ultra=ultraOK();
 const ri=state.renderInfo;
 const prog=hasProgress(),sum=missionSummary(),tr=trackerInfo();
 const draw=()=>{o.innerHTML=`<div class="panel"><div class="hero-logo" role="img" aria-label="Zombie Village logo"></div><h1>ZOMBIE<br>VILLAGE</h1><p>Search the houses, survive the dead, build your legend.</p>
  <div class="hstart"><button class="primary" id="${prog?'cont':'start'}">${prog?'CONTINUE':'START ADVENTURE'}</button>${prog?'<button class="ghost" id="newgame">NEW GAME</button>':''}</div>
  ${prog?`<div class="hprog"><div class="hrow"><span>${sum.completed}/${MISSION_COUNT} CONTRACTS CLEARED</span><b>${sum.coins} c · ${sum.xp} xp</b></div><div class="hnext"><small>${tr.id?'MISSION '+tr.id+'/7':'NEXT'}</small><b>${tr.name}</b><span>${tr.text}</span></div></div>`:''}
  <input id="cmd" class="cmd" type="text" maxlength="16" placeholder="Type here…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" aria-label="Command">
  ${state.colorOpen?`<div class="cpanel"><div class="chead"><span>COLOUR</span><button id="cclose" aria-label="Close colour panel">DONE</button></div>${swatches('cab')}${swatches('body')}</div>`:''}
  <div class="grps">
  <button class="primary" id="pickBtn">CHARACTER · VEHICLE</button>
  ${grp('world','WORLD',`<div class="opt">${btn('sky','day','Day')}${btn('sky','night','Night')}</div><div class="opt">${btn('road','two','Two-way traffic')}${btn('road','one','One-way')}</div><div class="opt">${btn('ctl','btn','Arrow buttons')}${btn('ctl','wheel','Steering wheel')}</div>`)}
  ${grp('gfx','GRAPHICS',`<div class="opt">${btn('gfx','auto','Auto')}${btn('gfx','low','Low')}${btn('gfx','medium','Med')}${btn('gfx','high','High')}${btn('gfx','ultra','Ultra',ultra?'':'soft')}</div><div class="opt">${btn('res','0.75','75%')}${btn('res','1','100%')}${btn('res','1.25','125%')}${btn('res','1.5','150%')}</div><div class="note">Active: <b>${state.tierName.toUpperCase()}</b> · Resolution ${Math.round((+state.CFG.res||1)*100)}%${ri?` · Rendering <b>${ri.w}×${ri.h}</b> px (${ri.pr.toFixed(2)}× pixel ratio, scale ${Math.round(state.renderScale*100)}%)`:''}${ultra?'':' · Ultra needs a desktop GPU with 8 GB+ memory'}</div>`)}
  </div></div>`;
  const go=$('cont')||$('start');if(go)go.onclick=startGame;
 const ng=$('newgame');if(ng)ng.onclick=()=>{if(!confirm('Start a new game? All mission progress will be erased.'))return;resetSave();bootMissions();rpgHome();startGame()};
 $('pickBtn').onclick=openSelect;
  const cmd=$('cmd'),check=()=>{if(COLOR_WORDS.includes(cmd.value.trim().toLowerCase())){state.colorOpen=true;draw()}};
  cmd.oninput=check;cmd.onkeydown=e=>{if(e.key==='Enter')check()};
  const done=$('cclose');if(done)done.onclick=()=>{state.colorOpen=false;draw()}};
 o.addEventListener('toggle',e=>{const g=e.target&&e.target.dataset&&e.target.dataset.g;if(g){state.menuOpen=state.menuOpen||{};state.menuOpen[g]=e.target.open}},true);
 const save=()=>{try{localStorage.setItem('itg_truck',JSON.stringify(state.CFG))}catch(e){}rebuild();applySky()};
 let pickT=0;
 o.oninput=e=>{const t=e.target,k=t&&t.dataset&&t.dataset.c;if(!k||!state.home||!/^#[0-9a-f]{6}$/i.test(t.value))return;state.CFG[k]=t.value.toLowerCase();clearTimeout(pickT);pickT=setTimeout(save,70)};
 o.onclick=e=>{const b=state.home&&e.target.closest&&e.target.closest('[data-k]');if(!b)return;const k=b.dataset.k;state.CFG[k]=b.dataset.v;save();if(k==='hero'||k==='veh')return location.reload();if(k==='gfx')setTier(autoTier());if(k==='res')resizeView();if(k==='road')resetGame(),setHome(true);draw()};
 draw()}

export function bootHomeMenu() {
state.COL=['#d91f26','#ff5a1f','#f0a81c','#f2e23a','#1f8a4c','#19b5a5','#1d5fd0','#6b3fd0','#d03fa0','#f2f4f7','#8a9099','#23262e'];
state.colorOpen=false;
}
