// shared: open a page of the site with the scene exposed as window.__scene (the site itself exposes nothing)
const { chromium } = require('playwright');
const path = require('path');
exports.ROOT = path.join(__dirname, '..');
exports.OUT = path.join(__dirname, 'out');
require('fs').mkdirSync(exports.OUT, { recursive: true });
exports.open = async (w = 1280, h = 800, opt = {}) => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(opt.args ?? [])].filter((a) => !opt.nogl || !/gl|angle|gpu-block/.test(a)).concat(opt.nogl ? ['--disable-gpu', '--disable-3d-apis'] : []) });
  const phone = opt.phone ?? w < 700;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: opt.dpr ?? 1, locale: opt.en ? 'en-US' : 'zh-TW', hasTouch: phone, isMobile: phone, reducedMotion: opt.reduced ? 'reduce' : 'no-preference' });
  if (opt.seen) await ctx.addInitScript(() => sessionStorage.setItem('seen', '1'));
  if (opt.init) await ctx.addInitScript(opt.init);
  await ctx.route('**/js/main.js', async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()) + '\n;globalThis.__app = { get scene() { return scene; }, home, get path() { return path; } };'}); });
  const p = await ctx.newPage(), log = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|swiftshader|parallel_shader/i.test(m.text())) log.push(`${m.type()}: ${m.text()}`); });
  p.on('pageerror', (e) => log.push(`pageerror: ${e.stack}`));
  p.on('requestfailed', (r) => { if (!/ERR_ABORTED/.test(r.failure()?.errorText)) log.push(`failed: ${r.url()}`); });
  p.on('response', (r) => { if (r.status() >= 400) log.push(`${r.status()}: ${r.url()}`); });
  const base = `http://localhost:${process.env.PORT ?? 8213}`, q = opt.q ?? 'low';
  const go = async (hash = '', wait = true) => { await p.goto(`${base}/index.html${q ? `?quality=${q}` : ''}${hash}`); if (wait) await exports.ready(p); };
  return { b, ctx, p, log, go };
};
exports.ready = (p, t = 120000) => p.waitForFunction(() => !document.body.classList.contains('is-loading') && !document.body.classList.contains('is-opening') && document.body.dataset.state !== 'flying', null, { timeout: t });
exports.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
