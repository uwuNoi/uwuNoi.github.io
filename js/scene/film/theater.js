import { createCinema } from '../tour/cinema.js';
import { CUT } from './cut.js';
import { createMarch } from './march.js';
import { assemble } from './war/index.js';

export async function createTheater(renderer, post, { onTitle, onLoad, only } = {}) {
  const film = createMarch(renderer, { ...assemble(), shots: CUT }, only), cinema = createCinema(renderer, { samples: 4, fine: 1 }), titles = film.shots.flatMap((e) => (e.name ? [{ who: e.name, from: e.from + (e.card ?? 0.25), to: e.to - 0.12 }] : e.place ? [{ place: e.place, from: e.from + 0.1, to: e.from + 1.5 }] : [])); let T = 0, shown = null;
  try { await film.ready(onLoad); } catch (e) { film.dispose(); cinema.dispose(); throw e; }
  return {
    get T() { return T; }, set T(t) { T = t; const now = titles.find((e) => T >= e.from && T <= e.to) ?? null; if (now !== shown) onTitle?.(shown = now); }, end: film.end, film, titles, cut() { cinema.cut(); },
    draw(output, dt = 1 / 60) {
      const { width: w, height: h } = post.main, u = post.uniforms; cinema.resize(w, h); const g = film.update({ T, w, h, px: h / 2 }); if (g.cut) cinema.cut(); renderer.setRenderTarget(cinema.main); renderer.clear(); film.paint(); const shot = cinema.render(film.camera, { focus: g.focus, open: g.open, dt, dim: g.dim ?? 1, sun: g.sun, shine: g.shine });
      u.glow.value = g.glow; u.flash.value = g.flash; u.mono.value = 0; u.warp.value = g.warp; u.center.value.set(...g.center); u.shock.value.set(...g.shock); u.time.value = T; u.veil.value = 0; u.iris.value = 9; u.bars.value = g.bars; u.film.value = 0.45; post.render(shot, output);
    },
    close() { post.uniforms.film.value = post.uniforms.bars.value = 0; film.dispose(); cinema.dispose(); },
  };
}
