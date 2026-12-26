import { K } from './stone.js';
import { MORE } from './maps-far.js';
import { DEEP } from './maps-deep.js';
import { LAST } from './maps-last.js';
import { kephale } from './shapes.js';

const { PI, sin, cos, abs } = Math, TURN = PI * 2;
export const MAPS = {
  ...MORE, ...DEEP, ...LAST,
  okhema: {
    len: 78, time: 8.4, giant: true, seed: 3,
    air: { sun: [0.55, 0.62, 0.5], halo: 0xffe2b0, cloud: 0.72, puff: 1, fog: 0.0062, mist: 0.35, sunny: [1.1, 1.04, 0.95], doll: [1.02, 1.0, 1.0], glow: 1.1 }, look: { moss: 0.12, wet: 0.2 },
    path: [[0, -20, 25, 30, 6, 38, -170, 58], [1.7, -11, 12.5, 6, 2, 17, -90, 56], [3.0, -1.8, 3.4, -19, 0, 2.6, -42, 46], [7.7, 1.7, 2.3, -56, 0, 2.7, -78]],
    heirs: [{ who: 'aglaea', at: [0, 0.36, -46], side: 1, t: [3.8, 6.9], shot: { a: [-0.62, 0.2], v: [2.3, 0.72], e: [0.02, 0.0] } }],
    build(k, b, giant) {
      k.slab(0, 0, -36, 17, 1.2, 88); for (const s of [-1, 1]) k.rail(s * 8.2, 8, s * 8.2, -76, 0, 1.05); k.carpet(0, 6, -39.5, 3.4); k.carpet(0, -52.5, -78, 3.4);
      k.at(0, 0, -46); for (const [r, h] of [[6, 0.12], [5, 0.24], [4, 0.36]]) k.lathe(0, 0, [[r, 0], [r, h], [0, h]], K.trim, { sides: k.sides * 2 }); for (const r of [3.7, 2.1]) k.ring(Array.from({ length: 33 }, (_, i) => [cos((i / 32) * TURN) * r, 0.37, sin((i / 32) * TURN) * r]), 0.035);
      for (let i = 0; i < 6; i++) { const z = -6 - i * 12; if (abs(z + 46) < 7) continue; for (const s of [-1, 1]) k.planter(s * 6.6, 0, z, 1.7); }
      for (const s of [-1, 1]) for (const z of [-40, -52]) k.pillar(s * 5.6, 0, z, 7.2, 0.4, { band: true }); for (const s of [-1, 1]) { k.beam(s * 5.6, -40, s * 5.6, -52, 7.2, 1.1, 1.1); k.swag([s * 5.6, 7, -40], [s * 5.6, 7, -52], 1.5, 1.9); }
      k.at(-17, 0, -30, PI / 2); k.box(0, -3, 0, 30, 3.4, 12, K.stone, K.ground); for (let i = 0; i < 9; i++) k.pillar(-11.6, 0.4, -17 - i * 3.3, 8, 0.5); k.beam(-11.6, -16, -11.6, -44.5, 8.4, 1.5, 1.5); k.at(-17, 0.4, -30.2, PI / 2); k.box(0, 0, -2, 28, 8, 6, K.stone); k.gable(0, 9.9, 0, 29, 5, 13, 0.6);
      for (const z of [-18, -26, -34]) k.swag([-8.6, 5.4, z], [-8.6, 5.4, z - 7], 0.9, 2.2); k.town(-34, -4, -40, 26, 70, 26, 12); k.town(28, -9, -20, 26, 50, 24, 12);
      k.isle(29, -8.4, -20, 19, 26); k.isle(-34, -3.4, -40, 22, 26); k.crag(33, -62, 0.5, -30, 14, { cap: K.ground }); k.rotunda(33, 0.5, -62, 9.4, { floors: 3, broken: 0 }); for (let i = 0; i < 9; i++) { const a = i * 0.7; k.tree(33 + cos(a) * 12.2, 0.4, -62 + sin(a) * 12.2, k.some(2, 3.2)); }
      for (let i = 0; i < 8; i++) k.tree(20 + (i % 4) * 5, -8.4, -8 - i * 4, k.some(2, 3.4)); k.gate(-78, { c: [1.6, 1.1, 0.6] });
      b.at(5, -26, -178, 0, 7.6); b.model(giant.body, K.night); b.model(giant.crown, K.gold); kephale(b, 5, 72, -224, 44, 0); b.glow('sun', 14, 78, -205, 64, 64, [1.0, 0.72, 0.36]);
      for (const [x, y, z, w] of [[-34, -13, -10, 60], [30, -16, -30, 60], [-20, -15, -80, 70], [40, -14, -95, 80], [0, -18, -120, 120], [-60, -6, -120, 70], [66, -4, -130, 70]]) b.glow('mist', x, y, z, w, w * 0.32, [0.93, 0.96, 1], { k: 0.85 });
    },
  },
  bloodbathed: {
    len: 62, time: 3.5, seed: 8,
    air: { top: 0x3b6fc4, mid: 0x8aa8dc, low: 0xf2dcc2, deep: 0x9aa7c8, lit: 0xfff0da, dark: 0x8b90bf, halo: 0xffca7c, sun: [-0.4, 0.42, -0.35], sunny: [1.12, 1.02, 0.86], shadow: 0x8088b4, bounce: 0xb0b2cf, cloud: 0.7, puff: 0.8, fog: 0.0066, mist: 0.2, mote: [2.6, 1.5, 0.6] }, look: { pal: { stone: [0xc9c6cc, 0xe9e2d6], blue: [0x263a86, 0x4c66b8], roof: [0xa95a44, 0xc98662] } },
    path: [[1.5, 0, 3.3, -24, 0, 7, -60, 58], [2.7, 0, 2.7, -46, 0, 4, -62]],
    build(k, b) {
      k.slab(0, 0, -30, 20, 2.4, 70); k.at(0, 0.02, -30); k.box(0, 0, 0, 5, 0.04, 66, K.trim, K.ground); for (const s of [-1, 1]) { k.at(s * 4.1, 0.02, -30); k.box(0, 0, 0, 3, 0.04, 66, K.gold, K.blue); for (const x of [2.55, 5.7]) { k.at(s * x, 0.03, -30); k.box(0, 0, 0, 0.16, 0.06, 66, K.gold); } k.rail(s * 9.8, 4, s * 9.8, -60, 0, 1.1, K.stone); }
      for (let i = 0; i < 4; i++) { const z = -9 - i * 13; for (const s of [-1, 1]) { k.at(s * 7.7, 0, z); k.box(0, 0, 0, 2.6, 0.9, 2.6, K.stone, K.trim); k.box(0, 0.9, 0, 2.2, 0.2, 2.2, K.gold); k.at(s * 7.7, 1.1, z); k.lathe(0, 0, [[0.9, 0], [0.5, 0.5], [0.85, 0.9], [0.35, 1.3]], K.gold, { sides: 6 }); k.lathe(0, 0, [[0.34, 1.3], [0.42, 3.2], [0.62, 4.8], [0.95, 5.3], [0.7, 5.7], [0.2, 5.9]], K.trim, { sides: 4 }); k.ring(Array.from({ length: 22 }, (_, j) => { const t = j / 21, a = t * TURN * 1.35 * s, r = 0.62 + 0.24 * sin(t * PI); return [cos(a) * r, 0.9 + t * 4.4, sin(a) * r]; }), 0.13); k.horn(s * 7.7, 6.4, z, 2.2, s, { w: 0.16, curl: 0.6 }); k.lamp(s * 7.7, 7, z, 0, [0, 0, 0]); k.brazier(s * 5.9, 0, z - 4.5, 1.15); } }
      for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { const z = -16 - i * 18, x = s * 17; k.at(x, -2, z); k.lathe(0, 0, [[3.2, 0], [3.2, 12], [3.6, 12.4], [3.6, 13.2], [2.9, 13.2]], K.stone); k.lathe(0, 0, [[2.9, 13.2], [2.4, 15], [0.4, 21], [0, 21.4]], i % 2 ? K.dome : K.roof); k.lathe(0, 0, [[3.3, 8], [3.42, 8.1], [3.42, 8.6], [3.3, 8.7]], K.gold); k.banner(s * 13.7, 8.6, z, 1.7, 5.4, -s * PI / 2, K.blue); } k.beam(s * 16, -6, s * 16, -60, 6.6, 1.6, 2.4); k.row(s * 14.6, -8, s * 14.6, -58, 14, -0.6, 7, 0.36, { beam: 0 }); }
      k.rotunda(40, -6, -34, 15, { floors: 3, h: 7, top: null, wall: K.stone }); k.rotunda(-44, -8, -52, 14, { floors: 3, h: 6.4, top: null }); k.town(-34, -8, -20, 24, 60, 30, 12); k.town(36, -10, 0, 30, 20, 14, 12); k.isle(-34, -7.5, -24, 34, 22, { taper: 0.1 }); k.isle(38, -9.4, -20, 36, 22, { taper: 0.1 }); k.gate(-62, { gilt: K.gold, roof: false, tall: 14, c: [1.8, 0.8, 0.4] });
      if (k.door) for (const s of [-1, 1]) { k.horn(s * 5.4, 13, -61, 17, s, { w: 0.11, curl: 0.26 }); k.horn(s * 7.4, 13, -61.4, 10, s, { w: 0.12, curl: 0.42 }); k.horn(s * 5.1, 13, -60.5, 12.6, s, { kind: K.trim, w: 0.085, curl: 0.22 }); k.horn(s * 4.8, 13, -60.1, 7, s, { kind: K.blue, w: 0.08, curl: 0.2 }); }
      if (k.door) { k.at(0, 17.5, -61); k.lathe(0, 0, [[0, -3.4], [0.5, 0.5], [0.42, 7]], K.glow, { sides: 4 }); k.box(0, 7, 0, 2.6, 0.34, 0.5, K.gold); k.lathe(0, 0, [[0.16, 7.3], [0.16, 9.2], [0.4, 9.5], [0, 10]], K.gold, { sides: 8 }); k.glow('flare', 0, 20, -60.6, 16, 22, [1.1, 0.7, 0.26]); k.glow('beam', 0, 25, -60.8, 5, 34, [1.2, 0.8, 0.3]); k.glow('ring', 0, 22, -61.5, 23, 23, [1.6, 1.05, 0.5], { k: 0.035 }); }
      b.crag(-90, -170, 26, -20, 44); b.crag(70, -190, 34, -20, 50); b.crag(-20, -230, 30, -20, 60); for (const [x, y, z, w] of [[-40, -8, -60, 70], [44, -9, -60, 70], [0, -10, -120, 140]]) b.glow('mist', x, y, z, w, w * 0.3, [1, 0.95, 0.9], { k: 0.7 });
    },
  },
  strife: {
    len: 72, time: 6.6, seed: 21,
    air: { top: 0x07182c, mid: 0x0e3044, low: 0x1c4a55, deep: 0x3a2620, lit: 0x2f5564, dark: 0x0b2234, halo: 0x4a2a14, sun: [0.3, 0.7, 0.5], sunny: [0.72, 0.84, 0.95], shadow: 0x344358, bounce: 0x6a5248, cloud: 0.8, puff: 0.5, stars: 0.35, fog: 0.0085, mist: 0.12, mote: [3.0, 1.0, 0.25], rise: 0.7, motes: 0.8, doll: [0.96, 0.88, 0.84], rim: [1.3, 0.62, 0.35], glow: 1.6 }, look: { moss: 0.5, pal: { stone: [0x5c6069, 0x9a978f], ground: [0x8b9494, 0xc3c6bf], sand: [0x9b4e2e, 0xd4794a], trim: [0x74736f, 0xa8a297], leaf: [0x1f4a2c, 0x5f8c3a], gold: [0x7c4a1e, 0xe8b35a], glow: [0xff5a1e, 0xffc26a] } },
    path: [[1.5, -1.3, 2.7, -24, 0.4, 3.6, -60, 52], [5.7, -1.7, 2.1, -47, 0, 3.4, -72]],
    heirs: [{ who: 'mydei', at: [0, 0.1, -40], side: -1, t: [2.2, 5.2], shot: { a: [0.55, -0.24], v: [2.6, 0.8], e: [-0.13, -0.02], y: [0.52, 0] } }],
    build(k, b) {
      k.at(0, -0.12, -36); k.box(0, -0.5, 0, 90, 0.5, 100, K.sand, K.sand); for (const [z, l] of [[-9.5, 27], [-62.5, 21]]) { k.slab(0, 0.1, z, 6.4, 0.3, l); for (const s of [-1, 1]) { k.at(s * 3.35, 0, z); k.box(0, 0, 0, 0.5, 0.34, l, K.stone, K.trim); k.box(-s * 0.3, 0.1, 0, 0.07, 0.03, l, K.gold); k.box(s * 1.2, -0.1, 0, 1.8, 0.24, l, K.leaf, K.leaf); } }
      k.at(0, 0, -36); k.lathe(0, 0, [[17.2, -0.12], [16.6, 0.1], [15.4, 0.1]], K.trim, { sides: 72 }); k.lathe(0, 0, [[15.4, 0.1], [0, 0.1]], K.ground, { sides: 72 }); for (const [r, w] of [[15.4, 0.16], [10.2, 0.1], [9.7, 0.05], [4.4, 0.1]]) k.lathe(0, 0, [[r + w, 0.1], [r + w, 0.125], [r - w, 0.125], [r - w, 0.1]], K.gold, { sides: 72 }); for (let i = 0; i < 12; i++) { const a = (i / 12) * TURN; k.at(0, 0, -36, a); k.box(0, 0.1, i % 3 ? 7.1 : 7.3, 0.07, 0.022, i % 3 ? 4.4 : 5.6, K.gold); }
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.brazier(s * 3.9, 0.2, [-5, -16.4, -62][i], 1.2, { lit: true, light: i === 1 && s > 0 ? 9 : 0, c: [2.2, 0.85, 0.28] });
      const halves = [[-PI / 2 + 0.36, PI / 2 - 0.36], [PI / 2 + 0.36, PI * 1.5 - 0.36]].map(([from, to]) => ({ from, to, sides: 30 }));
      for (let r = 0; r < 7; r++) { k.at(0, 0, -36); const R = 24 + r * 2.1, y = 2.4 + r * 1.25; for (const h of halves) k.lathe(0, 0, [[R, y - 1.6], [R, y], [R + 2.1, y]], r ? K.stone : K.sand, h); } k.at(0, 0, -36); for (const h of halves) k.lathe(0, 0, [[23.6, -0.2], [23.6, 2.5], [23.9, 2.6], [23.9, 2.9], [24.4, 2.9]], K.stone, h);
      for (let i = 0; i < 30; i++) { const a = (i / 30) * TURN; if (abs(sin(a)) < 0.4) continue; const x = sin(a) * 39.5, z = -36 + cos(a) * 39.5; k.pillar(x, 10.4, z, 5.4, 0.45, { shaft: K.trim, cut: i % 5 === 0 }); if (i % 3 === 0) { k.brazier(sin(a) * 25.6, 3.4, -36 + cos(a) * 25.6, 1.5); } k.place(0, 10.4, -36, a, 41); k.arch(0, 0, 0, 7.8, 6.4, 1, 2.4, 3, K.stone); }
      for (const s of [-1, 1]) for (const z of [-8, -62]) { k.at(s * 13, 0, z); k.lathe(0, 0, [[4.3, 0], [3.9, 3], [3.8, 14], [4.4, 14.6], [4.4, 16], [3.6, 16]], K.stone); k.lathe(0, 0, [[3.95, 9], [4.15, 9.1], [4.15, 9.7], [3.95, 9.8]], K.gold); for (let i = 0; i < 12; i++) { const a = k.rnd() * TURN; k.leaves(s * 13 + cos(a) * 3.7, 5 + k.rnd() * 11, z + sin(a) * 3.7, k.some(0.9, 1.9), 70, 0.28, K.leaf, 1.4); } k.horn(s * 13, 16, z + 1, 6, s, { w: 0.14, curl: 0.7 }); k.brazier(s * 13, 16, z, 2.2); }
      k.gate(-72, { tall: 11, roof: false, crown: false, s: 4.6, g: 3.4, c: [2.6, 0.7, 0.24] });
      if (k.door) for (const s of [-1, 1]) { const fire = [[s * 0.5, 9, 0], [s * 4.6, 13.6, 0], [s * 9.4, 13.4, 0], [s * 13.4, 9, 0]]; k.at(0, 0, -70.9); k.sweep(fire, (t) => 0.85 - 0.5 * t, K.gold, 8); k.at(0, 0, -70.3); k.sweep(fire.map(([x, y]) => [x, y, 0]), (t) => 0.42 - 0.3 * t, K.glow, 6); k.horn(s * 2.2, 11.6, -70.8, 9.4, -s, { w: 0.13, curl: 0.42 }); k.horn(s * 2.2, 11.8, -70.3, 7.8, -s, { kind: K.glow, w: 0.05, curl: 0.42 }); }
      k.glow('flare', 0, 12, -69.6, 40, 26, [1.0, 0.26, 0.07]); k.lamp(0, 12, -67, 26, [1.5, 0.5, 0.18]); k.rubble(17, 0, -24, 5, 9, K.rock, 0.8); k.rubble(-17, 0, -48, 5, 9, K.rock, 0.8);
      b.glow('mist', 0, 4, -100, 160, 26, [0.42, 0.22, 0.16], { k: 0.6 });
    },
  },
  sanctum: {
    len: 66, time: 3.8, seed: 31, rise: 10.6,
    air: { top: 0x5d7088, mid: 0x8496a6, low: 0xa9b5bb, deep: 0x6f7f8c, lit: 0xb7c3ca, dark: 0x6b7d90, halo: 0xd8c9a0, sun: [0.55, 0.62, 0.3], sunny: [0.98, 0.98, 0.95], shadow: 0x64748c, bounce: 0x8e9cac, cloud: 0.95, puff: 0.3, fog: 0.0085, mist: 0.3, mote: [1.3, 1.4, 1.5], motes: 0.4 }, look: { moss: 0.7, pal: { stone: [0x7f8fa2, 0xb3bcc4], trim: [0x95a2b0, 0xc6ccd0], flute: [0x8f9cac, 0xc4cace], roof: [0x5a6878, 0x7d8b99], wall: [0x8593a4, 0xa9b4bf], ground: [0x8d9791, 0xb7bdb6], rock: [0x4e5a6b, 0x7d8996], leaf: [0x3c5c38, 0x83a05a] } },
    path: [[0.7, 0, 3.6, -8, 0, 13, -46, 62], [2.2, 0, 11.6, -29, 0, 15, -56, 60], [3.0, 0, 13.2, -47, 0, 13.6, -66, 56]],
    build(k, b) {
      k.slab(0, 0, 0, 30, 1, 16); k.at(0, 0, -36.5); k.stairs(7, 10.6, 30, 46); for (const s of [-1, 1]) { k.at(0, 0, 0); k.face([[s * 4.2, 1.1, -6.2], [s * 5.2, 1.1, -6.2], [s * 5.2, 11.7, -36.5], [s * 4.2, 11.7, -36.5]], [0, 0.94, 0.33], K.trim); k.face([[s * 4.2, 1.1, -6.2], [s * 4.2, 11.7, -36.5], [s * 4.2, 0, -36.5], [s * 4.2, 0, -6.2]], [-s, 0, 0], K.stone); k.face([[s * 5.2, 1.1, -6.2], [s * 5.2, 11.7, -36.5], [s * 5.2, 0, -36.5], [s * 5.2, 0, -6.2]], [s, 0, 0], K.stone); for (const [y, z] of [[0, -5.4], [10.6, -37.6]]) { k.at(s * 4.7, y, z); k.box(0, 0, 0, 1.9, 1.7, 1.9, K.stone, K.trim); k.brazier(s * 4.7, y + 1.7, z, 1.3); } }
      k.slab(0, 10.6, -52, 46, 10.6, 31); k.at(0, 0, -37.4); for (let i = -5; i <= 5; i++) { if (abs(i) < 1) continue; k.at(i * 4.3 + Math.sign(i) * 2, 0, -37.2); k.arch(0, 0, 0, 4.3, 10.5, 1.4, 1.3, 5.4); k.box(0, 10.3, 0, 4.5, 0.4, 2, K.trim); k.leaves(i * 4.3 + 2, k.some(3, 10), -36.6, k.some(0.6, 1.3), 40, 0.24, K.leaf, 1.5); }
      k.row(-9.6, -43, 9.6, -43, 6, 10.6, 8, 0.52, { shaft: K.flute, beam: 0, band: true }); k.beam(-10.6, -43, 10.6, -43, 18.6, 1.7, 1.8); k.at(0, 20.3, -47); k.gable(0, 0, 0, 22, 4.6, 10, 0.5); k.at(0, 21.9, -41.4); k.lathe(0, 0, [[1.2, -0.12], [1.2, 0.12]], K.gold, { sides: 20 }); for (let i = 0; i < 12; i++) { k.at(0, 21.9, -41.4, 0, 1, [0, (i / 12) * TURN]); k.box(0, 1.3, 0, 0.16, i % 2 ? 0.7 : 1.1, 0.1, K.gold); }
      for (const s of [-1, 1]) { k.at(s * 19, 0, -34); k.box(0, 0, 0, 8, 20, 9, K.stone); k.box(0, 20, 0, 9, 0.6, 10, K.trim); k.at(s * 19, 20.6, -34); k.arch(0, 0, 0, 8, 7.4, 8, 2.2, 3.4); k.at(s * 19, 28, -34); k.box(0, 0, 0, 9.4, 0.6, 9.6, K.trim); k.gable(0, 0.6, 0, 9, 2.4, 9.4, 0.4); for (const x of [-3.4, 3.4]) k.pillar(s * 19 + x, 20.6, -29.2, 7.4, 0.4); k.banner(s * 19, 25.8, -29.6, 2.6, 5, 0, K.cloth); k.row(s * 14.5, -36.6, s * 14.5, -36.4, 1, 10.6, 8, 0.4, { beam: 0 }); k.beam(s * 10, -41, s * 24, -41, 18, 1.2, 1.6); k.row(s * 11.5, -41, s * 23, -41, 6, 10.6, 7.4, 0.34, { beam: 0 }); for (let i = 0; i < 4; i++) { k.at(s * (9 + i * 3.4), 20, -70); k.lathe(0, 0, [[1.5, 0], [1.5, 44]], K.flute, { sides: 24 }); } }
      k.gate(-66, { y: 10.6, tall: 12, wide: 34, roof: false, crown: false, c: [0.9, 0.8, 0.6] });
      k.slab(0, 10.6, -66, 46, 10.6, 6); b.at(0, 10, -92); b.box(0, 0, 0, 40, 70, 16, K.stone); for (let i = -6; i <= 6; i++) { b.at(i * 3, 24, -83.4); b.lathe(0, 0, [[1.1, 0], [1.1, 50]], K.flute, { sides: 18 }); } for (const [x, z, h, r] of [[-60, -110, 58, 34], [62, -120, 66, 38], [-110, -60, 40, 34], [110, -60, 44, 36], [0, -190, 80, 60]]) b.crag(x, z, h, -10, r); for (const [x, y, z, w] of [[-30, 6, -40, 60], [34, 10, -44, 60], [0, 30, -80, 100]]) b.glow('mist', x, y, z, w, w * 0.3, [0.72, 0.78, 0.82], { k: 0.4 }); for (let i = 0; i < 4; i++) b.glow('shaft', -18 + i * 13, 30, -62, 9, 60, [0.5, 0.5, 0.44]);
    },
  },
};
export const ORDER = ['okhema', 'bloodbathed', 'strife', 'sanctum', 'abyss', 'murmuring', 'demigod', 'dragonbone', 'fortress', 'cloudedge', 'lightless', 'fallen', 'aedes', 'warbling', 'radiant', 'universal', 'nightmare', 'memortis', 'vortex', 'eternal'];
