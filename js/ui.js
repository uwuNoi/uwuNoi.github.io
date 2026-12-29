import { BRANDS } from './brands.js';
import { TITAN_GROUPS } from './content.js';
import { t, pick } from './i18n.js';
import { STROKE, layout } from './letters.js';
import { createMenu } from './menu.js';
import { NEIGHBOURS } from './neighbours.js';
import { drawOrb } from './orb.js';
import { INSIDE, onward, PLACES } from './router.js';
import { TITANS } from './scene/tour/names.js';
import { formatScale, scaleExponent } from './scene/zoom.js';

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === '' || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x || x === 0));
  return el;
}

const svgEl = (tag, attrs) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
export const brand = (site) => { const svg = svgEl('svg', { viewBox: '0 0 24 24', class: 'brand', 'aria-hidden': 'true' }); svg.append(svgEl('path', { d: BRANDS[site], fill: 'currentColor' })); return svg; };
const span = (m) => (m.box[0] / 334) ** 0.6;
export const markForCanvas = (name) => { const m = layout(name); return m ? { ...m, wide: STROKE, span: span(m), strokes: m.strokes.map((d) => ({ d, len: svgEl('path', { d }).getTotalLength() })) } : name; };
export function wordmark(name) {
  const m = layout(name);
  if (!m) return document.createTextNode(name);
  const svg = svgEl('svg', { viewBox: `0 0 ${m.box.join(' ')}`, class: 'wordmark', role: 'img', 'aria-label': name });
  svg.style.setProperty('--span', span(m).toFixed(3));
  svg.append(svgEl('path', { d: m.strokes.join(''), fill: 'none', stroke: 'currentColor', 'stroke-width': STROKE, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), svgEl('path', { d: m.star, fill: 'currentColor' }));
  return svg;
}

const wide = (s) => [...s].reduce((n, c) => n + (c > '\u2e80' ? 1 : 0.5), 0);
export function opener(text, most = 75) {
  const s = text.trim(), first = s.match(/^[^\n]*?(?:[。！？]+[」』）)"”]*|[!?]+[」』）)"”]*(?=[\u2e80-\uffff])|[.!?]+[」』）)"”]*(?=\s+[^\sa-z]|$)|(?=\n|$))/)?.[0] ?? s;
  return wide(first) > most ? ['', s] : [first, s.slice(first.length).trim()];
}
const LOOP = 'M46 5C22 2 3 14 3 39c0 24 20 34 49 33 28-1 46-12 46-35C98 13 78 3 40 7c-9 1-16 3-22 7';

export function createUI({ content, sections, go, hover, replay, refilm, pickTitan, pickNear, select, hint, turn, back, reduced }) {
  const $ = (id) => document.getElementById(id);
  let { site, projects } = content;
  const el = { crumbs: $('crumbs'), path: $('path'), caption: $('caption'), marks: $('marks'), panels: $('panels'), list: $('list'), dive: $('dive'), skip: $('skip'), ask: $('ask'), map: $('map'), scale: $('scale').firstElementChild, view: $('view'), far: $('far'), more: $('more'), choices: $('choices'), lang: $('lang'), edit: $('edit'), notice: $('notice') };
  const marks = new Map(), panels = new Map(), menu = createMenu($('atlas'), h, { select, hint, turn, back, go, replay: refilm, reduced });
  let lang = 'zh', view = 'map', build = null, marked = '', titan = -1, near = '';

  const nameOf = (path) => {
    if (!path.length) return t(lang, 'galaxy');
    if (path[0] === 'universe') return t(lang, 'universe');
    if (path[0] === INSIDE[0] && path.length > 1) return pick(site.amphoreus?.inside[path[2]]?.title, lang) || t(lang, path.at(-1));
    return path.length === 1 ? t(lang, path[0]) : pick(projects.find((p) => p.id === path[1])?.title, lang) || t(lang, 'untitled');
  };

  const fromOutside = (path) => (path.length === 1 && path[0] === 'amphoreus' ? t(lang, 'amphoreusOutside') : nameOf(path));

  function compare(p) {
    const { before, after } = p.compare;
    const pics = after.map((a, i) => h('img', { class: i ? 'after' : 'after is-on', src: a.src, alt: pick(a.label, lang), decoding: 'async' }));
    const stage = h('div', { class: 'stage' }, pics, h('img', { class: 'before', src: before, alt: t(lang, 'original') }),
      h('input', { type: 'range', min: 0, max: 100, step: 0.1, value: 50, 'aria-label': t(lang, 'compareLabel'), oninput: (e) => stage.style.setProperty('--x', `${e.target.value}%`) }), h('span', { class: 'knob' }));
    const buttons = after.map((a, i) => {
      const loop = svgEl('svg', { viewBox: '0 0 100 76', class: 'loop', 'aria-hidden': 'true' }); loop.append(svgEl('path', { d: LOOP, pathLength: 1 }));
      return h('button', { type: 'button', role: 'radio', 'aria-checked': i ? 'false' : 'true', tabindex: i ? '-1' : '0', onclick: () => choose(i) }, h('img', { src: a.src, alt: '', decoding: 'async', loading: 'lazy' }), loop, h('span', {}, pick(a.label, lang)));
    });
    const chosen = h('p', { class: 'chosen', 'aria-hidden': 'true' }, pick(after[0].label, lang));
    const choose = (i) => { chosen.textContent = pick(after[i].label, lang); pics.forEach((x, k) => x.classList.toggle('is-on', k === i)); buttons.forEach((b, k) => { b.setAttribute('aria-checked', String(k === i)); b.tabIndex = k === i ? 0 : -1; }); };
    const styles = h('div', { class: 'styles', role: 'radiogroup', 'aria-label': t(lang, 'styleLabel'), onkeydown: (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const i = (buttons.indexOf(e.target) + d + buttons.length) % buttons.length;
      choose(i); buttons[i].focus();
    } }, buttons);
    return h('figure', { class: 'compare' }, stage, styles, chosen, pick(p.credit, lang) && h('figcaption', {}, pick(p.credit, lang)));
  }

  const picture = (p, lazy) => (p.compare ? compare(p) : p.image && h('figure', {}, h('img', { src: p.image, alt: pick(p.imageAlt, lang), loading: lazy ? 'lazy' : undefined }),
    pick(p.credit, lang) && h('figcaption', {}, pick(p.credit, lang))));

  function projectEntry(p, H) {
    const [first, rest] = opener(pick(p.summary, lang)), listed = H === 'h3';
    return h('div', { class: `entry work${p.compare || p.image ? '' : ' is-bare'}`, id: listed ? `list-${p.id}` : undefined },
      h(H, { tabindex: '-1' }, pick(p.title, lang) || t(lang, 'untitled')),
      p.status === 'building' && h('p', { class: 'status' }, t(lang, 'building')),
      first && h('p', { class: 'first' }, first),
      p.open && h('p', {}, h('a', { class: 'open', href: p.open, target: '_blank', rel: 'noopener' }, t(lang, 'open'))),
      picture(p, listed),
      rest && h('p', {}, rest),
      pick(p.note, lang) && h('p', { class: 'note' }, pick(p.note, lang)),
      p.tags.length > 0 && h('ul', { class: 'tags' }, p.tags.map((s) => h('li', {}, s))),
      !listed && further(projects.indexOf(p) + 1));
  }
  function further(i) {
    const p = projects[i], to = p ? ['projects', p.id] : site.contacts.length ? ['contact'] : null;
    return to && h('p', { class: 'further' }, h('button', { type: 'button', onclick: () => go(to) }, p ? t(lang, 'nextTo', { to: nameOf(to) }) : t(lang, 'nextContact')));
  }
  function story(lead, sections, H, split) {
    const parts = sections.filter((s) => pick(s.text, lang).trim());
    return [pick(lead, lang) && h('p', { class: `lead${parts.length ? ' is-big' : ''}` }, pick(lead, lang)),
      parts.map((s) => h('section', { class: 'part' }, pick(s.title, lang) && h(H ? 'h2' : 'h3', {}, pick(s.title, lang)), split ? pick(s.text, lang).split('\n').filter((l) => l.trim()).map((l) => h('p', {}, l)) : h('p', {}, pick(s.text, lang))))];
  }
  function aboutEntry(H) {
    const [lead, parts] = story(site.about, site.sections, H, true);
    return h('div', { class: 'entry' }, H && h(H, { tabindex: '-1' }, t(lang, 'about')), lead, parts.length > 0 && h('div', { class: 'bio' }, parts), H && further(0));
  }
  const unknownEntry = (H) => h('div', { class: 'entry' }, h(H, { tabindex: '-1' }, t(lang, 'unknown')), story(site.unknown.lead, site.unknown.sections, H),
    h('div', { class: 'acts' }, site.unknown.link && h('a', { class: 'open', href: site.unknown.link, target: '_blank', rel: 'noopener' }, t(lang, 'seeFilm')), replay && h('button', { type: 'button', class: 'again', onclick: replay }, t(lang, 'again'))));
  const amphoreusEntry = (H) => h('div', { class: 'entry' }, h(H, { tabindex: '-1' }, t(lang, 'amphoreus')), story(site.amphoreus.lead, site.amphoreus.sections, H));
  function titanChart() {
    const list = site.amphoreus.inside.titans.list, text = (s) => [pick(s.name, lang), h('small', {}, pick(s.of, lang))];
    return h('div', { class: 'titans' }, TITAN_GROUPS.map((g) => h('section', { 'data-group': g }, h('h2', {}, t(lang, g)),
      h('ul', {}, list.map((s, i) => s.group === g && h('li', {}, h('button', { type: 'button', 'data-titan': i, 'aria-pressed': String(i === titan), onclick: () => choose(i), onpointerenter: () => point(i, true), onpointerleave: () => point(i, false), onfocus: () => point(i, true), onblur: () => point(i, false) }, text(s))))))));
  }
  const titanKey = (i) => [...INSIDE, 'titans', i].join('/');
  const point = (i, on) => { marks.get(titanKey(i))?.classList.toggle('is-hot', on); hover(on ? titanKey(i) : ''); };
  const engrave = () => import('./emblems.js').then(({ emblem }) => { for (const b of marks.values()) { const at = b.querySelector('.glyph:empty'); if (at) at.append(emblem(TITANS[b.dataset.titan])); } }).catch((e) => console.warn('泰坦的標誌沒有載入', e));
  function choose(i) {
    titan = i === titan ? -1 : i;
    for (const b of el.map.querySelectorAll('[data-titan]')) b.setAttribute('aria-pressed', String(Number(b.dataset.titan) === titan));
    if (titan >= 0) el.panels.querySelector(`.is-open [data-titan="${titan}"]`)?.scrollIntoView({ block: 'nearest' });
    pickTitan(titan);
  }
  function placeEntry(place, H) {
    const { text } = site.amphoreus.inside[place], ending = place === 'journey' ? story(null, site.amphoreus.spoilers, H)[1] : [];
    return h('div', { class: 'entry' }, h(H, { tabindex: '-1' }, nameOf([...INSIDE, place])), pick(text, lang) && h('p', { class: 'lead' }, pick(text, lang)),
      place === 'titans' && titanChart(), ending.length > 0 && h('details', { class: 'spoiler' }, h('summary', {}, t(lang, 'spoiler')), h('div', {}, ending)), h('p', { class: 'note' }, t(lang, 'artCredit')));
  }
  const contactEntry = (H) => h('div', { class: 'entry' }, H && h(H, { tabindex: '-1' }, t(lang, 'contact')),
    h('ul', { class: 'contacts' }, site.contacts.map((c) => { const own = pick(c.label, lang).trim(), named = own.toLowerCase() !== c.name.toLowerCase() && own, big = named || c.handle || c.name, small = [big !== c.name && c.name, named && c.handle !== big && c.handle].filter(Boolean).join(' ');
      return h('li', {}, h('a', { href: c.url, target: '_blank', rel: 'noopener' }, brand(c.site), h('span', { class: 'who' }, big, small && h('small', {}, small)), h('span', { class: 'go' }, t(lang, c.add ? 'addMe' : 'visit')))); })));

  const away = (n) => t(lang, 'farAway', { n: lang === 'zh' ? (n.mly * 100).toLocaleString('en-US') : n.mly });
  const saying = () => { const n = NEIGHBOURS.find((x) => x.id === near); return n ? [h('b', {}, pick(n.name, lang)), `${away(n)}${lang === 'zh' ? '。' : '. '}${pick(n.text, lang)}`] : [t(lang, 'universeText')]; };
  function visit(n) {
    near = n && n.id !== near ? n.id : ''; pickNear(near);
    for (const [key, b] of marks) if (key[0] === '~') b.setAttribute('aria-pressed', String(key === `~${near}`));
    el.caption.querySelector('.said-of')?.replaceChildren(...saying());
  }

  function renderMarks() {
    const focused = document.activeElement?.dataset?.key;
    const list = [[[], 'star'], ...NEIGHBOURS.map((n) => [[`~${n.id}`], 'near', '', n]), ...sections.map((s) => [[s], 'star']), ...projects.map((p) => [['projects', p.id], 'planet', p.status === 'building' && t(lang, 'building')]),
      ...(sections.includes('amphoreus') ? [[INSIDE, 'gate'], ...site.amphoreus.inside.titans.list.map((s, i) => [[...INSIDE, 'titans', i], 'titan', pick(s.of, lang), s])] : [])];
    const labelOf = (path, s) => (s ? pick(s.name, lang) : fromOutside(path));
    const now = JSON.stringify(list.map(([path, , note]) => [path, !!note]));
    if (now === marked) {
      for (const [path, , note, s] of list) { const b = marks.get(path.join('/') || 'galaxy'); b.querySelector('.mark-name').textContent = labelOf(path, s); if (note) b.querySelector('.mark-note').textContent = note; }
      return;
    }
    marked = now;
    marks.clear();
    const make = ([path, kind, note, s]) => {
      const key = path.join('/') || 'galaxy', i = path[3], extra = kind === 'gate' ? { tabindex: '-1', 'aria-hidden': 'true' } : kind === 'near' ? { 'aria-pressed': String(s.id === near), 'data-right': !!s.right } : s ? { 'data-titan': i, 'data-group': s.group, 'aria-pressed': String(i === titan) } : {};
      const b = h('button', { type: 'button', class: `mark mark-${kind}`, 'data-key': key, ...extra, onclick: () => (kind === 'near' ? visit(s) : s ? choose(i) : go(path)),
        onpointerenter: () => hover(key), onpointerleave: () => hover(''), onfocus: () => hover(key), onblur: () => hover('') },
      kind === 'titan' && h('span', { class: 'glyph', 'aria-hidden': 'true' }), h('span', { class: 'mark-text' }, h('span', { class: 'mark-name' }, labelOf(path, s)), note && h('span', { class: 'mark-note' }, note)));
      if (kind === 'star') b.style.setProperty('--at', sections.indexOf(path[0]));
      marks.set(key, b);
      return b;
    };
    el.marks.replaceChildren(...list.map(make));
    if (focused) marks.get(focused)?.focus({ preventScroll: true });
  }

  function renderPanels() {
    const entries = { about: aboutEntry, contact: contactEntry, amphoreus: amphoreusEntry, unknown: unknownEntry };
    const all = [...sections.filter((s) => entries[s]).map((s) => [s, entries[s]('h1')]), ...projects.map((p) => [`projects/${p.id}`, projectEntry(p, 'h1')]), ...(sections.includes('amphoreus') ? PLACES.map((p) => [[...INSIDE, p].join('/'), placeEntry(p, 'h1')]) : [])];
    panels.clear();
    for (const [key, entry] of all) panels.set(key, h('article', { class: 'panel', 'data-key': key }, build?.panel(key) ?? entry));
    el.panels.replaceChildren(...panels.values());
  }
  function orbFor(p, i) {
    const c = h('canvas', { class: 'orb', width: 280, height: 280, 'aria-hidden': 'true' });
    drawOrb(c, p, i * 7.3 + 2);
    return c;
  }

  function renderList() {
    const part = (key, ...body) => h('section', { id: `list-${key}` }, h('h2', { tabindex: '-1' }, t(lang, key)), h('div', {}, body.flat()));
    const top = () => $(`list-${here}`)?.getBoundingClientRect().top, was = top(), held = aimed();
    el.list.replaceChildren(h('h1', {}, wordmark(site.name)),
      part('about', aboutEntry()),
      part('projects', projects.map((p, i) => { const e = projectEntry(p, 'h3'); e.prepend(orbFor(p, i)); return e; })),
      ...(site.contacts.length ? [part('contact', contactEntry())] : []));
    if (held && $(aim)) scrollTo(0, rest($(aim))); else if (was !== undefined && top() !== undefined) scrollBy(0, top() - was);
  }

  let here = '', aim = '';
  const shelf = () => [...el.list.querySelectorAll(':scope > section')];
  const rest = (e) => Math.min(document.documentElement.scrollHeight - innerHeight, e.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(e).scrollMarginTop));
  const aimed = () => { const e = aim && $(aim); return e && Math.abs(scrollY - rest(e)) < 2 ? e : null; };
  function markSection() {
    const line = innerHeight * 0.4, end = scrollY + innerHeight >= document.documentElement.scrollHeight - 4 && scrollY > 0, all = shelf();
    const at = aimed()?.closest('#list > section') ?? (scrollY < 1 ? null : end ? all.at(-1) : all.filter((s) => s.getBoundingClientRect().top < line).at(-1)), next = at?.id.slice(5) ?? '';
    if (next === here && el.crumbs.dataset.at === next) return;
    here = el.crumbs.dataset.at = next;
    for (const b of el.crumbs.querySelectorAll('button')) if (b.dataset.to === next) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  }
  addEventListener('scroll', () => { if (view === 'list') markSection(); }, { passive: true });
  function renderJumps() {
    el.path.setAttribute('aria-label', t(lang, 'jump')); delete el.crumbs.dataset.at;
    el.crumbs.replaceChildren(...shelf().map((s) => h('li', {}, h('button', { type: 'button', 'data-to': s.id.slice(5), onclick: () => { aim = s.id; s.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); markSection(); s.firstElementChild.focus({ preventScroll: true }); } }, s.firstElementChild.textContent))));
    markSection();
  }

  function renderCrumbs(path) {
    if (view === 'list') { renderJumps(); return; }
    el.path.setAttribute('aria-label', t(lang, 'path'));
    const up = path.length && path[0] !== 'universe' ? path.slice(0, -1) : null;
    el.crumbs.replaceChildren(...(up ? [h('li', {}, h('button', { type: 'button', class: 'up', onclick: () => go(up) }, nameOf(up)))] : []));
  }

  function openMore(on, focus) {
    if (el.choices.hidden === !on) return false;
    el.choices.hidden = !on; el.more.setAttribute('aria-expanded', String(on));
    if (focus) (on ? el.choices.querySelector('button:not([hidden])') : el.more).focus({ preventScroll: true });
    return true;
  }
  el.more.addEventListener('click', (e) => openMore(el.choices.hidden, e.detail === 0));
  el.choices.addEventListener('click', (e) => { if (e.target.closest('button')) openMore(false, e.detail === 0); });
  el.choices.parentElement.addEventListener('focusout', (e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) openMore(false); });
  addEventListener('pointerdown', (e) => { if (!el.choices.parentElement.contains(e.target)) openMore(false); }, true);

  let shown = null, still = 0;
  function title(next) {
    const p = $('title'); shown = next; p.className = next ? 'is-on is-load' : ''; if (!next) return;
    p.style.setProperty('--load', next.load.toFixed(3)); p.children[0].textContent = t(lang, 'boarding');
  }
  const tall = (entry) => document.body.style.setProperty('--panel-h', `${entry.offsetHeight}px`);
  const high = new ResizeObserver((all) => tall(all.at(-1).target));
  function renderPlace(path) {
    const entry = panels.get(path.join('/')); if (near && path[0] !== 'universe') visit();
    if (titan >= 0 && path[2] !== 'titans') choose(titan); if (path[2] === 'titans') engrave();
    high.disconnect();
    if (entry) { tall(entry); high.observe(entry); }
    label(path);
    const caption = build?.caption(path) ?? (path[0] === 'universe' ? [h('h1', { tabindex: '-1' }, t(lang, 'universe')), h('p', { class: 'said-of', role: 'status' }, saying())] : path.length === 0
      ? [h('h1', { tabindex: '-1' }, wordmark(site.name)), h('p', { class: 'said' }, t(lang, 'tagline'))]
      : path.length === 1 && path[0] === 'projects' ? [h('h1', { tabindex: '-1' }, t(lang, 'projects')), h('p', {}, t(lang, 'planetsHint'))]
      : []);
    el.far.hidden = view === 'list' || path[0] === 'universe';
    el.caption.replaceChildren(...caption); el.caption.classList.toggle('is-home', !path.length && !build);
    el.caption.hidden = caption.length === 0; menu.show(path.length === 2 && path[0] === INSIDE[0]);

    for (const p of panels.values()) if (p !== entry) { p.classList.remove('is-open'); p.scrollTop = 0; }
    entry?.classList.add('is-open');
    document.body.classList.toggle('has-panel', !!entry);
    const next = onward(path);
    el.dive.hidden = !entry || path[0] !== INSIDE[0];
    el.dive.textContent = t(lang, !path[1] ? 'diveRing' : next ? 'diveNext' : 'diveOut', { to: next?.[2] && nameOf(next) });
  }
  function label(path) {
    renderCrumbs(path);
    document.title = path.length ? `${nameOf(path)} – ${site.name}` : site.name;
  }

  return {
    marks, el, menu, picture, nameOf, openMore,
    update(content, nextSections, path) { ({ site, projects } = content); sections = nextSections; renderMarks(); label(path); },
    setBuilder(b) { build = b; },
    get panel() { return el.panels.querySelector('.is-open'); },
    get reading() { return here; }, get near() { return near; },
    render({ path, lang: next, view: mode, hasMap }) {
      lang = next; view = mode; el.bar = 0;
      document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
      document.body.dataset.view = view;
      $('map').hidden = view === 'list';
      el.list.hidden = view !== 'list';
      el.view.textContent = t(lang, view === 'list' ? 'map' : 'list');
      el.view.hidden = !hasMap; el.far.textContent = t(lang, 'universe'); el.more.setAttribute('aria-label', t(lang, 'more'));
      el.skip.textContent = t(lang, 'skip');
      ['ask', 'askWarn', 'askPlay', 'askLater'].forEach((k, i) => { el.ask.children[i].textContent = t(lang, k); });
      el.lang.textContent = t(lang, 'langButton');
      el.lang.setAttribute('aria-label', t(lang, 'langLabel'));
      renderMarks();
      renderPanels(); menu.render(lang, site.amphoreus ? PLACES.map((p) => [[...INSIDE, p], nameOf([...INSIDE, p])]) : [], site.amphoreus && { maps: site.amphoreus.maps, heirs: site.amphoreus.heirs, titans: site.amphoreus.inside.titans.list });
      if (view === 'list') renderList(); else { el.list.replaceChildren(); here = aim = ''; }
      renderPlace(path); if (shown) title(shown);
    },
    renderPlace, renderCrumbs, title,
    showScale(depth, section, fit) {
      const text = formatScale(scaleExponent(depth, section, fit, el.bar ||= el.scale.parentElement.offsetWidth), lang);
      if (text === el.scale.textContent) return;
      const bar = el.scale.parentElement; if (el.scale.textContent) { bar.classList.add('is-on'); clearTimeout(still); still = setTimeout(() => bar.classList.remove('is-on'), 900); }
      el.scale.textContent = text;
    },
    notify(key) {
      el.notice.hidden = !key;
      el.notice.textContent = key ? t(lang, key) : '';
    },
    focusPlace(path) {
      (menu.open ? menu.title : (panels.get(path.join('/')) ?? el.caption).querySelector('h1'))?.focus({ preventScroll: true });
    },
    scrollList(path) {
      const target = path.map((p) => document.getElementById(`list-${p}`)).filter(Boolean).at(-1);
      aim = target?.id ?? ''; if (target) target.scrollIntoView(); else scrollTo(0, 0); markSection();
    },
  };
}
