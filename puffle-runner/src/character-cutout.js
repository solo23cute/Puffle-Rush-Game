/**
 * Character cutout: lift the character OFF a picture.
 *
 * The old import saved the whole photo, so the 3D model wore the rectangular
 * shape of the paper/photo. This finds the background instead:
 *  1. Transparent pictures: use their alpha.
 *  2. Opaque pictures: flood-fill inward from every border pixel. A pixel
 *     joins the background when it is close in colour to the background
 *     pixel next to it (so gradients/vignettes still work) and not wildly
 *     different from the border colours. The fill stops at the character's
 *     outline, even if the character touches an edge.
 *  3. Speckles are dropped, real detached parts (hat, tail, held item) kept.
 *  4. Edges are feathered and the result is cropped to the character, so
 *     the preview/export is transparent around the silhouette — never a
 *     rectangle, and never a rounded-rectangle fallback.
 */

const dist2 = (data, i, j) => {
  const dr = data[i] - data[j];
  const dg = data[i + 1] - data[j + 1];
  const db = data[i + 2] - data[j + 2];
  return dr * dr + dg * dg + db * db;
};

/** data: RGBA bytes (ImageData.data). Returns mask/alpha/bbox/coverage. */
export function extractCharacterCutout(data, width, height, options = {}) {
  const n = width * height;
  const localStep = options.localStep ?? 34; // max colour step into background
  const borderReach = options.borderReach ?? 120; // max drift from border colours
  let transparent = 0;
  for (let p = 0; p < n; p++) if (data[p * 4 + 3] < 40) transparent++;

  const background = new Uint8Array(n);
  if (transparent > n * 0.04) {
    for (let p = 0; p < n; p++) background[p] = data[p * 4 + 3] < 128 ? 1 : 0;
  } else {
    // Border colour samples (the paper/backdrop colours).
    const border = [];
    for (let x = 0; x < width; x++) { border.push(x, (height - 1) * width + x); }
    for (let y = 0; y < height; y++) { border.push(y * width, y * width + width - 1); }
    const samples = border.filter((_, i) => i % Math.max(1, Math.floor(border.length / 64)) === 0);
    const nearBorderColour = (p) => samples.some((s) => dist2(data, p * 4, s * 4) <= borderReach * borderReach);

    const queue = [];
    for (const p of border) if (!background[p]) { background[p] = 1; queue.push(p); }
    while (queue.length) {
      const p = queue.pop();
      const x = p % width; const y = (p / width) | 0;
      const neighbours = [];
      if (x > 0) neighbours.push(p - 1);
      if (x < width - 1) neighbours.push(p + 1);
      if (y > 0) neighbours.push(p - width);
      if (y < height - 1) neighbours.push(p + width);
      for (const q of neighbours) {
        if (background[q]) continue;
        if (dist2(data, q * 4, p * 4) <= localStep * localStep && nearBorderColour(q)) {
          background[q] = 1; queue.push(q);
        }
      }
    }
  }

  // Keep the character: largest blob plus any real detached parts.
  const seen = new Uint8Array(n);
  const components = [];
  for (let p = 0; p < n; p++) {
    if (background[p] || seen[p]) continue;
    const stack = [p]; seen[p] = 1; const cells = [];
    while (stack.length) {
      const c = stack.pop(); cells.push(c);
      const x = c % width; const y = (c / width) | 0;
      for (const q of [x > 0 ? c - 1 : -1, x < width - 1 ? c + 1 : -1,
        y > 0 ? c - width : -1, y < height - 1 ? c + width : -1]) {
        if (q >= 0 && !background[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
      }
    }
    components.push(cells);
  }
  components.sort((a, b) => b.length - a.length);
  const mask = new Uint8Array(n);
  const keepAtLeast = Math.max(12, (components[0]?.length || 0) * 0.004);
  for (const cells of components) {
    if (cells.length < keepAtLeast && cells !== components[0]) continue;
    for (const c of cells) mask[c] = 1;
  }

  // Feathered alpha: edge pixels partly transparent, background fully clear.
  const alpha = new Uint8Array(n);
  let count = 0;
  let minX = width; let minY = height; let maxX = -1; let maxY = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x;
    if (!mask[p]) continue;
    count++;
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    let bgNeighbours = 0;
    if (x === 0 || !mask[p - 1]) bgNeighbours++;
    if (x === width - 1 || !mask[p + 1]) bgNeighbours++;
    if (y === 0 || !mask[p - width]) bgNeighbours++;
    if (y === height - 1 || !mask[p + width]) bgNeighbours++;
    const sourceAlpha = data[p * 4 + 3];
    alpha[p] = Math.min(sourceAlpha, 255 - bgNeighbours * 36);
  }
  const coverage = n ? count / n : 0;
  const ok = count > 0 && coverage > 0.015 && coverage < 0.94;
  return {
    ok, mask, alpha, coverage,
    bbox: count ? { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 } : null,
  };
}

/** Apply a cutout to RGBA bytes in place: background becomes transparent. */
export function applyCutout(data, cutout) {
  for (let p = 0; p < cutout.alpha.length; p++) data[p * 4 + 3] = cutout.alpha[p];
  return data;
}

/**
 * Extrude the silhouette (not the image rectangle) into a chunky 3D mesh:
 * front + back faces only where the character is, walls around its outline.
 * Returns plain arrays a renderer can upload; uv maps the cropped picture.
 */
export function extrudeSilhouette(mask, width, height, depth = 0.32) {
  const positions = []; const normals = []; const uvs = []; const indices = [];
  const cell = (x, y) => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x];
  const vertex = (x, y, z, nx, ny, nz) => {
    positions.push((x / width - 0.5) * 2, (0.5 - y / height) * 2, z);
    normals.push(nx, ny, nz);
    uvs.push(x / width, 1 - y / height);
    return positions.length / 3 - 1;
  };
  const quad = (a, b, c, d) => indices.push(a, b, c, a, c, d);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!cell(x, y)) continue;
    const f = depth / 2; const b = -depth / 2;
    quad(vertex(x, y + 1, f, 0, 0, 1), vertex(x + 1, y + 1, f, 0, 0, 1),
      vertex(x + 1, y, f, 0, 0, 1), vertex(x, y, f, 0, 0, 1));
    quad(vertex(x + 1, y + 1, b, 0, 0, -1), vertex(x, y + 1, b, 0, 0, -1),
      vertex(x, y, b, 0, 0, -1), vertex(x + 1, y, b, 0, 0, -1));
    if (!cell(x - 1, y)) quad(vertex(x, y, b, -1, 0, 0), vertex(x, y + 1, b, -1, 0, 0), vertex(x, y + 1, f, -1, 0, 0), vertex(x, y, f, -1, 0, 0));
    if (!cell(x + 1, y)) quad(vertex(x + 1, y + 1, b, 1, 0, 0), vertex(x + 1, y, b, 1, 0, 0), vertex(x + 1, y, f, 1, 0, 0), vertex(x + 1, y + 1, f, 1, 0, 0));
    if (!cell(x, y - 1)) quad(vertex(x, y, f, 0, 1, 0), vertex(x + 1, y, f, 0, 1, 0), vertex(x + 1, y, b, 0, 1, 0), vertex(x, y, b, 0, 1, 0));
    if (!cell(x, y + 1)) quad(vertex(x + 1, y + 1, f, 0, -1, 0), vertex(x, y + 1, f, 0, -1, 0), vertex(x, y + 1, b, 0, -1, 0), vertex(x + 1, y + 1, b, 0, -1, 0));
  }
  return { positions, normals, uvs, indices };
}
