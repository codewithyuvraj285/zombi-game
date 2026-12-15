// One shared interaction prompt for the RPG layer (guild, fruits, crates, survivors).
// Existing pick-up / enter-vehicle behaviour is untouched: callers ask this module
// first and only fall through to the old actions when nothing here handled the press.
import { state } from './state.js';

const handlers = [];
let root = null;

export function bootInteract() {
  root = document.createElement('button');
  root.id = 'rpgPrompt';
  root.type = 'button';
  root.style.display = 'none';
  root.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); tryInteract(); });
  document.body.appendChild(root);
}

export function addInteraction(handler) {
  if (!handler || typeof handler.prompt !== 'function' || typeof handler.run !== 'function') return;
  handlers.push(handler);
  handlers.sort((a, b) => (b.priority || 0) - (a.priority || 0));
}

function blockedNow() {
  return !state.openOn || state.home || state.paused || state.rpgModal || state.invOpen || state.gameOver;
}

export function pickInteraction() {
  if (blockedNow()) return null;
  for (const h of handlers) {
    try {
      const label = h.prompt();
      if (label) return { handler: h, label: typeof label === 'string' ? label : (label.label || '') };
    } catch (e) { /* a broken handler must never stop the others */ }
  }
  return null;
}

export function tryInteract() {
  const pick = pickInteraction();
  if (!pick) return false;
  try { return pick.handler.run() !== false; }
  catch (e) { console.warn('interaction failed', e); return false; }
}

export function updatePrompt() {
  if (!root) return;
  const pick = pickInteraction();
  if (!pick) {
    if (root.style.display !== 'none') { root.style.display = 'none'; root.dataset.k = ''; }
    return;
  }
  const label = pick.label || 'INTERACT';
  if (root.dataset.k !== label) {
    root.dataset.k = label;
    root.innerHTML = '<b>E</b><span>' + label + '</span>';
  }
  if (root.style.display !== 'flex') root.style.display = 'flex';
}
