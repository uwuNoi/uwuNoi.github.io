import { refresh } from './boot.js';
import { loadFiles, parseContent, sectionsOf } from './content.js';
import { chooseLang, pick, t } from './i18n.js';
import { startOpening } from './opening.js';
import { createFilm } from './film.js';
import { createGaze } from './gaze.js';
import { INSIDE, UNIVERSE, depthOf, onward, parentPath, parseHash, samePath, toHash } from './router.js';
import { createUI, h, markForCanvas, wordmark } from './ui.js';

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const body = document.body, loader = document.getElementById('loader');

let lang = chooseLang(read('lang'), navigator.languages);
loader.setAttribute('aria-label', t(lang, 'loading'));

let login = null, signedIn = false;
try { signedIn = !!sessionStorage.getItem('github'); } catch {}
if (signedIn || /[?&](edit|code|error)\b/.test(location.search)) {
  try { login = (await import('./login.js')).createLogin(); } catch (e) { console.warn('登入功能沒有載入', e); }
}
const back = login?.callback();

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const quality = new URLSearchParams(location.search).get('quality');
let seen = false;
try { seen = !!sessionStorage.getItem('seen'); sessionStorage.setItem('seen', '1'); } catch {}
const opening = reduced ? null : startOpening(document.getElementById('genesis'), { quick: seen || location.hash.length > 2 || quality === 'low' });
if (opening) loader.classList.add('has-genesis');

const loadScene = import('./scene/scene.js');
loadScene.catch(() => {});
const reading = loadFiles();
let problem = '';
const [store, files] = await Promise.all([login ? login.open(back, reading).catch((e) => { console.warn('登入', e); problem = e.code ?? 'signInFailed'; return null; }) : null, reading]);
let raw = store?.raw ?? files.raw;
const failed = !store?.raw && files.failed;
let content = parseContent(raw);
[...(store?.raw ? [] : files.problems), ...content.problems].forEach((p) => console.warn(`內容檔：${p}`));
let sections = sectionsOf(content.site);
const known = { sections, projectIds: content.projects.map((p) => p.id) };
document.getElementById('loader-mark').append(wordmark(content.site.name));
if (!failed) opening?.write(markForCanvas(content.site.name));

let path = parseHash(location.hash, known).path;
history.scrollRestoration = 'manual'; if (location.hash.length > 2 && location.hash !== toHash(path)) history.replaceState(null, '', toHash(path)); else if (history.state?.map) history.replaceState(null, '');
let canvas = document.getElementById('sky'), canMap = true, view = 'map', scene = null, stale = false, moving = false, byKeyboard = false, leaving = null, live = false, told = reduced, again = false, landing = false;

const go = (next) => { if (!samePath(next, path)) location.hash = toHash(next); };
const run = () => { if (live && scene && view === 'map' && !film?.isOpen && !ui.menu.inMap) scene.start(); };
const film = reduced ? null : createFilm(h, { onclose: () => { if (!again) scene?.fresh(); run(); }, onend: () => { landing = !again; land(); } });
const land = () => { if (!landing || moving || view !== 'map' || film.root.open) return; landing = false; ui.focusPlace(path); };
const showFilm = (more = false) => { told = true; again = more; if (film?.open(more)) scene?.pause(); };
const ui = createUI({ content, sections, go, hover: (key) => scene?.setHover(key), replay: reduced ? null : () => scene?.replay(), refilm: film && (() => showFilm(true)), pickTitan: (i) => scene?.setTitan(i), pickNear: (id) => scene?.setNear(id), select: (name) => name && scene?.select(name), hint: (name) => scene?.hint(name), turn: (on) => scene?.turn(on), back: () => !!scene?.back(), reduced });
const gaze = createGaze(h, { reduced, onrow(on, two) { ui.el.marks.classList.toggle('is-row', on); ui.el.marks.classList.toggle('is-two', two); } }); document.getElementById('map').prepend(gaze.root);
const render = () => { ui.render({ path, lang, view, hasMap: canMap }); film?.render(lang); ui.el.edit.classList.toggle('is-signin', canSignIn); ui.el.edit.textContent = t(lang, canSignIn ? 'signIn' : editor?.on ? 'done' : 'edit'); const held = document.activeElement === ui.el.edit; if (canSignIn || editor?.on) ui.el.more.before(ui.el.edit); else ui.el.choices.append(ui.el.edit); if (held) ui.el.edit.focus({ preventScroll: true }); ui.el.edit.hidden = !(canSignIn || store?.canEdit) || !scene || view === 'list' || failed; widths.clear(); };
const canSignIn = !!login?.ready && !store;
let editor = null;
const widths = new Map();
document.fonts?.load('400 20px GoRound', [...sections.map((s) => t(lang, s)), ...content.projects.map((p) => pick(p.title, lang)), t(lang, 'universe')].join('')).catch(() => {});
document.fonts?.addEventListener?.('loadingdone', () => widths.clear());

addEventListener('hashchange', () => {
  const { path: next, exact } = parseHash(location.hash, known);
  if (!exact) history.replaceState(null, '', toHash(next));
  if (samePath(next, path)) return;
  leaving = path;
  path = next;
  film?.close(); ui.menu.shut(); scene?.leave();
  if (view === 'list') { render(); ui.scrollList(path); return; }
  if (!scene) return;
  if (!reduced) { scene.goTo(path); return; }
  body.classList.add('is-fading');
  setTimeout(() => { scene?.jumpTo(path); body.classList.remove('is-fading'); }, 240);
});

function onState(s) {
  const was = moving;
  moving = s.moving;
  body.classList.toggle('is-flying', moving);
  body.dataset.state = moving ? 'flying' : 'idle';
  if (moving) { if (leaving) ui.renderCrumbs(path); return; }
  if (!samePath(s.path, path)) {
    leaving = path;
    path = s.path;
    history.pushState(null, '', toHash(path));
  }
  body.dataset.layer = depthOf(path);
  body.dataset.at = toHash(path);
  if (stale) sync();
  if (!told && path[0] === INSIDE[0]) film.preload();
  ui.renderPlace(path);
  if ((was || reduced) && byKeyboard && leaving) {
    const key = leaving.slice(0, path.length + 1).join('/');
    if (depthOf(leaving) > depthOf(path) && depthOf(path) >= 0 && samePath(leaving.slice(0, path.length), path) && ui.marks.has(key)) requestAnimationFrame(() => requestAnimationFrame(() => ui.marks.get(key).focus({ preventScroll: true })));
    else ui.focusPlace(path);
  }
  leaving = null; land();
  if (body.classList.contains('is-intro')) setTimeout(() => body.classList.remove('is-intro'), 2600);
  if (inMaps() && history.state?.map) scene?.select(history.state.map);
}

const inMaps = () => path.length === 2 && path[0] === INSIDE[0] && !moving && !ui.menu.inMap;
function onPlace(next) {
  ui.menu.place(next);
  const saved = history.state?.map;
  if (next.place) { scene?.pause(); if (next.place !== saved) history[saved ? 'replaceState' : 'pushState']({ map: next.place }, ''); } else { if (!next.want && saved && !moving) history.back(); run(); }
}
addEventListener('popstate', () => {
  const map = history.state?.map;
  if (!samePath(parseHash(location.hash, known).path, path)) return;
  if (!map) ui.menu.leave(); else if (inMaps()) scene?.select(map);
});

let taken = [];
const clash = (a) => taken.some((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]);
function settle(key, el, p, r) {
  if (!widths.has(key)) widths.set(key, el.lastElementChild.offsetWidth);
  const long = r + widths.get(key), onRight = p.x + long < innerWidth, onLeft = p.x > long, left = p.x < innerWidth / 2 - 40 && el.dataset.right === undefined ? onLeft : !onRight;
  const h = widths.get(key) / 2, boxes = [left ? [p.x - long, p.y - 13, p.x - r, p.y + 13] : [p.x + r, p.y - 13, p.x + long, p.y + 13], [p.x - h, p.y + r - 2, p.x + h, p.y + r + 24], [p.x - h, p.y - r - 24, p.x + h, p.y - r + 2]];
  const n = boxes.findIndex((b) => b[0] >= 0 && b[2] <= innerWidth && !clash(b)), box = boxes[n], shy = n < 0;
  el.classList.toggle('is-flipped', left); el.classList.toggle('is-under', n === 1); el.classList.toggle('is-over', n === 2); el.classList.toggle('is-shy', shy);
  if (!shy) taken.push(box);
}

function onFrame(where, { depth, section, fit }) {
  ui.showScale(depth, section, fit);
  const here = depthOf(path), under = `${path.join('/')}/`;
  if (here < 0 && !moving) { const c = ui.el.caption, g = where('galaxy'); taken = [[c.offsetLeft, c.offsetTop + 6, c.offsetLeft + c.offsetWidth, innerHeight], ...(g ? [[g.x - 44, g.y - 16, g.x + 44, g.y + 52]] : [])]; }
  for (const [key, el] of ui.marks) {
    const far = key[0] === '~', at = key === 'galaxy' || far ? -1 : key.split('/').length - 1;
    const on = !moving && at === here && (at < 1 || key.startsWith(under));
    if (el.classList.contains('is-on') !== on) el.classList.toggle('is-on', on);
    const p = on && where(key);
    if (!p) continue;
    el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
    const r = Math.round(Math.max(24, p.r));
    if (el.dataset.r !== String(r)) { el.dataset.r = r; el.style.setProperty('--r', `${r}px`); el.style.setProperty('--drop', `${p.ring ? Math.round(r * 0.62) : 6}px`); }
    if (at === 1 && path[0] === 'projects') {
      if (!widths.has(key)) widths.set(key, el.firstElementChild.offsetWidth / 2 + 10);
      const half = widths.get(key), n = Math.round(Math.max(half - p.x, 0) + Math.min(innerWidth - half - p.x, 0));
      if (el.dataset.n !== String(n)) { el.dataset.n = n; el.style.setProperty('--nudge', `${n}px`); }
    } else if (far) settle(key, el, p, r);
    else if (key !== 'about') {
      if (!widths.has(key)) widths.set(key, el.lastElementChild.offsetWidth);
      const room = widths.get(key) + (key === 'amphoreus' ? 54 : 30);
      el.classList.toggle('is-flipped', p.x < innerWidth / 2 ? p.x > room : p.x + room > innerWidth);
    }
  }
}

const onPanel = (e) => [ui.panel, ui.el.caption, ui.menu.tale].some((p) => p?.contains(e.target) && p.scrollHeight > p.clientHeight + 2);
addEventListener('wheel', (e) => {
  if (view !== 'map' || !scene) return;
  if (!e.ctrlKey && onPanel(e)) return;
  e.preventDefault();
  const d = -e.deltaY * (e.deltaMode === 1 ? 18 : 1) * (e.ctrlKey ? 0.01 : 0.0014);
  if (ui.menu.inMap) { ui.menu.wheel(d); return; }
  if (reduced) return;
  scene.zoomBy(Math.max(-0.2, Math.min(0.2, d)), e.clientX, e.clientY);
}, { passive: false });

let pinch = 0;
const spread = (a) => Math.hypot(a[0].clientX - a[1].clientX, a[0].clientY - a[1].clientY);
addEventListener('touchstart', (e) => { pinch = e.touches.length === 2 && view === 'map' && scene && !ui.menu.inMap ? spread(e.touches) : 0; }, { passive: true });
addEventListener('touchmove', (e) => {
  if (!pinch || e.touches.length !== 2) return;
  if (e.cancelable) e.preventDefault();
  const now = spread(e.touches);
  if (reduced || Math.abs(now - pinch) < 1) return;
  scene.zoomBy(Math.log(now / pinch) * 1.15, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2);
  pinch = now;
}, { passive: false });

const typing = (e) => e.target instanceof Element && !!e.target.closest('input:not([type="range"]), fieldset, [contenteditable]');
addEventListener('keydown', (e) => {
  if (typing(e)) return;
  byKeyboard = true;
  if (e.key === 'Escape' && ui.openMore(false, true)) return;
  if (view !== 'map' || !scene || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === 'Escape' || e.key === '-') && ui.menu.open && !moving && ui.menu.leave()) return;
  if (e.key === 'Escape' && path.length && path[0] !== UNIVERSE[0]) go(parentPath(path));
  if (e.key === '-') go(parentPath(path));
  if (ui.menu.open && !moving && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { if (!e.repeat) ui.menu.step(e.key === 'ArrowRight' ? 1 : -1); return; }
  if (e.key === ' ' && ui.menu.inMap && !e.target.closest?.('button, a')) { e.preventDefault(); ui.menu.hold(); return; }
  if ((e.key === '+' || e.key === '=') && ui.menu.inMap) { if (!e.repeat) ui.menu.step(1); return; }
  if (e.key === '+' || e.key === '=') { if (path[0] === UNIVERSE[0]) go([]); else if (ui.panel) ui.el.dive.click(); }
});
addEventListener('pointerdown', () => { byKeyboard = false; }, true);

for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, (e) => { if (view === 'map') e.preventDefault(); }, { passive: false });
addEventListener('focusout', () => { if (view === 'map') setTimeout(() => { if (view === 'map' && !typing({ target: document.activeElement })) scrollTo(0, 0); }, 60); });

ui.el.lang.addEventListener('click', () => { lang = lang === 'zh' ? 'en' : 'zh'; save('lang', lang); render(); });
ui.el.skip.addEventListener('click', () => scene?.skip());
ui.el.ask.querySelector('.open').addEventListener('click', () => scene?.begin());
ui.el.ask.querySelector('.is-later').addEventListener('click', () => go([]));
ui.el.dive.addEventListener('click', () => { const next = onward(path); if (next) go(next); else if (reduced) go(UNIVERSE); else scene?.dive(); });
function setView(next) {
  const at = ui.reading; if (next === 'map' && at && at !== path[0]) { path = [at]; history.replaceState(null, '', toHash(path)); }
  view = next; film?.close(true); ui.menu.shut(); scene?.leave();
  if (view === 'list') { scene?.pause(); render(); ui.scrollList(path); } else if (!scene) { ui.notify(''); lost.length = 0; rebuild(); } else { render(); scrollTo(0, 0); ui.notify(''); scene.jumpTo(path); run(); }
}
ui.el.far.addEventListener('click', () => go(UNIVERSE));
ui.el.view.addEventListener('click', () => setView(view === 'list' ? 'map' : 'list'));

const sync = () => { stale = false; scene?.update(sections, content.projects); };
function show(next, redraw) {
  raw = next;
  content = parseContent(raw, { draft: true });
  sections = sectionsOf(content.site);
  Object.assign(known, { sections, projectIds: content.projects.map((p) => p.id) });
  const { path: here } = parseHash(toHash(path), known), gone = !samePath(here, path);
  ui.update(content, sections, path);
  if (redraw) render(); else widths.clear();
  if (gone) { stale = true; go(here); } else if (moving) stale = true; else sync();
}
async function openEditor() {
  if (editor) return editor;
  const { createEditor } = await import('./edit/editor.js');
  editor ??= createEditor({ store, raw, ui, show, go, render, wide: (on) => scene?.setWide(on), app: { get path() { return path; }, get lang() { return lang; }, get content() { return content; } } });
  await editor.styled;
  return editor;
}
ui.el.edit.addEventListener('click', () => (canSignIn ? login.start().catch(() => ui.notify('signInFailed')) : openEditor().then((e) => e.toggle(), (e) => { console.warn(e); ui.notify('editorFailed'); })));

function useList(notice, retry = false) {
  onPlay(); film?.close(true); ui.menu.shut(); live = false; ui.menu.place({ place: null, want: null, hour: 0 });
  scene?.dispose(); scene = null; view = 'list'; canMap = retry;
  render(); ui.notify(notice); ui.scrollList(path);
  opening?.close();
  body.classList.remove('is-loading', 'is-flying');
  body.dataset.state = 'idle';
}
function onPlay(state) {
  body.classList.toggle('is-playing', !!state); body.classList.toggle('is-void', state === 'void' || state === 'ask'); ui.el.skip.hidden = state !== 'play'; ui.el.ask.hidden = state !== 'ask';
  if (state === 'ask') ui.el.ask.querySelector('.open').focus({ preventScroll: true });
}
const options = () => ({ sections, projects: content.projects, reduced, onFrame, onState, onPlay, quality, told, onGate: () => showFilm(), onTitle: ui.title, onPlace, onSpots: ui.menu.spots, arm: ui.menu.arm, gaze, onLost, onShut: () => ui.notify('mapsFailed'), labels: ui.el.marks });
const lost = [];
let build = 0;
function onLost() {
  scene?.dispose(); scene = null; live = false; build++; ui.menu.place({ place: null, want: null, hour: 0 });
  const now = performance.now();
  while (lost.length && now - lost[0] > 60000) lost.shift();
  lost.push(now);
  if (lost.length > 2) useList('mapLost', true); else if (view === 'map') rebuild();
}
async function rebuild() {
  const mine = ++build;
  opening?.close(); loader.classList.remove('has-genesis'); loader.style.setProperty('--p', 0);
  view = 'map'; moving = false; leaving = null; stale = false; onPlay();
  body.classList.add('is-loading'); body.classList.remove('is-flying'); render(); scrollTo(0, 0);
  if (document.hidden) await new Promise((r) => { document.addEventListener('visibilitychange', r, { once: true }); });
  if (mine !== build) return;
  try {
    const next = canvas.cloneNode(); canvas.replaceWith(next); canvas = next;
    scene = (await loadScene).createScene(canvas, options());
    const made = scene; made.setNear(ui.near); render();
    await made.prepare((p) => loader.style.setProperty('--p', p));
    await made.ready(path);
    if (mine !== build) return;
    made.setWide(!!editor?.on); made.update(sections, content.projects); made.jumpTo(path); live = true; run();
    body.classList.remove('is-loading');
  } catch (e) { if (mine === build) { console.info('3D 沒有接回來，改用列表。', e); useList('mapLost', true); } }
}
if (!failed && !told && path[0] === INSIDE[0] && path.length > 1) film.preload();
if (failed) useList('loadFailed');
else {
  const mine = build;
  try {
    await opening?.ready;
    const { createScene } = await loadScene;
    opening?.progress(0.15);
    scene = createScene(canvas, options());
    render();
    await scene.prepare((p) => { loader.style.setProperty('--p', p); opening?.progress(0.15 + 0.85 * p); });
    await scene?.ready(path);
    if (mine === build) await opening?.finish();
    if (mine === build) {
      scene.jumpTo(path);
      if (!reduced) { if (!path.length) body.classList.add('is-intro'); scene.intro(); }
      live = true; run();
      body.classList.remove('is-loading');
      opening?.close();
      const warm = () => (film?.isOpen ? setTimeout(warm, 3000) : scene?.warm()); setTimeout(warm, 5000);
    }
    if (problem) ui.notify(problem); else if (store?.stale) ui.notify('githubFailed');
    if (store?.canEdit && read('draft')) openEditor().then((e) => e.offerDraft(), console.warn);
  } catch (e) {
    if (mine === build) { console.info('3D 無法啟動，改用列表。', e); if (!document.createElement('canvas').getContext('webgl2') || !(await refresh())) useList('noWebgl'); }
  }
}
