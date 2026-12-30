import { BRANDS } from './brands.js';
import { TITAN_GROUPS } from './content.js';
import { t, pick } from './i18n.js';
import { createMenu } from './menu.js';
import { NEIGHBOURS } from './neighbours.js';
import { INSIDE, MAP, onward, PLACES } from './router.js';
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

// 一段文字全是程式碼就用等寬字。首頁和星球旁的面板用同一種排法
const CODE = /^\s*(import|from\s+\S+\s+import|#include|def|class|const|let|var|function|return|async|await)\s\S*.*[^\s.!?。！？…]\s*$|^\s*[\w.$[\]'"]+\s*(\(.*\)|=\s*\S.*);?\s*$|^\s*(for|while|if|elif|else|try|except)\b.*[:{]\s*$|^\s*[{}()\];]+\s*$/;
export const isCode = (text) => { const lines = text.split('\n').filter((l) => l.trim()); return lines.length > 0 && lines.every((l) => CODE.test(l)); };
export function rowOf(s, lang) {
  const text = pick(s.text, lang).trim(), title = pick(s.title, lang), code = isCode(text);
  const body = code ? h('pre', {}, h('code', {}, text.split(/\b(import|from|def|class|const|let|var|function|return)\b(?=\s)/).map((x, i) => (i % 2 ? h('span', { class: 'k' }, x) : x)))) : text;
  return title ? h('div', { class: code ? 'row is-code' : 'row' }, h('dt', {}, title), h('dd', {}, body)) : h('div', { class: code ? 'row is-code is-wide' : 'row is-wide' }, h('dd', {}, body));
}

const wide = (s) => [...s].reduce((n, c) => n + (c > '\u2e80' ? 1 : 0.5), 0);
export function opener(text, most = 75) {
  const s = text.trim(), first = s.match(/^[^\n]*?(?:[。！？]+[」』）)"”]*|[!?]+[」』）)"”]*(?=[\u2e80-\uffff])|[.!?]+[」』）)"”]*(?=\s+[^\sa-z]|$)|(?=\n|$))/)?.[0] ?? s;
  return wide(first) > most ? ['', s] : [first, s.slice(first.length).trim()];
}

const serial = (index) => String(index + 1).padStart(2, '0');
export function projectIndex(projects, lang, go, highlight) {
  const rows = projects.map((p, index) => {
    const to = ['projects', p.id], key = to.join('/');
    const point = () => highlight?.(key, true), leave = () => highlight?.(key, false);
    return h('li', {}, h('button', { type: 'button', 'data-work': key, onclick: () => go(to),
      onpointerenter: point, onpointerleave: leave, onfocus: point, onblur: leave },
      h('span', { class: 'work-no', 'aria-hidden': 'true' }, serial(index)),
      h('span', { class: 'work-name' }, pick(p.title, lang) || t(lang, 'untitled')),
      p.status === 'building' && h('small', {}, t(lang, 'building'))));
  });
  return h('ol', { class: 'project-index', 'aria-label': t(lang, 'projects') }, rows);
}

// 以作品檔的順序決定左右相鄰項目，純文字版也使用相同的導覽。
export function projectLinks(projects, p, lang, go) {
  const index = projects.indexOf(p);
  const link = (item, back) => {
    if (!item) return null;
    const name = pick(item.title, lang) || t(lang, 'untitled');
    return h('button', { type: 'button', class: back ? 'project-prev' : 'project-next',
      'aria-label': t(lang, back ? 'pagePrev' : 'pageNext') + ' · ' + name,
      onclick: () => go(['projects', item.id]) }, name);
  };
  if (projects.length < 2) return null;
  return h('nav', { class: 'project-links', 'aria-label': t(lang, 'works') }, link(projects[index - 1], true), link(projects[index + 1], false));
}

export function createUI({ content, sections, go, hover, replay, parent, refilm, pickTitan, pickNear, select, hint, turn, back, reduced }) {
  const $ = (id) => document.getElementById(id);
  let { site, projects } = content;
  const el = { crumbs: $('crumbs'), path: $('path'), caption: $('caption'), marks: $('marks'), panels: $('panels'), dive: $('dive'), skip: $('skip'), ask: $('ask'), map: $('map'), scale: $('scale').firstElementChild, universe: $('universe'), lang: $('lang'), edit: $('edit'), more: $('more'), drawer: $('drawer'), tools: $('tools'), notice: $('notice') };
  const marks = new Map(), panels = new Map(), menu = createMenu($('atlas'), h, { select, hint, turn, back, go, replay: refilm, reduced });
  let lang = 'zh', build = null, marked = '', titan = -1, near = '', bare = false, kept = null;

  // 右上角的選單：宇宙、語言、編輯，手機上還有這一頁的段落
  const opened = () => !el.drawer.hidden;
  function open(on) { el.drawer.hidden = !on; el.more.setAttribute('aria-expanded', String(on)); document.documentElement.classList.toggle('has-drawer', on); }
  function shut(focus = false) { if (!opened()) return; open(false); if (focus) el.more.focus(); }
  el.more.addEventListener('click', () => open(!opened()));
  el.drawer.addEventListener('click', (e) => { if (e.target.closest('button')) shut(); else if (e.target === el.drawer) shut(true); });
  addEventListener('pointerdown', (e) => { if (opened() && !el.drawer.contains(e.target) && !el.more.contains(e.target)) shut(); }, true);
  addEventListener('focusin', (e) => { if (opened() && !el.drawer.contains(e.target) && e.target !== el.more) shut(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && opened()) { e.stopImmediatePropagation(); shut(true); } }, true);

  const nameOf = (path) => {
    if (!path.length) return t(lang, 'home');
    if (path[0] === 'map') return t(lang, 'galaxy');
    if (path[0] === 'universe') return t(lang, 'universe');
    if (path[0] === INSIDE[0] && path.length > 1) return pick(site.amphoreus?.inside[path[2]]?.title, lang) || t(lang, path.at(-1));
    return path.length === 1 ? t(lang, path[0]) : pick(projects.find((p) => p.id === path[1])?.title, lang) || t(lang, 'untitled');
  };

  const fromOutside = (path) => (path.length === 1 && path[0] === 'amphoreus' ? t(lang, 'amphoreusOutside') : nameOf(path));

  function compare(p) {
    const { before, after } = p.compare;
    const pics = after.map((a, i) => h('img', { class: i ? 'after' : 'after is-on', src: a.src, alt: pick(a.label, lang), decoding: 'async' }));
    const result = h('span', { class: 'compare-result', 'aria-hidden': 'true' });
    const stage = h('div', { class: 'stage' }, pics, h('img', { class: 'before', src: before, alt: t(lang, 'original') }),
      h('input', { type: 'range', min: 0, max: 100, step: 0.1, value: 50, 'aria-label': t(lang, 'compareLabel'), oninput: (e) => stage.style.setProperty('--x', `${e.target.value}%`) }), h('span', { class: 'knob' }), h('span', { class: 'compare-original', 'aria-hidden': 'true' }, t(lang, 'original')), result);
    let at = 0;
    const name = h('span', {}), count = h('small', {}), show = () => { pics.forEach((x, k) => x.classList.toggle('is-on', k === at)); name.textContent = pick(after[at].label, lang); result.textContent = name.textContent; count.textContent = `${at + 1} / ${after.length}`; };
    const turn = (d, label) => h('button', { type: 'button', class: d < 0 ? 'is-back' : '', 'aria-label': t(lang, label), onclick: () => { at = (at + d + after.length) % after.length; show(); } });
    show();
    return h('figure', { class: 'compare' }, stage, h('div', { class: 'style' }, h('p', { role: 'status' }, name, count), after.length > 1 && [turn(-1, 'styleBack'), turn(1, 'styleNext')]), pick(p.credit, lang) && h('figcaption', {}, pick(p.credit, lang)));
  }

  const picture = (p) => (p.compare ? compare(p) : p.image && h('figure', {}, h('img', { src: p.image, alt: pick(p.imageAlt, lang) }),
    pick(p.credit, lang) && h('figcaption', {}, pick(p.credit, lang))));

  function projectEntry(p, H) {
    const [first, rest] = opener(pick(p.summary, lang));
    return h('div', { class: `entry work sheet${p.compare || p.image ? '' : ' is-bare'}` },
      h(H, { tabindex: '-1' }, pick(p.title, lang) || t(lang, 'untitled')),
      p.status === 'building' && h('p', { class: 'status' }, t(lang, 'building')),
      first && h('p', { class: 'first' }, first),
      picture(p),
      rest && h('p', {}, rest),
      pick(p.note, lang) && h('p', { class: 'note' }, pick(p.note, lang)),
      p.tags.length > 0 && h('ul', { class: 'tags' }, p.tags.map((s) => h('li', {}, s))),
      p.open && h('p', { class: 'work-open' }, h('a', { class: 'btn solid', href: p.open, target: '_blank', rel: 'noopener' }, t(lang, 'open'))),
      projectLinks(projects, p, lang, go));
  }
  function pointProject(key, on, planet) {
    hover(on ? key : '');
    const row = el.caption.querySelector(`[data-work="${key}"]`);
    marks.get(key)?.classList.toggle('is-hot', on);
    row?.classList.toggle('is-hot', on);
    if (planet && on && row) row.scrollIntoView({ block: 'nearest' });
  }
  function further() {
    const p = projects[0], to = p ? ['projects'] : site.contacts.length ? ['contact'] : null;
    return to && h('p', { class: 'further' }, h('button', { type: 'button', onclick: () => go(to) }, p ? t(lang, 'nextTo', { to: nameOf(to) }) : t(lang, 'nextContact')));
  }
  function story(lead, sections, H) {
    const parts = sections.filter((s) => pick(s.text, lang).trim());
    return [pick(lead, lang) && h('p', { class: `lead${parts.length ? ' is-big' : ''}` }, pick(lead, lang)),
      parts.map((s) => h('section', { class: 'part' }, pick(s.title, lang) && h(H ? 'h2' : 'h3', {}, pick(s.title, lang)), h('p', {}, pick(s.text, lang))))];
  }
  function aboutEntry(H) {
    const lead = pick(site.about, lang).trim(), rows = site.sections.filter((s) => pick(s.text, lang).trim());
    return h('div', { class: 'entry sheet' }, H && h(H, { tabindex: '-1' }, t(lang, 'about')), lead && h('p', { class: 'sec-lead' }, lead), rows.length > 0 && h('dl', { class: 'rows' }, rows.map((s) => rowOf(s, lang))), H && further());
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
  const contactEntry = (H) => h('div', { class: 'entry sheet' }, H && h(H, { tabindex: '-1' }, t(lang, 'contact')),
    h('ul', { class: 'people' }, site.contacts.map((c) => { const big = pick(c.label, lang).trim() || c.name, small = c.handle && c.handle !== big ? c.handle : '';
      return h('li', {}, h('a', { href: c.url, target: '_blank', rel: 'noopener' }, brand(c.site), h('span', { class: 'who' }, big), small && h('span', { class: 'handle' }, small), h('span', { class: 'go' }, t(lang, c.add ? 'addMe' : 'visit')))); })));

  const away = (n) => t(lang, 'farAway', { n: lang === 'zh' ? (n.mly * 100).toLocaleString('en-US') : n.mly });
  const saying = () => { const n = NEIGHBOURS.find((x) => x.id === near); return n ? [h('b', {}, pick(n.name, lang)), `${away(n)}${lang === 'zh' ? '。' : '. '}${pick(n.text, lang)}`] : [t(lang, 'universeText')]; };
  function visit(n) {
    near = n && n.id !== near ? n.id : ''; pickNear(near);
    for (const [key, b] of marks) if (key[0] === '~') b.setAttribute('aria-pressed', String(key === `~${near}`));
    el.caption.querySelector('.said-of')?.replaceChildren(...saying());
  }

  // 人在首頁上的時候，星圖和每個地方的內容都還不放進網頁：有兩個地方不能先說出來
  function renderMarks() {
    if (bare) { marks.clear(); marked = ''; el.marks.replaceChildren(); return; }
    const focused = document.activeElement?.dataset?.key;
    const list = [[MAP, 'star'], ...NEIGHBOURS.map((n) => [[`~${n.id}`], 'near', '', n]), ...sections.map((s) => [[s], 'star']), ...projects.map((p) => [['projects', p.id], 'planet', p.status === 'building' && t(lang, 'building')]),
      ...(sections.includes('amphoreus') ? [[INSIDE, 'gate'], ...site.amphoreus.inside.titans.list.map((s, i) => [[...INSIDE, 'titans', i], 'titan', pick(s.of, lang), s])] : [])];
    const keyOf = (path) => (path[0] === 'map' ? 'galaxy' : path.join('/'));
    const labelOf = (path, s) => (s ? pick(s.name, lang) : fromOutside(path));
    const now = JSON.stringify(list.map(([path, , note]) => [path, !!note]));
    if (now === marked) {
      for (const [path, , note, s] of list) { const b = marks.get(keyOf(path)); b.querySelector('.mark-name').textContent = labelOf(path, s); if (note) b.querySelector('.mark-note').textContent = note; }
      return;
    }
    marked = now;
    marks.clear();
    const make = ([path, kind, note, s]) => {
      const key = keyOf(path), i = path[3], extra = kind === 'gate' ? { tabindex: '-1', 'aria-hidden': 'true' } : kind === 'near' ? { 'aria-pressed': String(s.id === near), 'data-right': !!s.right } : s ? { 'data-titan': i, 'data-group': s.group, 'aria-pressed': String(i === titan) } : {};
      const point = (on) => kind === 'planet' ? pointProject(key, on, true) : hover(on ? key : '');
      const b = h('button', { type: 'button', class: `mark mark-${kind}`, 'data-key': key, ...extra, onclick: () => (kind === 'near' ? visit(s) : s ? choose(i) : go(path)),
        onpointerenter: () => point(true), onpointerleave: () => point(false), onfocus: () => point(true), onblur: () => point(false) },
      kind === 'titan' && h('span', { class: 'glyph', 'aria-hidden': 'true' }), h('span', { class: 'mark-text' }, h('span', { class: 'mark-name' }, labelOf(path, s)), note && h('span', { class: 'mark-note' }, note)));
      if (kind === 'planet') {
        b.dataset.number = serial(projects.findIndex((p) => p.id === path[1]));
        b.classList.toggle('is-dense', projects.length > 5);
        b.classList.toggle('is-solo', projects.length === 1);
      }
      marks.set(key, b);
      return b;
    };
    el.marks.replaceChildren(...list.map(make));
    if (focused) marks.get(focused)?.focus({ preventScroll: true });
  }

  // 沒有 3D 的時候，直接打開某個地方的網址：把那個地方的內容拿給首頁放
  function entryOf(path) { const own = path.length === 1 && { about: aboutEntry, amphoreus: amphoreusEntry, unknown: unknownEntry }[path[0]]; if (!own) return null; const e = own('h2'); e.dataset.of = path[0]; e.querySelector('h2').id = 'home-place-title'; e.querySelector('.again')?.remove(); return e; }
  function renderPanels() {
    if (bare) { panels.clear(); el.panels.replaceChildren(); return; }
    const entries = { about: aboutEntry, contact: contactEntry, amphoreus: amphoreusEntry, unknown: unknownEntry };
    const all = [...sections.filter((s) => entries[s]).map((s) => [s, entries[s]('h1')]), ...projects.map((p) => [`projects/${p.id}`, projectEntry(p, 'h1')]), ...(sections.includes('amphoreus') ? PLACES.map((p) => [[...INSIDE, p].join('/'), placeEntry(p, 'h1')]) : [])];
    panels.clear();
    for (const [key, entry] of all) panels.set(key, h('article', { class: 'panel', 'data-key': key }, build?.panel(key) ?? entry));
    el.panels.replaceChildren(...panels.values());
  }
  function renderCrumbs(path) {
    const up = parent(path), step = (to, label, first) => h('li', {}, h('button', { type: 'button', class: first ? 'up' : '', onclick: () => go(to) }, label));
    const home = up.length === 0;
    if (path.length) document.body.classList.toggle('is-new', ['about', 'projects', 'contact'].includes(path[0]));   // 這幾個地方的上方列跟首頁同一個樣子
    el.path.setAttribute('aria-label', t(lang, 'path'));
    el.crumbs.replaceChildren(...(path.length ? [step([], t(lang, 'home'), home), !home && path[0] !== 'universe' && step(up, nameOf(up), true)].filter(Boolean) : []));
  }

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
    const caption = build?.caption(path) ?? (path[0] === 'universe' ? [h('h1', { tabindex: '-1' }, t(lang, 'universe')), h('p', { class: 'said-of', role: 'status' }, saying())] : path[0] === 'map'
      ? [h('h1', { tabindex: '-1' }, site.name), h('p', {}, t(lang, 'mapHint'))]
      : path.length === 1 && path[0] === 'projects' && !bare
        ? [h('h1', { tabindex: '-1' }, t(lang, 'projects')), projectIndex(projects, lang, go, pointProject)]
      : []);
    el.caption.classList.toggle('has-projects', caption.some((node) => node.classList?.contains('project-index')));
    el.caption.replaceChildren(...caption);
    el.caption.hidden = caption.length === 0; menu.show(path.length === 2 && path[0] === INSIDE[0]);

    for (const p of panels.values()) if (p !== entry) { p.classList.remove('is-open'); p.scrollTop = 0; }
    entry?.classList.add('is-open');
    document.body.classList.toggle('has-panel', !!entry);
    const next = onward(path), home = path.length > 0 && !parent(path.slice(0, 1)).length;
    el.dive.hidden = !entry || path[0] !== INSIDE[0];
    el.dive.textContent = t(lang, !path[1] ? 'diveRing' : next || home ? 'diveNext' : 'diveOut', { to: next ? next[2] && nameOf(next) : t(lang, 'home') });
  }
  function label(path) {
    renderCrumbs(path);
    document.title = path.length ? `${nameOf(path)} – ${site.name}` : site.name;
  }

  return {
    marks, el, menu, picture, nameOf, shut,
    update(content, nextSections, path) { ({ site, projects } = content); sections = nextSections; renderMarks(); label(path); },
    setBuilder(b) { build = b; },
    get panel() { return el.panels.querySelector('.is-open'); },
    get builder() { return build; }, get near() { return near; },
    render({ path, lang: next, hasMap, bare: only = false }) {
      lang = next; el.bar = 0; bare = only;
      document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
      el.universe.textContent = t(lang, 'universe');
      el.universe.hidden = !hasMap;
      el.more.setAttribute('aria-label', t(lang, 'menu')); el.drawer.setAttribute('aria-label', t(lang, 'menu'));
      el.drawer.querySelector('.drawer-jumps').replaceChildren(...['about', ...(site.contacts.length ? ['contact'] : [])].map((k) => h('button', { type: 'button', 'data-to': k }, t(lang, k))));
      el.skip.textContent = t(lang, 'skip');
      ['ask', 'askWarn', 'askPlay', 'askLater'].forEach((k, i) => { el.ask.children[i].textContent = bare ? '' : t(lang, k); });
      el.lang.textContent = t(lang, 'langButton');
      el.lang.setAttribute('aria-label', t(lang, 'langLabel'));
      renderMarks();
      // 首頁上不留地圖選單的字，那裡寫著兩個問號是什麼；離開首頁再放回來
      const atlas = $('atlas'); if (bare) { kept ??= [...atlas.childNodes]; atlas.replaceChildren(); } else if (kept) { atlas.append(...kept); kept = null; }
      renderPanels(); if (!bare) menu.render(lang, site.amphoreus ? PLACES.map((p) => [[...INSIDE, p], nameOf([...INSIDE, p])]) : [], site.amphoreus && { maps: site.amphoreus.maps, heirs: site.amphoreus.heirs, titans: site.amphoreus.inside.titans.list });
      renderPlace(path); if (shown) title(shown);
    },
    renderPlace, renderCrumbs, title, entryOf, get bare() { return bare; },
    showScale(depth, section, fit, quiet) {
      const text = formatScale(scaleExponent(depth, section, fit, el.bar ||= el.scale.parentElement.offsetWidth), lang);
      if (text === el.scale.textContent) return;
      const bar = el.scale.parentElement; if (quiet) { clearTimeout(still); bar.classList.remove('is-on'); } else if (el.scale.textContent) { bar.classList.add('is-on'); clearTimeout(still); still = setTimeout(() => bar.classList.remove('is-on'), 900); }
      el.scale.textContent = text;
    },
    notify(key) {
      el.notice.hidden = !key;
      el.notice.textContent = key ? t(lang, key) : '';
    },
    focusPlace(path) {
      (menu.open ? menu.title : (panels.get(path.join('/')) ?? el.caption).querySelector('h1'))?.focus({ preventScroll: true });
    },
  };
}
