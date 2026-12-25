const word = /^@?[\p{L}\p{N}_.-]{1,60}$/u;
const first = (p) => p[0], at = (p) => (p[0] ? `@${p[0].replace(/^@/, '')}` : ''), tagged = (p) => (p[0]?.startsWith('@') ? p[0] : ''), none = () => '';
const SITES = [
  ['instagram', 'Instagram', ['instagram.com'], first, true],
  ['line', 'LINE', ['line.me', 'lin.ee'], (p) => { const id = p.at(-1) ?? ''; return /^[~@]/.test(id) ? id.replace(/^~/, '') : ''; }, true],
  ['discord', 'Discord', ['discord.com', 'discord.gg', 'discordapp.com'], none, true],
  ['threads', 'Threads', ['threads.net', 'threads.com'], tagged, true],
  ['messenger', 'Messenger', ['m.me', 'messenger.com'], none, true],
  ['facebook', 'Facebook', ['facebook.com', 'fb.com', 'fb.me'], (p) => (p.length === 1 && !p[0].endsWith('.php') ? p[0] : ''), true],
  ['x', 'X', ['x.com', 'twitter.com'], at, true],
  ['telegram', 'Telegram', ['t.me', 'telegram.me'], (p) => (p[0]?.startsWith('+') ? '' : p[0]), true],
  ['whatsapp', 'WhatsApp', ['wa.me', 'whatsapp.com'], none, true],
  ['bluesky', 'Bluesky', ['bsky.app'], (p) => p[1], true],
  ['linkedin', 'LinkedIn', ['linkedin.com'], (p) => (p[0] === 'in' ? p[1] : ''), true],
  ['steam', 'Steam', ['steamcommunity.com'], (p) => (p[0] === 'id' ? p[1] : ''), true],
  ['youtube', 'YouTube', ['youtube.com', 'youtu.be'], tagged, false],
  ['tiktok', 'TikTok', ['tiktok.com'], tagged, false],
  ['github', 'GitHub', ['github.com'], first, false],
  ['spotify', 'Spotify', ['spotify.com'], none, false],
  ['twitch', 'Twitch', ['twitch.tv'], first, false],
  ['bilibili', 'bilibili', ['bilibili.com', 'b23.tv'], none, false],
];
const siteOf = (host) => SITES.find(([, , hosts]) => hosts.some((h) => host === h || host.endsWith(`.${h}`)));
const TRACKING = /^(utm_.+|igshid|igsh|fbclid|gclid|mibextid|si|xmt|_t|_r)$/i;

export function describe(url) {
  const u = new URL(url), found = siteOf(u.hostname);
  if (!found) return { site: 'link', name: u.hostname.replace(/^www\./, ''), handle: '', add: false };
  const [site, name, , read, add] = found;
  let handle = '';
  try { handle = read(u.pathname.split('/').filter(Boolean).map(decodeURIComponent)) ?? ''; } catch {}
  return { site, name, handle: word.test(handle) ? handle : '', add };
}

export function cleanContact(v) {
  if (typeof v !== 'string') return '';
  let s = v.trim();
  if (!s || s.length > 500 || /\s/.test(s)) return '';
  if (/^http:\/\//i.test(s)) s = `https${s.slice(4)}`; else if (!/^https:\/\//i.test(s)) s = /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$|\?)/i.test(s) ? `https://${s}` : '';
  if (!s) return '';
  let u;
  try { u = new URL(s); } catch { return ''; }
  if (u.protocol !== 'https:' || u.username || u.password || !/\.[a-z][a-z0-9-]+$/i.test(u.hostname)) return '';
  for (const k of [...u.searchParams.keys()]) if (TRACKING.test(k)) u.searchParams.delete(k);
  u.hash = '';
  return u.href;
}

const label = (v) => (typeof v === 'string' ? { zh: v, en: v } : { zh: typeof v?.zh === 'string' ? v.zh : '', en: typeof v?.en === 'string' ? v.en : '' });
export function contactsOf(site) {
  const list = Array.isArray(site?.contacts) ? site.contacts : [];
  const seen = new Set();
  return list.map((c) => ({ url: cleanContact(c?.url), label: label(c?.label) })).filter((c) => c.url && !seen.has(c.url) && seen.add(c.url));
}
