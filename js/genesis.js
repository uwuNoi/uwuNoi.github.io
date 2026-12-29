const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const COLORS = ['255,214,150', '255,240,222', '150,186,255', '255,120,160'];
const blank = (n) => (typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: n, height: n }) : new OffscreenCanvas(n, n));
const tick = typeof requestAnimationFrame === 'undefined' ? (f) => setTimeout(() => f(performance.now()), 16) : (f) => requestAnimationFrame(f);

const FONT = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei UI", "Microsoft JhengHei", "Noto Sans CJK TC", system-ui, sans-serif';

export function createGenesis(canvas, { width, height, ratio, quick, done }) {
  const view = canvas.getContext('2d', { alpha: false }), trail = blank(1), g = trail.getContext('2d', { alpha: false });
  let w = 1, h = 1, k = 1, S = 1;
  function size([nw, nh, r]) { w = nw; h = nh; k = r; canvas.width = trail.width = Math.round(w * k); canvas.height = trail.height = Math.round(h * k); S = Math.min(w * 0.44, h * 0.4); }
  size([width, height, ratio]);

  const sprite = (n, stops) => { const s = blank(n), q = s.getContext('2d'), f = q.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [at, c] of stops) f.addColorStop(at, `rgba(${c})`); q.fillStyle = f; q.fillRect(0, 0, n, n); return s; };
  const dots = COLORS.map((c) => sprite(32, [[0, '255,255,255,1'], [0.14, `${c},.9`], [0.4, `${c},.18`], [1, `${c},0`]]));
  const puffs = COLORS.map((c) => sprite(128, [[0, `${c},.5`], [0.35, `${c},.2`], [0.7, `${c},.045`], [1, `${c},0`]]));
  const glow = sprite(256, [[0, '255,252,244,1'], [0.05, '255,238,206,.9'], [0.13, '255,208,142,.42'], [0.3, '255,170,104,.13'], [0.6, '214,130,120,.035'], [1, '150,110,190,0']]);

  const rnd = Math.random, gauss = () => (rnd() + rnd() + rnd() - 1.5) / 0.5, arm = (r) => -Math.log(r + 0.06) * 2.3;
  const spread = Math.hypot(w, h) / 2 / S;
  const stars = Array.from({ length: w < 700 ? 1500 : 3000 }, (_, i) => {
    const kind = i % 10, bulge = kind < 2, disc = kind > 7, r = bulge ? Math.abs(gauss()) * 0.09 : 0.08 + 0.98 * rnd() ** 0.75;
    const a = bulge || disc ? rnd() * 6.2832 : (i % 4 < 2 ? 0 : Math.PI) + arm(r) + gauss() * (0.17 + 0.12 * rnd());
    return { r, a, from: spread * 1.12 * Math.sqrt(rnd()) + 0.05, turn: 1.3 + 1.5 * rnd(), late: rnd() * 0.45, tint: bulge ? (rnd() < 0.7 ? 0 : 1) : rnd() < 0.09 ? 3 : r < 0.3 ? 1 : 2, s: 2.2 + 1.4 * rnd() + 8 * rnd() ** 9, b: 0.25 + 0.75 * rnd() ** 1.6, w: rnd() * 6.28, x: NaN, y: 0 };
  });
  const clouds = Array.from({ length: 130 }, (_, i) => { const r = 0.12 + 0.86 * rnd() ** 0.8; return { r, a: (i % 2) * Math.PI + arm(r) + gauss() * 0.13, s: 0.2 + 0.3 * rnd(), tint: r < 0.3 ? 0 : rnd() < 0.24 ? 3 : 2, b: 0.35 + 0.65 * rnd() }; });
  let mark = null, strokes, star, name = '', since = 0;
  function write(v) {
    since = t;
    if (typeof v === 'string') { name = v; return; }
    mark = v; strokes = v.strokes.map((s) => ({ path: new Path2D(s.d), len: s.len })); star = new Path2D(v.star);
  }

  let t = 0, last = 0, load = 0, form = 0, fall = 0, ending = false, over = false, span = quick ? 0.75 : 2.5;
  function draw(dt) {
    const wipe = 1 - Math.exp(-dt * (11 + 22 * fall));
    g.setTransform(k, 0, 0, k, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = `rgba(0,0,0,${wipe.toFixed(3)})`; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    const c = fall * fall * fall, seen = smooth(0, 0.6, t), co = Math.cos(-0.24), si = Math.sin(-0.24), flat = 0.58;
    const place = (r, a, tilt) => { const x = Math.cos(a) * r * S, y = Math.sin(a) * r * S * tilt; return [w / 2 + x * co - y * si, h / 2 + x * si + y * co]; };
    const spin = (r) => (t * 0.3) / (r + 0.3) + fall * fall * (1.5 + 2.4 / (r + 0.35));

    const lines = COLORS.map(() => []);
    for (const p of stars) {
      const e = smooth(0, 1, form * 1.45 - p.late), r = (p.from + (p.r - p.from) * e) * (1 - c);
      const [x, y] = place(r, p.a - (1 - e) * p.turn + spin(p.r) * (0.25 + 0.75 * e), 1 - flat * e), dx = x - p.x, dy = y - p.y;
      const fast = Math.hypot(dx, dy) || 0;
      if (fast > 0.7) lines[p.tint].push(p.x, p.y, x, y);
      p.x = x; p.y = y;
      const d = p.s * (1 + 0.25 * (1 - e)) + fall * 1.5;
      g.globalAlpha = clamp(seen * p.b * (0.5 + 0.5 * Math.sin(t * 2.2 + p.w) ** 2) * (e > 0.98 ? wipe * 3 : 0.6) / (1 + fast * 0.55));
      g.drawImage(dots[p.tint], x - d / 2, y - d / 2, d, d);
    }
    g.lineWidth = 1.15; g.lineCap = 'butt'; g.globalAlpha = (0.52 - 0.3 * smooth(0.6, 1, form)) * seen;
    lines.forEach((l, i) => { if (!l.length) return; g.strokeStyle = `rgb(${COLORS[i]})`; g.beginPath(); for (let j = 0; j < l.length; j += 4) { g.moveTo(l[j], l[j + 1]); g.lineTo(l[j + 2], l[j + 3]); } g.stroke(); });

    const v = view, body = smooth(0.5, 0.97, form) * (1 - smooth(0.1, 0.75, fall));
    v.setTransform(1, 0, 0, 1, 0, 0); v.globalCompositeOperation = 'copy'; v.globalAlpha = 1; v.drawImage(trail, 0, 0);
    v.setTransform(k, 0, 0, k, 0, 0); v.globalCompositeOperation = 'lighter';
    if (body > 0) for (const p of clouds) {
      const [x, y] = place(p.r * (1 - c), p.a + (t * 0.3) / (p.r + 0.3) + fall * fall * 2, 1 - flat), d = p.s * S * (1 + 0.5 * (1 - body));
      v.globalAlpha = body * p.b * 0.62; v.drawImage(puffs[p.tint], x - d / 2, y - d * 0.32, d, d * 0.64);
    }
    const R = S * (0.12 + 0.95 * form * form * (1 - 0.72 * smooth(0, 1, fall))), P = 1 - 0.42 * (1 - c);
    for (let a = seen * (0.3 + 1.7 * form + 1.6 * c); a > 0; a -= 1) { v.globalAlpha = Math.min(1, a); v.drawImage(glow, w / 2 - R, h / 2 - R * P, R * 2, R * 2 * P); }

    v.globalCompositeOperation = 'source-over';
    const out = 1 - smooth(0, 0.45, fall), at = (t - since) / (quick ? 0.45 : 1);
    if (out > 0 && name) {
      v.font = `300 64px ${FONT}`; v.textAlign = 'center'; v.textBaseline = 'middle';
      const z = Math.min(1, Math.min(420, w * 0.84) / Math.max(1, v.measureText(name).width));
      v.translate(w / 2, h / 2 + S * 0.62 + 62); v.scale(z, z);
      v.globalAlpha = out * smooth(0.25, 1.5, at); v.fillStyle = '#f4f1ea'; v.fillText(name, 0, 0);
    }
    if (out > 0 && mark) {
      const top = h / 2 + S * 0.62 + 26, z = Math.min(Math.min(270, w * 0.54) * mark.span, w * 0.84, (h - top - 14) / mark.box[1] * mark.box[0]) / mark.box[0], step = Math.min(0.2, 1.4 / strokes.length);
      v.translate((w - mark.box[0] * z) / 2, top); v.scale(z, z);
      v.lineWidth = mark.wide; v.lineCap = v.lineJoin = 'round'; v.strokeStyle = v.fillStyle = '#f4f1ea';
      strokes.forEach((s, i) => { const e = smooth(0, 1, (at - 0.25 - i * step) / 1.05); if (e <= 0) return; v.globalAlpha = out * smooth(0.02, 0.4, e); v.setLineDash([s.len, s.len + 20]); v.lineDashOffset = s.len * (1 - e); v.stroke(s.path); });
      const pop = smooth(1.5, 1.95, at);
      if (pop > 0) { v.globalAlpha = out; v.translate(...mark.at); v.rotate((1 - pop) * 1.6); v.scale(pop, pop); v.translate(-mark.at[0], -mark.at[1]); v.fill(star); }
    }
  }
  function frame(now) {
    if (over) return;
    const dt = clamp((now - (last || now)) / 1000, 0, 0.05); last = now; t += dt;
    form += (Math.min(load, t / span) - form) * (1 - Math.exp(-dt * 4.5));
    if (ending && form > 0.93 && t > span + since) fall = Math.min(1, fall + dt / (quick ? 0.42 : 0.72));
    draw(dt);
    if (fall >= 1) { over = true; done(); return; }
    tick(frame);
  }
  tick(frame);
  return { size, write, progress: (v) => { load = v; }, finish: () => { load = 1; ending = true; }, hurry: () => { span = Math.min(span, 0.4); }, stop: () => { over = true; } };
}
