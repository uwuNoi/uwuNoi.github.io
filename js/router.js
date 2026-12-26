export const UNIVERSE = ['universe'], INSIDE = ['amphoreus', 'inside'], PLACES = ['okhema', 'titans', 'journey'];
const isUniverse = (path) => path[0] === UNIVERSE[0];
export const depthOf = (path) => (isUniverse(path) ? -1 : path.length);

export function nearestPath(parts, { sections, projectIds }) {
  if (isUniverse(parts)) return UNIVERSE;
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
  const path = nearestPath(parts, known);
  return { path, exact: path.length === parts.length };
}

export const toHash = (path) => '#/' + path.map(encodeURIComponent).join('/');
export const parentPath = (path) => (path.length && !isUniverse(path) ? path.slice(0, -1) : UNIVERSE);
export const samePath = (a, b) => a.length === b.length && a.every((p, i) => p === b[i]);

export const onward = (path) => (path[0] !== INSIDE[0] ? null : path.length < 2 ? INSIDE : ((next) => next && [...INSIDE, next])(PLACES[PLACES.indexOf(path[2]) + 1]));

export function commonDepth(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}
