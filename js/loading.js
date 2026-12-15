// Tracks the character model downloads so START can show a real loading percentage.
import { state } from './state.js';

const items = {};
// approx = rough file size in bytes, used when the server does not report a length
export function track(name, approx) {
  const it = items[name] = { p: 0, done: false, approx };
  return {
    progress: e => { if (it.done) return; const t = e && e.lengthComputable && e.total ? e.total : approx; it.p = Math.min(.99, (e.loaded || 0) / t) },
    finish: () => { it.p = 1; it.done = true },
  };
}
// 0..1 across every model that is being downloaded
export function assetProgress() {
  const v = Object.values(items);
  return v.length ? v.reduce((a, i) => a + (i.done ? 1 : i.p), 0) / v.length : 1;
}
export const assetsReady = () => Object.values(items).every(i => i.done);

const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const frame = () => new Promise(r => requestAnimationFrame(() => r()));

function show(p, txt) {
  const pct = Math.max(0, Math.min(100, Math.round(p)));
  $('ldBar').style.width = pct + '%'; $('ldPct').textContent = pct + '%';
  if (txt) $('ldTxt').textContent = txt;
}

// Full-screen loading screen: models 0-85 %, then building the village 85-100 %.
// build() does the heavy synchronous start-up work and runs once the screen has been painted.
export async function runLoader(build) {
  const L = $('loader'); L.style.display = 'flex'; state.loading = true;
  let shown = 0; const t0 = performance.now();
  show(0, 'Downloading characters…');
  const tips = ['Tap the bag (or press I) to check weapons and ammo.', 'Press Tab to open or hide the full dashboard.', 'Press L for the flashlight after dark.', 'Walk up to the truck and tap ENTER to drive.', 'Headshots and the knife save ammo.'];
  $('ldTip').textContent = tips[Math.random() * tips.length | 0];
  // the bar eases toward the real download progress and never goes backwards
  while (!assetsReady()) {
    shown += Math.max(0, assetProgress() * 85 - shown) * .3;
    show(shown, 'Downloading characters…');
    await wait(60);
  }
  // Do not fake the final percentage: the menu stays hidden until every tracked GLB
  // has either loaded and been prepared, or has failed and selected its fallback.
  show(90, 'Preparing characters, vehicles and world…'); await frame(); await frame();
  try {
    build();
    // Let Three.js finish a frame with all prepared assets before revealing the menu.
    await frame(); await frame();
    show(100, 'Ready');
    await wait(350);
  } finally {
    L.style.display = 'none';
    state.loading = false;
  }
}
