// 首頁和一個地方之間的飛行：一個鏡頭到底，不切、不暗、不閃。
// 首頁那個世界和「地方」裡的世界是同一個物件，差別只在鏡頭站的位置、世界的大小、中心落在畫面哪裡。
// 所以飛行就是從一組數字走到另一組：兩頭的數字每一格都重新問（首頁問 homeview.stance，地方問 scene.draw），
// s 是 0 的時候跟首頁一模一樣、是 1 的時候跟那個地方一模一樣，接起來不會跳。中途改變主意就從現在的位置和速度折返。
import { createSwarm } from './galaxy.js';
import { smooth } from './glsl.js';
import { RING_END } from './amphoreus.js';
import { clamp } from './zoom.js';

const DEG = 180 / Math.PI, mix = (a, b, t) => a + (b - a) * t, S = Math.sin, PI = Math.PI;
// close：半路貼近多少（自然對數）；swing、lift：繞著它轉多少；roll：機身傾斜；bow：走的路彎多少
const ARC = {
  about: { close: 0.36, swing: 0, lift: 0.12, roll: 0.17, bow: 0.12 },
  projects: { close: 0.46, swing: -0.8, lift: -0.2, roll: 0.17, bow: 0.12 },
  planet: { close: 0, swing: -0.45, lift: 0.1, roll: 0.17, bow: 0.05 },
  contact: { close: 0.44, swing: 0.75, lift: 0.14, roll: 0.17, bow: 0.12 },
  amphoreus: { close: 0.1, swing: 0.5, lift: 0.1, roll: 0.12, bow: 0.06 },
  unknown: { close: 0.12, swing: 0.6, lift: 0.1, roll: 0.15, bow: 0.08 },
  dark: { close: 0, swing: 0.3, lift: 0.08, roll: 0.1, bow: 0.05 },
};
const TIME = { in: 2.45, out: 2.3, ring: 3, dark: 2.6 };
const FAR = 9, NEAR = 230;                                                    // 近處星星的大小從多少放大到多少：它們是真的在空間裡，所以靠近時往兩旁散開

export function createFlight(count) {
  const near = createSwarm(count, 23); near.visible = false;
  near.material.vertexShader = near.material.vertexShader.replace(/\}\s*$/, 'gl_Position.z = gl_Position.w*.9999; }');   // 星星永遠在世界後面，不會有一顆星飄在行星前面
  let seg = null, side = 1, round = 0;

  const trip = {
    near, on: false, path: [], world: '', kind: 'plain', s: 0, v: 0, to: 0, lit: 1, hold: 0, text: 0, clock: 0, train: false, lean: false, rate: 1,
    sky: { yaw: 0, pitch: 0, roll: 0, fov: 1 }, shift: [0, 0], main: null,
    get depth() { return this.path.length; },
    // 星空交棒：首頁的銀河退下去，那個地方原本的天空上來（兩個都跟著鏡頭轉）
    get night() { return this.kind === 'dark' ? 1 : 1 - smooth(0.26, 0.74, this.s); },
    get there() { return this.kind === 'dark' ? 0 : smooth(0.3, 0.86, this.s); },

    // kind：plain 是亮著的三個；ring 飛到時點亮；dark 是第一次去 ???，一路飛進它的暗面；dawn 是已經看過，暗面轉到天亮
    begin(path, kind, { from = 0, clock = RING_END, hold = 0 } = {}) {
      Object.assign(this, { on: true, path, world: path[0], kind, s: from, v: 0, to: from, lit: from, hold, text: from ? 0 : 1, clock, lean: false, rate: 1 });
      seg = null; round = null;
    },
    turn(to) {
      if (seg && this.to === to && !this.lean) return;
      this.to = to; this.lean = false; this.rate = 1; const far = Math.abs(to - this.s), full = to ? TIME[this.kind] ?? TIME.in : TIME.out;
      seg = { s: this.s, v: this.v, to, t: 0, T: full * clamp(Math.sqrt(far), 0.42, 1), p: Math.abs(this.v) > 0.02 ? 1 : 1.34 };
    },
    // 還沒決定要走，只是往外拉了一點：順著同一條路退一小段，放手就回去
    pull(v) { this.lean = true; this.to = 1; seg = { rest: 1 - 0.16 * v }; },
    done() { this.on = this.lean = false; near.visible = false; seg = null; this.v = 0; },
    // 第一次去 ???：畫面已經全黑，最後那一小段看不見，不用等它走完
    get landed() { return this.on && !this.lean && (this.s === this.to || this.kind === 'dark' && this.to === 1 && this.s > 0.985) && (this.kind === 'plain' || this.kind === 'dark' || this.lit === this.to); },
    get resting() { return this.lean && seg.rest === 1 && this.s > 0.9995; },

    step(dt, { homeward, ready }) {
      if (this.hold > 0) { this.hold -= dt; return; }
      const was = this.s;
      if (this.lean) this.s += (seg.rest - this.s) * (1 - Math.exp(-dt * 9));
      else if (seg) {
        seg.t = Math.min(seg.T, seg.t + dt * this.rate);
        const x = 1 - (1 - seg.t / seg.T) ** seg.p, d = seg.to - seg.s, v = seg.v * seg.T / seg.p;
        this.s = x === 1 ? seg.to : clamp(seg.s + v * x + (10 * d - 6 * v) * x ** 3 + (8 * v - 15 * d) * x ** 4 + (6 * d - 3 * v) * x ** 5);
      }
      if (dt > 0) this.v = (this.s - was) / dt;
      const up = this.to === 1 && !this.lean && ready && this.s > (this.kind === 'ring' ? 0.8 : 0.42);
      if (this.kind === 'ring' || this.kind === 'dawn') { if (up) this.lit = Math.min(1, this.lit + dt / 0.9); else if (!this.to) this.lit = Math.max(0, this.lit - dt / 0.8); }
      const words = this.to === 1 || homeward ? 1 - smooth(0.004, 0.1, this.s) : 0; this.text += clamp(words - this.text, -dt / 0.14, dt / 0.14);
    },

    // a 是首頁上的樣子，b 是那個地方的樣子：{ yaw, pitch, dist, k, x, y }
    pose(a, b, h) {
      const s = this.s, arc = ARC[this.kind === 'dark' ? 'dark' : this.path.length > 1 ? 'planet' : this.world], hump = S(PI * s) ** 2, early = S(PI * s ** 0.8) ** 2;
      if (round === null) { round = Math.round((b.yaw - a.yaw) / (2 * PI)) * 2 * PI; side = b.x < a.x ? 1 : -1; }
      const yaw1 = b.yaw - round, dist = mix(a.dist, b.dist, s) * (1 - 0.22 * hump);
      const size = mix(Math.log(a.k / a.dist), Math.log(b.k / b.dist), s) + arc.close * early;
      const yaw = mix(a.yaw, yaw1, s) + arc.swing * side * hump, pitch = clamp(mix(a.pitch, b.pitch, s) + arc.lift * hump, -1.4, 1.4), roll = arc.roll * side * early;
      const dx = b.x - a.x, dy = b.y - a.y, way = clamp(300 / Math.hypot(dx, dy, 1));
      const off = clamp((Math.max(-a.y, a.y - h) / h) * 1.6), go = 1 - (1 - s) ** (1 + 1.6 * off);   // 起點在畫面外（手機上捲過頭的時候）：位置先走，路上才不會空空的
      const x = a.x + dx * go - dy * arc.bow * hump * way, y = a.y + dy * go + dx * arc.bow * hump * way;
      this.shift = [0, 0];
      const pan = (v, most) => most * Math.tanh(v / most);
      this.sky.yaw = pan(-(yaw - a.yaw) * DEG * 0.4 - ((x - a.x) / h) * 26, 60); this.sky.pitch = pan(-(pitch - a.pitch) * DEG * 0.3 + ((y - a.y) / h) * 26, 16);
      this.sky.roll = roll * DEG; this.sky.fov = 1 + 0.14 * hump - 0.1 * s;
      return { k: Math.exp(size) * dist, dist, yaw, pitch, roll, x, y, back: yaw - yaw1 };
    },

    // 近處的星星：一顆顆的點，跟世界在同一個空間裡，所以會跟著鏡頭轉、從旁邊過去
    stars(at, back, px) {
      const s = this.s; near.visible = s > 0.01 && s < 0.99; if (!near.visible) return;
      near.scale.setScalar(FAR * (NEAR / FAR) ** s); near.position.set(...at); near.rotation.y = back * 0.5;
      const u = near.material.uniforms; u.uPx.value = px; u.uFade.value = 1.15 * smooth(0.01, 0.16, s) * (1 - smooth(this.kind === 'dark' ? 0.9 : 0.72, 0.99, s));
    },

    // 環的碎片：首頁上是散開的，飛過去的路上一片片倒著飛回來拼成完整的環，到了就從頭播原本的那段動畫
    get at() { const { s, clock: c } = this, burst = 4.1; return c >= burst ? mix(RING_END, c, smooth(0.1, 0.95, s)) : s < 0.78 ? mix(RING_END, burst + 0.01, 1 - (1 - smooth(0.06, 0.78, s)) ** 1.6) : mix(burst, c, smooth(0.78, 0.96, s)); },
  };
  return trip;
}
