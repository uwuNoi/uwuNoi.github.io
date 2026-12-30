// PORT 指向支援 HTTP Range 的靜態站。使用影片內建的時間軸定位，網站維持原本的操作。
const { open } = require('./lib.cjs');
const assert = require('node:assert/strict');

(async () => {
  const { b, p, go, log } = await open(896, 560, { seen: true });
  try {
    p.setDefaultTimeout(120000);
    await go('#/q1/inside', false);
    const reel = p.locator('.reel[open].is-lit');
    const video = reel.locator('video');
    await reel.waitFor();
    await p.waitForFunction(() => document.querySelector('.reel video').currentTime > .6);
    await video.evaluate(v => v.click());
    await p.waitForSelector('.reel.is-held');
    const checkSource = async (shape) => {
      const state = await video.evaluate(v => {
        const style = getComputedStyle(v);
        return [v.currentSrc.split('/').pop().split('.')[0], style.scale, style.filter, v.defaultPlaybackRate, v.playbackRate];
      });
      assert.deepEqual(state, ['film-' + shape, 'none', 'none', 1, 1]);
      assert.equal(await reel.locator('canvas, .overture, .playhead').count(), 0);
    };
    await checkSource('wide');
    await video.evaluate(v => { v.currentTime = 46.3; });
    await p.waitForFunction(() => {
      const v = document.querySelector('.reel video');
      return !v.seeking && document.querySelector('.cast').getAttribute('aria-label')?.includes('白厄');
    });
    const name = await reel.locator('.cast').getAttribute('aria-label');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForFunction(() => {
      const v = document.querySelector('.reel video');
      return v.currentSrc.includes('film-tall') && !v.seeking && v.readyState > 1 && Math.abs(v.currentTime - 46.3) < .2;
    });
    await checkSource('tall');
    assert.equal(await reel.locator('.cast').getAttribute('aria-label'), name);
    assert.ok(await video.evaluate(v => v.paused));
    const muted = await video.evaluate(v => v.muted);
    await reel.locator('.sound').click();
    assert.equal(await video.evaluate(v => v.muted), !muted);
    await video.evaluate(v => { v.currentTime = v.duration - 2; });
    await p.waitForSelector('.reel[open]', { state: 'detached' });
    await p.locator('#atlas.is-free .ways').waitFor();
    await p.locator('.ways button').last().click();
    await reel.waitFor();
    await reel.locator('.leave').click();
    await p.waitForSelector('.reel[open]', { state: 'detached' });
    await p.locator('#atlas.is-free .ways').waitFor();
    assert.deepEqual(log, []);
    console.log('ok  原片橫直版、原速、字卡、暫停、轉向、聲音、播完、重播與跳過');
  } finally { await b.close(); }
})();
