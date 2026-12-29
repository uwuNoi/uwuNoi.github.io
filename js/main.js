import { refresh } from './boot.js';
import { loadFiles, parseContent, sectionsOf } from './content.js';
import { chooseLang, pick, t } from './i18n.js';
import { startOpening } from './opening.js';
import { createFilm } from './film.js';
import { createGaze } from './gaze.js';
import { createHome } from './home.js';
import { INSIDE, MAP, UNIVERSE, depthOf, isHome, isMap, keyOf, onward, parentPath, parseHash, samePath, scenePath, toHash } from './router.js';
import { createUI, h } from './ui.js';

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
const first = !seen && location.hash.length < 3 && quality !== 'low';
const opening = startOpening(document.getElementById('genesis'), { still: reduced });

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

const start = parseHash(location.hash, known);
let path = start.path;
history.scrollRestoration = 'manual'; if (location.hash.length > 2 && !start.exact) history.replaceState(null, '', toHash(path)); else if (history.state?.map) history.replaceState(null, '');
let canvas = document.getElementById('sky'), canMap = true, plain = false, scene = null, stale = false, moving = false, byKeyboard = false, leaving = null, live = false, told = reduced, again = false, landing = false, base = [], old = false, pulled = 0, pulledAt = 0;

const go = (next) => { if (!samePath(next, path)) location.hash = toHash(next); };
// 進到一個地方以後，往外退會回到出發的地方：首頁或原本的星圖
const note = () => { if (isHome(path)) base = []; else if (isMap(path) || path[0] === UNIVERSE[0]) base = MAP; };
const up = (at = path) => parentPath(at, base);
note();
const run = () => { if (live && scene && !film?.isOpen && !ui.menu.inMap) scene.start(); };
const film = reduced ? null : createFilm(h, { onclose: () => { if (!again) scene?.fresh(); run(); }, onend: () => { landing = !again; land(); } });
const land = () => { if (!landing || moving || plain || film.root.open) return; landing = false; ui.focusPlace(path); };
const showFilm = (more = false) => { told = true; again = more; if (film?.open(more)) scene?.pause(); };
const ui = createUI({ content, sections, go, parent: up, hover: (key) => scene?.setHover(key), replay: reduced ? null : () => scene?.replay(), refilm: film && (() => showFilm(true)), pickTitan: (i) => scene?.setTitan(i), pickNear: (id) => scene?.setNear(id), select: (name) => name && scene?.select(name), hint: (name) => scene?.hint(name), turn: (on) => scene?.turn(on), back: () => !!scene?.back(), reduced });
const gaze = createGaze(h, { reduced, onrow(on, two) { ui.el.marks.classList.toggle('is-row', on); ui.el.marks.classList.toggle('is-two', two); } }); document.getElementById('map').prepend(gaze.root);
const home = createHome({ root: document.getElementById('home'), veil: document.getElementById('veil'), name: document.getElementById('name'), jumps: document.getElementById('jumps'), reduced, enter: (to) => go(to) });
const drawHome = () => { old = false; home.render({ path, content, site: content.site, projects: content.projects, sections, lang, plain, build: ui.builder, extra: plain ? ui.entryOf(path) : null }); };
// 首頁和 3D 的地方只會有一個能用；沒有 3D 的裝置一直留在首頁
function place(options) {
  const at = plain || isHome(path);
  if (at) home.arrive(options); else home.leave(options);
  document.body.dataset.view = at ? 'home' : 'map';
  ui.el.map.inert = at;
}
const settleEdit = () => { const { edit, tools, drawer, more } = ui.el, box = editor?.on ? tools : drawer; if (edit.parentElement !== box) { const had = document.activeElement === edit; box.insertBefore(edit, editor?.on ? more : null); if (had) edit.focus(); } };
// 星圖和每個地方的文字，離開首頁時才放進網頁，回到首頁就收起來
const draw = () => ui.render({ path, lang, hasMap: canMap, bare: isHome(path) || plain });
const render = () => { loader.setAttribute('aria-label', t(lang, 'loading')); draw(); drawHome(); film?.render(lang); settleEdit(); ui.el.edit.classList.toggle('is-signin', canSignIn); ui.el.edit.textContent = t(lang, canSignIn ? 'signIn' : editor?.on ? 'done' : 'edit'); ui.el.edit.hidden = !(canSignIn || store?.canEdit) || !scene || failed; widths.clear(); };
const canSignIn = !!login?.ready && !store;
let editor = null;
const widths = new Map();
for (const f of ['Schibsted', '"Noto TC"']) document.fonts?.load(`400 20px ${f}`, [...(isHome(path) ? [t(lang, 'about'), t(lang, 'contactMe')] : [...sections.map((s) => t(lang, s)), ...content.projects.map((p) => pick(p.title, lang)), t(lang, 'universe')]), pick(content.site.tagline, lang)].join('')).catch(() => {});
document.fonts?.addEventListener?.('loadingdone', () => widths.clear());

addEventListener('hashchange', () => {
  const { path: next, exact } = parseHash(location.hash, known);
  if (!exact) history.replaceState(null, '', toHash(next));
  if (samePath(next, path)) return;
  leaving = path;
  path = next; note(); if (isHome(path)) scene?.welcome();
  film?.close(); ui.menu.shut(); ui.shut(); scene?.leave();
  if (plain) { stay(); return; }
  if (!isHome(path)) { if (ui.bare) draw(); place({ to: isHome(leaving) ? path : null }); }
  if (!scene) { if (isHome(path)) place(); return; }
  // 怎麼走由場景決定：首頁和每個地方之間用飛的，減少動態時只是很快地溶過去
  scene[reduced ? 'jumpTo' : 'goTo'](scenePath(path), isHome(path));
});

// 沒有 3D 的時候：每個地方的網址都帶到首頁上對應的那一段
function stay() {
  if (['map', 'universe'].includes(path[0])) { path = []; history.replaceState(null, '', toHash(path)); }
  if (path.length > 1 && path[0] === INSIDE[0]) { path = path.slice(0, 1); history.replaceState(null, '', toHash(path)); }
  ui.renderPlace(path); drawHome(); place();
  const works = path[0] === 'projects' || (isHome(path) && leaving?.[0] === 'projects');
  const section = works ? 'projects' : ui.entryOf(path) ? 'place' : path.at(-1) ?? 'top';
  home.scrollToSection(section, { focus: works || path.length > 0, instant: true });
}

function onState(s) {
  const at = s.path.length ? s.path : scene?.mode === 'home' ? [] : MAP;     // 場景說的「最外面」是星圖還是首頁，要看它現在畫的是哪一個
  const was = moving;
  moving = s.moving;
  body.classList.toggle('is-flying', moving);
  body.dataset.state = moving ? 'flying' : 'idle';
  if (moving) { if (leaving) ui.renderCrumbs(path); return; }
  if (!samePath(at, path)) {
    leaving = path;
    path = at; note();
    history.pushState(null, '', toHash(path));
  }
  body.dataset.layer = depthOf(path);
  body.dataset.at = keyOf(path);
  if (stale) sync();
  if (old && isHome(path)) drawHome();
  place({ from: s.from?.length ? s.from : leaving, focus: byKeyboard && !!leaving && isHome(path), landed: !!s.from?.length && !reduced });
  if (!told && path[0] === INSIDE[0]) film.preload();
  if (ui.bare !== isHome(path)) draw(); else ui.renderPlace(path);
  if ((was || reduced) && byKeyboard && leaving && !isHome(path)) {
    const here = scenePath(path), key = leaving.slice(0, here.length + 1).join('/');
    if (depthOf(leaving) > depthOf(path) && depthOf(path) >= 0 && samePath(leaving.slice(0, here.length), here) && ui.marks.has(key)) requestAnimationFrame(() => requestAnimationFrame(() => ui.marks.get(key).focus({ preventScroll: true })));
    else ui.focusPlace(path);
  }
  leaving = null; land();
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
  if (isHome(path) && !moving) return;
  // 首頁的字還在的時候不顯示距離，手機上會疊在一起
  const trip = scene?.trip; ui.showScale(depth, section, fit, !!trip && (trip.text > 0 || trip.to === 0 && trip.s < 0.6));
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
    else el.classList.toggle('is-flipped', p.x > innerWidth * (key === 'about' ? 0.3 : key === 'unknown' && innerWidth < innerHeight ? 0.15 : 0.64));
  }
}

const onPanel = (e) => [ui.panel, ui.el.caption, ui.menu.tale].some((p) => p?.contains(e.target) && p.scrollHeight > p.clientHeight + 2);
// 從首頁進來的地方，往外拉夠了就直接回首頁；往裡放大到星球面前就停住，不會穿過去掉進原本的宇宙
const fromHome = () => !base.length && depthOf(path) > 0;
function zoom(d, x, y) {
  const inner = fromHome();
  if (inner && depthOf(path) === 1) {
    const now = performance.now();
    if (now - pulledAt > 260 && !moving) pulled = 0;
    pulledAt = now; pulled = Math.max(0, pulled - d);
    if (pulled > 0.4) { pulled = 0; go([]); return; }
    if (scene.lean(pulled / 0.4) && (d < 0 || pulled > 0)) return;
  }
  scene.zoomBy(d, x, y, inner ? 1 : undefined, !inner);
}
const inHome = () => plain || isHome(path);
addEventListener('wheel', (e) => {
  if (!scene || ui.el.drawer.contains(e.target)) return;
  if (inHome()) { if (moving) e.preventDefault(); return; }
  if (!e.ctrlKey && onPanel(e)) return;
  e.preventDefault();
  const d = -e.deltaY * (e.deltaMode === 1 ? 18 : 1) * (e.ctrlKey ? 0.01 : 0.0014);
  if (ui.menu.inMap) { ui.menu.wheel(d); return; }
  if (reduced) return;
  zoom(Math.max(-0.2, Math.min(0.2, d)), e.clientX, e.clientY);
}, { passive: false });

let pinch = 0;
const spread = (a) => Math.hypot(a[0].clientX - a[1].clientX, a[0].clientY - a[1].clientY);
addEventListener('touchstart', (e) => { pinch = e.touches.length === 2 && !inHome() && scene && !ui.menu.inMap ? spread(e.touches) : 0; }, { passive: true });
addEventListener('touchmove', (e) => {
  if (!pinch || e.touches.length !== 2 || inHome()) return;
  if (e.cancelable) e.preventDefault();
  const now = spread(e.touches);
  if (reduced || Math.abs(now - pinch) < 1) return;
  zoom(Math.log(now / pinch) * 1.15, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2);
  pinch = now;
}, { passive: false });

const typing = (e) => e.target instanceof Element && !!e.target.closest('input:not([type="range"]), fieldset, [contenteditable]');
addEventListener('keydown', (e) => {
  if (typing(e)) return;
  byKeyboard = true;
  if (inHome() || !scene || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === 'Escape' || e.key === '-') && ui.menu.open && !moving && ui.menu.leave()) return;
  if (e.key === 'Escape' && path[0] !== UNIVERSE[0]) go(isMap(path) ? [] : up());
  if (e.key === '-') go(up());
  if (ui.menu.open && !moving && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { if (!e.repeat) ui.menu.step(e.key === 'ArrowRight' ? 1 : -1); return; }
  if (e.key === ' ' && ui.menu.inMap && !e.target.closest?.('button, a')) { e.preventDefault(); ui.menu.hold(); return; }
  if ((e.key === '+' || e.key === '=') && ui.menu.inMap) { if (!e.repeat) ui.menu.step(1); return; }
  if (e.key === '+' || e.key === '=') { if (path[0] === UNIVERSE[0]) go(MAP); else if (ui.panel && (onward(path) || !fromHome())) ui.el.dive.click(); }
});
addEventListener('pointerdown', () => { byKeyboard = false; }, true);

for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, (e) => { if (!inHome()) e.preventDefault(); }, { passive: false });
addEventListener('focusout', () => { if (!inHome()) setTimeout(() => { if (!inHome() && !typing({ target: document.activeElement })) scrollTo(0, 0); }, 60); });

ui.el.lang.addEventListener('click', () => { lang = lang === 'zh' ? 'en' : 'zh'; save('lang', lang); render(); });
ui.el.skip.addEventListener('click', () => scene?.skip());
ui.el.ask.querySelector('.open').addEventListener('click', () => scene?.begin());
ui.el.ask.querySelector('.is-later').addEventListener('click', () => go(base));
ui.el.dive.addEventListener('click', () => { const next = onward(path); if (next) go(next); else if (fromHome()) go([]); else if (reduced) go(UNIVERSE); else scene?.dive(); });
// 到聯絡區時才下載暗星的貼圖，同一個場景只要求一次。
const warmedScene = new WeakSet();
home.on('scroll', ({ section }) => {
  if (plain || !scene || warmedScene.has(scene) || !['contact', 'beyond'].includes(section)) return;
  warmedScene.add(scene);
  scene.warm(true);
});
// 游標停上去或手指按下去時先開始準備要去的地方
const soon = (e) => { if (e.target instanceof Element && e.target.closest(e.type === 'pointerdown' ? '.acts button, .world, .q' : '.acts button, .q')) scene?.intent(); };
for (const n of ['pointerover', 'pointerdown', 'focusin']) { home.root.addEventListener(n, soon, { passive: true }); ui.el.universe.addEventListener(n, () => scene?.intent(true), { passive: true }); }
ui.el.universe.addEventListener('click', () => {
  if (!plain) { go(MAP); return; }
  plain = false; lost.length = 0; ui.notify(''); leaving = null; path = MAP; note(); history.pushState(null, '', toHash(path)); place({ instant: true }); rebuild();
});
document.getElementById('name').addEventListener('click', () => home.scrollToSection('top'));
ui.el.drawer.querySelector('.drawer-jumps').addEventListener('click', (e) => { const to = e.target.closest('button')?.dataset.to; if (to) home.scrollToSection(to); });

const sync = () => { stale = false; scene?.update(sections, content.projects); };
function show(next, redraw) {
  raw = next;
  content = parseContent(raw, { draft: true });
  sections = sectionsOf(content.site);
  Object.assign(known, { sections, projectIds: content.projects.map((p) => p.id) });
  const { path: here } = parseHash(toHash(path), known), gone = !samePath(here, path);
  ui.update(content, sections, path);
  if (redraw) render(); else { old = true; widths.clear(); }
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

function goPlain(notice, retry = false) {
  onPlay(); film?.close(true); ui.menu.shut(); live = false; ui.menu.place({ place: null, want: null, hour: 0 });
  scene?.dispose(); scene = null; plain = true; moving = false; canMap = retry;
  render(); stay(); ui.notify(notice);
  opening.close();
  body.classList.add('is-plain'); body.classList.remove('is-loading', 'is-opening', 'is-flying');
  body.dataset.state = 'idle';
}
function onPlay(state) {
  body.classList.toggle('is-playing', !!state); body.classList.toggle('is-void', state === 'void' || state === 'ask'); ui.el.skip.hidden = state !== 'play'; ui.el.ask.hidden = state !== 'ask';
  if (state === 'ask') ui.el.ask.querySelector('.open').focus({ preventScroll: true });
}
const options = () => ({ home, sections, projects: content.projects, reduced, onFrame, onState, onPlay, quality, told, onGate: () => showFilm(), onTitle: ui.title, onPlace, onSpots: ui.menu.spots, arm: ui.menu.arm, gaze, onLost, onShut: () => ui.notify('mapsFailed'), labels: ui.el.marks });
const lost = [];
let build = 0;
function onLost() {
  scene?.dispose(); scene = null; live = false; build++; ui.menu.place({ place: null, want: null, hour: 0 });
  const now = performance.now();
  while (lost.length && now - lost[0] > 60000) lost.shift();
  lost.push(now);
  if (lost.length > 2) goPlain('mapLost', true); else rebuild();
}
async function rebuild() {
  const mine = ++build;
  opening.close(); body.classList.remove('is-opening');
  plain = false; body.classList.remove('is-plain'); moving = false; leaving = null; stale = false; onPlay();
  body.classList.add('is-loading'); body.classList.remove('is-flying'); render(); place({ instant: true });
  if (document.hidden) await new Promise((r) => { document.addEventListener('visibilitychange', r, { once: true }); });
  if (mine !== build) return;
  try {
    const next = canvas.cloneNode(); canvas.replaceWith(next); canvas = next;
    scene = (await loadScene).createScene(canvas, options());
    const made = scene; made.setNear(ui.near); render();
    await made.prepare(() => {}, { lit: () => body.classList.remove('is-loading') });
    await made.ready(scenePath(path));
    if (mine !== build) return;
    made.setWide(!!editor?.on); made.update(sections, content.projects); made.jumpTo(scenePath(path), isHome(path)); live = true; run();
    body.classList.remove('is-loading');
  } catch (e) { if (mine === build) { console.info('3D 沒有接回來，改用沒有 3D 的首頁。', e); goPlain('mapLost', true); } }
}
if (!failed && !told && path[0] === INSIDE[0] && path.length > 1) film.preload();
if (failed) goPlain('loadFailed');
else {
  const mine = build;
  try {
    const { createScene } = await loadScene;
    opening.progress(0.15);
    scene = createScene(canvas, options()); const asked = path;
    render(); place({ instant: true });
    // 首頁：第一批星星畫得出來就拿掉黑幕，曝光跟著載入慢慢升起來，星星聚成名字以後字和按鈕才出現
    const lit = () => { if (mine !== build) return; body.classList.remove('is-loading'); opening.close(); };
    const atHome = isHome(path); body.classList.toggle('is-opening', atHome);
    await scene.prepare((p) => opening.progress(0.15 + 0.85 * p), { kind: first ? 'first' : 'quick', lit });
    await scene?.ready(scenePath(path));
    if (mine === build && !atHome) await opening.finish();
    if (mine === build) {
      // 開場還沒完就已經按了要去別的地方：場景正在飛，不要再跳一次
      if (samePath(asked, path) && !moving && !scene.trip) { scene.jumpTo(scenePath(path), isHome(path)); if (!reduced && !atHome) scene.intro(); }
      live = true; run();
      body.classList.remove('is-loading', 'is-opening');
      opening.close();
      // 最重的那個地方：電腦上等閒下來再準備，手機等真的要去才準備
      const warm = () => (film?.isOpen ? setTimeout(warm, 3000) : scene?.warm()); if (!atHome || scene.roomy) setTimeout(warm, atHome ? 7000 : 5000);
      // 在首頁：先把飛行要用的東西做好；直接打開某個地方：先把首頁做好，等一下才飛得回去
      setTimeout(() => { if (mine === build && !document.hidden) { if (atHome) scene?.intent(); else scene?.welcome(); } }, atHome ? 1400 : 2200);
    }
    if (problem) ui.notify(problem); else if (store?.stale) ui.notify('githubFailed');
    if (store?.canEdit && read('draft')) openEditor().then((e) => e.offerDraft(), console.warn);
  } catch (e) {
    if (mine === build) { console.info('3D 無法啟動，改用沒有 3D 的首頁。', e); if (!document.createElement('canvas').getContext('webgl2') || !(await refresh())) goPlain('noWebgl'); }
  }
}
