export const TAU = Math.PI * 2, { sin, cos, min, max, abs, hypot, floor, pow } = Math;
export const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => a.map((x, i) => mix(x, b[i], t));
export const hex = (s) => s.length < 5 ? [1, 2, 3].map((i) => parseInt(s[i] + s[i], 16) / 255) : [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
export const ramp = (...stops) => { const s = stops.map(([t, c]) => [t, typeof c === 'string' ? hex(c) : c]); return (x) => { let i = 0; while (i < s.length - 2 && x > s[i + 1][0]) i++; const [a, b] = [s[i], s[i + 1]]; return lerp(a[1], b[1], step(a[0], b[0], x)); }; };
export const table = (rows) => (x) => { let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++; const p0 = rows[max(0, i - 1)], p1 = rows[i], p2 = rows[i + 1], p3 = rows[min(rows.length - 1, i + 2)], h = p2[0] - p1[0], t = clamp((x - p1[0]) / h), t2 = t * t, t3 = t2 * t;
  return p1.slice(1).map((_, k) => { const a = p1[k + 1], b = p2[k + 1], ma = p2 === p0 ? 0 : ((b - p0[k + 1]) / (p2[0] - p0[0] || 1)) * h, mb = ((p3[k + 1] - a) / (p3[0] - p1[0] || 1)) * h; return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * ma + (3 * t2 - 2 * t3) * b + (t3 - t2) * mb; }); };
export const curve = (pts) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + max(1e-5, hypot(...sub(pts[i], pts[i - 1])))); const f = table(pts.map((p, i) => [L[i] / L.at(-1), ...p])); f.len = L.at(-1); return f; };
export const along = (w) => { if (!Array.isArray(w)) return () => [w]; const r = w.map((x) => (Array.isArray(x) ? [x[0], x[1] ?? x[0], x[2] ?? 0] : [x, x, 0])); return r.length === 1 ? () => r[0] : table(r.map((x, i) => [i / (r.length - 1), ...x])); };
export const turn = (p, a, ax = 1) => { const c = cos(a), s = sin(a), [x, y, z] = p; return ax === 1 ? [x * c + z * s, y, z * c - x * s] : ax === 0 ? [x, y * c - z * s, y * s + z * c] : [x * c - y * s, x * s + y * c, z]; };
export const frame = (o, down, front) => { const y = unit(mul(down, -1)), z0 = sub(front, mul(y, dot(front, y))), z = unit(z0), x = cross(y, z); return (p) => add(add(add(o, x, p[0]), y, p[1]), z, p[2]); };
export const wave = (x) => 1 - abs(((x % 2) + 2) % 2 - 1);
export const KIND = { cloth: 0, skin: 1, hair: 2, metal: 3, glow: 4, face: 5 };

export const physique = ({ waist: [Y, K, S] = [1, 1, 1], legs = [[0, 0], [1, 0]], half = 0.11 }) => { const D = table(legs); return ([x, y, z]) => { const k = 1 - (1 - K) * Math.exp(-(((y - Y) / S) ** 2)), a = abs(x), far = step(half, half + 0.06, a), n = (a < half ? a * k : a - half * (1 - k)) + D(y)[0] * step(0, 0.05, a); return [Math.sign(x) * n, y, z * mix(k, 1, far)]; }; };
export function createDoll({ size = 2048, regions, quality = 1, shape }) {
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(size, size) : document.createElement('canvas'); canvas.width = canvas.height = size; const c = canvas.getContext('2d', { willReadFrequently: true }), rects = {}, k = size / 2048;
  c.fillStyle = '#fff'; c.fillRect(0, 0, size, size);
  for (const [name, [x, y, w, h, paint, clear]] of Object.entries(regions)) { c.save(); c.setTransform(k, 0, 0, k, x * k, y * k); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; paint(c, w, h); c.restore(); rects[name] = [x / 2048, 1 - (y + h) / 2048, w / 2048, h / 2048, clear || name === 'wing' ? 0.012 : 0.003]; }
  rects.plain ??= [2040 / 2048, 1 / 2048, 4 / 2048, 4 / 2048];
  const P = [], N = [], H = [], U = [], T = [], K = [], I = [], sheets = [], api = { tag: '', limbs: [], hands: {}, bone: null };
  const put = (p, n, h, uv, t, m) => { if (api.bone) { p = api.bone(p); n = sub(api.bone(n), api.bone([0, 0, 0])); h = sub(api.bone(h), api.bone([0, 0, 0])); } P.push(...(shape ? shape(p) : p)); N.push(...n); H.push(...h); U.push(...uv); T.push(...t); K.push(...m); return P.length / 3 - 1; };
  const fine = (n) => (quality === 1 || n < 9 ? n : max(8, Math.round(n * quality)));
  function grid(nu, nv, f, { closed, flip } = {}) {
    nu = fine(nu); nv = fine(nv);
    const pts = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(f(i / nu, j / nv));
    const at = (i, j) => pts[j * (nu + 1) + i], nor = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = closed ? at((i + nu - 1) % nu, j) : at(max(0, i - 1), j), b = closed ? at((i + 1) % nu, j) : at(min(nu, i + 1), j), d = at(i, max(0, j - 1)), e = at(i, min(nv, j + 1));
      let n = cross(sub(b, a), sub(e, d)); if (hypot(...n) < 1e-12) { const jj = j < nv / 2 ? j + 1 : j - 1, a2 = closed ? at((i + nu - 1) % nu, jj) : at(max(0, i - 1), jj), b2 = closed ? at((i + 1) % nu, jj) : at(min(nu, i + 1), jj); n = cross(sub(b2, a2), sub(e, d)); if (hypot(...n) < 1e-12) n = sub(e, d); }
      nor.push(unit(flip ? mul(n, -1) : n));
    }
    return { pts, nor, nu, nv };
  }
  const val = (t, u, v, p) => (typeof t === 'function' ? t(u, v, p) : t);
  function lay(g, { swell, line, uv = 'plain', tint = [1, 1, 1], kind = 0, gloss = 0, sway = 0, seed = Math.random(), hull, flip, map, soft, smooth = 0.82 }) {
    const r = rects[uv], q0 = r[4] ?? 0.003, base = P.length / 3, { nu, nv } = g; if (typeof tint === 'string') tint = hex(tint); sheets.push([base, api.tag]);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = j * (nu + 1) + i, u = i / nu, v = j / nv, [a, b] = map ? map(u, v, g.pts[q]) : [u, v]; put(g.pts[q], soft ? unit(lerp(g.nor[q], soft(g.pts[q], v), smooth)) : g.nor[q], hull ? hull[q] : swell ? mul(g.nor[q], max(0.03, swell(v))) : line === undefined ? g.nor[q] : mul(g.nor[q], val(line, u, v, g.pts[q])), [r[0] + clamp(a, q0, 1 - q0) * r[2], r[1] + clamp(b, q0, 1 - q0) * r[3]], val(tint, u, v, g.pts[q]), [val(kind, u, v), val(gloss, u, v), val(sway, u, v, g.pts[q]), seed]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; flip ? I.push(a, d, b, b, d, e) : I.push(a, b, d, b, e, d); }
    return base;
  }
  const solid = (nu, nv, f, o = {}) => lay(grid(nu, nv, f, { closed: true, ...o }), o);
  function cloth(nu, nv, f, o = {}) {
    const g = grid(nu, nv, f, o); nu = g.nu; nv = g.nv; const th = o.thick ?? 0.004, seed = Math.random(), at = (i, j) => g.pts[j * (nu + 1) + i], edge = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { let e = [0, 0, 0]; const p = at(i, j); if (!o.closed) { if (i === 0) e = add(e, unit(sub(p, at(1, j)))); if (i === nu) e = add(e, unit(sub(p, at(nu - 1, j)))); } if (j === 0) e = add(e, unit(sub(p, at(i, 1)))); if (j === nv) e = add(e, unit(sub(p, at(i, nv - 1)))); edge.push(e); }
    const back = { nu, nv, pts: g.pts.map((p, i) => add(p, g.nor[i], -val(th, 0, 0))), nor: g.nor.map((n) => mul(n, -1)) };
    const a = lay(g, { seed, ...o, hull: g.nor.map((n, i) => mul(unit(add(n, edge[i])), o.line ?? 1)) }), b = lay(back, { seed, ...o, tint: o.back ?? o.tint, uv: o.backUv ?? (o.back ? 'plain' : o.uv), hull: back.nor.map((n, i) => mul(unit(add(n, edge[i])), o.line ?? 1)), flip: !o.flip }), W = nu + 1;
    const rim = (p, q) => (o.flip ? I.push(a + p, a + q, b + p, a + q, b + q, b + p) : I.push(a + p, b + p, a + q, a + q, b + p, b + q));
    for (let i = 0; i < nu; i++) { rim(i, i + 1); rim(nv * W + i + 1, nv * W + i); } if (!o.closed) for (let j = 0; j < nv; j++) { rim((j + 1) * W, j * W); rim(j * W + nu, (j + 1) * W + nu); }
    return g;
  }
  function tube(path, radius, o = {}) {
    const c = typeof path === 'function' ? path : curve(path), r = along(radius), front = o.front ?? [0, 0, 1], nv = o.nv ?? 16, n2 = 2 / (o.square ?? 2), bend = o.bend;
    const f = (u, v) => { const p = c(v), t = unit(sub(c(min(1, v + 0.01)), c(max(0, v - 0.01)))), F = typeof front === 'function' ? front(v) : front, z = unit(sub(F, mul(t, dot(F, t)))), x = cross(t, z), a = u * TAU + (o.spin ?? 0), [rx, rz = rx, off = 0] = r(v), s = sin(a), q = cos(a); let m = 1; if (o.shape) m = o.shape(a, v); const X = rx * m * Math.sign(s) * pow(abs(s), n2), Z = rz * m * Math.sign(q) * pow(abs(q), n2) + off + (bend ? bend(a, v) : 0); return add(add(p, x, X), z, Z); };
    solid(o.nu ?? 16, nv, f, o); return f;
  }
  function lock(path, w, o = {}) {
    const c = typeof path === 'function' ? path : curve(path), r = typeof w === 'function' ? w : along(w), nu = o.nu ?? 10, nv = o.nv ?? 24, out = o.out, th = o.thick ?? 0.34;
    solid(nu, nv, (u, v) => { const p = c(v), t = unit(sub(c(min(1, v + 0.02)), c(max(0, v - 0.02)))), O = out(p, v), z = unit(sub(O, mul(t, dot(O, t)))), x = cross(t, z), a = u * TAU, R = r(v)[0] * (o.blunt ? 1 : mix(1, 0.68, step(0.5, 0.92, v))), s = sin(a), q = cos(a); return add(add(p, x, R * s), z, R * (q > 0 ? th * pow(q, 0.8) : th * 0.45 * q) - R * 0.16 * s * s); }, { kind: KIND.hair, uv: 'hair', soft: out, swell: (v) => r(v)[0] / 0.0165, ...o });
  }
  function gem(o, [w, h, d], { spin = 0, tilt = 0, ...m } = {}) {
    sheets.push([P.length / 3, api.tag]);
    const v = [[0, h, 0], [w, 0, 0], [0, 0, d], [-w, 0, 0], [0, 0, -d], [0, -(m.low ?? h), 0]].map((p) => add(o, turn(turn(p, spin, 2), tilt, 1)));
    for (const [a, b, e] of [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 1, 4], [5, 1, 2], [5, 2, 3], [5, 3, 4], [5, 4, 1]]) { const n = unit(cross(sub(v[b], v[a]), sub(v[e], v[a]))), r = rects.plain, t = typeof m.tint === 'string' ? hex(m.tint) : m.tint ?? [1, 1, 1]; const q = [a, b, e].map((i) => put(v[i], n, unit(sub(v[i], o)), [r[0] + 0.001, r[1] + 0.001], t, [m.kind ?? KIND.glow, m.gloss ?? 0.8, 0, 0.5])); I.push(...q); }
  }
  function facet(a, b, c, m = {}) { sheets.push([P.length / 3, api.tag]); const n = unit(cross(sub(b, a), sub(c, a))), r = rects.plain, t = typeof m.tint === 'string' ? hex(m.tint) : m.tint ?? [1, 1, 1], mid = mul(add(add(a, b), c), 1 / 3); I.push(...[a, b, c].map((p) => put(p, n, unit(add(n, sub(p, mid), 8)), [r[0] + 0.001, r[1] + 0.001], t, [m.kind ?? 0, m.gloss ?? 0.5, 0, 0.5]))); }
  function finish() {
    const F = (a) => new Float32Array(a), big = P.length / 3 > 65535;
    return { attrs: { position: [F(P), 3], normal: [F(N), 3], hull: [F(H), 3], uv: [F(U), 2], tint: [F(T), 3], kind: [F(K), 4] }, index: big ? new Uint32Array(I) : new Uint16Array(I), pixels: new Uint8Array(c.getImageData(0, 0, size, size).data.buffer), size, rects, sheets, hands: api.hands, limbs: api.limbs.map((l) => l.map((p) => (shape ? shape(p) : p))) };
  }
  return Object.assign(api, { facet, grid, lay, solid, cloth, tube, lock, gem, finish, rects, canvas });
}
