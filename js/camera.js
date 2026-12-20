import { vw, vh, gx, gy } from './view.js';
import * as THREE from 'three';
import { state } from './state.js';
import { openHit } from './physics.js';
import { VEH_SCALE, CAR_K } from './models.js';
import { fpsOn } from './fps.js';
import { heightAt } from './terrain.js';

export function nextView(){state.view=(state.view+1)%state.VIEWS.length;state.orbit=0;document.getElementById('view').textContent=state.VIEWS[state.view][0].toUpperCase()}
export function moveCamera(dt){
 state.cab.visible=false;document.body.classList.remove('cab');
 if(state.openOn&&!state.foot&&!state.home)return openCamera(dt);
 if(state.foot&&!state.home){const p=state.man.position,k=1-Math.exp(-7*dt);state.player.visible=true;if(state.camera.view&&state.camera.view.enabled)state.camera.clearViewOffset();
  footCamera(dt);return}
 if(state.home){const a=performance.now()/4000,z=state.player.position.z,w=vw(),h=vh(),p=w<h;
  state.camera.fov=p?82:55;state.camera.setViewOffset(w,h,p?0:-w*.2,p?h*.22:0,w,h);const q=2.4+Math.sin(a)*.3;state.camera.position.set(Math.sin(q)*19,8,z+Math.cos(q)*19);state.aim.set(0,3,z);state.camera.lookAt(state.aim);state.player.visible=true;return}
 if(state.camera.view&&state.camera.view.enabled){state.camera.clearViewOffset();state.camera.fov=0}let [,c,l]=state.VIEWS[state.view];
 if(false){state.orbit=Math.max(-1.3,Math.min(1.3,state.orbit));if(state.drag===null)state.orbit=THREE.MathUtils.damp(state.orbit,0,3,dt);state.player.visible=false;state.cab.visible=true;document.body.classList.add('cab');const sh=state.safe>1?(Math.random()-.5)*(state.safe-1)*.5:0,px0=state.player.position.x;
  state.camera.position.set(px0+c[0]+sh,c[1]+sh,state.player.position.z+c[2]);const cz=state.player.position.z+c[2];state.aim.set(px0+l[0]-Math.sin(state.orbit)*34,l[1],cz-Math.cos(state.orbit)*34);state.camera.lookAt(state.aim);const fv=vw()<vh()?84:70;if(state.camera.fov!==fv){state.camera.fov=fv;state.camera.updateProjectionMatrix()}return}
 if(state.view===0)c=[0,11,24],l=[0,1,-20];const k=1-Math.exp(-6*dt),px=state.player.position.x,pz=state.player.position.z,sn=Math.sin(state.orbit),cs=Math.cos(state.orbit);
 state.player.visible=true;
 state.camera.position.lerp(new THREE.Vector3(px+c[0]*cs+c[2]*sn,c[1],pz-c[0]*sn+c[2]*cs),k);
 state.aim.lerp(new THREE.Vector3(px+l[0]*cs+(state.orbit?0:l[2]*sn),l[1],pz+(state.orbit?0:l[2])),k);state.camera.lookAt(state.aim);
 const f=vw()<vh()?82:62;if(state.camera.fov!==f){state.camera.fov=f;state.camera.updateProjectionMatrix()}}
export function footCamera(dt){if(fpsOn()){ // true first-person CLOSE view; the separate viewmodel is the only visible weapon
 const p=state.man.position,pf=state.fpsPitch||0,yaw=state.man.rotation.y+state.orbit;
 const k=1-Math.exp(-12*dt),head=state.bones&&(state.bones.Eye||state.bones.Head);
 if(head){head.getWorldPosition(state.aim)}else state.aim.set(p.x,p.y+2.55,p.z);
 const fx=Math.sin(yaw),fz=Math.cos(yaw);
 const eye=new THREE.Vector3(state.aim.x+fx*.10,state.aim.y+.025,state.aim.z+fz*.10);
 const target=new THREE.Vector3(eye.x+fx*18,eye.y+Math.sin(pf)*18,eye.z+fz*18);
 state.camera.position.lerp(eye,k);state.aim.lerp(target,k);state.camera.lookAt(state.aim);
 if(state.camera.fov!==72){state.camera.fov=72;state.camera.updateProjectionMatrix()}return}
 const p=state.man.position,k=1-Math.exp(-7*dt),sn=Math.sin(state.orbit),cs=Math.cos(state.orbit),gY=state.groundY||0,ty=1.55+gY+(p.y-gY)*.25,tx=p.x+cs*.8,tz=p.z-sn*.8;let d=8.5;
 const at=()=>[tx+sn*Math.cos(state.pitch)*d,tz+cs*Math.cos(state.pitch)*d];
 if(state.openOn)while(d>3&&openHit(...at(),.3))d-=.5; // do not let the camera enter walls or trunks
 const [x,z]=at(),camY=Math.max(ty+Math.sin(state.pitch)*d,state.openOn?heightAt(x,z)+1.2:0); // lifted over any rising ground behind the player
 state.camera.position.lerp(new THREE.Vector3(x,camY,z),k);state.aim.lerp(new THREE.Vector3(tx,ty,tz),k);state.camera.lookAt(state.aim);
 if(state.camera.fov!==62){state.camera.fov=62;state.camera.updateProjectionMatrix()}}
export const spin=(x,z)=>[x*Math.cos(state.yaw)+z*Math.sin(state.yaw),-x*Math.sin(state.yaw)+z*Math.cos(state.yaw)];
export function openCamera(dt){const P=state.ride.position,driver=false;let [,c,l]=state.VIEWS[state.view];if(state.view===0&&!driver)c=state.ride===state.player&&state.CFG.veh==='army'?[0,9,19]:[0,6,13],l=[0,1.5,-8];
 {const S=1+((state.ride!==state.car?VEH_SCALE:CAR_K)-1)*.8;c=c.map(n=>n*S)} // bigger GLB vehicles need the camera further back
 if(state.drag===null)state.orbit=THREE.MathUtils.damp(state.orbit,0,3,dt);
 state.cab.visible=driver;state.player.visible=!driver;document.body.classList.toggle('cab',driver);
 const a=state.yaw+state.orbit,rot=(x,z)=>[x*Math.cos(a)+z*Math.sin(a),-x*Math.sin(a)+z*Math.cos(a)];
 const e=driver?spin(c[0],c[2]):rot(c[0],c[2]),t=driver?rot(l[0],l[2]):spin(l[0],l[2]);
 const to=new THREE.Vector3(P.x+e[0],c[1]+P.y,P.z+e[1]);
 if(driver)state.camera.position.copy(to);else state.camera.position.lerp(to,1-Math.exp(-6*dt));
 state.aim.set(P.x+t[0],l[1]+P.y,P.z+t[1]);state.camera.lookAt(state.aim);
 const f=vw()<vh()?(driver?84:82):(driver?70:62);if(state.camera.fov!==f){state.camera.fov=f;state.camera.updateProjectionMatrix()}}

export function bootViews() {
state.VIEWS=[['Follow',[0,9,19],[0,1.5,-8]],['Chase',[0,11,24],[0,1,-20]],['Top',[0,48,4],[0,0,-14]],['Side',[25,6,0],[0,3,-2]],['Front',[7,4,-21],[0,3,0]]];
state.view=0;
state.orbit=0;
state.drag=null;
state.aim=new THREE.Vector3(0,2,-17);
document.getElementById('view').textContent=state.VIEWS[0][0].toUpperCase();
document.getElementById('view').onclick=nextView;
addEventListener('keydown',e=>{if(!state.home&&!e.repeat&&e.key.toLowerCase()==='c')nextView()});
state.cv=state.renderer.domElement;
state.cv.addEventListener('pointerdown',e=>{state.drag=gx(e);state.cv.setPointerCapture(e.pointerId)});
state.cv.addEventListener('pointermove',e=>{if(state.drag!==null){state.orbit-=(gx(e)-state.drag)*.01;state.drag=gx(e)}});
for(const n of ['pointerup','pointercancel'])state.cv.addEventListener(n,()=>state.drag=null);
}

export function bootFootCamera() {
state.renderer.domElement.addEventListener('pointerdown',e=>state.lastY=gy(e));
state.renderer.domElement.addEventListener('pointermove',e=>{if(state.drag!==null&&state.foot){const dy=gy(e)-state.lastY;if(fpsOn())state.fpsPitch=Math.max(-.9,Math.min(.9,(state.fpsPitch||0)-dy*.004));else state.pitch=Math.max(-.05,Math.min(.95,state.pitch+dy*.004));state.lastY=gy(e)}});
}
