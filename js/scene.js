import { vw, vh } from './view.js';
import * as THREE from 'three';
import { state } from './state.js';

const touchDevice = () => !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
// software renderers and tiny GPUs must never get the expensive tiers
function weakGpu() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const e = gl.getExtension('WEBGL_debug_renderer_info');
    const n = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
    return /swiftshader|llvmpipe|software|basic render|mali-4|adreno \(tm\) (2|3)\d\d/i.test(n) || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 8192;
  } catch (e) { return false }
}
export function ultraOK() {
  return !touchDevice() && (navigator.deviceMemory || 4) >= 8 && (navigator.hardwareConcurrency || 4) >= 8 && !weakGpu();
}
export function autoTier() {
  let g = 'auto'; try { g = JSON.parse(localStorage.getItem('itg_truck')).gfx || 'auto' } catch (e) {}
  if (g === 'ultra') return ultraOK() ? 'ultra' : 'high';
  if (g !== 'auto') return g;
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4, touch = touchDevice();
  if (mem <= 3 || cores <= 4 || weakGpu()) return 'low';
  if (touch || mem < 8) return 'medium';
  return ultraOK() ? 'ultra' : 'high';
}

export function bootRenderer() {
state.BEND={value:0};
THREE.Material.prototype.onBeforeCompile=function(sh){if(this.isMeshDepthMaterial)return;
 for(const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','bumpMap']){const t=this[k];if(t&&state.aniso&&t.anisotropy<state.aniso){t.anisotropy=state.aniso;t.needsUpdate=true}}if(this.isMeshStandardMaterial)this.envMapIntensity=(this.metalness>.12||this.roughness<.5)?.85:0;sh.uniforms.uBend=state.BEND;
 sh.vertexShader='uniform float uBend;\n'+sh.vertexShader.replace('#include <project_vertex>','vec4 mvPosition=vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nmvPosition=instanceMatrix*mvPosition;\n#endif\nvec4 wp=modelMatrix*mvPosition;float bd=min(wp.z-5.0,0.0);wp.x+=uBend*bd*bd;mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;')};
state.root=document.getElementById('game');
state.scene=new THREE.Scene();
state.scene.background=new THREE.Color(0x8eb5d7);
state.scene.fog=new THREE.Fog(0x9bbbd4,75,260);
state.camera=new THREE.PerspectiveCamera(65,vw()/vh(),.25,800); // near .25 (was .1): 24-bit depth keeps far road/ground edges from shimmering
state.camera.position.set(0,7,14);
state.renderer=undefined;
try {
 state.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,stencil:false,powerPreference:'high-performance'}); // MSAA on every tier; the sample count is chosen by the browser
} catch(err) {
 document.getElementById('overlay').innerHTML='<div class="panel"><h1>3D NOT SUPPORTED</h1><p>This browser or device could not start WebGL. Try the latest Chrome and enable hardware acceleration.</p><button class="primary" onclick="location.reload()">RETRY</button></div>';
 throw err;
}
state.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
state.renderer.setSize(vw(),vh());
state.renderer.shadowMap.enabled=true;
state.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
state.renderer.outputColorSpace=THREE.SRGBColorSpace;
state.renderer.toneMapping=THREE.ACESFilmicToneMapping;
state.renderer.toneMappingExposure=1.02;
state.root.appendChild(state.renderer.domElement);
state.scene.add(new THREE.HemisphereLight(0xe5f2ff,0x506044,2.0));
state.sun=new THREE.DirectionalLight(0xfff1d5,2.2);
state.sun.position.set(-48,46,28);
state.sun.castShadow=true;
state.sun.shadow.mapSize.set(1024,1024);
state.sun.shadow.camera.left=-45;
state.sun.shadow.camera.right=45;
state.sun.shadow.camera.top=65;
state.sun.shadow.camera.bottom=-65;
state.sun.shadow.bias=-.0004;
state.sun.shadow.normalBias=.03;
state.scene.add(state.sun);
}

export function bootQuality() {
// pr = highest pixel ratio the tier may use (real device ratio is used up to this), px = pixel budget per frame,
// aniso = anisotropic filtering, shadow = shadow-map size. Resolution is never cut below the tier's own floor.
state.TIERS={low:{pr:1.5,px:2.5e6,aniso:4,minScale:.9,shadow:1024,ahead:2,density:.5,lod:45,mirror:0,fps:30,fog:.0068,fx:0},
 medium:{pr:2,px:4.5e6,aniso:8,minScale:.85,shadow:2048,ahead:3,density:.75,lod:80,mirror:6,fps:60,fog:.0048,fx:1},
 high:{pr:2.5,px:8.5e6,aniso:12,minScale:.85,shadow:4096,ahead:4,density:1,lod:120,mirror:3,fps:60,fog:.0037,fx:2},
 ultra:{pr:3,px:14e6,aniso:16,minScale:.9,shadow:4096,ahead:5,density:1.15,lod:150,mirror:3,fps:60,fog:.0033,fx:3}};
state.tierName=autoTier();
state.Q=state.TIERS[state.tierName];
state.renderScale=1;
state.aniso=Math.min(state.Q.aniso,state.renderer.capabilities.getMaxAnisotropy());
}
