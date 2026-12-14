import * as THREE from 'three';
import { state } from './state.js';

export const still=m=>{m.onBeforeCompile=()=>{};return m};
// k > 1 draws the same picture on a k-times larger canvas (crisper lines, same layout); 4 = old default filtering, raised later per tier
export const canvasTex=(w,h,draw,k=1)=>{const c=document.createElement('canvas');c.width=w*k;c.height=h*k;const g=c.getContext('2d');if(k!==1)g.scale(k,k);draw(g,w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=4;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;return t};
export const rnd=()=>{state.seed=state.seed+0x6D2B79F5|0;let t=Math.imul(state.seed^state.seed>>>15,1|state.seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export const R=(a,b)=>a+rnd()*(b-a);
export const pick=a=>a[rnd()*a.length|0];

export function bootHelpers() {
state.seed=1;
}
