import { registerCustomPuffle } from './hollow.js';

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
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  image.close();
  const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
  const record = {
    id: `custom.${crypto.randomUUID()}`,
    name: String(name || 'My Puffle').trim().slice(0, 24) || 'My Puffle',
    image: canvas.toDataURL('image/jpeg', 0.82),
  };
  saved.push(record);
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    throw new Error('This device has no room left to save skins. Delete one or free up browser storage.');
  }
  return registerCustomPuffle(record);
}
