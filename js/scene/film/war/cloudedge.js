import { come, createBlows, GOLD, horde, keys, poses, span, step, TIDE, W } from './kit.js';

const { sin, cos, PI, hypot, max } = Math;
const H = [0, 1.1, -39], EYE = [0, 6.8, -54], ROSE = [3, 1.6, 1.4], B = 4.1;
const aim = (a, b) => { const d = b.map((x, i) => x - a[i]), h = hypot(...d); return { dir: d.map((x) => x / h), h }; };
const up = { ...W.cast, head: [0, -0.28, 0] }, open = { ...W.wide, hip: [0, -0.1, 0], head: [0, -0.3, 0], R: [-0.82, 0.4, 0.32], L: [0.82, 0.4, 0.32] };
const hyacine = { at: (() => { const pose = poses([[0, W.cast], [2.1, W.cast], [2.65, { ...up, R: [-0.1, -0.1, 0.75], L: [0.1, -0.1, 0.75], hip: [0, -0.18, 0] }], [3.05, up, 'out'], [3.45, open, 'back'], [3.8, open], [4.05, { ...up, R: [-0.3, 0.75, 0.55], L: [0.3, 0.75, 0.55] }, 'snap'], [6, up]]); return (t) => ({ p: [H[0], H[1] + 0.18 * step(3, 3.5, t) * (1 - step(4.3, 4.8, t)), H[2]], yaw: PI, pose: pose(t), wind: 0.05 + 0.05 * step(3, 3.3, t), heat: [...ROSE, 0.06 + 0.18 * step(2.8, 3.4, t) * (1 - step(4.4, 5, t))] }); })() };
export default {
  map: 'cloudedge', time: 6, lead: 'hyacine', room: 2.6, slope: [-25, 0, -29.2, 1.1], actors: { hyacine }, air: { glow: 1.15 },
  blasts: [{ t: 1.5, at: [-5, 0, -32], r: 6 }, { t: 2.05, at: [-6, 0, -45], r: 6 }, { t: 3.55, at: [0, 0, -40], r: 9 }, { t: B + 0.1, at: [0, 0, -52], r: 20 }],
  crowd: [
    { kind: 'soldier', list: horde(50, 101, (R) => { const x = span(R, -2.7, 2.7), z = span(R, -9, -21); return come(x, z, PI + span(R, -0.2, 0.2), span(R, 2, 4), span(R, 0.5, 2)); }) },
    { kind: 'beast', core: TIDE, list: [...horde(110, 103, (R) => { const x = span(R, -7.6, 7.6), z = span(R, -30, -48); return hypot(x, z - H[2]) < 3.4 ? null : come(x, z, span(R, -0.4, 0.4), span(R, 3, 6), span(R, 0.6, 2.4), span(R, 0.9, 1.35)); }), ...horde(34, 107, (R) => come(span(R, -3.9, 3.9), span(R, -50, -66), span(R, -0.15, 0.15), 4, span(R, 1, 3), span(R, 1, 1.6))), ...horde(6, 109, (R, i) => come((i % 2 ? 1 : -1) * span(R, 4.5, 7), span(R, -31, -46), 0, 3, span(R, 1, 2), span(R, 2, 2.6)))] },
  ],
  slow: [[3.14, 3.6, 0.36]], beats: [{ t: 1.5, shake: 0.35, flash: 0.15 }, { t: 2.05, shake: 0.4, flash: 0.18 }, { t: 3.05, at: [0, 3.6, -41], shake: 0.45, flash: 0.25, shock: 0.7 }, { t: 3.9, shake: 0.3, flash: 0.3, warp: 0.1 }, { t: B, at: EYE, shake: 0.7, hold: 0.4, flash: 0.45, warp: 0.2, shock: 1 }], who: [['hyacine', 3.08, 3.6]],
  cam: [[0.1, [0, 2.7, -2], [0, 3, -24], 64], [0.95, [1.6, 2.8, -12], [0, 5.6, -50], 66], [1.7, [2.4, 3.0, -21.5], [0, 4.2, -46], 66], [2.4, [2.7, 2.7, -31.5], [0, 3.4, -43], 60], [2.9, [2.5, 2.6, -37.4], (q) => q.face('hyacine', 2.9), 52], [3.25, [1.5, 2.55, -41.5], (q) => q.face('hyacine', 3.25), 46], [3.6, [-1.0, 2.6, -41.9], (q) => q.face('hyacine', 3.55), 46], [4.05, [-2.4, 3.6, -42.6], [0, 6.2, -54], 66], [4.55, [-0.7, 5.8, -47.5], [0, 6.2, -60], 70], [5.0, [0, 6.0, -53.5], [0, 4, -72], 72], [5.65, [0, 2.8, -59.5], [0, 3, -79], 64]],
  make(q) {
    const b = createBlows(113, 1.1), { out, R } = b, sh = [0, 3.5, -41], heart = [0, 3, -39.8];
    out.things.push({ kind: 'eye', r: 3.2, c: [2.8, 1.2, 2.2], t: 0.1, end: 5.8, at: (t) => [EYE[0], EYE[1] + 0.25 * sin(t * 2), EYE[2]], gaze: (t) => [0, t < 2.4 ? 1 : 2.6, t < 2.4 ? -30 : -39], open: (t) => step(0.45, 1.35, t), burst: (t) => max(0, t - B) });
    for (const [t, to] of [[1.45, [-5.5, 1.1, -33]], [2.0, [-6, 1.1, -45]]]) { const d = aim(EYE, to); out.beams.push({ t, at: EYE, ...d, r: 0.75, c: [3.4, 1.0, 3.0], life: 0.55 }, { t, at: EYE, ...d, r: 0.25, c: [6, 4, 6], life: 0.5 }); b.boom(t + 0.05, to, 0.9, [2.4, 0.7, 2.0]); b.quake(t + 0.05, to, 0.55, TIDE); }
    const big = aim(EYE, sh); for (let i = 0; i < 4; i++) out.beams.push({ t: 2.85 + i * 0.22, at: EYE, ...big, r: 1.1 - i * 0.16, c: [3.2, 1.1, 3.0], life: 0.45 });
    for (const [t, r, w] of [[3.0, 2.6, 0.12], [3.16, 3.8, 0.08], [3.34, 5, 0.06]]) out.decals.push({ t, at: sh, x: [1, 0, 0], y: [0, 1, 0], r, c: ROSE, kind: 'wave', life: 0.7, w });
    out.decals.push({ t: 2.7, at: [0, 3.3, -40.9], x: [1, 0, 0], y: [0, 1, 0], r: 2.7, c: [1.5, 0.75, 0.6], kind: 'sigil', life: 1.6 }, { t: 2.4, at: [0, 1.22, H[2]], r: 4.4, c: ROSE, kind: 'sigil', life: 2.4 }, { t: 3.5, at: [0, 1.2, H[2]], r: 14, c: ROSE, kind: 'wave', life: 0.8, w: 0.1 });
    for (let i = 0; i < 7; i++) { const t = 3.05 + i * 0.07, a = R() * PI * 2; b.splash(t, sh, [cos(a), sin(a), 0.2], 50, [4.6, 2.0, 2.6], 0.55); out.beams.push({ t, at: sh, dir: [cos(a) * 0.8, sin(a) * 0.8 + 0.2, -0.5], h: span(R, 6, 14), r: 0.05, c: [2.6, 1.0, 2.2], life: 0.5 }); }
    const lance = aim(heart, EYE); out.beams.push({ t: 3.9, at: heart, dir: lance.dir, h: lance.h + 14, r: 0.7, c: ROSE, life: 0.75 }, { t: 3.9, at: heart, dir: lance.dir, h: lance.h + 14, r: 0.22, c: [6, 4.6, 4.2], life: 0.7 }); b.splash(B, EYE, [0, 0.2, 1], 340, [5, 2.6, 2.8], 2.4); out.rocks.push({ t: B, n: 50, at: EYE, r: 2, speed: [5, 14], up: 0.6, size: [0.08, 0.4], life: 2.5, c: [0.9, 0.82, 0.95] });
    for (const [y, r] of [[0, 9], [0.4, 14]]) out.decals.push({ t: B + y * 0.2, at: [EYE[0], EYE[1], EYE[2] - y], x: [1, 0, 0], y: [0, 1, 0], r, c: [3.4, 1.8, 2.2], kind: 'wave', life: 0.6, w: 0.08 });
    out.lights.push({ t: 1.45, at: [-5, 3, -32], r: 10, c: [2, 0.8, 2], life: 0.35 }, { t: 2.0, at: [-6, 3, -45], r: 10, c: [2, 0.8, 2], life: 0.35 }, { t: 3.05, at: [0, 3, -40.5], r: 7, c: [0.6, 0.32, 0.3], life: 0.5 }, { t: B, at: EYE, r: 20, c: [2.6, 1.5, 1.8], life: 0.6 });
    out.particles.push({ kind: 'petal', n: 220, t: 2.9, over: 0.9, at: [0, 2.4, -39], box: [3, 1, 3], dir: [0, 0.6, 0], wide: 0.85, speed: [1, 5], life: [1, 2.2], size: [0.03, 0.08], c: [3, 1.5, 1.6], drag: 1, grav: 0.5 }, { kind: 'petal', n: 260, t: B, over: 0.4, at: EYE, box: [4, 3, 1], dir: [0, 0, 1], wide: 0.9, speed: [3, 11], life: [0.9, 2], size: [0.04, 0.11], c: [3.2, 2.0, 1.6], drag: 1.2, grav: 1.2 }, { kind: 'glow', n: 160, t: 0.2, over: 4, at: [0, 3.5, -35], box: [16, 5, 50], dir: [0, 1, 0], wide: 0.5, speed: [0.2, 0.8], life: [0.6, 1.4], size: [0.04, 0.09], c: [2.4, 1.4, 1.8] });
    b.volley(0.3, [0, 2.5, -12], [0, 2, -40], 40, [6, 0.6, 4], GOLD, 1.2); return out;
  },
};
