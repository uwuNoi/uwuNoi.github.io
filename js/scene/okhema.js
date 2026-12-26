import { seeded } from './glsl.js';
import { KIND, createMason } from './mason.js';

const TURN = Math.PI * 2;
export const SEA = -2.6, HOLE = [-7.2, SEA, 5.4], PALACE = [-1.7, 1.9, -1.45], SHRINE = [0, -34];
export const FALLS = [
  { at: [-2.62, 1.92, 0.98], h: 1.75, w: 0.42, turn: -0.2 }, { at: [2.35, 1.22, 0.36], h: 1.1, w: 0.42 }, { at: [3.35, 1.22, 0.3], h: 1.1, w: 0.42 }, { at: [-0.62, 0.02, 3.78], h: 3.2, w: 0.5, turn: 0.1 },
  { at: [-4.75, -0.5, 2.55], h: 2.6, w: 0.42, turn: -0.75 }, { at: [4.95, 0.02, 1.7], h: 3, w: 0.36, turn: 0.95 }, { at: [0.55, 3.45, -2.1], h: 1.7, w: 0.26, turn: 0.1 }, { at: [12.2, 1.4, -5.6], h: 4.4, w: 0.7, turn: 0.2 }, { at: [-12.6, 0.6, -9.4], h: 3.6, w: 0.55, turn: -0.2 },
];

export async function buildOkhema(detail, pause) {
  const rnd = seeded(2024), m = createMason(rnd, detail), { place, box, lathe, column, arch, temple, house, tree, cypress, bush, cliff, sweep, blade, stairs, face, n1 } = m;
  const oval = (a, b, seed, k = 0.07) => (t) => (1 / Math.hypot(Math.cos(t) / a, Math.sin(t) / b)) * (1 + k * Math.sin(t * 3 + seed) + k * 0.6 * Math.sin(t * 5 + seed * 2.3));
  const water = (x, y, z, r) => { lathe(x, z, [[r, y], [0, y]], KIND.water, { sides: n1(20) + 8 }); };

  await pause();
  const rim = cliff(0, -0.2, 0, -7.5, oval(5.2, 3.9, 0.6), { flare: 0.3, bump: 0.34 });
  cliff(PALACE[0] - 0.1, PALACE[2] + 0.05, PALACE[1], -0.6, oval(2.5, 2.35, 2.1, 0.05), { flare: 0.08, bump: 0.2, rows: n1(8) + 4 });
  cliff(2.95, -1.75, 1.3, -0.6, oval(2.05, 1.95, 1.2, 0.05), { flare: 0.06, bump: 0.18, rows: n1(6) + 3 });
  cliff(0.75, -3.05, 3.5, -1, oval(1.35, 1.1, 3.3), { flare: 0.5, bump: 0.26 });
  cliff(-4.35, -2.5, 4.4, -1.5, oval(0.72, 0.62, 5.1), { flare: 1.5, bump: 0.26 }); cliff(-3.75, -3.1, 5.3, -1, oval(0.5, 0.45, 1.7), { flare: 2, bump: 0.22 }); cliff(4.75, -2.9, 2.9, -1.5, oval(0.8, 0.65, 0.3), { flare: 1.1, bump: 0.24 });

  await pause();
  place(-0.9, 0, -3.85, 0.08); arch(-2.1, 0, 0, 3.3, 5.7, 0.5, 1.2, 3.5); for (let i = 0; i < 4; i++) { arch(0.15 + i * 1.18, 0, 0, 1.18, 4.5, 0.42, 0.42, 3.3); box(0.74 + i * 1.18, 0, 0.24, 0.16, 4.5, 0.1, KIND.blue); arch(0.15 + i * 1.18 - 0.295, 4.62, 0, 0.59, 0.66, 0.3, 0.19, 0.3); arch(0.15 + i * 1.18 + 0.295, 4.62, 0, 0.59, 0.66, 0.3, 0.19, 0.3); } box(-2.1, 5.7, 0, 3.5, 0.12, 0.62, KIND.stone, KIND.ground); box(1.92, 4.5, 0, 4.86, 0.12, 0.54, KIND.stone); box(1.92, 5.28, 0, 4.86, 0.1, 0.44, KIND.stone, KIND.ground);

  await pause();
  const [px, py, pz] = PALACE, R = 1.42, ribs = n1(10) + 6;
  place(px, py, pz); lathe(0, 0, [[R + 0.28, 0], [R + 0.28, 0.08], [R + 0.16, 0.08], [R + 0.16, 0.15], [0, 0.15]], KIND.stone, { sides: n1(40) + 12 }); lathe(0, 0, [[R - 0.24, 0.1], [R - 0.24, 2.1]], KIND.night, { sides: n1(32) + 10 });
  for (const [y, h] of [[0.15, 0.92], [1.15, 0.88]]) {
    place(px, py + y, pz, 0, R); for (let i = 0; i < ribs; i++) arch(((i + 0.5) / ribs) * TURN * R, 0, 0, (TURN * R) / ribs + 0.004, h, 0.16, (Math.PI * R) / ribs - 0.075, h * 0.5);
    for (let i = 0; i < ribs; i++) { const a = (i / ribs) * TURN; place(px + Math.sin(a) * (R + 0.1), py + y, pz + Math.cos(a) * (R + 0.1), a); column(0, 0, 0, h, 0.042, y > 1 ? KIND.stone : KIND.blue, 6); }
    place(px, py + y + h, pz); lathe(0, 0, [[R + 0.1, -0.02], [R + 0.2, 0.02], [R + 0.2, 0.07], [R, 0.08]], KIND.stone, { sides: n1(44) + 12 });
  }
  place(px, py + 2.1, pz); lathe(0, 0, [[R + 0.02, 0], [R + 0.02, 0.62], [R + 0.13, 0.66], [R + 0.13, 0.74], [R - 0.06, 0.76]], KIND.stone, { sides: n1(44) + 12 });
  for (let i = 0; i < ribs; i++) { const a = ((i + 0.5) / ribs) * TURN; place(px, py + 2.12, pz, a); box(0, 0.1, R + 0.035, 0.36, 0.38, 0.03, KIND.blue); box(((TURN * R) / ribs) * 0.5, 0, R + 0.015, 0.07, 0.6, 0.06, KIND.stone); }
  const top = py + 2.84, k = 0.78, arc = (n, r) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 0.47; return [Math.cos(a) * r, Math.sin(a) * r * k]; });
  await pause();
  place(px, top, pz); lathe(0, 0, arc(n1(8) + 3, R - 0.06), KIND.dome, { sides: n1(44) + 12 });
  for (let i = 0; i < ribs; i++) { const a = (i / ribs) * TURN, line = arc(n1(6) + 3, R - 0.03), w = 0.026; place(px, top, pz, a); for (let j = 0; j < line.length - 1; j++) { const [r0, y0] = line[j], [r1, y1] = line[j + 1]; face([[-w, y0, r0], [w, y0, r0], [w * 0.8, y1, r1], [-w * 0.8, y1, r1]], [0, 0.6, 0.8], KIND.stone); } }
  for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TURN; place(px, top - 0.02, pz, a); lathe(0, R - 0.1, [[0.17, 0], [0.17, 0.17], [0.13, 0.27], [0, 0.32]], KIND.stone, { sides: n1(8) + 4 }); }
  place(px, top + (R - 0.06) * k, pz); lathe(0, 0, [[0.3, -0.02], [0.3, 0.05], [0.2, 0.07], [0.2, 0.2], [0.26, 0.22], [0.14, 0.34], [0, 0.4]], KIND.stone); lathe(0, 0, [[0.05, 0.38], [0.025, 0.6], [0, 0.78]], KIND.gold, { sides: 5 });
  place(px, py, pz + R + 0.1); box(0, 0, 0.05, 1.24, 0.13, 0.7, KIND.stone); arch(0, 0.13, 0.02, 0.94, 2.35, 0.42, 0.24, 1.5); box(0, 0.13, -0.1, 0.5, 1.8, 0.05, KIND.water); for (const s of [1, -1]) column(s * 0.38, 0.13, 0.28, 2.1, 0.06, KIND.blue); box(0, 2.3, 0.1, 1.08, 0.12, 0.56, KIND.stone); box(0, 2.42, 0.1, 1.16, 0.05, 0.62, KIND.blue); m.gable(0, 2.47, 0.1, 1.1, 0.26, 0.56);
  place(px, py, pz + R + 0.62); arch(0, 0.02, 0, 0.98, 0.86, 0.34, 0.2, 0.42); for (const s of [1, -1]) for (const x of [0.3, 0.45]) column(s * x, 0.02, 0.2, 0.8, 0.032, KIND.blue); box(0, 0.86, 0.04, 1.08, 0.07, 0.5, KIND.stone); m.gable(0, 0.93, 0.04, 1.02, 0.2, 0.46); lathe(0, 0.16, [[0.07, 1.06], [0.1, 1.16], [0.05, 1.26], [0, 1.36]], KIND.gold, { sides: 6 });
  place(px - R - 0.18, py, pz + 0.5, 0.2); box(0, 0, 0, 0.16, 3.5, 0.3, KIND.stone); box(0, 3.5, 0, 0.22, 0.07, 0.36, KIND.stone);

  await pause();
  place(-1.45, 0, 0.98, 0.03); stairs(0.92, PALACE[1], 1.75, n1(16) + 5); for (const s of [1, -1]) { box(s * 0.62, 0, 1.75, 0.2, 0.42, 0.2, KIND.stone); lathe(s * 0.62, 1.75, [[0.05, 0.42], [0.12, 0.52], [0.1, 0.56], [0, 0.57]], KIND.gold, { sides: 7 }); }
  const blocks = (x0, x1, z0, z1, hi, lo, size, turn = 0) => { place((x0 + x1) / 2, 0, (z0 + z1) / 2, turn); const w = x1 - x0, d = z1 - z0; for (let x = -w / 2; x < w / 2; x += size) for (let z = -d / 2; z < d / 2; z += size) { const f = (z + d / 2) / d, h = Math.max(0.05, hi + (lo - hi) * f + (rnd() - 0.5) * 0.5), s = size * (0.94 + rnd() * 0.12); box(x + size / 2, -0.4, z + size / 2, s, h + 0.4, s, KIND.stone, rnd() < 0.24 ? KIND.leaf : KIND.stone); } };
  const cube = detail > 0.8 ? 0.27 : 0.4; blocks(-4.35, -3.0, -0.5, 1.6, 1.95, 0.05, cube, 0.12); blocks(-0.62, 0.86, -0.75, 0.95, 2.0, 0.15, cube, -0.06); blocks(0.2, 1.5, -2.2, -0.7, 3.3, 1.2, cube * 1.15);

  await pause();
  place(2.85, 0, 0.12, 0); box(0, 0, -0.1, 2.9, 1.3, 0.3, KIND.stone, KIND.ground); for (const x of [-0.5, 0.5]) arch(x, 0, 0.12, 1, 1.24, 0.22, 0.33, 0.72); for (const x of [-1.02, 0, 1.02]) { box(x, 0, 0.3, 0.13, 1.3, 0.14, KIND.stone); box(x, 0.35, 0.375, 0.07, 0.72, 0.02, KIND.blue); box(x, 1.3, 0.3, 0.19, 0.06, 0.2, KIND.stone); } arch(-1.28, 0, 0.12, 0.42, 1.24, 0.22, 0.13, 0.78); arch(1.28, 0, 0.12, 0.42, 1.24, 0.22, 0.13, 0.78); box(0, 1.24, 0.16, 3, 0.07, 0.36, KIND.stone);
  place(2.85, 0.02, 0.72); box(0, 0, 0, 1.9, 0.09, 0.62, KIND.stone, KIND.water);
  place(2.55, 1.3, -1.2, 0.05); temple(1.35, 0.55, 0.8, 7); place(4.1, 1.3, -1.5, -0.3); temple(0.7, 0.4, 0.55, 4); place(0.8, 3.5, -2.85, 0.1); temple(1.15, 0.5, 0.7, 6);
  place(3.5, 1.3, -2.6, 0); lathe(0, 0, [[0.4, 0], [0.4, 0.05], [0, 0.05]], KIND.stone); for (let i = 0; i < 8; i++) { const a = (i / 8) * TURN; column(Math.cos(a) * 0.32, 0.05, Math.sin(a) * 0.32, 0.5, 0.026); } lathe(0, 0, [[0.4, 0.55], [0.4, 0.62], [0.35, 0.62], [0.28, 0.8], [0.12, 0.92], [0, 0.95]], KIND.dome);

  await pause();
  const bx = 2.05, bz = 1.75, br = 2.5, by = 0.26;
  place(bx, 0, bz); lathe(0, 0, [[br + 0.1, -3.6], [br - 0.08, by - 0.18]], KIND.night, { sides: n1(48) + 14 }); lathe(0, 0, [[br + 0.02, by - 0.18], [br + 0.1, by - 0.14], [br + 0.1, by - 0.02], [br, by]], KIND.stone, { sides: n1(48) + 14 }); lathe(0, 0, [[br, by], [0, by]], KIND.ground, { sides: n1(48) + 14 });
  for (let i = 0; i < 15; i++) { const a = -0.5 + (i / 14) * (Math.PI + 1); place(bx + Math.cos(a) * (br + 0.06), 0, bz + Math.sin(a) * (br + 0.06), Math.PI / 2 - a); box(0, -3.6, 0, 0.24, 3.6 + by, 0.24, KIND.stone); box(0, by, 0, 0.26, 0.1, 0.26, KIND.stone); box(0, -1.7, 0.105, 0.09, 1.5, 0.02, KIND.blue); if (i % 2) cypress(bx + Math.cos(a) * (br + 0.02), by + 0.1, bz + Math.sin(a) * (br + 0.02), 0.44 + rnd() * 0.12); }
  place(bx, -1.5, bz, -Math.PI / 2, br); for (let i = 0; i < 14; i++) { const a = -0.5 + ((i + 0.5) / 14) * (Math.PI + 1); arch(((Math.PI - a) - Math.PI) * br + Math.PI * br, 0, 0, ((Math.PI + 1) / 14) * br + 0.01, 1.56, 0.16, 0.2, 0.92); arch(((Math.PI - a) - Math.PI) * br + Math.PI * br, -2.1, 0, ((Math.PI + 1) / 14) * br + 0.01, 2.1, 0.18, 0.2, 1.5); }
  for (let i = 0; i < 14; i++) { const a = -0.5 + ((i + 0.5) / 14) * (Math.PI + 1); place(bx + Math.cos(a) * br, by, bz + Math.sin(a) * br, Math.PI / 2 - a); box(0, 0, 0, 0.44, 0.09, 0.05, KIND.stone); }
  const plots = [[0.35, 1.75, 0.4], [0.62, 2.72, 0.7], [1.3, 3.35, 0.95], [2.15, 3.6, 0.1], [3.02, 3.3, -0.35], [3.72, 2.62, -0.8], [3.9, 1.75, -1.3], [1.15, 1.15, 0.1], [2.0, 1.0, 0], [1.05, 2.3, 0.6], [2.9, 2.45, -0.4], [4.35, 0.85, -0.9], [4.45, -0.1, -0.5], [1.85, 2.85, 0.12]];
  plots.forEach(([x, z, turn], i) => { place(x, i > 10 && i < 13 ? 0 : by, z, turn + (rnd() - 0.5) * 0.12); house(0.52 + rnd() * 0.28, 0.32 + rnd() * 0.26, 0.42 + rnd() * 0.14); });
  place(2.15, by, 1.9); lathe(0, 0, [[0.34, 0], [0.34, 0.09], [0.28, 0.09]], KIND.stone); water(0, 0.07, 0, 0.29); lathe(0, 0, [[0.05, 0], [0.04, 0.24], [0.13, 0.3], [0, 0.31]], KIND.stone, { sides: 7 });
  for (let i = 0; i < 26; i++) { const a = rnd() * TURN, r = 0.7 + rnd() * 1.5; tree(bx + Math.cos(a) * r, by, bz + Math.sin(a) * r * 0.9, 0.15 + rnd() * 0.12); }

  await pause();
  for (const [x, y, z, r] of [[-4.25, -0.42, 1.95, 0.72], [-3.1, -0.22, 2.75, 0.66], [-1.95, -0.04, 3.2, 0.58]]) { place(x, y, z); lathe(0, 0, [[r * 1.12, -3], [r, -0.12], [r * 1.1, -0.08], [r * 1.1, 0.06], [r * 0.9, 0.06], [r * 0.9, -0.02]], KIND.stone, { sides: n1(26) + 8 }); water(0, 0.01, 0, r * 0.92); for (let i = 0; i < 7; i++) { const a = (i / 7) * TURN; box(Math.cos(a) * r * 1.1, -0.9, Math.sin(a) * r * 1.1, 0.08, 0.96, 0.08, KIND.blue); } }
  for (const [x, z, turn, h] of [[-5.05, 0.55, 0.3, 2.5], [-4.35, 1.05, 0.15, 2.7]]) {
    place(x, -0.5, z, turn); lathe(0, 0, [[0.42, -2.6], [0.3, 0.1], [0.46, 0.25], [0.46, 0.36], [0, 0.36]], KIND.stone, { sides: 9 }); sweep([[0.22, 0.3, 0], [0.02, h * 0.36, 0], [-0.14, h * 0.62, 0], [0.02, h, 0]], (t) => 0.27 - 0.13 * t, KIND.stone, 6, 0.8); sweep([[0.26, 0.36, 0.13], [0.09, h * 0.36, 0.12], [-0.08, h * 0.62, 0.1], [0.05, h * 0.97, 0.06]], 0.045, KIND.gold, 5);
  }
  const flag = (a, b, w, sag) => { const n = n1(10) + 4, at = (i, s) => { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, z = a[2] + (b[2] - a[2]) * t; return [x - s * w * (1 - t * 0.8) * 0.3, y - s * w * (1 - t * 0.8), z + s * 0.06]; }; place(0, 0, 0); for (let i = 0; i < n; i++) face([at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)], [0.2, 0.25, 0.94], KIND.cloth, [[-1 - i / n, 0], [-1 - (i + 1) / n, 0], [-1 - (i + 1) / n, 1], [-1 - i / n, 1]]); };
  flag([-4.3, 2.05, 1.05], [-2.7, 0.3, 2.2], 0.62, 0.42); flag([-5.0, 1.85, 0.6], [-3.6, 0.1, 1.9], 0.6, 0.46);

  await pause();
  const bridge = (pts, { gap = [2, 2], drop = -8, w = 0.34, step = 1.55 } = {}) => {
    const cut = pts.map((p) => p); let run = 0; const at = [];
    for (let i = 0; i < cut.length - 1; i++) { const a = cut[i], b = cut[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(l / (detail > 0.8 ? 0.5 : 0.8))); for (let j = 0; j < n; j++) at.push([0, 1, 2].map((q) => a[q] + ((b[q] - a[q]) * j) / n)); } at.push(cut.at(-1));
    for (let i = 0; i < at.length - 1; i++) { const a = at[i], b = at[i + 1], f = i / at.length; if (f > gap[0] && f < gap[1]) continue; const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz); place(0, 0, 0); const q = (p, i, s, y) => { const o = at[Math.max(0, i - 1)], e = at[Math.min(at.length - 1, i + 1)], u = e[0] - o[0], v = e[2] - o[2], k = Math.hypot(u, v); return [p[0] + (v / k) * s, p[1] + y, p[2] - (u / k) * s]; }, W = w / 2; for (const [s0, y0, s1, y1, n, kind] of [[W, 0, -W, 0, [0, 1, 0], KIND.stone], [W + 0.05, 0.08, W + 0.05, -0.2, [dz / l, 0, -dx / l], KIND.blue], [-W - 0.05, -0.2, -W - 0.05, 0.08, [-dz / l, 0, dx / l], KIND.blue], [W, 0.08, W + 0.05, 0.08, [0, 1, 0], KIND.stone], [-W - 0.05, 0.08, -W, 0.08, [0, 1, 0], KIND.stone], [-W - 0.05, -0.2, W + 0.05, -0.2, [0, -1, 0], KIND.stone]]) face([q(a, i, s0, y0), q(b, i + 1, s0, y0), q(b, i + 1, s1, y1), q(a, i, s1, y1)], n, kind); run += l; if (run > step) { run = 0; const y = (a[1] + b[1]) / 2; place(a[0], 0, a[2], Math.atan2(dx, dz)); lathe(0, 0, [[0.09, drop], [0.065, y - 1], [0.075, y - 0.55], [0.2, y - 0.24], [0.2, y - 0.16]], KIND.stone, { sides: 6 }); } }
  };
  bridge([[4.4, 1.15, -2.2], [7.4, 1.55, -3.3], [10.2, 1.7, -5.2], [12, 1.6, -7]]); bridge([[-4.7, 0.35, -1.8], [-7.6, 1.0, -3.4], [-10, 1.3, -6.2], [-12, 0.9, -9.4]], { gap: [0.36, 0.52] }); bridge([[12.6, 1.6, -9], [13.5, 2.4, -14], [10.6, 2.6, -20], [6.6, 1.4, -25]], { gap: [0.58, 0.7], w: 0.5, step: 2.2 }); bridge([[-13.2, 0.8, -11.4], [-14, 1.8, -17], [-10, 2, -23]], { gap: [0.74, 0.8], w: 0.5, step: 2.2 });
  place(-8.6, 0.72, -4.9, 0.9); box(0, 0, 0, 0.34, 0.14, 0.7, KIND.stone, KIND.ground);

  await pause();
  const isle = (x, z, y, r, seed, more = {}) => cliff(x, z, y, -9, oval(r, r * 0.86, seed, 0.1), { flare: 0.55, bump: 0.42, sides: n1(34) + 12, rows: n1(8) + 4, ...more });
  isle(12.6, -7.6, 1.45, 2.3, 1.1); place(12.9, 1.45, -7.7, -0.35); temple(1.5, 0.7, 0.95, 6); isle(-12.6, -10.4, 0.7, 2.4, 2.6); isle(-9.4, -0.4, -1.1, 1.0, 4.4, { flare: 0.9 }); isle(9.2, 3.4, -1.7, 1.5, 3.1); isle(20.5, -19, 5.2, 3.0, 0.4, { grain: 0.6 }); isle(-22, -20, 4.2, 3.2, 5.6, { grain: 0.6 }); isle(16, 0.2, -1.2, 1.3, 2.2); isle(-16.5, -4.6, 1.6, 1.5, 3.7, { flare: 1 });
  place(-12.7, 0.7, -10.5, 0.4); arch(0, 0, 0, 1.9, 2.5, 0.4, 0.62, 1.3); box(0, 2.5, 0, 2.1, 0.12, 0.5, KIND.stone); place(20.5, 5.2, -18.6, -0.3); arch(0, 0, 0, 2.7, 3.2, 0.5, 0.9, 1.7);
  const wings = (x, y, z, s, turn, kind) => { place(x, y, z, turn); lathe(0, 0, [[s * 0.42, 0], [s * 0.36, s * 0.3], [s * 0.26, s * 0.34], [s * 0.2, s * 0.8]], KIND.stone, { sides: 8 }); lathe(0, 0, [[s * 0.2, s * 0.8], [s * 0.26, s * 1.2], [s * 0.16, s * 1.55], [s * 0.05, s * 1.7]], kind, { sides: 7 }); sweep([[0, s * 1.55, 0], [0, s * 1.85, s * 0.1], [0, s * 1.86, s * 0.42]], (t) => s * (0.13 - 0.1 * t), kind, 5); for (const d of [1, -1]) for (const [a, b, c, w] of [[0.9, 2.1, 1.5, 0.24], [0.7, 1.7, 1.25, 0.2], [0.5, 1.35, 1, 0.16]]) blade([d * s * 0.12, s * 1.15, 0], [d * s * a, s * c * 0.95, 0], [d * s * a * 1.35, s * b, 0], s * w, kind); };
  wings(-9.4, -1.1, -0.4, 0.62, 0.7, KIND.blue); wings(4.75, 2.9, -2.9, 0.4, -0.4, KIND.blue);
  place(-0.52, 0, 2.72, 0.25); lathe(0, 0, [[0.2, 0], [0.16, 0.12], [0.06, 0.18], [0.035, 0.7]], KIND.gold, { sides: 7 }); for (const d of [1, -1]) { blade([0, 0.66, 0], [d * 0.2, 1.02, 0.05], [d * 0.62, 0.98, 0.1], 0.17, KIND.gold, 0.5); blade([0, 0.66, 0], [d * 0.12, 0.98, -0.05], [d * 0.34, 1.16, 0], 0.12, KIND.gold, 0.5); }

  await pause();
  const [sx, sz] = SHRINE; cliff(sx, sz, -0.6, -10, oval(15, 9, 1.4, 0.06), { flare: 0.2, bump: 0.7, grain: 0.42, sides: n1(70) + 20 }); cliff(sx, sz + 4.5, 5.4, -1.2, oval(0.9, 0.8, 2), { flare: 4.6, bump: 0.7, grain: 0.7, sides: n1(40) + 14 }); cliff(sx - 7.5, sz + 3, 2.4, -1.2, oval(1, 0.9, 4), { flare: 2.4, bump: 0.6, grain: 0.6, sides: n1(26) + 12 }); cliff(sx + 8.5, sz + 2, 3.1, -1.2, oval(1.1, 0.9, 5), { flare: 2.2, bump: 0.6, grain: 0.6, sides: n1(26) + 12 });

  await pause();
  const scatter = (count, x, z, y, r, from, to, size) => { for (let i = 0; i < count; i++) { const a = from + rnd() * (to - from), q = (typeof r === 'function' ? r(a) : r) * (0.94 + rnd() * 0.07); (rnd() < 0.42 ? bush : tree)(x + Math.cos(a) * q, y + (rnd() < 0.5 ? 0 : -0.06), z + Math.sin(a) * q, size * (0.6 + rnd() * 0.8)); } };
  scatter(n1(30), 0, -0.2, 0, rim, 1.9, 3.6, 0.2); scatter(n1(10), 0, -0.2, 0, rim, -0.6, 0.3, 0.22); scatter(n1(18), PALACE[0], PALACE[2], PALACE[1], 2.25, 0.2, 3.1, 0.15); scatter(n1(14), 2.95, -1.75, 1.3, 1.75, -0.8, 3.2, 0.16); scatter(n1(9), 12.6, -7.6, 1.45, 1.9, 0, TURN, 0.36); scatter(n1(8), -12.6, -10.4, 0.7, 2, 0, TURN, 0.4); scatter(n1(9), 9.2, 3.4, -1.7, 1.1, 0, TURN, 0.34); scatter(n1(6), 16, 0.2, -1.2, 0.9, 0, TURN, 0.34); scatter(n1(8), 0.75, -3.05, 3.5, 1.05, -0.4, 3.6, 0.17); scatter(n1(7), 20.5, -19, 5.2, 2.4, 0, TURN, 0.6); scatter(n1(7), -22, -20, 4.2, 2.6, 0, TURN, 0.6);
  for (let i = 0; i < n1(34); i++) { const a = rnd() * Math.PI + (rnd() - 0.5) * 0.6, r = rim(a) * (1.02 + rnd() * 0.05); if (a > -0.2 && a < 2 && Math.hypot(Math.cos(a) * r - bx, Math.sin(a) * r - bz) < br + 0.3) continue; bush(Math.cos(a) * r, -0.5 - rnd() * 1.6, Math.sin(a) * r - 0.2, 0.12 + rnd() * 0.16); }
  for (let i = 0; i < 8; i++) { const a = 1.72 + i * 0.12; cypress(Math.cos(a) * 3.1 + 0.9, 0, Math.sin(a) * 1.3 + 1.0, 0.36 + rnd() * 0.16); }
  return m.build();
}
