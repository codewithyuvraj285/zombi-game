import { vw, vh } from './view.js';
import { state } from './state.js';
import { $ } from './controls.js';
import { applySky } from './environment.js';

// Effective pixel ratio: the real device ratio, limited by the tier cap and a pixel budget, times the manual
// resolution choice (CFG.res) and the adaptive scale. The canvas buffer therefore matches the screen, not a stretched smaller image.
export function pixelRatio(){const w=vw(),h=vh(),Q=state.Q,m=Math.max(.5,Math.min(2,+state.CFG.res||1)),dpr=window.devicePixelRatio||1;
 let pr=Math.min(dpr*m,Q.pr*Math.max(1,m));
 pr=Math.min(pr,Math.sqrt(Q.px*Math.max(1,m*m)/(w*h)));
 return Math.max(.75,pr*state.renderScale)}
// anisotropic filtering for every texture already in the scene (new ones are handled in onBeforeCompile)
export function applyAniso(){const max=state.renderer.capabilities.getMaxAnisotropy();state.aniso=Math.min(state.Q.aniso,max);
 const seen=new Set();state.scene.traverse(o=>{for(const m of [].concat(o.material||[]))for(const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','bumpMap']){const t=m[k];if(t&&!seen.has(t)){seen.add(t);if(t.anisotropy!==state.aniso){t.anisotropy=state.aniso;t.needsUpdate=true}}}})}
export function setTier(name){state.tierName=name;state.Q=state.TIERS[name];state.renderScale=1;
 const size=Math.min(state.Q.shadow,state.renderer.capabilities.maxTextureSize);state.sun.castShadow=!!size;
 if(size&&state.sun.shadow.mapSize.x!==size){state.sun.shadow.mapSize.set(size,size);if(state.sun.shadow.map){state.sun.shadow.map.dispose();state.sun.shadow.map=null}}
 state.sun.shadow.normalBias=size>=4096?.02:.03;state.sun.shadow.bias=size>=4096?-.0002:-.0004;
 document.body.classList.toggle('cine',name!=='low');applyAniso();
 state.stream.key='';resizeView();applySky()}
export function resizeView(){const w=vw(),h=vh(),pr=pixelRatio();state.renderer.setPixelRatio(pr);state.renderer.setSize(w,h);
 const c=state.renderer.domElement;state.renderInfo={w:c.width,h:c.height,pr,css:[w,h]}}
// Automatic scaling is gentle: it never goes below the tier's floor, needs two slow windows in a row, moves in 5 % steps and
// recovers slowly. Only after the floor is reached does it drop one quality tier instead of making the picture blurrier.
export function adapt(dt){if(!(dt<.25))return;state.fpsT+=dt;state.fpsN++;if(state.fpsT<2)return;state.fpsRate=state.fpsN/state.fpsT;state.fpsT=state.fpsN=0;
 if(state.showStats){const i=state.renderer.info;$('stats').textContent=`FPS ${state.fpsRate.toFixed(0)} · ${state.tierName} x${state.renderScale.toFixed(2)}\ncanvas ${state.renderInfo.w}x${state.renderInfo.h} · pr ${state.renderInfo.pr.toFixed(2)}\ncalls ${i.render.calls} · tris ${(i.render.triangles/1000).toFixed(0)}k\ngeometries ${i.memory.geometries} · textures ${i.memory.textures}\nchunks ${state.chunks.size} · instances ${state.stream.count}`}
 if(!state.running||state.paused||state.CFG.gfx!=='auto')return;
 if(state.fpsRate<state.Q.fps*.8){state.good=0;state.slow=(state.slow||0)+1;if(state.slow>=2){state.slow=0;if(state.renderScale>state.Q.minScale+.001){state.renderScale=Math.max(state.Q.minScale,state.renderScale-.05);resizeView()}else if(state.tierName!=='low')setTier({ultra:'high',high:'medium',medium:'low'}[state.tierName])}}
 else{state.slow=0;if(state.fpsRate>state.Q.fps*.93&&state.renderScale<1&&++state.good>=6){state.good=0;state.renderScale=Math.min(1,state.renderScale+.05);resizeView()}}}

export function bootQuality() {
state.fpsT=0;
state.fpsN=0;
state.good=0;
state.fpsRate=0;state.fps=false;
state.showStats=false;
}
