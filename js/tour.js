import { t } from './i18n.js';
import { FOCUS, TOUR } from './tour-data.js';
import { createViewer } from './viewer.js';

const REST = 8.5, WIDE = 7, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), WAYS = [[0.5, 0.52, 0.06, 0], [0.46, 0.5, -0.07, 0.012], [0.55, 0.5, 0.07, -0.01], [0.5, 0.47, 0, 0.02], [0.52, 0.53, -0.05, -0.012]];

export function createTour(h, { change, busy, reduced = false }) {
  const num = h('b', {}), name = h('h2', { tabindex: '-1' }), text = h('p', {}), stop = h('div', { class: 'stop', hidden: true }, num, name, text), bar = h('div', { class: 'track' }), said = h('p', { class: 'said', role: 'status' });
  const button = (kind, onclick) => h('button', { type: 'button', class: kind, onclick }), prev = button('prev', () => step(-1)), hold = button('hold', () => pause(!paused)), next = button('next', () => step(1)), whole = button('whole', () => home()), enter = button('enter', () => begin()), deck = h('div', { class: 'deck' }, bar, h('div', { class: 'keys' }, whole, prev, hold, next));
  const view = createViewer(h, { reduced, onframe: frame, pose(s, age, { tall, qx, qy, still }) { const w = WAYS[s.look.way ?? 0], u = age / (s.look.stay ?? REST), go = still ? 0 : 1, f = FOCUS[s.id] ?? 0.5, side = f > 0.64 ? 1 : f < 0.36 ? -1 : (s.look.way ?? 0) % 2 ? 1 : -1; return { zoom: 1.045 + go * (s.look.wide ? 0.05 : 0.035) * u, x: tall ? f + go * side * (0.04 * u - 0.16 * (1 - clamp(u / 0.6)) ** 2.2) : w[0], y: w[1], walk: go * (s.look.wide ? clamp(0.01 + u * 0.05, 0, 0.09) : clamp(0.02 + u * 0.24, 0, 0.36)), sx: go * (w[2] * (u - 0.5) + qx * 0.05) * (s.look.wide ? 0.6 : 1), sy: go * (w[3] * (u - 0.5) + qy * 0.03) }; } });
  const root = h('section', { class: 'tour', hidden: true }, view.root, stop, enter, deck, said), bad = new Set(); let map = null, at = -1, lap = 0, turn = 0, drawn = '', paused = false, open = false, auto = false, late = 0, tries = 0, loading = false, lang = 'zh', stay = REST;
  const spots = () => TOUR[map].spots, wides = () => [map, ...TOUR[map].wide].filter((id) => !bad.has(id)), words = (s) => s[lang === 'en' ? 4 : 3], none = () => spots().every((s) => bad.has(s[0])), missing = (e) => /^40[34] /.test(e.message), gone = (e) => missing(e) || (view.flat && navigator.onLine !== false && ++tries > 3), time = (s) => clamp(lang === 'en' ? 3.5 + words(s).split(' ').length / 3 : 3 + words(s).length / 7, REST, 14);
  function keys() {
    const all = spots(); root.classList.toggle('is-walking', at >= 0); deck.inert = at < 0; enter.inert = at >= 0; enter.textContent = t(lang, 'enter'); whole.textContent = t(lang, 'whole'); prev.setAttribute('aria-label', t(lang, 'prev')); next.setAttribute('aria-label', t(lang, 'next')); hold.setAttribute('aria-label', t(lang, paused ? 'play' : 'pause')); hold.classList.toggle('is-paused', paused); hold.hidden = reduced;
    if (bar.dataset.of !== `${map} ${lang}`) { bar.dataset.of = `${map} ${lang}`; bar.replaceChildren(...all.map((q, i) => h('button', { type: 'button', 'aria-label': q[lang === 'en' ? 2 : 1], title: q[lang === 'en' ? 2 : 1], onclick: () => jump(i) }, h('i', {})))); }
    [...bar.children].forEach((b, i) => { b.classList.toggle('is-past', i < at); if (i === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); b.firstChild.style.transform = ''; });
  }
  function tell() {
    const all = spots(), s = all[at], spot = `${map} ${at}`; stop.hidden = !s; if (!s) { drawn = ''; return; } num.textContent = `${String(at + 1).padStart(2, '0')} / ${String(all.length).padStart(2, '0')}`; name.replaceChildren(...s[lang === 'en' ? 2 : 1].split(/(?<=•)/).map((x) => h('span', {}, x))); text.textContent = words(s);
    if (spot !== drawn) { drawn = spot; stop.classList.remove('is-new'); void stop.offsetWidth; stop.classList.add('is-new'); said.textContent = `${name.textContent}. ${text.textContent}`; }
  }
  const ahead = (...ids) => { for (const id of ids) if (id && !bad.has(id)) view.load(id).catch((e) => { if (missing(e)) bad.add(id); }); };
  const settle = (mine, ids) => setTimeout(() => { if (mine === turn && open) view.keep(ids); }, 1700);
  const again = (mine, fn, ms = 1500) => setTimeout(() => { if (mine === turn && open) fn(); }, ms);
  async function jump(i, d = 1) {
    const mine = ++turn, all = spots(); let k = i; while (all[k] && bad.has(all[k][0])) k += d; if (!all[k]) { if (none()) { const on = auto; if (at >= 0) home(); auto = false; if (on) change({ turn: 1 }); } else if (d > 0) change({ turn: 1 }); else home(); return; }
    const was = at; at = k; loading = true; late = 0; keys(); if (was < 0) tell(); stay = time(all[k]); view.keep([all[k][0], all[k + 1]?.[0], all[k - 1]?.[0], map]);
    let ok; try { ok = await view.show(all[k][0], { way: (k + 1) % WAYS.length, stay, x: FOCUS[all[k][0]], rest: stay * 0.6 }); } catch (e) { if (mine !== turn) return; if (!gone(e)) { again(mine, () => jump(k, d)); return; } tries = 0; bad.add(all[k][0]); jump(k + d, d); return; }
    if (mine !== turn) return; if (!ok) { again(mine, () => jump(k, d), 0); return; } tries = 0; loading = false; tell(); const more = all[k + 1]?.[0] ?? change({ peek: 1 }); ahead(more); settle(mine, [all[k][0], more, all[k - 1]?.[0], map]);
  }
  async function wide(i) {
    const mine = ++turn, list = wides(); if (!list.length) { loading = false; return; } lap = i % list.length; const id = list[lap]; loading = true; late = 0; view.keep([...list, spots()[0]?.[0]]); let ok; try { ok = await view.show(id, { way: lap % WAYS.length, wide: true, stay: WIDE, x: FOCUS[id] }); } catch (e) { if (mine !== turn) return; if (!gone(e)) { again(mine, () => wide(lap)); return; } tries = 0; bad.add(id); wide(lap); return; }
    if (mine !== turn) return; if (!ok) { again(mine, () => wide(lap), 0); return; } tries = 0; loading = false; ahead(list[lap + 1] ?? list[0], spots()[0]?.[0]); settle(mine, [...list, spots()[0]?.[0]]);
  }
  function begin() { if (!open || at >= 0) return; if (none()) { change({ turn: 1 }); return; } const held = root.contains(document.activeElement); pause(false); auto = true; change({ walking: true }); jump(0); if (held) name.focus({ preventScroll: true }); }
  function home() { const held = deck.contains(document.activeElement) || stop.contains(document.activeElement); at = -1; auto = false; keys(); tell(); change({ walking: false }); if (held) enter.focus({ preventScroll: true }); wide(0); }
  function step(d) { if (!open) return; if (at < 0) { if (d > 0) begin(); else change({ turn: -1 }); } else if (at + d < 0) home(); else jump(at + d, d); }
  function pause(on) { paused = on; hold.classList.toggle('is-paused', on); hold.setAttribute('aria-label', t(lang, on ? 'play' : 'pause')); }
  function frame(dt) {
    const rest = paused || loading || busy?.() || document.hidden; view.hold(rest); if (loading) late += dt; root.classList.toggle('is-late', loading && late > 0.6); if (at >= 0 && !reduced) { const i = bar.children[at]?.firstChild; if (i) i.style.transform = `scaleX(${loading ? 0 : clamp(view.since / stay)})`; }
    if (rest || reduced || view.passing) return; if (at >= 0) { if (view.since > stay) jump(at + 1); } else if (view.since > WIDE) { if (auto) begin(); else if (wides().length > 1) wide(lap + 1); }
  }
  let down = null, calm = 0; root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') view.move((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2); });
  root.addEventListener('pointerdown', (e) => { down = e.isPrimary && !e.target.closest('button') ? [e.clientX, e.clientY] : null; }); root.addEventListener('pointercancel', () => { down = null; });
  root.addEventListener('pointerup', (e) => { if (!down) return; const dx = e.clientX - down[0], dy = e.clientY - down[1]; down = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) step(dx < 0 ? 1 : -1); else if (at < 0 && Math.hypot(dx, dy) < 8) begin(); });
  return {
    root, step, begin, home, pause, get walking() { return at >= 0; }, get isOpen() { return open; }, get map() { return map; }, get at() { return at; }, get view() { return view; },
    ready(m) { if (!open) view.keep([m]); return view.load(m); }, toggle() { if (at >= 0 && !reduced) pause(!paused); },
    wheel(d) { const now = performance.now(); if (Math.abs(d) < 0.01) return; if (view.passing || now < calm) { calm = Math.max(calm, now + 180); return; } calm = now + 700; if (d > 0) step(1); else if (at < 0) change({ leave: true }); else step(-1); },
    open(m, l, go = false) { lang = l; if (open && m === map) return; const held = root.contains(document.activeElement); calm = performance.now() + 700; tries = 0; map = m; at = -1; auto = go && !reduced && !paused; if (!open) { open = true; paused = false; root.hidden = false; view.start(); } keys(); tell(); change({ walking: false }); if (held) enter.focus({ preventScroll: true }); wide(0); },
    render(l) { lang = l; if (!open) return; keys(); tell(); if (at >= 0) stay = time(spots()[at]); },
    close() { if (!open) return; open = false; turn++; at = -1; paused = auto = loading = false; drawn = ''; root.hidden = true; root.classList.remove('is-walking', 'is-late'); stop.hidden = true; bad.clear(); view.stop(); view.clear(); },
  };
}
