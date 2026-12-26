import { come, createBlows, horde, keys, poses, span, step, TIDE, W } from './kit.js';

const { PI, sin, cos, hypot } = Math, MAUVE = [1.8, 0.6, 3.2], A = [0, 0, -47], T = 3.0;
const castorice = { arm: 'scythe', edge: MAUVE, at: (() => {
  const calm = { ...W.rest, head: [0, 0.14, 0] }, back = { ...W.side0, turn: [-0.95, 0.05, 0] }, cut = { ...W.side1, turn: [0.9, 0.12, 0], head: [-0.8, -0.05, 0] };
  const pose = poses([[0, calm], [2.3, calm], [2.8, back], [T - 0.08, back], [T + 0.1, cut, 'snap'], [3.6, cut], [4.2, calm]]); return (t) => ({ p: A, yaw: 0, pose: pose(t), wind: 0.06, heat: [...MAUVE, 0.05 * step(2.3, 2.8, t) * (1 - step(3.4, 3.9, t))] });
})() };
const PATH = keys([[0, [-3, -12, -73]], [3.15, [-3, -7, -72]], [3.55, [-2.5, 3, -67], 'line'], [3.95, [-1, 5.6, -61], 'line'], [4.3, [1.2, 4.6, -55], 'line'], [4.65, [0.8, 5.6, -46], 'line'], [5.1, [-1, 8, -34], 'line'], [5.8, [-3, 14, -12], 'line'], [7.8, [-6, 30, 36], 'line']]);
export default {
  map: 'dragonbone', time: 5.8, lead: 'castorice', room: 2.6, air: { glow: 1.4 }, actors: { castorice },
  crowd: [
    { kind: 'soldier', list: horde(26, 151, (R) => come(span(R, -6, 6), span(R, -9, -36), PI + span(R, -0.4, 0.4), 3, span(R, 0.6, 2))) },
    { kind: 'beast', core: TIDE, list: [...horde(100, 153, (R) => come(span(R, -8, 8), span(R, -12, -40), span(R, -0.5, 0.5), 5, span(R, 0.8, 3), span(R, 0.9, 1.4))), ...horde(44, 155, (R, i) => { const g = (i / 44) * PI * 2 + 0.2 * R(), r = span(R, 2.8, 6.8); return come(sin(g) * r, -47 + cos(g) * r, g + PI, 5, span(R, 2.6, 3.1), span(R, 0.95, 1.35)); }), ...horde(70, 157, (R) => come(span(R, -8, 8), span(R, -54, -74), span(R, -0.3, 0.3), 5, span(R, 2, 3.6), span(R, 1, 1.8)))] },
  ],
  blasts: [{ t: 1.0, at: [-4, 0, -22], r: 5 }, { t: T + 0.04, at: A, r: 10 }, { t: 3.55, at: [-2, 0, -61], r: 11 }, { t: 4.15, at: [2, 0, -70], r: 9 }, { t: 4.5, at: [1, 0, -37], r: 9 }],
  slow: [[2.65, 3.22, 0.2]], beats: [{ t: 1.0, shake: 0.25, flash: 0.1 }, { t: T, at: [0, 1.3, -47], shake: 0.45, flash: 0.12, warp: 0.08, shock: 0.9 }, { t: 3.5, at: [-3, 2, -62], shake: 0.7, flash: 0.3, shock: 0.6 }, { t: 4.2, shake: 0.6, warp: 0.08 }], who: [['castorice', 2.7, 3.25]],
  cam: [[0.1, [0, 2.7, -2], [0, 3, -24], 64], [0.9, [0.6, 2.4, -15], [0, 2, -36], 66], [1.7, [-0.5, 2.2, -29], [0, 1.8, -47], 64], [2.3, [1.0, 1.8, -39.6], [0, 1.4, -47], 56], [2.75, [1.5, 1.6, -43.6], (q) => q.face('castorice', 2.75), 46], [3.0, [0.2, 1.7, -43.0], [0, 1.3, -47], 56], [3.25, [-1.7, 1.8, -44.2], (q) => q.face('castorice', 3.25), 54], [3.6, [-2.3, 2.2, -47.6], [-2.6, 4, -64], 68], [4.0, [-1, 1.9, -49.5], [-0.3, 5.4, -61], 72], [4.45, [0, 2.1, -53.5], [1, 5.2, -61], 74], [4.9, [0.6, 2.5, -63], [0, 3.6, -82], 70], [5.45, [0, 2.8, -71], [0, 3, -90], 64]],
  make(q) {
    const b = createBlows(159, 0), { out } = b;
    out.trails.push({ t0: T - 0.1, t1: T + 0.14, at: (t) => [q.lance('castorice', 0.5, t), q.lance('castorice', 1.75, t)], c: [1.6, 0.45, 2.8], life: 0.35, steps: 56 });
    for (const [y, r, t, k] of [[1.1, 7, T + 0.02, 1.2], [0.12, 11, T + 0.04, 1], [1.4, 14, T + 0.08, 0.6]]) out.decals.push({ t, at: [0, y, A[2]], r, c: MAUVE.map((x) => x * k * 0.5), kind: 'wave', life: 0.7, w: 0.14 });
    b.splash(T, [0, 1.2, -46], [0, 0.4, 0.3], 90, MAUVE, 0.5); out.lights.push({ t: T, at: [0, 2, -46], r: 9, c: [0.6, 0.2, 1.2], life: 0.5 });
    out.things.push({ kind: 'dragon', skin: 'bone', r: 1.5, len: 26, wing: 6.5, lag: 1.3, t: 3.15, end: 7, at: PATH });
    b.quake(3.3, [-3.8, 0, -64.5], 1, MAUVE); b.boom(3.32, [-3.8, 0, -64.5], 1, [1.4, 0.5, 2.6]); b.quake(3.55, [-2, 0, -61], 0.6, MAUVE); b.boom(4.15, [6.5, 0.3, -68], 0.6, MAUVE); b.boom(4.5, [2, 0.3, -38], 0.8, MAUVE); b.boom(1.0, [-4, 0.3, -22], 0.9);
    for (const t of [3.55, 3.9, 4.3, 4.65]) { const p = PATH(t); out.particles.push({ kind: 'petal', n: 110, t, over: 0.35, at: p, box: [6, 3, 6], dir: [0, -0.3, 0], wide: 0.9, speed: [0.5, 3], life: [0.9, 2], size: [0.06, 0.15], c: [2.4, 0.8, 4], drag: 1, grav: 0.5 }); out.lights.push({ t, at: p, r: 14, c: [0.9, 0.4, 2], life: 0.4 }); }
    out.particles.push({ kind: 'petal', n: 220, t: T + 0.02, over: 0.3, at: [0, 1.4, A[2]], box: [8, 1.6, 8], dir: [0, 0.6, 0], wide: 0.9, speed: [1, 6], life: [0.8, 2], size: [0.04, 0.1], c: MAUVE, drag: 1.4, grav: 0.6 }, { kind: 'petal', n: 260, t: 0, over: 5, at: [0, 2.5, -40], box: [14, 4, 64], dir: [0.2, 0.2, 0.3], wide: 0.8, speed: [0.3, 1.2], life: [1.2, 2.4], size: [0.03, 0.08], c: [1.8, 0.7, 3] }); return out;
  },
};
