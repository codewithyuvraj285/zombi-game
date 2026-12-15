import { garageStart } from './garageIntro.js';
// Story mode: zombies block the truck in every village; clear it, drive the highway on to the depot
import * as THREE from 'three';
import { state } from './state.js';
import { $ } from './controls.js';
import { showOverlay, begin } from './game.js';
import { zReset } from './zombieAI.js';
import { say } from './hud.js';
import { icon } from './icons.js';
import { H, STOPS, DEST, point, drawMap } from './highway.js';

export const QUOTA=50,VILLAGES=['Ponsara','Nougai','Kherwa'];
const INTRO=['Deliver the GREEN MEDICINE to the next village. Zombies block the road: kill them all first.','Zombies here too. Kill them all to move on.','Last village before the sick village. Kill every zombie.'];

function pause(title,copy,button,then){state.paused=true;state.modal=true;showOverlay(title,copy,button,()=>{$('overlay').style.display='none';state.paused=false;state.modal=false;then&&then()})}

// where the truck has to get to next, as a distance along the highway
const goalAt=s=>(s.village<VILLAGES.length-1?STOPS[s.village+1].f:DEST)*H.len;
function setStage(stage){const s=state.story;s.stage=stage;state.beacon.visible=stage==='drive';
 if(stage==='drive'){const p=point(goalAt(s));state.beacon.position.set(p.x,30,p.z)}}

export function village(){const s=state.story;s.dead={normal:0,dog:0,senior:0};setStage('kill');zReset();
 pause('VILLAGE '+(s.village+1)+': '+VILLAGES[s.village].toUpperCase(),INTRO[s.village],'START TASK')}

export function storyStart(){if(!state.beacon){state.beacon=new THREE.Mesh(new THREE.CylinderGeometry(3,3,60,12,1,true),new THREE.MeshBasicMaterial({color:0xffd23f,transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false,fog:false}));state.scene.add(state.beacon);
  state.taskEl=document.createElement('div');state.taskEl.id='task';document.body.appendChild(state.taskEl)}
 state.story={village:0};$('health').parentNode.style.display='none';garageStart()}

export function storyTick(){const s=state.story;if(!s||state.paused)return;if(state.gi){state.taskEl.style.display='none';return}state.left=300;
 let text;
 if(s.stage==='kill'){const D=s.dead,n=D.normal+D.dog+D.senior;text=`Zombies ${n}/${QUOTA} · Dogs ${D.dog}/12 · Seniors ${D.senior}/3`;
  if(n>=QUOTA){setStage('drive');pause('VILLAGE CLEARED',s.village<VILLAGES.length-1?`The road is clear. Take any vehicle and follow the highway to ${VILLAGES[s.village+1]}.`:'The road is clear. Take the green medicine to Rampur.','CONTINUE')}}
 else{const last=s.village===VILLAGES.length-1,left=Math.max(0,goalAt(s)-H.at),p=state.player.position,a=point(Math.min(goalAt(s),H.at+45)),dir=new THREE.Vector3();state.camera.getWorldDirection(dir);
  const dx=a.x-p.x,dz=a.z-p.z,turn=Math.atan2(dir.x*dz-dir.z*dx,dir.x*dx+dir.z*dz);
  text=(last?'MEDICINE TO RAMPUR':'HIGHWAY TO '+VILLAGES[s.village+1].toUpperCase())+` · ${Math.round(left)} m <b style="display:inline-block;transform:rotate(${turn}rad)">${icon('arrow-up')}</b>`;
  if(left<14&&!state.foot){state.speed=state.vx=state.vz=0;
   if(last)pause('LEVEL '+(state.level||1)+' '+icon('check'),icon('box')+' Green medicine delivered. The village is saved!','LEVEL '+((state.level||1)+1),()=>{state.level=(state.level||1)+1;state.openOn=false;begin()});
   else{s.village++;const c=point(H.at+24);for(const [v,k] of [[state.car,6],[state.alt,-7],[state.player,0]]){if(v===state.ride||(v===state.player&&state.ride===state.player))continue;const o=v===state.player?point(Math.max(0,H.at-14)):c;v.position.set(o.x-o.dz*k,0,o.z+o.dx*k);v.rotation.y=Math.PI+o.yaw;v.userData.yaw=o.yaw}say('Zombies are swarming the truck!');village()}}}
 navMap(s);
 if(text!==s.text){s.text=text;state.taskEl.innerHTML=text}
 state.taskEl.style.display=state.home?'none':'block'}
// destination map: only while sitting in the truck; on foot the zombie radar is shown instead
function navMap(s){let c=state.nav;if(!c){c=state.nav=document.createElement('canvas');c.id='navmap';c.width=208;c.height=344;document.body.appendChild(c)}
 const on=!state.foot&&!state.home;c.style.display=on?'block':'none';$('radar').style.visibility=on?'hidden':'visible';const rg=$('ring');if(rg)rg.style.visibility=on?'hidden':'visible';if(on)drawMap(c.getContext('2d'),208,344,s.stage==='drive'?s.village+1:s.village)}
export function storyHide(){if(state.nav){state.nav.style.display='none';$('radar').style.visibility='visible';const rg=$('ring');if(rg)rg.style.visibility='visible'}if(state.taskEl)state.taskEl.style.display='none';if(state.beacon)state.beacon.visible=false}
