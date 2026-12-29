// node tests/unknown.cjs。直接走過兩種構圖與重播，檢查實際交給繪圖器的星球網格。
const assert = require('node:assert/strict');

(async () => {
  const { createUnknown, END } = await import('../js/scene/unknown.js');
  const settings = { stars: 6000, shards: 5, rocks: 400, swarm: 500, maps: '2k' };
  const scene = await createUnknown(settings, null, () => {});
  let crust;
  for (const tall of [false, true]) {
    for (const t of [2.1, 3.3, 4.15, 4.6, 5.4, 7.8, 9.2, 9.5, END]) {
      const fx = scene.update({ t, tall, depth: 1, time: t, px: 1, dt: 1 / 60 });
      const surfaces = [];
      scene.group.traverseVisible((o) => {
        if (o.geometry?.hasAttribute('mid') || o.geometry?.parameters?.radius === 1) surfaces.push(o);
      });
      assert.equal(surfaces.length, 1, `第 ${t} 秒只能出現一顆星球`);
      const [world] = surfaces;
      crust ??= world;
      assert.ok(world === crust, '從裂開到重組應沿用同一個表面');
      if (t < 4.6) assert.equal(world.material.uniforms.idle.value, 0, '重播應從原始角度開始');
      assert.ok(world.parent.position.lengthSq() === 0, '星球應在原處裂開、重組');
      const geo = world.geometry;
      assert.equal(geo.drawRange.count, t < 4.6 || t > 9.4 ? geo.userData.outer : Infinity);
      assert.ok([fx.flash, fx.dim, ...fx.shake, ...fx.shock].every(Number.isFinite));
    }
  }
  const centers = crust.geometry.getAttribute('mid');
  const domains = new Set();
  for (let i = 0; i < centers.count; i++) {
    domains.add([centers.getX(i), centers.getY(i), centers.getZ(i)].join(','));
  }
  assert.equal(domains.size, 41);
  scene.dispose();
  console.log('ok  同一顆星球在橫版與直版裂開、重組，保留 41 塊領地');
})();
