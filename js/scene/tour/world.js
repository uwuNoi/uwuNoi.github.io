import { MAPS as RAW, ORDER } from './maps.js';
import { VISTA } from './vista.js';

export { ORDER };
export const WORLD = Object.fromEntries(Object.keys(RAW).map((n) => { const d = RAW[n], v = VISTA[n] ?? {}; return [n, { ...d, ...v, air: { ...d.air, ...v.air }, look: { ...d.look, ...v.look, pal: { ...d.look?.pal, ...v.look?.pal } } }]; }));
