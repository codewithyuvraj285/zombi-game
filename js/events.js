// Tiny event bus so the RPG layer can talk to the existing gameplay modules
// without importing them (and without creating fragile module cycles).
const map = new Map();

export function on(name, fn) {
  if (typeof fn !== 'function') return () => {};
  let list = map.get(name);
  if (!list) map.set(name, list = []);
  list.push(fn);
  return () => off(name, fn);
}

export function off(name, fn) {
  const list = map.get(name);
  if (!list) return;
  const i = list.indexOf(fn);
  if (i >= 0) list.splice(i, 1);
}

export function emit(name, data) {
  const list = map.get(name);
  if (!list || !list.length) return;
  // copy so a handler that unsubscribes cannot skip the next listener
  for (const fn of list.slice()) {
    try { fn(data); } catch (e) { console.warn('event handler failed: ' + name, e); }
  }
}
