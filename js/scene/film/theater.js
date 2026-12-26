import { createMarch } from './march.js';
import { assemble } from './war/index.js';

const { min, exp } = Math;
export async function createTheater(renderer, tier, post, onTitle) {
  const reel = assemble(), film = createMarch(renderer, tier, reel), titles = reel.titles.map((e) => ({ who: e.who, place: e.place, from: film.time.film(e.a), to: film.time.film(e.to) })); let T = 0, haste = 0, shown = null;
  try { await film.cue(0); } catch (e) { film.dispose(); throw e; }
  return {
    get T() { return T; }, set T(t) { T = t; }, end: film.end, film,
    hurry() { haste = 1; },
    step(dt) { haste *= exp(-dt * 1.4); if (film.playable(T)) T = min(film.end, T + dt * (1 + 1.8 * haste)); film.cue(T).catch((e) => { console.warn('動畫沒有載入', e); T = film.end; }); const now = titles.find((e) => T >= e.from && T <= e.to) ?? null; if (now !== shown) onTitle(shown = now); return T >= film.end; },
    draw(output) {
      if (!film.playable(0) && T === 0) return; const { width: w, height: h } = post.main, g = film.update({ T, w, h, px: h / 2 }), u = post.uniforms; renderer.setRenderTarget(post.main); renderer.clear(); renderer.render(film.scene, film.camera);
      u.glow.value = g.glow; u.flash.value = g.flash; u.mono.value = g.mono; u.warp.value = g.warp; u.center.value.set(...g.center); u.shock.value.set(...g.shock); u.time.value = T; u.veil.value = 0; u.iris.value = 9; post.render(post.main, output);
    },
    close() { if (shown) onTitle(shown = null); post.uniforms.mono.value = 0; film.dispose(); },
  };
}
