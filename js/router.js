// [] 是首頁（往下捲的那一頁），['map'] 是原本的星圖。網址上的 q1、q2 對應兩個神秘地方，直接打原本的網址也通。
export const UNIVERSE = ['universe'], MAP = ['map'], INSIDE = ['amphoreus', 'inside'], PLACES = ['okhema', 'titans', 'journey'];
const ALIAS = { q1: 'amphoreus', q2: 'unknown' }, SHORT = Object.fromEntries(Object.entries(ALIAS).map(([k, v]) => [v, k]));
const isUniverse = (path) => path[0] === UNIVERSE[0];
export const isHome = (path) => path.length === 0;
export const isMap = (path) => path[0] === MAP[0];
// 3D 場景不知道首頁和星圖的差別，對它來說兩個都是銀河
export const scenePath = (path) => (isMap(path) ? [] : path);
export const depthOf = (path) => (isUniverse(path) ? -1 : scenePath(path).length);

export function nearestPath(parts, { sections, projectIds }) {
  if (isUniverse(parts)) return UNIVERSE;
  if (isMap(parts)) return MAP;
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
// base 是這一趟從哪裡出發的：首頁或星圖
export const parentPath = (path, base = []) => (isHome(path) || isUniverse(path) ? path : isMap(path) ? UNIVERSE : path.length === 1 ? base : path.slice(0, -1));
export const samePath = (a, b) => a.length === b.length && a.every((p, i) => p === b[i]);

export const onward = (path) => (path[0] !== INSIDE[0] ? null : path.length < 2 ? INSIDE : ((next) => next && [...INSIDE, next])(PLACES[PLACES.indexOf(path[2]) + 1]));

export function commonDepth(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}
