import { artOf, createBook, domainOf, trailerOf, watch } from './book.js';
import { pick, t } from './i18n.js';
import { CITY, HEIRS, HOUSE, ORDER, PLACE_NAMES, TITAN_AT, TITAN_OF, TITANS, hourOf, spotOf } from './scene/tour/names.js';

export const MAPS = ORDER, halves = (name, lang) => { const full = PLACE_NAMES[name][lang === 'en' ? 1 : 0], m = full.match(/^[「“](.+)[」”]\s*(.+)$/); return m ? [m[1], m[2]] : [full, '']; };
export const LIVES = { okhema: ['aglaea'], strife: ['mydei'], abyss: ['tribbie'], murmuring: ['anaxa'], dragonbone: ['castorice'], cloudedge: ['hyacine'], fallen: ['cipher'], aedes: ['phainon'], warbling: ['hysilens', 'cerydra'], radiant: ['danheng'], universal: ['evernight'], vortex: ['cyrene'], eternal: ['cyrene'] };
const ALSO = { okhema: ['tribbie', 'phainon'], bloodbathed: ['mydei', 'castorice'], sanctum: ['tribbie'], demigod: ['aglaea', 'phainon', 'anaxa'], fortress: ['hyacine', 'phainon'], lightless: ['hyacine', 'danheng'], fallen: ['danheng'], aedes: ['cyrene'], universal: ['danheng'], memortis: ['phainon'] };
export const heirsAt = (map) => [...(LIVES[map] ?? []), ...(ALSO[map] ?? [])];
export const heirOf = (who, lang) => HEIRS[who].slice(lang === 'en' ? 2 : 0, lang === 'en' ? 4 : 2);
export const LEGAL = ['© All rights reserved by miHoYo', 'Other properties and any right, title, and interest thereof and therein (intellectual property rights included) not derived from Honkai: Star Rail belong to their respective owners.'];
export const legal = (h, lang) => [h('p', { class: 'fan' }, t(lang, 'fanWork')), ...LEGAL.map((s) => h('p', { lang: 'en' }, s)), h('p', {}, t(lang, 'musicCredit')), h('p', {}, t(lang, 'fontCredit'))];
const HOURS = ['sun', 'moon', 'loop'], WORDS = ['dawn', 'night', 'beyond'], OUTER = ['aedes', 'memortis', 'vortex'], mapAt = (spot, hour) => CITY[spot][hour === 1 && CITY[spot][1] ? 1 : 0], nameOf = (map, lang) => PLACE_NAMES[map][lang === 'en' ? 1 : 0];

export function createMenu(root, h, { select, hint, turn, back, go, replay, reduced }) {
  const at = { place: null, want: null, hour: 0 }, spots = new Map(), hours = new Map(), seen = new Map(); let lang = 'zh', open = false, keyed = false, lore = null, art = null, drawn = '', crested = '', told = true, tour = null, touring = null, onto = false, home = null, late = 0;
  const book = createBook(h, { visit: select, homes: (who) => MAPS.find((m) => LIVES[m]?.includes(who)), nameOf });
  const top = h('h1', { tabindex: '-1', class: 'chart-title' }), chart = h('div', { class: 'chart' }), name = h('h1', { tabindex: '-1' }), region = h('p', { class: 'region' }), sign = h('div', { class: 'signpost pop', 'aria-hidden': 'true' }), powers = h('p', { class: 'powers' }), words = h('div', { class: 'tale' }), heirs = h('div', { class: 'heirs', role: 'group' }), film = h('div', { class: 'film' });
  const out = h('button', { type: 'button', class: 'to-chart', onclick: () => leave() }), flip = h('button', { type: 'button', class: 'to-hour', onclick: () => { const c = CITY[spotOf(at.place)]; select(c[1 - c.indexOf(at.place)]); } }), fold = h('button', { type: 'button', class: 'to-tale', 'aria-expanded': 'false', onclick: () => { told = !told; state(); } });
  const about = h('div', { class: 'about' }, h('div', {}, powers, words, heirs, film)), here = h('div', { class: 'here' }, h('div', { class: 'heading' }, name, region, sign), about, h('div', { class: 'moves' }, fold, out, flip)), ways = h('ul', { class: 'ways' }), said = h('p', { class: 'said', role: 'status' });
  for (const spot of Object.keys(CITY)) { const pickMap = () => mapAt(spot, at.hour), b = h('button', { type: 'button', class: 'spot', 'data-spot': spot, onclick: (e) => { keyed = !e.detail; select(pickMap()); }, onpointerenter: () => hint(pickMap()), onpointerleave: () => hint(null), onfocus: () => hint(pickMap()), onblur: () => hint(null) }, h('span', {}, h('b', {}), h('small', {}))); spots.set(spot, b); chart.append(b); }
  HOURS.forEach((n, i) => { const b = h('button', { type: 'button', class: 'hour', 'data-hour': n, onclick: () => turn(i) }, h('span', {})); hours.set(n, b); chart.append(b); });
  const rights = h('dialog', { class: 'legal', onkeydown: (e) => e.stopPropagation(), onclick: (e) => { if (e.target === rights) rights.close(); } }); for (const n of ['wheel', 'touchmove']) rights.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
  root.append(top, chart, here, ways, said, rights);
  let foot = 0; new ResizeObserver(() => { foot = ways.offsetHeight; }).observe(ways);
  const leave = () => { const from = at.place && spotOf(at.place), keys = root.contains(document.activeElement), done = back(); if (done && keys && from) home = from; return done; };
  const guide = () => (touring ??= import('./tour.js').then(({ createTour }) => {
    tour = createTour(h, { reduced, busy: () => book.isOpen, change(e) {
      const next = MAPS[MAPS.indexOf(at.place) + (e.turn ?? e.peek ?? 0)]; if (e.peek) return next; if (e.leave || e.turn > 0 && !next) leave(); else if (e.turn && next) { onto = e.turn > 0; select(next); onto = false; }
      if (e.walking !== undefined) { root.classList.toggle('is-walking', e.walking); here.inert = !at.place || e.walking; }
    } }); root.prepend(tour.root); return tour;
  }).catch((e) => { touring = null; console.warn('導覽沒有載入', e); }));
  const arm = (map) => guide().then((made) => Promise.race([made?.ready(map).catch(() => {}), new Promise((r) => setTimeout(r, 8000))]));
  const ink = () => import('./emblems.js').then((m) => { if (art) return; art = m; drawn = crested = ''; if (at.place) write(); }).catch((e) => console.warn('字卡沒有載入', e));
  function state() {
    const map = at.place, open = !!map && told; root.classList.toggle('is-told', open); about.inert = !open; fold.textContent = t(lang, open ? 'taleHide' : 'tale'); fold.setAttribute('aria-expanded', String(open));
    const key = `${map} ${lang} ${!!art}`; if (map && key !== crested) { crested = key; sign.replaceChildren(...(art ? [art.sign(map, lang, halves(map, lang), HOUSE[spotOf(map)])] : [])); }
  }
  function fill() {
    const map = at.place, key = `${map} ${lang} ${!!art}`; if (key === drawn) return; drawn = key; const [title, of] = halves(map, lang), powered = TITAN_AT[map] ?? []; name.textContent = title; region.textContent = of; region.hidden = !of; root.classList.toggle('is-drawn', !!art); about.scrollTop = 0;
    powers.hidden = !powered.length; powers.replaceChildren(...(powered.length > 3 ? [t(lang, 'titans')] : powered.map((p) => { const s = lore?.titans?.[TITANS.indexOf(p)]; return h('span', {}, art?.emblem(p), s && pick(s.name, lang), s && h('small', {}, pick(s.of, lang))); })));
    words.replaceChildren(...pick(lore?.maps?.[map], lang).split('\n').filter(Boolean).map((s) => h('p', {}, s)));
    heirs.setAttribute('aria-label', t(lang, 'heirsLabel')); heirs.replaceChildren(...heirsAt(map).map((who) => { const [called, as] = heirOf(who, lang); return h('div', { class: 'heir' }, h('button', { type: 'button', class: 'to-page', 'aria-label': t(lang, 'pageOf', { name: called }), title: t(lang, 'pageOf', { name: called }), onclick: () => book.open(who) }, h('span', { class: 'miniature', 'aria-hidden': 'true' }, h('img', { src: artOf(who, 0), alt: '', width: 34, height: 59, decoding: 'async' }), art?.emblem(TITAN_OF[who])), h('span', {}, called, h('small', {}, as)))); }));
    const show = trailerOf(map); film.replaceChildren(...(show ? [watch(h, show, lang)] : []));
  }
  function write() {
    const map = at.place; if (at.want && !art) ink(); root.classList.toggle('is-in', !!map); here.inert = !map || !!tour?.walking; chart.inert = !!map; root.classList.toggle('is-diving', !map && !!at.want); said.textContent = at.want && at.want !== map ? t(lang, 'mapOpening', { to: halves(at.want, lang).filter(Boolean).join(lang === 'en' ? ', ' : ' ') }) : '';
    root.dataset.hour = HOURS[at.hour];
    HOURS.forEach((n, i) => hours.get(n).setAttribute('aria-pressed', String(at.hour === i)));
    for (const [spot, b] of spots) { const m = mapAt(spot, at.hour), [title, of] = halves(m, lang), on = spot === 'eternal' ? at.hour === 2 : OUTER.includes(spot) || at.hour < 2; b.hidden = !on; b.dataset.map = m; b.classList.toggle('is-picked', at.want === m); b.firstChild.firstChild.textContent = of || title; b.firstChild.lastChild.textContent = of ? title : ''; }
    state(); if (!map) { drawn = crested = ''; return; } const pair = hourOf(map) >= 0 && hourOf(map) < 2; flip.hidden = !pair; if (pair) { flip.textContent = t(lang, hourOf(map) ? 'toDawn' : 'toNight'); flip.dataset.to = hourOf(map) ? 'sun' : 'moon'; } fill();
  }
  return {
    book, tale: about,
    get title() { return at.place ? name : top; }, get open() { return open; }, get inMap() { return !!at.place; }, leave, arm, wheel(d) { tour?.wheel(d); }, hold() { tour?.toggle(); },
    step(d) { if (at.place) tour?.step(d); else turn((at.hour + d + 3) % 3); },
    place(next) { const was = at.place, moved = next.place !== was || next.want !== at.want || next.hour !== at.hour; Object.assign(at, next); if (!moved) return; clearTimeout(late); root.classList.remove('is-late'); if (at.want && !at.place) late = setTimeout(() => root.classList.add('is-late'), 1600); if (at.place) { const go = onto; guide().then((made) => { if (made && at.place) made.open(at.place, lang, go); }); } else { tour?.close(); root.classList.remove('is-walking'); } write(); if (!was && at.place && keyed) { keyed = false; name.focus({ preventScroll: true }); } },
    spots(all) {
      root.classList.toggle('is-tall', !!all?.tall); if (!all) return; root.classList.toggle('is-free', all.free); if (all.free && home) { spots.get(home).focus({ preventScroll: true }); home = null; }
      for (const [n, b] of [...spots, ...hours]) { const p = all.spots[n]; if (!p) continue; const key = `${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.r.toFixed(0)} ${p.lx.toFixed(1)} ${p.ly.toFixed(1)}`; if (seen.get(n) === key) continue; seen.set(n, key); b.style.cssText = `--x:${p.x.toFixed(1)}px;--y:${p.y.toFixed(1)}px;--r:${Math.max(22, p.r).toFixed(0)}px;--lx:${p.lx.toFixed(1)}px;--ly:${p.ly.toFixed(1)}px`; b.dataset.side = p.side; }
      return foot;
    },
    render(next, names, given) {
      lang = next; lore = given; drawn = crested = ''; top.textContent = t(lang, 'mapsLabel'); out.textContent = t(lang, 'toChart'); HOURS.forEach((n, i) => { hours.get(n).firstChild.textContent = t(lang, WORDS[i]); }); write(); tour?.render(lang); book.render(lang, lore); rights.setAttribute('aria-label', t(lang, 'credits')); rights.replaceChildren(h('div', {}, h('h2', {}, t(lang, 'credits')), legal(h, lang), h('button', { type: 'button', class: 'open', onclick: () => rights.close() }, t(lang, 'close'))));
      ways.replaceChildren(...[lore && h('button', { type: 'button', class: 'to-book', onclick: () => book.open() }, t(lang, 'book')), ...names.map(([path, label]) => h('button', { type: 'button', onclick: () => go(path) }, label)), h('button', { type: 'button', class: 'to-legal', lang: 'en', 'aria-haspopup': 'dialog', onclick: () => rights.showModal() }, LEGAL[0]), replay && h('button', { type: 'button', onclick: replay }, t(lang, 'againFilm'))].filter(Boolean).map((b) => h('li', {}, b)));
    },
    shut() { if (rights.open) rights.close(); }, show(on) { if (on === open) return; open = on; root.hidden = !on; if (!on && rights.open) rights.close(); },
  };
}
