// node projects.cjs [width height] — synthetic data only lives inside the test tab.
const { open, OUT } = require('./lib.cjs');
const assert = require('node:assert/strict');
const path = require('node:path');
async function check(w, h) {
  const { b, p, go, log } = await open(w, h, { seen: true, reduced: true });
  p.setDefaultTimeout(90000);
  await p.route('**/js/main.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + `
      globalThis.setCount = (count) => {
        const p = raw.projects[0];
        const projects = Array.from({length:count}, (_,i)=>i===0?p:{
          id:'example-'+i, title:{zh:'作品 '+(i+1),en:'Sample '+(i+1)},
          status:i%4===2?'building':'live',
          planet:{...p.planet,ring:i%5===3?'film':null}
        });
        show({...raw,projects}, true);
      };` });
  });
  const snap = (name) => p.screenshot({ path: path.join(process.env.PROJECT_OUT || OUT, w + '-' + name + '.jpg'), quality: 95 });
  const frames = () => p.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  try {
    await go('#/projects');
    for (const count of [1,3,8,20]) {
      await p.evaluate((n) => setCount(n), count);
      await p.waitForFunction((n) => document.querySelectorAll('.mark-planet.is-on').length === n, count);
      await frames();
      const index = p.locator('.project-index button'), planets = p.locator('.mark-planet.is-on');
      assert.equal(await index.count(), count);
      const data = await p.evaluate(() => [...document.querySelectorAll('.mark-planet.is-on')].map((item) => {
        const box = item.getBoundingClientRect(), x = box.x + box.width / 2, y = box.y + box.height / 2;
        return [item.dataset.key, Math.round(x), Math.round(y), document.elementFromPoint(x,y)?.closest('button') === item];
      }));
      console.log(w, count, data.filter((r) => r[3]).length, "visible");
      await snap('projects-' + count);
      assert.ok(data.every((r) => r[3]), 'planet hit targets must stay visible');
      assert.deepEqual(await index.evaluateAll((xs) => xs.map(x => x.dataset.work)), data.map((r) => r[0]));
      if (count > 1) assert.ok(await index.locator('small').count());
      await index.last().focus();
      assert.ok(await planets.last().evaluate((e) => e.matches('.is-hot')));
      await planets.first().focus();
      assert.ok(await index.first().evaluate((e) => e.matches('.is-hot')));
      if (count > 1 && count < 20) continue;
      await p.keyboard.press('Enter');
      await p.waitForSelector('.panel.is-open .work'); await frames();
      await p.evaluate(() => Promise.all([...document.querySelectorAll('.panel.is-open .compare img')].map((i) => i.decode())));
      await snap('project-' + count);
      const work = p.locator('.panel.is-open .work');
      assert.equal(await work.locator('.project-next').count(), count === 1 ? 0 : 1);
      assert.equal(await work.locator('.project-prev').count(), 0);
      assert.equal(await work.locator('.work-open a').getAttribute('target'), '_blank');
      await work.locator('.style button').last().click();
      assert.equal(await work.locator('.style small').textContent(), '2 / 12');
      if (count > 1) {
        await work.locator('.project-next').click();
        await p.waitForSelector('.panel.is-open[data-key="projects/example-1"]');
        await work.locator('.project-prev').click();
        await p.waitForSelector('.panel.is-open[data-key="projects/old-photo-style"]');
      }
      await p.keyboard.press('Escape');
      await p.waitForSelector('.project-index');
    }
    assert.deepEqual(log, []);
  } finally { await b.close(); }
}
(async () => {
  for (const size of process.argv[2] ? [[+process.argv[2],+process.argv[3]]] : [[1280,800],[390,844]]) await check(...size);
  if (!process.argv[2]) {
    const { b, p, go } = await open(390, 844, { seen: true, reduced: true, en: true, nogl: true });
    try {
      await go('#/projects');
      await p.locator('#home-projects .project-index button').first().click();
      await p.waitForSelector('#home-projects .job');
      assert.equal(await p.locator('.job h3').textContent(), '1960s Photos');
      assert.equal(await p.locator('.job .btn.solid').getAttribute('target'), '_blank');
      await p.locator('#home-projects .btn').first().click();
      await p.waitForSelector('#home-projects .project-index');
    } finally { await b.close(); }
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
