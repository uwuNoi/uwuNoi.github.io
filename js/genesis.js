// 載入時的黑畫面：正中央一顆星。位置和 js/scene/homeview.js 開場方向的那顆亮星一樣，
// 所以真的星空出現時，看起來就是同一顆星。它越來越亮的程度就是載入的進度。
const tick = typeof requestAnimationFrame === 'undefined' ? (f) => setTimeout(() => f(performance.now()), 16) : (f) => requestAnimationFrame(f);

export function createGenesis(canvas, { width, height, ratio, still, done }) {
  const g = canvas.getContext('2d', { alpha: false });
  let w, h, k, t = 0, last = 0, load = 0, shine = 0, out = 0, ending = false, over = false;
  const size = ([nw, nh, r]) => { w = nw; h = nh; k = r; canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); };
  size([width, height, ratio]);

  function draw() {
    const x = w / 2 - 0.0064 * h, y = h * 0.463, a = shine * (1 - out) * (still ? 1 : 0.94 + 0.06 * Math.sin(t * 2.2) * Math.sin(t * 5.9 + 1));
    g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    if (a <= 0) return;
    // 載入弧線與中央的星一起消退，進度由實際資源決定。
    const radius = Math.min(72, w * .105, h * .085);
    g.globalAlpha = a; g.lineWidth = 1; g.strokeStyle = 'rgb(179 210 255 / .32)';
    g.beginPath(); g.setLineDash([1, 4]); g.arc(x, y, radius, 0, 2*Math.PI); g.stroke();
    g.setLineDash([]); g.strokeStyle = 'rgb(255 218 156 / .88)';
    g.beginPath(); g.arc(x, y, radius, -Math.PI/2, Math.PI*(2*load-.5)); g.stroke();
    const spot = (r, stops) => { const f = g.createRadialGradient(x, y, 0, x, y, r); for (const [at, c] of stops) f.addColorStop(at, c); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); };
    g.globalAlpha = Math.min(1, a * (0.35 + 0.65 * load)); spot(26, [[0, 'rgb(226 234 255 / .2)'], [0.18, 'rgb(214 226 255 / .07)'], [0.5, 'rgb(206 220 255 / .018)'], [1, 'rgb(200 215 255 / 0)']]);
    g.globalAlpha = Math.min(1, a); spot(2.6 + 0.9 * load, [[0, '#fff'], [0.35, 'rgb(244 247 255 / .9)'], [0.7, 'rgb(224 233 255 / .22)'], [1, 'rgb(220 230 255 / 0)']]);
  }
  let goal = 0;
  function frame(now) {
    if (over) return;
    const dt = Math.min(0.05, Math.max(0, (now - (last || now)) / 1000)); last = now; t += dt;
    shine = still ? 1 : Math.min(1, shine + dt / 0.5); load += (goal - load) * (1 - Math.exp(-dt * 3));
    if (ending) { out = Math.min(1, out + dt / 0.35); if (out === 1) { over = true; draw(); done(); return; } }
    draw(); tick(frame);
  }
  tick(frame);
  return { size, progress: (v) => { goal = v; }, finish: () => { ending = true; }, stop: () => { over = true; } };
}
