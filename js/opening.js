import { createGenesis } from './genesis.js';

export function startOpening(canvas, { still }) {
  let run = null, worker = null, finished;
  const waiting = [], done = new Promise((r) => { finished = r; });
  const room = () => [innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)];
  const send = (...m) => { if (run) run(m); else waiting.push(m); };
  const use = (f) => { run = f; waiting.splice(0).forEach(f); };
  const setup = () => { const [width, height, ratio] = room(); return { width, height, ratio, still }; };
  const local = () => { if (run) return; worker?.terminate(); const show = createGenesis(canvas, { ...setup(), done: finished }); use(([n, v]) => show[n](v)); };
  // 另開一條線畫，主程式忙著載入時那顆星還是會閃
  try {
    if (!canvas.transferControlToOffscreen) throw new Error('不支援');
    worker = new Worker(new URL('./genesis.worker.js', import.meta.url), { type: 'module' });
    worker.onerror = local;
    worker.onmessage = ({ data }) => {
      if (data === 'done') finished();
      if (data !== 'ready' || run) return;
      const off = canvas.transferControlToOffscreen();
      worker.postMessage(['start', { ...setup(), canvas: off }], [off]);
      use((m) => worker.postMessage(m));
    };
    setTimeout(local, 1500);
  } catch { local(); }
  const onResize = () => send('size', room());
  addEventListener('resize', onResize);
  let shut = false;
  return {
    progress: (v) => send('progress', v),
    async finish() { send('finish'); await Promise.race([done, new Promise((r) => setTimeout(r, 1500))]); },
    // 等黑幕淡掉以後才停，星星不會突然不見
    close() { if (shut) return; shut = true; removeEventListener('resize', onResize); setTimeout(() => { send('stop'); worker?.terminate(); }, 1200); },
  };
}
