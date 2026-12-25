const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 5, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 9) * 0.15;
const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

export function drawOrb(canvas, { planet, status }, seed) {
  const n = canvas.width, g = canvas.getContext('2d'), img = g.createImageData(n, n), pal = planet.colors.map(rgb), building = status === 'building';
  const R = n * (planet.ring ? 0.27 : 0.4), co = Math.cos(0.36), si = Math.sin(0.36), L = [-0.62, -0.42, 0.66];
  const pick = (v) => { const x = Math.min(0.9999, Math.max(0, v)) * (pal.length - 1), i = Math.floor(x), f = x - i; return pal[i].map((c, j) => c + (pal[i + 1][j] - c) * f); };
  for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
    const x = (px + 0.5 - n / 2) / R, y = (py + 0.5 - n / 2) / R, u = x * co + y * si, v = -x * si + y * co, r = Math.hypot(x, y);
    let c = [0, 0, 0], a = 0;
    if (r < 1.06) {
      const z = Math.sqrt(Math.max(0, 1 - r * r)), lon = Math.atan2(u, z + 0.001), lit = Math.max(0, x * L[0] + y * L[1] + z * L[2]);
      const col = planet.style === 'rock' ? pick(fbm(lon * 2.4 + seed, v * 3) * 1.25 - 0.1) : pick(v * 0.5 + 0.5 + (fbm(lon * 1.6 + seed, v * 7) - 0.5) * 0.3);
      const grit = building ? (hash(px >> 1, py >> 1) > 0.86 ? 1.5 : 0.3) : 0.82 + 0.36 * fbm(lon * 5, v * 16 + seed), edge = (1 - z) ** 3;
      a = Math.min(1, Math.max(0, (1 - r) * R + 0.5));
      c = col.map((q, j) => q * grit * (0.03 + 1.2 * lit) + (building ? pal[1][j] : 210 + 20 * j) * edge * (lit * 0.8 + (building ? 0.5 : 0.02)));
    }
    if (planet.ring) {
      const q = Math.hypot(u, v / 0.34), front = v > 0;
      if (q > 1.32 && q < 1.82 && (front || r > 1)) {
        const t = (q - 1.32) / 0.5, ang = Math.atan2(v / 0.34, u) / 6.2832 + 0.5, soft = Math.min(1, Math.min(t, 1 - t) * 0.5 * R * 0.6), shade = !front && u > 0 ? 0.35 : 1;
        let tone, k = 0.95;
        if (planet.ring === 'film') { const cell = (ang * 16) % 1, hole = (t < 0.13 || t > 0.87) && (ang * 96) % 1 < 0.5; tone = t < 0.2 || t > 0.8 || cell < 0.07 ? [34, 28, 24] : pick(hash(Math.floor(ang * 16), seed)).map((s) => s * (0.7 + 0.4 * noise(cell * 6, t * 5))); if (hole) k = 0.12; } else { tone = pick(0.6 + 0.4 * noise(t * 14, seed)); k = 0.25 + 0.6 * noise(t * 22, 3); }
        const m = k * soft; c = c.map((s, j) => (s * a * (1 - m) + tone[j] * shade * m) / Math.max(0.001, a + m - a * m)); a = a + m - a * m;
      }
    }
    img.data.set([c[0], c[1], c[2], a * 255], (py * n + px) * 4);
  }
  g.putImageData(img, 0, 0);
}
