import { HOUSE, PLACE_NAMES, spotOf, titleOf } from './scene/tour/names.js';
import { BRANDS } from './brands.js';
import { TITAN_GROUPS } from './content.js';
import { t, pick } from './i18n.js';
import { layout } from './letters.js';
import { artOf, CREW, FILMS, trailerOf, watch } from './book.js';
import { createMenu, halves, heirOf, heirsAt, MAPS } from './menu.js';
import { drawOrb } from './orb.js';
import { INSIDE, onward, PLACES } from './router.js';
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
export const markForCanvas = (name) => { const m = layout(name); return m ? { ...m, span: span(m), strokes: m.strokes.map((d) => ({ d, len: svgEl('path', { d }).getTotalLength() })) } : name; };
export function wordmark(name) {
  const m = layout(name);
  if (!m) return document.createTextNode(name);
  const svg = svgEl('svg', { viewBox: `0 0 ${m.box.join(' ')}`, class: 'wordmark', role: 'img', 'aria-label': name });
  svg.style.setProperty('--span', span(m).toFixed(3));
  svg.append(svgEl('path', { d: m.strokes.join(''), fill: 'none', stroke: 'currentColor', 'stroke-width': 11, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }), svgEl('path', { d: m.star, fill: 'currentColor' }));
  return svg;
}

export function createUI({ content, sections, go, hover, replay, pickTitan, select, hint, turn, back, meet, tale }) {
  const $ = (id) => document.getElementById(id);
  let { site, projects } = content;
  const el = { crumbs: $('crumbs'), path: $('path'), caption: $('caption'), marks: $('marks'), panels: $('panels'), list: $('list'), dive: $('dive'), skip: $('skip'), ask: $('ask'), map: $('map'), scale: $('scale').firstElementChild, view: $('view'), lang: $('lang'), edit: $('edit'), notice: $('notice') };
  const marks = new Map(), panels = new Map(), menu = createMenu($('atlas'), h, { select, hint, turn, back, meet, tale, go, replay });
  let lang = 'zh', build = null, marked = '', titan = -1;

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
    const buttons = after.map((a, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': i ? 'false' : 'true', tabindex: i ? '-1' : '0', onclick: () => choose(i) }, pick(a.label, lang)));
    const choose = (i) => { pics.forEach((x, k) => x.classList.toggle('is-on', k === i)); buttons.forEach((b, k) => { b.setAttribute('aria-checked', String(k === i)); b.tabIndex = k === i ? 0 : -1; }); };
    const styles = h('div', { class: 'styles', role: 'radiogroup', 'aria-label': t(lang, 'styleLabel'), onkeydown: (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const i = (buttons.indexOf(e.target) + d + buttons.length) % buttons.length;
      choose(i); buttons[i].focus();
    } }, buttons);
    return h('figure', { class: 'compare' }, stage, styles, pick(p.credit, lang) && h('figcaption', {}, pick(p.credit, lang)));
  }

  const picture = (p, lazy) => (p.compare ? compare(p) : p.image && h('figure', {}, h('img', { src: p.image, alt: pick(p.imageAlt, lang), loading: lazy ? 'lazy' : undefined }),
    pick(p.credit, lang) && h('figcaption', {}, pick(p.credit, lang))));

  function projectEntry(p, H) {
    return h('div', { class: 'entry', id: H === 'h3' ? `list-${p.id}` : undefined },
      h(H, { tabindex: '-1' }, pick(p.title, lang)),
      p.status === 'building' && h('p', { class: 'status' }, t(lang, 'building')),
      picture(p, H === 'h3'),
      h('p', {}, pick(p.summary, lang)),
      p.open && h('p', {}, h('a', { class: 'open', href: p.open, target: '_blank', rel: 'noopener' }, t(lang, 'open'))),
      pick(p.note, lang) && h('p', { class: 'note' }, pick(p.note, lang)),
      p.tags.length > 0 && h('ul', { class: 'tags' }, p.tags.map((s) => h('li', {}, s))));
  }
  function story(lead, sections, H) {
    const parts = sections.filter((s) => pick(s.text, lang).trim());
    return [pick(lead, lang) && h('p', { class: `lead${parts.length ? ' is-big' : ''}` }, pick(lead, lang)),
      parts.map((s) => h('section', { class: 'part' }, pick(s.title, lang) && h(H ? 'h2' : 'h3', {}, pick(s.title, lang)), h('p', {}, pick(s.text, lang))))];
  }
  const aboutEntry = (H) => h('div', { class: 'entry' }, H && h(H, { tabindex: '-1' }, t(lang, 'about')), story(site.about, site.sections, H), H && h('p', { class: 'note' }, t(lang, 'aboutNote')));
  const unknownEntry = (H) => h('div', { class: 'entry' }, h(H, { tabindex: '-1' }, t(lang, 'unknown')), story(site.unknown.lead, site.unknown.sections, H),
    h('div', { class: 'acts' }, site.unknown.link && h('a', { class: 'open', href: site.unknown.link, target: '_blank', rel: 'noopener' }, t(lang, 'seeFilm')), replay && h('button', { type: 'button', class: 'again', onclick: replay }, t(lang, 'again'))));
  const amphoreusEntry = (H) => h('div', { class: 'entry' }, H && h(H, { tabindex: '-1' }, t(lang, 'amphoreus')), story(site.amphoreus.lead, site.amphoreus.sections, H));
  function titanChart(live) {
    const list = site.amphoreus.inside.titans.list, text = (s) => [pick(s.name, lang), h('small', {}, pick(s.of, lang))];
    return h('div', { class: 'titans' }, TITAN_GROUPS.map((g) => h('section', { 'data-group': g }, h(live ? 'h2' : 'h4', {}, t(lang, g)),
      h('ul', {}, list.map((s, i) => s.group === g && h('li', {}, live ? h('button', { type: 'button', 'data-titan': i, 'aria-pressed': String(i === titan), onclick: () => choose(i), onpointerenter: () => hover(titanKey(i)), onpointerleave: () => hover('') }, text(s)) : text(s)))))));
  }
  const titanKey = (i) => [...INSIDE, 'titans', i].join('/');
  function choose(i) {
    titan = i === titan ? -1 : i;
    for (const b of el.map.querySelectorAll('[data-titan]')) b.setAttribute('aria-pressed', String(Number(b.dataset.titan) === titan));
    pickTitan(titan);
  }
  function placeEntry(place, H) {
    const { text } = site.amphoreus.inside[place], live = H === 'h1', ending = place === 'journey' ? story(null, site.amphoreus.spoilers, live && H)[1] : [];
    return h('div', { class: 'entry', id: live ? undefined : `list-${place}` }, h(H, { tabindex: '-1' }, nameOf([...INSIDE, place])), pick(text, lang) && h('p', { class: live ? 'lead' : undefined }, pick(text, lang)),
      place === 'titans' && titanChart(live), ending.length > 0 && h('details', { class: 'spoiler' }, h('summary', {}, t(lang, 'spoiler')), h('div', {}, ending)));
  }
  const mapsEntry = () => [h('div', { class: 'entry', id: 'list-inside' }, h('h3', { tabindex: '-1' }, t(lang, 'inside')), h('ul', { class: 'maps' }, MAPS.map((m) => { const [name, of] = halves(m, lang), film = trailerOf(m); return h('li', {}, h('h4', {}, name), h('small', {}, [of, ...heirsAt(m).map((who) => heirOf(who, lang)[0])].filter(Boolean).join(lang === 'en' ? ', ' : '、')), pick(site.amphoreus.maps?.[m], lang).split('\n').map((s) => s && h('p', {}, s)), film && watch(h, film, lang)); }))),
    h('div', { class: 'entry', id: 'list-heirs' }, h('h3', { tabindex: '-1' }, t(lang, 'heirsLabel')), h('ul', { class: 'maps' }, CREW.map((who) => { const [name, as] = heirOf(who, lang); return h('li', {}, h('img', { src: artOf(who, 5), width: 488, height: 852, alt: t(lang, 'artOf', { name }), loading: 'lazy', decoding: 'async' }), h('h4', {}, name), h('small', {}, as), h('p', {}, pick(site.amphoreus.heirs?.[who], lang)), watch(h, FILMS[who], lang, t(lang, 'heirFilm', { title: FILMS[who][lang === 'en' ? 3 : 2] }))); })), h('p', { class: 'note' }, t(lang, 'artCredit')), h('p', { class: 'note' }, t(lang, 'fontCredit')))];
  const contactEntry = (H) => h('div', { class: 'entry' }, H && h(H, { tabindex: '-1' }, t(lang, 'contact')), h('p', { class: 'lead' }, t(lang, 'contactText')),
    h('ul', { class: 'contacts' }, site.contacts.map((c) => { const own = pick(c.label, lang), small = [own && c.name, c.handle].filter(Boolean).join('  ');
      return h('li', {}, h('a', { href: c.url, target: '_blank', rel: 'noopener' }, brand(c.site), h('span', { class: 'who' }, own || c.name, small && h('small', {}, small)), h('span', { class: 'go' }, t(lang, c.add ? 'addMe' : 'visit')))); })));

  function renderMarks() {
    const focused = document.activeElement?.dataset?.key;
    const list = [[[], 'star'], ...sections.map((s) => [[s], 'star', s === 'projects' && t(lang, projects.length === 1 ? 'planet' : 'planets', { n: projects.length })]), ...projects.map((p) => [['projects', p.id], 'planet', p.status === 'building' && t(lang, 'building')]),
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
      const key = path.join('/') || 'galaxy', i = path[3], extra = kind === 'gate' ? { tabindex: '-1', 'aria-hidden': 'true' } : s ? { 'data-titan': i, 'data-group': s.group, 'aria-pressed': String(i === titan) } : {};
      const b = h('button', { type: 'button', class: `mark mark-${kind}`, 'data-key': key, ...extra, onclick: () => (s ? choose(i) : go(path)),
        onpointerenter: () => hover(key), onpointerleave: () => hover(''), onfocus: () => hover(key), onblur: () => hover('') },
      h('span', { class: 'mark-text' }, h('span', { class: 'mark-name' }, labelOf(path, s)), note && h('span', { class: 'mark-note' }, note)));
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
    for (const [key, entry] of all) panels.set(key, h('article', { class: 'panel' }, build?.panel(key) ?? entry));
    el.panels.replaceChildren(...panels.values());
  }
  function orbFor(p, i) {
    const c = h('canvas', { class: 'orb', width: 280, height: 280, 'aria-hidden': 'true' });
    drawOrb(c, p, i * 7.3 + 2);
    return c;
  }

  function renderList() {
    const part = (key, ...body) => h('section', { id: `list-${key}` }, h('h2', { tabindex: '-1' }, t(lang, key)), h('div', {}, body.flat()));
    el.list.replaceChildren(h('h1', {}, wordmark(site.name)),
      part('about', aboutEntry()),
      part('projects', projects.map((p, i) => { const e = projectEntry(p, 'h3'); e.prepend(orbFor(p, i)); return e; })),
      ...(site.amphoreus ? [part('amphoreus', amphoreusEntry(), PLACES.map((p) => placeEntry(p, 'h3')), mapsEntry())] : []),
      ...(site.contacts.length ? [part('contact', contactEntry())] : []));
  }

  function renderCrumbs(path, flying = false) {
    el.path.setAttribute('aria-label', t(lang, 'path'));
    const steps = path[0] === 'universe' ? [path] : [['universe'], ...[...path.keys(), path.length].map((n) => path.slice(0, n))];
    el.crumbs.replaceChildren(...steps.map((p, i) => {
      const here = i === steps.length - 1;
      return h('li', {}, here ? h('span', { 'aria-current': 'page' }, (flying ? fromOutside : nameOf)(p)) : h('button', { type: 'button', onclick: () => go(p) }, nameOf(p)));
    }));
  }

  let shown = null, art = null, wane = 0;
  const loadArt = () => import('./emblems.js').then((m) => { art = m; }).catch((e) => console.warn('字卡沒有載入', e));
  function title(next) {
    const p = $('title'), was = shown; shown = next; clearTimeout(wane);
    if (!next) { p.classList.remove('is-on'); if (was?.who || was?.place) { p.classList.add('is-on', 'is-out'); wane = setTimeout(() => { p.className = ''; p.replaceChildren(); }, 260); } return; }
    const load = next.load !== undefined; if (!art) loadArt();
    p.className = `is-on ${load ? 'is-load' : next.who ? 'is-who' : 'is-place'}`;
    if (load) { if (p.childElementCount !== 2) p.replaceChildren(h('b'), h('span')); p.style.setProperty('--load', next.load.toFixed(3)); p.children[0].textContent = t(lang, 'boarding'); p.children[1].textContent = ''; return; }
    if (art) { p.replaceChildren(next.who ? art.card(next.who, lang) : art.sign(next.place, lang, halves(next.place, lang), HOUSE[spotOf(next.place)])); return; }
    const [name, of] = next.who ? titleOf(next.who, lang) : [PLACE_NAMES[next.place][lang === 'en' ? 1 : 0], '']; p.replaceChildren(h('b', {}, name), h('span', {}, of));
  }
  const tall = (entry) => document.body.style.setProperty('--panel-h', `${entry.offsetHeight}px`);
  const high = new ResizeObserver((all) => tall(all.at(-1).target));
  function renderPlace(path) {
    const entry = panels.get(path.join('/'));
    if (titan >= 0 && path[2] !== 'titans') choose(titan);
    high.disconnect();
    if (entry) { tall(entry); high.observe(entry); }
    label(path);
    const touch = matchMedia('(pointer: coarse)').matches;
    const caption = build?.caption(path) ?? (path[0] === 'universe' ? [h('h1', { tabindex: '-1' }, t(lang, 'universe')), h('p', {}, t(lang, 'universeText'))] : path.length === 0
      ? [h('h1', { tabindex: '-1' }, wordmark(site.name)), h('p', {}, t(lang, 'tagline')), h('p', {}, t(lang, touch ? 'hintTouch' : 'hintMouse'))]
      : path.length === 1 && path[0] === 'projects' ? [h('h1', { tabindex: '-1' }, t(lang, 'projects')), h('p', {}, t(lang, 'planetsHint'))]
      : []);
    el.caption.replaceChildren(...caption);
    el.caption.hidden = caption.length === 0; menu.show(path.length === 2 && path[0] === INSIDE[0]);

    for (const p of panels.values()) if (p !== entry) { p.classList.remove('is-open'); p.scrollTop = 0; }
    entry?.classList.add('is-open');
    document.body.classList.toggle('has-panel', !!entry);
    const next = onward(path);
    el.dive.hidden = !entry;
    el.dive.textContent = t(lang, path[0] === 'about' ? 'diveHole' : path[0] === INSIDE[0] ? (!path[1] ? 'diveRing' : next ? 'diveNext' : 'diveOut') : path[1] || path[0] === 'unknown' ? 'divePlanet' : 'diveStar', { to: next?.[2] && nameOf(next) });
  }
  function label(path) {
    renderCrumbs(path);
    document.title = path.length ? `${nameOf(path)} – ${site.name}` : site.name;
  }

  return {
    marks, el, menu, picture, nameOf,
    update(content, nextSections, path) { ({ site, projects } = content); sections = nextSections; renderMarks(); label(path); },
    setBuilder(b) { build = b; },
    get panel() { return el.panels.querySelector('.is-open'); },
    render({ path, lang: next, view, hasMap }) {
      lang = next;
      document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
      document.body.dataset.view = view;
      $('map').hidden = view === 'list';
      el.list.hidden = view !== 'list';
      el.view.textContent = t(lang, view === 'list' ? 'map' : 'list');
      el.view.hidden = !hasMap;
      el.skip.textContent = t(lang, 'skip');
      ['ask', 'askWarn', 'askPlay', 'askLater'].forEach((k, i) => { el.ask.children[i].textContent = t(lang, k); });
      el.lang.textContent = t(lang, 'langButton');
      el.lang.setAttribute('aria-label', t(lang, 'langLabel'));
      renderMarks();
      renderPanels(); menu.render(lang, site.amphoreus ? PLACES.map((p) => [[...INSIDE, p], nameOf([...INSIDE, p])]) : [], site.amphoreus && { maps: site.amphoreus.maps, heirs: site.amphoreus.heirs, titans: site.amphoreus.inside.titans.list });
      if (view === 'list') renderList(); else el.list.replaceChildren();
      renderPlace(path); if (shown) title(shown);
    },
    renderPlace, renderCrumbs, title,
    showScale(depth, section) {
      const text = formatScale(scaleExponent(depth, section), lang);
      if (text !== el.scale.textContent) el.scale.textContent = text;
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
      if (target) target.scrollIntoView(); else scrollTo(0, 0);
    },
  };
}
