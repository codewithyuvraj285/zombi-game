import * as THREE from 'three';
import { icon } from './icons.js';
import { H, point } from './highway.js';
import { state } from './state.js';
import { engine } from './audio.js';
import { equip, finishReload, fire, startReload } from './combat.js';
import { $ } from './controls.js';
import { updateFx } from './effects.js';
import { lootName, nearLoot } from './loot.js';
import { zCount } from './zombieAI.js';

export function sayIcon(n){clearTimeout(state.msgT);$('message').innerHTML=icon(n,'ico big');$('message').style.opacity=1;state.msgT=setTimeout(()=>$('message').style.opacity=0,800)}
export function say(t){clearTimeout(state.msgT);$('message').textContent=t;$('message').style.opacity=1;state.msgT=setTimeout(()=>$('message').style.opacity=0,800)}
const SND='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/>',SNDON=SND+'<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',SNDOFF=SND+'<path d="M17 9l5 6M22 9l-5 6"/></svg>';
export function paintMute(){$('mute').innerHTML=state.sound?SNDON:SNDOFF}
export function toggleMute(){state.sound=!state.sound;paintMute();engine()}
export function hudAmmo(){const wn=$('wname');if(!wn)return;const w=state.cur&&state.WS[state.cur],g=state.cur&&state.inv[state.cur];wn.textContent=w?w.name:'UNARMED';
 $('mag').textContent=w&&!w.melee?String(g.mag).padStart(2,'0'):w?'∞':'--';$('res').textContent=w&&!w.melee?'/ '+g.res:'';$('mag').className=w&&!w.melee&&g.mag<=Math.ceil(w.mag*.25)?'low':'';
 $('rtxt').textContent=state.reloadT>0?'RELOADING':(w&&!w.melee&&g.mag<=0?(g.res>0?'RELOAD · R':'EMPTY'):'');
 document.querySelectorAll('#wbar .slot').forEach(b=>{const k=b.dataset.w,o=state.inv[k];b.classList.toggle('off',!o);b.classList.toggle('on',state.cur===k);b.lastChild.textContent=o&&!state.WS[k].melee?o.mag+o.res:''})}
export function hudTally(){const k=$('kills');if(k){k.textContent=state.kills;$('score2').textContent=state.pts}}
export function hudVitals(){const a=$('hbar');if(!a)return;const p=Math.max(0,Math.min(100,state.hp));a.style.width=p+'%';$('hghost').style.width=p+'%';$('hnum').textContent=Math.ceil(p);$('sbar').style.width=state.st+'%';
 $('vit').className=p>60?'hp-ok':p>30?'hp-mid':'hp-low';const rg=$('ring');if(rg){rg.style.setProperty('--hp',p/100);rg.style.setProperty('--hc',p>60?'#7fcf86':p>30?'#e6b24a':'#e5483b')}$('sbar').classList.toggle('tired',state.tired);document.body.classList.toggle('lowhp',p<30&&p>0)}
export function feed(t,cls){const f=$('feed');if(!f)return;const d=document.createElement('div');d.className='fd '+(cls||'');d.textContent=t;f.appendChild(d);while(f.children.length>4)f.firstChild.remove();setTimeout(()=>d.remove(),3400)}
export function wrap180(a){a=(a+540)%360-180;return a}
export function drawRadar(dt,phi){state.radA+=dt;const W=state.rc.width,c=W/2,R=c-5,rng=78,s=R/rng,f=state.foot?state.man.position:state.ride.position,cs=Math.cos(phi),sn=Math.sin(phi);
 const X=(ox,oz)=>c+(ox*cs+oz*sn)*s,Y=(ox,oz)=>c-(ox*sn-oz*cs)*s;
 state.rg.setTransform(1,0,0,1,0,0);state.rg.clearRect(0,0,W,W);state.rg.save();state.rg.beginPath();state.rg.arc(c,c,R,0,7);state.rg.clip();
 const bg=state.rg.createRadialGradient(c,c,0,c,c,R);bg.addColorStop(0,'#16241d');bg.addColorStop(1,'#0a120f');/* radar background is transparent: only the rings, roads and dots are drawn */
 state.rg.strokeStyle='#8fd6a233';state.rg.lineWidth=1;for(const r of [.33,.66,1]){state.rg.beginPath();state.rg.arc(c,c,R*r,0,7);state.rg.stroke()}state.rg.beginPath();state.rg.moveTo(c,c-R);state.rg.lineTo(c,c+R);state.rg.moveTo(c-R,c);state.rg.lineTo(c+R,c);state.rg.stroke();
 // highway
 state.rg.strokeStyle='#8a8f86';state.rg.lineWidth=18*s;state.rg.beginPath();for(let d=-102,first=true;d<=102;d+=6,first=false){const p=point(H.at+d),x=X(p.x-f.x,p.z-f.z),y=Y(p.x-f.x,p.z-f.z);first?state.rg.moveTo(x,y):state.rg.lineTo(x,y)}state.rg.globalAlpha=.45;state.rg.stroke();state.rg.globalAlpha=1;
 // houses
 for(const ch of state.ochunks.values())for(const it of ch.items){if(it.p[0]!=='e')continue;const ox=it.x-f.x,oz=it.z-f.z;if(Math.abs(ox)>rng*1.3||Math.abs(oz)>rng*1.3)continue;
  const th=it.ry+phi,k=s*it.sc,ca=Math.cos(th)*k,sa=Math.sin(th)*k;state.rg.setTransform(ca,-sa,sa,ca,X(ox,oz),Y(ox,oz));state.rg.fillStyle='#4f5d52';state.rg.fillRect(-2.5,-3.2,5,6.4);state.rg.fillStyle='#0a120f';state.rg.fillRect(-2.2,-2.9,4.4,5.8);state.rg.fillStyle='#4f5d52';state.rg.fillRect(2.2,-3.2,.3,2.2);state.rg.fillRect(2.2,1,.3,2.2)}
 state.rg.setTransform(1,0,0,1,0,0);
 // sweep
 const sw=state.radA*2.1;for(let i=0;i<18;i++){state.rg.beginPath();state.rg.moveTo(c,c);state.rg.arc(c,c,R,sw-i*.045-.045,sw-i*.045);state.rg.closePath();state.rg.fillStyle='rgba(120,255,170,'+(.2-.011*i)+')';state.rg.fill()}
 // loot
 for(const o of state.lootObjs.values()){const L=o.L;if(L.type==='knife'&&state.inv.knife)continue;const ox=L.x-f.x,oz=L.z-f.z;if(Math.hypot(ox,oz)>rng)continue;const x=X(ox,oz),y=Y(ox,oz);state.rg.fillStyle=L.type==='ammo'?'#6dff8a':L.type==='knife'?'#ff5a4a':'#ffc24d';state.rg.beginPath();state.rg.moveTo(x,y-5);state.rg.lineTo(x+4,y);state.rg.lineTo(x,y+5);state.rg.lineTo(x-4,y);state.rg.fill()}
 // garage + medicine objective / exit navigation
 const drawObjective=(p,color,label)=>{if(!p)return;const ox=p.x-f.x,oz=p.z-f.z;if(Math.hypot(ox,oz)>rng)return;const x=X(ox,oz),y=Y(ox,oz);state.rg.strokeStyle=color;state.rg.lineWidth=2.5;state.rg.beginPath();state.rg.moveTo(c,c);state.rg.lineTo(x,y);state.rg.stroke();state.rg.fillStyle=color;state.rg.beginPath();state.rg.arc(x,y,5.5,0,7);state.rg.fill();state.rg.font='bold 10px Arial';state.rg.textAlign='center';state.rg.textBaseline='bottom';state.rg.fillText(label,x,y-8)};
 if(state.inv&&state.inv.med&&!state.gi&&state.guild&&state.guild.visible)drawObjective(state.guild.position,'#4de0c0','GUILD');
 let nearestGun=null,nearestGunD=rng;for(const o of state.lootObjs.values()){const L=o.L;if(L.type==='ammo'||L.type==='knife')continue;const d=Math.hypot(L.x-f.x,L.z-f.z);if(d<nearestGunD){nearestGunD=d;nearestGun=L}}
 if(nearestGun)drawObjective(nearestGun,'#ffc24d','GUN');
 if(state.garage)drawObjective(state.garage.position,'#63c8ff','GARAGE');
 if(state.gi&&state.inv.med){const exit=state.garage.localToWorld(new THREE.Vector3(0,0,-27));drawObjective(exit,'#ffd34d','EXIT');}
 else if(state.med&&state.med.visible&&!state.inv.med)drawObjective(state.med.position,'#56ff83','MEDICINE');
 // zombies
 if(!state.rpgNoZombies)for(let i=0;i<zCount();i++){const z=state.zombies[i];if(z.state==='down'||z.state==='gone')continue;const ox=z.x-f.x,oz=z.z-f.z;if(Math.hypot(ox,oz)>rng)continue;const x=X(ox,oz),y=Y(ox,oz),ch=z.state==='chase';
  state.rg.fillStyle=ch?'#ff3b30':'#c9763a';state.rg.beginPath();state.rg.arc(x,y,ch?4.2:3.2,0,7);state.rg.fill();if(ch){state.rg.strokeStyle='rgba(255,59,48,'+(.55-.45*((state.radA*2)%1))+')';state.rg.beginPath();state.rg.arc(x,y,4+((state.radA*2)%1)*9,0,7);state.rg.stroke()}}
 // rpg creatures: slimes
 for(const s of (state.rpgTargets||[])){if(!s.alive)continue;const ox=s.x-f.x,oz=s.z-f.z;if(Math.hypot(ox,oz)>rng)continue;const x=X(ox,oz),y=Y(ox,oz);state.rg.fillStyle='#6dff8a';state.rg.beginPath();state.rg.arc(x,y,3.6,0,7);state.rg.fill()}
 state.rg.restore();
 // view cone + player
 state.rg.fillStyle='rgba(255,255,255,.08)';state.rg.beginPath();state.rg.moveTo(c,c);state.rg.arc(c,c,R,-Math.PI/2-.55,-Math.PI/2+.55);state.rg.closePath();state.rg.fill();
 state.rg.fillStyle='#fff';state.rg.beginPath();state.rg.moveTo(c,c-8);state.rg.lineTo(c+6,c+6);state.rg.lineTo(c,c+3);state.rg.lineTo(c-6,c+6);state.rg.closePath();state.rg.fill();
 state.rg.strokeStyle='#c8d0c8';state.rg.lineWidth=3;state.rg.beginPath();state.rg.arc(c,c,R,0,7);state.rg.stroke();
 state.rg.fillStyle='#ffc24d';state.rg.font='bold 17px Arial';state.rg.textAlign='center';state.rg.textBaseline='middle';state.rg.fillText('N',c-Math.sin(phi)*(R-13),c-Math.cos(phi)*(R-13))}
export function updateCompass(deg){for(const e of state.cmpEls){const a=+e.dataset.a,d=wrap180(a-deg);if(Math.abs(d)>85){e.style.display='none';continue}e.style.display='block';e.style.left=(50+d/85*46)+'%'}$('cdeg').textContent=String(Math.round((deg+360)%360)).padStart(3,'0')}
export function combatTick(dt){const active=state.openOn&&state.running&&!state.paused;state.fxRoot.visible=state.openOn;
 state.fireCd=Math.max(0,state.fireCd-dt);state.meleeCd=Math.max(0,state.meleeCd-dt);if(state.meleeT>0)state.meleeT-=dt;state.recoil=Math.max(0,state.recoil-dt*5);if(state.flashT>0)state.flashT-=dt;
 if(state.hitT>0){state.hitT-=dt;if(state.hitT<=0)$('hitm').className=''}
 if(state.reloadT>0&&active){state.reloadT-=dt;if(state.reloadT<=0){state.reloadT=0;finishReload()}}
 if(active&&state.foot&&state.firing&&state.cur&&state.WS[state.cur].auto)fire();
 updateFx(dt);
 if(!state.openOn)return;
 for(const o of state.lootObjs.values()){const d=Math.abs(o.L.x-state.camera.position.x)+Math.abs(o.L.z-state.camera.position.z);o.root.visible=d<190;if(o.root.visible)o.spin.rotation.y+=dt*1.1}
 state.camera.getWorldDirection(state.camDir);const phi=Math.atan2(state.camDir.x,-state.camDir.z);
 state.cmpT+=dt;if(state.cmpT>.033){state.cmpT=0;updateCompass(phi*180/Math.PI)}
 state.radT+=dt;if(state.radT>.07){drawRadar(state.radT,phi);state.radT=0}
 if(state.foot){const sp=Math.round(10+(Math.hypot(state.jx,state.jy)>.1||state.held.w||state.held.a||state.held.s||state.held.d?7:0)+state.recoil*9);if(sp!==state.lastSp){state.lastSp=sp;state.xh.style.setProperty('--sp',sp+'px')}
  const o=nearLoot(),b=$('act');if(o&&state.running&&!state.paused){b.style.display='block';b.className='loot';b.textContent='E · PICK UP '+lootName(o.L.type)}else if(b.className==='loot')b.className=''}}
export function refreshArsenal(){hudAmmo()}

export function bootCombatHud() {
state.SVG={pistol:'<path d="M6 8h64v11H48l-3 6h-5l5 17H29L20 25H6z"/>',deagle:'<path d="M3 6h76v13H52l-3 7h-6l5 16H29L20 26H3z"/>',pdw:'<path d="M4 17h12v12H4zM16 15h26v11H16zM42 17h32v7H42zM74 19h18v3H74zM30 26h8l-3 14h-8zM20 26h7l-2 11h-6z"/>',
 rifle:'<path d="M2 15h14v13H2zM16 14h30v11H16zM46 16h34v8H46zM80 18h17v4H80zM33 25h8l-3 14h-8zM22 25h7l-2 11h-6z"/>',knife:'<path d="M4 22h24v8H4zM28 19h6l56-9c5 7-3 20-18 23-10 2-28-1-44-8z"/>'};
state.cmpEls=[];
(function buildHud(){const wb=$('wbar');if(!wb)return;let h='<div id="ammoBox"><small id="wname">UNARMED</small><div class="am"><b id="mag">--</b><span id="res"></span></div><em id="rtxt"></em></div><div id="slots">';
 for(const k of state.ORDER)h+='<button class="slot off" data-w="'+k+'"><u>'+state.WS[k].key+'</u><svg viewBox="0 0 100 44">'+state.SVG[k]+'</svg><em></em></button>';wb.innerHTML=h+'</div>';
 wb.addEventListener('pointerdown',e=>{const s=e.target.closest&&e.target.closest('.slot');if(s){e.preventDefault();e.stopPropagation();if(state.cur===s.dataset.w)startReload();else equip(s.dataset.w)}else if(e.target.closest&&e.target.closest('#ammoBox')){e.preventDefault();startReload()}});
 const cmp=$('cmpIn');let c='';for(let a=0;a<360;a+=15){const lab={0:'N',45:'NE',90:'E',135:'SE',180:'S',225:'SW',270:'W',315:'NW'}[a];c+='<span data-a="'+a+'" class="'+(lab?'L':'t')+'">'+(lab||'')+'</span>'}cmp.innerHTML=c;state.cmpEls=[...cmp.children]})();
state.rc=$('radar');
state.rg=state.rc.getContext('2d');
state.radT=0;
state.radA=0;
state.cmpT=0;
state.xh=$('crosshair');
state.lastSp=-1;
}

// Collapsible dashboard: only the essentials are shown until the player opens the full HUD (button or Tab).
// The choice is remembered for the session; during combat the full HUD folds away by itself and returns afterwards.
const HUD_KEY = 'zv_hud';
export function setHudMode(m) {
  state.hudMode = m; try { sessionStorage.setItem(HUD_KEY, m) } catch (e) {}
  applyHud();
}
export function applyHud() {
  const full = state.hudMode === 'full' && performance.now() - (state.hudCombat || 0) > 5000;
  document.body.classList.toggle('hudfull', full);
  const b = $('hudBtn'); if (b) b.classList.toggle('on', state.hudMode === 'full');
}
export function bootHudMode() {
  let m = 'min'; try { m = sessionStorage.getItem(HUD_KEY) || 'min' } catch (e) {}
  state.hudMode = m; state.hudCombat = 0; paintMute();
  const toggle = () => setHudMode(state.hudMode === 'full' ? 'min' : 'full');
  $('hudBtn').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); toggle() });
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT') return;
    if ((e.key || '').toLowerCase() === 'tab') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat && !state.home && !state.invOpen) toggle() }
  }, true);
  let hp = 100;
  setInterval(() => {
    if (state.firing || state.hp < hp - .5) state.hudCombat = performance.now();
    hp = state.hp; applyHud();
  }, 250);
  applyHud();
}
