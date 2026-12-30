export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function worldTransform({ depth, star, planet, k0, k1, k2, k3 }) {
  const t0 = clamp(depth + 1), t1 = clamp(depth), t2 = clamp(depth - 1), t3 = clamp(depth - 2);
  const s0 = k0 ** (t0 - 1), s1 = k1 ** t1, s2 = k2 ** t2, s3 = k3 ** t3;
  const g1 = (1 - t1) ** 2 * s0, g2 = (1 - t2) ** 2;
  const inner = s2 * s3;
  const systemPos = star.map((c, i) => c * g1 + (t2 > 0 ? planet[i] * (g2 - inner) : 0));
  const galaxy = s0 * s1 * inner;
  return {
    universe: k0 ** t0,
    galaxy: { scale: galaxy, pos: systemPos.map((c, i) => c - star[i] * galaxy) },
    system: { scale: (s0 * s1 * inner) / k1, pos: systemPos },
  };
}

export function smoothDamp(value, target, vel, time, dt) {
  const w = 2 / time, x = value - target, e = Math.exp(-w * dt);
  const c = (vel + w * x) * dt;
  return { value: target + (x + c) * e, vel: (vel - w * c) * e };
}

export function snapDepth(from, value, max = 3) {
  const d = value - from, need = 0.22;
  if (Math.abs(d) < need) return from;
  const base = d > 0 ? Math.floor(value) : Math.ceil(value);
  return clamp(Math.abs(value - base) > (base === from ? need : 0.45) ? base + Math.sign(d) : base, -1, max);
}

// 同一軌道上等角排列，下一圈多放幾顆。縮放時每顆仍以自己的三維座標為中心。
export function planetPosition(i, total, angle) {
  if (total === 1) {
    const a = 0.937 + Math.sin(angle) * 0.072;
    return [Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9];
  }
  const rings = Math.ceil((Math.sqrt(1 + 4 * total / 3) - 1) / 2);
  const end = (row) => Math.round(total * row * (row + 1) / (rings * (rings + 1)));
  let row = 1;
  while (i >= end(row) && row < rings) row++;
  const start = end(row - 1), count = end(row) - start;
  const a = 0.55 + (i - start) * 2 * Math.PI / count + (row - 1) * 0.87 + angle / row;
  const r = 1.9 + (row - 1) * 1.78;
  return [Math.cos(a) * r, 0, Math.sin(a) * r];
}
export const orbitRadius = (i, total) => Math.hypot(...planetPosition(i, total, 0));

const LY = 9.461e15, AU = 1.496e11, EARTH = 6.371e6, SUN = 6.957e8, lg = Math.log10;
const INNER = {
  about: (f) => [EARTH / f.close, EARTH / f.close / 40],
  projects: (f) => [AU / 1.9 / f.system, 6e7 / f.close, 6e7 / f.close / 14],
  contact: (f) => [(0.7 * SUN) / f.close, (0.7 * SUN) / f.close / 40],
  amphoreus: () => [3.7e8, 9300, 470, 0.47],
  unknown: (f) => [EARTH / (1.22 * f.close), EARTH / (1.22 * f.close) / 40],
};
export function scaleExponent(depth, section, fit, bar) {
  const e = [1e7 * LY, (5000 * LY) / fit.galaxy, ...(INNER[section] || INNER.projects)(fit)].map(lg), x = clamp(depth + 1, 0, e.length - 1), i = Math.min(e.length - 2, Math.floor(x));
  return e[i] + (e[i + 1] - e[i]) * (x - i) + lg(bar * fit.unit);
}

const UNITS = { zh: { ly: '光年', au: '天文單位', km: '公里', m: '公尺' }, en: { ly: 'light-years', au: 'AU', km: 'km', m: 'm' } };
export function formatScale(exponent, lang) {
  const m = 10 ** exponent;
  const [v, unit] = m >= LY ? [m / LY, 'ly'] : m >= AU / 10 ? [m / AU, 'au'] : m >= 1000 ? [m / 1000, 'km'] : [m, 'm'];
  const n = Number(v.toPrecision(2));
  const steps = lang === 'zh' ? [[1e8, ' 億'], [1e4, ' 萬']] : [[1e9, ' billion '], [1e6, ' million ']];
  const step = steps.find(([s]) => n >= s);
  const num = (step ? n / step[0] : n).toLocaleString('en-US', { maximumFractionDigits: 2 });
  return num + (step ? step[1] : ' ') + UNITS[lang][unit];
}
