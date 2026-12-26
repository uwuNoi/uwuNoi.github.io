import { come, createBlows, GOLD, horde, span, step, TIDE } from './kit.js';

const { PI } = Math, SUN = [4.2, 2.6, 0.7], BOLT = [2.4, 3, 5], STRIKES = [[0.4, -2.5, -17], [0.85, 4, -31], [1.35, -4, -36], [1.8, -2.5, -49], [2.25, 4.5, -61]];
const DECKS = [[0, 4, -7, 4], [1, -9, -23, 2.1], [0, -25, -37, 5], [-1, -39, -51, 2.1], [0, -53, -68, 6]], AREA = [14, 30, 70, 30, 100], on = (R) => { let k = R() * 244, i = 0; while (k > AREA[i]) k -= AREA[i++]; const [x, z0, z1, w] = DECKS[i]; return [x + span(R, -w, w), span(R, z0, z1)]; };
export default {
  map: 'fortress', time: 3.4, part: 0.7, air: { glow: 0.9, top: 0x121a2c, mid: 0x28364e, low: 0x6a6650, deep: 0x5a4c30, halo: 0x9a8a50, sunny: [0.68, 0.7, 0.82], shadow: 0x3a4660, bounce: 0x5a5448, cloud: 0.85, puff: 1 },
  crowd: [
    { kind: 'soldier', list: horde(90, 161, (R) => { const [x, z] = on(R); return come(x, z, PI + span(R, -0.15, 0.15), 5, span(R, 1.4, 3.2)); }) },
    { kind: 'beast', core: TIDE, list: horde(100, 163, (R) => { const [x, z] = on(R); return z > -12 ? null : come(x, z - 1.5, span(R, -0.3, 0.3), 4, span(R, 0.6, 2.4), span(R, 0.9, 1.7)); }) },
  ],
  blasts: STRIKES.map(([t, x, z]) => ({ t, at: [x, 0, z], r: 5.5 })),
  beats: [...STRIKES.map(([t]) => ({ t, shake: 0.35, flash: 0.2 })), { t: 2.55, shake: 0.2, warp: 0.06, shock: 0.6, at: [0, 30, -82] }],
  cam: [[0.1, [0, 2.7, -2], [0, 3, -24], 64], [0.7, [0.8, 3.2, -12], [0, 4, -36], 68], [1.35, [-0.4, 2.6, -24], [0, 6, -50], 68], [2.0, [-0.6, 2.2, -36], [0, 15, -64], 72], [2.55, [-0.2, 2.5, -46], [0, 19, -72], 72], [3.05, [0, 2.8, -57], [0, 4.5, -76], 64]],
  make() {
    const b = createBlows(167, 0), { out, R } = b;
    for (const [t, x, z] of STRIKES) { out.beams.push({ t, at: [x, 0, z], r: 0.9, h: 60, dir: [0, 1, 0], c: [2, 1.3, 0.35], life: 0.7 }, { t, at: [x, 0, z], r: 0.25, h: 60, dir: [0, 1, 0], c: [7, 5, 2], life: 0.55 }); b.splash(t, [x, 0.6, z], [0, 1, 0], 90, SUN, 0.55); b.boom(t + 0.03, [x, 0.2, z], 0.4, [1.8, 0.9, 0.2]); out.decals.push({ t, at: [x, 0.05, z], r: 7, c: SUN, kind: 'wave', life: 0.6, w: 0.18 }, { t, at: [x, 0.04, z], r: 3.5, c: GOLD, kind: 'crack', life: 5 }); out.lights.push({ t, at: [x, 3, z], r: 16, c: [2.8, 1.8, 0.5], life: 0.45 }); }
    for (const [t, x, z] of [[0.15, -22, -70], [0.65, 18, -55], [1.15, -16, -90], [1.6, 24, -80], [2.1, -20, -60], [2.6, 14, -95]]) { let p = [x, 46, z]; for (let i = 0; i < 7; i++) { const n = [p[0] + span(R, -4, 4), p[1] - span(R, 4, 7), p[2] + span(R, -2, 2)], d = n.map((v, j) => v - p[j]), h = Math.hypot(...d); out.beams.push({ t, at: p, r: 0.22, h, dir: d.map((v) => v / h), c: BOLT, life: 0.3 }, { t: t + 0.1, at: p, r: 0.1, h, dir: d.map((v) => v / h), c: BOLT, life: 0.2 }); p = n; } }
    out.things.push({ kind: 'eye', r: 4.2, c: [3.6, 2.2, 0.5], t: -1, end: 9, at: () => [0, 30, -82], gaze: (t) => [0, 3, -2 - 17 * t], open: (t) => 0.06 + 0.94 * step(0.9, 2.3, t) });
    out.decals.push({ t: 1.7, at: [0, 30, -84], r: 17, c: [2.4, 1.6, 0.4], kind: 'sigil', life: 4, x: [1, 0, 0], y: [0, 1, 0] });
    out.particles.push({ kind: 'spark', n: 700, t: 0, over: 3.2, at: [0, 9, -34], box: [20, 6, 68], dir: [0.55, -1, 0.3], wide: 0.04, speed: [16, 24], life: [0.45, 0.7], size: [0.012, 0.02], c: [0.9, 1.1, 1.5] }, { kind: 'ember', n: 200, t: 0, over: 3.2, at: [0, 2, -36], box: [12, 4, 60], dir: [1, 0.3, 0], wide: 0.4, speed: [2, 6], life: [0.6, 1.4], size: [0.012, 0.035], c: SUN }); return out;
  },
};
