import { registerCustomPuffle } from './hollow.js';
import { extractCharacterCutout, applyCutout } from './character-cutout.js';

const KEY = 'puffle-rush-custom-puffles-v1';

export function loadCustomPuffles() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    return (Array.isArray(saved) ? saved : []).map(registerCustomPuffle).filter(Boolean);
  } catch {
    return [];
  }
}

export async function createCustomPuffle(file, name = '') {
  if (!file || !file.type.startsWith('image/')) throw new Error('Choose an image file.');
  const image = await createImageBitmap(file);
  // Fit the whole picture in (never crop the character), then lift the
  // character off its background/paper instead of saving the rectangle.
  const size = 384;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const scale = Math.min(size / image.width, size / image.height);
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  ctx.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
  image.close();

  const pixels = ctx.getImageData(0, 0, size, size);
  const cutout = extractCharacterCutout(pixels.data, size, size);
  if (!cutout.ok) {
    throw new Error('I could not find the character in that picture. Try one with a plain background behind the character.');
  }
  applyCutout(pixels.data, cutout);
  ctx.putImageData(pixels, 0, 0);

  // Crop to the character and save transparent PNG (JPEG would bring the
  // paper rectangle back). Small padding keeps feathered edges intact.
  const pad = 4;
  const box = cutout.bbox;
  const crop = document.createElement('canvas');
  crop.width = Math.min(size, box.width + pad * 2);
  crop.height = Math.min(size, box.height + pad * 2);
  crop.getContext('2d').drawImage(
    canvas,
    Math.max(0, box.x - pad), Math.max(0, box.y - pad), crop.width, crop.height,
    0, 0, crop.width, crop.height,
  );

  const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
  const record = {
    id: `custom.${crypto.randomUUID()}`,
    name: String(name || 'My Puffle').trim().slice(0, 24) || 'My Puffle',
    image: crop.toDataURL('image/png'),
    cutout: true,
  };
  saved.push(record);
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    throw new Error('This device has no room left to save skins. Delete one or free up browser storage.');
  }
  return registerCustomPuffle(record);
}
