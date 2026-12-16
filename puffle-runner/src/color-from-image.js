/**
 * Take one body colour from a picture the player chose.
 *
 * The picture is shrunk, then every pixel votes for its colour. A vivid pixel
 * counts more than a grey one, so a photo with a blue shirt gives blue and not
 * the grey of the wall behind it.
 */
export async function colorFromImage(file) {
  if (!file || !file.type.startsWith('image/')) throw new Error('Choose an image file.');
  const image = await createImageBitmap(file);
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, size, size);
  image.close();
  const { data } = ctx.getImageData(0, 0, size, size);
  let r = 0;
  let g = 0;
  let b = 0;
  let weight = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const max = Math.max(data[i], data[i + 1], data[i + 2]);
    const min = Math.min(data[i], data[i + 1], data[i + 2]);
    // Vivid, not too dark and not washed out, counts most.
    const w = 0.05 + (max - min) / 255 + (max > 40 && min < 235 ? 0.3 : 0);
    r += data[i] * w;
    g += data[i + 1] * w;
    b += data[i + 2] * w;
    weight += w;
  }
  if (!weight) throw new Error('Could not read a colour from this picture.');
  const hex = (v) => Math.round(v / weight).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}
