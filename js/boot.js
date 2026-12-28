// GitHub Pages 讓瀏覽器把每個檔案各留 10 分鐘，而且過期時間不一樣，剛更新時會拿到新舊混用的檔案。
// 上次來是 10 分鐘內、而且網站已經換新，就先把用過的檔案全部重抓，再重新整理一次。
const HOLD = 11 * 60e3, CODE = /\.(js|css|json)$/;
const get = (box, k) => { try { return JSON.parse(box().getItem(k)); } catch { return null; } };
const put = (box, k, v) => { try { box().setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const local = () => localStorage, tab = () => sessionStorage;
const used = () => performance.getEntriesByType('resource').map((e) => new URL(e.name)).filter((u) => u.origin === location.origin && CODE.test(u.pathname)).map((u) => u.pathname);
const within = (ms, job) => Promise.race([job, new Promise((r) => { setTimeout(r, ms, null); })]).catch(() => null);
const edition = () => within(2500, fetch(location.pathname, { method: 'HEAD', cache: 'no-store' }).then((r) => (r.ok ? r.headers.get('last-modified') : null)));
let kept = get(local, 'files');

// 一分鐘內只試一次；回傳 true 表示頁面正在重新整理
export async function refresh() {
  if (Date.now() - (get(tab, 'refreshed') ?? 0) < 60e3 || !put(tab, 'refreshed', Date.now())) return false;
  const all = new Set([location.pathname, ...used(), ...(kept?.urls ?? [])]);
  await within(15000, Promise.all([...all].map((u) => fetch(u, { cache: 'reload' }).then((r) => r.arrayBuffer(), () => {}))));
  try { localStorage.removeItem('files'); } catch {}
  kept = null; location.reload();
  return true;
}
function remember() {
  const urls = new Set([...used(), ...(kept?.urls ?? [])]);
  kept = { at: Date.now(), of: document.lastModified, urls: [...urls] }; put(local, 'files', kept);
}
async function start() {
  if (kept && Date.now() - kept.at < HOLD) {
    const now = await edition();
    if (now && Math.abs(new Date(now) - new Date(kept.of)) > 1500 && await refresh()) return;
  } else kept = null;
  try { await import('./main.js'); } catch (e) { console.warn('網站沒有載入', e); if (await refresh()) return; throw e; }
  remember(); addEventListener('pagehide', remember);
}
start();
