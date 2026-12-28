import { createLens } from './lens.js';

const BASE = 'images/tour/', PASS = 1.5, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = (x) => x * x * (3 - 2 * x);

export function createViewer(h, { reduced = false, pose, onframe } = {}) {
  const root = h('div', { class: 'view', 'aria-hidden': 'true' }), pics = new Map(); let lens = null, canvas = null, now = null, from = null, wait = 0, since = 0, run = 0, rest = 0, pass = 1, clock = 0, last = 0, raf = 0, held = false, on = false, fine = 1, slow = 0, count = 0, before = 0, floor = 0, mixed = false, due = null, w = 1, height = 1, px = 0, py = 0, qx = 0, qy = 0;
  try { canvas = h('canvas', { class: 'lens' }); lens = createLens(canvas); } catch (e) { console.warn('圖片的立體效果開不起來，改用一般圖片', e); }
  if (lens) { root.append(canvas); canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lens = null; canvas.remove(); pics.clear(); from = null; const was = now; now = null; if (was && on && !due) show(was.id, was.look).catch(() => {}); }); }
  const small = () => Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio, 2) < 1500 || matchMedia('(pointer: coarse)').matches;
  const flat = (src) => new Promise((ok, no) => { const im = h('img', { alt: '', draggable: 'false' }); im.onload = () => ok({ im, ar: im.naturalWidth / im.naturalHeight }); im.onerror = () => no(new Error(src)); im.src = src; });
  function get(id) {
    if (pics.has(id)) return pics.get(id); const src = `${BASE}${id}${small() ? '-s' : ''}.webp`, mine = lens, e = { pic: null, ready: null }; pics.set(id, e);
    e.ready = (mine ? mine.load(src, `${BASE}${id}-d.webp`) : flat(src)).then((p) => { if (mine !== lens) throw new Error('換成一般圖片'); if (pics.get(id) !== e) { mine?.drop(p); return null; } e.pic = p; return p; }); e.ready.catch(() => { if (pics.get(id) === e) pics.delete(id); }); return e;
  }
  const load = (id) => get(id).ready, keep = (ids) => { for (const [id, e] of pics) if (!ids.includes(id) && id !== now?.id && id !== from?.id && id !== due) { pics.delete(id); if (e.pic) lens?.drop(e.pic); } };
  async function show(id, look = {}) {
    const mine = ++wait, gl = lens; due = id; let pic; try { pic = await load(id); } catch (e) { if (e.message === 'WebGL') await new Promise((ok) => setTimeout(ok, 50)); if (mine !== wait) return false; if (gl !== lens) return show(id, look); due = null; throw e; }
    if (mine !== wait) return false; if (!pic && gl !== lens) return show(id, look); due = null; if (!pic) return false;
    if (now?.id === id) { now.look = look; return true; } from = lens && now && !reduced ? { ...now, born: clock - run } : null; pass = from ? 0 : 1; now = { id, pic, look, born: clock }; since = run = 0; rest = held ? look.rest ?? 0 : 0; root.classList.add('is-lit');
    if (!lens) { const im = pic.im.cloneNode(); im.style.objectPosition = `${(look.x ?? 0.5) * 100}% ${(look.y ?? 0.5) * 100}%`; root.append(im); void im.offsetWidth; im.className = 'is-on'; setTimeout(() => { while (root.firstElementChild !== im && im.isConnected && root.childElementCount > 1) root.firstElementChild.remove(); }, reduced ? 0 : 1100); } return true;
  }
  function shape(s, age) {
    const R = w / height, ar = s.pic.ar, p = { pic: s.pic, x: 0.5, y: 0.5, zoom: 1, walk: 0, sx: 0, sy: 0, ...pose(s, age, { tall: height > w, w, h: height, qx: reduced ? 0 : qx, qy: reduced ? 0 : qy, still: reduced }) }; if (!p.box) return p;
    const [x0, x1, y0, y1] = p.box, f = R * (x1 - x0), g = y1 - y0, base = Math[p.whole ? 'max' : 'min'](ar / f, 1 / g) / p.zoom, inner = (v, half, all) => (p.whole || half * 2 >= all ? all / 2 : clamp(v, half, all - half));
    return { ...p, x: (inner(p.x * ar, (f * base) / 2, ar) - ((x0 + x1) / 2 - 0.5) * R * base) / ar, y: inner(p.y, (g * base) / 2, 1) - ((y0 + y1) / 2 - 0.5) * base, zoom: Math.min(1, ar / R) / base };
  }
  function draw() {
    const cap = small() ? 1.5e6 : 3.7e6, k = Math.min(devicePixelRatio, 2) * fine, s = Math.min(1, Math.sqrt(cap / (w * height * k * k))); lens.size(Math.max(2, Math.round(w * k * s)), Math.max(2, Math.round(height * k * s))); const lit = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(clock * 0.5);
    if (!from) { lens.draw(shape(now, run), null, 0, clock, reduced ? 0 : 1, lit); return; }
    const e = ease(clamp(pass)), a = shape(from, clock - from.born), b = shape(now, run), rush = from.look.calm ? 0.05 : from.look.wide ? 0.08 : 0.4; a.walk += e * e * rush; a.zoom *= 1 + e * e * (from.look.calm ? 0.18 : from.look.wide ? 1.3 : 0.9); b.zoom *= 1 + (1 - e) ** 2 * (now.look.calm ? 0.06 : 0.22); b.walk = Math.max(0, b.walk - (1 - e) ** 2 * 0.12); lens.draw(a, b, clamp(pass), clock, 1, lit);
  }
  function frame(ms) {
    raf = requestAnimationFrame(frame); const raw = (ms - last) / 1000 || 0, dt = Math.min(0.05, raw); last = ms; clock += dt; if (now && !held) since += dt; if (now && (!held || run < rest)) run += dt; if (from) { pass += dt / PASS; if (pass >= 1) from = null; }
    qx += (px - qx) * Math.min(1, dt * 2.5); qy += (py - qy) * Math.min(1, dt * 2.5); if (now && lens) draw(); onframe?.(dt);
    if (raw < 0.3 && now && lens) { slow = slow ? slow * 0.92 + raw * 0.08 : raw; if (from) mixed = true; if (++count > 45) { if (before && !mixed) { if (slow > before * 0.9) { fine = 1; floor = slow; } before = 0; } else if (slow > Math.max(mixed ? 0.04 : 0.026, floor * 1.2) && fine > 0.4) { if (!mixed && !floor) before = slow; fine *= 0.75; } count = slow = 0; mixed = !!from; } }
  }
  const measure = () => { w = root.clientWidth || innerWidth; height = root.clientHeight || innerHeight; }; new ResizeObserver(measure).observe(root);
  return {
    root, load, show, keep, get id() { return now?.id ?? null; }, get since() { return since; }, get passing() { return !!from; }, get pass() { return from ? pass : 1; }, get flat() { return !lens; }, hold(k) { held = k; }, move(x, y) { px = x; py = y; },
    spot(x, y) { if (!now) return null; const s = shape(now, run), R = w / height, ar = now.pic.ar, base = Math.min(1, ar / R) / s.zoom, H = [R * base * 0.5, base * 0.5], c = s.soft ? [s.x * ar, s.y] : [clamp(s.x * ar, Math.min(H[0], ar / 2), Math.max(ar - H[0], ar / 2)), clamp(s.y, Math.min(H[1], 0.5), Math.max(1 - H[1], 0.5))]; return { x: ((x * ar - c[0]) / base + R / 2) * height, y: ((y - c[1]) / base + 0.5) * height, k: height / base }; },
    start() { if (on) return; on = true; measure(); last = performance.now(); raf = requestAnimationFrame(frame); }, stop() { on = false; cancelAnimationFrame(raf); },
    clear() { wait++; now = from = due = null; since = run = 0; keep([]); root.classList.remove('is-lit'); if (!lens) root.replaceChildren(); },
  };
}
