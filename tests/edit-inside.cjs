// Edit mode with a stand-in for GitHub: the login token is a made-up string and every api.github.com call is answered here.
const fs = require('fs'), path = require('path'), { open, OUT, ROOT: root } = require('./lib.cjs');
const file = (f) => fs.readFileSync(path.join(root, f));
(async () => {
  let bad = 0, sent = null; const ok = (c, name, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', name, c ? '' : JSON.stringify(x)); };
  const { b, ctx, p, log, go } = await open(+process.argv[2] || 1440, +process.argv[3] || 900);
  await ctx.addInitScript(() => { sessionStorage.setItem('github', JSON.stringify({ token: 'made-up', until: Date.now() + 9e6 })); });
  const tree = ['content/site.json', 'content/projects.json'].map((f, i) => ({ path: f, sha: `s${i}` }));
  await ctx.route('https://api.github.com/**', (r) => { const u = r.request().url(), body = r.request().postDataJSON?.(), json = (v) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(v) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (/branches\/main/.test(u)) return json({ commit: { sha: 'c0' }, ...{ commit: { sha: 'c0', commit: { message: 'x', tree: { sha: 't0' } }, parents: [] } } });
    if (/git\/blobs\/s(\d)/.test(u)) return json({ content: file(tree[+u.at(-1)].path).toString('base64') });
    if (/git\/trees\/\w+/.test(u)) return json({ tree }); if (/git\/trees$/.test(u)) { sent = body; return json({ sha: 't1' }); }
    if (/git\/commits/.test(u)) return json({ sha: 'c1' }); return json({ ok: 1 }); });
  await go(); await p.waitForTimeout(500);
  const at = (h) => p.waitForFunction((h) => (h ? document.body.dataset.at === h && document.body.dataset.view === 'map' : document.body.classList.contains('is-home')) && document.body.dataset.state === 'idle' && !__app.scene.trip, h, { timeout: 30000 });
  await p.evaluate(() => { location.hash = '#/about'; }); await at('#/about'); await p.waitForTimeout(500);
  await p.click('#more'); await p.click('#edit'); await p.waitForTimeout(1500); ok(await p.isVisible('.tools #edit'), 'editing started inside a place');
  await p.screenshot({ path: `${OUT}/edit-inside.png` });
  await p.click('#crumbs button'); await at(''); ok(await p.evaluate(() => __app.scene.mode === 'home' && getComputedStyle(document.getElementById('home')).visibility === 'visible'), 'home while editing');
  await p.evaluate(() => { location.hash = '#/contact'; }); await at('#/contact'); ok(true, 'to another place while editing'); await p.click('.tools #edit'); await p.waitForTimeout(500);
  await p.evaluate(() => { location.hash = ''; }); await at(''); ok(true, 'home after done'); ok(!log.length, 'no errors', log); console.log(bad, 'failed'); await b.close(); process.exit(bad ? 1 : 0); })().catch((e) => { console.error(e); process.exit(1); });
