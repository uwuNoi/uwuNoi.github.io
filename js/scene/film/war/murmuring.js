import { come, createBlows, FIST, horde, keys, OPEN, poses, span, STAND, TIDE, W } from './kit.js';

const { PI, sin, cos } = Math, H = PI / 2, JADE = [0.6, 3, 2.2], A = [0, 0.32, -42], T = 3.05;
const anaxa = { arm: 'gun', edge: JADE, at: (() => {
  const calm = { ...W.rest, head: [0, 0.08, 0] }, aim = { ...STAND, gR: FIST, gL: OPEN, turn: [0.25, 0, 0], head: [-0.2, 0.04, 0], R: [-0.2, 0.08, 0.96], L: [0.22, -0.82, -0.1], eR: [-0.7, -0.7, 0], prop: [-0.27, 1.5, 0.82, 0, 0.02, 1], use: [1, 0], fR: [-0.18, 0, 0.3, -0.3, 0], fL: [0.14, 0, -0.26, 0.4, 0] }, kick = { ...aim, turn: [0.05, -0.1, 0], bend: [0, -0.12, 0], R: [-0.24, 0.42, 0.8], prop: [-0.3, 1.82, 0.62, 0, 0.55, 0.83] };
  const pose = poses([[0, calm], [2.2, calm], [2.75, aim, 'out'], [T, aim], [T + 0.07, kick, 'snap'], [3.5, aim], [3.9, calm]]), yaw = keys([[0, 0], [2.15, 0], [2.7, H, 'io'], [5.4, H]]); return (t) => ({ p: A, yaw: yaw(t), pose: pose(t), wind: 0.05, heat: [...JADE, t > T - 0.25 && t < T + 0.4 ? 0.1 : 0] });
})() };
const GIANT = come(4.7, -42.6, -H, 4, T, 3.5);
export default {
  map: 'murmuring', time: 5.4, lead: 'anaxa', room: 2.4, part: 0.8, air: { glow: 1.3 }, actors: { anaxa },
  crowd: [
    { kind: 'soldier', list: [...horde(34, 111, (R) => come(span(R, -6.5, 0.5), span(R, -35, -52), H + span(R, -0.5, 0.5), 3, span(R, 0.4, 2), 1)), ...horde(12, 113, (R) => come(span(R, -5, 5), span(R, 1, -6), PI + span(R, -0.3, 0.3), 3, span(R, 0.3, 1))), ...horde(8, 115, (R) => come(span(R, -1.2, 1.2), span(R, -8, -30), PI, 3, span(R, 0.6, 1.6)))] },
    { kind: 'beast', core: TIDE, list: [GIANT, ...horde(26, 117, (R) => come(span(R, 5.4, 10), span(R, -38, -47), -H + span(R, -0.15, 0.15), 5, span(R, 2.6, 4), span(R, 1, 1.6))), ...horde(30, 119, (R) => come(span(R, -8.5, -1.5), span(R, -34, -52), -H + span(R, -0.6, 0.6), 5, span(R, 0.8, 2.4), span(R, 0.9, 1.3))), ...horde(20, 121, (R) => come(span(R, -6, 6), span(R, -3, -8), span(R, -0.4, 0.4), 5, span(R, 0.5, 1.3))), ...horde(14, 123, (R) => come(span(R, -1.2, 1.2), span(R, -10, -31), 0, 4, span(R, 0.8, 1.8))), ...horde(36, 125, (R) => come(span(R, -8, 8), span(R, -61, -73), span(R, -0.3, 0.3), 4, span(R, 3, 4.6), span(R, 1, 1.7)))] },
  ],
  blasts: [{ t: 0.85, at: [-3, 0, -26], r: 5 }, { t: T + 0.02, at: [3.4, 0, -42.6], r: 11 }, { t: 4.25, at: [-2, 0, -64], r: 8 }],
  slow: [[2.55, 3.32, 0.22]], beats: [{ t: 0.85, shake: 0.25, flash: 0.1 }, { t: T, at: [3.5, 2.2, -42.4], shake: 0.6, flash: 0.2, warp: 0.1, shock: 0.9 }, { t: 4.25, shake: 0.3, flash: 0.12 }], who: [['anaxa', 2.6, 3.3]],
  cam: [[0.1, [0, 2.7, -2], [0, 3, -24], 64], [0.85, [0.5, 2.3, -14], [0, 2, -36], 68], [1.6, [-0.3, 2.2, -27], [0, 2, -42], 64], [2.2, [-0.6, 1.95, -35.8], [0.3, 1.9, -42], 56], [2.66, [2.2, 1.9, -40.2], (q) => q.face('anaxa', 2.66), 46], [2.94, [1.7, 1.85, -39.9], (q) => q.face('anaxa', 2.94), 42], [3.14, [-0.3, 2.1, -37.8], [2.2, 2.1, -42.8], 66], [3.34, [-0.1, 2.1, -38], [2.3, 2.1, -42.8], 64], [3.58, [1.8, 1.95, -40.4], (q) => q.face('anaxa', 3.58), 46], [3.9, [1.9, 2.4, -44.6], [0.4, 2.4, -58], 66], [4.45, [0.4, 2.3, -55], [0, 3, -74], 68], [5.05, [0, 2.8, -67], [0, 3, -86], 64]],
  make(q) {
    const b = createBlows(127, 0), { out } = b, m = q.lance('anaxa', 0.45, T), d = [1, 0.02, -0.05];
    out.beams.push({ t: T, at: m, r: 0.11, h: 22, dir: d, c: JADE, life: 0.4 }, { t: T, at: m, r: 0.035, h: 24, dir: d, c: [2, 4, 3.4], life: 0.45 });
    b.splash(T, m, d, 60, JADE, 0.35); b.splash(T + 0.02, [3.9, m[1], -42.4], d, 200, JADE, 0.7); out.lights.push({ t: T, at: [2, 2, -42], r: 10, c: [0.2, 1.1, 0.8], life: 0.45 });
    for (const [t, x, r] of [[T + 0.01, 1.6, 0.8], [T + 0.03, 3.4, 1.7], [T + 0.06, 5.4, 2.6]]) out.decals.push({ t, at: [x, m[1], -42.4], r, c: JADE, kind: 'wave', life: 0.55, w: 0.1, x: [0, 0, 1], y: [0, 1, 0] });
    out.decals.push({ t: T + 0.02, at: [4.2, 0.36, -42.6], r: 9, c: JADE.map((x) => x * 0.45), kind: 'wave', life: 0.7, w: 0.08 });
    out.particles.push({ kind: 'spark', n: 240, t: T + 0.05, over: 0.5, at: [7, 2, -42.6], box: [6, 2, 5], dir: [1, 0.4, 0], wide: 0.5, speed: [3, 11], life: [0.4, 1.1], size: [0.015, 0.04], c: JADE, grav: 4 }, { kind: 'petal', n: 260, t: 0, over: 5, at: [0, 3, -36], box: [16, 4, 66], dir: [0.3, -0.3, 0.2], wide: 0.7, speed: [0.3, 1.4], life: [1.2, 2.6], size: [0.03, 0.08], c: [0.4, 1.8, 1.3], grav: 0.3, drag: 0.6 });
    b.boom(0.85, [-4, 0.3, -27], 0.7, JADE); b.boom(4.25, [-2, 0.3, -64], 1.3, JADE); b.quake(4.25, [-2, 0, -64], 0.5, JADE); b.volley(0.4, [-10, 7, -20], [3, 1, -46], 24, [3, 2, 6], JADE, 1.2); return out;
  },
};
