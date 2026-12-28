import * as THREE from '../../vendor/three/three.min.js';

export const load = (url) => (typeof createImageBitmap === 'function' ? new THREE.ImageBitmapLoader().loadAsync(url).then((img) => new THREE.Texture(img)) : new THREE.TextureLoader().loadAsync(url));

const kept = new WeakMap();
export function loadMap(renderer, name, single) {
  if (!kept.has(renderer)) kept.set(renderer, new Map());
  const maps = kept.get(renderer);
  if (!maps.has(name)) maps.set(name, load(`images/unknown/${name}.webp`).then(async (tex) => {
    Object.assign(tex, { wrapS: THREE.RepeatWrapping, flipY: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: single ? 1 : 4, needsUpdate: true }, single && { format: THREE.RedFormat });
    await new Promise((r) => requestAnimationFrame(r)); renderer.initTexture(tex);
    return tex;
  }).catch((e) => { maps.delete(name); throw e; }));
  return maps.get(name);
}
