import { local } from './content.js';

const fail = (code, message) => Object.assign(new Error(message), { code });
function limit(ms, job) {
  let over = false, timer;
  const late = new Promise((_, no) => { timer = setTimeout(() => { over = true; no(fail('timeout', 'GitHub 太久沒有回應')); }, ms); });
  return Promise.race([job(() => !over), late]).finally(() => clearTimeout(timer));
}
const SITE = 'content/site.json', PROJECTS = 'content/projects.json', UPLOADS = 'images/uploads/', MESSAGE = '在網站上編輯內容';
const pretty = (v) => `${JSON.stringify(v, null, 2)}\n`;
const used = (raw) => [...new Set(JSON.stringify(raw ?? null).match(/images\/uploads\/[\w.-]+/g))];
const kept = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const encode = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const decode = (b64) => Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0));

export async function openGithubStore({ token, config, files, signIn, expired, timeout = 12000, saveTimeout = 40000 }) {
  const author = { name: config.owner, email: config.email };
  const uploads = new Map(Object.entries(kept('draft') && kept('uploads') || {}));
  let rev = null, tried = null, list = new Map(), last = Promise.resolve();

  async function call(path, body, method = body ? 'POST' : 'GET') {
    let r;
    try {
      r = await fetch(`https://api.github.com${path === '/graphql' ? '' : `/repos/${config.repo}`}${path}`, { method, cache: 'no-store', headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
    } catch (e) { throw fail('unavailable', `連不到 GitHub：${e.message}`); }
    if (r.ok) return r.json();
    if (r.status === 401) { expired(); throw fail('signin', '登入過期'); }
    const { message = '' } = await r.json().catch(() => ({})), busy = /rate limit/i.test(message);
    throw fail(busy ? 'unavailable' : { 403: 'denied', 404: 'denied', 422: 'moved' }[r.status] ?? 'unavailable', `GitHub ${r.status}：${message}`);
  }
  const listing = async (tree) => new Map((await call(`/git/trees/${tree}?recursive=1`)).tree.map((f) => [f.path, f.sha]));
  const mark = (files) => `${files.get(SITE)}.${files.get(PROJECTS)}`;
  const blob = async (sha) => decode((await call(`/git/blobs/${sha}`)).content);
  const json = async (sha) => JSON.parse(new TextDecoder().decode(await blob(sha)));
  async function look() {
    const { commit } = await call('/branches/main'), tree = commit.commit.tree.sha;
    return { head: commit.sha, before: commit.commit.message === MESSAGE && commit.parents.length === 1 ? commit.parents[0].sha : null, tree, list: await listing(tree) };
  }

  const show = (paths) => Promise.all(paths.filter((p) => !local.has(p) && (uploads.has(p) || list.has(p))).map(async (p) => {
    try { local.set(p, URL.createObjectURL(new Blob([await blob(uploads.get(p) ?? list.get(p))], { type: p.endsWith('.jpg') ? 'image/jpeg' : 'image/webp' }))); } catch (e) { if (e.code === 'signin') throw e; console.warn(`圖片 ${p}`, e); }
  }));
  async function load() {
    const now = await look(), [site, projects] = await Promise.all([json(now.list.get(SITE)), json(now.list.get(PROJECTS))]);
    ({ list } = now); rev = mark(list);
    const online = used((await files).raw);
    await show(used({ site, projects }).filter((p) => !online.includes(p)));
    return { site, projects };
  }
  const remember = () => { try { if (uploads.size) localStorage.setItem('uploads', JSON.stringify(Object.fromEntries(uploads))); else localStorage.removeItem('uploads'); } catch {} };

  async function replace(from, to) {
    try {
      const { node_id: repositoryId } = await call('');
      const { errors } = await call('/graphql', { query: 'mutation($input: UpdateRefsInput!){ updateRefs(input: $input){ clientMutationId } }', variables: { input: { repositoryId, refUpdates: [{ name: 'refs/heads/main', beforeOid: from, afterOid: to, force: true }] } } });
      return !errors?.length;
    } catch (e) { if (['signin', 'unavailable'].includes(e.code)) throw e; return false; }
  }
  async function commit(next, force, live) {
    const now = await look();
    if (!force && ![rev, tried].includes(mark(now.list))) throw fail('conflict', '另一台裝置剛存過');
    const wanted = used(next);
    const tree = [
      { path: SITE, content: pretty(next.site) }, { path: PROJECTS, content: pretty(next.projects) },
      ...wanted.filter((p) => !now.list.has(p)).map((path) => ({ path, sha: uploads.get(path) ?? list.get(path) })),
      ...[...now.list.keys()].filter((p) => p.startsWith(UPLOADS) && !wanted.includes(p)).map((path) => ({ path, sha: null })),
    ].map((f) => ({ mode: '100644', type: 'blob', ...f }));
    if (tree.some((f) => f.content === undefined && f.sha === undefined)) throw fail('unavailable', '有圖片找不到');
    const made = await call('/git/trees', { base_tree: now.tree, tree });
    if (made.sha !== now.tree) {
      const write = async (parent) => (await call('/git/commits', { message: MESSAGE, tree: made.sha, parents: [parent], author, committer: author })).sha;
      const alive = () => { if (!live()) throw fail('timeout', 'GitHub 太久沒有回應'); };
      const [sha, files] = await Promise.all([write(now.before ?? now.head), listing(made.sha)]);
      alive(); tried = mark(files);
      if (!now.before || !await replace(now.head, sha)) {
        const added = now.before ? await write(now.head) : sha;
        alive(); await call('/git/refs/heads/main', { sha: added, force: false }, 'PATCH');
      }
      list = files;
    } else ({ list } = now);
    rev = mark(list); tried = null;
    for (const p of wanted) uploads.delete(p);
    remember();
  }

  let raw;
  try {
    raw = await limit(timeout, async () => { const r = await load(); await show(used(kept('draft')?.raw)); return r; });
  } catch (e) {
    if (e.code === 'signin') return null;
    console.info('讀不到 GitHub 上的內容，先用網站上的版本。', e);
    return { raw: null, canEdit: false, stale: true };
  }

  return {
    raw, canEdit: true, stale: false, signIn,
    get rev() { return rev; },
    load: () => limit(timeout, load),
    save: (next, { force = false } = {}) => limit(saveTimeout, (live) => (last = last.catch(() => {}).then(async () => {
      for (let left = 3; ; left--) {
        try { return await commit(next, force, live); } catch (e) { if (e.code !== 'moved' || !left) throw e; }
      }
    }))),
    async upload(file) {
      const bytes = new Uint8Array(await file.arrayBuffer()), hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      const path = `${UPLOADS}${Array.from(hash.subarray(0, 8), (b) => b.toString(16).padStart(2, '0')).join('')}.${file.type === 'image/jpeg' ? 'jpg' : 'webp'}`;
      if (!list.has(path) && !uploads.has(path)) uploads.set(path, (await limit(saveTimeout, () => call('/git/blobs', { content: encode(bytes), encoding: 'base64' }))).sha);
      remember();
      if (!local.has(path)) local.set(path, URL.createObjectURL(file));
      return path;
    },
  };
}
