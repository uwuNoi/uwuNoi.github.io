import { createChart } from './chart.js';
import { hourOf, ORDER, spotOf } from './names.js';

export function createAtlas(renderer, tier, post, { still = false, arm, onPlace } = {}) {
  const chart = createChart(renderer, tier); let place = null, want = null, armed = false;
  const tell = () => onPlace?.({ place, want, hour: chart.hour }), face = (name, quick) => { if (hourOf(name) >= 0) chart.turn(hourOf(name), quick); }, land = () => { place = want; tell(); };
  return {
    ready: chart.warmUp(), get place() { return place; }, get want() { return want; }, get settled() { return !want || !!place; },
    select(name) {
      if (!ORDER.includes(name) || name === want) return; want = name;
      if (place) { place = name; face(name, true); chart.last = spotOf(name); tell(); return; }
      face(name); chart.warm(spotOf(name)); chart.dive(spotOf(name)); armed = false; tell(); Promise.resolve(arm?.(name)).catch(() => {}).then(() => { if (want === name) armed = true; });
    },
    hint(name) { if (want) return; chart.warm(name && spotOf(name)); if (name) Promise.resolve(arm?.(name)).catch(() => {}); },
    turn(on) { if (want) return; chart.turn(on); tell(); },
    back() { if (!want) return false; if (place) { chart.last = spotOf(place); chart.surface(still ? 0 : 1); } else chart.dive(null); place = want = null; chart.warm(null); tell(); return true; },
    leave() { if (!want) return; place = want = null; chart.surface(0); chart.warm(null); tell(); },
    zoomBy: (d, x, y, w, h) => !!want || chart.zoomBy(d, w ? chart.at(x, y, w, h) : null),
    step(x, y, w, h) { if (want || !w) return; const [spot, far] = chart.under(x, y, w, h); if (far <= 2.2) this.select(ORDER.find((n) => spotOf(n) === spot && (hourOf(n) < 0 || hourOf(n) === chart.hour))); },
    fresh() { chart.surface(0); chart.born(still ? 12 : 0); }, labels: (w, h) => chart.labels(w, h),
    draw(output, { dt, w, h, clock, yaw, pitch, flash, foot }) { if (want && !place && armed && (still || chart.deep >= 0.985)) land(); const shot = chart.draw({ dt, w, h, clock, yaw, pitch, still, foot }), u = post.uniforms; chart.grade(u, clock); u.flash.value = flash; post.render(shot, output); u.film.value = 0; },
    dispose: () => chart.dispose(),
  };
}
