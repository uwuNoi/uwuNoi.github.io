// [] 是首頁（往下捲的那一頁）。網址上的 q1、q2 對應兩個神秘地方，直接打原本的網址也通。
export const INSIDE = ['amphoreus', 'inside'], PLACES = ['okhema', 'titans', 'journey'];
const ALIAS = { q1: 'amphoreus', q2: 'unknown' }, SHORT = Object.fromEntries(Object.entries(ALIAS).map(([k, v]) => [v, k]));
export const isHome = (path) => path.length === 0;

export function nearestPath(parts, { sections, projectIds }) {
  // 不認得的網址回首頁，包括已經拿掉的星圖（map、universe）
  if (!sections.includes(parts[0])) return [];
  if (parts[0] === 'projects' && projectIds.includes(parts[1])) return ['projects', parts[1]];
  if (parts[0] === INSIDE[0] && parts[1] === INSIDE[1]) return PLACES.includes(parts[2]) ? [...INSIDE, parts[2]] : INSIDE;
  return [parts[0]];
}

export function parseHash(hash, known) {
  const raw = String(hash || '').replace(/^#?\/?/, '').replace(/\/+$/, '');
  if (!raw) return { path: [], exact: true };
  let parts;
  try {
    parts = raw.split('/').map(decodeURIComponent);
  } catch {
    return { path: [], exact: false };
  }
  if (Object.hasOwn(ALIAS, parts[0])) parts[0] = ALIAS[parts[0]];
  const path = nearestPath(parts, known);
  return { path, exact: path.length === parts.length };
}

export const toHash = (path) => '#/' + path.map((p, i) => encodeURIComponent(i ? p : SHORT[p] ?? p)).join('/');
export const keyOf = (path) => '#/' + path.join('/');
export const parentPath = (path) => path.slice(0, -1);
export const samePath = (a, b) => a.length === b.length && a.every((p, i) => p === b[i]);

export const onward = (path) => (path[0] !== INSIDE[0] ? null : path.length < 2 ? INSIDE : ((next) => next && [...INSIDE, next])(PLACES[PLACES.indexOf(path[2]) + 1]));

export function commonDepth(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}
