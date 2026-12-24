import test from 'node:test';
import assert from 'node:assert/strict';
import { extractCharacterCutout, applyCutout, extrudeSilhouette } from '../src/character-cutout.js';

function picture(w, h, paint) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b, a = 255] = paint(x, y);
    data.set([r, g, b, a], (y * w + x) * 4);
  }
  return data;
}

test('character is lifted off white paper, not the paper rectangle', () => {
  // Red round character on white paper.
  const data = picture(40, 40, (x, y) =>
    (x - 20) ** 2 + (y - 20) ** 2 < 100 ? [220, 30, 40] : [255, 255, 255]);
  const cut = extractCharacterCutout(data, 40, 40);
  assert.equal(cut.ok, true);
  assert.equal(cut.mask[0], 0); // corner paper gone
  assert.equal(cut.mask[20 * 40 + 20], 1); // character kept
  assert.ok(cut.coverage < 0.35, `coverage ${cut.coverage} is not a rectangle`);
  assert.ok(cut.bbox.width <= 22 && cut.bbox.height <= 22);
  applyCutout(data, cut);
  assert.equal(data[3], 0); // transparent preview corner
  assert.ok(data[(20 * 40 + 20) * 4 + 3] > 200);
});

test('gradient backdrop and detached hat both handled', () => {
  const data = picture(40, 40, (x, y) => {
    if (x >= 17 && x <= 23 && y >= 4 && y <= 7) return [20, 180, 60]; // hat
    if (x >= 14 && x <= 26 && y >= 14 && y <= 34) return [40, 60, 220]; // body
    return [200 + y, 210, 235]; // gradient sky
  });
  const cut = extractCharacterCutout(data, 40, 40);
  assert.equal(cut.mask[5 * 40 + 20], 1);
  assert.equal(cut.mask[24 * 40 + 20], 1);
  assert.equal(cut.mask[2 * 40 + 2], 0);
  assert.equal(cut.bbox.y, 4);
});

test('transparent PNG alpha is honoured', () => {
  const data = picture(20, 20, (x, y) =>
    x > 5 && x < 15 && y > 5 && y < 15 ? [10, 200, 10, 255] : [0, 0, 0, 0]);
  const cut = extractCharacterCutout(data, 20, 20);
  assert.equal(cut.mask[0], 0);
  assert.equal(cut.mask[10 * 20 + 10], 1);
});

test('extruded mesh follows silhouette, with outline walls', () => {
  const mask = new Uint8Array(9);
  mask[4] = 1; // single centre cell of 3x3
  const mesh = extrudeSilhouette(mask, 3, 3);
  assert.equal(mesh.indices.length / 3, 12); // front, back, 4 walls x2 tris
  const xs = mesh.positions.filter((_, i) => i % 3 === 0);
  assert.ok(Math.max(...xs) < 0.34 && Math.min(...xs) > -0.34);
});
