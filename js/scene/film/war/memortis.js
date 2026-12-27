import { come, createBlows, GOLD, HANG, horde, P, poses, run, span, TIDE, W } from './kit.js';

const { sin, cos } = Math;
const G = -8.86, C = [21, -57], arc = (a, r, y = 0) => [C[0] + cos(a) * r, y, C[1] + sin(a) * r], VIOLET = [2.2, 0.8, 3.4];
const swing = (t, a, b) => [[t - 0.3, a], [t - 0.08, a], [t + 0.05, b, 'snap'], [t + 0.38, b]];
const hero = (r, off, hits, ph) => (t) => { const a = 0.5 + 0.21 * t - off, gait = run(((a - 0.2) * r + ph) * 1.35, 0.86); return { p: arc(a, r), yaw: -a, pose: poses([[0, gait], [hits[0][0] - 0.3, gait], ...hits, [hits.at(-1)[0] + 0.5, gait]])(t), wind: 0.06, heat: [...GOLD, 0.08] }; };
const mydei = { at: hero(14.7, 0, swing(3.1, HANG, P.punch), 0) };
const phainon = { arm: 'great', edge: [3.0, 1.9, 0.6], at: hero(13.4, 0.17, swing(4.4, W.side0, W.side1), 2) };
const castorice = { arm: 'scythe', edge: [2.0, 0.8, 3.0], at: hero(14.9, 0.34, swing(5.7, W.side0, W.side1), 4) };
const ANG = (t, off) => 0.5 + 0.21 * t - off + 0.13, HITS = [[3.12, 'mydei', ANG(3.1, 0), 14.6, GOLD], [4.42, 'phainon', ANG(4.4, 0.17), 13.4, GOLD], [5.72, 'castorice', ANG(5.7, 0.34), 14.8, VIOLET]];
export default {
  map: 'memortis', time: 9, lead: 'phainon', room: 1.8, part: 1.1, air: { glow: 0.6, mist: 0.04, sunny: [0.84, 0.94, 0.9] }, ground: G, exit: { at: [-11, -3, -62], size: 3.1, kind: 'disc', c: [1.2, 2.0, 3.4] }, actors: { mydei, phainon, castorice }, blasts: HITS.map(([t, , a, r]) => { const p = arc(a, r); return { t, at: [p[0], 0, p[2]], r: 4.6 }; }),
  crowd: [{ kind: 'beast', core: TIDE, list: HITS.flatMap(([t, , a, r], j) => horde(12, 171 + j, (R, i) => { const g = a + span(R, 0.02, 0.3), p = arc(g, r + span(R, -2.4, 1)); return come(p[0], p[2], Math.PI - g + span(R, -0.3, 0.3), span(R, 1.6, 2.6), t - 0.15, span(R, 0.85, 1.15)); })) }],
  slow: [[3.06, 3.3, 0.5], [4.36, 4.6, 0.5], [5.66, 5.9, 0.5]], beats: HITS.map(([t]) => ({ t, shake: 0.22, flash: 0.05, warp: 0.05, shock: 0.4 })),
  cam: [[0.1, [0, 2.7 - G, -2], [0, 3 - G, -24], 64], [0.9, [1.6, 2.2 - G, -9], [7, -1.5 - G, -36], 62], [2.0, [15, 7.4, -23], [25, 1.6, -46], 56], [3.1, [27.2, 4.9, -35.4], [25.8, 1.0, -44], 44], [4.4, [24.8, 5.1, -34.8], [23.6, 1.0, -44], 42], [5.7, [21.6, 5.6, -34.4], [21.0, 1.1, -44], 43], [6.3, [15, 7.6, -31], [12, 3.4, -48], 50], [6.95, [7, 8.4, -33], [-1, 6.4, -52], 57], [7.6, [-1.6, 8.0, -40], [-9, 7.8, -60], 62], [8.75, [-11, 8.55, -60.4], [-11, 8.8, -84], 64]],
  make(q) {
    const b = createBlows(171, 0), { out, R } = b; for (const [t, who, a, r, c] of HITS) { const p = arc(a, r), n = [-sin(a), 0.35, cos(a)]; b.quake(t, p, 0.28, c); b.splash(t, [p[0], 1.1, p[2]], n, 70, c.map((v) => v * 0.7), 0.4); out.lights.push({ t, at: [p[0], 2, p[2] + 1], r: 7, c: c.map((v) => v * 0.4), life: 0.3 }); if (who === 'mydei') out.trails.push({ t0: t - 0.14, t1: t + 0.14, at: (s) => { const h = q.spot(who, 'handR', s); return [[h[0], h[1] - 0.14, h[2]], [h[0], h[1] + 0.14, h[2]]]; }, c: [3.2, 1.5, 0.4], life: 0.26, steps: 30 }); else out.trails.push({ t0: t - 0.12, t1: t + 0.2, at: (s) => [q.lance(who, 0.9, s), q.lance(who, 1.5, s)], c: who === 'phainon' ? [3.2, 2, 0.6] : [2.2, 0.9, 3.4], life: 0.18, steps: 30 }); }
    for (const who of ['mydei', 'phainon', 'castorice']) for (let i = 0; i < 24; i++) { const t = 1.2 + i * 0.24, p = q.pos(who, t); out.particles.push({ kind: 'glow', n: 2, t, at: [p[0], 0.8, p[2]], box: [0.5, 1.3, 0.5], dir: [0, 1, 0], wide: 0.4, speed: [0.2, 0.8], life: [0.6, 1.3], size: [0.02, 0.06], c: who === 'castorice' ? VIOLET : [2.8, 1.8, 0.7] }); }
    out.particles.push({ kind: 'glow', n: 260, t: 0, over: 8, at: [20, 3, -50], box: [36, 8, 26], dir: [-0.3, 1, 0], wide: 0.4, speed: [0.2, 0.9], life: [1.6, 3.2], size: [0.03, 0.08], c: [2.8, 1.9, 0.7] }, { kind: 'petal', n: 220, t: 5.6, over: 2.4, at: [0, 8, -48], box: [22, 7, 30], dir: [-0.5, 0.2, -0.8], wide: 0.4, speed: [0.8, 2.6], life: [1.6, 2.8], size: [0.05, 0.12], c: [0.7, 0.95, 2.2], drag: 0.4 }); return out;
  },
};
