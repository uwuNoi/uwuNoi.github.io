import { t } from './i18n.js';

// 兩個剪輯都以原聲軌為時鐘。每一段分成靠近、停留、退回書頁三拍。
// 只在右頁已攤平時推近，保留角色的眼睛和原本的翻頁動畫。
const scenes = [
  [3.78, 4.92, 8.42, 9.26], [11.13, 11.92, 14.38, 15.12],
  [16.22, 17.19, 18.72, 19.45], [19.89, 20.56, 21.7, 22.08],
  [23.83, 24.87, 25.73, 26.28], [30.61, 31.65, 34.72, 35.18],
  [35.56, 36.18, 37.31, 37.94], [38.95, 42.3, 48.25, 49.04],
  [51.25, 52.41, 53.5, 53.98], [54.48, 55.08, 56.4, 57.06],
  [58.06, 58.74, 61.32, 61.9], [63.26, 64.06, 65.36, 65.87],
  [66.74, 68.72, 77.4, 78.56], [80.9, 81.8, 82.94, 83.58],
  [84.97, 86.06, 87.94, 88.56],
];
const ease = (a, b, x) => { const v = Math.max(0, Math.min(1, (x-a)/(b-a))); return v*v*(3-2*v); };
const windowAt = (time, a, b, c, d) => ease(a, b, time) * (1-ease(c, d, time));
const clock = (s) => Math.floor(s/60) + ':' + String(Math.floor(s%60)).padStart(2, '0');

export function createReelArt(h, root, { toggle, seek }) {
  const fx = h('canvas', { class: 'fireflies', 'aria-hidden': 'true' }), pen = fx.getContext('2d');
  const words = h('div', { class: 'overture', 'aria-hidden': 'true' }), compass = h('div', { class: 'firmament', 'aria-hidden': 'true' });
  const sky = h('div', { class: 'film-sky', 'aria-hidden': 'true' }, compass, words);
  const pause = h('button', { type: 'button', class: 'playback', onclick: toggle });
  const elapsed = h('span', { class: 'elapsed', 'aria-hidden': 'true' });
  const bar = h('input', { type: 'range', min: 0, max: 91, step: .1, value: 0, oninput: () => seek(bar.valueAsNumber) });
  const ticks = h('div', { class: 'beats', 'aria-hidden': 'true' });
  const controls = h('div', { class: 'playhead' }, pause, h('div', { class: 'scrub' }, ticks, bar), elapsed);
  root.append(sky, fx, controls);
  let last = -1, end = 0, lang = 'zh', art = null, stage = '', seen = null, until = 0;
  const wake = () => { until = performance.now()+2200; root.classList.remove('is-quiet'); };
  for (const key of ['pointermove','pointerdown','keydown','focusin']) root.addEventListener(key, wake);

  // 紙上火星沿同一條弧線往上升。座標由影片秒數決定，倒帶與暫停時不飄走。
  function draw(time, weight, color) {
    if (!pen) return;
    const w = fx.width, high = fx.height;
    pen.clearRect(0, 0, w, high);
    if (weight < .001) return;
    pen.fillStyle = color;
    for (let i = 1; i <= 68; i++) {
      const z = (i * .618034) % 1, age = (time*(.14+z*.18)+i*.4267)%1;
      const x = w * ((i%2 ? .06 : .94) + .39*Math.sin(i*73.8+age*.91));
      const y = high * (1-age*1.14+.06*Math.sin(i+time*2));
      const r = (1.2+z*z*3.6)*Math.min(w,high)/680;
      pen.globalAlpha = weight*Math.sin(age*Math.PI)*(.58+.38*Math.sin(time*4+i));
      pen.beginPath();
      pen.moveTo(x-r,y); pen.lineTo(x,y-r*1.9); pen.lineTo(x+r,y); pen.lineTo(x,y+r*1.9);
      pen.fill();
    }
  }
  const set = (key, value) => root.style.setProperty(key, value);
  function frame(film, time, cards, ink) {
    const hold = film.paused, duration = Number.isFinite(film.duration) ? film.duration : 91;
    if (last === -1) wake();
    root.classList.toggle('is-quiet', !hold && performance.now()>until);
    if (pause.dataset.state !== String(hold)) {
      pause.dataset.state = String(hold);
      pause.setAttribute('aria-label', t(lang, hold ? 'play' : 'pause'));
    }
    if (time === last && ink === art && cards === seen && end === duration) return;
    last = time;
    if (seen !== cards || end !== duration) {
      end = duration;
      bar.max = end; seen = cards;
      ticks.replaceChildren(...(cards ?? []).map(c => {
        const tick = h('i', {}); tick.style.left = (100*c.from/end)+'%'; return tick;
      }));
    }
    const pct = 100*time/end;
    bar.value = time;
    set('--played', pct.toFixed(3)+'%');
    const text = clock(time)+' / '+clock(end);
    if (elapsed.textContent !== text) { elapsed.textContent = text; bar.setAttribute('aria-valuetext', text); }
    if (art !== ink) { art = ink; if (art) compass.replaceChildren(art.seal()); }
    const scene = scenes.find(([a,,,d]) => time>=a && time<=d);
    const focus = scene ? windowAt(time,...scene) : 0;
    const tall = innerWidth < innerHeight;
    // 直版原片的上下還有書框，保留左右人物；極寬與平板則依實際可見比例調整推近幅度。
    const scale = 1 + focus*(tall ? .195 : .155)*(root.classList.contains('is-full') ? 1 : .68);
    set('--push',scale.toFixed(4));
    const start = 1-ease(1.78,2.58,time), finish = ease(88.25,89.25,time);
    const seal = Math.max(start,finish);
    const next = time > 88 ? 'end' : 'start';
    if (stage !== next) {
      stage = next;
      words.replaceChildren(h('span',{},t(lang,stage === 'start' ? 'amphoreus' : 'bookFor')),
        stage === 'start' ? h('strong',{},t(lang,'book')) : '');
    }
    sky.style.opacity = seal.toFixed(3);
    if (seal) compass.style.transform = 'translate(-50%,-50%) rotate('+(time*3)+'deg) scale('+(1.22-.22*seal)+')';
    const card = cards?.find(c => time>=c.from-.35 && time<c.to+.45);
    const spark = card ? windowAt(time,card.from-.35,card.from+.18,card.to-.12,card.to+.45) : 0;
    const hue = card && art ? art.tone(card.who)[2] : '#ffda99';
    if (root.style.getPropertyValue('--fire') !== hue) set('--fire',hue);
    set('--bloom',spark.toFixed(3));
    set('--curtain',Math.max(1-ease(0,.7,time),ease(89.6,90.88,time)).toFixed(3));
    draw(time, Math.max(spark,seal), hue);
  }
  return {
    frame, wake,
    reset() { last = -1; stage = ''; pause.dataset.state = ''; set('--curtain',1); },
    fit() {
      const k = Math.min(1.5, 1440/Math.max(innerWidth,innerHeight));
      fx.width = innerWidth*k; fx.height = innerHeight*k; last = -1;
    },
    render(next) { lang = next; stage = ''; last = -1; pause.dataset.state = ''; bar.setAttribute('aria-label', t(lang,'filmLabel')); },
  };
}
