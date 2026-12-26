import { K } from './stone.js';

const TURN = Math.PI * 2, { sin, cos, min, max, abs, hypot, PI } = Math;
export function kitOf(m, fx, lamps) {
  const { place, put, box, lathe, face, arch, gable, sweep, blade, blob, n1, rnd, index, detail } = m, sides = n1(16) + 6;
  const at = (x, y, z, turn = 0, k = 1, tip = null) => place(x, y, z, turn, 0, k, tip), some = (a, b) => a + (b - a) * rnd();
  const glow = (t, x, y, z, w, h, c, o = {}) => fx.push({ t, x, y, z, w, h, c, s: rnd(), turn: 0, ...o }), lamp = (x, y, z, r, c) => lamps.push([x, y, z, r, c]);
  const surf = (nu, nv, f, kind, info = (u, v) => [u, v], flip = 1) => {
    const p = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(f(i / nu, j / nv));
    const g = (i, j) => p[min(nv, max(0, j)) * (nu + 1) + min(nu, max(0, i))]; let base = -1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = g(i - 1, j), b = g(i + 1, j), c = g(i, j - 1), d = g(i, j + 1), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = (hypot(...n) || 1) * flip, id = put(g(i, j), n.map((x) => x / l), kind, ...info(i / nu, j / nv)); if (base < 0) base = id; }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = base + j * (nu + 1) + i; index.push(q, q + 1, q + nu + 1, q + 1, q + nu + 2, q + nu + 1); }
  };
  const ring = (pts, r, kind = K.gold) => sweep(pts, r, kind, max(5, n1(8)));
  const bar = (pts, r, kind = K.gold) => {
    const n = max(6, n1(9)), m = pts.length - 1; let base = -1; pts.forEach((p, j) => { const a = pts[max(0, j - 1)], b = pts[min(m, j + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; for (let i = 0; i <= n; i++) { const q = (i / n) * TURN, c = cos(q), s = sin(q), id = put([p[0] + u[0] * c * r, p[1] + u[1] * c * r, p[2] + s * r], [u[0] * c, u[1] * c, s], kind, i / n, j); if (base < 0) base = id; } });
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = base + j * (n + 1) + i; index.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
  };
  const pillar = (x, y, z, h, r, { shaft = K.flute, base = K.trim, cap = K.gold, tip = null, cut = false, band = false } = {}) => {
    at(x, y, z, 0, 1, tip); box(0, 0, 0, r * 3, r * 0.5, r * 3, base); lathe(0, 0, [[r * 1.42, r * 0.5], [r * 1.5, r * 0.72], [r * 1.4, r * 0.92], [r * 1.12, r * 1.08]], base, { sides });
    lathe(0, 0, [[r * 1.08, r * 1.08], [r * 1.04, h * 0.32], [r * 0.88, h - r * 1.7]], shaft, { sides }); if (band) for (const k of [0.2, 0.62]) lathe(0, 0, [[r * 1.02, h * k], [r * 1.16, h * k + r * 0.12], [r * 1.16, h * k + r * 0.5], [r * 1.02, h * k + r * 0.62]], cap, { sides });
    if (cut) { lathe(0, 0, [[r * 0.88, h - r * 1.7], [r * 0.5, h - r * 1.2], [0, h - r * 1.5]], K.rock, { sides, shape: (a) => 0.9 + 0.2 * sin(a * 3 + x) }); return; }
    lathe(0, 0, [[r * 0.9, h - r * 1.75], [r * 1.05, h - r * 1.64], [r * 0.93, h - r * 1.5]], cap, { sides }); lathe(0, 0, [[r * 0.92, h - r * 1.5], [r * 1.08, h - r * 1.0], [r * 1.55, h - r * 0.5]], base, { sides }); box(0, h - r * 0.5, 0, r * 3.2, r * 0.5, r * 3.2, base);
  };
  const beam = (x0, z0, x1, z1, y, h, d, { frieze = K.stone, trim = K.trim, gilt = K.gold } = {}) => {
    const dx = x1 - x0, dz = z1 - z0, l = hypot(dx, dz); at((x0 + x1) / 2, y, (z0 + z1) / 2, Math.atan2(-dz, dx));
    box(0, 0, 0, l, h * 0.34, d, trim); box(0, h * 0.34, 0, l, h * 0.06, d * 1.06, gilt); box(0, h * 0.4, 0, l, h * 0.32, d * 0.94, frieze); box(0, h * 0.72, 0, l + d * 0.1, h * 0.1, d * 1.2, trim); box(0, h * 0.82, 0, l + d * 0.3, h * 0.18, d * 1.42, trim);
  };
  const row = (x0, z0, x1, z1, n, y, h, r, o = {}) => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; pillar(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t, h, r, o); } if (o.beam !== 0) beam(x0, z0, x1, z1, y + h, r * 3, r * 3, o); };
  const slab = (x, y, z, w, h, d, kind = K.stone, top = K.ground) => { at(x, y, z); box(0, -h, 0, w, h, d, kind, top); };
  const carpet = (x, z0, z1, w, y = 0.03) => { at(x, y, 0); face([[-w / 2, 0, z0], [w / 2, 0, z0], [w / 2, 0, z1], [-w / 2, 0, z1]], [0, 1, 0], K.carpet, [[0, z0], [1, z0], [1, z1], [0, z1]]); for (const s of [-1, 1]) box(s * (w / 2 + 0.06), -0.02, (z0 + z1) / 2, 0.12, 0.05, abs(z1 - z0), K.gold); };
  const rail = (x0, z0, x1, z1, y = 0, h = 1, kind = K.trim) => {
    const dx = x1 - x0, dz = z1 - z0, l = hypot(dx, dz), n = max(2, Math.round((l / 0.55) * (0.4 + 0.6 * detail))); at((x0 + x1) / 2, y, (z0 + z1) / 2, Math.atan2(-dz, dx));
    box(0, 0, 0, l, h * 0.14, 0.34, kind); box(0, h * 0.86, 0, l, h * 0.14, 0.38, kind); for (let i = 0; i < n; i++) lathe(-l / 2 + ((i + 0.5) * l) / n, 0, [[0.07, h * 0.14], [0.13, h * 0.34], [0.06, h * 0.62], [0.1, h * 0.86]], kind, { sides: max(5, n1(8)) });
    for (const s of [-1, 1]) box((s * l) / 2, 0, 0, 0.5, h * 1.12, 0.5, kind);
  };
  const flame = (x, y, z, s, c = [3.2, 1.35, 0.34]) => { glow('flame', x, y + s * 0.55, z, s * 0.75, s * 1.15, c); glow('flare', x, y + s * 0.4, z, s * 3.4, s * 3.4, c.map((v) => v * 0.16)); };
  const brazier = (x, y, z, s = 1, { lit = true, light = 0, c } = {}) => { at(x, y, z); box(0, 0, 0, s * 0.62, s * 0.16, s * 0.62, K.trim); lathe(0, 0, [[s * 0.24, s * 0.16], [s * 0.13, s * 0.34], [s * 0.12, s * 0.62], [s * 0.2, s * 0.74]], K.gold, { sides: 12 }); lathe(0, 0, [[s * 0.2, s * 0.74], [s * 0.52, s * 0.92], [s * 0.6, s * 1.06], [s * 0.52, s * 1.06], [s * 0.1, s * 0.92]], K.gold, { sides }); if (lit) flame(x, y + s * 1.0, z, s, c); if (light) lamp(x, y + s * 1.5, z, light, c ?? [1.7, 0.8, 0.3]); };
  const banner = (x, y, z, w, h, turn = 0, kind = K.cloth, { ragged = 0, waveK = 0.09 } = {}) => { at(x, y, z, turn); const ph = rnd() * 6; ring([[-w * 0.62, 0, 0], [0, 0, 0], [w * 0.62, 0, 0]], 0.045); surf(n1(10) + 3, n1(12) + 4, (u, v) => [(u - 0.5) * w * (1 - 0.05 * sin(v * 3)), -v * (h - ragged * h * (0.5 + 0.5 * sin(u * 17 + ph))) - (0.5 - abs(u - 0.5)) * w * 0.5 * v ** 6, waveK * w * sin(u * 7 + v * 5 + ph) * v], kind, (u) => [u * 0.55, 0.002 + u * 0.996], -1); };
  const swag = (a, b, sag, drop, kind = K.cloth) => { at(0, 0, 0); surf(n1(18) + 4, n1(8) + 3, (u, v) => { const d = 4 * u * (1 - u); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - d * sag * (0.7 + 0.5 * v) - v * drop * (0.5 + 0.5 * d), a[2] + (b[2] - a[2]) * u + 0.12 * sin(v * 14) * d]; }, kind, (u, v) => [v * 0.9, 0.002 + v * 0.996]); };
  const arc = (x, y, g, a0 = 0, a1 = PI, n = 9) => Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / (n - 1); return [x - cos(a) * g, y + sin(a) * g, 0]; });
  const gate = (z, { g = 3.6, s = 5, wide = 24, tall = 13, deep = 2.6, wall = K.stone, trim = K.trim, gilt = K.gold, roof = true, post = K.flute, crown = true, c = [1, 1, 1], y = 0 } = {}) => {
    at(0, y, z); arch(0, 0, 0, wide, tall, deep, g, s, wall); const f = deep / 2;
    at(0, y, z + f); for (const [o, r, k] of [[0.18, 0.16, gilt], [0.62, 0.24, trim]]) { bar([[-g - o, 0, 0.1], ...arc(0, s, g + o, 0, PI, n1(16) + 9).map(([a, q]) => [a, q, 0.1]), [g + o, 0, 0.1]], r, k); }
    box(0, s + g + 0.2, 0.25, 0.9, 1.5, 0.7, gilt);
    for (const x of [g + 2.1, min(wide / 2 - 0.7, g + 5.2)]) for (const k of [-1, 1]) pillar(k * x, y, z + f + 0.35, tall - 1.6, 0.46, { shaft: post, base: trim, cap: gilt });
    at(0, y + tall - 1.6, z); box(0, 0, 0, wide + 0.5, 0.6, deep + 2.2, trim); box(0, 0.6, 0, wide + 0.2, 0.16, deep + 2.0, gilt); box(0, 0.76, 0, wide + 0.4, 0.9, deep + 1.8, wall); box(0, 1.66, 0, wide + 1.2, 0.45, deep + 3, trim);
    if (roof) { const w = 2 * g + 7; at(0, y + tall + 0.5, z); gable(0, 0, 0, w, w * 0.19, deep + 2.4, 0.5); at(0, y + tall + 0.5 + w * 0.075, z + (deep + 2.4) / 2 + 0.5); lathe(0, 0, [[0.9, -0.1], [0.9, 0.1]], gilt, { sides: 4 }); }
    if (crown) for (const k of [-1, 1]) { at(k * (wide / 2 - 0.9), y + tall + 0.5, z); box(0, 0, 0, 2.4, 0.5, 2.4, trim); lathe(0, 0, [[0.7, 0.5], [0.9, 1.2], [0.3, 1.9], [0.12, 2.8], [0, 3.1]], gilt, { sides: 8 }); }
    glow('gate', 0, y + (s + g) / 2, z, g * 2, s + g, c);
  };
  const leaves = (x, y, z, r, n, size, kind = K.leaf, flat = 0.8, shade = 0.5) => {
    at(x, y, z); n = Math.round(n * (0.3 + 0.7 * detail)); const t = rnd();
    for (let i = 0; i < n; i++) { const a = rnd() * TURN, h = 1 - 2 * rnd(), q = Math.sqrt(1 - h * h), d = [q * cos(a), h, q * sin(a)], k = r * (0.72 + 0.4 * rnd() ** 0.6), s = size * some(0.6, 1.25), w = rnd() * TURN, u = [cos(w), some(-0.7, 0.7), sin(w)], c = [d[0] * k, d[1] * k * flat, d[2] * k], v = [-u[2] * 0.55, some(-0.5, 0.5), u[0] * 0.55], nn = [d[0] * 0.9, d[1] * 0.75 + 0.3, d[2] * 0.9], o = [0, 1, 2, 3].map((j) => { const [e, f] = [[-1, 0], [0, -1], [1, 0], [0, 1]][j]; return put([c[0] + (u[0] * e + v[0] * f) * s, c[1] + (u[1] * e + v[1] * f) * s * 0.7, c[2] + (u[2] * e + v[2] * f) * s], nn, kind, d[1], t); }); index.push(o[0], o[1], o[2], o[0], o[2], o[3]); }
    if (shade) blob(0, -r * 0.04, 0, r * 0.78, kind, 0);
  };
  const tree = (x, y, z, s, kind = K.leaf, { bark = K.bark, full = 1, lean = 0 } = {}) => {
    at(x, y, z, rnd() * TURN); const h = s * some(0.9, 1.15), top = [lean * s, h, 0]; sweep([[0, -0.2, 0], [s * 0.06, h * 0.45, s * 0.05], top], (t) => s * (0.085 - 0.05 * t), bark, max(5, n1(8)));
    const crown = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * TURN + rnd(), d = s * some(0.35, 0.62), p = [top[0] + cos(a) * d, h * some(0.86, 1.2), sin(a) * d]; sweep([[top[0] * 0.6, h * 0.62, 0], [p[0] * 0.5 + top[0] * 0.3, h * 0.84, p[2] * 0.5], p], (t) => s * (0.035 - 0.022 * t), bark, 5); crown.push(p); }
    crown.push([top[0], h * 1.32, 0]); for (const p of crown) leaves(x + p[0], y + p[1], z + p[2], s * some(0.34, 0.46), 150 * full, s * 0.085, kind);
  };
  const cypress = (x, y, z, s) => { at(x, y, z); lathe(0, 0, [[s * 0.05, 0], [s * 0.04, s * 0.16]], K.wood, { sides: 6 }); const o = rnd() * 9; surf(n1(10) + 5, n1(12) + 5, (u, v) => { const a = u * TURN, r = s * 0.17 * sin(PI * min(1, 0.1 + v * 0.9)) ** 0.7 * (1 - 0.55 * v) * (1 + 0.16 * sin(a * 5 + v * 21 + o)); return [cos(a) * r, s * (0.12 + 0.88 * v), sin(a) * r]; }, K.leaf, (u, v) => [v * 1.4 - 0.7 + 0.4 * sin(u * 31 + v * 21 + o), 0.3], -1); const n = Math.round(130 * detail); for (let i = 0; i < n; i++) { const v = rnd() * 0.94, a = rnd() * TURN, r = s * 0.175 * sin(PI * min(1, 0.1 + v * 0.9)) ** 0.7 * (1 - 0.55 * v), c = cos(a), q = sin(a), Y = s * (0.12 + 0.88 * v), w = s * 0.035, id = [put([c * r - q * w, Y, q * r + c * w], [c, 0.3, q], K.leaf, 0.2, 0.4), put([c * r + q * w, Y, q * r - c * w], [c, 0.3, q], K.leaf, 0.2, 0.4), put([c * r * 1.25, Y + w * 2.6, q * r * 1.25], [c, 0.5, q], K.leaf, 1, 0.5)]; index.push(...id); } };
  const planter = (x, y, z, s) => { at(x, y, z); lathe(0, 0, [[s * 0.34, 0], [s * 0.3, s * 0.08], [s * 0.44, s * 0.34], [s * 0.5, s * 0.4], [s * 0.42, s * 0.4], [0, s * 0.36]], K.trim, { sides }); lathe(0, 0, [[s * 0.455, s * 0.3], [s * 0.48, s * 0.33]], K.gold, { sides }); cypress(x, y + s * 0.32, z, s * 1.7); };
  const isle = (x, y, z, r, deep, { cap = K.ground, bump = 0.5, grain = 0.35, taper = -0.86 } = {}) => m.cliff(x, z, y, y - deep, (a) => r * (0.92 + 0.12 * sin(a * 3 + x) + 0.06 * sin(a * 7 + z)), { flare: taper, grain, bump, cap, sides: n1(40) + 14, rows: n1(8) + 5 });
  const crag = (x, z, top, bottom, r, o = {}) => m.cliff(x, z, top, bottom, (a) => r * (0.9 + 0.16 * sin(a * 2 + x) + 0.08 * sin(a * 5 + z)), { flare: 0.35, grain: 0.3, bump: 0.55, cap: K.rock, sides: n1(36) + 14, rows: n1(9) + 5, ...o });
  const rotunda = (x, y, z, r, { floors = 2, h = r * 0.62, n = 14, top = K.dome, wall = K.stone, broken = 0, glass = false } = {}) => {
    for (let f = 0; f < floors; f++) { const q = r * (1 - 0.1 * f), Y = y + f * h, w = (TURN * q) / n; at(x, Y, z); lathe(0, 0, [[q * 0.82, 0], [q * 0.82, h]], glass ? K.glass : K.night, { sides: n1(24) + 8 }); lathe(0, 0, [[q * 1.05, h * 0.9], [q * 1.05, h * 0.94], [q * 1.1, h], [q * 0.8, h]], K.trim, { sides: n1(30) + 10 }); lathe(0, 0, [[q * 1.06, 0], [q * 1.06, h * 0.06], [q, h * 0.08]], K.trim, { sides: n1(30) + 10 });
      for (let i = 0; i < n; i++) { if (broken && f === floors - 1 && ((i * 7) % n) / n < broken) continue; place(x, Y, z, (i / n) * TURN, q); arch(0, h * 0.06, 0, w * 0.98, h * 0.86, r * 0.09, w * 0.3, h * 0.42, wall); at(x + sin(((i + 0.5) / n) * TURN) * q * 1.02, Y + h * 0.06, z + cos(((i + 0.5) / n) * TURN) * q * 1.02); lathe(0, 0, [[w * 0.09, 0], [w * 0.075, h * 0.84]], K.trim, { sides: 7 }); } }
    const Y = y + floors * h, q = r * (1 - 0.1 * (floors - 1)) * 0.92; if (top === null) return; at(x, Y, z); lathe(0, 0, Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * PI * 0.5; return [q * cos(a) * (broken ? 0.98 : 1), q * 0.92 * sin(a)]; }), glass ? K.glass : top, { sides: n1(32) + 10, to: broken ? TURN * 0.7 : TURN }); if (!broken) { lathe(0, 0, [[q * 0.1, q * 0.9], [q * 0.12, q * 1.0], [q * 0.05, q * 1.1], [q * 0.03, q * 1.4], [0, q * 1.5]], K.gold, { sides: 8 }); for (let i = 0; i < 12; i++) { at(x, Y, z, (i / 12) * TURN); ring(Array.from({ length: 7 }, (_, j) => { const a = (j / 6) * PI * 0.5; return [0, q * 0.93 * sin(a), q * 1.01 * cos(a)]; }), q * 0.018); } }
  };
  const town = (x, y, z, w, d, n, k = 13, o = {}) => { for (let i = 0; i < Math.round(n * (0.5 + 0.5 * detail)); i++) { const X = x + some(-w / 2, w / 2), Z = z + some(-d / 2, d / 2); at(X, y + (o.slope ?? 0) * abs(X), Z, Math.floor(rnd() * 4) * (PI / 2) + some(-0.15, 0.15), k * some(0.8, 1.25)); if (rnd() < 0.12) m.temple(0.62, 0.34, 0.5, 5); else m.house(some(0.28, 0.5), some(0.3, 0.95), some(0.26, 0.42)); } };
  const horn = (x, y, z, h, s, { kind = K.gold, w = 0.12, curl = 0.35, turn = 0 } = {}) => { at(x, y, z, turn); blade([0, 0, 0], [s * h * curl, h * 0.45, 0], [-s * h * 0.12, h, 0], h * w, kind, 0.4); };
  const rubble = (x, y, z, r, n, kind = K.rock, big = 0.5) => { for (let i = 0; i < n; i++) { const a = rnd() * TURN, q = r * Math.sqrt(rnd()), s = big * some(0.3, 1); at(x + cos(a) * q, y + s * 0.1, z + sin(a) * q, rnd() * 6, 1, [some(-0.6, 0.6), some(-0.6, 0.6)]); box(0, -s * 0.4, 0, s * some(0.7, 1.4), s * 0.8, s, kind); } };
  const model = (g, kind) => { const p = g.attributes.position.array, n = g.attributes.normal.array, i = g.index.array; let base = -1; for (let q = 0; q < p.length; q += 3) { const id = put([p[q], p[q + 1], p[q + 2]], [n[q], n[q + 1], n[q + 2]], kind, p[q], p[q + 1]); if (base < 0) base = id; } for (const q of i) index.push(base + q); };
  const root = (pts, r0, r1, kind = K.rock) => { at(0, 0, 0); sweep(pts, (t) => (r0 + (r1 - r0) * t) * (1 + 0.14 * sin(t * 19 + r0 * 9)), kind, max(6, n1(10))); };
  return { ...m, at, some, glow, lamp, surf, ring, bar, arc, pillar, beam, row, slab, carpet, rail, flame, brazier, banner, swag, gate, leaves, tree, cypress, planter, isle, crag, rotunda, town, horn, rubble, root, model, TURN, sides };
}
