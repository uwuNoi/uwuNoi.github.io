export async function shrink(file, longest = 1600) {
  const bmp = await createImageBitmap(file), k = Math.min(1, longest / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  g.imageSmoothingQuality = 'high';
  const draw = () => g.drawImage(bmp, 0, 0, c.width, c.height), to = (type, q) => new Promise((r) => c.toBlob(r, type, q));
  draw();
  let blob = await to('image/webp', 0.88);
  if (blob?.type !== 'image/webp') {
    g.fillStyle = '#0a0c12'; g.fillRect(0, 0, c.width, c.height); draw();
    blob = await to('image/jpeg', 0.88);
  }
  bmp.close();
  if (!blob) throw new Error('圖片轉換失敗');
  return blob;
}
