import { come, createBlows, horde, RED, span, TIDE } from './kit.js';
import { spline } from '../time.js';

const { sin, cos, PI, max, min } = Math;
const DARK = [1.1, 0.08, 0.55], ROSE = [2.2, 0.3, 0.42], PALE = [1.3, 1.1, 1.7], WAKE = 4.3, FALL = 6.5;
const fly = spline([[2.6, 15, 3, -66], [3.6, 11, 8, -50], [4.6, 3, 11.5, -45], [5.6, -7, 10.5, -50], [6.6, -13, 13, -60], [7.6, -17, 20, -74]]), head = (t) => fly(min(7.6, max(2.6, t))).slice(1);
const BOOMS = [[1.7, 4.8, -26, 0.45], [WAKE, -4.8, -40, 0.6], [FALL, 5.6, -51, 0.45]];
export default {
  map: 'nightmare', time: 8.7, part: 1.1, exit: { at: [0, 4.3, -60.4], size: 3.1, kind: 'disc', c: [3.0, 0.7, 0.9] }, blasts: BOOMS.map(([t, x, z]) => ({ t, at: [x, 0, z], r: 4 })),
  crowd: [{ kind: 'beast', core: TIDE, list: [...horde(34, 161, (R, i) => { const s = i % 2 ? 1 : -1; return come(s * span(R, 3.4, 4.6), span(R, -40, -58), -s * span(R, 0.4, 0.9), span(R, 1.5, 3), span(R, 2, 5), span(R, 0.8, 1.2)); })] }],
  slow: [[WAKE, 4.9, 0.6]], beats: [{ t: 1.7, shake: 0.12 }, { t: WAKE, at: [0, 6, -46], shake: 0.4, flash: 0.1, warp: 0.1, shock: 0.6 }, { t: FALL, shake: 0.3, flash: 0.06 }],
  cam: [[0.1, [0, 2.7, -2], [0, 3, -24], 64], [0.9, [0.1, 2.8, -9.5], [0, 3.8, -34], 62], [2.0, [1.3, 2.5, -16.5], [-0.8, 4.4, -40], 58], [3.2, [1.0, 2.2, -23], [-0.6, 5, -46], 54], [4.3, [-0.5, 2.0, -28.5], [0.4, 6.4, -50], 54], [5.3, [-1.0, 2.1, -34], [0.2, 6.2, -56], 57], [6.4, [-0.4, 3.4, -41], [0, 6.4, -62], 60], [7.4, [0, 5.9, -49.5], [0, 7.2, -70], 63], [8.45, [0, 7.05, -58.6], [0, 7.3, -80], 64]],
  make() {
    const b = createBlows(161, 0), { out, R } = b; for (const [t, x, z, k] of BOOMS) { b.boom(t, [x, 0.3, z], k, DARK); b.quake(t, [x, 0, z], k * 0.5, RED); }
    for (let i = 0; i < 64; i++) { const s = i % 2 ? 1 : -1, z = -13 - (i / 64) * 42 - 1.5 * R(), a = span(R, 0.35, 1.25), d = span(R, 5, 9.5), t = 0.4 + (-z - 13) * 0.075 + 0.3 * R(), l = span(R, 1.2, 3.8); out.crystals.push({ t, out: FALL + (z + 55) * 0.012 + R() * 0.5, at: [s * cos(a) * d, 1.4 + sin(a) * d * 0.95, z], dir: [s * span(R, -0.5, 0.2), 1, span(R, -0.4, 0.4)], len: l, r: l * span(R, 0.07, 0.13), c: i % 3 ? ROSE : PALE, seed: R(), rise: 0.5 }); }
    for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2, d = 6.2 + 1.2 * (i % 2); out.crystals.push({ t: WAKE + i * 0.022, out: FALL + 0.2 + i * 0.02, at: [cos(a) * d, 7.6 + sin(a) * d, -54], dir: [cos(a), sin(a), 0.25], len: span(R, 1.6, 3), r: 0.24, c: ROSE, seed: R(), rise: 0.35 }); }
    out.decals.push({ t: WAKE, at: [0, 7.4, -55], r: 13, c: ROSE, kind: 'wave', life: 1.3, w: 0.06, x: [1, 0, 0], y: [0, 1, 0] }, { t: WAKE - 0.3, at: [0, 7.4, -56], r: 5.4, c: [1.5, 0.2, 0.32], kind: 'sigil', life: 4, x: [1, 0, 0], y: [0, 1, 0] }); out.lights.push({ t: WAKE, at: [0, 6, -48], r: 22, c: [2.2, 0.3, 0.45], life: 1.1 });
    out.things.push({ kind: 'wyrm', skin: 'tide', r: 1, len: 24, wing: 7, lag: 1.3, t: 2.6, end: 7.6, at: head });
    out.particles.push({ kind: 'glow', n: 160, t: FALL, over: 0.7, at: [0, 5, -46], box: [16, 8, 24], dir: [0, -1, 0], wide: 0.5, speed: [0.6, 3], life: [0.9, 2], size: [0.03, 0.08], c: ROSE }, { kind: 'ember', n: 380, t: 0, over: 7.6, at: [0, 2, -34], box: [14, 5, 58], dir: [0, 1, 0.3], wide: 0.6, speed: [0.4, 1.8], life: [1, 2.4], size: [0.015, 0.045], c: [3.4, 0.4, 0.9], grav: -0.5 }); return out;
  },
};
