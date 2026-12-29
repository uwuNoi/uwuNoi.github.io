import { contactsOf, describe } from './contacts.js';
import { PLACES } from './router.js';

const DEFAULT_COLORS = ['#3d4a63', '#8fa3c4', '#d9e2f0'];
const isText = (v) => (typeof v === 'string' && v.trim() !== '') || (v && typeof v === 'object' && [v.zh, v.en].some((x) => typeof x === 'string' && x.trim() !== ''));
const text = (v) => (typeof v === 'string' ? { zh: v, en: v } : { zh: v?.zh || '', en: v?.en || '' });

function cleanLink(v) {
  if (typeof v !== 'string') return '';
  if (/^https:\/\/[^\s]+$/i.test(v)) return v;
  return /^[A-Za-z0-9][A-Za-z0-9._\-/]*$/.test(v) && !v.includes('..') && !v.includes('//') ? v : '';
}

export const isLink = (v) => cleanLink(v) !== '';
export const local = new Map();
export const shown = (v) => local.get(v) ?? v;
const cleanImage = (v) => shown(cleanLink(v));

function cleanCompare(c) {
  const before = cleanImage(c?.before);
  const after = (Array.isArray(c?.after) ? c.after : []).map((a) => ({ label: text(a?.label), src: cleanImage(a?.src) })).filter((a) => a.src);
  return before && after.length ? { before, after } : null;
}

const parts = (list) => (Array.isArray(list) ? list : []).map((s) => ({ title: text(s?.title), text: text(s?.text), home: s?.home !== false }));
const isBox = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const cleanUnknown = (u) => (isBox(u) ? { lead: text(u.lead), sections: parts(u.sections), link: cleanLink(u.link) } : null);
export const TITAN_GROUPS = ['fate', 'pillars', 'creation', 'calamity'];
const titans = (list) => (Array.isArray(list) ? list : []).slice(0, 12).map((s, i) => ({ name: text(s?.name), of: text(s?.of), group: TITAN_GROUPS.includes(s?.group) ? s.group : TITAN_GROUPS[Math.floor(i / 3)] }));
const cleanInside = (v) => Object.fromEntries(PLACES.map((p) => [p, { title: text(v?.[p]?.title), text: text(v?.[p]?.text), ...(p === 'titans' ? { list: titans(v?.[p]?.list) } : {}) }]));
const texts = (v) => Object.fromEntries(Object.entries(isBox(v) ? v : {}).map(([k, x]) => [k, text(x)]));
const cleanAmphoreus = (a) => (isBox(a) ? { lead: text(a.lead), sections: parts(a.sections), inside: cleanInside(a.inside), spoilers: parts(a.spoilers), ...(isBox(a.maps) && { maps: texts(a.maps) }), ...(isBox(a.heirs) && { heirs: texts(a.heirs) }) } : null);

export function parseSite(raw) {
  return {
    name: typeof raw?.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Menko',
    tagline: text(raw?.tagline),
    about: text(raw?.about),
    sections: parts(raw?.sections),
    contacts: contactsOf(raw).map((c) => ({ ...c, ...describe(c.url) })),
    amphoreus: cleanAmphoreus(raw?.amphoreus),
    unknown: cleanUnknown(raw?.unknown),
  };
}

export const sectionsOf = (site) => ['about', 'projects', ...(site.contacts.length ? ['contact'] : []), ...(site.amphoreus ? ['amphoreus'] : []), ...(site.unknown ? ['unknown'] : [])];

export function parseProjects(raw, { draft = false } = {}) {
  if (!Array.isArray(raw)) return { projects: [], problems: ['projects.json 最外層要是一個 [ ] 清單'] };
  const projects = [], problems = [], seen = new Set();
  raw.forEach((p, i) => {
    const where = `第 ${i + 1} 筆`;
    if (!p || typeof p !== 'object') return problems.push(`${where}：不是物件`);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(p.id || '')) return problems.push(`${where}：id 只能用小寫英文、數字和 -`);
    if (seen.has(p.id)) return problems.push(`${where}：id「${p.id}」重複`);
    if (!draft && !isText(p.title)) return problems.push(`${where}：缺少 title`);
    seen.add(p.id);
    const colors = (Array.isArray(p.planet?.colors) ? p.planet.colors : []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 5);
    projects.push({
      id: p.id,
      status: p.status === 'building' ? 'building' : 'live',
      title: text(p.title),
      summary: text(p.summary),
      note: text(p.note),
      tags: (Array.isArray(p.tags) ? p.tags : []).filter((s) => typeof s === 'string'),
      image: cleanImage(p.image),
      imageAlt: text(p.imageAlt),
      credit: text(p.credit),
      compare: cleanCompare(p.compare),
      open: cleanLink(p.open),
      planet: {
        style: p.planet?.style === 'rock' ? 'rock' : 'bands',
        colors: colors.length >= 2 ? colors : DEFAULT_COLORS,
        ring: ['film', 'dust'].includes(p.planet?.ring) ? p.planet.ring : '',
        film: cleanImage(p.planet?.film),
      },
    });
  });
  return { projects, problems };
}

export const parseContent = ({ site, projects }, opts) => ({ site: parseSite(site), ...parseProjects(projects, opts) });

export async function loadFiles(base = 'content/') {
  const get = async (f) => {
    const r = await fetch(base + f, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`);
    return r.json();
  };
  const [site, projects] = await Promise.allSettled([get('site.json'), get('projects.json')]);
  const problems = [['site.json', site], ['projects.json', projects]].filter(([, r]) => r.status === 'rejected').map(([f, r]) => `${f}：${r.reason.message}`);
  return { raw: { site: site.value ?? {}, projects: projects.value ?? [] }, problems, failed: problems.length > 0 };
}
