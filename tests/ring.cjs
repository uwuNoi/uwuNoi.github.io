// node tests/ring.cjs。檢查首頁進出與星環本身共用的時間軸。
const assert = require('node:assert/strict');

(async () => {
  const { createFlight } = await import('../js/scene/flight.js');
  const { createAmphoreus, RING_BURST, RING_MENDED, RING_END } = await import('../js/scene/amphoreus.js');
  const trip = createFlight(12);
  const ring = createAmphoreus({ ring: .2 });
  const step = (at, rest = false) => ring.update({ depth: 1, time: 0, dt: .05, px: 1, silhouette: true, at, rest });
  const space = ring.group.children.find(o => o.material?.uniforms.whole);
  const whole = () => space.material.uniforms.whole.value;
  trip.begin(['amphoreus'], 'ring', { clock: 0 });
  for (const s of [0, .25, .7, .8, .95, 1]) {
    trip.s = s;
    step(trip.at);
    assert.equal(ring.clock, 0, '飛近時不應提前觸發碎裂');
    assert.equal(whole(), 1);
  }
  step(RING_BURST + 1);
  assert.equal(whole(), 0);
  trip.begin(['amphoreus'], 'ring', { from: 1, clock: ring.clock });
  for (const s of [1, .8, .5, .2, 0]) {
    trip.s = s;
    assert.ok(trip.at >= ring.clock, '離開時沿原方向合攏');
    step(trip.at);
  }
  assert.equal(ring.clock, RING_END);
  assert.equal(whole(), 1);
  step(0);
  while (ring.clock < RING_MENDED) step();
  assert.equal(whole(), 1, '抵達後只碎一次，最後合攏');
  step(undefined, true);
  assert.equal(ring.clock, RING_END);
  assert.equal(whole(), 1, '減少動態時也應完整');
  ring.dispose();
  console.log('ok  翁法羅斯星環進場、碎裂、歸位、途中折返與減少動態');
})();
