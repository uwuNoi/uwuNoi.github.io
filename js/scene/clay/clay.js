const { sqrt, abs, min, max, exp, sin, cos, ceil, floor, hypot, PI } = Math, mix = (a, b, t) => a + (b - a) * t;
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], flip = (p, s) => [p[0] * s, p[1], p[2]];
const turn = ([x, y, z]) => { const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z); return [c * e, -c * f, d, a * f + b * e * d, a * e - b * f * d, -b * c, b * f - a * e * d, b * e + a * f * d, a * c]; };
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), g = (a, b, c) => hash(i + a, j + b, k + c); return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v), mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v), w); };
export const curve = (pts, n) => Array.from({ length: n + 1 }, (_, q) => { const x = (q / n) * (pts.length - 1), i = min(pts.length - 2, floor(x)), t = x - i, a = pts[max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[min(pts.length - 1, i + 2)]; return b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)); });

export function createClay({ soft = 0.04, joint = 0.05 } = {}) {
  const prims = [], thin = []; let base = {};
  const push = (type, d, box, o) => prims.push({ type, ...d, box, k: o.k ?? soft, cut: !!o.cut, c: o.c ?? [0.5, 0.5, 0.5], lit: o.lit ?? 0, gloss: o.gloss ?? 0.2, bone: o.bone ?? 0, tag: o.tag ?? 0 });
  const me = {
    with(o, f) { const was = base; base = { ...base, ...o }; f(me); base = was; return me; },
    ball(p, r, o = {}) { o = { ...base, ...o }; const R = typeof r === 'number' ? [r, r, r] : r, m = max(...R); push(0, { p, r: R, m: turn(o.rot ?? [0, 0, 0]) }, [p, m], o); return me; },
    limb(a, b, ra, rb = ra, o = {}) { o = { ...base, ...o }; const d = sub(b, a), l = hypot(...d) || 1e-6; push(1, { p: a, d, ra, rb, l2: l * l }, [add(a, d, 0.5), l / 2 + max(ra, rb)], o); return me; },
    tube(pts, rs, o = {}, n = pts.length * 3) { const c = curve(pts, n), r = (i) => { const x = (i / n) * (rs.length - 1), j = min(rs.length - 2, floor(x)); return mix(rs[j], rs[j + 1], x - j); }; for (let i = 0; i < n; i++) me.limb(c[i], c[i + 1], r(i), r(i + 1), { ...o, bone: typeof o.bone === 'function' ? o.bone(i / n) : o.bone ?? base.bone, c: typeof o.c === 'function' ? o.c(i / n) : o.c ?? base.c }); return me; },
    box(p, h, r, o = {}) { o = { ...base, ...o }; push(2, { p, r: [h[0] - r, h[1] - r, h[2] - r], e: r, m: turn(o.rot ?? [0, 0, 0]) }, [p, hypot(...h)], o); return me; },
    horn(pts, rs, o = {}, { n = 14, sides = 7, flat = 1 } = {}) { o = { ...base, ...o }; const c = curve(pts, n), R = (i) => { const x = (i / n) * (rs.length - 1), j = min(rs.length - 2, floor(x)); return mix(rs[j], rs[j + 1], x - j); }; let up = o.up ?? [0, 1, 0]; const rows = c.map((p, i) => { const t = unit(sub(c[min(n, i + 1)], c[max(0, i - 1)])); if (abs(t[0] * up[0] + t[1] * up[1] + t[2] * up[2]) > 0.96) up = [0, 0, 1]; const x = unit(cross(up, t)), y = cross(t, x); up = y; return Array.from({ length: sides + 1 }, (_, j) => { const a = (j / sides) * PI * 2; return add(add(p, x, cos(a) * R(i)), y, sin(a) * R(i) * flat); }); }); thin.push({ rows, o }); return me; },
    sheet(rows, o = {}) { thin.push({ rows, o: { ...base, ...o } }); return me; },
    orb(p, r, o = {}, n = 12) { o = { ao: 1, ...base, ...o }; const R = typeof r === 'number' ? [r, r, r] : r, m = turn(o.rot ?? [0, 0, 0]); thin.push({ rows: Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * PI; return Array.from({ length: 2 * n + 1 }, (_, j) => { const b = (j / n) * PI, u = sin(a + 1e-4) * sin(b) * R[0], v = cos(a) * R[1], w = sin(a + 1e-4) * cos(b) * R[2]; return [p[0] + m[0] * u + m[1] * v + m[2] * w, p[1] + m[3] * u + m[4] * v + m[5] * w, p[2] + m[6] * u + m[7] * v + m[8] * w]; }); }), o }); return me; },
    form: (f) => { me.carve = f; return me; },
    mesh(cell) {
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], out = { p: [], n: [], tint: [], more: [], bone: [], weight: [], index: [] }; for (const q of prims) if (!q.cut) for (let i = 0; i < 3; i++) { lo[i] = min(lo[i], q.box[0][i] - q.box[1]); hi[i] = max(hi[i], q.box[0][i] + q.box[1]); }
      if (prims.length) solid(prims, lo.map((x) => x - cell * 3), hi.map((x) => x + cell * 3), cell, out, joint, me.carve);
      for (const { rows, o } of thin) { const from = out.p.length / 3, n = rows.length, m = rows[0].length, B = typeof o.bone === 'function' ? o.bone : () => o.bone ?? 0, C = typeof o.c === 'function' ? o.c : () => o.c ?? [0.5, 0.5, 0.5], L = typeof o.lit === 'function' ? o.lit : () => o.lit ?? 0, first = out.index.length; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = sub(rows[min(n - 1, i + 1)][j], rows[max(0, i - 1)][j]), wrap = hypot(...sub(rows[i][0], rows[i][m - 1])) < 1e-6, b = sub(rows[i][j + 1 < m ? j + 1 : wrap ? 1 : j], rows[i][j > 0 ? j - 1 : wrap ? m - 2 : j]); let N = unit(cross(b, a)); if (!isFinite(N[0]) || hypot(...N) < 0.5) N = [0, 1, 0]; const u = i / (n - 1), w = j / (m - 1), bone = B(u, w); out.p.push(...rows[i][j]); out.n.push(...N); out.tint.push(...C(u, w), L(u, w)); out.more.push(typeof o.ao === 'function' ? o.ao(u, w) : o.ao ?? mix(0.55, 1, min(1, u * 2.2)), typeof o.gloss === 'function' ? o.gloss(u, w) : o.gloss ?? 0.2, o.tag ?? 0); if (Array.isArray(bone)) { out.bone.push(bone[0], bone[1], 0, 0); out.weight.push(1 - bone[2], bone[2], 0, 0); } else { out.bone.push(bone, 0, 0, 0); out.weight.push(1, 0, 0, 0); } } for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = from + i * m + j; out.index.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }  if (o.shut) face(out, from, first, rows); }
      const F = (a) => Float32Array.from(a); return { attrs: { position: [F(out.p), 3], normal: [F(out.n), 3], tint: [F(out.tint), 4], more: [F(out.more), 3], bone: [F(out.bone), 4], weight: [F(out.weight), 4] }, index: Uint32Array.from(out.index) };
    },
  };
  return me;
}

function face(out, from, first, rows) {
  const { p, n, index } = out, at = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], m = rows[0].length; let sum = 0; rows.forEach((row, i) => { const c = row.slice(0, -1).reduce((s, q) => add(s, q, 1 / (m - 1)), [0, 0, 0]); row.forEach((q, j) => { sum += dot(at(n, from + i * m + j), sub(q, c)); }); });
  if (sum < 0) for (let i = from * 3; i < n.length; i++) n[i] = -n[i];
  for (let i = first; i < index.length; i += 3) { const [a, b, c] = [index[i], index[i + 1], index[i + 2]], A = at(p, a), N = cross(sub(at(p, b), A), sub(at(p, c), A)); if (dot(N, add(add(at(n, a), at(n, b)), at(n, c))) < 0) { index[i + 1] = c; index[i + 2] = b; } }
}

function far(q, x, y, z) {
  if (q.type === 1) { const X = x - q.p[0], Y = y - q.p[1], Z = z - q.p[2], d = q.d; let t = (X * d[0] + Y * d[1] + Z * d[2]) / q.l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const a = X - d[0] * t, b = Y - d[1] * t, c = Z - d[2] * t; return sqrt(a * a + b * b + c * c) - (q.ra + (q.rb - q.ra) * t); }
  const X = x - q.p[0], Y = y - q.p[1], Z = z - q.p[2], m = q.m, a = m[0] * X + m[3] * Y + m[6] * Z, b = m[1] * X + m[4] * Y + m[7] * Z, c = m[2] * X + m[5] * Y + m[8] * Z, r = q.r;
  if (q.type === 0) { const u = a / r[0], v = b / r[1], w = c / r[2], k0 = sqrt(u * u + v * v + w * w), e = u / r[0], f = v / r[1], g = w / r[2], k1 = sqrt(e * e + f * f + g * g); return k1 < 1e-9 ? -min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1; }
  const u = abs(a) - r[0], v = abs(b) - r[1], w = abs(c) - r[2], U = max(u, 0), V = max(v, 0), W = max(w, 0); return sqrt(U * U + V * V + W * W) + min(max(u, v, w), 0) - q.e;
}
function field(list, x, y, z) { let d = 1e3; for (let i = 0; i < list.length; i++) { const q = list[i], e = far(q, x, y, z), k = q.k; if (q.cut) { const h = max(k - abs(d + e), 0) / k; d = max(d, -e) + h * h * k * 0.25; } else { const h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k * 0.25; } } return d; }

function solid(prims, lo, hi, cell, out, joint, carve) {
  const B = 6, N = lo.map((x, i) => ceil((hi[i] - x) / cell / B) * B + 1), [nx, ny, nz] = N, F = new Float32Array(nx * ny * nz).fill(9), at = (i, j, k) => i + nx * (j + ny * k), lists = new Map(), K = max(...prims.map((q) => q.k)), R = (B * cell * sqrt(3)) / 2, bx = (nx - 1) / B, by = (ny - 1) / B, bz = (nz - 1) / B, live = [];
  for (let c = 0; c < bz; c++) for (let b = 0; b < by; b++) for (let a = 0; a < bx; a++) {
    const x = lo[0] + (a + 0.5) * B * cell, y = lo[1] + (b + 0.5) * B * cell, z = lo[2] + (c + 0.5) * B * cell, ds = prims.map((q) => (abs(x - q.box[0][0]) + abs(y - q.box[0][1]) + abs(z - q.box[0][2]) > (q.box[1] + R + K) * 1.8 + 0.4 ? 9 : far(q, x, y, z))); let m = 9; prims.forEach((q, i) => { if (!q.cut) m = min(m, ds[i]); }); if (m > R * 1.7 + K || m > 8) continue;
    const list = prims.filter((q, i) => ds[i] < (q.cut ? R * 1.7 + K : m + 2 * R * 1.7 + K)); lists.set(a + bx * (b + by * c), list); live.push([a, b, c, list]); for (let k = 0; k <= B; k++) for (let j = 0; j <= B; j++) for (let i = 0; i <= B; i++) { const g = at(a * B + i, b * B + j, c * B + k); if (F[g] === 9) F[g] = field(list, lo[0] + (a * B + i) * cell, lo[1] + (b * B + j) * cell, lo[2] + (c * B + k) * cell); }
  }
  const ids = new Map(), E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], off = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1], g = new Float64Array(8), from = out.p.length / 3; let count = 0; const h = cell * 0.35;
  for (const [a, b, c, list] of live) {
    const wide = list.some((q) => q.cut) ? list : list, f = carve ? (x, y, z) => field(wide, x, y, z) + carve(x, y, z) : (x, y, z) => field(wide, x, y, z);
    for (let k = c * B; k < c * B + B; k++) for (let j = b * B; j < b * B + B; j++) for (let i = a * B; i < a * B + B; i++) {
      const o = at(i, j, k); let neg = 0; for (let q = 0; q < 8; q++) { g[q] = F[o + off[q]]; if (g[q] < 0) neg++; } if (!neg || neg === 8) continue;
      let x = 0, y = 0, z = 0, n = 0; for (const [p, q] of E) { if (g[p] < 0 === g[q] < 0) continue; const t = g[p] / (g[p] - g[q]); x += (p & 1) + ((q & 1) - (p & 1)) * t; y += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t; z += (p >> 2) + ((q >> 2) - (p >> 2)) * t; n++; }
      x = lo[0] + (i + x / n) * cell; y = lo[1] + (j + y / n) * cell; z = lo[2] + (k + z / n) * cell; let gx, gy, gz, l;
      for (let s = 0; s < 2; s++) { const A = f(x + h, y - h, z - h), C = f(x - h, y - h, z + h), D = f(x - h, y + h, z - h), G = f(x + h, y + h, z + h); gx = A - C - D + G; gy = -A - C + D + G; gz = -A + C - D + G; l = sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= l; gy /= l; gz /= l; if (!s) { const d = max(-cell * 0.7, min(cell * 0.7, f(x, y, z))); x -= gx * d; y -= gy * d; z -= gz * d; } }
      let ao = 0; for (const [e, w] of [[1.5, 0.3], [4, 0.3], [8, 0.25], [14, 0.2]]) { const H = e * cell; ao += w * max(0, min(1, (H - field(list, x + gx * H, y + gy * H, z + gz * H)) / H)); }
      let sum = 0, c0 = 0, c1 = 0, c2 = 0, li = 0, gl = 0, tag = 0, tagW = 0, m = 9; const ds = list.map((q) => { const d = far(q, x, y, z); if (!q.cut) m = min(m, d); return d; }), W = {}; list.forEach((q, i2) => { if (q.cut) return; const w = exp(-(ds[i2] - m) / max(0.002, cell * 0.16)); sum += w; c0 += q.c[0] * w; c1 += q.c[1] * w; c2 += q.c[2] * w; li += q.lit * w; gl += q.gloss * w; if (w > tagW) { tagW = w; tag = q.tag; } const b2 = exp(-(ds[i2] - m) / joint), add1 = (b3, w3) => { W[b3] = max(W[b3] ?? 0, w3); }; if (Array.isArray(q.bone)) { add1(q.bone[0], b2 * (1 - q.bone[2])); add1(q.bone[1], b2 * q.bone[2]); } else add1(q.bone, b2); });
      for (const q of list) if (q.cut && q.lit) { const w = exp(-abs(far(q, x, y, z)) / (cell * 1.2)); c0 = mix(c0, q.c[0] * sum, w); c1 = mix(c1, q.c[1] * sum, w); c2 = mix(c2, q.c[2] * sum, w); li = mix(li, q.lit * sum, w); }
      const top = Object.entries(W).sort((p, q) => q[1] - p[1]).slice(0, 4), tw = top.reduce((s, q) => s + q[1], 0); while (top.length < 4) top.push([0, 0]);
      ids.set(o, count++); out.p.push(x, y, z); out.n.push(gx, gy, gz); out.tint.push(c0 / sum, c1 / sum, c2 / sum, li / sum); out.more.push(max(0.12, 1 - ao * 0.95), gl / sum, tag); out.bone.push(...top.map((q) => +q[0])); out.weight.push(...top.map((q) => q[1] / tw));
    }
  }
  const quad = (a, b, c, d, s) => { const A = ids.get(a), C = ids.get(b), D = ids.get(c), G = ids.get(d); if (A === undefined || C === undefined || D === undefined || G === undefined) return; if (!s) out.index.push(from + A, from + C, from + D, from + A, from + D, from + G); else out.index.push(from + A, from + D, from + C, from + A, from + G, from + D); };
  for (const o of ids.keys()) { const s = F[o] < 0; if (s !== F[o + 1] < 0) quad(o, o - nx, o - nx - nx * ny, o - nx * ny, !s); if (s !== F[o + nx] < 0) quad(o, o - nx * ny, o - nx * ny - 1, o - 1, !s); if (s !== F[o + nx * ny] < 0) quad(o, o - 1, o - 1 - nx, o - nx, !s); }
}
