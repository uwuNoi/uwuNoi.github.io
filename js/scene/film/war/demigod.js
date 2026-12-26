import { come, createBlows, FIRE, GOLD, horde, span, TIDE } from './kit.js';

const { PI } = Math;
export default {
  map: 'demigod', time: 3.4, part: 0.9,
  crowd: [
    { kind: 'soldier', list: [...horde(96, 131, (R, i) => come((i % 2 ? 1 : -1) * span(R, 0.5, 6.8), -20 - (i % 8) * 1.4 - R(), PI + span(R, -0.08, 0.08), 5.5, 1.1 + (i % 8) * 0.06, span(R, 1, 1.12))), ...horde(30, 133, (R, i) => come((i % 2 ? 1 : -1) * span(R, 3.6, 6.8), span(R, -5, -20), PI, 5.5, span(R, 1.6, 2.8)))] },
    { kind: 'beast', core: TIDE, list: [...horde(110, 137, (R) => come(span(R, -7, 7), -32 - 20 * R() ** 1.4, span(R, -0.2, 0.2), 6, span(R, 0.9, 2), span(R, 0.95, 1.5))), ...horde(14, 139, (R) => come(span(R, -6, 6), span(R, -52, -63), span(R, -0.2, 0.2), 5, span(R, 2, 3), span(R, 1.6, 2.4)))] },
  ],
  blasts: [{ t: 1.05, at: [-4.2, 0, -36], r: 7 }, { t: 2.0, at: [4.2, 0, -50], r: 8 }],
  beats: [{ t: 1.05, shake: 0.4, flash: 0.18, shock: 0.4 }, { t: 2.0, shake: 0.45, flash: 0.2, shock: 0.5 }],
  cam: [[0.1, [0, 2.7, -2], [0, 3, -24], 64], [0.6, [1, 4.6, -10], [0, 1.6, -30], 68], [1.2, [-1.2, 3.6, -21], [0, 1.6, -38], 68], [1.85, [-0.6, 2.2, -33], [1.2, 1.8, -46], 68], [2.45, [0.5, 2.3, -44], [0, 3, -62], 68], [3.05, [0, 2.8, -57], [0, 3.2, -76], 64]],
  make() {
    const b = createBlows(141, 0), { out } = b;
    b.volley(0, [0, 7, 6], [0, 0.5, -40], 130, [14, 3, 12], [4.6, 2.2, 0.6], 1.2); b.volley(0.45, [0, 7.5, 0], [0, 0.5, -50], 110, [13, 3, 10], [4.6, 2.2, 0.6], 1.2); b.volley(1.3, [0, 7, -14], [0, 0.5, -56], 80, [13, 2, 8], [4.6, 2.2, 0.6], 1.0);
    for (const [t, x, z] of [[1.05, -5, -36], [2.0, 5, -51]]) { b.boom(t, [x, 0.3, z], 0.8, FIRE); b.quake(t, [x, 0, z], 0.4, GOLD); }
    for (let i = 0; i < 12; i++) b.splash(0.8 + i * 0.13, [((i * 5) % 11) - 5, 1.2, -30 - (i % 3)], [0, 0.6, 0.4], 26, GOLD, 0.45);
    out.particles.push({ kind: 'smoke', n: 70, t: 0.7, over: 1.6, at: [0, 0.4, -31], box: [13, 0.4, 3], dir: [0, 1, 0], wide: 0.6, speed: [0.6, 2], life: [1, 2], size: [0.5, 1.2], grow: 2.4, c: [0.6, 0.52, 0.42] }, { kind: 'ember', n: 300, t: 0.3, over: 3, at: [0, 2, -36], box: [13, 4, 50], dir: [0, 1, 0.2], wide: 0.5, speed: [0.5, 2], life: [0.8, 1.8], size: [0.012, 0.035], c: [3.4, 1.4, 0.4], grav: -0.5 }); return out;
  },
};
