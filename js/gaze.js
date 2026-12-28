import { createViewer } from './viewer.js';

const STAY = 7, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const WALKS = { okhema: [['okhema', 0.5], ['okhema-v3', 0.45], ['okhema-v4', 0.5]], journey: [0.68, 0.5, 0.52, 0.48, 0.72, 0.38, 0.5, 0.5, 0.5, 0.35, 0.5, 0.48, 0.5, 0.5].map((x, i) => [`story-${String(i + 1).padStart(2, '0')}`, x]) };
const ALL = ['titan-all', 0.5], TITANS = [['sanctum-06', 0.5], ['sanctum', 0.5], ['titan-time', 0.55], ['radiant', 0.5], ['okhema-05', 0.5], ['titan-sky', 0.42], ['titan-worldbearing', 0.5], ['murmuring', 0.5], ['murmuring-05', 0.5], ['titan-strife', 0.5], ['dragonbone', 0.5], ['titan-trickery', 0.66]];
const SKY = [[0.775, 0.345], [0.845, 0.47], [0.92, 0.64], [0.285, 0.27], [0.355, 0.21], [0.44, 0.17], [0.535, 0.19], [0.7, 0.265], [0.635, 0.22], [0.065, 0.62], [0.21, 0.35], [0.13, 0.48]];

export function createGaze(h, { reduced = false, onrow } = {}) {
  const flash = h('i', {}), root = h('div', { class: 'gaze', 'aria-hidden': 'true', hidden: true }, flash), spots = SKY.map(() => ({ x: 0, y: 0, r: 0 })); let view = null, place = '', picked = -1, at = 0, asked = 0, waited = 0, pending = false, side = 0, row = null, fresh = true, turning = false, w = 1, high = 1;
  const make = () => { if (view) return view; view = createViewer(h, { reduced, pose, onframe: frame }); root.prepend(view.root); addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !root.hidden) view.move((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2); }, { passive: true }); return view; };
  const list = (p) => (p === 'titans' ? [picked < 0 ? ALL : TITANS[picked]] : WALKS[p]);
  function pose(s, age, { w: cw, h: ch, qx, qy, still }) {
    const narrow = side === 0, u = still ? 0 : age / STAY, d = s.look.way % 2 ? 1 : -1, right = narrow ? 1 : Math.min(1, 1 - side / cw + 0.05);
    if (s.look.all) return { box: narrow ? [-0.1, 1.1, 60 / ch, Math.max(200, high * 0.48 - 158) / ch] : [cw < 1000 ? 0.03 : -0.015, 1 - side / cw, 0.08, 0.86], whole: true, soft: 0.16, sx: qx * 0.012, sy: qy * 0.008 };
    return { box: [0, right, 0, 1], soft: narrow ? 0 : -0.3, x: s.look.x + d * 0.035 * (u - 0.5), y: 0.5, zoom: 1.04 + 0.05 * Math.min(u, 2), walk: still ? 0 : 0.01 + 0.04 * Math.min(u, 1.6), sx: d * 0.03 * (Math.min(u, 2) - 0.5) + qx * 0.03, sy: qy * 0.02 };
  }
  function look(i, auto = false) {
    turning = auto; const mine = ++asked, all = list(place), [id, x] = all[i % all.length], many = all.length > 1; at = i % all.length; pending = true; waited = 0;
    make().show(id, { x, way: at, all: id === ALL[0], calm: many }).catch((e) => (/^40[34] /.test(e.message) ? false : null)).then((ok) => {
      if (mine !== asked) return; if (ok === null) { setTimeout(() => { if (mine !== asked) return; const w = waited; look(at, auto); waited = w; }, 1500); return; }
      pending = false; if (!ok && many && at + 1 < all.length) { look(at + 1, auto); return; } const next = many ? all[(at + 1) % all.length][0] : place === 'titans' && picked < 0 ? null : ALL[0]; if (next && (many ? !reduced : place === 'titans')) view.load(next).catch(() => {}); setTimeout(() => { if (mine === asked) view.keep([id, next]); }, 1700);
    });
  }
  function frame(dt) { if (pending) waited += dt; else if (!reduced && !view.passing && list(place).length > 1 && view.since > STAY) look(at + 1, true); }
  function set(next) { if (next === place) return; place = next; root.dataset.place = next; look(0); }
  function lay(dt) {
    const wide = w - side, rows = side === 0 || (wide < 560 && high > 560) || picked >= 0 || view.flat || view.id !== ALL[0], k = fresh || reduced ? 1 : 1 - Math.exp(-dt * 7), two = side ? (wide * 0.92) / 12 < 48 : (wide * 0.94) / 12 < 44, now = rows ? 1 + two : 0; if (now !== row) { row = now; onrow?.(rows, rows && two); } fresh = false;
    const n = two ? 6 : 12, gap = Math.min(side ? 64 : 62, (wide * 0.94) / n), base = side ? high - 122 : high * 0.48 - 78;
    spots.forEach((s, i) => { const p = rows ? { x: wide / 2 + ((i % n) - (n - 1) / 2) * gap, y: base - (two && i < 6 ? (side ? 98 : 54) : 0), r: 24 } : view.id === ALL[0] ? view.spot(...SKY[i]) : null; if (!p) return; const r = p.r ?? Math.max(24, p.k * 0.052); s.x += (p.x - s.x) * k; s.y += (p.y - s.y) * k; s.r += (r - s.r) * k; });
  }
  return {
    root, spots, ready: (p) => Promise.race([make().load(list(p)[0][0]).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]),
    get at() { return place; }, pick(i) { if (i === picked) return; picked = i; if (place === 'titans') look(0); }, get busy() { return !root.hidden && !reduced && !turning && (pending ? waited < 1 : view.pass < 0.5); },
    draw(p, depth, dt, size) {
      [w, high, side] = size; if (root.hidden) { root.hidden = false; fresh = true; } set(p); view.start(); const out = depth - 3, on = out > 0 ? smooth(0.36, 0.48, out) : 1 - smooth(2.36, 2.8, depth); flash.style.opacity = on.toFixed(3); flash.style.backgroundColor = out > 0 ? '#000' : '#fff'; view.root.style.transform = out > 0.001 ? `scale(${(1 + out * 1.4).toFixed(4)})` : ''; if (p === 'titans') lay(dt);
    },
    rest() { view?.stop(); }, hide() { if (root.hidden) return; root.hidden = true; if (row) onrow?.(false, false); row = null; asked++; place = ''; pending = false; view.stop(); view.clear(); },
  };
}
