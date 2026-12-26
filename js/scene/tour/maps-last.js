import { K } from './stone.js';

const { PI, sin, cos, abs } = Math, TURN = PI * 2;
export const LAST = {
  finale: {
    len: 200, time: 12, seed: 201,
    air: { top: 0x1c0512, mid: 0x7a1420, low: 0xe8482c, deep: 0x3a0a14, lit: 0xff9a6a, dark: 0x6a1420, halo: 0xff8a50, sun: [0.12, 0.5, -0.86], sunny: [1.16, 0.7, 0.56], shadow: 0x5a2a4c, bounce: 0x8a3a44, cloud: 0.8, puff: 0.9, stars: 0.15, fog: 0.0052, mist: 0.3, mote: [3.4, 1.0, 0.4], motes: 1, rise: 0.9, doll: [0.96, 0.82, 0.82], rim: [1.5, 0.6, 0.45], glow: 1.5 }, look: { wet: 0.25, pal: { stone: [0x3a2634, 0x7a5460], trim: [0x5a3e4a, 0x9a7680], flute: [0x4a3240, 0x806070], ground: [0x1c1018, 0x46262e], gold: [0x6a4030, 0xe8b080], rock: [0x1a0e18, 0x4a2430], night: [0x140a14, 0x34161e], glow: [0xff4a1a, 0xffc080] } },
    path: [[2, 0, 6, -40, 0, 30, -165, 62], [6, 0, 8, -90, 0, 40, -165, 60], [12, 0, 50, -140, 0, 55, -165, 60]],
    build(k, b) {
      k.at(0, 0, -90); k.box(0, -1, 0, 150, 1, 230, K.rock, K.ground); for (let i = 0; i < 90; i++) { const x = k.some(-60, 60), z = k.some(6, -150), r = k.some(0.5, 2.6); if (abs(x) < 9) continue; k.at(x, k.some(-0.5, 0), z, k.rnd() * 6, 1, [k.some(-0.16, 0.16), k.some(-0.16, 0.16)]); k.box(0, 0, 0, r * 2.2, r * 0.36, r * 1.6, K.rock, K.ground); }
      for (let i = 0; i < 74; i++) { const s = i % 2 ? 1 : -1, z = 4 - (i / 74) * 176, x = s * (13 + k.rnd() ** 1.6 * 42), h = k.some(2, 9) * (0.7 + abs(x) / 40), lean = k.some(-0.35, 0.35); k.at(x, -0.6, z, k.rnd() * 6, 1, [lean, lean * 0.6]); k.lathe(0, 0, [[h * 0.2, 0], [h * 0.13, h * 0.45], [0, h]], K.rock, { sides: 5 }); }
      for (let i = 0; i < 11; i++) { const s = i % 2 ? 1 : -1, z = -6 - i * 11, x = s * k.some(10, 17), cut = i % 3 === 0; k.pillar(x, 0, z, k.some(4, 9), 0.7, { cut: true }); if (cut) k.arch(0, 0, 0, 5, 7, 1, 1.7, 2.6, K.stone); } for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; k.isle(s * k.some(14, 60), k.some(10, 58), k.some(-30, -150), k.some(1, 4.6), k.some(2, 8), { cap: K.rock, grain: 0.9, bump: 0.5 }); }
      for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; k.glow('rift', s * k.some(9, 40), k.some(0, 5), -8 - i * 9, 6, 11, [3, 0.5, 0.16], { turn: s * 0.5 }); } for (let i = 0; i < 20; i++) { const a = (i / 20) * TURN; k.at(cos(a) * 30, -1, -165 + sin(a) * 24, a, 1, [0.4 * sin(a), -0.4 * cos(a)]); k.lathe(0, 0, [[3.6, 0], [2.2, 8], [0, k.some(14, 24)]], K.rock, { sides: 5 }); }
      k.glow('flare', 0, 9, 3, 40, 40, [1.2, 1.3, 2.2]); k.glow('swirl', 0, 11, 6, 40, 40, [0.5, 0.7, 2.0]); k.lamp(0, 8, -2, 34, [1.0, 1.1, 1.9]); k.lamp(0, 3, -64, 26, [1.6, 0.5, 0.24]); k.lamp(0, 10, -110, 50, [1.4, 0.3, 0.2]); k.lamp(-20, 5, -40, 26, [1.3, 0.35, 0.16]); k.lamp(20, 5, -40, 26, [1.3, 0.35, 0.16]);
      b.glow('sun', 0, 66, -262, 150, 150, [2.0, 0.34, 0.14]); b.glow('ring', 0, 60, -250, 190, 190, [1.8, 0.4, 0.2], { k: 0.012 }); for (const [x, y, z, w] of [[-50, 2, -150, 120], [50, 2, -150, 120], [0, -2, -190, 200], [-80, 20, -210, 150], [80, 24, -210, 150], [0, 12, -148, 90]]) b.glow('mist', x, y, z, w, w * 0.26, [0.95, 0.2, 0.13], { k: 0.8 }); for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; b.crag(s * (70 + i * 9), -170 - i * 6, 14 + i * 3, -20, 16); }
    },
  },
};
