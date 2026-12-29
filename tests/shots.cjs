// Pictures of every screen. node shots.cjs <desktop|phone> [zh|en] [quality] [home]   (home: only the home page)   ->   tests/out/<size>-<lang>-<name>.jpg
const { open, OUT, sleep } = require('./lib.cjs');
const phone = process.argv[2] === 'phone', lang = process.argv[3] ?? 'zh', q = process.argv[4] ?? 'phone', homeOnly = process.argv[5] === 'home';
(async () => {
  const { b, p, log, go } = await open(phone ? 390 : 1280, phone ? 844 : 800, { q, seen: true, en: lang === 'en' });
  const shot = (name) => p.screenshot({ path: `${OUT}/${phone ? 'phone' : 'desktop'}-${lang}-${name}.jpg`, quality: 88, type: 'jpeg', timeout: 60000 });
  await go(''); await sleep(5000); await shot('home-1-top');
  for (const [i, id] of ['home-about', 'home-projects', 'home-contact', 'home-beyond'].entries()) {
    if (!await p.evaluate((x) => { const e = document.getElementById(x); e?.scrollIntoView({ behavior: 'instant', block: 'start' }); return !!e; }, id)) continue;
    await sleep(4000); await shot(`home-${i + 2}-${id.slice(5)}`);
  }
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await sleep(800); await p.click('#more'); await sleep(1500); await shot('menu'); await p.click('#more');
  // each place is reached from home, the way a visitor does it
  for (const [name, hash] of homeOnly ? [] : [['about', '#/about'], ['projects', '#/projects'], ['project', '#/projects/old-photo-style'], ['contact', '#/contact'], ['map', '#/map']]) {
    await p.evaluate(() => { location.hash = '#/'; }); await p.waitForFunction(() => document.body.classList.contains('is-home') && !__app.scene.trip, null, { timeout: 120000 }); await sleep(1500);
    await p.evaluate((h) => { location.hash = h; }, hash);
    await p.waitForFunction((h) => location.hash === h && document.body.dataset.state === 'idle' && !__app.scene.trip, hash, { timeout: 120000 });
    // idle says the trip was accepted, not that the camera has come to rest: wait until the picture stops moving
    for (let was = NaN, still = 0; still < 6;) { const d = await p.evaluate(() => __app.scene.depth); still = Math.abs(d - was) < 1e-4 ? still + 1 : 0; was = d; await sleep(500); }
    await sleep(5000); await shot(`place-${name}`);
  }
  console.log(log.length ? log : 'no errors'); await b.close(); process.exit(log.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
