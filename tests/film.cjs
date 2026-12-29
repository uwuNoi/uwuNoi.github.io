// 用網站的實際播放器檢查人物字卡、轉向、播完與重播。PORT 可指向支援 Range 的靜態伺服器。
const { open } = require('./lib.cjs');
const assert = require('node:assert/strict');

(async () => {
  const { b, p, go, log } = await open(896, 560, { seen: true });
  try {
    p.setDefaultTimeout(120000);
    await go('#/q1/inside', false);
    const reel = p.locator('.reel[open].is-lit');
    await reel.waitFor();
    await reel.locator('.playback').evaluate(button => button.click());
    await p.waitForSelector('.reel.is-held');
    await p.waitForFunction(() => document.querySelectorAll('.beats i').length === 13);
    const scrub = reel.locator('input[type=range]');
    await scrub.fill('46.3');
    await p.waitForFunction(() => !document.querySelector('.reel video').seeking);
    const name = await reel.locator('.cast').getAttribute('aria-label');
    assert.ok(name);
    await reel.locator('.sound').click();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForFunction(() => {
      const v = document.querySelector('.reel video');
      return v.currentSrc.includes('film-tall') && !v.seeking && v.readyState > 1 && Math.abs(v.currentTime - 46.3) < .2;
    });
    assert.equal(await reel.locator('.cast').getAttribute('aria-label'), name);
    assert.ok(await reel.locator('video').evaluate(v => v.paused));
    await scrub.fill('88.5');
    await reel.locator('.playback').click();
    await p.waitForSelector('.reel[open]', { state: 'detached' });
    await p.locator('#atlas.is-free .ways').waitFor();
    await p.locator('.ways button').last().click();
    await reel.waitFor();
    await reel.locator('.leave').click();
    await p.waitForSelector('.reel[open]', { state: 'detached' });
    await p.locator('#atlas.is-free .ways').waitFor();
    assert.deepEqual(log, []);
    console.log('ok  進場影片、人物標記、拖曳、靜音、轉向、播完、重播與跳過');
  } finally { await b.close(); }
})();
