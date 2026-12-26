import { come, createBlows, FIRE, horde, span, TIDE } from './kit.js';

const { PI } = Math, H = PI / 2, VIOLET = [2.2, 0.6, 3.4], AZURE = [0.5, 1.8, 4.2];
const flank = (R, i, v, at, s) => { const d = i % 2 ? 1 : -1; return come(d * span(R, 0.6, 5.6), span(R, -8, -55), -d * H + span(R, -0.3, 0.3), v, at, s); };
export default {
  map: 'abyss', time: 3.4, part: 0.9, air: { glow: 1.6 },
  crowd: [
    { kind: 'soldier', list: horde(44, 101, (R, i) => { const d = i % 2 ? 1 : -1; return come(d * span(R, 0.3, 2.8), span(R, -10, -54), d * H + span(R, -0.3, 0.3), 3, span(R, 0.3, 1.4)); }) },
    { kind: 'beast', core: TIDE, list: [...horde(130, 103, (R, i) => flank(R, i, span(R, 4, 6.5), span(R, 0.5, 2.8), span(R, 0.9, 1.4))), ...[[-3.6, -21, 0.9], [3.8, -34, 1.5], [-3.6, -47, 2.1], [3.6, -54, 2.6], [-5.6, -56, 2.4]].map(([x, z, at]) => come(x, z, x < 0 ? H * 0.7 : -H * 0.7, 3.4, at, 3.2))] },
  ],
  blasts: [{ t: 0.7, at: [3.6, 0, -23], r: 6.5 }, { t: 1.45, at: [-3.4, 0, -36], r: 7 }, { t: 2.2, at: [3, 0, -49], r: 7.5 }],
  beats: [{ t: 0.7, shake: 0.35, flash: 0.15 }, { t: 1.45, shake: 0.4, flash: 0.15 }, { t: 2.2, shake: 0.45, flash: 0.2, shock: 0.5 }],
  cam: [[0.1, [0, 2.7, -2], [0, 3, -24], 64], [0.7, [0.3, 2.1, -12], [0, 2.3, -32], 68], [1.35, [-0.3, 2.3, -23], [0, 2.4, -42], 68], [2.0, [0.3, 2.0, -34], [0, 2.6, -53], 68], [2.55, [0, 2.4, -44], [0, 3.4, -64], 68], [3.05, [0, 2.8, -53], [0, 3, -72], 64]],
  make() {
    const b = createBlows(107, 0), { out, R } = b;
    for (const [t, z] of [[0.25, -16], [0.85, -30], [1.5, -44]]) { const at = [0, 2.4, z], up = { x: [1, 0, 0], y: [0, 1, 0] }; out.decals.push({ t, at, r: 3.3, c: AZURE, kind: 'sigil', life: 2.6, ...up }, { t, at, r: 4.6, c: AZURE, kind: 'wave', life: 0.6, w: 0.12, ...up }, { t: t + 0.25, at, r: 4, c: VIOLET, kind: 'wave', life: 0.7, w: 0.08, ...up }); out.lights.push({ t, at, r: 10, c: [0.5, 1.4, 3], life: 0.7 }); for (let i = 0; i < 40; i++) { const a = (i / 40) * PI * 2; out.particles.push({ kind: 'glow', t: t + 0.006 * i, at: [Math.cos(a) * 3.1, 2.4 + Math.sin(a) * 3.1, z], speed: [0, 0.2], life: [1.4, 1.9], size: [0.22, 0.3], c: AZURE }); } }
    for (const [t, x, z, k] of [[0.7, 5, -25, 0.6], [1.45, -5, -38, 0.65], [2.2, 4.6, -52, 0.7]]) { b.boom(t, [x, 0.3, z], k, [1.6, 0.4, 2.6]); b.quake(t, [x, 0, z], 0.55, VIOLET); }
    for (const [t, x, z] of [[0.15, -2.5, -13], [1.05, 2, -28], [1.8, -1.5, -42]]) out.decals.push({ t, at: [x, 0.05, z], r: 6, c: [1.6, 0.4, 3], kind: 'crack', life: 6 });
    for (const [t, x, z] of [[0.2, -5, -20], [0.6, 5, -28], [1.1, -4.5, -36], [1.6, 4, -46], [2.0, -5, -54]]) out.rocks.push({ t, n: 22, at: [x, 13, z], r: 2.4, speed: [0.5, 2], up: -0.4, size: [0.12, 0.55], life: 3, c: [0.3, 0.33, 0.46] });
    b.volley(0.1, [0, 9, 0], [0, 1, -40], 30, [8, 2, 10], AZURE, 1.3);
    out.particles.push({ kind: 'ember', n: 420, t: 0, over: 3, at: [0, 2, -30], box: [14, 4, 52], dir: [0, 1, 0], wide: 0.5, speed: [0.4, 1.8], life: [0.9, 2], size: [0.012, 0.04], c: VIOLET, grav: -0.5 }); return out;
  },
};
