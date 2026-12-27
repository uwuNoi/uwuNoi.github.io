import { compileFull } from '../glsl.js';
import { createCinema } from './cinema.js';
import { createMarch } from './march.js';
import { assemble } from './war/index.js';

const { min, exp } = Math;
export async function createTheater(renderer, tier, post, { onTitle, onLoad, maps } = {}) {
  const reel = assemble(maps), film = createMarch(renderer, tier, reel), cinema = createCinema(renderer, { samples: tier.msaa, fine: tier.ring }), titles = reel.titles.map((e) => ({ who: e.who, place: e.place, from: film.time.film(e.a), to: film.time.film(e.to) })); let T = 0, haste = 0, shown = null, step = 0;
  try { await Promise.all([film.ready(onLoad), renderer.extensions.has('KHR_parallel_shader_compile') ? compileFull(renderer, cinema.materials) : null]); } catch (e) { film.dispose(); cinema.dispose(); throw e; }
  return {
    get T() { return T; }, set T(t) { T = t; cinema.cut(); }, end: film.end, film,
    hurry() { haste = 1; }, play() { film.natural = true; },
    step(dt) { haste *= exp(-dt * 1.4); step = dt * (1 + 1.8 * haste); T = min(film.end, T + step); const now = titles.find((e) => T >= e.from && T <= e.to) ?? null; if (now !== shown) onTitle?.(shown = now); return T >= film.end; },
    draw(output, dt = step) {
      const { width: w, height: h } = post.main, u = post.uniforms; cinema.resize(w, h); const g = film.update({ T, w, h, px: h / 2 }); renderer.setRenderTarget(cinema.main); renderer.clear(); film.paint(); const shot = cinema.render(film.camera, { focus: g.focus, dt, dim: g.dim ?? 1, sun: g.sun, shine: g.shine });
      u.glow.value = g.glow; u.flash.value = g.flash; u.mono.value = 0; u.warp.value = g.warp; u.center.value.set(...g.center); u.shock.value.set(...g.shock); u.time.value = T; u.veil.value = 0; u.iris.value = 9; u.bars.value = g.bars; u.film.value = 0.45; post.render(shot, output);
    },
    close() { if (shown) onTitle?.(shown = null); post.uniforms.film.value = post.uniforms.bars.value = 0; film.dispose(); cinema.dispose(); },
  };
}
