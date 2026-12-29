// 首頁：蓋在固定的星空上、可以往下捲的一頁。3D 場景從這裡讀捲動進度、每個星球的位置和標題的字型。
import { pick, t } from './i18n.js';
import { brand, h } from './ui.js';

// 網頁上只看得到 q1、q2，不會把那兩個地方說出來
const NEUTRAL = { amphoreus: 'q1', unknown: 'q2' };
const SAYS = { amphoreus: 'amphoreusOutside', unknown: 'unknown' };
const clamp = (v) => Math.min(1, Math.max(0, v));

const CODE = /^\s*(import|from\s+\S+\s+import|#include|def|class|const|let|var|function|return|async|await)\s\S*.*[^\s.!?。！？…]\s*$|^\s*[\w.$[\]'"]+\s*(\(.*\)|=\s*\S.*);?\s*$|^\s*(for|while|if|elif|else|try|except)\b.*[:{]\s*$|^\s*[{}()\];]+\s*$/;
export const isCode = (text) => { const lines = text.split('\n').filter((l) => l.trim()); return lines.length > 0 && lines.every((l) => CODE.test(l)); };

export function createHome({ root, veil, name: nameButton, jumps, reduced, enter }) {
  const page = document.documentElement, heard = new Map();
  const tell = (type, detail = {}) => { for (const f of heard.get(type) ?? []) f(detail); };
  const calm = () => reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lang = 'zh', site = null, projects = [], sections = [], build = null, plain = false, away = false, kept = 0, measured = '', asked = 0;

  // 標題從頭到尾是同一個元素，內容更新時只換裡面的字
  const heading = h('h1', { class: 'name', tabindex: '-1' }), first = h('section', { class: 'hero grid', id: 'top', 'data-veil': '0' });
  const main = h('div', { class: 'home-body' }), credit = h('footer', { class: 'home-credit grid' });
  root.replaceChildren(first, main, credit);

  const go = (path, world) => { tell('enter', { path, world, rect: boxOf(world)?.getBoundingClientRect() ?? null }); enter(path); };
  const boxOf = (world) => root.querySelector(`[data-world="${NEUTRAL[world] ?? world}"]`);
  const pathOf = (key) => { const real = Object.keys(NEUTRAL).find((k) => NEUTRAL[k] === key) ?? key; return [real]; };

  // ---- 畫面
  function compare(p) {
    const { before, after } = p.compare;
    const pics = after.map((a, i) => h('img', { class: i ? 'after' : 'after is-on', src: a.src, alt: pick(a.label, lang), decoding: 'async', loading: 'lazy' }));
    const label = h('span', { class: 'lab lab-a', 'aria-hidden': 'true' }, pick(after[0].label, lang));
    const range = h('input', { type: 'range', min: 0, max: 100, step: 0.1, value: 50, 'aria-label': t(lang, 'compareLabel') });
    const pic = h('div', { class: 'pic' }, pics, h('img', { class: 'before', src: before, alt: t(lang, 'original'), loading: 'lazy' }), h('span', { class: 'lab lab-b', 'aria-hidden': 'true' }, t(lang, 'original')), label, range, h('span', { class: 'knob' }));
    const slide = () => pic.style.setProperty('--x', `${range.value}%`);
    range.addEventListener('input', slide);
    range.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (d) { e.preventDefault(); range.value = +range.value + d * (e.shiftKey ? 10 : 2); slide(); }
    });
    const choose = (i) => {
      label.textContent = pick(after[i].label, lang); label.hidden = !label.textContent;
      pics.forEach((x, k) => x.classList.toggle('is-on', k === i));
      buttons.forEach((b, k) => { b.setAttribute('aria-checked', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    };
    const buttons = after.map((a, i) => h('button', { type: 'button', role: 'radio', 'aria-label': pick(a.label, lang) || `${t(lang, 'styleLabel')} ${i + 1}`, onclick: () => choose(i) }, h('img', { src: a.src, alt: '', decoding: 'async', loading: 'lazy' })));
    const styles = after.length > 1 && h('div', { class: 'styles', role: 'radiogroup', 'aria-label': t(lang, 'styleLabel'), onkeydown: (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const i = (buttons.indexOf(e.target) + d + buttons.length) % buttons.length;
      choose(i); buttons[i].focus();
    } }, buttons);
    choose(0);
    return h('figure', { class: 'pair' }, pic, styles, pick(p.credit, lang) && h('figcaption', {}, pick(p.credit, lang)));
  }
  const picture = (p) => (p.compare ? compare(p) : p.image && h('figure', { class: 'pair' }, h('img', { class: 'lone', src: p.image, alt: pick(p.imageAlt, lang), loading: 'lazy' }), pick(p.credit, lang) && h('figcaption', {}, pick(p.credit, lang))));

  const fly = (key, path) => !plain && h('button', { type: 'button', class: 'btn', onclick: () => go(path, path[0]) }, t(lang, build ? { flyEarth: 'editAbout', flyPlanet: 'editWork', flyStar: 'editContact' }[key] : key));
  // 星球畫在這個空框裡；旁邊的按鈕做同一件事，所以框只給滑鼠和手指用。作品那個星系沒有自己的按鈕，框本身就是按鈕，鍵盤才走得到
  const world = (key, path) => !plain && key === 'projects' ? h('button', { type: 'button', class: 'world', 'data-world': key, 'aria-label': t(lang, 'works'), onclick: () => go(path, key) }) : !plain && h('div', { class: 'world', 'data-world': key, 'aria-hidden': 'true', onclick: () => go(path, key) });
  const section = (key, title, path, body) => h('section', { class: 'sec grid', id: `home-${key}`, 'data-veil': '.74', 'aria-labelledby': `home-${key}-title` },
    world(key, path), h('div', { class: 'sec-text' }, title && h('h2', { id: `home-${key}-title`, tabindex: '-1' }, title), body));

  function row(s) {
    const text = pick(s.text, lang).trim(), title = pick(s.title, lang), code = isCode(text);
    const body = code ? h('pre', {}, h('code', {}, text.split(/\b(import|from|def|class|const|let|var|function|return)\b(?=\s)/).map((x, i) => (i % 2 ? h('span', { class: 'k' }, x) : x)))) : text;
    return title ? h('div', { class: code ? 'row is-code' : 'row' }, h('dt', {}, title), h('dd', {}, body)) : h('div', { class: code ? 'row is-code is-wide' : 'row is-wide' }, h('dd', {}, body));
  }
  function about() {
    const lead = pick(site.about, lang).trim(), rows = site.sections.filter((s) => s.home && pick(s.text, lang).trim());
    return section('about', t(lang, 'about'), ['about'], [lead && h('p', { class: 'sec-lead' }, lead), rows.length > 0 && h('dl', { class: 'rows' }, rows.map(row)), h('p', { class: 'acts' }, fly('flyEarth', ['about']))]);
  }
  const job = (p) => h('article', { class: 'job', id: `home-${p.id}` }, h('h3', {}, pick(p.title, lang) || t(lang, 'untitled')), picture(p),
    pick(p.summary, lang) && h('p', { class: 'sum' }, pick(p.summary, lang)),
    p.tags.length > 0 && h('ul', { class: 'tags' }, p.tags.map((s) => h('li', {}, s))),
    pick(p.note, lang) && h('p', { class: 'note' }, pick(p.note, lang)),
    h('p', { class: 'acts' }, p.open && h('a', { class: 'btn solid', href: p.open, target: '_blank', rel: 'noopener' }, t(lang, 'open')), fly('flyPlanet', ['projects', p.id])));
  function works() {
    const live = projects.filter((p) => p.status === 'live');
    if (!live.length && !build) return null;
    return section('projects', t(lang, 'works'), ['projects'], [h('div', { class: 'jobs' }, live.map(job)), build && !plain && h('p', { class: 'acts' }, h('button', { type: 'button', class: 'btn', onclick: () => go(['projects'], 'projects') }, t(lang, 'editWorks')))]);
  }
  function person(c) {
    const big = pick(c.label, lang).trim() || c.name, small = c.handle && c.handle !== big ? c.handle : '';
    return h('li', {}, h('a', { href: c.url, target: '_blank', rel: 'noopener' }, brand(c.site), h('span', { class: 'who' }, big), small && h('span', { class: 'handle' }, small)));
  }
  const people = () => site.contacts.length > 0 && section('contact', t(lang, 'contact'), ['contact'], [h('ul', { class: 'people' }, site.contacts.map(person)), h('p', { class: 'acts' }, fly('flyStar', ['contact']))]);
  function beyond() {
    const keys = plain ? [] : ['amphoreus', 'unknown'].filter((k) => sections.includes(k));
    return keys.length > 0 && h('section', { class: 'beyond grid', id: 'home-beyond', 'data-veil': '0' }, keys.map((k) => h('button', { type: 'button', class: `q ${NEUTRAL[k]}`, onclick: () => go([k], k) }, h('span', { class: 'world', 'data-world': NEUTRAL[k] }), h('span', { class: 'q-sign' }, t(lang, SAYS[k])))));
  }

  // 名字的寬度照實際的字量，換成別的名字也會剛好佔滿同樣的寬度
  async function measure() {
    const name = heading.textContent;
    if (name === measured) return;
    const mine = ++asked;
    await document.fonts?.load('700 100px Schibsted', name).catch(() => {});
    await document.fonts?.load('700 100px "Noto TC"', name).catch(() => {});
    if (mine !== asked) return;
    const g = document.createElement('canvas').getContext('2d'); g.font = `700 100px ${getComputedStyle(heading).fontFamily}`;
    const m = g.measureText(name), ink = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 100 - 0.04 * ([...name].length - 1), left = -m.actualBoundingBoxLeft / 100;
    measured = name;
    const wide = Math.max(1.8, Math.min(7, ink || 3)), style = name === 'Menko' ? ['', ''] : [wide.toFixed(4), `${(-left).toFixed(4)}em`];
    root.style.setProperty('--name-w', style[0]); root.style.setProperty('--name-left', style[1]); heading.classList.toggle('is-long', ink > 7);
    tell('heading');
  }
  function setName(name) { if (heading.textContent === name) return; heading.textContent = name; nameButton.textContent = name; measure(); }

  function render(next) {
    ({ lang, site, projects, sections, build = null, plain = false } = next); const { extra = null } = next;
    const mark = current(), was = !away && mark ? mark.getBoundingClientRect().top : null, id = mark?.id;
    setName(site.name);
    const line = pick(site.tagline, lang).trim(), hasPeople = site.contacts.length > 0;
    first.replaceChildren(heading, ...[line && !build && h('p', { class: 'tagline' }, line), build?.hero?.({ setName }),
      h('p', { class: 'cta' }, h('button', { type: 'button', class: 'btn solid', onclick: () => scrollToSection('about') }, t(lang, 'about')), hasPeople && h('button', { type: 'button', class: 'btn', onclick: () => scrollToSection('contact') }, t(lang, 'contactMe')))].flat().filter(Boolean));
    main.replaceChildren(...[extra && section('place', null, null, extra), extra?.dataset.of !== 'about' && about(), works(), people(), beyond()].filter(Boolean));
    credit.replaceChildren(h('p', {}, t(lang, 'skyCredit')));
    nameButton.textContent = site.name;
    jumps.setAttribute('aria-label', t(lang, 'sections'));
    jumps.replaceChildren(...['about', ...(hasPeople ? ['contact'] : [])].map((k) => h('button', { type: 'button', 'data-to': k, onclick: () => scrollToSection(k) }, t(lang, k))));
    root.classList.toggle('is-editing-home', !!build);
    if (was !== null && id && id !== 'top') { const now = document.getElementById(id); if (now) scrollBy(0, now.getBoundingClientRect().top - was); }
    update(); tell('render');
  }

  // ---- 捲動
  const all = () => [first, ...main.children];
  const top = () => (away ? root.scrollTop : scrollY);
  function current() {
    let best = 0, at = null;
    for (const s of all()) { const r = s.getBoundingClientRect(), seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); if (seen > best) { best = seen; at = s; } }
    return at;
  }
  const idOf = (s) => (s === first ? 'top' : s.id.slice(5));
  function progress() {
    const at = current() ?? first, r = at.getBoundingClientRect(), high = away ? root.scrollHeight : page.scrollHeight;
    // within：這一段的上緣剛進到畫面底部是 0，下緣離開畫面頂端是 1
    return { page: clamp(top() / Math.max(1, high - innerHeight)), section: idOf(at), within: clamp((innerHeight - r.top) / (innerHeight + r.height)), scroll: top(), height: innerHeight, away };
  }
  // 文字後面要壓多暗；離開首頁時也量得到，飛回來的路上會跟著文字一起淡入
  function shade() {
    let dim = 0;
    for (const s of all()) { const r = s.getBoundingClientRect(), seen = clamp((Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / innerHeight); dim = Math.max(dim, +s.dataset.veil * Math.min(1, seen * 2)); }
    veil.style.setProperty('--dim', dim.toFixed(3));
  }
  function update() {
    shade();
    const now = progress();
    page.classList.toggle('is-scrolled', now.scroll > 24);
    document.body.dataset.section = now.section;
    for (const b of jumps.children) if (b.dataset.to === now.section) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    tell('scroll', now);
  }
  let queued = 0;
  const later = () => { queued ||= requestAnimationFrame(() => { queued = 0; if (site && !away) update(); }); };
  addEventListener('scroll', later, { passive: true }); addEventListener('resize', later);

  const barHeight = () => parseFloat(getComputedStyle(nameButton.closest('header')).height) || 72;
  function restOf(key) {
    const s = key === 'top' ? null : document.getElementById(`home-${key}`);
    if (!s) return 0;
    const side = s.querySelector(':scope > .world'), h2 = s.querySelector('h2'), title = (!side || side.getBoundingClientRect().left > h2?.getBoundingClientRect().left + 60) && h2, from = (title || s).getBoundingClientRect().top + top();
    return Math.max(0, from - (title || s.classList.contains('job') ? barHeight() + 32 : s.dataset.veil ? 0 : barHeight()));
  }
  function scrollToSection(key, { focus = true, instant = false } = {}) {
    if (away) { root.scrollTop = restOf(key); return; }
    scrollTo({ top: restOf(key), behavior: instant || calm() ? 'instant' : 'smooth' });
    if (focus) (key === 'top' ? heading : document.getElementById(`home-${key}`)?.querySelector('h2'))?.focus({ preventScroll: true });
  }

  // ---- 離開首頁飛進某個地方、再回來。離開時整頁原地凍住，位置都還量得到
  let bar = 0, used = null, went = null, picked = null;
  root.addEventListener('click', (e) => { picked = { el: e.target.closest?.('button, a[href]'), at: e.timeStamp }; }, true);
  const entries = () => [...root.querySelectorAll('button, a[href]')];
  // to：從首頁要去哪裡。從同一個地方回來時，捲動位置原封不動
  function leave({ instant = false, to = null } = {}) {
    if (away) return;
    const all = entries(), i = all.indexOf(picked && performance.now() - picked.at < 1000 ? picked.el : document.activeElement); went = to && { key: to[0], w: innerWidth }; used = i < 0 ? null : { el: all[i], i, n: all.length };   // 是從哪個按鈕走的；整頁可能會重畫，所以順序也記著
    came = null; kept = scrollY; bar = innerWidth - page.clientWidth; root.classList.remove('is-landed'); root.style.width = `${page.clientWidth}px`;
    root.classList.toggle('is-instant', instant); root.classList.add('is-away'); root.inert = true; away = true;
    root.scrollTop = kept; scrollTo(0, 0);
    document.body.classList.remove('is-home'); page.classList.remove('is-scrolled');
    tell('leave');
  }
  let came = null;
  addEventListener('resize', () => { if (!away) return; root.style.width = `${innerWidth - bar}px`; if (went && went.w !== innerWidth) went = null; if (came) seek(came); else shade(); });   // 轉了方向，原本的捲動位置就不算數了
  // from 的那一段如果不在畫面上，就捲到那一段。飛回來以前（整頁還凍著）和真的回來時都用這個
  function seek(from) {
    if (away) came = from;
    const key = from?.length && !['map', 'universe'].includes(from[0]) ? NEUTRAL[from[0]] ?? from[0] : '', box = key ? root.querySelector(`[data-world="${key}"]`) : null, r = box?.getBoundingClientRect();
    if (box && !(went?.key === from[0] && went.w === innerWidth) && (r.bottom < 80 || r.top > innerHeight - 80)) { const y = restOf(NEUTRAL[from[0]] ? 'beyond' : document.getElementById(`home-${from[1]}`) ? from[1] : key); if (away) root.scrollTop = y; else scrollTo(0, y); }
    shade(); return box;
  }
  // from：從哪個地方回來。landed：是一路飛回來的，文字已經淡入好了，不用再淡一次
  function arrive({ from = null, focus = false, landed = false } = {}) {
    if (!away) return;
    kept = root.scrollTop; away = false; root.inert = false;
    root.classList.toggle('is-landed', landed);
    root.classList.remove('is-away', 'is-instant'); root.style.width = '';
    document.body.classList.add('is-home'); scrollTo(0, kept);
    const box = seek(from);
    update(); tell('return', { from });
    const all = entries(), back = used && (used.el.isConnected ? used.el : used.n === all.length ? all[used.i] : null), part = box?.closest('section'); used = null;
    if (back && part?.contains(back)) { back.focus({ preventScroll: true }); return; }
    if (focus) (NEUTRAL[from?.[0]] ? box?.closest('button') : box?.closest('section')?.querySelector('h2') ?? heading)?.focus({ preventScroll: true });
  }

  return {
    root, render, setName, scrollToSection, leave, arrive, seek, update, progress,
    get top() { return top(); },
    get away() { return away; },
    get editing() { return !!build; },
    // 每個星球的框：world 是場景用的真正名稱，rect 是現在在畫面上的位置（離開首頁時也量得到）
    worlds: () => [...root.querySelectorAll('[data-world]')].map((el) => { const path = pathOf(el.dataset.world); return { world: path[0], path, el, rect: el.getBoundingClientRect() }; }),
    get heading() {
      const s = getComputedStyle(heading);
      return { el: heading, text: heading.textContent, rect: heading.getBoundingClientRect(), family: s.fontFamily, size: parseFloat(s.fontSize), weight: s.fontWeight, letterSpacing: parseFloat(s.letterSpacing) || 0, lineHeight: parseFloat(s.lineHeight), font: `${s.fontWeight} ${s.fontSize} ${s.fontFamily}` };
    },
    // 飛行時逐格控制整頁的濃淡（0 到 1）；傳 null 就交還給 CSS 的淡入淡出
    fade(v) { if (away) page.classList.toggle('is-scrolled', v > 0 && root.scrollTop > 24); for (const el of [root, veil]) { el.classList.toggle('is-driven', v !== null); el.style.setProperty('--home', v === null ? '' : String(v)); } },
    // 星塵標題畫好以後開、停掉時關；字還在，只是變透明
    dust(on) { page.classList.toggle('has-dust', on); },
    on(type, f) { if (!heard.has(type)) heard.set(type, new Set()); heard.get(type).add(f); return () => heard.get(type).delete(f); },
  };
}
