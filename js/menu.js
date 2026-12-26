import { t } from './i18n.js';
import { CITY, HEIRS, PLACE_NAMES, hourOf, spotOf } from './scene/tour/names.js';

export const MAPS = Object.keys(PLACE_NAMES), halves = (name, lang) => { const full = PLACE_NAMES[name][lang === 'en' ? 1 : 0], m = full.match(/^[「“](.+)[」”]\s*(.+)$/); return m ? [m[1], m[2]] : [full, '']; };
export const LIVES = { okhema: ['aglaea'], strife: ['mydei'], abyss: ['tribbie'], murmuring: ['anaxa'], dragonbone: ['castorice'], cloudedge: ['hyacine'], fallen: ['cipher'], aedes: ['phainon'], warbling: ['hysilens', 'cerydra'], radiant: ['danheng'], universal: ['evernight'], vortex: ['cyrene'], eternal: ['cyrene'] };
export const heirOf = (who, lang) => HEIRS[who].slice(lang === 'en' ? 2 : 0, lang === 'en' ? 4 : 2);
const HOURS = ['sun', 'moon', 'loop'], WORDS = ['dawn', 'night', 'beyond'], OUTER = ['aedes', 'memortis', 'vortex'], mapAt = (spot, hour) => CITY[spot][hour === 1 && CITY[spot][1] ? 1 : 0];

export function createMenu(root, h, { select, hint, turn, back, meet, go, replay }) {
  const at = { place: null, want: null, meet: -1, hour: 0 }, spots = new Map(), hours = new Map(), seen = new Map(); let lang = 'zh', open = false, keyed = false;
  const top = h('h1', { tabindex: '-1', class: 'chart-title' }), chart = h('div', { class: 'chart' }), name = h('h1', { tabindex: '-1' }), region = h('p', { class: 'region' }), heirs = h('div', { class: 'heirs' }), help = h('p', { class: 'hint' }), out = h('button', { type: 'button', class: 'to-chart', onclick: () => leave() }), flip = h('button', { type: 'button', class: 'to-hour', onclick: () => { const c = CITY[spotOf(at.place)]; select(c[1 - c.indexOf(at.place)]); } }), here = h('div', { class: 'here' }, name, region, heirs, h('div', { class: 'moves' }, out, flip), help), ways = h('ul', { class: 'ways' }), said = h('p', { class: 'said', role: 'status' });
  for (const spot of Object.keys(CITY)) { const pick = () => mapAt(spot, at.hour), b = h('button', { type: 'button', class: 'spot', 'data-spot': spot, onclick: (e) => { keyed = !e.detail; select(pick()); }, onpointerenter: () => hint(pick()), onpointerleave: () => hint(null), onfocus: () => hint(pick()), onblur: () => hint(null) }, h('span', {}, h('b', {}), h('small', {}))); spots.set(spot, b); chart.append(b); }
  HOURS.forEach((n, i) => { const b = h('button', { type: 'button', class: 'hour', 'data-hour': n, onclick: () => turn(i) }, h('span', {})); hours.set(n, b); chart.append(b); });
  root.append(top, chart, here, ways, said);
  const leave = () => { const from = at.place && spotOf(at.place), keys = here.contains(document.activeElement); if (back() && keys && from) requestAnimationFrame(() => spots.get(from).focus({ preventScroll: true })); };
  function words() {
    const map = at.place; root.classList.toggle('is-in', !!map); here.inert = !map; chart.inert = !!map; root.classList.toggle('is-diving', !map && !!at.want); root.classList.toggle('is-close', at.meet >= 0); said.textContent = at.want && at.want !== map ? t(lang, 'mapOpening', { to: halves(at.want, lang).filter(Boolean).join(lang === 'en' ? ', ' : ' ') }) : '';
    HOURS.forEach((n, i) => hours.get(n).setAttribute('aria-pressed', String(at.hour === i)));
    for (const [spot, b] of spots) { const m = mapAt(spot, at.hour), [title, of] = halves(m, lang), on = spot === 'eternal' ? at.hour === 2 : OUTER.includes(spot) || at.hour < 2; b.hidden = !on; b.dataset.map = m; b.classList.toggle('is-picked', at.want === m); b.firstChild.firstChild.textContent = of || title; b.firstChild.lastChild.textContent = of ? title : ''; }
    if (!map) return; const [title, of] = halves(map, lang), pair = hourOf(map) >= 0 && hourOf(map) < 2; name.textContent = title; region.textContent = of; region.hidden = !of; flip.hidden = !pair; if (pair) { flip.textContent = t(lang, hourOf(map) ? 'toDawn' : 'toNight'); flip.dataset.to = hourOf(map) ? 'sun' : 'moon'; }
    heirs.replaceChildren(...(LIVES[map] ?? []).map((who, i) => { const [called, as] = heirOf(who, lang); return h('button', { type: 'button', 'aria-pressed': String(at.meet === i), onclick: () => meet(i) }, called, h('small', {}, as)); }));
  }
  return {
    get title() { return at.place ? name : top; }, get open() { return open; }, get inMap() { return !!at.place; }, leave,
    step(d) { if (at.place) select(MAPS[MAPS.indexOf(at.want ?? at.place) + d]); else turn((at.hour + d + 3) % 3); },
    place(next) { const was = at.place, meeting = next.place === was && next.want === at.want && next.hour === at.hour; const keep = heirs.contains(document.activeElement) ? [...heirs.children].indexOf(document.activeElement) : -1; Object.assign(at, next); if (meeting) { heirs.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(at.meet === i))); root.classList.toggle('is-close', at.meet >= 0); return; } words(); if (keep >= 0) heirs.children[keep]?.focus(); if (!was && at.place && keyed) { keyed = false; name.focus({ preventScroll: true }); } },
    spots(all) {
      root.classList.toggle('is-tall', !!all?.tall); if (!all) return; root.classList.toggle('is-free', all.free);
      for (const [n, b] of [...spots, ...hours]) { const p = all.spots[n]; if (!p) continue; const key = `${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.r.toFixed(0)} ${p.lx.toFixed(1)} ${p.ly.toFixed(1)}`; if (seen.get(n) === key) continue; seen.set(n, key); b.style.cssText = `--x:${p.x.toFixed(1)}px;--y:${p.y.toFixed(1)}px;--r:${Math.max(22, p.r).toFixed(0)}px;--lx:${p.lx.toFixed(1)}px;--ly:${p.ly.toFixed(1)}px`; b.dataset.side = p.side; }
    },
    render(next, names) {
      lang = next; top.textContent = t(lang, 'mapsLabel'); help.textContent = t(lang, matchMedia('(pointer: coarse)').matches ? 'mapsTouch' : 'mapsMouse'); out.textContent = t(lang, 'toChart'); HOURS.forEach((n, i) => { hours.get(n).firstChild.textContent = t(lang, WORDS[i]); }); words();
      ways.replaceChildren(...[...names.map(([path, label]) => h('button', { type: 'button', onclick: () => go(path) }, label)), replay && h('button', { type: 'button', onclick: replay }, t(lang, 'againFilm'))].filter(Boolean).map((b) => h('li', {}, b)));
    },
    show(on) { if (on === open) return; open = on; root.hidden = !on; },
    walked() { root.classList.add('has-walked'); },
  };
}
