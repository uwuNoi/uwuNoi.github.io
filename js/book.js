import { pick, t } from './i18n.js';
import { TITAN_OF, TITANS, titleOf } from './scene/tour/names.js';

export const FILMS = {
  aglaea: ['vZwCAj1oAi4', 'MwaB2-zFrBg', '致命浪漫', 'Deadly Romance'], mydei: ['SxgPcNw11p4', 'dywDrslYCJg', '人之怒', 'Wrath of Man'], tribbie: ['Fn2J76BDKJg', 'smmy-QQAGE4', '童言無忌', 'Children Know Nothing'], anaxa: ['7mVen6C9yh4', 'jxVST5hF-P8', '何罪之有', 'The Sin of Pride'], castorice: ['_Bt9UA354uo', '0FPvfC8g6-Q', '墓誌銘', 'Epitaph'],
  hyacine: ['uBWj3yus6-k', 'GhJOJxHZ20E', '有求必應', 'Always Here to Help'], cipher: ['K9iCkPxS29o', 'CxGowChsEdo', '舉手之勞', 'Piece of Cake'], phainon: ['BEKGuF5tY9E', 'GaT1GftoqV0', '日冕', 'Coronal Radiance'], hysilens: ['bKnxUV_ztQ4', '-Yb1VobUdE0', '海的女兒', 'Daughter of the Sea'], cerydra: ['HYVL4Z1mAwI', 'AudFPWzkW-k', '以身入局', 'Step Onto the Board'],
  danheng: ['r3rKDDT3ZmQ', 'm-pQBgRsXJI', '歸處', 'Home'], evernight: ['CxTVwawyyCw', 'vh1ipA1aaUQ', '天黑請閉眼', 'Night Falls, Everyone, Close Your Eyes'], cyrene: ['pvAWByyn2J4', 'CRAuK8T6Xis', '再度和你', 'With You Once More'],
};
const TRAILERS = {
  '3.0': ['3evM02loWxU', 'A-rk1-hrdq0', '千星紀遊 PV「翁法羅斯英雄紀」', 'Myriad Celestia Trailer: “Amphoreus’ Saga of Heroes”'], '3.1': ['U7EQvKd-2iQ', '8DNFByA5fdY', '3.1 版本 PV「門扉之啟，王座之終」', 'Version 3.1 Trailer: “Light Slips the Gate, Shadow Greets the Throne”'], '3.2': ['ZpK96oKIDwU', 'tU8SpZhnpt0', '3.2 版本 PV「走過安眠地的花叢」', 'Version 3.2 Trailer: “Through the Petals in the Land of Repose”'], '3.3': ['OSnfCNqPDMI', 'e8suWXD8jso', '3.3 版本 PV「在黎明升起時墜落」', 'Version 3.3 Trailer: “The Fall at Dawn’s Rise”'],
  '3.4': ['IVNoUFhrVfg', 'bwj-WxggXcI', '3.4 版本 PV「因為太陽將要毀傷」', 'Version 3.4 Trailer: “For the Sun is Set to Die”'], '3.5': ['frW1LKTtwDU', 'lT48gE7YMDE', '3.5 版本特別節目「英雄未死之前」', 'Version 3.5 Special Program: “Before Their Deaths”'], '3.6': ['WQJqfymSP44', '_2B_woXdf_E', '3.6 版本 PV「於長夜重返大地」', 'Version 3.6 Trailer: “Back to Earth in Evernight”'], '3.7': ['f4ufxVd0_qo', 'r4gljUbCzqA', '3.7 版本 PV「成為昨日的明天」', 'Version 3.7 Trailer: “As Tomorrow Became Yesterday”'],
  epic: ['KvoW7qO5GQ0', 'Sn901sn5_B0', '黃金史詩 PV「再見，昔漣」', 'Golden Epic Trailer: “Farewell, Cyrene”'],
};
const SEEN = { okhema: '3.0', bloodbathed: '3.0', strife: '3.0', sanctum: '3.1', abyss: '3.1', murmuring: '3.1', demigod: '3.2', dragonbone: '3.2', fortress: '3.3', cloudedge: '3.3', lightless: '3.3', fallen: '3.4', aedes: '3.4', warbling: '3.5', radiant: '3.6', universal: '3.6', nightmare: '3.7', memortis: '3.7', vortex: '3.0', eternal: 'epic' };
export const trailerOf = (map) => TRAILERS[SEEN[map]];
export const watch = (h, [zh, en, called, named], lang, text = lang === 'en' ? named : called) => h('a', { class: 'watch', href: `https://www.youtube.com/watch?v=${lang === 'en' ? en : zh}`, target: '_blank', rel: 'noopener', hreflang: lang === 'en' ? 'en' : 'zh' }, h('i', { 'aria-hidden': 'true' }), h('span', {}, text));
export const CREW = ['aglaea', 'tribbie', 'mydei', 'castorice', 'anaxa', 'hyacine', 'cipher', 'phainon', 'hysilens', 'cerydra', 'danheng', 'evernight', 'cyrene'];
export const artOf = (who, stage) => `images/heirs/${who}-${stage}.webp`;
export const domainOf = (who, list, lang) => { const i = TITANS.indexOf(TITAN_OF[who]); return i < 0 || !list?.[i] ? '' : [pick(list[i].of, lang), pick(list[i].name, lang)]; };

export function createBook(h, { visit, homes, nameOf }) {
  let lang = 'zh', lore = null, art = null, at = null, turning = null, timer = 0; const seen = new Set(), wide = matchMedia('(min-aspect-ratio: 1/1)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const left = h('div', { class: 'side is-left' }), right = h('div', { class: 'side is-right' }), tome = h('div', { class: 'tome' }, left, right), tabs = h('nav', { class: 'tabs' }), prev = h('button', { type: 'button', class: 'turn is-prev', onclick: () => step(-1) }), next = h('button', { type: 'button', class: 'turn is-next', onclick: () => step(1) }), shut = h('button', { type: 'button', class: 'shut', onclick: () => root.close() }), root = h('dialog', { class: 'book', tabindex: '-1' }, h('div', { class: 'desk' }, prev, tome, next), tabs, shut);
  document.body.append(root);
  const picture = (who, stage, lazy) => h('img', { src: artOf(who, stage), width: 488, height: 852, alt: '', decoding: 'async', loading: lazy ? 'lazy' : undefined }), credit = () => h('p', { class: 'credit' }, t(lang, 'artCredit'));
  function contents() {
    return [[h('div', { class: 'front' }, art?.emblem('worldbearing'), art?.seal(), h('h2', { tabindex: '-1', class: art ? 'is-read' : undefined }, t(lang, 'book')), art?.banner(lang), h('p', { class: 'dedication' }, t(lang, 'bookFor')), h('p', {}, t(lang, 'bookHint')), h('div', { class: 'credits' }, credit(), h('p', { class: 'credit' }, t(lang, 'fontCredit'))))],
      [h('ul', { class: 'plates' }, CREW.map((who, i) => h('li', {}, h('button', { type: 'button', class: seen.has(who) ? 'is-seen' : undefined, onclick: () => show(i) }, h('span', { class: 'plate-art' }, picture(who, 0), seen.has(who) && picture(who, 5)), h('span', {}, titleOf(who, lang)[0])))))]];
  }
  function page(who) {
    const [name, epithet] = titleOf(who, lang), titan = domainOf(who, lore.titans, lang), home = homes(who), other = lang === 'en' ? 'zh' : 'en';
    return [[h('figure', { class: 'art' }, art?.seal(), h('div', { class: 'layers', role: 'img', 'aria-label': t(lang, 'artOf', { name }) }, picture(who, 0), picture(who, 1), picture(who, 5)), h('figcaption', { class: 'credit' }, t(lang, 'artCredit')))],
      [h('div', { class: 'leaflet' }, h('h2', { tabindex: '-1', class: art ? 'is-read' : undefined }, name, h('small', {}, epithet)), art && h('div', { class: 'pop nameplate', 'aria-hidden': 'true' }, art.card(who, lang)),
        h('dl', { class: 'facts' }, titan && h('div', {}, h('dt', {}, t(lang, 'coreflame')), h('dd', {}, art?.emblem(TITAN_OF[who]), titan[0])), titan && h('div', {}, h('dt', {}, t(lang, 'titan')), h('dd', {}, titan[1])), home && h('div', {}, h('dt', {}, t(lang, 'foundAt')), h('dd', {}, h('button', { type: 'button', onclick: () => { root.close(); visit(home); } }, nameOf(home, lang))))),
        ...pick(lore.heirs?.[who], lang).split('\n').filter(Boolean).map((s) => h('p', { class: 'telling' }, s)),
        h('div', { class: 'films' }, watch(h, FILMS[who], lang, t(lang, 'heirFilm', { title: FILMS[who][lang === 'en' ? 3 : 2] })), watch(h, FILMS[who], other, t(lang, 'heirFilmOther'))))]];
  }
  const spread = (i) => (i < 0 ? contents() : page(CREW[i])), sheet = (kids, side) => { const s = h('div', { class: `side is-${side}` }); s.append(...kids); return s; };
  function settle() { if (!turning) return; clearTimeout(timer); const end = turning; turning = null; end(); }
  function paint() { const who = CREW[at], box = left.querySelector('.layers'); left.scrollTop = right.scrollTop = tome.scrollTop = 0; if (!who || !box) return; seen.add(who); const done = () => { if (box.isConnected) box.classList.add('is-inked'); }; Promise.race([Promise.all([...box.children].map((im) => im.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 4000))]).then(() => requestAnimationFrame(done)); for (const d of [1, -1]) { const n = CREW[at + d]; if (n) for (const k of [0, 5]) new Image().src = artOf(n, k); } }
  function marks() {
    root.setAttribute('aria-label', t(lang, 'book')); tabs.setAttribute('aria-label', t(lang, 'bookPages')); prev.setAttribute('aria-label', t(lang, 'pagePrev')); next.setAttribute('aria-label', t(lang, 'pageNext')); shut.textContent = t(lang, 'bookShut'); prev.disabled = at < 0; next.disabled = at >= CREW.length - 1;
    if (tabs.childElementCount !== CREW.length + 1 || tabs.dataset.lang !== lang + !!art) { tabs.dataset.lang = lang + !!art; tabs.replaceChildren(...[-1, ...CREW.keys()].map((i) => h('button', { type: 'button', onclick: () => show(i), 'aria-label': i < 0 ? t(lang, 'contents') : titleOf(CREW[i], lang)[0], title: i < 0 ? t(lang, 'contents') : titleOf(CREW[i], lang)[0] }, i < 0 ? t(lang, 'contents') : art ? art.emblem(TITAN_OF[CREW[i]]) : i + 1))); }
    [...tabs.children].forEach((b, i) => b.setAttribute('aria-current', String(i === at + 1))); tabs.children[at + 1].scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }
  function show(i, { focus = true } = {}) {
    settle(); if (i === at) return; const was = at, held = root.contains(document.activeElement) && !tome.contains(document.activeElement) && document.activeElement !== root; at = i; const [L, R] = spread(i), flat = was === null || calm.matches || !wide.matches;
    if (focus && !held) root.focus({ preventScroll: true }); root.dataset.who = CREW[i] ?? ''; if (art && CREW[i]) root.style.setProperty('--ink', art.tone(CREW[i])[1]); else root.style.removeProperty('--ink'); marks();
    const land = () => { left.replaceChildren(...L); right.replaceChildren(...R); paint(); if (focus && !held) tome.querySelector('h2')?.focus({ preventScroll: true }); };
    if (flat) { tome.classList.remove('is-fresh', 'is-returned'); void tome.offsetWidth; tome.classList.add('is-fresh'); land(); return; }
    const ahead = i > was, leaf = h('div', { class: `leaf ${ahead ? 'is-ahead' : 'is-back'}`, 'aria-hidden': 'true' }), copy = (kids, side) => sheet(kids.map((k) => k.cloneNode(true)), side); leaf.inert = true; tome.classList.remove('is-fresh'); tome.classList.toggle('is-returned', !ahead);
    if (ahead) { leaf.append(sheet([...right.childNodes], 'right'), copy(L, 'left')); right.replaceChildren(...R); } else { leaf.append(copy(R, 'right'), sheet([...left.childNodes], 'left')); left.replaceChildren(...L); }
    tome.append(leaf); tome.classList.add('is-turning'); turning = () => { leaf.remove(); tome.classList.remove('is-turning'); land(); }; timer = setTimeout(settle, 780);
  }
  const step = (d) => { const i = (at ?? -1) + d; if (i >= -1 && i < CREW.length) show(i); };
  root.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
  for (const n of ['wheel', 'touchstart', 'touchmove', 'pointerdown']) root.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
  let from = null; root.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true }); root.addEventListener('touchend', (e) => { if (!from) return; const { clientX: x, clientY: y } = e.changedTouches[0], dx = x - from[0], dy = y - from[1]; from = null; if (Math.abs(dx) > 56 && Math.abs(dy) < Math.abs(dx) * 0.6) step(dx < 0 ? 1 : -1); }, { passive: true });
  root.addEventListener('click', (e) => { if (e.target === root) root.close(); }); root.addEventListener('close', () => { clearTimeout(timer); turning = null; tome.querySelector('.leaf')?.remove(); tome.classList.remove('is-turning'); left.replaceChildren(); right.replaceChildren(); at = null; });
  return {
    get isOpen() { return root.open; },
    render(next, given) { lang = next; lore = given; if (!root.open || at === null) return; const i = at; at = null; show(i, { focus: false }); },
    async open(who) { if (!lore) return; art ??= await import('./emblems.js').catch(() => null); if (!root.open) { at = null; root.showModal(); } show(who ? CREW.indexOf(who) : -1); },
  };
}
