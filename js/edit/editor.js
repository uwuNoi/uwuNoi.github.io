import { cleanContact, describe } from '../contacts.js';
import { shown } from '../content.js';
import { brand, h } from '../ui.js';
import { catchUp, createDraft } from './draft.js';
import { shrink } from './image.js';
import { HEIRS, PLACE_NAMES } from '../scene/tour/names.js';
import { WORDS } from './words.js';

const PALETTES = [['#3a4a7c', '#8fa8d9', '#e6ecfa'], ['#6b3f34', '#c9805a', '#f0d0a4'], ['#28545a', '#64a99c', '#dcefdc'], ['#54406f', '#a884c4', '#f1dcee'], ['#7a5a2c', '#d1a95c', '#f7e8bd'], ['#4a5058', '#9aa5ad', '#e8ecec']];
const PARTS = [['我喜歡什麼', 'Things I like'], ['我在做什麼', "What I'm making"], ['想認識誰', "Who I'd like to meet"]];
const keep = (v) => { try { if (v) localStorage.setItem('draft', JSON.stringify(v)); else localStorage.removeItem('draft'); } catch {} };
const kept = () => { try { return JSON.parse(localStorage.getItem('draft')); } catch { return null; } };

export function createEditor({ store, raw, ui, show, go, render, wide, app }) {
  const draft = createDraft(raw);
  const w = (key, vars = {}) => (WORDS[app.lang][key] ?? key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  let on = false, group = 0, busy = 0, saving = false, said = null, timer = 0, frame = 0, leaving = false;

  const link = h('link', { rel: 'stylesheet', href: new URL('../../css/edit.css', import.meta.url).href });
  const styled = new Promise((r) => { link.onload = link.onerror = r; });
  document.head.append(link);
  const text = h('p', { role: 'status' }), buttons = h('div', { class: 'bar-buttons' }), bar = h('div', { id: 'savebar', hidden: true }, text, buttons);
  document.body.append(bar);

  function say(key, { actions, bad = false, ms = 0 } = {}) { clearTimeout(timer); said = key ? { key, actions, bad } : null; if (ms) timer = setTimeout(() => say(null), ms); status(); }
  function status() {
    const dirty = draft.dirty, key = saving ? 'saving' : busy ? 'uploading' : said?.key ?? (dirty ? 'dirty' : 'clean');
    text.textContent = w(key); bar.classList.toggle('is-bad', !!said?.bad && !saving); bar.classList.toggle('is-dirty', dirty);
    const actions = !saving && !busy && said?.actions ? said.actions.map(([k, f]) => [k, f, false]) : [['undo', undo, saving || !dirty], ['save', () => save(), saving || !!busy || !dirty]];
    const had = bar.contains(document.activeElement) && document.activeElement.dataset.k;
    buttons.replaceChildren(...actions.map(([k, f, off]) => h('button', { type: 'button', 'data-k': k, disabled: off, class: k === 'save' ? 'is-main' : undefined, onclick: f }, w(k))));
    if (had) (buttons.querySelector(`[data-k="${had}"]:not(:disabled)`) ?? buttons.querySelector('button:not(:disabled)'))?.focus();
    bar.hidden = !(on || dirty || said || saving);
    document.body.classList.toggle('has-savebar', !bar.hidden);
  }

  const remember = () => keep(draft.dirty && { rev: store.rev, raw: draft.raw });
  function paint(redraw) {
    cancelAnimationFrame(frame); frame = 0;
    const panel = ui.panel, top = panel?.scrollTop, f = document.activeElement?.dataset?.f;
    show(draft.raw, redraw);
    if (redraw) { if (ui.panel && top) ui.panel.scrollTop = top; if (f) [...(app.path.length ? ui.panel ?? ui.el.caption : document.getElementById('home')).querySelectorAll('[data-f]')].find((el) => el.dataset.f === f)?.focus({ preventScroll: true }); }
    if (said && !said.actions) said = null;
    remember(); status();
  }
  const change = (f, redraw = false) => { f(); if (redraw) paint(true); else frame ||= requestAnimationFrame(() => paint(false)); };

  function explained(e) {
    if (e?.code === 'signin') say('signin', { bad: true, actions: [['again', () => { leaving = true; store.signIn(); }]] });
    else if (e?.code === 'denied') say('denied', { bad: true });
    else return false;
    return true;
  }
  function undo() {
    const mine = draft.snapshot();
    draft.reset(); paint(true);
    say('undone', { ms: 12000, actions: [['redo', () => { draft.replace(mine); say(null); paint(true); }]] });
  }
  async function save(force = false) {
    if (frame) paint(false);
    const bad = draft.problems()[0];
    if (bad) { go(bad.path ?? (bad.id === null ? [] : ['projects', bad.id])); say(bad.key, { bad: true }); return; }
    const sent = draft.snapshot();
    saving = true; status();
    try {
      await store.save(sent, { force });
      saving = false; draft.commit(sent); remember(); say('saved', { ms: 9000 });
    } catch (e) {
      console.warn('儲存失敗', e); saving = false;
      if (!explained(e)) say(...(e?.code === 'conflict' ? ['conflict', { bad: true, actions: [['takeTheirs', takeTheirs], ['keepMine', () => { say(null); save(true); }]] }] : ['saveFailed', { bad: true }]));
    }
  }
  async function takeTheirs() {
    try { draft.commit(await store.load()); draft.reset(); say(null); paint(true); } catch (e) { console.warn(e); if (!explained(e)) say('loadFailed', { bad: true, actions: [['takeTheirs', takeTheirs]] }); }
  }

  const twinOf = (lang) => (lang === 'zh' ? 'en' : 'zh'), key = (id, path, lang) => [id, ...path].join('/') + (lang === app.lang ? '' : `@${lang}`);
  const read = (id, path, lang = app.lang) => { const v = draft.get(id, path); return typeof v === 'string' ? v : v?.[lang] ?? ''; };
  const other = (id, path, lang = app.lang) => { const v = draft.get(id, path); return typeof v === 'object' && v?.[twinOf(lang)] || ''; };
  function typed(tag, id, path, hint, { cls = '', lines = false, lang = app.lang } = {}) {
    const value = () => { const s = el.innerText.replace(/\u00a0/g, ' ').replace(/\r/g, ''); return lines ? s.replace(/\n+$/, '') : s.replace(/\s*\n\s*/g, ' ').trim(); };
    const el = h(tag, { class: `${cls} typed`.trim(), contenteditable: 'plaintext-only', role: 'textbox', 'aria-multiline': String(lines), 'aria-label': w('inLang', { what: w(hint), lang: w(lang) }), 'data-f': key(id, path, lang), spellcheck: 'false',
      oninput: (e) => { const v = value(); if (!v && !e.isComposing) el.replaceChildren(); change(() => draft.setText(id, path, lang, v)); },
      onblur: () => { if (!lines && el.textContent !== value()) el.textContent = value(); },
      onkeydown: (e) => { if (e.key === 'Enter' && !lines && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); el.blur(); } } }, read(id, path, lang));
    if (el.contentEditable !== 'plaintext-only') {
      el.contentEditable = 'true';
      el.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
    }
    return el;
  }
  function both(tag, id, path, hint, opts = {}) {
    const second = twinOf(app.lang), top = typed(tag, id, path, hint, opts), twin = typed('p', id, path, hint, { ...opts, cls: '', lang: second });
    const hints = () => { top.dataset.hint = other(id, path) || w(hint); twin.dataset.hint = other(id, path, second) ? w('twinEmpty', { lang: w(second), other: w(app.lang) }) : w(hint); };
    hints();
    return h('div', { class: 'both', oninput: hints }, top, h('div', { class: 'twin', lang: second === 'en' ? 'en' : 'zh-Hant' }, h('span', { 'aria-hidden': 'true' }, w(second)), twin));
  }
  const field = (key, value, set, props = {}) => h('label', { class: 'field' }, h('span', {}, props.label ?? w(key)), h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'data-f': key, value, ...props, label: undefined, oninput: (e) => change(() => set(e.target.value)) }));
  const localized = (name, id, path) => [app.lang, twinOf(app.lang)].map((lang) => field(name, read(id, path, lang), (v) => draft.setText(id, path, lang, v), { label: w('inLang', { what: w(name), lang: w(lang) }), 'data-f': key(id, path, lang), placeholder: other(id, path, lang) }));
  function choice(key, options, now, set, redraw = false) {
    const name = `choice-${++group}`;
    return h('fieldset', { class: 'choice' }, h('legend', {}, w(key)), options.map(([v, label]) => h('label', {}, h('input', { type: 'radio', name, value: v || 'none', checked: v === now, 'data-f': `${key}-${v}`, onchange: () => change(() => set(v), redraw) }), h('span', {}, w(label)))));
  }

  async function upload(file, use) {
    if (!file) return;
    let blob;
    try { blob = await shrink(file); } catch (e) { console.warn(e); say('badImage', { bad: true }); return; }
    busy++; status();
    try { const url = await store.upload(blob); busy--; say(null); change(() => use(url), true); } catch (e) { console.warn('上傳失敗', e); busy--; if (!explained(e)) say('uploadFailed', { bad: true }); }
  }
  const picker = (key, name, use) => h('label', { class: 'pick' }, h('input', { type: 'file', accept: 'image/*', 'data-f': `pick-${name}`, 'aria-label': `${w(key)} ${name}`, onchange: (e) => { const [file] = e.target.files; e.target.value = ''; upload(file, use); } }), h('span', {}, w(key)));
  function pictures(id) {
    const p = draft.get(id, []), pair = !!p.compare, set = (path, v) => draft.set(id, path, v);
    const shot = (src) => (src ? h('img', { src: shown(src), alt: '', class: 'thumb' }) : h('i', { class: 'thumb' }));
    const rows = [];
    if (pair) {
      const after = p.compare.after ?? [], put = (list) => set(['compare', 'after'], list);
      rows.push(h('div', { class: 'shot' }, shot(p.compare.before), h('span', {}, w('before')), picker(p.compare.before ? 'swap' : 'pick', w('before'), (url) => set(['compare', 'before'], url))));
      after.forEach((a, i) => rows.push(h('div', { class: 'shot' }, shot(a.src),
        h('div', { class: 'names' }, [app.lang, twinOf(app.lang)].map((lang) => { const path = ['compare', 'after', i, 'label'], what = w('inLang', { what: w('style'), lang: w(lang) }); return h('input', { type: 'text', 'aria-label': `${what} ${i + 1}`, 'data-f': `style-${i}${lang === app.lang ? '' : `@${lang}`}`, placeholder: other(id, path, lang) || what, value: read(id, path, lang), oninput: (e) => change(() => draft.setText(id, path, lang, e.target.value)), onchange: () => paint(true) }); })),
        picker('swap', String(i + 1), (url) => set(['compare', 'after', i, 'src'], url)),
        h('button', { type: 'button', 'aria-label': `${w('drop')} ${i + 1}`, onclick: () => change(() => put(after.filter((_, k) => k !== i)), true) }, w('drop')))));
      rows.push(picker(after.length ? 'addAfter' : 'pick', w('after'), (url) => put([...draft.get(id, ['compare', 'after']) ?? [], { label: { zh: '', en: '' }, src: url }])));
      if (!p.compare.before || !after.length) rows.push(h('p', { class: 'note' }, w('needBoth')));
    } else {
      rows.push(h('div', { class: 'shot' }, shot(p.image), picker(p.image ? 'swap' : 'pick', w('single'), (url) => set(['image'], url)), p.image && h('button', { type: 'button', onclick: () => change(() => set(['image'], undefined), true) }, w('drop'))));
      if (p.image) rows.push(...localized('imageAlt', id, ['imageAlt']));
    }
    return h('section', { class: 'tray' }, h('h2', {}, w('images')),
      choice('layout', [['single', 'single'], ['compare', 'compare']], pair ? 'compare' : 'single', (v) => set(['compare'], v === 'compare' ? { before: p.image ?? '', after: [] } : undefined), true), rows);
  }

  function look(id, parsed) {
    const set = (path, v) => draft.set(id, ['planet', ...path], v), colors = [...parsed.planet.colors];
    const swatches = colors.map((c, i) => h('span', { class: 'swatch' },
      h('input', { type: 'color', value: c, 'aria-label': w('color', { n: i + 1 }), 'data-f': `color-${i}`, oninput: (e) => { colors[i] = e.target.value; change(() => set(['colors'], [...colors])); } }),
      colors.length > 2 && h('button', { type: 'button', 'aria-label': w('dropColor', { n: i + 1 }), onclick: () => change(() => set(['colors'], colors.filter((_, k) => k !== i)), true) }, '×')));
    return h('section', { class: 'tray' }, h('h2', {}, w('look')),
      h('div', { class: 'swatches', role: 'group', 'aria-label': w('colors') }, swatches, colors.length < 5 && h('button', { type: 'button', class: 'add', 'aria-label': w('addColor'), 'data-f': 'color-add', onclick: () => change(() => set(['colors'], [...colors, colors.at(-1)]), true) }, '+')),
      choice('surface', [['bands', 'bands'], ['rock', 'rock']], parsed.planet.style, (v) => set(['style'], v)),
      choice('ring', [['', 'none'], ['dust', 'dust'], ['film', 'film']], parsed.planet.ring, (v) => set(['ring'], v || undefined)));
  }
  function eraser(word, run, props = {}) {
    let sure = false;
    const b = h('button', { type: 'button', class: 'erase', ...props, onclick: () => {
      if (sure) { change(run, true); return; }
      sure = true; b.textContent = w('removeSure'); b.classList.add('is-sure');
      setTimeout(() => { sure = false; b.textContent = w(word); b.classList.remove('is-sure'); }, 4000);
    } }, w(word));
    return b;
  }
  const steps = (kind, i, total, name, move) => [[-1, 'up', 'upOf'], [1, 'down', 'downOf']].map(([d, word, label]) => h('button', { type: 'button', disabled: i + d < 0 || i + d >= total, 'aria-label': w(label, { name }), 'data-f': `${kind}-${i}-${word}`, onclick: () => change(() => move(i, i + d), true) }, w(word)));
  const swap = (list, from, to) => { list.splice(to, 0, ...list.splice(from, 1)); return list; };

  function parts(at, kind) {
    const all = () => draft.get(null, at) ?? [], put = (list) => draft.set(null, at, list);
    const row = (s, i, list) => {
      const name = read(null, [...at, i, 'title']) || w('emptyPart');
      const onHome = kind === 'part' && h('label', { class: 'switch' }, h('input', { type: 'checkbox', role: 'switch', checked: s.home !== false, 'aria-label': w('onHomeOf', { name }), 'data-f': `${kind}-${i}-home`, onchange: (e) => { const on = e.target.checked; change(() => draft.set(null, [...at, i, 'home'], on ? undefined : false)); } }), h('span', {}, w('onHome')));
      return h('li', {}, h('div', { class: 'link-top' }, h('span', { class: 'who' }), steps(kind, i, list.length, name, (a, b) => put(swap([...all()], a, b))),
        eraser('drop', () => put(all().filter((_, k) => k !== i)), { class: '', 'aria-label': w('dropOf', { name }), 'data-f': `${kind}-${i}-drop` })),
        both('h2', null, [...at, i, 'title'], 'partTitle'), both('p', null, [...at, i, 'text'], 'partText', { lines: true }), onHome);
    };
    const add = () => {
      const list = all(), used = list.map((s) => s.title?.zh), [zh, en] = kind === 'part' && PARTS.find(([t]) => !used.includes(t)) || ['', ''];
      change(() => put([...list, { title: { zh, en }, text: { zh: '', en: '' } }]), true);
      ui.panel?.querySelector(`[data-f="${key(null, [...at, list.length, zh ? 'text' : 'title'], app.lang)}"]`)?.focus();
    };
    return [h('ol', { class: 'parts' }, all().map(row)), h('button', { type: 'button', class: 'plus', 'data-f': `${kind}-add`, onclick: add }, w('addPart'))];
  }

  function add() {
    const n = app.content.projects.length; let id;
    change(() => { id = draft.add({ status: 'building', title: { zh: WORDS.zh.newTitle, en: WORDS.en.newTitle }, planet: { style: n % 2 ? 'bands' : 'rock', colors: PALETTES[n % PALETTES.length] } }); }, true);
    go(['projects', id]);
  }
  function adder() {
    const put = () => {
      const url = cleanContact(input.value), list = draft.contacts();
      if (!url || list.some((c) => c.url === url)) { say(url ? 'sameContact' : 'badContact', { bad: true }); input.focus(); return; }
      input.value = '';
      change(() => draft.setContacts([...list, { url, label: { zh: '', en: '' } }]), true); go(['contact']);
    };
    const input = h('input', { type: 'text', inputmode: 'url', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: 500, placeholder: w('contactHint'), 'data-f': 'contact-new', onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); put(); } } });
    return h('div', { class: 'adder' }, h('label', { class: 'field' }, h('span', {}, w('newContact')), input), h('button', { type: 'button', 'data-f': 'contact-add', onclick: put }, w('addContact')));
  }
  function contactRow(c, i, list) {
    const { site, name, handle } = describe(c.url), put = (next, redraw) => change(() => draft.setContacts(next), redraw);
    return h('li', {}, h('div', { class: 'link-top' }, brand(site), h('span', { class: 'who' }, name, h('small', {}, handle || c.url.replace(/^https:\/\/(www\.)?/, ''))), steps('contact', i, list.length, name, (a, b) => draft.setContacts(swap(draft.contacts(), a, b))),
      h('button', { type: 'button', 'aria-label': w('dropOf', { name }), 'data-f': `contact-${i}-drop`, onclick: () => put(draft.contacts().filter((x) => x.url !== c.url), true) }, w('drop'))),
      h('div', { class: 'names' }, [app.lang, twinOf(app.lang)].map((lang) => field('contactName', c.label[lang], (v) => put(draft.contacts().map((x) => (x.url === c.url ? { ...x, label: { ...x.label, [lang]: v } } : x))), { label: w('inLang', { what: w('contactName'), lang: w(lang) }), placeholder: name, maxlength: 60, 'data-f': `contact-${i}@${lang}` }))));
  }
  const lore = (kind, hint, all) => h('details', { class: 'spoiler lore' }, h('summary', {}, w(hint)), h('div', {}, all.map(([k, names]) => [h('h2', {}, names[app.lang === 'en' ? 1 : 0]), both('p', null, ['amphoreus', kind, k], 'partText', { lines: true })])));
  const builder = {
    hero: ({ setName }) => h('div', { class: 'fields' },
      field('name', draft.get(null, ['name']) ?? '', (v) => { draft.set(null, ['name'], v); if (v.trim()) setName(v.trim()); }, { maxlength: 40 }),
      localized('tagline', null, ['tagline']), !draft.contacts().length && adder()),
    panel(key) {
      if (key === 'about') return h('div', { class: 'entry' }, h('h1', { tabindex: '-1' }, ui.nameOf(['about'])),
        (read(null, ['about']) || other(null, ['about']) || !draft.get(null, ['sections'])?.length) && both('p', null, ['about'], 'about', { cls: 'lead', lines: true }),
        parts(['sections'], 'part'));
      if (key === 'unknown') return h('div', { class: 'entry' }, h('h1', { tabindex: '-1' }, ui.nameOf(['unknown'])), both('p', null, ['unknown', 'lead'], 'unknownLead', { cls: 'lead', lines: true }), parts(['unknown', 'sections'], 'unknown-part'),
        field('link', draft.get(null, ['unknown', 'link']) ?? '', (v) => draft.set(null, ['unknown', 'link'], v.trim()), { label: w('open'), inputmode: 'url', placeholder: w('openHint') }));
      if (key === 'amphoreus') return h('div', { class: 'entry' }, h('h1', { tabindex: '-1' }, ui.nameOf(['amphoreus'])), both('p', null, ['amphoreus', 'lead'], 'unknownLead', { cls: 'lead', lines: true }), parts(['amphoreus', 'sections'], 'amphoreus-part'), lore('maps', 'mapTexts', Object.entries(PLACE_NAMES)), lore('heirs', 'heirTexts', Object.entries(HEIRS).map(([k, v]) => [k, [v[0], v[2]]])));
      if (key.startsWith('amphoreus/')) {
        const place = key.split('/')[2], at = ['amphoreus', 'inside', place];
        return h('div', { class: 'entry' }, both('h1', null, [...at, 'title'], 'title'), both('p', null, [...at, 'text'], 'partText', { cls: 'lead', lines: true }),
          place === 'titans' && h('ol', { class: 'parts' }, (draft.get(null, [...at, 'list']) ?? []).map((_, i) => h('li', {}, both('h2', null, [...at, 'list', i, 'name'], 'titanName'), both('p', null, [...at, 'list', i, 'of'], 'titanOf')))),
          place === 'journey' && [h('p', { class: 'ending' }, w('ending')), parts(['amphoreus', 'spoilers'], 'amphoreus-ending')]);
      }
      if (key === 'contact') return h('div', { class: 'entry' }, h('h1', { tabindex: '-1' }, ui.nameOf(['contact'])), adder(), h('ol', { class: 'links' }, draft.contacts().map(contactRow)));
      const id = key.split('/')[1], p = id && app.content.projects.find((x) => x.id === id);
      if (!p) return null;
      const picture = ui.picture(p);
      picture?.querySelector?.('figcaption')?.remove();
      return h('div', { class: 'entry' },
        both('h1', id, ['title'], 'title'),
        choice('status', [['building', 'building'], ['live', 'live']], p.status, (v) => draft.set(id, ['status'], v)),
        picture,
        (p.compare || p.image) && both('p', id, ['credit'], 'credit', { cls: 'note' }),
        both('p', id, ['summary'], 'summary', { lines: true }),
        both('p', id, ['note'], 'note', { cls: 'note', lines: true }),
        field('open', draft.get(id, ['open']) ?? '', (v) => draft.set(id, ['open'], v.trim() || undefined), { inputmode: 'url', placeholder: w('openHint') }),
        field('tags', p.tags.join(', '), (v) => { const list = v.split(/[,，、]/).map((s) => s.trim()).filter(Boolean); draft.set(id, ['tags'], list.length ? list : undefined); }),
        look(id, p), pictures(id), eraser('remove', () => draft.remove(id)));
    },
    caption(path) {
      if (path.length > 1 || path[0] !== 'projects') return null;
      const list = app.content.projects, name = (p) => ui.nameOf(['projects', p.id]);
      const step = (p, i, d, key, label) => h('button', { type: 'button', disabled: i + d < 0 || i + d >= list.length, 'aria-label': w(label, { name: name(p) }), 'data-f': `move-${p.id}-${d}`, onclick: () => change(() => draft.move(p.id, d), true) }, w(key));
      return [h('h1', { tabindex: '-1' }, ui.nameOf(['projects'])),
        list.length > 1 && h('p', {}, w('order')),
        list.length > 1 && h('ol', { class: 'orbits' }, list.map((p, i) => h('li', {}, h('span', {}, name(p)), step(p, i, -1, 'inward', 'moveIn'), step(p, i, 1, 'outward', 'moveOut')))),
        h('button', { type: 'button', class: 'plus', onclick: add }, w('add'))].filter(Boolean);
    },
  };

  addEventListener('beforeunload', (e) => { if (draft.dirty && !leaving) e.preventDefault(); });
  return {
    styled,
    get on() { return on; },
    toggle() {
      on = !on;
      document.body.classList.toggle('is-editing', on);
      ui.setBuilder(on ? builder : null); wide(on);
      if (on && said && !said.actions) said = null;
      render(); status();
    },
    offerDraft() {
      const old = kept();
      if (!old?.raw?.site || !Array.isArray(old.raw.projects)) { keep(null); return; }
      catchUp(old.raw.site, draft.raw.site);
      draft.replace(old.raw); const dirty = draft.dirty; draft.reset();
      if (!dirty) { keep(null); return; }
      say(old.rev === store.rev ? 'draft' : 'draftOld', { actions: [['discard', () => { keep(null); say(null); }], ['putBack', () => { draft.replace(old.raw); say(null); paint(true); if (!on) this.toggle(); }]] });
    },
  };
}
