import { come, createBlows, dash, FIST, GOLD, horde, HANG, mix, OPEN, P, poses, span, TIDE, W } from './kit.js';

const { sin, PI } = Math;
const zed = (t, off) => -10 - 12.4 * t + off, hero = (x, off, hits, ph) => { return (t) => { const z = zed(t, off), run = dash(ph, z); return { p: [x, 0.02, z], yaw: PI, pose: poses([[0, run], [hits[0][0] - 0.28, run], ...hits, [hits[hits.length - 1][0] + 0.45, run]])(t), wind: 0.08, heat: [...GOLD, 0.2] }; }; };
const swing = (t, a, b) => [[t - 0.1, a], [t + 0.04, b, 'snap'], [t + 0.2, b]];
const mydei = { at: hero(-1.55, 0, swing(1.2, HANG, P.punch), 0) };
const phainon = { arm: 'great', edge: [3.6, 2.2, 0.6], at: hero(1.65, -3.4, swing(1.9, W.side0, W.side1), 2) };
const castorice = { arm: 'scythe', edge: [2.2, 0.8, 3.4], at: hero(-1.75, -7, swing(2.5, W.side0, W.side1), 4) };
const HITS = [[1.22, 'mydei', -2.2, -33, GOLD], [1.92, 'phainon', 2.2, -45, GOLD], [2.52, 'castorice', -2.2, -56, [2.2, 1, 3.4]]];
export default {
  map: 'memortis', time: 4, lead: 'phainon', room: 1.6, part: 1.2, actors: { mydei, phainon, castorice }, blasts: HITS.map(([t, , x, z]) => ({ t, at: [x, 0, z], r: 7.5 })),
  crowd: [{ kind: 'beast', core: TIDE, list: [...horde(50, 171, (R) => come(span(R, -3, 3), span(R, -26, -48), span(R, -0.2, 0.2), span(R, 2, 5), span(R, 0.5, 2), span(R, 0.9, 1.4))), ...horde(70, 173, (R) => come(span(R, -8, 8), span(R, -52, -66), span(R, -0.3, 0.3), span(R, 2, 4), span(R, 1, 3), span(R, 0.9, 2)))] }],
  slow: [[1.14, 1.34, 0.45], [1.84, 2.04, 0.45], [2.44, 2.64, 0.45]], beats: HITS.map(([t]) => ({ t: t + 0.02, shake: 0.4, flash: 0.18, warp: 0.08, shock: 0.6 })),
  cam: [[0.1, [0, 2.7, -2], [0, 3, -24], 64], [0.7, [0.3, 2.2, -12.5], [-0.3, 1.5, -26], 62], [1.22, [0.1, 1.7, -22.4], [-1.1, 1.4, -27], 62], [1.92, [-0.1, 1.7, -34], [1, 1.4, -38.8], 62], [2.52, [0.2, 1.7, -44.6], [-1.1, 1.3, -49.2], 62], [3.05, [0.3, 1.8, -51], [-0.4, 1.5, -60], 68], [3.65, [0, 2.8, -57], [0, 3, -78], 64]],
  make(q) {
    const b = createBlows(171, 0), { out } = b; for (const [t, who, x, z, c] of HITS) { b.boom(t, [x, 0.2, z], 0.45, c.map((v) => v * 0.6)); b.quake(t, [x, 0, z], 0.45, c); b.splash(t, [x * 0.6, 1.2, z + 3], [0, 0.3, -1], 90, c, 0.6); out.decals.push({ t, at: [x, 1.3, z + 1], r: 5.5, c, kind: 'wave', life: 0.4, w: 0.12 }); if (who !== 'mydei') out.trails.push({ t0: t - 0.12, t1: t + 0.2, at: (s) => [q.lance(who, 1.0, s), q.lance(who, who === 'phainon' ? 1.6 : 1.5, s)], c: who === 'phainon' ? [4, 2.4, 0.6] : [2.6, 1, 4], life: 0.16, steps: 30 }); else out.trails.push({ t0: t - 0.12, t1: t + 0.15, at: (s) => { const h = q.spot(who, 'handR', s); return [[h[0], h[1] - 0.2, h[2]], [h[0], h[1] + 0.2, h[2]]]; }, c: [4, 1.6, 0.4], life: 0.3, steps: 30 }); }
    for (const who of ['mydei', 'phainon', 'castorice']) for (let i = 0; i < 24; i++) { const t = i * 0.16, p = q.pos(who, t); out.particles.push({ kind: 'glow', n: 3, t, at: [p[0], 1, p[2] + 0.4], box: [0.4, 1.4, 0.4], dir: [0, 0.3, 1], wide: 0.3, speed: [0.3, 1.2], life: [0.4, 0.9], size: [0.03, 0.09], c: [3.2, 1.9, 0.6] }); }
    out.particles.push({ kind: 'glow', n: 500, t: 0, over: 3.6, at: [0, 2.6, -36], box: [12, 4, 66], dir: [0, 0.15, -1], wide: 0.25, speed: [3, 8], life: [0.9, 1.8], size: [0.03, 0.09], c: [3.4, 2.1, 0.7] }); b.volley(0.3, [0, 6, -10], [0, 1, -60], 24, [10, 3, 6], GOLD, 1.4); return out;
  },
};
