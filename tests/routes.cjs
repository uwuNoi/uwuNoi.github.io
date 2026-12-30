// Every way in, out and between, at the low tier, in real time.
// node routes.cjs [W H] [part]   parts: enter pairs history mind cold early calm keys turn (all if omitted)
// SEL is the entry on the home page for each place. Change it when the home page changes.
const { open, OUT, sleep } = require('./lib.cjs');
let bad = 0; const ok = (what, v, more = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', what, v && !process.env.V ? '' : more); };
const W = +process.argv[2] || 1280, H = +process.argv[3] || 800, only = process.argv[4];
const SEL = { '#/about': '#home-about .acts .btn', '#/projects': '#home-projects > .world', '#/projects/old-photo-style': '#home-projects .acts button', '#/contact': '#home-contact .acts .btn', '#/q1': '.q1', '#/q2': '.q2' };
const detail = '#/projects/old-photo-style', planet = '.mark[data-key="projects/old-photo-style"]';
const st = (p) => p.evaluate(() => { const s = __app.scene, h = document.getElementById('home'), c = getComputedStyle(h), m = document.getElementById('map');
  return { hash: location.hash.length < 3 ? '#/' : location.hash, view: document.body.dataset.view, state: document.body.dataset.state, mode: s?.mode, home: document.body.classList.contains('is-home'), pageSeen: c.visibility !== 'hidden' && +c.opacity > 0.99, pageGone: c.visibility === 'hidden' || +c.opacity < 0.01, inert: h.inert, mapInert: m.inert, depth: +s?.depth.toFixed(3), y: Math.round(scrollY), riding: s?.riding, trip: !!s?.trip, panel: document.querySelector('.panel.is-open')?.dataset.key ?? '', scrolls: document.documentElement.scrollHeight > innerHeight + 5, focus: document.activeElement?.className + '|' + (document.activeElement?.textContent ?? '').slice(0, 20), driven: h.classList.contains('is-driven'), cls: document.body.className }; });
const DEEP = { '#/': 0, '#/map': 0, '#/universe': 0, '#/about': 1, '#/projects': 1, '#/projects/old-photo-style': 2, '#/contact': 1, '#/q1': 1, '#/q2': 1, '#/amphoreus/inside': 2, '#/q1/inside': 2, '#/q1/inside/okhema': 3, '#/q1/inside/titans': 3, '#/q1/inside/journey': 3 };
const OLD = ['#/map', '#/universe'];                                          // the old star map is gone: its addresses lead home
const good = (s, asked) => { const hash = OLD.includes(asked) ? '#/' : asked; const home = hash === '#/'; return (s.hash === hash || s.hash === hash.replace('#/amphoreus', '#/q1')) && s.view === (home ? 'home' : 'map') && s.mode === (home ? 'home' : 'map') && s.home === home && !s.trip && !s.driven && s.inert === !home && (home ? s.pageSeen && s.scrolls : s.pageGone) && s.mapInert === home && Math.abs(s.depth - DEEP[hash]) < 0.05 && (home || !s.riding) && s.state === (hash === '#/q2' && /is-void|is-playing/.test(s.cls) ? 'flying' : 'idle'); };
const settle = async (p, hash, t = 70000) => { const t0 = Date.now(); let s; do { await sleep(200); await p.evaluate(() => { const f = document.querySelector('.reel[open]'); if (f) { f.querySelector('.leave').click(); globalThis.__films = (globalThis.__films ?? 0) + 1; } }); s = await st(p); } while (!good(s, hash) && Date.now() - t0 < t); await sleep(400); return st(p); };
const to = (p, hash) => p.evaluate((h) => { location.hash = h; }, hash);
const clean = (log) => log.filter((l) => !/parallel_shader/.test(l));
// how it went, not only where it ended: modes seen since the last call
const trace = (p) => p.evaluate(() => { const was = globalThis.__m; globalThis.__m = []; if (!was) { const f = () => { const s = __app.scene, k = s ? s.mode + (s.mode === 'map' && s.depth < 0.7 ? '-out' : '') : 'none'; if (__m.at(-1) !== k) __m.push(k); requestAnimationFrame(f); }; f(); } return was ?? []; });
const flown = (m) => m.includes('fly') && !m.includes('map-out');
const part = async (name, f) => { if (only && only !== name) return; console.log('--', name); await f(); };
(async () => {
  await part('enter', async () => { const { b, p, log, go } = await open(W, H, { seen: true }); await go('');
    for (const [hash, sel] of Object.entries(SEL)) {
      const y = await p.evaluate((s) => { document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }); return Math.round(scrollY); }, sel); await sleep(700);
      let ride = false; const t0 = Date.now(); await trace(p); await p.click(sel, { force: true }); while (Date.now() - t0 < 1500) { ride ||= (await st(p)).riding; await sleep(80); }
      if (hash === detail) {
        ok('entry opens the system', good(await settle(p, '#/projects'), '#/projects'));
        await p.click(planet);
      }
      let s = await settle(p, hash); ok(`enter ${hash} (${Date.now() - t0} ms)`, good(s, hash), JSON.stringify(s)); ok('  train only for ?', ride === (hash === '#/q1'), String(ride));
      let m = await trace(p); ok('  flew in', flown(m), m.join()); await p.goBack();
      if (hash === detail) {
        ok('back to selection', good(await settle(p, '#/projects'), '#/projects'));
        await p.goBack();
      }
      s = await settle(p, '#/'); m = await trace(p); ok('  flew back', flown(m), m.join()); ok(`back from ${hash}`, good(s, '#/') && Math.abs(s.y - y) < 3, y + JSON.stringify(s));
    }
    ok('no errors', !clean(log).length, clean(log).join('\n')); await b.close(); });
  await part('pairs', async () => { const { b, p, log, go } = await open(W, H, { seen: true }); await go(''); await sleep(2500);
    const all = ['#/about', '#/contact', '#/', '#/projects/old-photo-style', '#/', '#/map', '#/projects', '#/', '#/universe', '#/', '#/q1/inside', '#/', '#/q1', '#/q1/inside', '#/q1', '#/about', '#/q1/inside/okhema', '#/', '#/q1/inside/titans', '#/projects', '#/projects/old-photo-style', '#/universe', '#/q1', '#/', '#/amphoreus/inside', '#/map', '#/'];
    for (const [i, h] of all.entries()) { await trace(p); await to(p, h); const want = h; await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]:not(.reel), .film.is-open')) d.close?.(); }); const s = await settle(p, want); ok(`${all[i - 1] ?? 'start'} -> ${h}`, good(s, want), JSON.stringify(s)); const m = await trace(p), from = all[i - 1] ?? '#/'; const world = (x) => (OLD.includes(x) ? '' : x.split('/')[1].replace('amphoreus', 'q1')); if (world(from) !== world(h)) ok('  flew, only by way of the home page', flown(m), m.join()); }
    ok('no errors', !clean(log).length, clean(log).join('\n')); await b.close(); });
  await part('history', async () => { const { b, p, log, go } = await open(W, H, { seen: true }); await go(''); await sleep(2500);
    const line = ['#/', '#/about', '#/contact', '#/projects', '#/']; for (const h of line.slice(1)) { await to(p, h); await settle(p, h); }
    for (let i = line.length - 2; i >= 0; i--) { await p.goBack(); const s = await settle(p, line[i]); ok(`back to ${line[i]}`, good(s, line[i]), JSON.stringify(s)); }
    for (let i = 1; i < line.length; i++) { await p.goForward(); const s = await settle(p, line[i]); ok(`forward to ${line[i]}`, good(s, line[i]), JSON.stringify(s)); }
    ok('no errors', !clean(log).length, clean(log).join('\n')); await b.close(); });
  await part('mind', async () => { const { b, p, log, go } = await open(W, H, { seen: true }); await go(''); await sleep(3500);
    for (const h of ['#/about', '#/q1', '#/q2', '#/projects/old-photo-style']) for (const wait of [0, 150, 700, 1400, 2300]) { await to(p, h); await sleep(wait); await p.evaluate(() => history.back()); const s = await settle(p, '#/'); ok(`${h}, back after ${wait} ms`, good(s, '#/'), JSON.stringify(s)); }
    for (const [x, y] of [['#/about', '#/contact'], ['#/q1', '#/about'], ['#/q2', '#/q1'], ['#/contact', '#/map'], ['#/about', '#/q1/inside']]) for (const wait of [0, 500, 1500]) { await to(p, x); await sleep(wait); await to(p, y); let s = await settle(p, y); ok(`${x} then ${y} after ${wait} ms`, good(s, y), JSON.stringify(s)); await to(p, '#/'); s = await settle(p, '#/'); ok('  and home', good(s, '#/'), JSON.stringify(s)); }
    for (const wait of [300, 900, 1500]) { await to(p, '#/about'); await settle(p, '#/about'); await to(p, '#/'); await sleep(wait); await to(p, '#/about'); let s = await settle(p, '#/about'); ok(`on the way home, in again after ${wait} ms`, good(s, '#/about'), JSON.stringify(s)); await to(p, '#/'); await settle(p, '#/'); }
    await p.evaluate(() => { document.querySelector('#home-about .acts .btn').click(); document.querySelector('#home-contact .acts .btn').click(); }); let s = await settle(p, '#/contact'); ok('two buttons in one moment', good(s, '#/contact'), JSON.stringify(s));
    ok('no errors', !clean(log).length, clean(log).join('\n')); await b.close(); });
  await part('cold', async () => { for (const h of Object.keys(DEEP)) { const { b, p, log, go } = await open(W, H, { seen: true }); await go(h === '#/' ? '' : h, false); await p.waitForFunction(() => window.__app?.scene && !document.body.classList.contains('is-loading'), null, { timeout: 60000 });
      await sleep(1500); const film = await p.evaluate(() => !!document.querySelector('.reel[open]'));
      const want = h; let s = await settle(p, want); ok(`cold ${h}${film ? ' (film first)' : ''}`, good(s, want), JSON.stringify(s));
      if (h !== '#/') { await to(p, '#/'); s = await settle(p, '#/'); ok('  then home', good(s, '#/'), JSON.stringify(s)); } ok('  no errors', !clean(log).length, clean(log).join('\n')); await b.close(); } });
  await part('early', async () => { for (const h of ['#/about', '#/q1', '#/q2']) { const { b, p, log, go } = await open(W, H, { seen: true }); await go('', false); await p.waitForFunction((q) => window.__app?.scene && !document.body.classList.contains('is-loading') && document.querySelector(q), SEL[h], { timeout: 90000 }); await trace(p); await p.evaluate((q) => document.querySelector(q).click(), SEL[h]);
      let s = await settle(p, h); const m = await trace(p); ok(`clicked at once ${h}`, good(s, h), JSON.stringify(s)); ok('  flew in', flown(m), m.join()); ok('  no errors', !clean(log).length, clean(log).join('\n')); await b.close(); } });
  await part('calm', async () => { const { b, p, log, go } = await open(W, H, { reduced: true }); await go(''); await sleep(2500);
    for (const h of ['#/about', '#/', '#/projects/old-photo-style', '#/', '#/q1', '#/', '#/q2', '#/', '#/map', '#/contact', '#/', '#/universe', '#/', '#/q1/inside', '#/']) { const t0 = Date.now(); await to(p, h); let s; do { await sleep(20); s = await st(p); } while (!good(s, h) && Date.now() - t0 < 30000); ok(`calm ${h} (${Date.now() - t0} ms)`, good(s, h), JSON.stringify(s)); await sleep(300); }
    await to(p, '#/about'); await to(p, '#/contact'); await to(p, '#/'); let s = await settle(p, '#/'); ok('calm, three at once', good(s, '#/'), JSON.stringify(s));
    ok('no errors', !clean(log).length, clean(log).join('\n')); await b.close(); });
  await part('keys', async () => { const { b, p, log, go } = await open(W, H, { seen: true }); await go(''); await sleep(2500);
    for (const [hash, sel] of Object.entries(SEL)) { if (hash === '#/q2' || hash === '#/projects') continue; await p.focus(sel); await p.keyboard.press('Enter');
      if (hash === detail) {
        await settle(p, '#/projects'); await p.focus(planet); await p.keyboard.press('Enter');
      }
      let s = await settle(p, hash); ok(`Enter ${hash}: heading has focus`, good(s, hash) && await p.evaluate(() => document.activeElement?.tagName === 'H1'), JSON.stringify(s)); await p.keyboard.press('Escape'); s = await settle(p, hash === detail ? '#/projects' : '#/'); if (hash === detail) { ok('Escape: selection', good(s, '#/projects')); await p.keyboard.press('Escape'); s = await settle(p, '#/'); } ok('  Escape: home', good(s, '#/'), JSON.stringify(s)); ok('  focus is back on the used entry', await p.evaluate((q) => document.activeElement === document.querySelector(q), sel), s.focus); }
    await to(p, '#/about'); await settle(p, '#/about'); for (let i = 0; i < 2; i++) { await p.mouse.move(W * 0.4, H * 0.25); await p.mouse.wheel(0, 100); await sleep(60); } await sleep(150); let s = await st(p); console.log('     pulled a little:', s.trip, s.state, await p.evaluate(() => __app.scene.trip?.s)); s = await settle(p, '#/about'); ok('pulling a little springs back', good(s, '#/about'), JSON.stringify(s));
    for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 100); await sleep(50); } s = await settle(p, '#/'); ok('pulling out goes home', good(s, '#/'), JSON.stringify(s));
    ok('no errors', !clean(log).length, clean(log).join('\n')); await b.close(); });
  await part('turn', async () => { const { b, p, log, go } = await open(W, H, { seen: true }); await go(''); await sleep(2500);
    for (const h of ['#/about', '#/q1']) { await to(p, h); await sleep(900); await p.setViewportSize({ width: H, height: W }); let s = await settle(p, h); ok(`rotated on the way to ${h}`, good(s, h), JSON.stringify(s)); await sleep(500); await p.screenshot({ path: `${OUT}/turn-${h.slice(2)}.png` });
      await to(p, '#/'); await sleep(900); await p.setViewportSize({ width: W, height: H }); s = await settle(p, '#/'); ok('rotated on the way home', good(s, '#/'), JSON.stringify(s)); const box = await p.evaluate((w) => { const r = document.querySelector(`[data-world="${w}"]`).getBoundingClientRect(); return [r.top, r.bottom, innerHeight, document.documentElement.scrollWidth, innerWidth]; }, h.slice(2)); ok('  its box is on the screen', box[1] > 80 && box[0] < box[2] - 80 && box[3] <= box[4] + 1, JSON.stringify(box)); }
    await to(p, '#/about'); await sleep(800); await p.evaluate(() => document.getElementById('lang').click()); let s = await settle(p, '#/about'); ok('language on the way', good(s, '#/about') && /About/.test(await p.textContent('.panel.is-open h1')), JSON.stringify(s)); await to(p, '#/'); await sleep(700); await p.evaluate(() => document.getElementById('lang').click()); s = await settle(p, '#/'); ok('and on the way back', good(s, '#/'), JSON.stringify(s));
    ok('no errors', !clean(log).length, clean(log).join('\n')); await b.close(); });
  console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
