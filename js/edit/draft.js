import { contactsOf } from '../contacts.js';
import { isLink } from '../content.js';

const copy = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const filled = (v) => (typeof v === 'string' ? [v] : [v?.zh, v?.en]).some((s) => typeof s === 'string' && s.trim());

export function newId(ids) {
  let n = new Set(ids).size + 1;
  while (ids.includes(`project-${n}`)) n++;
  return `project-${n}`;
}

export function catchUp(old, now) {
  if (old.tagline === undefined && now.tagline) {
    old.tagline = copy(now.tagline);
    if (old.name === 'Who am I?') old.name = now.name;
    for (const s of Array.isArray(old.sections) ? old.sections : []) if (s?.title?.zh && now.sections?.some((n) => n.home === false && n.title?.zh === s.title.zh)) s.home ??= false;
  }
  for (const k of ['amphoreus', 'unknown']) if (now[k]) old[k] ??= copy(now[k]);
  const a = old.amphoreus;
  for (const k of ['maps', 'heirs']) if (a && now.amphoreus?.[k]) a[k] ??= copy(now.amphoreus[k]);
  if (!a || a.inside || !now.amphoreus?.inside) return;
  a.inside = copy(now.amphoreus.inside);
  a.sections = (Array.isArray(a.sections) ? a.sections : []).filter((s) => {
    const place = Object.values(a.inside).find((p) => p.title?.zh && p.title.zh === s?.title?.zh);
    if (place) { place.title = s.title; place.text = s.text; }
    return !place;
  });
}

export function createDraft(raw) {
  let saved = copy(raw), now = copy(raw);
  const target = (id) => (id === null ? now.site : now.projects.find((p) => p.id === id));
  function set(id, path, value) {
    const last = path.at(-1);
    let o = target(id);
    for (const k of path.slice(0, -1)) o = o[k] ??= {};
    if (value === undefined) delete o[last]; else o[last] = value;
  }
  const get = (id, path) => path.reduce((o, k) => o?.[k], target(id));
  return {
    get raw() { return now; },
    get dirty() { return !same(saved, now); },
    get, set,
    setText(id, path, lang, value) {
      const was = get(id, path);
      set(id, path, { ...(typeof was === 'string' ? { zh: was, en: was } : was), [lang]: value });
    },
    contacts: () => contactsOf(now.site),
    setContacts(list) { now.site.contacts = copy(list); },
    add(project) {
      const id = newId([...now.projects, ...saved.projects].map((p) => p.id));
      now.projects.push({ id, ...copy(project) });
      return id;
    },
    remove(id) { now.projects = now.projects.filter((p) => p.id !== id); },
    move(id, step) {
      const from = now.projects.findIndex((p) => p.id === id), to = from + step;
      if (from < 0 || to < 0 || to >= now.projects.length) return false;
      now.projects.splice(to, 0, ...now.projects.splice(from, 1));
      return true;
    },
    problems() {
      const out = [];
      if (!String(now.site.name ?? '').trim()) out.push({ id: null, key: 'needName' });
      if (now.site.unknown?.link && !isLink(now.site.unknown.link)) out.push({ id: null, key: 'badLink', path: ['unknown'] });
      for (const p of now.projects) {
        if (!filled(p.title)) out.push({ id: p.id, key: 'needTitle' });
        if (p.open && !isLink(p.open)) out.push({ id: p.id, key: 'badLink' });
      }
      return out;
    },
    reset() { now = copy(saved); },
    replace(next) { now = copy(next); },
    snapshot: () => copy(now),
    commit(done) { saved = copy(done); },
  };
}
