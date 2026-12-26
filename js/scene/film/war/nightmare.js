import { come, createBlows, horde, RED, span, TIDE } from './kit.js';
import { spline } from '../time.js';

const DARK = [1.1, 0.08, 0.55];
const fly = spline([[0, 3, 8, -62], [0.7, 1.2, 5.6, -36], [1.35, 0, 4.8, -22], [2.0, -2, 5.6, -6], [2.8, -4, 9, 14], [3.6, -5, 13, 34]]), head = (t) => fly(Math.min(3.6, Math.max(0, t))).slice(1);
const BOOMS = [[0.35, 4.6, -22, 0.6], [0.75, -4.8, -28, 0.7], [1.15, 4.4, -37, 0.6], [1.55, -4.6, -45, 0.7], [1.95, 4.8, -52, 0.6], [2.35, -4.4, -59, 0.6]];
export default {
  map: 'nightmare', time: 3.4, part: 1.1, blasts: [{ t: 0.75, at: [-3.4, 0, -23], r: 4 }, { t: 1.55, at: [-3, 0, -37], r: 4 }, { t: 2.3, at: [-3.2, 0, -50], r: 4.5 }],
  crowd: [{ kind: 'beast', core: TIDE, list: [...horde(120, 161, (R) => come(span(R, -3.4, 3.4), span(R, -9, -60), span(R, -0.3, 0.3), span(R, 4, 7), span(R, 0.8, 3), span(R, 0.7, 1.3))), ...horde(30, 163, (R, i) => { const s = i % 2 ? 1 : -1; return come(s * span(R, 4.6, 8.5), -8 - i * 1.9 - 2 * R(), -s * span(R, 0.25, 0.7), span(R, 1.5, 3), span(R, 1.5, 3.4), span(R, 2.5, 4)); }), ...horde(60, 167, (R, i) => { const s = i % 2 ? 1 : -1; return come(s * span(R, 3.6, 7), span(R, -10, -60), -s * span(R, 0.3, 0.8), span(R, 2, 4), span(R, 1, 3), span(R, 0.9, 1.6)); })] }],
  beats: BOOMS.map(([t]) => ({ t, shake: 0.3, flash: 0.08 })).concat({ t: 1.38, shake: 0.6, warp: 0.12 }),
  cam: [[0.1, [0, 2.7, -2], [0, 3, -24], 64], [0.6, [-0.9, 2.0, -10], [0.5, 4, -32], 70], [1.05, [0.9, 1.5, -18], [0.4, 4.4, -32], 76, -0.08], [1.45, [0.4, 1.7, -25], [-0.8, 4, -38], 76, 0.06], [1.9, [-1.1, 2.3, -33], [0.6, 2, -48], 72, 0.1], [2.4, [0.8, 1.8, -42], [-0.3, 3, -60], 72, -0.08], [3.05, [0, 2.8, -53], [0, 3, -74], 64]],
  make() {
    const b = createBlows(161, 0), { out } = b; for (const [t, x, z, k] of BOOMS) { b.boom(t, [x, 0.5, z], k, DARK); b.quake(t, [x, 0, z], k * 0.5, RED); }
    out.things.push({ kind: 'dragon', skin: 'tide', r: 1.2, len: 28, wing: 8, lag: 1.3, t: 0, end: 3.6, at: head });
    for (let i = 0; i < 16; i++) { const t = 0.2 + i * 0.16, p = head(t); out.particles.push({ kind: 'smoke', n: 5, t, at: [p[0], p[1] - 0.8, p[2]], box: [1.4, 0.8, 1.4], speed: [0.3, 1.5], life: [0.6, 1.2], size: [0.8, 1.6], grow: 2, c: [0.08, 0.03, 0.14] }); }
    b.volley(0.1, [0, 24, -100], [0, 0, -36], 40, [30, 8, 24], [4, 0.5, 2.4], 1.6);
    out.particles.push({ kind: 'ember', n: 420, t: 0, over: 2.8, at: [0, 2, -34], box: [14, 5, 58], dir: [0, 1, 0.3], wide: 0.6, speed: [0.6, 2.5], life: [0.8, 2], size: [0.015, 0.05], c: [3.4, 0.5, 1.8], grav: -0.6 }); return out;
  },
};
