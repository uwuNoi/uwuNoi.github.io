import * as THREE from '../../../vendor/three/three.min.js';

export const SHEET = { stone: 0, marble: 1, rock: 2, bark: 3, wood: 4, soil: 5, turf: 6, metal: 7, frieze: 8, key: 9, panel: 10, tile: 11 };
const LAYERS = 12, from = (name) => new URL(`../../../images/${name}.webp`, import.meta.url).href;
const plain = new THREE.DataArrayTexture(new Uint8Array(LAYERS * 4).fill(128), 1, 1, LAYERS), leafy = new THREE.DataTexture(new Uint8Array([150, 0, 128, 255]), 1, 1), clear = new THREE.DataTexture(new Uint8Array(4), 1, 1); plain.needsUpdate = leafy.needsUpdate = clear.needsUpdate = true;
export const PAPER = { sheet: { value: plain }, leafs: { value: leafy } }, SKY = { clouds: { value: clear } };
const picture = async (name) => { const im = new Image(); im.src = from(name); await im.decode(); return im; };
let ready = null;
export const paper = (size) => (ready ??= Promise.all([sheets(size), leaves(size), clouds(size)]).catch((e) => { ready = null; console.warn('翁法羅斯：貼圖沒有載入', e); }));

async function sheets(S) {
  const im = await picture('paper'), c = document.createElement('canvas'), W = S * 4; c.width = W; c.height = S * 6; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, W, S * 6); const out = new Uint8Array(S * S * 4 * LAYERS), push = 2.6 * (S / 512);
  for (let k = 0; k < LAYERS; k++) {
    const d = x.getImageData((k % 2) * 2 * S, (k >> 1) * S, 2 * S, S).data, o = k * S * S * 4, H = (i, j) => d[(j * 2 * S + S + i) * 4];
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const y = S - 1 - j, q = o + (j * S + i) * 4, u = (H((i + S - 1) % S, y) - H((i + 1) % S, y)) * push, v = (H(i, (y + 1) % S) - H(i, (y + S - 1) % S)) * push; out[q] = d[(y * 2 * S + i) * 4]; out[q + 1] = H(i, y); out[q + 2] = Math.max(0, Math.min(255, 128 + u)); out[q + 3] = Math.max(0, Math.min(255, 128 + v)); }
    await new Promise((r) => setTimeout(r));
  }
  const t = new THREE.DataArrayTexture(out, S, S, LAYERS); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = S > 256 ? 8 : 4; t.needsUpdate = true; PAPER.sheet.value = t;
}
async function leaves(S) {
  let im = await picture('leaf'); if (S < 512) { const c = document.createElement('canvas'); c.width = im.width / 2; c.height = im.height / 2; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); im = c; }
  const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; PAPER.leafs.value = t;
}
async function clouds(S) {
  const im = await picture('cloud'), W = S * 4, H = S, c = document.createElement('canvas'); c.width = W; c.height = H * 3; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, W, H * 3); const d = x.getImageData(0, 0, W, H * 3).data, out = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = ((H - 1 - j) * W + i) * 4, o = (j * W + i) * 4; out[o] = d[q]; out[o + 1] = d[q + W * H * 4]; out[o + 2] = d[q + W * H * 8]; out[o + 3] = 255; }
  const t = new THREE.DataTexture(out, W, H); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; SKY.clouds.value = t;
}
