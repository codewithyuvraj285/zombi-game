// Forces the game to always draw in landscape. On a phone held upright (and when the browser cannot lock the
// screen) the whole page is rotated 90deg, and every size / pointer position is converted to game space.
export const V = { rot: false, w: innerWidth, h: innerHeight, pw: innerWidth };
const coarse = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
export const vw = () => V.w, vh = () => V.h;
export const gx = e => V.rot ? e.clientY : e.clientX;
export const gy = e => V.rot ? V.pw - e.clientX : e.clientY;
export function rectOf(el) {
  const b = el.getBoundingClientRect();
  return V.rot ? { left: b.top, top: V.pw - b.right, width: b.height, height: b.width } : b;
}

// Media queries are evaluated against the real (upright) window; while rotated, re-evaluate them for the game's size.
const orig = new WeakMap();
function test(q, W, H) {
  return q.split(',').some(part => part.split(/\s+and\s+/).every(f => {
    f = f.trim().replace(/^\(|\)$/g, '').replace(/\s+/g, '');
    if (f === 'screen' || f === 'all') return true;
    if (f === 'orientation:landscape') return W >= H;
    if (f === 'orientation:portrait') return W < H;
    const m = f.match(/^(min|max)-(width|height):([\d.]+)px$/);
    if (m) { const v = m[2] === 'width' ? W : H; return m[1] === 'min' ? v >= +m[3] : v <= +m[3] }
    try { return matchMedia('(' + f + ')').matches } catch (e) { return true }
  }));
}
function fixMedia() {
  for (const sh of document.styleSheets) {
    let rules; try { rules = sh.cssRules } catch (e) { continue }
    for (const r of rules) {
      if (r.type !== 4) continue; // CSSMediaRule
      if (!orig.has(r)) orig.set(r, r.media.mediaText);
      const o = orig.get(r);
      r.media.mediaText = V.rot ? (test(o, V.w, V.h) ? 'all' : 'not all') : o;
    }
  }
}

function measure() {
  const W = innerWidth, H = innerHeight, rot = coarse && H > W, was = V.rot;
  V.pw = W; V.rot = rot; V.w = rot ? H : W; V.h = rot ? W : H;
  const s = document.documentElement.style;
  s.setProperty('--gw', V.w + 'px'); s.setProperty('--gh', V.h + 'px'); s.setProperty('--pw', W + 'px');
  s.setProperty('--vw', V.w / 100 + 'px'); s.setProperty('--vh', V.h / 100 + 'px');
  // UI scale: 1.0 at 860x400, shrinks for small phones, grows for tablets / desktop.
  s.setProperty('--u', Math.max(.68, Math.min(1.55, Math.min(V.w / 860, V.h / 400))).toFixed(3));
  document.documentElement.classList.toggle('rot', rot);
  if (rot !== was || rot) fixMedia();
}
addEventListener('resize', measure);
addEventListener('orientationchange', () => setTimeout(measure, 150));
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', measure); else measure();
measure();
