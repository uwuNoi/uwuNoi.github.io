import { pick, t } from './i18n.js';
import { HEIRS, PLACE_NAMES } from './scene/tour/names.js';

export const MAPS = Object.keys(PLACE_NAMES), halves = (name, lang) => { const full = PLACE_NAMES[name][lang === 'en' ? 1 : 0], m = full.match(/^[「“](.+)[」”]\s*(.+)$/); return m ? [m[1], m[2]] : [full, '']; };
export const LIVES = { okhema: ['aglaea'], strife: ['mydei'], abyss: ['tribbie'], murmuring: ['anaxa'], dragonbone: ['castorice'], cloudedge: ['hyacine'], fallen: ['cipher'], aedes: ['phainon'], warbling: ['hysilens', 'cerydra'], radiant: ['danheng'], universal: ['evernight'], vortex: ['cyrene'] };
export const heirOf = (who, lang) => HEIRS[who].slice(lang === 'en' ? 2 : 0, lang === 'en' ? 4 : 2);

export function createMenu(root, h, { select, meet, go, replay }) {
  const arches = new Map(), at = { place: MAPS[0], want: MAPS[0], meet: -1 }; let lang = 'zh', stories = [], open = false;
  const name = h('h1', { tabindex: '-1' }), region = h('p', { class: 'region' }), heirs = h('div', { class: 'heirs' }), hint = h('p', { class: 'hint' }), ways = h('ul', { class: 'ways' }), arcade = h('div', { class: 'arcade', role: 'radiogroup' });
  root.append(h('div', { class: 'here' }, name, region, heirs, hint), ways, arcade);
  for (const m of MAPS) {
    const b = h('button', { type: 'button', class: 'arch', role: 'radio', 'data-map': m, onclick: () => select(m) }, h('i', {}, h('canvas', { width: 168, height: 264, 'aria-hidden': 'true' })), h('span', {}));
    arches.set(m, b); arcade.append(b);
  }
  const step = (d) => { const i = MAPS.indexOf(at.want) + d; if (MAPS[i]) select(MAPS[i]); return MAPS[i]; };
  arcade.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], to = d ? step(d) : e.key === 'Home' ? MAPS[0] : e.key === 'End' ? MAPS.at(-1) : null; if (d || to) { e.preventDefault(); e.stopPropagation(); } if (to) { if (!d) select(to); arches.get(to).focus(); } });
  function words() {
    const [title, of] = halves(at.place, lang); name.textContent = title; region.textContent = of; region.hidden = !of;
    heirs.replaceChildren(...(LIVES[at.place] ?? []).map((who, i) => { const [called, as] = heirOf(who, lang); return h('button', { type: 'button', 'aria-pressed': String(at.meet === i), onclick: () => meet(i) }, called, h('small', {}, as)); }));
  }
  function marks() { for (const [m, b] of arches) { const on = m === at.want; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; b.classList.toggle('is-waiting', on && at.want !== at.place); } }
  function center(smooth = true) { const b = arches.get(at.want); if (open && arcade.scrollWidth > arcade.clientWidth + 2) arcade.scrollTo({ left: b.offsetLeft - (arcade.clientWidth - b.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' }); }
  return {
    step, title: name, get open() { return open; },
    place(next) { const moved = next.want !== at.want, fresh = next.place !== at.place; Object.assign(at, next); if (fresh) words(); else heirs.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(at.meet === i))); root.classList.toggle('is-close', at.meet >= 0); marks(); if (moved) center(); },
    shot(m, picture) { const c = arches.get(m).querySelector('canvas'); c.getContext('2d').drawImage(picture, 0, 0); c.classList.add('is-on'); },
    render(next, names) {
      lang = next; stories = names; words(); marks(); arcade.setAttribute('aria-label', t(lang, 'mapsLabel')); hint.textContent = t(lang, matchMedia('(pointer: coarse)').matches ? 'mapsTouch' : 'mapsMouse'); for (const [m, b] of arches) b.lastElementChild.textContent = halves(m, lang)[0];
      ways.replaceChildren(...[...stories.map(([path, label]) => h('button', { type: 'button', onclick: () => go(path) }, label)), replay && h('button', { type: 'button', onclick: replay }, t(lang, 'againFilm'))].filter(Boolean).map((b) => h('li', {}, b))); if (stories.length) ways.prepend(h('li', { class: 'about' }, t(lang, 'stories')));
    },
    show(on) { if (on === open) return; open = on; root.hidden = !on; if (on) center(false); },
    walked() { root.classList.add('has-walked'); },
    wheel(e) { if (!arcade.contains(e.target) || arcade.scrollWidth <= arcade.clientWidth + 2) return false; arcade.scrollLeft += e.deltaY + e.deltaX; return true; },
  };
}
