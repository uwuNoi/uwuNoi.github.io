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
  await p.click('#more'); ok((await p.textContent('#edit')) === '編輯' && await p.isVisible('#edit'), 'edit entry in the menu');
  await p.click('#edit'); await p.waitForTimeout(600); ok(await p.isVisible('.tools #edit') && (await p.textContent('#edit')) === '完成', 'done button in the bar');
  ok(await p.inputValue('[data-f="tagline"], #home .fields input >> nth=1') === '今年19歲，是個學生。', 'tagline field'); console.log(await p.evaluate(() => [...document.querySelectorAll('#home .fields label')].map((l) => `${l.textContent}=${l.querySelector('input').value}`)));
  await p.screenshot({ path: `${OUT}/edit-home.png` });
  await p.fill('#home .fields input >> nth=0', 'Menko Test'); ok((await p.textContent('#home h1')) === 'Menko Test', 'name follows typing');
  await p.fill('#home .fields input >> nth=0', 'Menko'); await p.fill('#home .fields input >> nth=1', '測試一句');
  await p.click('#home-about .acts .btn'); await p.waitForFunction(() => document.body.dataset.at === '#/about' && document.body.dataset.state === 'idle'); await p.waitForTimeout(700);
  const sw = await p.evaluate(() => [...document.querySelectorAll('.panel.is-open .switch')].map((l) => [l.textContent, l.querySelector('input').checked, l.querySelector('input').ariaLabel]));
  console.log(sw); ok(sw.length === 9 && sw[0][1] === false && sw[1][1] === false && sw.slice(2).every((x) => x[1]), 'one switch per section, first two off', sw);
  await p.screenshot({ path: `${OUT}/edit-about.png` });
  await p.locator('.panel.is-open .switch input').nth(1).check(); await p.locator('.panel.is-open .switch input').nth(2).uncheck();
  await p.click('#crumbs button'); await p.waitForFunction(() => document.body.classList.contains('is-home')); await p.waitForTimeout(500);
  const dt = await p.evaluate(() => [...document.querySelectorAll('#home dt')].map((e) => e.textContent)); console.log(dt); ok(dt.includes('學歷') && !dt.includes('會的語言'), 'switches change the home', dt);
  await p.click('#savebar [data-k=save]'); await p.waitForTimeout(800); const site = JSON.parse(sent.tree.find((f) => f.path.endsWith('site.json')).content);
  ok(site.tagline.zh === '測試一句' && !('home' in site.sections[1]) && site.sections[2].home === false && site.name === 'Menko', 'what would be saved', site.tagline);
  console.log('savebar:', await p.textContent('#savebar p'));
  await p.click('.tools #edit'); await p.waitForTimeout(400); ok((await p.textContent('#home .tagline')) === '測試一句', 'tagline shows after done');
  await p.click('#more'); await p.click('#lang'); await p.waitForTimeout(400); ok((await p.textContent('#home .tagline')) === "I'm 19 and a student.", 'English tagline'); ok(await p.isHidden('#drawer'), 'menu closes');
  ok(!log.length, 'no errors', log); console.log(bad, 'failed'); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
