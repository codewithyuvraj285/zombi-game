// Generated UI icons (transparent SVG images in assets/ui). Used instead of emoji characters.
export const ICON = n => new URL('../assets/ui/' + n + '.svg', import.meta.url).href;
export const icon = (n, cls = 'ico') => `<img class="${cls}" src="${ICON(n)}" alt="" draggable="false">`;
