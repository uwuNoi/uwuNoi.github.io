import { t } from './i18n.js';
import { titleOf } from './scene/tour/names.js';

const START = 9000, STALL = 15000;
const KINDS = { webm: 'video/webm; codecs="av01.0.12M.10, opus"', mp4: 'video/mp4; codecs="avc1.640033, mp4a.40.2"' };
let order = ['mp4', 'webm'];
navigator.mediaCapabilities?.decodingInfo({ type: 'file', video: { contentType: 'video/webm; codecs="av01.0.12M.10"', width: 2560, height: 1440, bitrate: 6e6, framerate: 60 } }).then((r) => { if (r.supported && r.smooth && r.powerEfficient) order = ['webm', 'mp4']; }).catch(() => {});
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, save = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

export function createFilm(h, { base = 'video/', onclose, onend } = {}) {
  const names = h('div', { class: 'cast pop', role: 'img' }), sound = h('button', { type: 'button', class: 'sound', onclick: () => { film.muted = !film.muted; save('sound', film.muted ? 'off' : 'on'); if (film.paused) play(); write(); } }, h('i', { 'aria-hidden': 'true' }), h('span', {})), skip = h('button', { type: 'button', class: 'leave', onclick: () => close() }), wait = h('p', { class: 'wait', role: 'status' });
  const root = h('dialog', { class: 'reel', tabindex: '-1' }, names, wait, h('div', { class: 'reel-keys' }, sound, skip)); document.body.append(root);
  let film = null, shape = '', lang = 'zh', art = null, info = null, spare = null, open = false, held = false, raf = 0, moved = 0, at = -1, drawn = '', lit = false, bad = false, turn = 0;
  const wide = () => innerWidth >= innerHeight, lost = () => { console.warn('開場片沒有播成'); close(); };
  const drop = () => { if (!film) return; film.remove(); film.replaceChildren(); film.removeAttribute('src'); film.load(); film = null; };
  function load() {
    const next = wide() ? 'wide' : 'tall'; if (film && shape === next && !film.error) return film; drop(); shape = next; spare = null; at = -1; lit = bad = false;
    film = h('video', { playsinline: true, preload: 'auto', disablepictureinpicture: true, tabindex: '-1' }, ...order.map((kind) => h('source', { src: `${base}film-${next}.${kind}`, type: KINDS[kind] }))); const mine = film; root.prepend(film);
    film.lastChild.addEventListener('error', () => { if (mine === film && open) lost(); else if (mine === film) { film.remove(); film = null; bad = true; } });
    film.addEventListener('error', () => { if (mine !== film || !open) return; const rest = `${base}film-${shape}.${film.currentSrc.endsWith('.mp4') ? 'webm' : 'mp4'}`; if (spare) { lost(); return; } const from = film.currentTime; spare = rest; film.replaceChildren(); film.src = rest; film.currentTime = from; play(); });
    film.addEventListener('ended', () => { if (mine === film) close(); }); film.addEventListener('playing', () => { moved = performance.now(); lit = true; root.classList.add('is-lit'); }); film.addEventListener('resize', fit); film.addEventListener('click', () => { if (!film.paused && film.currentTime < 0.5) return; held = !film.paused; if (held) film.pause(); else play(); });
    info ??= fetch(`${base}film.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null); info.then((j) => { info = Object.assign(Promise.resolve(j), { cards: j?.cards ?? [] }); if (j?.back) root.style.setProperty('--back', j.back); }); if (!art) import('./emblems.js').then((m) => { art = m; }).catch((e) => console.warn('字卡沒有載入', e));
    return film;
  }
  function swap() {
    const next = wide() ? 'wide' : 'tall'; if (!open || !film || next === shape) return; const mine = film, from = film.currentTime, rest = film.paused, kind = film.currentSrc.endsWith('.webm') ? 'webm' : 'mp4';
    shape = next; spare = null; film.replaceChildren(); film.addEventListener('loadedmetadata', () => { if (mine === film) film.currentTime = from; }, { once: true }); film.src = `${base}film-${next}.${kind}`; if (!rest) play();
  }
  function fit() { if (!film?.videoWidth) return; const k = innerWidth / innerHeight / (film.videoWidth / film.videoHeight); root.classList.toggle('is-full', k > 0.87 && k < 1.15); root.classList.toggle('is-low', k <= 0.87); root.classList.toggle('is-slim', k >= 1.15); }
  function write() { root.setAttribute('aria-label', t(lang, 'filmLabel')); skip.textContent = t(lang, 'skip'); wait.textContent = t(lang, 'loading'); if (film) { sound.lastChild.textContent = t(lang, film.muted ? 'soundOn' : 'soundOff'); sound.classList.toggle('is-off', film.muted); } drawn = ''; }
  async function play() {
    const mine = film; held = false; moved = performance.now();
    try { await mine.play(); } catch (e) { if (mine !== film || !open || e.name === 'AbortError') return; if (e.name === 'NotAllowedError') { if (mine.muted) { mine.muted = read('sound') === 'off'; write(); return; } mine.muted = true; write(); return play(); } if (e.name !== 'NotSupportedError') lost(); }
  }
  function frame() {
    raf = requestAnimationFrame(frame); const now = performance.now(), T = film.currentTime; if (T !== at || film.paused || document.hidden) { at = T; moved = now; } else if (now - moved > (lit ? STALL : START)) { lost(); return; }
    root.classList.toggle('is-held', film.paused); root.classList.toggle('is-waiting', !film.paused && now - moved > 900); const card = info?.cards?.find((c) => T >= c.from && T < c.to + 0.3), key = card ? `${card.who} ${card.from} ${lang} ${!!art}` : '';
    if (key !== drawn) { drawn = key; names.className = `cast pop${card?.side ? ` is-${card.side}` : ''}`; if (card) { const [name, as] = titleOf(card.who, lang); names.setAttribute('aria-label', `${name}, ${as}`); names.replaceChildren(art ? art.card(card.who, lang) : h('p', {}, h('b', {}, name), as)); } else { names.removeAttribute('aria-label'); names.replaceChildren(); } }
    names.classList.toggle('is-out', !!card && T >= card.to);
  }
  function close(quiet) {
    if (!open) return; open = false; cancelAnimationFrame(raf); film?.pause(); names.replaceChildren(); names.removeAttribute('aria-label'); drawn = ''; if (!quiet) onclose?.();
    root.classList.add('is-closing'); const end = () => { if (open) return; root.classList.remove('is-closing', 'is-lit', 'is-waiting', 'is-held'); root.close(); drop(); if (!quiet) onend?.(); }; if (quiet) end(); else setTimeout(end, 480);
  }
  root.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); addEventListener('resize', () => { if (open) fit(); clearTimeout(turn); turn = setTimeout(swap, 300); });
  root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); film?.click(); } });
  for (const n of ['wheel', 'touchstart', 'touchmove', 'pointerdown']) root.addEventListener(n, (e) => { e.stopPropagation(); if (e.cancelable && n !== 'pointerdown' && n !== 'touchstart') e.preventDefault(); }, { passive: false });
  document.addEventListener('visibilitychange', () => { if (!open || held) return; if (document.hidden) film?.pause(); else if (film?.paused) play(); });
  return {
    root, get isOpen() { return open; }, preload: () => { if (!open) load(); }, render(next) { lang = next; write(); }, close,
    open(again) { if (open || bad && !again) return open; bad = false; open = true; load(); film.muted = read('sound') === 'off'; if (film.readyState) film.currentTime = 0; root.classList.remove('is-closing', 'is-lit'); lit = film.readyState > 2; if (lit) root.classList.add('is-lit'); write(); fit(); if (!root.open) root.showModal(); skip.focus({ preventScroll: true }); at = -1; play(); raf = requestAnimationFrame(frame); return true; },
  };
}
