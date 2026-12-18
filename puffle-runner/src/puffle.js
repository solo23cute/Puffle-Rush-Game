import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOSSOM_GEO, BLOSSOM_CORE_GEO, PETAL_GEO, softCircleTexture } from './shapes.js';
import furSpectrum from './assets/fur-spectrum.jpg';
import furBabyRainbow from './assets/fur-babyrainbow.jpg';
import furHolo from './assets/fur-holo.jpg';
import furGlitterSwirl from './assets/fur-glitterswirl.jpg';
import { coatIris, coatPicture, coatTexture, furPictureUrl, FUR_SKIN_URLS, GLOW_COATS, skinHasPicture } from './model-skins.js';
import { faceModel } from './puffle-face.js';
import { faceMask, patternMask, patternTint } from './puffle-patterns.js';
import { movementAnimationPose, rollingAnimationPose } from './roll-animation.js';
import { addGenomeOrnaments } from './genome-ornaments.js';

/** Painted fur coats: the body wears the picture instead of a flat colour. */
const FUR_IMAGES = {
  spectrum: furSpectrum,
  ...FUR_SKIN_URLS,
  babyrainbow: furBabyRainbow,
  holo: furHolo,
  glitterswirl: furGlitterSwirl,
};
const furTextures = new Map();
const coatColourTextures = new Map();

/**
 * The colour of a painted coat, from the two colours of the Puffle, laid under
 * its picture. The picture gives the pattern; this gives the colour of the
 * skin when the picture is pale. The left of the layer is the front of the
 * body, so the two colours split down the middle of the face.
 */
function coatColourTexture(species) {
  const key = `${species.id || ''}|${(species.body || []).join(',')}`;
  if (coatColourTextures.has(key)) return coatColourTextures.get(key);
  const low = species.body?.[1] || '#ffffff';
  const high = species.body?.[0] || low;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const sky = ctx.createLinearGradient(0, size, 0, 0);
  sky.addColorStop(0, low);
  sky.addColorStop(0.5, low);
  sky.addColorStop(1, high);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  coatColourTextures.set(key, texture);
  return texture;
}

/**
 * Map coordinates for a picture made by coatTexture: the height of the Puffle
 * runs up the picture, so every part of the coat finds its own colour.
 */
function coatUv(geo) {
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, 0.5, THREE.MathUtils.clamp((pos.getY(i) - BODY_Y) / (BODY_R * 2) + 0.5, 0, 1));
  }
  uv.needsUpdate = true;
}

/** Wrap a fur picture right round the ball, seam at the back. */
function sphereUv(geo) {
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uv.setXY(i, Math.atan2(z, x) / (Math.PI * 2) + 0.5, y / (BODY_R * 2) + 0.5);
  }
  uv.needsUpdate = true;
}

/**
 * Map coordinates for a coat picture on the model file, built from its shape.
 * The picture wraps round the body: left to right by the angle round the middle,
 * and top to bottom by the height. The model file has no map coordinates of its
 * own, so this copy gets them.
 */
const coatUvGeometries = new WeakMap();
function coatUvGeometry(source) {
  if (coatUvGeometries.has(source)) return coatUvGeometries.get(source);
  const geometry = source.clone();
  const pos = geometry.getAttribute('position');
  if (!pos) return source;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const height = Math.max(1e-6, box.max.y - box.min.y);
  const midX = (box.max.x + box.min.x) / 2;
  const midZ = (box.max.z + box.min.z) / 2;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i) - midX;
    const y = pos.getY(i);
    const z = pos.getZ(i) - midZ;
    uv[i * 2] = Math.atan2(x, z) / (Math.PI * 2) + 0.5;
    uv[i * 2 + 1] = THREE.MathUtils.clamp((y - box.min.y) / height, 0, 1);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  coatUvGeometries.set(source, geometry);
  return geometry;
}

/**
 * The fur picture of a Puffle laid over its own colours: the colour of the
 * skin shows through the fur, so the coat is never one flat colour. The
 * picture is drawn once per skin and kept.
 */
const furWithColourCache = new Map();
function furWithColour(picture, tint) {
  if (!picture) return null;
  const key = picture.uuid + '|' + (tint ? tint.uuid : '');
  if (furWithColourCache.has(key)) return furWithColourCache.get(key);
  const image = picture.image;
  const colour = tint && tint.image;
  if (!image || !image.width) return picture;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return picture;
  if (colour) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(colour, 0, 0, size, size);
    // The fur picture darkens the colour of the skin; it never adds light.
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.9;
    ctx.drawImage(image, 0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  if (!colour) ctx.drawImage(image, 0, 0, size, size);
  coverFileFace(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  furWithColourCache.set(key, texture);
  return texture;
}

/**
 * The file has its own eyes, nose and smile in the middle of the front of the
 * picture. The skin brings its own eyes, so the file's face is painted out
 * with the fur around it. Only the skin's eyes then show.
 */
function coverFileFace(ctx, size) {
  // The face sits in the middle of the front, from the eyes down to the mouth.
  // The eyes of the file sit low in the middle of the picture, with the nose
  // and the smile under them.
  const left = Math.round(size * 0.33);
  const top = Math.round(size * 0.79);
  const width = Math.round(size * 0.34);
  const height = Math.round(size * 0.19);
  // Fur from the side of the picture fills the face. It is the same fur, so
  // the patch has no edge and no face of the file shows.
  const fromX = Math.round(size * 0.68);
  ctx.drawImage(ctx.canvas, fromX, top, width, height, left, top, width, height);
  ctx.drawImage(ctx.canvas, fromX, top, width, height, left, top, width, height);
}

/**
 * The box of the head of the file, in world units: the upper half of the body,
 * with the body turned to face the camera.
 */
function headBox(model) {
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  model.traverse((object) => {
    if (!object.isMesh || !object.geometry.boundingBox) return;
    part.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld);
    box.union(part);
  });
  const size = box.getSize(new THREE.Vector3());
  // The head is the top half of the body; the front is the wide side.
  const top = box.max.y;
  const low = box.min.y + (top - box.min.y) * 0.46;
  const half = Math.max(size.x, size.z) * 0.5;
  const midZ = (box.max.z + box.min.z) / 2;
  return new THREE.Box3(
    new THREE.Vector3(-half, low, midZ - half),
    new THREE.Vector3(half, top, midZ + half)
  );
}

/**
 * The eyes of the game, on the head of the model file. They measure the head
 * of the file, so they sit on the face at any size.
 */
function eyesOnlyModel(parent, headSpan, world, back, eyeLine, species) {
  const eyeR = headSpan * 0.19;
  // On the face of the ball, low on the head, near the middle of the face.
  const y = world.min.y + (world.max.y - world.min.y) * 0.24;
  // The face of the ball is the side away from the back of the head.
  const front = back < 0 ? 1 : -1;
  const radius = Math.abs(back);
  const across = 0.34;
  const colour = new THREE.Color(species.iris || '#ffffff');
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    // The eye rig belongs to the character: skins and colours never touch it.
    g.userData.eyeRig = true;
    g.name = 'puffleEye';
    // In front of the file's own eyes: clear of the fur, on the face.
    g.position.set(side * radius * across, y, front * (radius * 0.92 + eyeR * 0.35));
    parent.add(g);
    // Keep the eye edge distinct from every fur colour and skin texture.
    const eyeRim = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR * 1.12, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0x35213d })
    );
    eyeRim.scale.set(1, 1.1, 0.75);
    eyeRim.position.z = -eyeR * 0.12;
    g.add(eyeRim);
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR, 20, 16),
      new THREE.MeshStandardMaterial({ color: colour, roughness: 0.18, metalness: 0.05 })
    );
    ball.scale.set(1, 1.1, 0.75);
    g.add(ball);
    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR * 0.6, 16, 14),
      new THREE.MeshStandardMaterial({ color: 0x14101e, roughness: 0.1 })
    );
    pupil.position.z = eyeR * 0.5;
    pupil.scale.set(1, 1.05, 0.6);
    g.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.2, 10, 8), white);
    glint.position.set(-eyeR * 0.3, eyeR * 0.34, eyeR * 0.62);
    g.add(glint);
    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.1, 8, 6), white);
    glint2.position.set(eyeR * 0.32, -eyeR * 0.3, eyeR * 0.62);
    g.add(glint2);
  }
}

/**
 * The colour of the nose and the smile: a dark ink, or a light one when the
 * coat is darker than it.
 */
function playableInk(species) {
  const coat = new THREE.Color(species.body?.[1] || '#ffffff');
  const light = 0.2126 * coat.r + 0.7152 * coat.g + 0.0722 * coat.b;
  return light < 0.2 ? 0xf6ecff : 0x4a2030;
}

function furTexture(key) {
  const url = FUR_IMAGES[key] || furPictureUrl(key);
  if (!url) return null;
  let tex = furTextures.get(key);
  if (!tex) {
    tex = new THREE.TextureLoader().load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.center.set(0.5, 0.5);
    furTextures.set(key, tex);
  }
  return tex;
}

/**
 * A Sprite Hollow puffle: a soft pastel spirit ball with a fluffy silhouette,
 * big glossy eyes, blush, a forehead crystal and a species headpiece.
 * The root origin sits at its feet, so squash scales toward the ground.
 */

const BODY_R = 0.52;
const BODY_Y = 0.56;
// The spirit is only about a metre tall, so it reads as a speck from the run
// camera. Scale the whole pivot (the animation drives root/inner scales).
const PUFFLE_SCALE = 1.3;
const FUR_DETAIL = window.matchMedia('(pointer: coarse)').matches ? 560 : 1150;
// Plush coat: a soft shell of fur over the body, ears and tail. One draw call
// per Puffle, and fewer strands on a phone so the frame rate stays up.
const PLUSH_STRANDS = window.matchMedia('(pointer: coarse)').matches ? 1500 : 2600;
// A flat cap with eight sides reads round and soft, and costs the same as a
// four-sided spike.
const PLUSH_SIDES = 8;
// Short, thick strands: the sheet's fur is dense and soft, not spiky.
const PLUSH_LEN = 0.072;
const PLUSH_R = 0.036;
// Fur grows out of a gentle shell, not the hard ball, so the coat is thick.
const PLUSH_SHELL = 1.04;
// Fast graphics mode: fewer, simpler strands. The game sets the flag.
let fastGraphics = false;
const strandCount = (base) => Math.round(base * (fastGraphics ? 0.3 : 1));
// The new 3D model file, found by the flag that main.js sets, so every Puffle
// uses it even when no file is passed in.
let PUFFLE_FILE = null;
export function setPuffleFile(model) {
  PUFFLE_FILE = model;
}

export const setFastGraphics = (on) => {
  fastGraphics = !!on;
};
export const isFastGraphics = () => fastGraphics;

let blobShadowTex = null;
const softMat = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, ...extra });

/* ── cartoon style ───────────────────────────────────────────────
   The look of the classic cartoon Puffle: flat colour in three light bands,
   a dark outline, a white face patch, black eyes and bold hair spikes. */
const TOON = true;
let toonGradient = null;
/** Three light bands, so the shading reads as flat cartoon colour. */
function toonGradientMap() {
  if (toonGradient) return toonGradient;
  const data = new Uint8Array([120, 120, 120, 255, 190, 190, 190, 255, 255, 255, 255, 255]);
  toonGradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  toonGradient.minFilter = THREE.NearestFilter;
  toonGradient.magFilter = THREE.NearestFilter;
  toonGradient.generateMipmaps = false;
  toonGradient.needsUpdate = true;
  return toonGradient;
}
const toonMat = (color, extra = {}) =>
  new THREE.MeshToonMaterial({ color, gradientMap: toonGradientMap(), ...extra });
/** The dark ink line round the body, drawn from the body colour. */
function toonInk(color, amount = 0.55) {
  return new THREE.Color(color).multiplyScalar(0.55).lerp(new THREE.Color(0x12333f), amount);
}

function displace(geo) {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const d = v.length();
    // A round ball with only a soft wobble, like a plush toy.
    const n = 1 + 0.012 * Math.sin(v.y * 9 + v.x * 6) + 0.01 * Math.sin(v.z * 11 - v.y * 5);
    v.multiplyScalar((BODY_R * n) / d);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
}

/** Fur colour at a point on the ball: the coat gradient, or the rainbow coat. */
function furColor(species, dir, fluffMix, target) {
  if (species.rainbow) return rainbowFurColor(dir.x, dir.y, dir.z, target);
  const t = THREE.MathUtils.clamp((dir.y + 1) / 2, 0, 1);
  return target
    .set(species.body[1])
    .lerp(new THREE.Color(species.body[0]), Math.pow(t, 1.15))
    .lerp(new THREE.Color(species.fluff), fluffMix);
}

/* ── body parts ──────────────────────────────────────────────────
   Every Puffle is one round ball with two round ears and a round tail. The
   place of each part is written once here, and the body, the plush coat and
   the painted coat all read it from this map. */
// Big round bear ears, set wide on the head so they read as two ears, like the
// character sheet.
const EAR_R = BODY_R * 0.42;
const EAR_X = BODY_R * 0.6;
const EAR_Y = BODY_Y + BODY_R * 0.78;
const TAIL_R = BODY_R * 0.27;
// A small round tuft low on the back: the cartoon Puffle shows only a soft bump
// from behind.
const TAIL_POS = new THREE.Vector3(0, BODY_Y - BODY_R * 0.5, -BODY_R * 0.98);

// Coats with their own surface, like knitted yarn or smooth glass. They take
// no tufts of fur.
const KNITTED_COATS = new Set(['knit', 'chunkyknit', 'cable']);

// How fine each pattern is. Above 1 the marks are small, below 1 they are
// bigger, so every coat reads on the round body.
const PATTERN_DENSITY = {
  speckle: 2.2, sugared: 1, sparkle: 1.8, goldstars: 1.6, spots: 1.5, rings: 1.3,
  stripes: 1.3, checker: 1, starfield: 1.4, embervein: 0.8, doodle: 1,
  gummy: 1, bokeh: 1, streaks: 0.8, swirl: 1.2, patches: 1.2, prismpelt: 0.9,
  rainbowfleece: 0.9, oilslick: 1, sunburst: 0.9,
};

/** One round ear, at its place on the head (not yet coloured). */
function earGeometry(side) {
  const geo = new THREE.SphereGeometry(EAR_R, 18, 14);
  geo.scale(1, 1, 0.78);
  geo.translate(side * EAR_X, EAR_Y, -0.02);
  geo.userData.part = 'ear';
  return geo;
}

/** The round tail at the back (not yet coloured). */
function tailGeometry() {
  const geo = new THREE.SphereGeometry(TAIL_R, 16, 12).translate(TAIL_POS.x, TAIL_POS.y, TAIL_POS.z);
  geo.userData.part = 'tail';
  return geo;
}

/** Gives a geometry one flat colour, so it can merge with a vertex-coloured body. */
function tintGeometry(geo, color) {
  const arr = new Float32Array(geo.attributes.position.count * 3);
  for (let k = 0; k < arr.length; k += 3) color.toArray(arr, k);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  return geo;
}

/** Merges the parts into one geometry and frees the pieces. */
function mergeParts(parts, fallback) {
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged || fallback;
}

/**
 * The round plush body every Puffle wears: one ball, two round ears on top
 * and a round tail at the back, merged into one geometry. A painted coat
 * (`painted`) keeps its fur picture, so its ears and tail take flat colours.
 */
function roundBody(species, painted = false) {
  const geo = new THREE.SphereGeometry(BODY_R, painted ? 48 : 40, painted ? 32 : 28);
  displace(geo);
  const top = new THREE.Color(species.body[0]);
  const bottom = new THREE.Color(species.body[1]);
  const wrap = (g) => {
    // The ball is coloured by the gradient later; it only needs the attribute
    // now so the ears and tail merge with it. Ears take the top colour (they
    // sit high on the head) and the tail takes the bottom colour.
    if (!painted && g === geo) {
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
      return g;
    }
    return tintGeometry(g, g.userData.part === 'tail' ? bottom : top);
  };
  const parts = [wrap(geo)];
  for (const side of [-1, 1]) parts.push(wrap(earGeometry(side)));
  parts.push(wrap(tailGeometry()));
  const merged = mergeParts(parts, geo);
  // The coat picture is read by height, so the ears and the tail take the
  // colours of the coat they sit in.
  if (species.furImage || species.modelSkin) coatUv(merged);
  return merged;
}

function rainbowFurColor(x, y, z, target) {
  const hue = THREE.MathUtils.euclideanModulo(0.52 + x * 0.72 + z * 0.12 + y * 0.08, 1);
  // Soft pastel rainbow. A low saturation turns the green band into mint, so
  // the coat no longer shows a hard green patch on one side of the body.
  return target.setHSL(hue, 0.56, 0.72 - Math.abs(y) * 0.03);
}

function gradientBody(species) {
  // Every Puffle wears the same round plush body: a ball, two ears and a tail.
  // A painted coat needs clean UVs, so it keeps a plain sphere.
  // A painted coat keeps its fur picture on a clean sphere; every other coat
  // gets the plain ball.
  const geo = roundBody(species, !!(species.furImage || species.modelSkin));
  if (species.furImage || species.modelSkin) return geo;

  const top = new THREE.Color(species.body[0]);
  const bottom = new THREE.Color(species.body[1]);
  const skinTints = Array.isArray(species.patternColors) && species.patternColors.length
    ? species.patternColors.map((hex) => new THREE.Color(hex))
    : null;
  const colors = [];
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  // The ears and the tail are separate balls merged into the body, so their
  // colour follows their own shape. Without this, the ear centre is painted
  // dark, like a hole, and both ears look flat.
  const earY = EAR_Y - BODY_Y;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const onEar = v.y > EAR_Y - EAR_R * 1.4 && Math.abs(v.x) > EAR_X * 0.4;
    const onTail = v.z < TAIL_POS.z + TAIL_R * 0.2 && v.y < BODY_Y;
    if (onEar || onTail) {
      const k = onEar
        ? THREE.MathUtils.clamp((v.y - earY) / (EAR_R * 2) + 0.5, 0, 1)
        : THREE.MathUtils.clamp((v.y - TAIL_POS.y) / (TAIL_R * 2) + 0.5, 0, 1);
      c.copy(bottom).lerp(top, Math.pow(k, 1.15));
      colors.push(c.r, c.g, c.b);
      continue;
    }
    const t = THREE.MathUtils.clamp((v.y + BODY_R) / (BODY_R * 2), 0, 1);
    if (species.rainbow) {
      rainbowFurColor(v.x / BODY_R, v.y / BODY_R, v.z / BODY_R, c);
    } else {
      c.copy(bottom).lerp(top, Math.pow(t, 1.15));
    }
    // The style pattern rides on top of the gradient, painted per vertex. It
    // fades away over the face, so no stripes or spots ever cross the eyes,
    // cheeks or mouth.
    if (species.pattern && species.pattern !== 'plain') {
      const nx = v.x / BODY_R;
      const ny = v.y / BODY_R;
      const nz = v.z / BODY_R;
      // The patterns are fine, as in the pictures, so most coats have plenty
      // of them. A dense coat is drawn with fewer, bigger marks instead.
      const dense = PATTERN_DENSITY[species.pattern] || 1;
      const k = faceMask(nx, ny, nz, patternMask(species.pattern, nx, ny, nz, (species.patternScale || 1) * dense));
      if (k > 0) {
        const tint = skinTints
          ? patternTint(species.pattern, nx, ny, nz, (species.patternScale || 1) * dense, skinTints)
          : top;
        c.lerp(tint, Math.min(0.95, k * (species.patternStrength || 0.18) * 3));
      }
    }
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

function faceSurfaceSampler(bodyGeo, innerOffsetY) {
  bodyGeo.computeBoundingBox();
  const sample = new THREE.Mesh(bodyGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  sample.position.y = BODY_Y - innerOffsetY;
  sample.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster();
  const direction = new THREE.Vector3(0, 0, -1);
  const bounds = bodyGeo.boundingBox;
  return {
    bounds,
    frontZ(x, y) {
      raycaster.set(new THREE.Vector3(x, y, bounds.max.z + 1), direction);
      const hit = raycaster.intersectObject(sample, false)[0];
      return hit ? hit.point.z : bounds.max.z;
    },
    dispose() {
      sample.material.dispose();
    },
  };
}

function eye(species, side, parent, surface) {
  const width = surface.bounds.max.x - surface.bounds.min.x;
  const height = surface.bounds.max.y - surface.bounds.min.y;
  const centerY = BODY_Y - parent.position.y;
  const x = side * width * 0.175;
  const y = centerY + height * 0.12;
  // Big glossy eyes: the sheet gives the eyes almost a third of the face.
  const r = width * 0.168;
  // Set the eye stack from the measured front intersection; the rear of each eye
  // embeds in the body while the pupil and glints remain proud of the fur.
  const z = surface.frontZ(x, y) - r * 0.5;

  // All eye parts live in one group centred on the eye, so an animation can
  // close the whole eye (blink) by scaling that group.
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  const place = (mesh, dx, dy, dz) => {
    mesh.position.set(dx, dy, dz);
    group.add(mesh);
  };

  // Cartoon eye: one black oval on the white face patch, with a big glint.
  // It keeps the blink, because the whole group still scales.
  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(r, 18, 16),
    new THREE.MeshStandardMaterial({ color: 0x2c2444, roughness: 0.45 })
  );
  place(rim, 0, 0, -r * 0.08);

  const sclera = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.97, 20, 18),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.14,
      // A soft rim of the coat colour, as the big shiny eyes show.
      emissive: new THREE.Color(species.fluff || species.body[0]).multiplyScalar(0.18),
    })
  );
  place(sclera, 0, 0, r * 0.08);

  // The iris sits proud of the white, so its colour shows as a ring round the
  // pupil instead of hiding behind the sclera.
  const iris = new THREE.Mesh(
    // A bigger iris, so the eyes read as the big shiny eyes of the pictures.
    new THREE.SphereGeometry(r * 0.72, 18, 16),
    new THREE.MeshStandardMaterial({
      // The skin's own eye colour, only a little cooled so it still reads.
      color: new THREE.Color(species.iris).lerp(new THREE.Color(0x2c3a8c), 0.16),
      roughness: 0.12,
      emissive: new THREE.Color(species.iris).multiplyScalar(0.34),
    })
  );
  place(iris, 0, -r * 0.03, r * 0.52);

  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.4, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x17122a, roughness: 0.2 })
  );
  place(pupil, 0, 0, r * 0.82);

  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const shine = new THREE.Mesh(new THREE.SphereGeometry(r * 0.26, 10, 8), shineMat);
  place(shine, r * 0.22, r * 0.3, r * 0.98);
  const shine2 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.12, 8, 6), shineMat);
  place(shine2, -r * 0.25, -r * 0.26, r * 0.98);

  return group;
}

function noseAndSmile(parent, surface, species) {
  const width = surface.bounds.max.x - surface.bounds.min.x;
  const height = surface.bounds.max.y - surface.bounds.min.y;
  const centerY = BODY_Y - parent.position.y;
  const noseY = centerY + height * 0.037;
  const noseR = width * 0.036;
  // A soft muzzle behind the nose, so the face has the little snout of the sheet.
  const muzzle = new THREE.Mesh(
    new THREE.SphereGeometry(width * 0.115, 16, 12),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(species.belly).lerp(new THREE.Color(0xffffff), 0.35),
      roughness: 0.9,
    })
  );
  muzzle.scale.set(1, 0.72, 0.4);
  muzzle.position.set(0, noseY - height * 0.03, surface.frontZ(0, noseY) - width * 0.05);
  if (!TOON) parent.add(muzzle);
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(noseR, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xff93b4, roughness: 0.45 })
  );
  nose.position.set(0, noseY, surface.frontZ(0, noseY) - noseR * 0.32);
  nose.scale.set(1.3, 0.9, 0.7);
  if (!TOON) parent.add(nose);

  // The cartoon smile sits low on the white patch, so it stands proud of it.
  const smileY = TOON ? centerY - BODY_R * 0.2 : centerY + height * 0.012;
  const smileR = TOON ? BODY_R * 0.14 : width * 0.043;
  const geo = new THREE.TorusGeometry(smileR, TOON ? BODY_R * 0.024 : width * 0.0082, 6, 12, Math.PI);
  const smile = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x8c3556 }));
  smile.position.set(0, smileY, surface.frontZ(0, smileY) + (TOON ? BODY_R * 0.2 : width * 0.004));
  smile.rotation.set(0, 0, Math.PI);
  parent.add(smile);
}

function smile(parent, color) {
  const geo = new THREE.TorusGeometry(0.045, 0.011, 6, 10, Math.PI);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
  m.position.set(0, 0.545, 0.487);
  m.rotation.set(0, 0, Math.PI);
  parent.add(m);
}

/**
 * Plush coat: short soft strands standing out from the body, ears and tail.
 * Every strand is a thin cone merged into one mesh, so the whole coat costs a
 * single draw call. Strands take the colour of the fur under them, and the
 * face stays clear so the eyes keep their edge.
 */
/**
 * White face patch: the big soft cloud of the cartoon Puffle. A few white lobes
 * merge into one mesh, so it costs one draw call and sits proud of the body.
 */
function toonFace(parent, surface) {
  // Sizes follow the body radius, not the bounding box: the box also holds the
  // ears, and a patch built from it would swallow the whole head.
  const R = BODY_R;
  const cy = BODY_Y - parent.position.y + R * 0.02;
  const white = new THREE.Color(0xffffff);
  const parts = [];
  const lobe = (x, y, rx, ry, rz) => {
    const g = new THREE.SphereGeometry(1, 18, 14);
    g.scale(rx, ry, rz);
    g.translate(x, y, surface.frontZ(x, y) - rz * 0.5);
    parts.push(tintGeometry(g, white));
  };
  // Main patch, two top lobes that make the soft notch, three chin scallops.
  lobe(0, cy, R * 0.56, R * 0.6, R * 0.3);
  lobe(-R * 0.3, cy + R * 0.34, R * 0.28, R * 0.24, R * 0.23);
  lobe(R * 0.3, cy + R * 0.34, R * 0.28, R * 0.24, R * 0.23);
  lobe(-R * 0.3, cy - R * 0.4, R * 0.26, R * 0.22, R * 0.2);
  lobe(R * 0.3, cy - R * 0.4, R * 0.26, R * 0.22, R * 0.2);
  lobe(0, cy - R * 0.46, R * 0.24, R * 0.2, R * 0.18);
  const merged = mergeParts(parts, null);
  if (!merged) return;
  const mesh = new THREE.Mesh(merged, toonMat(0xffffff, { vertexColors: true }));
  parent.add(mesh);
}

/**
 * The little curl on the crown of every Puffle in the picture: one soft spiral
 * that leans forward, made of round beads so it reads as fur.
 */
function crownCurl(species, parent) {
  const parts = [];
  const col = new THREE.Color(species.body[0]).lerp(new THREE.Color(0xffffff), 0.08);
  const steps = 26;
  const turns = 1.55;
  const bead = new THREE.SphereGeometry(1, 8, 6);
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    const a = t * Math.PI * 2 * turns;
    const r = BODY_R * (0.3 - t * 0.22);
    const y = BODY_R * (0.66 + t * 0.42);
    const th = BODY_R * (0.11 - t * 0.06);
    const g = bead.clone();
    g.scale(th, th * 0.9, th);
    g.translate(Math.sin(a) * r, y + Math.cos(a) * r * 0.18, r * 0.55 - t * BODY_R * 0.1);
    parts.push(tintGeometry(g, col));
  }
  bead.dispose();
  const merged = mergeParts(parts, null);
  if (!merged) return;
  const mesh = new THREE.Mesh(merged, toonMat(0xffffff, { vertexColors: true }));
  mesh.position.y = BODY_Y;
  parent.add(mesh);
}

/** Bold swept hair spikes round the crown and sides of the cartoon Puffle. */
function toonSpikes(species, parent) {
  const parts = [];
  const col = new THREE.Color(species.body[0]).lerp(new THREE.Color(0xffffff), 0.1);
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  const rand = (i) => Math.abs(Math.sin(i * 91.7 + 2.3) * 43758.5453) % 1;
  const count = 9;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + rand(i) * 0.4;
    const y = 0.55 + rand(i + 30) * 0.45;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    dir.set(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
    // The spikes lean up and back, so the head looks brushed, not spiky all over.
    const lean = dir.clone().multiplyScalar(0.75).add(new THREE.Vector3(0, 0.45, -0.25)).normalize();
    const len = 0.24 + rand(i + 60) * 0.12;
    const g = new THREE.ConeGeometry(0.1 + rand(i + 90) * 0.035, len, 6);
    g.translate(0, len / 2, 0);
    q.setFromUnitVectors(up, lean);
    m.compose(
      new THREE.Vector3(dir.x * BODY_R * 0.96, BODY_Y + dir.y * BODY_R * 0.96, dir.z * BODY_R * 0.96),
      q,
      new THREE.Vector3(1, 1, 1)
    );
    parts.push(tintGeometry(g.applyMatrix4(m), col));
  }
  const merged = mergeParts(parts, null);
  if (!merged) return;
  parent.add(new THREE.Mesh(merged, toonMat(0xffffff, { vertexColors: true })));
}

/** Accessories that mark nothing on the crown, so they keep the forehead crystal. */
const HEADPIECELESS = new Set(['', 'none', undefined]);

function plushCoat(species, parent) {
  const col = new THREE.Color();
  const parts = [];
  const dir = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  const rand = (i) => Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1;
  const down = new THREE.Vector3(0, -1, 0);
  // One strand: a soft cap at `at`. It grows out of the ball and leans down,
  // so the sun lights the tip and the fur reads as soft and thick.
  const strand = (geo, at, len) => {
    const n = parts.length;
    dir.x += (rand(n + 7) - 0.5) * 0.6;
    dir.y += (rand(n + 19) - 0.5) * 0.6;
    dir.z += (rand(n + 31) - 0.5) * 0.6;
    // Longer runs lean down more, so the coat lies soft. The long ear and tail
    // fur keeps its round shape.
    dir.normalize().multiplyScalar(len > 1.1 ? 0.9 : 0.6).addScaledVector(down, len > 1.1 ? 0.1 : 0.4).normalize();
    q.setFromUnitVectors(up, dir);
    m.compose(at, q, new THREE.Vector3(1, len, 1));
    parts.push(tintGeometry(geo.applyMatrix4(m), col));
  };
  // A closed tuft: the tip is a ball, not a flat chip, so the fur reads soft
  // from every side.
  // One short chip of fur, the tail of the strand: the fur of the pictures is
  // short and even, so the chip is a thin piece of the ball.
  const LEN = PLUSH_LEN * 0.4;
  // A soft tuft: a short cone whose point has a round tip, so no bead shows.
  const base = new THREE.CylinderGeometry(PLUSH_R * 0.3, PLUSH_R * 0.95, LEN, fastGraphics ? 4 : 6, 1, true);
  base.translate(0, LEN * 0.5, 0);
  const TIP = new THREE.SphereGeometry(PLUSH_R * 0.3, 6, 4);
  TIP.translate(0, LEN, 0);
  const strandGeo = mergeParts([base.clone(), TIP], null) || base.clone();
  TIP.dispose();
  base.dispose();

  // Ball: strands point out from the middle. The face stays clear.
  const bodyStrands = strandCount(PLUSH_STRANDS * 10);
  for (let i = 0; i < bodyStrands; i++) {
    const yy = 1 - (i / (bodyStrands - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - yy * yy));
    const theta = i * 2.399963;
    dir.set(Math.cos(theta) * r, yy, Math.sin(theta) * r).normalize();
    // The face stays clear.
    if (dir.z > 0.55 && dir.y > -0.32 && dir.y < 0.62) continue;
    furColor(species, dir, 0.18, col);
    strand(
      strandGeo.clone(),
      new THREE.Vector3(dir.x * BODY_R * PLUSH_SHELL, BODY_Y + dir.y * BODY_R * PLUSH_SHELL, dir.z * BODY_R * PLUSH_SHELL),
      0.5 + rand(i + 53) * 0.55
    );
  }
  // Ears: fur on the full round ear, so its edge is soft like the body. The
  // inner face (toward the head) stays clear. Every direction round the ear
  // gets fur, so the silhouette stays round above, below and at the sides.
  const fluff = new THREE.Color(species.fluff);
  const earPoint = (side, dir) => new THREE.Vector3(
    side * EAR_X + dir.x * EAR_R,
    EAR_Y + dir.y * EAR_R,
    -0.02 + dir.z * EAR_R * 0.78
  );
  for (const side of [-1, 1]) {
    const earStrands = strandCount(1100);
    for (let i = 0; i < earStrands; i++) {
      // Even spread over the whole ear, in the same spiral the body uses.
      const yy = 1 - (i / (earStrands - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - yy * yy));
      const theta = i * 2.399963;
      dir.set(Math.cos(theta) * r, yy, Math.sin(theta) * r).normalize();
      if (dir.z < -0.25) continue;
      // The side toward the head stays short, so the two ears meet softly.
      const inward = dir.x * -side;
      const keep = 1 - THREE.MathUtils.smoothstep(inward, 0.3, 0.95) * 0.6;
      col.set(species.body[0]).lerp(fluff, 0.15);
      // Fur about the ear: long enough to show over the head fur, and even
      // all round, so the ear edge stays round at every angle.
      strand(strandGeo.clone(), earPoint(side, dir), (0.6 + rand(i + 300) * 0.3) * keep);
    }
  }
  // Tail: strands point back and down.
  // Tail: fur all round the tuft, so it reads as soft and round.
  const tailStrands = strandCount(900);
  for (let i = 0; i < tailStrands; i++) {
    // Even fur all round the tuft, like the body: long enough to show, short
    // enough to stay soft.
    const a = rand(i + 500) * Math.PI * 2;
    const b = rand(i + 600) * Math.PI;
    dir.set(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)).normalize();
    col.set(species.body[1]).lerp(fluff, 0.2);
    strand(strandGeo.clone(), TAIL_POS.clone().addScaledVector(dir, TAIL_R * 0.96), 0.5 + rand(i + 700) * 0.3);
  }

  strandGeo.dispose();
  const merged = mergeParts(parts, null);
  if (!merged) return;
  // Soft cloth, not a mirror: high roughness keeps the fur even and gentle.
  const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  mesh.castShadow = false;
  parent.add(mesh);
}

/**
 * Fine fur: many small lobes merged into one draw call. Each lobe takes the body
 * gradient colour at its own height, so the fringe softens the silhouette instead
 * of reading as a ring of beads.
 */
function furFringe(species, parent) {
  const col = new THREE.Color();
  const parts = [];
  const dir = new THREE.Vector3();
  const base = new THREE.SphereGeometry(0.026, 6, 4);
  const furLobes = strandCount(FUR_DETAIL);
  for (let i = 0; i < furLobes; i++) {
    const yy = 1 - (i / (furLobes - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - yy * yy));
    const theta = i * 2.399963;
    dir.set(Math.cos(theta) * r, yy, Math.sin(theta) * r).normalize();
    // leave the face clear so the eyes keep their edge
    if (dir.z > 0.34 && dir.y > -0.5 && dir.y < 0.76) continue;
    // the ears and tail carry their own fur, so no fur lobes sit on them
    if (dir.y > 0.5 && Math.abs(dir.x) > 0.3) continue;
    if (dir.z < -0.6 && dir.y < 0.08) continue;
    const wob = 1 + 0.006 * Math.sin(i * 1.7);
    furColor(species, dir, 0.2, col);
    const g = base.clone();
    g.translate(dir.x * BODY_R * 0.982 * wob, BODY_Y + dir.y * BODY_R * 0.982 * wob, dir.z * BODY_R * 0.982 * wob);
    parts.push(tintGeometry(g, col));
  }
  base.dispose();
  const merged = mergeParts(parts, null);
  if (!merged) return;
  const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  mesh.castShadow = true;
  parent.add(mesh);
}

function rainbowSprinkles(parent, surface) {
  const colors = [0xff5798, 0xffcf45, 0x53e6c1, 0x5abaff, 0xb28bff, 0xffffff];
  const marks = [
    [-0.29, 0.91, -0.5], [-0.12, 0.96, 0.35], [0.12, 0.96, -0.35], [0.29, 0.91, 0.5],
    [-0.35, 0.75, 0.3], [0.35, 0.75, -0.3], [-0.38, 0.56, -0.45], [0.38, 0.56, 0.45],
    [-0.31, 0.38, 0.35], [0.31, 0.38, -0.35], [-0.22, 0.24, -0.4], [0.22, 0.24, 0.4],
  ];
  for (let i = 0; i < marks.length; i++) {
    const [x, y, tilt] = marks[i];
    const color = colors[i % colors.length];
    for (const back of [false, true]) {
      const sprinkle = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 8, 6),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.12,
          roughness: 0.48,
        })
      );
      const z = back
        ? -Math.sqrt(Math.max(0, BODY_R ** 2 - x ** 2 - (y - BODY_Y) ** 2)) - 0.012
        : surface.frontZ(x, y) + 0.012;
      sprinkle.position.set(x, y, z);
      sprinkle.scale.set(1.35, 0.52, 0.42);
      sprinkle.rotation.z = tilt;
      parent.add(sprinkle);
    }
  }
}

function shard(color, x, y, z, ry, rz, s = 1) {
  const m = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshStandardMaterial({
      color,
      emissive: new THREE.Color(color).multiplyScalar(0.55),
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  m.scale.set(0.7 * s, 1.7 * s, 0.7 * s);
  m.position.set(x, y, z);
  m.rotation.set(0, ry, rz);
  return m;
}

export function headpiece(type, species) {
  const g = new THREE.Group();
  // Every crown mark stands above the ears: the ears reach EAR_Y + EAR_R, so
  // the marks start higher and the ear fur cannot hide them.
  const top = EAR_Y + EAR_R * 1.08;
  // Marks on the back (tail fin, shell, wings) keep a lower base.
  const back = BODY_Y + 0.5;
  // A mark between the ear tops sits on the head, under the ear fur, so it
  // reads as part of the Puffle and not as a floating object.
  const mid = (top + BODY_Y + BODY_R * 0.9) / 2;

  if (type === 'leaf') {
    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.42, 5),
        new THREE.MeshStandardMaterial({ color: 0x74d24a, roughness: 0.5 })
      );
      leaf.scale.set(1, 1, 0.32);
      leaf.position.set(side * 0.26, top + 0.04, 0.02);
      leaf.rotation.z = side * -0.62;
      leaf.scale.x *= 1.3;
      g.add(leaf);
    }
    const flower = new THREE.Mesh(
      BLOSSOM_GEO,
      new THREE.MeshStandardMaterial({
        color: 0xffcf4a,
        emissive: 0xd88a12,
        emissiveIntensity: 0.25,
        roughness: 0.35,
      })
    );
    flower.scale.setScalar(0.82);
    flower.position.set(0, top + 0.06, 0.04);
    flower.rotation.x = 0.45;
    g.add(flower);
    const core = new THREE.Mesh(
      BLOSSOM_CORE_GEO,
      new THREE.MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffb01f, emissiveIntensity: 0.5 })
    );
    core.scale.setScalar(0.9);
    core.position.set(0, top + 0.075, 0.11);
    g.add(core);
  } else if (type === 'petal' || type === 'prime') {
    const flower = new THREE.Mesh(
      BLOSSOM_GEO,
      new THREE.MeshStandardMaterial({
        color: species.id === 'special.sprinklepuff' ? 0xffcf4a : 0xffb3d9,
        emissive: species.id === 'special.sprinklepuff' ? 0xd88a12 : 0x8a3c66,
        emissiveIntensity: 0.25,
        roughness: 0.4,
      })
    );
    flower.scale.setScalar(1.18);
    flower.position.set(0, top + 0.06, 0.04);
    flower.rotation.x = 0.45;
    g.add(flower);
    const core = new THREE.Mesh(BLOSSOM_CORE_GEO, softMat(0xffe27a));
    core.position.set(0, top + 0.09, 0.14);
    g.add(core);
  } else if (type === 'swirl' || type === 'duskswirl' || type === 'prismswirl') {
    // Orb puffles: one thick curl that sits on the crown like a soft horn.
    const colors = type === 'duskswirl'
      ? [0x3a2f48, 0x4a3c58]
      : type === 'prismswirl'
        ? [0xff9ed8, 0x9fd8ff]
        : [new THREE.Color(species.body[0]).lerp(new THREE.Color(species.fluff), 0.5).getHex(), species.fluff];
    colors.forEach((color, i) => {
      const curl = new THREE.Mesh(
        new THREE.TorusGeometry(0.2 + i * 0.014, 0.095 - i * 0.014, 10, 24, Math.PI * 1.4),
        new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
      );
      curl.position.set(0, top + 0.1 + i * 0.06, 0.06);
      curl.rotation.set(-0.3, 0.5 - i * 0.9, 0.35);
      curl.scale.setScalar(1.3);
      g.add(curl);
    });
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshStandardMaterial({ color: colors[1], roughness: 0.85 }));
    tip.position.set(0.05, top + 0.4, 0.1);
    tip.scale.setScalar(1.25);
    g.add(tip);
  } else if (type === 'flame') {
    // Flame crown: three tongues of fire, tall in the middle.
    const fireMat = (hex, glow) => new THREE.MeshStandardMaterial({
      color: hex,
      emissive: glow,
      emissiveIntensity: 1.1,
      roughness: 0.35,
    });
    for (const [x, h, hex, glow] of [[0, 0.72, 0xffd23c, 0xff7a1a], [-0.17, 0.5, 0xff7a1a, 0xd93a0a], [0.17, 0.55, 0xff9a2a, 0xd94a0a]]) {
      const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.14, h, 8), fireMat(hex, glow));
      tongue.position.set(x, top + h * 0.42, 0.02);
      tongue.rotation.z = -x * 1.6;
      g.add(tongue);
    }
  } else if (type === 'icecrown') {
    // Ice crown: a ring of blue shards that lean outward from the crown.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const h = i % 2 ? 1.35 : 1.8;
      g.add(
        shard(
          i % 2 ? '#bfeaff' : '#e6f9ff',
          Math.sin(a) * 0.2,
          top + 0.06,
          Math.cos(a) * 0.2,
          a,
          Math.cos(a) * 0.35,
          h
        )
      );
    }
  } else if (type === 'bolt') {
    // Bolt: a flat lightning bolt standing up in the tuft.
    const shape = new THREE.Shape();
    shape.moveTo(-0.02, 0.17);
    shape.lineTo(0.07, 0.17);
    shape.lineTo(0.01, 0.03);
    shape.lineTo(0.07, 0.03);
    shape.lineTo(-0.06, -0.17);
    shape.lineTo(-0.01, 0);
    shape.lineTo(-0.07, 0);
    shape.closePath();
    const bolt = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 }),
      new THREE.MeshStandardMaterial({ color: 0xfff05a, emissive: 0xffc400, emissiveIntensity: 1.0, roughness: 0.3 })
    );
    bolt.scale.setScalar(2.2);
    bolt.position.set(0.04, top + 0.26, 0.05);
    bolt.rotation.z = 0.28;
    g.add(bolt);
  } else if (type === 'leafbloom') {
    // Leaf and flower: one leaf laid flat, a pink flower beside it.
    const leaf = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.5, 5),
      new THREE.MeshStandardMaterial({ color: 0x74c24a, roughness: 0.55 })
    );
    leaf.scale.set(1, 1, 0.3);
    leaf.position.set(-0.2, top + 0.06, -0.02);
    leaf.rotation.set(0.3, 0, 0.9);
    g.add(leaf);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xffa8d0, roughness: 0.5 })
      );
      petal.scale.set(1, 0.5, 1.4);
      petal.position.set(0.2 + Math.cos(a) * 0.1, top + 0.12, Math.sin(a) * 0.1);
      petal.rotation.y = -a;
      petal.scale.multiplyScalar(1.2);
      g.add(petal);
    }
    const heart = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffb01f, emissiveIntensity: 0.4 })
    );
    heart.position.set(0.2, top + 0.17, 0);
    g.add(heart);
  } else if (type === 'glasscrown') {
    // Glass crown: tall clear crystals with a pale blue edge, tall in the middle.
    for (const [x, z, h] of [[0, 0, 2.2], [-0.23, 0.02, 1.55], [0.23, 0.02, 1.6], [-0.12, -0.13, 1.2], [0.13, -0.13, 1.25]]) {
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.07 * h, 0.62 * h, 6),
        new THREE.MeshStandardMaterial({
          color: 0xc6ecff,
          emissive: 0x6fb8ff,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.82,
          roughness: 0.08,
          metalness: 0.15,
          flatShading: true,
        })
      );
      spike.position.set(x, top + 0.22 * h, z);
      spike.rotation.set(z * 1.6, 0, -x * 1.4);
      g.add(spike);
    }
  } else if (type === 'cloud') {
    const mat = softMat(0xffffff);
    for (const [x, y, z, s] of [
      [0, top + 0.04, 0, 0.2],
      [-0.16, top - 0.02, 0.02, 0.15],
      [0.16, top - 0.02, 0.02, 0.15],
    ]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s * 1.3, 8, 6), mat);
      puff.position.set(x * 1.3, y + 0.06, z);
      puff.scale.set(1, 0.8, 0.9);
      g.add(puff);
    }
  } else if (type === 'ice') {
    g.add(shard('#bff2ff', -0.22, top + 0.04, 0.02, 0.2, 0.5, 1.25));
    g.add(shard('#e6ffff', 0.02, top + 0.14, 0.02, 0, 0, 1.45));
    g.add(shard('#aee8ff', 0.24, top, 0.02, -0.2, -0.55, 1.1));
  } else if (type === 'crown') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.add(
        shard(
          i % 2 ? '#d9c6ff' : species.crystal,
          Math.sin(a) * 0.22,
          top + 0.02 + Math.cos(a) * 0.03,
          Math.cos(a) * 0.18,
          0,
          Math.sin(a) * 0.5,
          1.1
        )
      );
    }
  } else if (type === 'star') {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 0.18 : 0.08;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const star = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }),
      new THREE.MeshStandardMaterial({
        color: 0xfff0a8,
        emissive: 0xffd34a,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    star.position.set(0, top + 0.2, 0.02);
    star.scale.setScalar(1.4);
    g.add(star);
  } else if (type === 'halo') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.04, 8, 22),
      new THREE.MeshStandardMaterial({
        color: 0xffe27a,
        emissive: 0xffb01f,
        emissiveIntensity: 1.1,
        roughness: 0.2,
      })
    );
    halo.position.set(0, mid + 0.1, 0);
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.42, 4),
        new THREE.MeshStandardMaterial({
          color: 0xfff6cc,
          emissive: 0xffd36e,
          emissiveIntensity: 0.35,
          roughness: 0.35,
        })
      );
      wing.scale.set(1, 1, 0.25);
      wing.position.set(side * 0.46, BODY_Y + 0.18, -0.1);
      wing.scale.multiplyScalar(1.15);
      wing.rotation.z = side * 1.25;
      g.add(wing);
    }
  } else if (type === 'mothwings') {
    // Butterfly: two pairs of rounded, glassy wings and a pair of antennae.
    // Each wing gets its own iridescent tint: sky over mint.
    const wingMat = (color) => new THREE.MeshStandardMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      roughness: 0.28,
      metalness: 0.15,
      emissive: 0x2f7f8a,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
    });
    const veinMat = new THREE.MeshBasicMaterial({ color: 0x9fe6f2, transparent: true, opacity: 0.5 });
    for (const side of [-1, 1]) {
      for (const [size, x, y, rot, tint] of [[0.34, 0.44, 0.74, 0.5, 0xa6e9ff], [0.23, 0.38, 0.36, 0.95, 0xcafbe4]]) {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 12), wingMat(tint));
        wing.position.set(side * x, y, -0.06);
        wing.scale.set(1, 1.12, 0.1);
        wing.rotation.set(0, side * 0.22, side * rot);
        g.add(wing);
        const vein = new THREE.Mesh(new THREE.TorusGeometry(size * 0.55, 0.008, 5, 18), veinMat);
        vein.position.copy(wing.position);
        vein.rotation.copy(wing.rotation);
        vein.position.z += 0.02;
        g.add(vein);
      }
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 6), softMat(0xf2fbf7));
      stalk.position.set(side * 0.12, top + 0.22, 0.06);
      stalk.rotation.z = side * 0.26;
      g.add(stalk);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), softMat(0xd6f3ff));
      knob.position.set(side * 0.18, top + 0.38, 0.06);
      knob.scale.setScalar(1.25);
      g.add(knob);
    }
  } else if (type === 'ring') {
    // Eclipse: a glowing band tilted around the whole body.
    for (const [radius, thickness, color, opacity] of [[0.66, 0.02, 0xd9b8ff, 1], [0.66, 0.075, 0x8a5cff, 0.28]]) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(radius, thickness, 8, 54),
        new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity })
      );
      band.position.set(0, BODY_Y + 0.02, 0);
      band.rotation.set(0.62, 0.28, 0.1);
      g.add(band);
    }
  } else if (type === 'crescent') {
    // A thick, closed crescent: a big disc with a smaller disc cut out of it.
    // An open torus arc showed only its ends from the front.
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 0.3, 0, Math.PI * 2, false);
    const cut = new THREE.Path();
    cut.absarc(0.13, 0, 0.26, 0, Math.PI * 2, true);
    shape.holes.push(cut);
    const moon = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }),
      new THREE.MeshStandardMaterial({
        color: 0xffd98a,
        emissive: 0xffae3c,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    moon.position.set(-0.06, mid + 0.16, 0.0);
    moon.rotation.z = Math.PI * 0.18;
    moon.rotation.z = Math.PI * 0.35;
    g.add(moon);
  } else if (type === 'antler') {
    const mat = softMat(0xd9c6ff);
    for (const side of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.042, 0.42, 5), mat);
      base.position.set(side * 0.2, top + 0.18, 0);
      base.rotation.z = side * 0.3;
      g.add(base);
      for (let i = 0; i < 2; i++) {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.24, 5), mat);
        branch.position.set(side * (0.26 + i * 0.06), top + 0.34 + i * 0.1, 0);
        branch.rotation.z = side * (0.9 + i * 0.25);
        g.add(branch);
      }
    }
  } else if (type === 'fin') {
    // Shark: a dorsal fin on the crown plus a pair of small side fins.
    const finMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(species.body[1]).lerp(new THREE.Color(0x2f7fb8), 0.45),
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.44, 4), finMat);
    dorsal.scale.set(1, 1, 0.3);
    dorsal.position.set(0, back - 0.01, -0.08);
    dorsal.rotation.x = -0.34;
    dorsal.rotation.y = Math.PI / 4;
    g.add(dorsal);
    for (const side of [-1, 1]) {
      const sideFin = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 4), finMat);
      sideFin.scale.set(1, 1, 0.3);
      sideFin.position.set(side * 0.46, BODY_Y - 0.06, 0.02);
      sideFin.rotation.z = side * 1.15;
      sideFin.rotation.y = Math.PI / 4;
      g.add(sideFin);
    }
  } else if (type === 'wing') {
    // Pigeon: feathery wings on the back and a soft crest on the crown.
    const wingMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(species.body[0]).lerp(new THREE.Color(0xffffff), 0.35),
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const feather = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42 - i * 0.06, 4), wingMat);
        feather.scale.set(1, 1, 0.22);
        feather.position.set(side * (0.42 + i * 0.035), BODY_Y + 0.14 - i * 0.07, -0.14);
        feather.rotation.z = side * (1.18 + i * 0.14);
        g.add(feather);
      }
    }
    for (let i = -1; i <= 1; i++) {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 4), wingMat);
      crest.position.set(i * 0.08, top + 0.06, 0.02);
      crest.rotation.z = -i * 0.5;
      crest.scale.set(1.35, 1.6, 1.35);
      crest.rotation.x = -0.2;
      g.add(crest);
    }
  } else if (type === 'collar') {
    // Dog: a snug collar with a round tag at the front.
    // Sits low on the body: any higher and the buried ring pushes through the
    // fur as a band across the mouth.
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.05, 8, 26),
      new THREE.MeshStandardMaterial({ color: 0xff6f8f, roughness: 0.45 })
    );
    collar.position.set(0, BODY_Y - 0.34, 0);
    collar.rotation.x = Math.PI / 2 - 0.12;
    g.add(collar);
    const tag = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.03, 14),
      new THREE.MeshStandardMaterial({
        color: 0xffd34a,
        emissive: 0x8a5f10,
        emissiveIntensity: 0.3,
        metalness: 0.35,
        roughness: 0.3,
      })
    );
    tag.position.set(0, BODY_Y - 0.44, 0.4);
    tag.rotation.x = Math.PI / 2;
    g.add(tag);
  } else if (type === 'horn') {
    // Unicorn: a tapered spiral horn above the forehead.
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xffe6a8,
      emissive: 0xffb84a,
      emissiveIntensity: 0.45,
      metalness: 0.25,
      roughness: 0.3,
    });
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.098, 0.62, 8), hornMat);
    horn.position.set(0, top + 0.3, 0.04);
    horn.rotation.x = -0.12;
    g.add(horn);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.072 - i * 0.018, 0.015, 6, 14), hornMat);
      ring.position.set(0, top + 0.14 + i * 0.17, 0.04);
      ring.rotation.x = Math.PI / 2 - 0.12;
      g.add(ring);
    }
  } else if (type === 'skull') {
    // Sugar skull: a little painted skull perched on the crown.
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xfff8f2, roughness: 0.55 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), boneMat);
    head.position.set(0, top + 0.17, 0.06);
    head.scale.set(1, 1, 0.78);
    g.add(head);
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.098, 12, 8), boneMat);
    jaw.position.set(0, top + 0.06, 0.11);
    jaw.scale.set(1, 0.7, 0.8);
    g.add(jaw);
    const socketMat = new THREE.MeshStandardMaterial({ color: 0x3a1a2a, roughness: 0.8 });
    for (const side of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), socketMat);
      socket.position.set(side * 0.066, top + 0.19, 0.2);
      g.add(socket);
    }
    for (const [x, color] of [[-0.11, 0xff6fae], [0.11, 0x5fffd0]]) {
      const flower = new THREE.Mesh(
        new THREE.SphereGeometry(0.026, 8, 6),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.5 })
      );
      flower.position.set(x * 1.3, top + 0.25, 0.14);
      g.add(flower);
    }
  } else if (type === 'fox' || type === 'bunny' || type === 'owl') {
    const color = type === 'fox' ? 0xc96835 : type === 'bunny' ? 0xf0b8d7 : 0x98704e;
    const earMat = softMat(color, { side: THREE.DoubleSide });
    // These own ears stand in front of the crown marks, not on top of the
    // round Puffle ears.
    const earX = type === 'fox' ? 0.4 : 0.36;
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(
        new THREE.ConeGeometry(type === 'bunny' ? 0.14 : 0.17, type === 'bunny' ? 0.86 : 0.58, 6),
        earMat
      );
      ear.position.set(side * earX, top - 0.1 + (type === 'bunny' ? 0.4 : 0.24), 0.12);
      ear.rotation.z = side * (type === 'fox' ? -0.22 : 0.12);
      ear.scale.z = 0.45;
      g.add(ear);
      if (type === 'bunny') {
        const inner = new THREE.Mesh(
          new THREE.ConeGeometry(0.07, 0.56, 6),
          softMat(0xff9ecf, { side: THREE.DoubleSide })
        );
        inner.position.set(side * earX, top - 0.08 + 0.42, 0.19);
        inner.rotation.z = side * 0.12;
        inner.scale.z = 0.3;
        g.add(inner);
      }
    }
    if (type === 'owl') {
      const browMat = softMat(color);
      for (const side of [-1, 1]) {
        const brow = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 5), browMat);
        brow.position.set(side * 0.22, top + 0.1, 0.1);
        brow.rotation.z = side * -0.8;
        g.add(brow);
      }
    }
  } else if (type === 'raccoon') {
    const mask = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 16, 10),
      softMat(0x394252)
    );
    mask.position.set(0, BODY_Y + 0.12, 0.405);
    mask.scale.set(1.65, 0.42, 0.22);
    g.add(mask);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), softMat(0x59677b));
      ear.position.set(side * 0.33, top + 0.02, 0.06);
      ear.scale.set(0.8, 0.9, 0.45);
      g.add(ear);
    }
  } else if (type === 'bee') {
    const wingMat = softMat(0xe8f9ff, { transparent: true, opacity: 0.78, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), wingMat);
      wing.position.set(side * 0.39, BODY_Y + 0.12, -0.12);
      wing.scale.set(0.75, 1.25, 0.2);
      wing.rotation.z = side * -0.35;
      g.add(wing);
      const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.34, 6), softMat(0x68471b));
      antenna.position.set(side * 0.13, top + 0.16, 0.04);
      antenna.rotation.z = side * 0.45;
      g.add(antenna);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), softMat(0xffcf4f));
      tip.position.set(side * 0.2, top + 0.33, 0.04);
      g.add(tip);
    }
  } else if (type === 'gills') {
    const gillMat = softMat(0xff8eae, { side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const frill = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 5), gillMat);
        frill.position.set(side * (0.42 + i * 0.035), BODY_Y + 0.14 - i * 0.13, -0.03);
        frill.rotation.z = side * (1.1 + i * 0.15);
        g.add(frill);
      }
    }
  } else if (type === 'shell') {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 12, 10),
      softMat(0x47835b, { roughness: 0.85 })
    );
    shell.position.set(0, BODY_Y + 0.02, -0.34);
    shell.scale.set(1.15, 0.95, 0.55);
    g.add(shell);
    const seam = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.025, 6, 18),
      softMat(0xb9db8c)
    );
    seam.position.set(0, BODY_Y + 0.02, -0.27);
    seam.scale.set(1.2, 0.9, 0.55);
    g.add(seam);
  } else if (type === 'seashell') {
    // A pale scallop shell on the crown, like the ocean character.
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xffe6f2, roughness: 0.45 });
    const fan = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), shellMat);
    fan.position.set(0, top + 0.04, 0.04);
    fan.scale.set(1.15, 0.62, 0.9);
    fan.rotation.x = -0.5;
    g.add(fan);
    for (let i = -2; i <= 2; i += 1) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 12, Math.PI * 0.7), softMat(0xffc0dc));
      rib.position.set(0, top + 0.05, 0.05);
      rib.rotation.set(-0.5, 0, i * 0.34);
      g.add(rib);
    }
  } else if (type === 'mushroomcap') {
    // A red cap with white spots, sitting on the crown.
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      softMat(0xd93a2a, { roughness: 0.6 })
    );
    cap.position.set(0, top + 0.02, 0.02);
    cap.scale.set(1.1, 0.8, 1.1);
    g.add(cap);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.16, 12), softMat(0xfff2e0));
    stem.position.set(0, top - 0.05, 0.02);
    g.add(stem);
    for (const [sx, sy, sz, r] of [[-0.14, 0.12, 0.16, 0.05], [0.12, 0.14, 0.1, 0.045], [0.02, 0.16, -0.14, 0.04], [0.2, 0.06, -0.02, 0.035]]) {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), softMat(0xfff6ec));
      spot.position.set(sx, top + sy, sz);
      spot.scale.set(1, 0.5, 1);
      g.add(spot);
    }
  } else if (type === 'gears') {
    // Two brass gears on the crown, like the steampunk character.
    const brass = new THREE.MeshStandardMaterial({ color: 0xc08a3a, metalness: 0.6, roughness: 0.35 });
    for (const [gx, gy, gz, gr] of [[-0.12, 0.1, 0.06, 0.11], [0.14, 0.04, -0.02, 0.08]]) {
      const gear = new THREE.Mesh(new THREE.CylinderGeometry(gr, gr, 0.045, 10), brass);
      gear.position.set(gx, top + gy, gz);
      gear.rotation.x = Math.PI / 2;
      g.add(gear);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(gr * 0.32, gr * 0.32, 0.06, 8), brass);
      hub.position.copy(gear.position);
      hub.rotation.x = Math.PI / 2;
      g.add(hub);
    }
  }

  return g;
}

/**
 * The furry Puffle of the character pictures, drawn for every skin: one soft
 * ball with two round ears and four paws, a coat of fine fur, a little curl on
 * the crown, big shiny eyes with soft lids and a small nose.
 *
 * `source` is the character file: the body uses its shape, and the game's own
 * fur and face go on top of it. `parent` is where the eyes and the smile go.
 * `eyes` is filled with the eye groups, so the blink works on them.
 */
function makeFurBody(species, source, surface, eyes) {
  const group = new THREE.Group();
  // The eye sockets of the character file are left out: the Puffle wears the
  // big shiny eyes of the pictures instead.
  const inEye = (x, y, z) => Math.abs(x) < 0.32 && Math.abs(y) < 0.18 && z > 0.05;
  const coat = coatTexture(species);
  const wearSkin = species.model3d && skinHasPicture(species.modelSkin);
  const paint = (object, rough = 0.95) => {
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!material) continue;
      material.vertexColors = false;
      material.roughness = rough;
      material.metalness = 0;
      if (coat) {
        material.map = coat;
        material.color.set(0xffffff);
      }
      material.needsUpdate = true;
    }
  };
  // A fur picture skin takes the whole ball, as on the round Puffle. A skin
  // with no picture keeps the coat and only changes the eyes.
  const ball = (geo, rough) => {
    geo.computeVertexNormals();
    const mat = coat
      ? new THREE.MeshStandardMaterial({ map: coat, roughness: rough ?? 0.95, metalness: 0 })
      : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradientMap() });
    const mesh = new THREE.Mesh(geo, mat);
    if (wearSkin) paint(mesh, rough ?? 0.9);
    return mesh;
  };
  // Body, ears and tail in one ball, coloured by the coat of the species.
  const bodyGeo = roundBody(species, !!coat);
  if (!coat) {
    const top = new THREE.Color(species.body[0]);
    const bottom = new THREE.Color(species.body[1]);
    const skinTints = Array.isArray(species.patternColors) && species.patternColors.length
      ? species.patternColors.map((hex) => new THREE.Color(hex))
      : null;
    const colors = [];
    const pos = bodyGeo.attributes.position;
    const v = new THREE.Vector3();
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i);
      if (inEye(v.x, v.y - BODY_Y, v.z)) v.set(0, BODY_Y - BODY_R, 0);
      const t = THREE.MathUtils.clamp((v.y - (BODY_Y - BODY_R)) / (BODY_R * 2), 0, 1);
      if (species.rainbow) rainbowFurColor(v.x / BODY_R, (v.y - BODY_Y) / BODY_R, v.z / BODY_R, c);
      else c.copy(bottom).lerp(top, Math.pow(t, 1.15));
      if (species.pattern && species.pattern !== 'plain') {
        const nx = v.x / BODY_R;
        const ny = (v.y - BODY_Y) / BODY_R;
        const nz = v.z / BODY_R;
        const dense = PATTERN_DENSITY[species.pattern] || 1;
        const k = faceMask(nx, ny, nz, patternMask(species.pattern, nx, ny, nz, (species.patternScale || 1) * dense));
        if (k > 0) {
          const tint = skinTints ? patternTint(species.pattern, nx, ny, nz, (species.patternScale || 1) * dense, skinTints) : top;
          c.lerp(tint, Math.min(0.95, k * (species.patternStrength || 0.18) * 3));
        }
      }
      colors.push(c.r, c.g, c.b);
    }
    bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  const body = ball(bodyGeo, 0.95);
  group.add(body);
  // Four little paws under the ball, as in the pictures.
  for (const [x, z] of [[-0.26, 0.3], [0.26, 0.3], [-0.24, -0.24], [0.24, -0.24]]) {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(BODY_R * 0.17, 12, 10), body.material.clone ? body.material.clone() : body.material);
    if (body.material.map) {
      paw.material.map = body.material.map;
      paw.material.color.set(0xffffff);
    } else {
      paw.material.vertexColors = false;
      paw.material.color.set(species.body[1]);
      if (paw.material.isToonMaterial || paw.material.gradientMap === undefined) {
        paw.material = new THREE.MeshToonMaterial({ color: species.body[1], gradientMap: toonGradientMap() });
      }
    }
    paw.position.set(x, body.material.map ? 0.09 : 0.085, z);
    paw.scale.set(1, 0.85, 1.1);
    group.add(paw);
  }
  // The whole head is a soft ball of fur, the soft skirt of the pictures.
  // Fur: the tuft coat of the skin, on the ball, the ears and the tail. A
  // knitted or glass coat shows its own surface, so it takes no tufts.
  if (!species.glass && !KNITTED_COATS.has(species.pattern)) plushCoat(species, group, null);
  // The curl on the crown, in the colour of the coat under it.
  crownCurl(species, group);
  // Big shiny eyes with a soft lid, and a small nose and smile below them.
  faceModel(species, group, surface, eyes);
  return group;
}

function buildImportedPuffle(species, source) {
  // A Candy Rush character uses its own model shape. Its colours come from
  // its species palette, because most of those GLB files have no colour data.
  const pivot = new THREE.Group();
  const root = new THREE.Group();
  const inner = new THREE.Group();
  pivot.add(root);
  root.add(inner);
  inner.position.y = 0.02;
  pivot.scale.setScalar(PUFFLE_SCALE);

  // The character file gives the shape only. The Puffle wears the picture of
  // its skin, or its own plain coat, and the game's own eyes and smile.
  const model = source.clone(true);
  const turntable = new THREE.Group();
  // A skin picture goes round the body, so every mesh gets map coordinates
  // built from its shape, even when the file has some of its own.
  // A picked body colour (species.dye) also takes the place of the file's own confetti texture.
  const paintedSkin = !!(species.coatPicture || species.furImage || species.modelSkin || species.dye);
  // The map of the file itself, copied by every clone. A skin picture replaces
  // it; a skin with no picture keeps it.
  let sourceMap = null;
  model.traverse((object) => {
    if (object.isMesh && object.material && !sourceMap) sourceMap = object.material.map || null;
  });
  // The file's own texture is kept on every plain Puffle, not on a chosen skin.
  const keepFileTexture = !!sourceMap && !paintedSkin;
  // A textured file already has its own map coordinates for its atlas. Keep
  // them when its own texture is drawn; new coat pictures still wrap round.
  model.traverse((object) => {
    if (object.isMesh && object.geometry && !keepFileTexture) object.geometry = coatUvGeometry(object.geometry);
  });
  // The picture of the skin: the player's coat picture, or the skin's fur.
  // It goes on the shared material, before any copy, so a copy that ignores a
  // map still takes the picture.
  const coatImage = coatPicture(species.coatPicture);
  const furImage = coatImage ? null : furTexture(species.furImage || species.modelSkin);
  // One picture for the whole body: the coat picture of a skin, or the fur
  // picture of the Puffle laid over its own colour.
  const tint = coatColourTexture(species);
  // A fur skin with no picture keeps the colour of its skin.
  const skinPicture = coatImage || (species.coatPicture ? null : furImage ? furWithColour(furImage, tint) : tint);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const extent = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(extent) || extent <= 0) {
    if (typeof window !== 'undefined') window.__whyNull = { extent, size: size.toArray(), meshes: (() => { let n = 0; model.traverse((o) => { if (o.isMesh) n += 1; }); return n; })() };
    return null;
  }
  const scale = 0.94 / extent;
  model.scale.multiplyScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  model.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    if (object.geometry) object.geometry.userData.shared = true;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const clones = materials.map((material) => material.clone());
    object.material = Array.isArray(object.material) ? clones : clones[0];
    for (const material of clones) {
      // The body takes the game's own simple, satin coat. It draws the skin
      // picture as it is, with no extras from the file.
      material.vertexColors = false;
      material.roughness = 0.85;
      material.metalness = 0;
      material.aoMap = null;
      material.emissiveMap = null;
      material.alphaTest = 0;
      material.aoMapIntensity = 1;
      material.normalMap = null;
      material.envMap = null;
      // The file's own roughness picture stops the skin picture from drawing,
      // so the body keeps one picture only.
      material.roughnessMap = null;
      material.metalnessMap = null;
      // The picture of the skin, or the plain coat of the Puffle. A texture the
      // clone also took as its map belongs to the file, and goes.
      // A plain Puffle keeps the texture of the model file itself. A chosen skin
      // still paints its own picture over the body.
      material.map = keepFileTexture ? sourceMap : (skinPicture || (material.map === sourceMap ? null : material.map) || null);
      material.color.set(skinPicture || keepFileTexture ? 0xffffff : 0xf7f6f3);
      // A dark coat keeps light of its own colour, so its fur still shows.
      if (skinPicture && !keepFileTexture) {
        material.emissive.set(species.body?.[0] || '#ffffff');
        material.emissiveMap = skinPicture;
        material.emissiveIntensity = 0.35;
      }
      // The body is drawn from the outside only, so no inner surface shows at
      // a close look.
      material.transparent = false;
      material.alphaMap = null;
      material.side = skinPicture ? THREE.FrontSide : THREE.DoubleSide;
      // A glowing coat lights its own body.
      if (GLOW_COATS.has(species.coatPicture)) {
        material.emissive.set(0x2a6a1a);
        material.emissiveIntensity = 0.55;
      }
      material.needsUpdate = true;
    }
  });
  turntable.add(model);
  inner.add(turntable);
  // Inherited mutations are real 3D attachments, not just palette accents.
  addGenomeOrnaments(inner, species);
  // The face sits on the front of the head of the file. The head is measured
  // from the parts of the file, turned to face the camera, so the eyes are
  // never too big and always on the front.
  model.updateMatrixWorld(true);
  model.traverse((object) => { if (object.isMesh) object.geometry.computeBoundingBox(); });
  const world = headBox(model);
  const headSpan = Math.max(1e-6, Math.max(world.max.x - world.min.x, (world.max.y - world.min.y) * 0.7)) * 0.5;
  // Two measures of the ball of the head: the back of it, and the height where
  // the file keeps its own eyes (a point on the front).
  let back = world.max.z;
  let eyeLine = world.min.y + (world.max.y - world.min.y) * 0.5;
  model.traverse((object) => {
    const mesh = object.isMesh ? object : null;
    const geo = mesh && mesh.geometry;
    if (!geo || !geo.attributes?.uv) return;
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    let seen = false;
    for (let i = 0; i < p.count; i += 1) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      if (u > 0.455 && u < 0.545 && v > 0.215 && v < 0.275) {
        eyeLine = p.getY(i) * mesh.matrixWorld.elements[5] + mesh.matrixWorld.elements[13];
        seen = true;
        break;
      }
    }
    if (seen) {
      let low = Infinity;
      for (let i = 0; i < p.count; i += 1) low = Math.min(low, p.getZ(i));
      back = low * mesh.matrixWorld.elements[10] + mesh.matrixWorld.elements[14];
    }
  });
  const surface = {
    bounds: { min: { x: -headSpan, y: world.min.y }, max: { x: headSpan, y: world.max.y } },
    // A round head: the front at the given place across and up the head.
    frontZ: (x, y) => {
      const low = world.min.y + headSpan * 2 * (0.44 + 0.14);
      const across = Math.min(1, Math.abs(x) / headSpan);
      const up = Math.min(1, Math.abs(y - low) / headSpan);
      return world.max.z - headSpan * 0.08 + Math.sqrt(Math.max(0, 1 - across * across - up * up * 0.6)) * headSpan * 0.02;
    },
    // The lid of each eye takes the picture under it.
    lidMap: skinPicture || null,
    // A dark mark on a dark coat turns light, so the face still reads.
    markColour: playableInk(species),
    // The size of the face and the height of the eyes on the head: pupils sit
    // just under the middle, where the model has its own eyes.
    eyeSize: headSpan * 0.34,
    faceY: world.min.y + headSpan * 2 * (0.44 + 0.14),
    faceSpread: headSpan * 0.55,
    // The head is big, so the eyes hang a little proud of it, clear of the fur.
    faceOut: 0.06,
    lidColour: '#3a1230',
    pupilColour: 0x1a0c22,
  };
  // The eyes take the colour of the skin: the coat picture's own colour, or
  // the iris of the skin. The file's own eyes are under the picture.
  const skinEye = coatIris(species.coatPicture) || (paintedSkin ? species.iris || species.eyeColor || '' : '');
  const eyes = [];
  // A textured file brings its own painted face, so keep those eyes alone.
  // When a skin or body colour replaces the file's picture, add the game's
  // eye rig so the Puffle still has eyes that stay on its face.
  if (!keepFileTexture || species.gameEyes) {
    eyesOnlyModel(turntable, headSpan, world, back, eyeLine, skinEye ? { ...species, iris: skinEye } : species);
  }

  if (!blobShadowTex) blobShadowTex = softCircleTexture(128, 0.35);
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: blobShadowTex,
      color: species.aura,
          transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
  aura.scale.setScalar(1.9);
  aura.position.set(0, 0.47, -0.08);
  inner.add(aura);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: blobShadowTex,
      color: species.aura,
          transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
  glow.scale.setScalar(0.9);
  glow.position.set(0, 0.9, 0.1);
  inner.add(glow);

  // No hat, crown or flower sits on the 3D model: the coat is the whole look.
  const crownMark = false;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ visible: false }));
  crystal.visible = false;
  crystal.userData.noSkin = true;
  inner.add(crystal);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.05),
    new THREE.MeshBasicMaterial({
      map: blobShadowTex,
      color: 0x4a2b52,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  shadow.userData.noSkin = true;
  pivot.add(shadow);

  // A Candy Rush character is already complete: its card draws it as it is.
  if (species.model) pivot.userData.keepLook = true;
  return {
    pivot,
    root,
    inner,
    aura,
    orbit: new THREE.Group(),
    crystal,
    glow,
    shadow,
    speciesId: species.id,
    // True when the Puffle wears its own mark on the head.
    headMark: crownMark,
    rig: { eyes, paws: [], feet: [], crest: null },
    spinAura: null,
    anim: { blinkT: 0, nextBlink: 1.5 + Math.random() * 2.5 },
  };
}

export function buildPuffle(species, importedModel = null) {
  // The new 3D model file is the only body. It enters plain, with no skin.
  const characterFile = importedModel || PUFFLE_FILE;
  if (characterFile) {
    const imported = buildImportedPuffle(species, characterFile);
    if (imported) return imported;
  }

  const pivot = new THREE.Group();
  const root = new THREE.Group();
  const inner = new THREE.Group();
  pivot.add(root);
  root.add(inner);
  inner.position.y = 0.02;
  pivot.scale.setScalar(PUFFLE_SCALE);

  // body + cartoon outline
  const bodyGeo = gradientBody(species);
  // Cartoon body: flat bands of colour, no gloss. A glass coat keeps its shine.
  const bodyMat = species.glass
    ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 })
    : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradientMap() });
  // Glass coat: clear fur, a low facet level and polished like cut crystal.
  if (species.glass && !species.furImage) {
    bodyMat.transparent = true;
    bodyMat.opacity = 0.78;
    bodyMat.roughness = 0.14;
    bodyMat.metalness = 0.12;
    bodyMat.envMapIntensity = 1.4;
  }
  // A painted coat: the fur picture covers the whole body, so the tie-dye and
  // glitter coats keep their look instead of flattening to one colour.
  // A skin that dresses a 3D model also keeps its picture on the plain Puffle.
  const painted = species.furImage || species.modelSkin
    ? furTexture(species.furImage || species.modelSkin)
    : null;
  if (painted) {
    bodyMat.vertexColors = false;
    bodyMat.color.set(0xffffff);
    bodyMat.map = painted;
    bodyMat.roughness = 0.74;
  }
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = BODY_Y;
  body.castShadow = true;
  bodyGeo.computeBoundingBox();
  inner.add(body);
  const faceSurface = faceSurfaceSampler(bodyGeo, inner.position.y);

  const outline = new THREE.Mesh(
    bodyGeo,
    new THREE.MeshBasicMaterial({ color: toonInk(species.body[1]), side: THREE.BackSide })
  );
  outline.position.y = BODY_Y;
  outline.scale.setScalar(1.05);
  inner.add(outline);

  // rig parts the animation drives
  const eyes = [];
  const paws = [];
  const feet = [];
  // A small tuft of fur on the crown, one shade lighter than the body.
  // Every skin gets one, as the hop bounce swings it.
  const crest = new THREE.Group();
  {
    const tuftMat = toonMat(new THREE.Color(species.fluff || species.body[0]).lerp(new THREE.Color(0xffffff), 0.12));
    for (let i = -1; i <= 1; i += 1) {
      const strand = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34 - Math.abs(i) * 0.07, 7), tuftMat);
      strand.position.set(i * 0.1, 0.12 - Math.abs(i) * 0.04, 0.05);
      strand.rotation.z = -i * 0.6;
      strand.rotation.x = -0.3;
      strand.scale.z = 0.7;
      crest.add(strand);
    }
    crest.position.set(0, BODY_Y + BODY_R * 0.9, 0.05);
    inner.add(crest);
  }
  // Bold hair spikes round the crown and the sides, like the cartoon Puffle.
  if (TOON) toonSpikes(species, inner);

  // White face patch: the big soft cloud of the cartoon Puffle. It sits just
  // proud of the body, so the eyes and smile read on clean white.
  if (TOON) toonFace(inner, faceSurface);

  // belly, paws, feet
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 14, 10),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(species.belly).lerp(new THREE.Color(0xffffff), 0.15),
      roughness: 0.85,
    })
  );
  belly.scale.set(1, 0.55, 0.24);
  belly.position.set(0, 0.235, 0.44);
  if (!TOON) inner.add(belly);

  for (const side of [-1, 1]) {
    // Short round arms tucked against the ball, like the plush picture.
    const paw = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      softMat(species.fluff)
    );
    paw.position.set(side * 0.42, 0.3, 0.16);
    paw.scale.set(0.85, 1, 0.85);
    paw.userData.rest = paw.position.clone();
    inner.add(paw);
    paws.push(paw);

    // Small round feet peeking out under the ball, a little bigger so they
    // show from the run camera.
    const foot = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 12, 10),
      new THREE.MeshStandardMaterial({ color: species.body[1], roughness: 0.7 })
    );
    foot.position.set(side * 0.2, 0.045, 0.24);
    foot.scale.set(1, 0.68, 1.2);
    foot.userData.rest = foot.position.clone();
    inner.add(foot);
    feet.push(foot);

    const width = faceSurface.bounds.max.x - faceSurface.bounds.min.x;
    const height = faceSurface.bounds.max.y - faceSurface.bounds.min.y;
    const cheekX = side * width * 0.30;
    const cheekY = BODY_Y - inner.position.y - height * 0.029;
    const cheek = new THREE.Mesh(
      new THREE.SphereGeometry(width * 0.072, 10, 8),
      new THREE.MeshStandardMaterial({ color: species.cheek, roughness: 0.8 })
    );
    cheek.position.set(cheekX, cheekY, faceSurface.frontZ(cheekX, cheekY));
    cheek.scale.set(1, 0.62, 0.35);
    if (!TOON) inner.add(cheek);

    eyes.push(eye(species, side, inner, faceSurface));
  }

  // Rainbow details: coloured paw pads, coloured feet and a bead halo.
  if (species.rainbowDetails) {
    const hues = [0.95, 0.08, 0.16, 0.33, 0.55, 0.75];
    const rainbowMat = (i, light = 0.62) => new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(hues[i % hues.length], 0.92, light),
      roughness: 0.5,
    });
    paws.forEach((paw, i) => { paw.material = rainbowMat(i); });
    feet.forEach((foot, i) => { foot.material = rainbowMat(i + 3, 0.58); });
    const halo = new THREE.Group();
    for (let i = 0; i < 6; i += 1) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(0.3, 0.032, 8, 10, Math.PI / 3),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color().setHSL(hues[i], 0.95, 0.62),
          emissive: new THREE.Color().setHSL(hues[i], 0.95, 0.5),
          emissiveIntensity: 0.6,
          roughness: 0.35,
        })
      );
      arc.rotation.z = (i / 6) * Math.PI * 2;
      halo.add(arc);
    }
    halo.rotation.x = -0.38;
    halo.position.set(0, EAR_Y + EAR_R + 0.46, -0.04);
    halo.scale.setScalar(1.3);
    inner.add(halo);
  }

  // Sonic Rush spin ball: a soft glow shell and two speed rings, shown only
  // while the Puffle rolls. They sit on the body, so they spin with it. They
  // stay small and faint, so the spinning Puffle still shows through them.
  const spinAura = new THREE.Group();
  {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.018, 6, 24), ringMat);
    ring1.rotation.y = Math.PI / 2;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.015, 6, 24), ringMat);
    ring2.rotation.set(Math.PI / 3, Math.PI / 2, 0);
    spinAura.add(shell, ring1, ring2);
    spinAura.position.y = BODY_Y;
    spinAura.visible = false;
    inner.add(spinAura);
  }

  noseAndSmile(inner, faceSurface, species);
  // On the text model the eyes sit on the fur coat, so they are collected
  // there and the Puffle's own eyes are not drawn.
  if (!species.glass) eyes.length = 0;
  else for (const side of [-1, 1]) eyes.push(eye(species, side, inner, faceSurface));
  if (species.rainbow) rainbowSprinkles(inner, faceSurface);
  faceSurface.dispose();
  // Every Puffle in the pictures is a soft furry ball with two round ears, a
  // little curl on the crown, big shiny eyes and a small nose. A painted coat
  // keeps its picture, so the fur lobes stay off it.
  if (!species.furImage && !species.modelSkin) furFringe(species, inner);
  // A glass coat has its own cut facets, so it takes no fur. The eyes of the
  // Puffle live in the fur coat of the model, so they blink there.
  if (!species.glass) plushCoat(species, inner);
  crownCurl(species, inner);
  // No hat, crown or flower sits on the round Puffle either.
  const headMark = false;

  // Glass coat: a scatter of crystal facets on the body, so it reads as cut
  // glass and not only as clear fur.
  if (species.glass) {
    const facetRand = (i) => Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1;
    const facets = new THREE.Group();
    for (let i = 0; i < 26; i++) {
      const y = facetRand(i) * 1.7 - 0.85;
      const a = facetRand(i + 40) * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - (y / 0.92) ** 2)) * BODY_R * 0.985;
      const size = 0.07 + facetRand(i + 90) * 0.09;
      const facet = new THREE.Mesh(
        new THREE.OctahedronGeometry(size, 0),
        new THREE.MeshStandardMaterial({
          color: 0xdff4ff,
          emissive: 0x7fc8ff,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.55,
          roughness: 0.08,
          metalness: 0.2,
          flatShading: true,
        })
      );
      facet.scale.set(1, 1.25, 0.55);
      facet.position.set(Math.cos(a) * r, BODY_Y + y, Math.sin(a) * r);
      facet.lookAt(0, BODY_Y, 0);
      facets.add(facet);
    }
    inner.add(facets);
  }

  // The forehead crystal is not part of the look of the pictures, so it stays
  // hidden. The object is always made, because the animation turns it.
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ visible: false }));
  crystal.visible = false;
  crystal.userData.noSkin = true;
  inner.add(crystal);

  const glowTex = softCircleTexture(128, 0.5);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: species.aura,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glow.scale.setScalar(0.5);
  glow.position.set(0, BODY_Y + 0.38, 0.33);
  glow.visible = crystal.visible;
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOSSOM_GEO, BLOSSOM_CORE_GEO, PETAL_GEO, softCircleTexture } from './shapes.js';
import furSpectrum from './assets/fur-spectrum.jpg';
import furBabyRainbow from './assets/fur-babyrainbow.jpg';
import furHolo from './assets/fur-holo.jpg';
import furGlitterSwirl from './assets/fur-glitterswirl.jpg';
import { coatIris, coatPicture, coatTexture, furPictureUrl, FUR_SKIN_URLS, GLOW_COATS, skinHasPicture } from './model-skins.js';
import { faceModel } from './puffle-face.js';
import { faceMask, patternMask, patternTint } from './puffle-patterns.js';
import { movementAnimationPose, rollingAnimationPose } from './roll-animation.js';
import { addGenomeOrnaments } from './genome-ornaments.js';

/** Painted fur coats: the body wears the picture instead of a flat colour. */
const FUR_IMAGES = {
  spectrum: furSpectrum,
  ...FUR_SKIN_URLS,
  babyrainbow: furBabyRainbow,
  holo: furHolo,
  glitterswirl: furGlitterSwirl,
};
const furTextures = new Map();
const coatColourTextures = new Map();

/**
 * The colour of a painted coat, from the two colours of the Puffle, laid under
 * its picture. The picture gives the pattern; this gives the colour of the
 * skin when the picture is pale. The left of the layer is the front of the
 * body, so the two colours split down the middle of the face.
 */
function coatColourTexture(species) {
  const key = `${species.id || ''}|${(species.body || []).join(',')}`;
  if (coatColourTextures.has(key)) return coatColourTextures.get(key);
  const low = species.body?.[1] || '#ffffff';
  const high = species.body?.[0] || low;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const sky = ctx.createLinearGradient(0, size, 0, 0);
  sky.addColorStop(0, low);
  sky.addColorStop(0.5, low);
  sky.addColorStop(1, high);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  coatColourTextures.set(key, texture);
  return texture;
}

/**
 * Map coordinates for a picture made by coatTexture: the height of the Puffle
 * runs up the picture, so every part of the coat finds its own colour.
 */
function coatUv(geo) {
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, 0.5, THREE.MathUtils.clamp((pos.getY(i) - BODY_Y) / (BODY_R * 2) + 0.5, 0, 1));
  }
  uv.needsUpdate = true;
}

/** Wrap a fur picture right round the ball, seam at the back. */
function sphereUv(geo) {
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uv.setXY(i, Math.atan2(z, x) / (Math.PI * 2) + 0.5, y / (BODY_R * 2) + 0.5);
  }
  uv.needsUpdate = true;
}

/**
 * Map coordinates for a coat picture on the model file, built from its shape.
 * The picture wraps round the body: left to right by the angle round the middle,
 * and top to bottom by the height. The model file has no map coordinates of its
 * own, so this copy gets them.
 */
const coatUvGeometries = new WeakMap();
function coatUvGeometry(source) {
  if (coatUvGeometries.has(source)) return coatUvGeometries.get(source);
  const geometry = source.clone();
  const pos = geometry.getAttribute('position');
  if (!pos) return source;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const height = Math.max(1e-6, box.max.y - box.min.y);
  const midX = (box.max.x + box.min.x) / 2;
  const midZ = (box.max.z + box.min.z) / 2;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i) - midX;
    const y = pos.getY(i);
    const z = pos.getZ(i) - midZ;
    uv[i * 2] = Math.atan2(x, z) / (Math.PI * 2) + 0.5;
    uv[i * 2 + 1] = THREE.MathUtils.clamp((y - box.min.y) / height, 0, 1);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  coatUvGeometries.set(source, geometry);
  return geometry;
}

/**
 * The fur picture of a Puffle laid over its own colours: the colour of the
 * skin shows through the fur, so the coat is never one flat colour. The
 * picture is drawn once per skin and kept.
 */
const furWithColourCache = new Map();
function furWithColour(picture, tint) {
  if (!picture) return null;
  const key = picture.uuid + '|' + (tint ? tint.uuid : '');
  if (furWithColourCache.has(key)) return furWithColourCache.get(key);
  const image = picture.image;
  const colour = tint && tint.image;
  if (!image || !image.width) return picture;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return picture;
  if (colour) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(colour, 0, 0, size, size);
    // The fur picture darkens the colour of the skin; it never adds light.
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.9;
    ctx.drawImage(image, 0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  if (!colour) ctx.drawImage(image, 0, 0, size, size);
  coverFileFace(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  furWithColourCache.set(key, texture);
  return texture;
}

/**
 * The file has its own eyes, nose and smile in the middle of the front of the
 * picture. The skin brings its own eyes, so the file's face is painted out
 * with the fur around it. Only the skin's eyes then show.
 */
function coverFileFace(ctx, size) {
  // The face sits in the middle of the front, from the eyes down to the mouth.
  // The eyes of the file sit low in the middle of the picture, with the nose
  // and the smile under them.
  const left = Math.round(size * 0.33);
  const top = Math.round(size * 0.79);
  const width = Math.round(size * 0.34);
  const height = Math.round(size * 0.19);
  // Fur from the side of the picture fills the face. It is the same fur, so
  // the patch has no edge and no face of the file shows.
  const fromX = Math.round(size * 0.68);
  ctx.drawImage(ctx.canvas, fromX, top, width, height, left, top, width, height);
  ctx.drawImage(ctx.canvas, fromX, top, width, height, left, top, width, height);
}

/**
 * The box of the head of the file, in world units: the upper half of the body,
 * with the body turned to face the camera.
 */
function headBox(model) {
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  model.traverse((object) => {
    if (!object.isMesh || !object.geometry.boundingBox) return;
    part.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld);
    box.union(part);
  });
  const size = box.getSize(new THREE.Vector3());
  // The head is the top half of the body; the front is the wide side.
  const top = box.max.y;
  const low = box.min.y + (top - box.min.y) * 0.46;
  const half = Math.max(size.x, size.z) * 0.5;
  const midZ = (box.max.z + box.min.z) / 2;
  return new THREE.Box3(
    new THREE.Vector3(-half, low, midZ - half),
    new THREE.Vector3(half, top, midZ + half)
  );
}

/**
 * The eyes of the game, on the head of the model file. They measure the head
 * of the file, so they sit on the face at any size.
 */
function eyesOnlyModel(parent, headSpan, world, back, eyeLine, species) {
  const eyeR = headSpan * 0.19;
  // On the face of the ball, low on the head, near the middle of the face.
  const y = world.min.y + (world.max.y - world.min.y) * 0.24;
  // The face of the ball is the side away from the back of the head.
  const front = back < 0 ? 1 : -1;
  const radius = Math.abs(back);
  const across = 0.34;
  const colour = new THREE.Color(species.iris || '#ffffff');
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    // The eye rig belongs to the character: skins and colours never touch it.
    g.userData.eyeRig = true;
    g.name = 'puffleEye';
    // In front of the file's own eyes: clear of the fur, on the face.
    g.position.set(side * radius * across, y, front * (radius * 0.92 + eyeR * 0.35));
    parent.add(g);
    // Keep the eye edge distinct from every fur colour and skin texture.
    const eyeRim = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR * 1.12, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0x35213d })
    );
    eyeRim.scale.set(1, 1.1, 0.75);
    eyeRim.position.z = -eyeR * 0.12;
    g.add(eyeRim);
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR, 20, 16),
      new THREE.MeshStandardMaterial({ color: colour, roughness: 0.18, metalness: 0.05 })
    );
    ball.scale.set(1, 1.1, 0.75);
    g.add(ball);
    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(eyeR * 0.6, 16, 14),
      new THREE.MeshStandardMaterial({ color: 0x14101e, roughness: 0.1 })
    );
    pupil.position.z = eyeR * 0.5;
    pupil.scale.set(1, 1.05, 0.6);
    g.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.2, 10, 8), white);
    glint.position.set(-eyeR * 0.3, eyeR * 0.34, eyeR * 0.62);
    g.add(glint);
    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(eyeR * 0.1, 8, 6), white);
    glint2.position.set(eyeR * 0.32, -eyeR * 0.3, eyeR * 0.62);
    g.add(glint2);
  }
}

/**
 * The colour of the nose and the smile: a dark ink, or a light one when the
 * coat is darker than it.
 */
function playableInk(species) {
  const coat = new THREE.Color(species.body?.[1] || '#ffffff');
  const light = 0.2126 * coat.r + 0.7152 * coat.g + 0.0722 * coat.b;
  return light < 0.2 ? 0xf6ecff : 0x4a2030;
}

function furTexture(key) {
  const url = FUR_IMAGES[key] || furPictureUrl(key);
  if (!url) return null;
  let tex = furTextures.get(key);
  if (!tex) {
    tex = new THREE.TextureLoader().load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.center.set(0.5, 0.5);
    furTextures.set(key, tex);
  }
  return tex;
}

/**
 * A Sprite Hollow puffle: a soft pastel spirit ball with a fluffy silhouette,
 * big glossy eyes, blush, a forehead crystal and a species headpiece.
 * The root origin sits at its feet, so squash scales toward the ground.
 */

const BODY_R = 0.52;
const BODY_Y = 0.56;
// The spirit is only about a metre tall, so it reads as a speck from the run
// camera. Scale the whole pivot (the animation drives root/inner scales).
const PUFFLE_SCALE = 1.3;
const FUR_DETAIL = window.matchMedia('(pointer: coarse)').matches ? 560 : 1150;
// Plush coat: a soft shell of fur over the body, ears and tail. One draw call
// per Puffle, and fewer strands on a phone so the frame rate stays up.
const PLUSH_STRANDS = window.matchMedia('(pointer: coarse)').matches ? 1500 : 2600;
// A flat cap with eight sides reads round and soft, and costs the same as a
// four-sided spike.
const PLUSH_SIDES = 8;
// Short, thick strands: the sheet's fur is dense and soft, not spiky.
const PLUSH_LEN = 0.072;
const PLUSH_R = 0.036;
// Fur grows out of a gentle shell, not the hard ball, so the coat is thick.
const PLUSH_SHELL = 1.04;
// Fast graphics mode: fewer, simpler strands. The game sets the flag.
let fastGraphics = false;
const strandCount = (base) => Math.round(base * (fastGraphics ? 0.3 : 1));
// The new 3D model file, found by the flag that main.js sets, so every Puffle
// uses it even when no file is passed in.
let PUFFLE_FILE = null;
export function setPuffleFile(model) {
  PUFFLE_FILE = model;
}

export const setFastGraphics = (on) => {
  fastGraphics = !!on;
};
export const isFastGraphics = () => fastGraphics;

let blobShadowTex = null;
const softMat = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, ...extra });

/* ── cartoon style ───────────────────────────────────────────────
   The look of the classic cartoon Puffle: flat colour in three light bands,
   a dark outline, a white face patch, black eyes and bold hair spikes. */
const TOON = true;
let toonGradient = null;
/** Three light bands, so the shading reads as flat cartoon colour. */
function toonGradientMap() {
  if (toonGradient) return toonGradient;
  const data = new Uint8Array([120, 120, 120, 255, 190, 190, 190, 255, 255, 255, 255, 255]);
  toonGradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  toonGradient.minFilter = THREE.NearestFilter;
  toonGradient.magFilter = THREE.NearestFilter;
  toonGradient.generateMipmaps = false;
  toonGradient.needsUpdate = true;
  return toonGradient;
}
const toonMat = (color, extra = {}) =>
  new THREE.MeshToonMaterial({ color, gradientMap: toonGradientMap(), ...extra });
/** The dark ink line round the body, drawn from the body colour. */
function toonInk(color, amount = 0.55) {
  return new THREE.Color(color).multiplyScalar(0.55).lerp(new THREE.Color(0x12333f), amount);
}

function displace(geo) {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const d = v.length();
    // A round ball with only a soft wobble, like a plush toy.
    const n = 1 + 0.012 * Math.sin(v.y * 9 + v.x * 6) + 0.01 * Math.sin(v.z * 11 - v.y * 5);
    v.multiplyScalar((BODY_R * n) / d);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
}

/** Fur colour at a point on the ball: the coat gradient, or the rainbow coat. */
function furColor(species, dir, fluffMix, target) {
  if (species.rainbow) return rainbowFurColor(dir.x, dir.y, dir.z, target);
  const t = THREE.MathUtils.clamp((dir.y + 1) / 2, 0, 1);
  return target
    .set(species.body[1])
    .lerp(new THREE.Color(species.body[0]), Math.pow(t, 1.15))
    .lerp(new THREE.Color(species.fluff), fluffMix);
}

/* ── body parts ──────────────────────────────────────────────────
   Every Puffle is one round ball with two round ears and a round tail. The
   place of each part is written once here, and the body, the plush coat and
   the painted coat all read it from this map. */
// Big round bear ears, set wide on the head so they read as two ears, like the
// character sheet.
const EAR_R = BODY_R * 0.42;
const EAR_X = BODY_R * 0.6;
const EAR_Y = BODY_Y + BODY_R * 0.78;
const TAIL_R = BODY_R * 0.27;
// A small round tuft low on the back: the cartoon Puffle shows only a soft bump
// from behind.
const TAIL_POS = new THREE.Vector3(0, BODY_Y - BODY_R * 0.5, -BODY_R * 0.98);

// Coats with their own surface, like knitted yarn or smooth glass. They take
// no tufts of fur.
const KNITTED_COATS = new Set(['knit', 'chunkyknit', 'cable']);

// How fine each pattern is. Above 1 the marks are small, below 1 they are
// bigger, so every coat reads on the round body.
const PATTERN_DENSITY = {
  speckle: 2.2, sugared: 1, sparkle: 1.8, goldstars: 1.6, spots: 1.5, rings: 1.3,
  stripes: 1.3, checker: 1, starfield: 1.4, embervein: 0.8, doodle: 1,
  gummy: 1, bokeh: 1, streaks: 0.8, swirl: 1.2, patches: 1.2, prismpelt: 0.9,
  rainbowfleece: 0.9, oilslick: 1, sunburst: 0.9,
};

/** One round ear, at its place on the head (not yet coloured). */
function earGeometry(side) {
  const geo = new THREE.SphereGeometry(EAR_R, 18, 14);
  geo.scale(1, 1, 0.78);
  geo.translate(side * EAR_X, EAR_Y, -0.02);
  geo.userData.part = 'ear';
  return geo;
}

/** The round tail at the back (not yet coloured). */
function tailGeometry() {
  const geo = new THREE.SphereGeometry(TAIL_R, 16, 12).translate(TAIL_POS.x, TAIL_POS.y, TAIL_POS.z);
  geo.userData.part = 'tail';
  return geo;
}

/** Gives a geometry one flat colour, so it can merge with a vertex-coloured body. */
function tintGeometry(geo, color) {
  const arr = new Float32Array(geo.attributes.position.count * 3);
  for (let k = 0; k < arr.length; k += 3) color.toArray(arr, k);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  return geo;
}

/** Merges the parts into one geometry and frees the pieces. */
function mergeParts(parts, fallback) {
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged || fallback;
}

/**
 * The round plush body every Puffle wears: one ball, two round ears on top
 * and a round tail at the back, merged into one geometry. A painted coat
 * (`painted`) keeps its fur picture, so its ears and tail take flat colours.
 */
function roundBody(species, painted = false) {
  const geo = new THREE.SphereGeometry(BODY_R, painted ? 48 : 40, painted ? 32 : 28);
  displace(geo);
  const top = new THREE.Color(species.body[0]);
  const bottom = new THREE.Color(species.body[1]);
  const wrap = (g) => {
    // The ball is coloured by the gradient later; it only needs the attribute
    // now so the ears and tail merge with it. Ears take the top colour (they
    // sit high on the head) and the tail takes the bottom colour.
    if (!painted && g === geo) {
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
      return g;
    }
    return tintGeometry(g, g.userData.part === 'tail' ? bottom : top);
  };
  const parts = [wrap(geo)];
  for (const side of [-1, 1]) parts.push(wrap(earGeometry(side)));
  parts.push(wrap(tailGeometry()));
  const merged = mergeParts(parts, geo);
  // The coat picture is read by height, so the ears and the tail take the
  // colours of the coat they sit in.
  if (species.furImage || species.modelSkin) coatUv(merged);
  return merged;
}

function rainbowFurColor(x, y, z, target) {
  const hue = THREE.MathUtils.euclideanModulo(0.52 + x * 0.72 + z * 0.12 + y * 0.08, 1);
  // Soft pastel rainbow. A low saturation turns the green band into mint, so
  // the coat no longer shows a hard green patch on one side of the body.
  return target.setHSL(hue, 0.56, 0.72 - Math.abs(y) * 0.03);
}

function gradientBody(species) {
  // Every Puffle wears the same round plush body: a ball, two ears and a tail.
  // A painted coat needs clean UVs, so it keeps a plain sphere.
  // A painted coat keeps its fur picture on a clean sphere; every other coat
  // gets the plain ball.
  const geo = roundBody(species, !!(species.furImage || species.modelSkin));
  if (species.furImage || species.modelSkin) return geo;

  const top = new THREE.Color(species.body[0]);
  const bottom = new THREE.Color(species.body[1]);
  const skinTints = Array.isArray(species.patternColors) && species.patternColors.length
    ? species.patternColors.map((hex) => new THREE.Color(hex))
    : null;
  const colors = [];
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  // The ears and the tail are separate balls merged into the body, so their
  // colour follows their own shape. Without this, the ear centre is painted
  // dark, like a hole, and both ears look flat.
  const earY = EAR_Y - BODY_Y;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const onEar = v.y > EAR_Y - EAR_R * 1.4 && Math.abs(v.x) > EAR_X * 0.4;
    const onTail = v.z < TAIL_POS.z + TAIL_R * 0.2 && v.y < BODY_Y;
    if (onEar || onTail) {
      const k = onEar
        ? THREE.MathUtils.clamp((v.y - earY) / (EAR_R * 2) + 0.5, 0, 1)
        : THREE.MathUtils.clamp((v.y - TAIL_POS.y) / (TAIL_R * 2) + 0.5, 0, 1);
      c.copy(bottom).lerp(top, Math.pow(k, 1.15));
      colors.push(c.r, c.g, c.b);
      continue;
    }
    const t = THREE.MathUtils.clamp((v.y + BODY_R) / (BODY_R * 2), 0, 1);
    if (species.rainbow) {
      rainbowFurColor(v.x / BODY_R, v.y / BODY_R, v.z / BODY_R, c);
    } else {
      c.copy(bottom).lerp(top, Math.pow(t, 1.15));
    }
    // The style pattern rides on top of the gradient, painted per vertex. It
    // fades away over the face, so no stripes or spots ever cross the eyes,
    // cheeks or mouth.
    if (species.pattern && species.pattern !== 'plain') {
      const nx = v.x / BODY_R;
      const ny = v.y / BODY_R;
      const nz = v.z / BODY_R;
      // The patterns are fine, as in the pictures, so most coats have plenty
      // of them. A dense coat is drawn with fewer, bigger marks instead.
      const dense = PATTERN_DENSITY[species.pattern] || 1;
      const k = faceMask(nx, ny, nz, patternMask(species.pattern, nx, ny, nz, (species.patternScale || 1) * dense));
      if (k > 0) {
        const tint = skinTints
          ? patternTint(species.pattern, nx, ny, nz, (species.patternScale || 1) * dense, skinTints)
          : top;
        c.lerp(tint, Math.min(0.95, k * (species.patternStrength || 0.18) * 3));
      }
    }
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

function faceSurfaceSampler(bodyGeo, innerOffsetY) {
  bodyGeo.computeBoundingBox();
  const sample = new THREE.Mesh(bodyGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  sample.position.y = BODY_Y - innerOffsetY;
  sample.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster();
  const direction = new THREE.Vector3(0, 0, -1);
  const bounds = bodyGeo.boundingBox;
  return {
    bounds,
    frontZ(x, y) {
      raycaster.set(new THREE.Vector3(x, y, bounds.max.z + 1), direction);
      const hit = raycaster.intersectObject(sample, false)[0];
      return hit ? hit.point.z : bounds.max.z;
    },
    dispose() {
      sample.material.dispose();
    },
  };
}

function eye(species, side, parent, surface) {
  const width = surface.bounds.max.x - surface.bounds.min.x;
  const height = surface.bounds.max.y - surface.bounds.min.y;
  const centerY = BODY_Y - parent.position.y;
  const x = side * width * 0.175;
  const y = centerY + height * 0.12;
  // Big glossy eyes: the sheet gives the eyes almost a third of the face.
  const r = width * 0.168;
  // Set the eye stack from the measured front intersection; the rear of each eye
  // embeds in the body while the pupil and glints remain proud of the fur.
  const z = surface.frontZ(x, y) - r * 0.5;

  // All eye parts live in one group centred on the eye, so an animation can
  // close the whole eye (blink) by scaling that group.
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  const place = (mesh, dx, dy, dz) => {
    mesh.position.set(dx, dy, dz);
    group.add(mesh);
  };

  // Cartoon eye: one black oval on the white face patch, with a big glint.
  // It keeps the blink, because the whole group still scales.
  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(r, 18, 16),
    new THREE.MeshStandardMaterial({ color: 0x2c2444, roughness: 0.45 })
  );
  place(rim, 0, 0, -r * 0.08);

  const sclera = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.97, 20, 18),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.14,
      // A soft rim of the coat colour, as the big shiny eyes show.
      emissive: new THREE.Color(species.fluff || species.body[0]).multiplyScalar(0.18),
    })
  );
  place(sclera, 0, 0, r * 0.08);

  // The iris sits proud of the white, so its colour shows as a ring round the
  // pupil instead of hiding behind the sclera.
  const iris = new THREE.Mesh(
    // A bigger iris, so the eyes read as the big shiny eyes of the pictures.
    new THREE.SphereGeometry(r * 0.72, 18, 16),
    new THREE.MeshStandardMaterial({
      // The skin's own eye colour, only a little cooled so it still reads.
      color: new THREE.Color(species.iris).lerp(new THREE.Color(0x2c3a8c), 0.16),
      roughness: 0.12,
      emissive: new THREE.Color(species.iris).multiplyScalar(0.34),
    })
  );
  place(iris, 0, -r * 0.03, r * 0.52);

  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.4, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x17122a, roughness: 0.2 })
  );
  place(pupil, 0, 0, r * 0.82);

  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const shine = new THREE.Mesh(new THREE.SphereGeometry(r * 0.26, 10, 8), shineMat);
  place(shine, r * 0.22, r * 0.3, r * 0.98);
  const shine2 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.12, 8, 6), shineMat);
  place(shine2, -r * 0.25, -r * 0.26, r * 0.98);

  return group;
}

function noseAndSmile(parent, surface, species) {
  const width = surface.bounds.max.x - surface.bounds.min.x;
  const height = surface.bounds.max.y - surface.bounds.min.y;
  const centerY = BODY_Y - parent.position.y;
  const noseY = centerY + height * 0.037;
  const noseR = width * 0.036;
  // A soft muzzle behind the nose, so the face has the little snout of the sheet.
  const muzzle = new THREE.Mesh(
    new THREE.SphereGeometry(width * 0.115, 16, 12),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(species.belly).lerp(new THREE.Color(0xffffff), 0.35),
      roughness: 0.9,
    })
  );
  muzzle.scale.set(1, 0.72, 0.4);
  muzzle.position.set(0, noseY - height * 0.03, surface.frontZ(0, noseY) - width * 0.05);
  if (!TOON) parent.add(muzzle);
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(noseR, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xff93b4, roughness: 0.45 })
  );
  nose.position.set(0, noseY, surface.frontZ(0, noseY) - noseR * 0.32);
  nose.scale.set(1.3, 0.9, 0.7);
  if (!TOON) parent.add(nose);

  // The cartoon smile sits low on the white patch, so it stands proud of it.
  const smileY = TOON ? centerY - BODY_R * 0.2 : centerY + height * 0.012;
  const smileR = TOON ? BODY_R * 0.14 : width * 0.043;
  const geo = new THREE.TorusGeometry(smileR, TOON ? BODY_R * 0.024 : width * 0.0082, 6, 12, Math.PI);
  const smile = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x8c3556 }));
  smile.position.set(0, smileY, surface.frontZ(0, smileY) + (TOON ? BODY_R * 0.2 : width * 0.004));
  smile.rotation.set(0, 0, Math.PI);
  parent.add(smile);
}

function smile(parent, color) {
  const geo = new THREE.TorusGeometry(0.045, 0.011, 6, 10, Math.PI);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
  m.position.set(0, 0.545, 0.487);
  m.rotation.set(0, 0, Math.PI);
  parent.add(m);
}

/**
 * Plush coat: short soft strands standing out from the body, ears and tail.
 * Every strand is a thin cone merged into one mesh, so the whole coat costs a
 * single draw call. Strands take the colour of the fur under them, and the
 * face stays clear so the eyes keep their edge.
 */
/**
 * White face patch: the big soft cloud of the cartoon Puffle. A few white lobes
 * merge into one mesh, so it costs one draw call and sits proud of the body.
 */
function toonFace(parent, surface) {
  // Sizes follow the body radius, not the bounding box: the box also holds the
  // ears, and a patch built from it would swallow the whole head.
  const R = BODY_R;
  const cy = BODY_Y - parent.position.y + R * 0.02;
  const white = new THREE.Color(0xffffff);
  const parts = [];
  const lobe = (x, y, rx, ry, rz) => {
    const g = new THREE.SphereGeometry(1, 18, 14);
    g.scale(rx, ry, rz);
    g.translate(x, y, surface.frontZ(x, y) - rz * 0.5);
    parts.push(tintGeometry(g, white));
  };
  // Main patch, two top lobes that make the soft notch, three chin scallops.
  lobe(0, cy, R * 0.56, R * 0.6, R * 0.3);
  lobe(-R * 0.3, cy + R * 0.34, R * 0.28, R * 0.24, R * 0.23);
  lobe(R * 0.3, cy + R * 0.34, R * 0.28, R * 0.24, R * 0.23);
  lobe(-R * 0.3, cy - R * 0.4, R * 0.26, R * 0.22, R * 0.2);
  lobe(R * 0.3, cy - R * 0.4, R * 0.26, R * 0.22, R * 0.2);
  lobe(0, cy - R * 0.46, R * 0.24, R * 0.2, R * 0.18);
  const merged = mergeParts(parts, null);
  if (!merged) return;
  const mesh = new THREE.Mesh(merged, toonMat(0xffffff, { vertexColors: true }));
  parent.add(mesh);
}

/**
 * The little curl on the crown of every Puffle in the picture: one soft spiral
 * that leans forward, made of round beads so it reads as fur.
 */
function crownCurl(species, parent) {
  const parts = [];
  const col = new THREE.Color(species.body[0]).lerp(new THREE.Color(0xffffff), 0.08);
  const steps = 26;
  const turns = 1.55;
  const bead = new THREE.SphereGeometry(1, 8, 6);
  for (let i = 0; i < steps; i += 1) {
    const t = i / (steps - 1);
    const a = t * Math.PI * 2 * turns;
    const r = BODY_R * (0.3 - t * 0.22);
    const y = BODY_R * (0.66 + t * 0.42);
    const th = BODY_R * (0.11 - t * 0.06);
    const g = bead.clone();
    g.scale(th, th * 0.9, th);
    g.translate(Math.sin(a) * r, y + Math.cos(a) * r * 0.18, r * 0.55 - t * BODY_R * 0.1);
    parts.push(tintGeometry(g, col));
  }
  bead.dispose();
  const merged = mergeParts(parts, null);
  if (!merged) return;
  const mesh = new THREE.Mesh(merged, toonMat(0xffffff, { vertexColors: true }));
  mesh.position.y = BODY_Y;
  parent.add(mesh);
}

/** Bold swept hair spikes round the crown and sides of the cartoon Puffle. */
function toonSpikes(species, parent) {
  const parts = [];
  const col = new THREE.Color(species.body[0]).lerp(new THREE.Color(0xffffff), 0.1);
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  const rand = (i) => Math.abs(Math.sin(i * 91.7 + 2.3) * 43758.5453) % 1;
  const count = 9;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + rand(i) * 0.4;
    const y = 0.55 + rand(i + 30) * 0.45;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    dir.set(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
    // The spikes lean up and back, so the head looks brushed, not spiky all over.
    const lean = dir.clone().multiplyScalar(0.75).add(new THREE.Vector3(0, 0.45, -0.25)).normalize();
    const len = 0.24 + rand(i + 60) * 0.12;
    const g = new THREE.ConeGeometry(0.1 + rand(i + 90) * 0.035, len, 6);
    g.translate(0, len / 2, 0);
    q.setFromUnitVectors(up, lean);
    m.compose(
      new THREE.Vector3(dir.x * BODY_R * 0.96, BODY_Y + dir.y * BODY_R * 0.96, dir.z * BODY_R * 0.96),
      q,
      new THREE.Vector3(1, 1, 1)
    );
    parts.push(tintGeometry(g.applyMatrix4(m), col));
  }
  const merged = mergeParts(parts, null);
  if (!merged) return;
  parent.add(new THREE.Mesh(merged, toonMat(0xffffff, { vertexColors: true })));
}

/** Accessories that mark nothing on the crown, so they keep the forehead crystal. */
const HEADPIECELESS = new Set(['', 'none', undefined]);

function plushCoat(species, parent) {
  const col = new THREE.Color();
  const parts = [];
  const dir = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  const rand = (i) => Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1;
  const down = new THREE.Vector3(0, -1, 0);
  // One strand: a soft cap at `at`. It grows out of the ball and leans down,
  // so the sun lights the tip and the fur reads as soft and thick.
  const strand = (geo, at, len) => {
    const n = parts.length;
    dir.x += (rand(n + 7) - 0.5) * 0.6;
    dir.y += (rand(n + 19) - 0.5) * 0.6;
    dir.z += (rand(n + 31) - 0.5) * 0.6;
    // Longer runs lean down more, so the coat lies soft. The long ear and tail
    // fur keeps its round shape.
    dir.normalize().multiplyScalar(len > 1.1 ? 0.9 : 0.6).addScaledVector(down, len > 1.1 ? 0.1 : 0.4).normalize();
    q.setFromUnitVectors(up, dir);
    m.compose(at, q, new THREE.Vector3(1, len, 1));
    parts.push(tintGeometry(geo.applyMatrix4(m), col));
  };
  // A closed tuft: the tip is a ball, not a flat chip, so the fur reads soft
  // from every side.
  // One short chip of fur, the tail of the strand: the fur of the pictures is
  // short and even, so the chip is a thin piece of the ball.
  const LEN = PLUSH_LEN * 0.4;
  // A soft tuft: a short cone whose point has a round tip, so no bead shows.
  const base = new THREE.CylinderGeometry(PLUSH_R * 0.3, PLUSH_R * 0.95, LEN, fastGraphics ? 4 : 6, 1, true);
  base.translate(0, LEN * 0.5, 0);
  const TIP = new THREE.SphereGeometry(PLUSH_R * 0.3, 6, 4);
  TIP.translate(0, LEN, 0);
  const strandGeo = mergeParts([base.clone(), TIP], null) || base.clone();
  TIP.dispose();
  base.dispose();

  // Ball: strands point out from the middle. The face stays clear.
  const bodyStrands = strandCount(PLUSH_STRANDS * 10);
  for (let i = 0; i < bodyStrands; i++) {
    const yy = 1 - (i / (bodyStrands - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - yy * yy));
    const theta = i * 2.399963;
    dir.set(Math.cos(theta) * r, yy, Math.sin(theta) * r).normalize();
    // The face stays clear.
    if (dir.z > 0.55 && dir.y > -0.32 && dir.y < 0.62) continue;
    furColor(species, dir, 0.18, col);
    strand(
      strandGeo.clone(),
      new THREE.Vector3(dir.x * BODY_R * PLUSH_SHELL, BODY_Y + dir.y * BODY_R * PLUSH_SHELL, dir.z * BODY_R * PLUSH_SHELL),
      0.5 + rand(i + 53) * 0.55
    );
  }
  // Ears: fur on the full round ear, so its edge is soft like the body. The
  // inner face (toward the head) stays clear. Every direction round the ear
  // gets fur, so the silhouette stays round above, below and at the sides.
  const fluff = new THREE.Color(species.fluff);
  const earPoint = (side, dir) => new THREE.Vector3(
    side * EAR_X + dir.x * EAR_R,
    EAR_Y + dir.y * EAR_R,
    -0.02 + dir.z * EAR_R * 0.78
  );
  for (const side of [-1, 1]) {
    const earStrands = strandCount(1100);
    for (let i = 0; i < earStrands; i++) {
      // Even spread over the whole ear, in the same spiral the body uses.
      const yy = 1 - (i / (earStrands - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - yy * yy));
      const theta = i * 2.399963;
      dir.set(Math.cos(theta) * r, yy, Math.sin(theta) * r).normalize();
      if (dir.z < -0.25) continue;
      // The side toward the head stays short, so the two ears meet softly.
      const inward = dir.x * -side;
      const keep = 1 - THREE.MathUtils.smoothstep(inward, 0.3, 0.95) * 0.6;
      col.set(species.body[0]).lerp(fluff, 0.15);
      // Fur about the ear: long enough to show over the head fur, and even
      // all round, so the ear edge stays round at every angle.
      strand(strandGeo.clone(), earPoint(side, dir), (0.6 + rand(i + 300) * 0.3) * keep);
    }
  }
  // Tail: strands point back and down.
  // Tail: fur all round the tuft, so it reads as soft and round.
  const tailStrands = strandCount(900);
  for (let i = 0; i < tailStrands; i++) {
    // Even fur all round the tuft, like the body: long enough to show, short
    // enough to stay soft.
    const a = rand(i + 500) * Math.PI * 2;
    const b = rand(i + 600) * Math.PI;
    dir.set(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)).normalize();
    col.set(species.body[1]).lerp(fluff, 0.2);
    strand(strandGeo.clone(), TAIL_POS.clone().addScaledVector(dir, TAIL_R * 0.96), 0.5 + rand(i + 700) * 0.3);
  }

  strandGeo.dispose();
  const merged = mergeParts(parts, null);
  if (!merged) return;
  // Soft cloth, not a mirror: high roughness keeps the fur even and gentle.
  const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  mesh.castShadow = false;
  parent.add(mesh);
}

/**
 * Fine fur: many small lobes merged into one draw call. Each lobe takes the body
 * gradient colour at its own height, so the fringe softens the silhouette instead
 * of reading as a ring of beads.
 */
function furFringe(species, parent) {
  const col = new THREE.Color();
  const parts = [];
  const dir = new THREE.Vector3();
  const base = new THREE.SphereGeometry(0.026, 6, 4);
  const furLobes = strandCount(FUR_DETAIL);
  for (let i = 0; i < furLobes; i++) {
    const yy = 1 - (i / (furLobes - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - yy * yy));
    const theta = i * 2.399963;
    dir.set(Math.cos(theta) * r, yy, Math.sin(theta) * r).normalize();
    // leave the face clear so the eyes keep their edge
    if (dir.z > 0.34 && dir.y > -0.5 && dir.y < 0.76) continue;
    // the ears and tail carry their own fur, so no fur lobes sit on them
    if (dir.y > 0.5 && Math.abs(dir.x) > 0.3) continue;
    if (dir.z < -0.6 && dir.y < 0.08) continue;
    const wob = 1 + 0.006 * Math.sin(i * 1.7);
    furColor(species, dir, 0.2, col);
    const g = base.clone();
    g.translate(dir.x * BODY_R * 0.982 * wob, BODY_Y + dir.y * BODY_R * 0.982 * wob, dir.z * BODY_R * 0.982 * wob);
    parts.push(tintGeometry(g, col));
  }
  base.dispose();
  const merged = mergeParts(parts, null);
  if (!merged) return;
  const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  mesh.castShadow = true;
  parent.add(mesh);
}

function rainbowSprinkles(parent, surface) {
  const colors = [0xff5798, 0xffcf45, 0x53e6c1, 0x5abaff, 0xb28bff, 0xffffff];
  const marks = [
    [-0.29, 0.91, -0.5], [-0.12, 0.96, 0.35], [0.12, 0.96, -0.35], [0.29, 0.91, 0.5],
    [-0.35, 0.75, 0.3], [0.35, 0.75, -0.3], [-0.38, 0.56, -0.45], [0.38, 0.56, 0.45],
    [-0.31, 0.38, 0.35], [0.31, 0.38, -0.35], [-0.22, 0.24, -0.4], [0.22, 0.24, 0.4],
  ];
  for (let i = 0; i < marks.length; i++) {
    const [x, y, tilt] = marks[i];
    const color = colors[i % colors.length];
    for (const back of [false, true]) {
      const sprinkle = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 8, 6),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.12,
          roughness: 0.48,
        })
      );
      const z = back
        ? -Math.sqrt(Math.max(0, BODY_R ** 2 - x ** 2 - (y - BODY_Y) ** 2)) - 0.012
        : surface.frontZ(x, y) + 0.012;
      sprinkle.position.set(x, y, z);
      sprinkle.scale.set(1.35, 0.52, 0.42);
      sprinkle.rotation.z = tilt;
      parent.add(sprinkle);
    }
  }
}

function shard(color, x, y, z, ry, rz, s = 1) {
  const m = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshStandardMaterial({
      color,
      emissive: new THREE.Color(color).multiplyScalar(0.55),
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  m.scale.set(0.7 * s, 1.7 * s, 0.7 * s);
  m.position.set(x, y, z);
  m.rotation.set(0, ry, rz);
  return m;
}

export function headpiece(type, species) {
  const g = new THREE.Group();
  // Every crown mark stands above the ears: the ears reach EAR_Y + EAR_R, so
  // the marks start higher and the ear fur cannot hide them.
  const top = EAR_Y + EAR_R * 1.08;
  // Marks on the back (tail fin, shell, wings) keep a lower base.
  const back = BODY_Y + 0.5;
  // A mark between the ear tops sits on the head, under the ear fur, so it
  // reads as part of the Puffle and not as a floating object.
  const mid = (top + BODY_Y + BODY_R * 0.9) / 2;

  if (type === 'leaf') {
    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.42, 5),
        new THREE.MeshStandardMaterial({ color: 0x74d24a, roughness: 0.5 })
      );
      leaf.scale.set(1, 1, 0.32);
      leaf.position.set(side * 0.26, top + 0.04, 0.02);
      leaf.rotation.z = side * -0.62;
      leaf.scale.x *= 1.3;
      g.add(leaf);
    }
    const flower = new THREE.Mesh(
      BLOSSOM_GEO,
      new THREE.MeshStandardMaterial({
        color: 0xffcf4a,
        emissive: 0xd88a12,
        emissiveIntensity: 0.25,
        roughness: 0.35,
      })
    );
    flower.scale.setScalar(0.82);
    flower.position.set(0, top + 0.06, 0.04);
    flower.rotation.x = 0.45;
    g.add(flower);
    const core = new THREE.Mesh(
      BLOSSOM_CORE_GEO,
      new THREE.MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffb01f, emissiveIntensity: 0.5 })
    );
    core.scale.setScalar(0.9);
    core.position.set(0, top + 0.075, 0.11);
    g.add(core);
  } else if (type === 'petal' || type === 'prime') {
    const flower = new THREE.Mesh(
      BLOSSOM_GEO,
      new THREE.MeshStandardMaterial({
        color: species.id === 'special.sprinklepuff' ? 0xffcf4a : 0xffb3d9,
        emissive: species.id === 'special.sprinklepuff' ? 0xd88a12 : 0x8a3c66,
        emissiveIntensity: 0.25,
        roughness: 0.4,
      })
    );
    flower.scale.setScalar(1.18);
    flower.position.set(0, top + 0.06, 0.04);
    flower.rotation.x = 0.45;
    g.add(flower);
    const core = new THREE.Mesh(BLOSSOM_CORE_GEO, softMat(0xffe27a));
    core.position.set(0, top + 0.09, 0.14);
    g.add(core);
  } else if (type === 'swirl' || type === 'duskswirl' || type === 'prismswirl') {
    // Orb puffles: one thick curl that sits on the crown like a soft horn.
    const colors = type === 'duskswirl'
      ? [0x3a2f48, 0x4a3c58]
      : type === 'prismswirl'
        ? [0xff9ed8, 0x9fd8ff]
        : [new THREE.Color(species.body[0]).lerp(new THREE.Color(species.fluff), 0.5).getHex(), species.fluff];
    colors.forEach((color, i) => {
      const curl = new THREE.Mesh(
        new THREE.TorusGeometry(0.2 + i * 0.014, 0.095 - i * 0.014, 10, 24, Math.PI * 1.4),
        new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
      );
      curl.position.set(0, top + 0.1 + i * 0.06, 0.06);
      curl.rotation.set(-0.3, 0.5 - i * 0.9, 0.35);
      curl.scale.setScalar(1.3);
      g.add(curl);
    });
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshStandardMaterial({ color: colors[1], roughness: 0.85 }));
    tip.position.set(0.05, top + 0.4, 0.1);
    tip.scale.setScalar(1.25);
    g.add(tip);
  } else if (type === 'flame') {
    // Flame crown: three tongues of fire, tall in the middle.
    const fireMat = (hex, glow) => new THREE.MeshStandardMaterial({
      color: hex,
      emissive: glow,
      emissiveIntensity: 1.1,
      roughness: 0.35,
    });
    for (const [x, h, hex, glow] of [[0, 0.72, 0xffd23c, 0xff7a1a], [-0.17, 0.5, 0xff7a1a, 0xd93a0a], [0.17, 0.55, 0xff9a2a, 0xd94a0a]]) {
      const tongue = new THREE.Mesh(new THREE.ConeGeometry(0.14, h, 8), fireMat(hex, glow));
      tongue.position.set(x, top + h * 0.42, 0.02);
      tongue.rotation.z = -x * 1.6;
      g.add(tongue);
    }
  } else if (type === 'icecrown') {
    // Ice crown: a ring of blue shards that lean outward from the crown.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const h = i % 2 ? 1.35 : 1.8;
      g.add(
        shard(
          i % 2 ? '#bfeaff' : '#e6f9ff',
          Math.sin(a) * 0.2,
          top + 0.06,
          Math.cos(a) * 0.2,
          a,
          Math.cos(a) * 0.35,
          h
        )
      );
    }
  } else if (type === 'bolt') {
    // Bolt: a flat lightning bolt standing up in the tuft.
    const shape = new THREE.Shape();
    shape.moveTo(-0.02, 0.17);
    shape.lineTo(0.07, 0.17);
    shape.lineTo(0.01, 0.03);
    shape.lineTo(0.07, 0.03);
    shape.lineTo(-0.06, -0.17);
    shape.lineTo(-0.01, 0);
    shape.lineTo(-0.07, 0);
    shape.closePath();
    const bolt = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 }),
      new THREE.MeshStandardMaterial({ color: 0xfff05a, emissive: 0xffc400, emissiveIntensity: 1.0, roughness: 0.3 })
    );
    bolt.scale.setScalar(2.2);
    bolt.position.set(0.04, top + 0.26, 0.05);
    bolt.rotation.z = 0.28;
    g.add(bolt);
  } else if (type === 'leafbloom') {
    // Leaf and flower: one leaf laid flat, a pink flower beside it.
    const leaf = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.5, 5),
      new THREE.MeshStandardMaterial({ color: 0x74c24a, roughness: 0.55 })
    );
    leaf.scale.set(1, 1, 0.3);
    leaf.position.set(-0.2, top + 0.06, -0.02);
    leaf.rotation.set(0.3, 0, 0.9);
    g.add(leaf);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(
        new THREE.SphereGeometry(0.07, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xffa8d0, roughness: 0.5 })
      );
      petal.scale.set(1, 0.5, 1.4);
      petal.position.set(0.2 + Math.cos(a) * 0.1, top + 0.12, Math.sin(a) * 0.1);
      petal.rotation.y = -a;
      petal.scale.multiplyScalar(1.2);
      g.add(petal);
    }
    const heart = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffb01f, emissiveIntensity: 0.4 })
    );
    heart.position.set(0.2, top + 0.17, 0);
    g.add(heart);
  } else if (type === 'glasscrown') {
    // Glass crown: tall clear crystals with a pale blue edge, tall in the middle.
    for (const [x, z, h] of [[0, 0, 2.2], [-0.23, 0.02, 1.55], [0.23, 0.02, 1.6], [-0.12, -0.13, 1.2], [0.13, -0.13, 1.25]]) {
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.07 * h, 0.62 * h, 6),
        new THREE.MeshStandardMaterial({
          color: 0xc6ecff,
          emissive: 0x6fb8ff,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.82,
          roughness: 0.08,
          metalness: 0.15,
          flatShading: true,
        })
      );
      spike.position.set(x, top + 0.22 * h, z);
      spike.rotation.set(z * 1.6, 0, -x * 1.4);
      g.add(spike);
    }
  } else if (type === 'cloud') {
    const mat = softMat(0xffffff);
    for (const [x, y, z, s] of [
      [0, top + 0.04, 0, 0.2],
      [-0.16, top - 0.02, 0.02, 0.15],
      [0.16, top - 0.02, 0.02, 0.15],
    ]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s * 1.3, 8, 6), mat);
      puff.position.set(x * 1.3, y + 0.06, z);
      puff.scale.set(1, 0.8, 0.9);
      g.add(puff);
    }
  } else if (type === 'ice') {
    g.add(shard('#bff2ff', -0.22, top + 0.04, 0.02, 0.2, 0.5, 1.25));
    g.add(shard('#e6ffff', 0.02, top + 0.14, 0.02, 0, 0, 1.45));
    g.add(shard('#aee8ff', 0.24, top, 0.02, -0.2, -0.55, 1.1));
  } else if (type === 'crown') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      g.add(
        shard(
          i % 2 ? '#d9c6ff' : species.crystal,
          Math.sin(a) * 0.22,
          top + 0.02 + Math.cos(a) * 0.03,
          Math.cos(a) * 0.18,
          0,
          Math.sin(a) * 0.5,
          1.1
        )
      );
    }
  } else if (type === 'star') {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 0.18 : 0.08;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const star = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }),
      new THREE.MeshStandardMaterial({
        color: 0xfff0a8,
        emissive: 0xffd34a,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    star.position.set(0, top + 0.2, 0.02);
    star.scale.setScalar(1.4);
    g.add(star);
  } else if (type === 'halo') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.04, 8, 22),
      new THREE.MeshStandardMaterial({
        color: 0xffe27a,
        emissive: 0xffb01f,
        emissiveIntensity: 1.1,
        roughness: 0.2,
      })
    );
    halo.position.set(0, mid + 0.1, 0);
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.42, 4),
        new THREE.MeshStandardMaterial({
          color: 0xfff6cc,
          emissive: 0xffd36e,
          emissiveIntensity: 0.35,
          roughness: 0.35,
        })
      );
      wing.scale.set(1, 1, 0.25);
      wing.position.set(side * 0.46, BODY_Y + 0.18, -0.1);
      wing.scale.multiplyScalar(1.15);
      wing.rotation.z = side * 1.25;
      g.add(wing);
    }
  } else if (type === 'mothwings') {
    // Butterfly: two pairs of rounded, glassy wings and a pair of antennae.
    // Each wing gets its own iridescent tint: sky over mint.
    const wingMat = (color) => new THREE.MeshStandardMaterial({
      color,
      transparent: true,
      opacity: 0.72,
      roughness: 0.28,
      metalness: 0.15,
      emissive: 0x2f7f8a,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
    });
    const veinMat = new THREE.MeshBasicMaterial({ color: 0x9fe6f2, transparent: true, opacity: 0.5 });
    for (const side of [-1, 1]) {
      for (const [size, x, y, rot, tint] of [[0.34, 0.44, 0.74, 0.5, 0xa6e9ff], [0.23, 0.38, 0.36, 0.95, 0xcafbe4]]) {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 12), wingMat(tint));
        wing.position.set(side * x, y, -0.06);
        wing.scale.set(1, 1.12, 0.1);
        wing.rotation.set(0, side * 0.22, side * rot);
        g.add(wing);
        const vein = new THREE.Mesh(new THREE.TorusGeometry(size * 0.55, 0.008, 5, 18), veinMat);
        vein.position.copy(wing.position);
        vein.rotation.copy(wing.rotation);
        vein.position.z += 0.02;
        g.add(vein);
      }
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 6), softMat(0xf2fbf7));
      stalk.position.set(side * 0.12, top + 0.22, 0.06);
      stalk.rotation.z = side * 0.26;
      g.add(stalk);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), softMat(0xd6f3ff));
      knob.position.set(side * 0.18, top + 0.38, 0.06);
      knob.scale.setScalar(1.25);
      g.add(knob);
    }
  } else if (type === 'ring') {
    // Eclipse: a glowing band tilted around the whole body.
    for (const [radius, thickness, color, opacity] of [[0.66, 0.02, 0xd9b8ff, 1], [0.66, 0.075, 0x8a5cff, 0.28]]) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(radius, thickness, 8, 54),
        new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity })
      );
      band.position.set(0, BODY_Y + 0.02, 0);
      band.rotation.set(0.62, 0.28, 0.1);
      g.add(band);
    }
  } else if (type === 'crescent') {
    // A thick, closed crescent: a big disc with a smaller disc cut out of it.
    // An open torus arc showed only its ends from the front.
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 0.3, 0, Math.PI * 2, false);
    const cut = new THREE.Path();
    cut.absarc(0.13, 0, 0.26, 0, Math.PI * 2, true);
    shape.holes.push(cut);
    const moon = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }),
      new THREE.MeshStandardMaterial({
        color: 0xffd98a,
        emissive: 0xffae3c,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    moon.position.set(-0.06, mid + 0.16, 0.0);
    moon.rotation.z = Math.PI * 0.18;
    moon.rotation.z = Math.PI * 0.35;
    g.add(moon);
  } else if (type === 'antler') {
    const mat = softMat(0xd9c6ff);
    for (const side of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.042, 0.42, 5), mat);
      base.position.set(side * 0.2, top + 0.18, 0);
      base.rotation.z = side * 0.3;
      g.add(base);
      for (let i = 0; i < 2; i++) {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.24, 5), mat);
        branch.position.set(side * (0.26 + i * 0.06), top + 0.34 + i * 0.1, 0);
        branch.rotation.z = side * (0.9 + i * 0.25);
        g.add(branch);
      }
    }
  } else if (type === 'fin') {
    // Shark: a dorsal fin on the crown plus a pair of small side fins.
    const finMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(species.body[1]).lerp(new THREE.Color(0x2f7fb8), 0.45),
      roughness: 0.5,
      side: THREE.DoubleSide,
    });
    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.44, 4), finMat);
    dorsal.scale.set(1, 1, 0.3);
    dorsal.position.set(0, back - 0.01, -0.08);
    dorsal.rotation.x = -0.34;
    dorsal.rotation.y = Math.PI / 4;
    g.add(dorsal);
    for (const side of [-1, 1]) {
      const sideFin = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 4), finMat);
      sideFin.scale.set(1, 1, 0.3);
      sideFin.position.set(side * 0.46, BODY_Y - 0.06, 0.02);
      sideFin.rotation.z = side * 1.15;
      sideFin.rotation.y = Math.PI / 4;
      g.add(sideFin);
    }
  } else if (type === 'wing') {
    // Pigeon: feathery wings on the back and a soft crest on the crown.
    const wingMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(species.body[0]).lerp(new THREE.Color(0xffffff), 0.35),
      roughness: 0.7,
      side: THREE.DoubleSide,
    });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const feather = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42 - i * 0.06, 4), wingMat);
        feather.scale.set(1, 1, 0.22);
        feather.position.set(side * (0.42 + i * 0.035), BODY_Y + 0.14 - i * 0.07, -0.14);
        feather.rotation.z = side * (1.18 + i * 0.14);
        g.add(feather);
      }
    }
    for (let i = -1; i <= 1; i++) {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 4), wingMat);
      crest.position.set(i * 0.08, top + 0.06, 0.02);
      crest.rotation.z = -i * 0.5;
      crest.scale.set(1.35, 1.6, 1.35);
      crest.rotation.x = -0.2;
      g.add(crest);
    }
  } else if (type === 'collar') {
    // Dog: a snug collar with a round tag at the front.
    // Sits low on the body: any higher and the buried ring pushes through the
    // fur as a band across the mouth.
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.05, 8, 26),
      new THREE.MeshStandardMaterial({ color: 0xff6f8f, roughness: 0.45 })
    );
    collar.position.set(0, BODY_Y - 0.34, 0);
    collar.rotation.x = Math.PI / 2 - 0.12;
    g.add(collar);
    const tag = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.03, 14),
      new THREE.MeshStandardMaterial({
        color: 0xffd34a,
        emissive: 0x8a5f10,
        emissiveIntensity: 0.3,
        metalness: 0.35,
        roughness: 0.3,
      })
    );
    tag.position.set(0, BODY_Y - 0.44, 0.4);
    tag.rotation.x = Math.PI / 2;
    g.add(tag);
  } else if (type === 'horn') {
    // Unicorn: a tapered spiral horn above the forehead.
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xffe6a8,
      emissive: 0xffb84a,
      emissiveIntensity: 0.45,
      metalness: 0.25,
      roughness: 0.3,
    });
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.098, 0.62, 8), hornMat);
    horn.position.set(0, top + 0.3, 0.04);
    horn.rotation.x = -0.12;
    g.add(horn);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.072 - i * 0.018, 0.015, 6, 14), hornMat);
      ring.position.set(0, top + 0.14 + i * 0.17, 0.04);
      ring.rotation.x = Math.PI / 2 - 0.12;
      g.add(ring);
    }
  } else if (type === 'skull') {
    // Sugar skull: a little painted skull perched on the crown.
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xfff8f2, roughness: 0.55 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), boneMat);
    head.position.set(0, top + 0.17, 0.06);
    head.scale.set(1, 1, 0.78);
    g.add(head);
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.098, 12, 8), boneMat);
    jaw.position.set(0, top + 0.06, 0.11);
    jaw.scale.set(1, 0.7, 0.8);
    g.add(jaw);
    const socketMat = new THREE.MeshStandardMaterial({ color: 0x3a1a2a, roughness: 0.8 });
    for (const side of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), socketMat);
      socket.position.set(side * 0.066, top + 0.19, 0.2);
      g.add(socket);
    }
    for (const [x, color] of [[-0.11, 0xff6fae], [0.11, 0x5fffd0]]) {
      const flower = new THREE.Mesh(
        new THREE.SphereGeometry(0.026, 8, 6),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.5 })
      );
      flower.position.set(x * 1.3, top + 0.25, 0.14);
      g.add(flower);
    }
  } else if (type === 'fox' || type === 'bunny' || type === 'owl') {
    const color = type === 'fox' ? 0xc96835 : type === 'bunny' ? 0xf0b8d7 : 0x98704e;
    const earMat = softMat(color, { side: THREE.DoubleSide });
    // These own ears stand in front of the crown marks, not on top of the
    // round Puffle ears.
    const earX = type === 'fox' ? 0.4 : 0.36;
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(
        new THREE.ConeGeometry(type === 'bunny' ? 0.14 : 0.17, type === 'bunny' ? 0.86 : 0.58, 6),
        earMat
      );
      ear.position.set(side * earX, top - 0.1 + (type === 'bunny' ? 0.4 : 0.24), 0.12);
      ear.rotation.z = side * (type === 'fox' ? -0.22 : 0.12);
      ear.scale.z = 0.45;
      g.add(ear);
      if (type === 'bunny') {
        const inner = new THREE.Mesh(
          new THREE.ConeGeometry(0.07, 0.56, 6),
          softMat(0xff9ecf, { side: THREE.DoubleSide })
        );
        inner.position.set(side * earX, top - 0.08 + 0.42, 0.19);
        inner.rotation.z = side * 0.12;
        inner.scale.z = 0.3;
        g.add(inner);
      }
    }
    if (type === 'owl') {
      const browMat = softMat(color);
      for (const side of [-1, 1]) {
        const brow = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 5), browMat);
        brow.position.set(side * 0.22, top + 0.1, 0.1);
        brow.rotation.z = side * -0.8;
        g.add(brow);
      }
    }
  } else if (type === 'raccoon') {
    const mask = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 16, 10),
      softMat(0x394252)
    );
    mask.position.set(0, BODY_Y + 0.12, 0.405);
    mask.scale.set(1.65, 0.42, 0.22);
    g.add(mask);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), softMat(0x59677b));
      ear.position.set(side * 0.33, top + 0.02, 0.06);
      ear.scale.set(0.8, 0.9, 0.45);
      g.add(ear);
    }
  } else if (type === 'bee') {
    const wingMat = softMat(0xe8f9ff, { transparent: true, opacity: 0.78, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), wingMat);
      wing.position.set(side * 0.39, BODY_Y + 0.12, -0.12);
      wing.scale.set(0.75, 1.25, 0.2);
      wing.rotation.z = side * -0.35;
      g.add(wing);
      const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.34, 6), softMat(0x68471b));
      antenna.position.set(side * 0.13, top + 0.16, 0.04);
      antenna.rotation.z = side * 0.45;
      g.add(antenna);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), softMat(0xffcf4f));
      tip.position.set(side * 0.2, top + 0.33, 0.04);
      g.add(tip);
    }
  } else if (type === 'gills') {
    const gillMat = softMat(0xff8eae, { side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const frill = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 5), gillMat);
        frill.position.set(side * (0.42 + i * 0.035), BODY_Y + 0.14 - i * 0.13, -0.03);
        frill.rotation.z = side * (1.1 + i * 0.15);
        g.add(frill);
      }
    }
  } else if (type === 'shell') {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 12, 10),
      softMat(0x47835b, { roughness: 0.85 })
    );
    shell.position.set(0, BODY_Y + 0.02, -0.34);
    shell.scale.set(1.15, 0.95, 0.55);
    g.add(shell);
    const seam = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.025, 6, 18),
      softMat(0xb9db8c)
    );
    seam.position.set(0, BODY_Y + 0.02, -0.27);
    seam.scale.set(1.2, 0.9, 0.55);
    g.add(seam);
  } else if (type === 'seashell') {
    // A pale scallop shell on the crown, like the ocean character.
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xffe6f2, roughness: 0.45 });
    const fan = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), shellMat);
    fan.position.set(0, top + 0.04, 0.04);
    fan.scale.set(1.15, 0.62, 0.9);
    fan.rotation.x = -0.5;
    g.add(fan);
    for (let i = -2; i <= 2; i += 1) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 12, Math.PI * 0.7), softMat(0xffc0dc));
      rib.position.set(0, top + 0.05, 0.05);
      rib.rotation.set(-0.5, 0, i * 0.34);
      g.add(rib);
    }
  } else if (type === 'mushroomcap') {
    // A red cap with white spots, sitting on the crown.
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      softMat(0xd93a2a, { roughness: 0.6 })
    );
    cap.position.set(0, top + 0.02, 0.02);
    cap.scale.set(1.1, 0.8, 1.1);
    g.add(cap);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.16, 12), softMat(0xfff2e0));
    stem.position.set(0, top - 0.05, 0.02);
    g.add(stem);
    for (const [sx, sy, sz, r] of [[-0.14, 0.12, 0.16, 0.05], [0.12, 0.14, 0.1, 0.045], [0.02, 0.16, -0.14, 0.04], [0.2, 0.06, -0.02, 0.035]]) {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), softMat(0xfff6ec));
      spot.position.set(sx, top + sy, sz);
      spot.scale.set(1, 0.5, 1);
      g.add(spot);
    }
  } else if (type === 'gears') {
    // Two brass gears on the crown, like the steampunk character.
    const brass = new THREE.MeshStandardMaterial({ color: 0xc08a3a, metalness: 0.6, roughness: 0.35 });
    for (const [gx, gy, gz, gr] of [[-0.12, 0.1, 0.06, 0.11], [0.14, 0.04, -0.02, 0.08]]) {
      const gear = new THREE.Mesh(new THREE.CylinderGeometry(gr, gr, 0.045, 10), brass);
      gear.position.set(gx, top + gy, gz);
      gear.rotation.x = Math.PI / 2;
      g.add(gear);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(gr * 0.32, gr * 0.32, 0.06, 8), brass);
      hub.position.copy(gear.position);
      hub.rotation.x = Math.PI / 2;
      g.add(hub);
    }
  }

  return g;
}

/**
 * The furry Puffle of the character pictures, drawn for every skin: one soft
 * ball with two round ears and four paws, a coat of fine fur, a little curl on
 * the crown, big shiny eyes with soft lids and a small nose.
 *
 * `source` is the character file: the body uses its shape, and the game's own
 * fur and face go on top of it. `parent` is where the eyes and the smile go.
 * `eyes` is filled with the eye groups, so the blink works on them.
 */
function makeFurBody(species, source, surface, eyes) {
  const group = new THREE.Group();
  // The eye sockets of the character file are left out: the Puffle wears the
  // big shiny eyes of the pictures instead.
  const inEye = (x, y, z) => Math.abs(x) < 0.32 && Math.abs(y) < 0.18 && z > 0.05;
  const coat = coatTexture(species);
  const wearSkin = species.model3d && skinHasPicture(species.modelSkin);
  const paint = (object, rough = 0.95) => {
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (!material) continue;
      material.vertexColors = false;
      material.roughness = rough;
      material.metalness = 0;
      if (coat) {
        material.map = coat;
        material.color.set(0xffffff);
      }
      material.needsUpdate = true;
    }
  };
  // A fur picture skin takes the whole ball, as on the round Puffle. A skin
  // with no picture keeps the coat and only changes the eyes.
  const ball = (geo, rough) => {
    geo.computeVertexNormals();
    const mat = coat
      ? new THREE.MeshStandardMaterial({ map: coat, roughness: rough ?? 0.95, metalness: 0 })
      : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradientMap() });
    const mesh = new THREE.Mesh(geo, mat);
    if (wearSkin) paint(mesh, rough ?? 0.9);
    return mesh;
  };
  // Body, ears and tail in one ball, coloured by the coat of the species.
  const bodyGeo = roundBody(species, !!coat);
  if (!coat) {
    const top = new THREE.Color(species.body[0]);
    const bottom = new THREE.Color(species.body[1]);
    const skinTints = Array.isArray(species.patternColors) && species.patternColors.length
      ? species.patternColors.map((hex) => new THREE.Color(hex))
      : null;
    const colors = [];
    const pos = bodyGeo.attributes.position;
    const v = new THREE.Vector3();
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i);
      if (inEye(v.x, v.y - BODY_Y, v.z)) v.set(0, BODY_Y - BODY_R, 0);
      const t = THREE.MathUtils.clamp((v.y - (BODY_Y - BODY_R)) / (BODY_R * 2), 0, 1);
      if (species.rainbow) rainbowFurColor(v.x / BODY_R, (v.y - BODY_Y) / BODY_R, v.z / BODY_R, c);
      else c.copy(bottom).lerp(top, Math.pow(t, 1.15));
      if (species.pattern && species.pattern !== 'plain') {
        const nx = v.x / BODY_R;
        const ny = (v.y - BODY_Y) / BODY_R;
        const nz = v.z / BODY_R;
        const dense = PATTERN_DENSITY[species.pattern] || 1;
        const k = faceMask(nx, ny, nz, patternMask(species.pattern, nx, ny, nz, (species.patternScale || 1) * dense));
        if (k > 0) {
          const tint = skinTints ? patternTint(species.pattern, nx, ny, nz, (species.patternScale || 1) * dense, skinTints) : top;
          c.lerp(tint, Math.min(0.95, k * (species.patternStrength || 0.18) * 3));
        }
      }
      colors.push(c.r, c.g, c.b);
    }
    bodyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  const body = ball(bodyGeo, 0.95);
  group.add(body);
  // Four little paws under the ball, as in the pictures.
  for (const [x, z] of [[-0.26, 0.3], [0.26, 0.3], [-0.24, -0.24], [0.24, -0.24]]) {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(BODY_R * 0.17, 12, 10), body.material.clone ? body.material.clone() : body.material);
    if (body.material.map) {
      paw.material.map = body.material.map;
      paw.material.color.set(0xffffff);
    } else {
      paw.material.vertexColors = false;
      paw.material.color.set(species.body[1]);
      if (paw.material.isToonMaterial || paw.material.gradientMap === undefined) {
        paw.material = new THREE.MeshToonMaterial({ color: species.body[1], gradientMap: toonGradientMap() });
      }
    }
    paw.position.set(x, body.material.map ? 0.09 : 0.085, z);
    paw.scale.set(1, 0.85, 1.1);
    group.add(paw);
  }
  // The whole head is a soft ball of fur, the soft skirt of the pictures.
  // Fur: the tuft coat of the skin, on the ball, the ears and the tail. A
  // knitted or glass coat shows its own surface, so it takes no tufts.
  if (!species.glass && !KNITTED_COATS.has(species.pattern)) plushCoat(species, group, null);
  // The curl on the crown, in the colour of the coat under it.
  crownCurl(species, group);
  // Big shiny eyes with a soft lid, and a small nose and smile below them.
  faceModel(species, group, surface, eyes);
  return group;
}

function buildImportedPuffle(species, source) {
  // A Candy Rush character uses its own model shape. Its colours come from
  // its species palette, because most of those GLB files have no colour data.
  const pivot = new THREE.Group();
  const root = new THREE.Group();
  const inner = new THREE.Group();
  pivot.add(root);
  root.add(inner);
  inner.position.y = 0.02;
  pivot.scale.setScalar(PUFFLE_SCALE);

  // The character file gives the shape only. The Puffle wears the picture of
  // its skin, or its own plain coat, and the game's own eyes and smile.
  const model = source.clone(true);
  const turntable = new THREE.Group();
  // A skin picture goes round the body, so every mesh gets map coordinates
  // built from its shape, even when the file has some of its own.
  // A picked body colour (species.dye) also takes the place of the file's own confetti texture.
  const paintedSkin = !!(species.coatPicture || species.furImage || species.modelSkin || species.dye);
  // The map of the file itself, copied by every clone. A skin picture replaces
  // it; a skin with no picture keeps it.
  let sourceMap = null;
  model.traverse((object) => {
    if (object.isMesh && object.material && !sourceMap) sourceMap = object.material.map || null;
  });
  // The file's own texture is kept on every plain Puffle, not on a chosen skin.
  const keepFileTexture = !!sourceMap && !paintedSkin;
  // A textured file already has its own map coordinates for its atlas. Keep
  // them when its own texture is drawn; new coat pictures still wrap round.
  model.traverse((object) => {
    if (object.isMesh && object.geometry && !keepFileTexture) object.geometry = coatUvGeometry(object.geometry);
  });
  // The picture of the skin: the player's coat picture, or the skin's fur.
  // It goes on the shared material, before any copy, so a copy that ignores a
  // map still takes the picture.
  const coatImage = coatPicture(species.coatPicture);
  const furImage = coatImage ? null : furTexture(species.furImage || species.modelSkin);
  // One picture for the whole body: the coat picture of a skin, or the fur
  // picture of the Puffle laid over its own colour.
  const tint = coatColourTexture(species);
  // A fur skin with no picture keeps the colour of its skin.
  const skinPicture = coatImage || (species.coatPicture ? null : furImage ? furWithColour(furImage, tint) : tint);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const extent = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(extent) || extent <= 0) {
    if (typeof window !== 'undefined') window.__whyNull = { extent, size: size.toArray(), meshes: (() => { let n = 0; model.traverse((o) => { if (o.isMesh) n += 1; }); return n; })() };
    return null;
  }
  const scale = 0.94 / extent;
  model.scale.multiplyScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  model.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    if (object.geometry) object.geometry.userData.shared = true;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const clones = materials.map((material) => material.clone());
    object.material = Array.isArray(object.material) ? clones : clones[0];
    for (const material of clones) {
      // The body takes the game's own simple, satin coat. It draws the skin
      // picture as it is, with no extras from the file.
      material.vertexColors = false;
      material.roughness = 0.85;
      material.metalness = 0;
      material.aoMap = null;
      material.emissiveMap = null;
      material.alphaTest = 0;
      material.aoMapIntensity = 1;
      material.normalMap = null;
      material.envMap = null;
      // The file's own roughness picture stops the skin picture from drawing,
      // so the body keeps one picture only.
      material.roughnessMap = null;
      material.metalnessMap = null;
      // The picture of the skin, or the plain coat of the Puffle. A texture the
      // clone also took as its map belongs to the file, and goes.
      // A plain Puffle keeps the texture of the model file itself. A chosen skin
      // still paints its own picture over the body.
      material.map = keepFileTexture ? sourceMap : (skinPicture || (material.map === sourceMap ? null : material.map) || null);
      material.color.set(skinPicture || keepFileTexture ? 0xffffff : 0xf7f6f3);
      // A dark coat keeps light of its own colour, so its fur still shows.
      if (skinPicture && !keepFileTexture) {
        material.emissive.set(species.body?.[0] || '#ffffff');
        material.emissiveMap = skinPicture;
        material.emissiveIntensity = 0.35;
      }
      // The body is drawn from the outside only, so no inner surface shows at
      // a close look.
      material.transparent = false;
      material.alphaMap = null;
      material.side = skinPicture ? THREE.FrontSide : THREE.DoubleSide;
      // A glowing coat lights its own body.
      if (GLOW_COATS.has(species.coatPicture)) {
        material.emissive.set(0x2a6a1a);
        material.emissiveIntensity = 0.55;
      }
      material.needsUpdate = true;
    }
  });
  turntable.add(model);
  inner.add(turntable);
  // Inherited mutations are real 3D attachments, not just palette accents.
  addGenomeOrnaments(inner, species);
  // The face sits on the front of the head of the file. The head is measured
  // from the parts of the file, turned to face the camera, so the eyes are
  // never too big and always on the front.
  model.updateMatrixWorld(true);
  model.traverse((object) => { if (object.isMesh) object.geometry.computeBoundingBox(); });
  const world = headBox(model);
  const headSpan = Math.max(1e-6, Math.max(world.max.x - world.min.x, (world.max.y - world.min.y) * 0.7)) * 0.5;
  // Two measures of the ball of the head: the back of it, and the height where
  // the file keeps its own eyes (a point on the front).
  let back = world.max.z;
  let eyeLine = world.min.y + (world.max.y - world.min.y) * 0.5;
  model.traverse((object) => {
    const mesh = object.isMesh ? object : null;
    const geo = mesh && mesh.geometry;
    if (!geo || !geo.attributes?.uv) return;
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    let seen = false;
    for (let i = 0; i < p.count; i += 1) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      if (u > 0.455 && u < 0.545 && v > 0.215 && v < 0.275) {
        eyeLine = p.getY(i) * mesh.matrixWorld.elements[5] + mesh.matrixWorld.elements[13];
        seen = true;
        break;
      }
    }
    if (seen) {
      let low = Infinity;
      for (let i = 0; i < p.count; i += 1) low = Math.min(low, p.getZ(i));
      back = low * mesh.matrixWorld.elements[10] + mesh.matrixWorld.elements[14];
    }
  });
  const surface = {
    bounds: { min: { x: -headSpan, y: world.min.y }, max: { x: headSpan, y: world.max.y } },
    // A round head: the front at the given place across and up the head.
    frontZ: (x, y) => {
      const low = world.min.y + headSpan * 2 * (0.44 + 0.14);
      const across = Math.min(1, Math.abs(x) / headSpan);
      const up = Math.min(1, Math.abs(y - low) / headSpan);
      return world.max.z - headSpan * 0.08 + Math.sqrt(Math.max(0, 1 - across * across - up * up * 0.6)) * headSpan * 0.02;
    },
    // The lid of each eye takes the picture under it.
    lidMap: skinPicture || null,
    // A dark mark on a dark coat turns light, so the face still reads.
    markColour: playableInk(species),
    // The size of the face and the height of the eyes on the head: pupils sit
    // just under the middle, where the model has its own eyes.
    eyeSize: headSpan * 0.34,
    faceY: world.min.y + headSpan * 2 * (0.44 + 0.14),
    faceSpread: headSpan * 0.55,
    // The head is big, so the eyes hang a little proud of it, clear of the fur.
    faceOut: 0.06,
    lidColour: '#3a1230',
    pupilColour: 0x1a0c22,
  };
  // The eyes take the colour of the skin: the coat picture's own colour, or
  // the iris of the skin. The file's own eyes are under the picture.
  const skinEye = coatIris(species.coatPicture) || (paintedSkin ? species.iris || species.eyeColor || '' : '');
  const eyes = [];
  // A textured file brings its own painted face, so keep those eyes alone.
  // When a skin or body colour replaces the file's picture, add the game's
  // eye rig so the Puffle still has eyes that stay on its face.
  if (!keepFileTexture || species.gameEyes) {
    eyesOnlyModel(turntable, headSpan, world, back, eyeLine, skinEye ? { ...species, iris: skinEye } : species);
  }

  if (!blobShadowTex) blobShadowTex = softCircleTexture(128, 0.35);
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: blobShadowTex,
      color: species.aura,
          transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
  aura.scale.setScalar(1.9);
  aura.position.set(0, 0.47, -0.08);
  inner.add(aura);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: blobShadowTex,
      color: species.aura,
          transparent: true,
    opacity: 0.12,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
  glow.scale.setScalar(0.9);
  glow.position.set(0, 0.9, 0.1);
  inner.add(glow);

  // No hat, crown or flower sits on the 3D model: the coat is the whole look.
  const crownMark = false;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ visible: false }));
  crystal.visible = false;
  crystal.userData.noSkin = true;
  inner.add(crystal);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.05),
    new THREE.MeshBasicMaterial({
      map: blobShadowTex,
      color: 0x4a2b52,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  shadow.userData.noSkin = true;
  pivot.add(shadow);

  // A Candy Rush character is already complete: its card draws it as it is.
  if (species.model) pivot.userData.keepLook = true;
  return {
    pivot,
    root,
    inner,
    aura,
    orbit: new THREE.Group(),
    crystal,
    glow,
    shadow,
    speciesId: species.id,
    // True when the Puffle wears its own mark on the head.
    headMark: crownMark,
    rig: { eyes, paws: [], feet: [], crest: null },
    spinAura: null,
    anim: { blinkT: 0, nextBlink: 1.5 + Math.random() * 2.5 },
  };
}

export function buildPuffle(species, importedModel = null) {
  // The new 3D model file is the only body. It enters plain, with no skin.
  const characterFile = importedModel || PUFFLE_FILE;
  if (characterFile) {
    const imported = buildImportedPuffle(species, characterFile);
    if (imported) return imported;
  }

  const pivot = new THREE.Group();
  const root = new THREE.Group();
  const inner = new THREE.Group();
  pivot.add(root);
  root.add(inner);
  inner.position.y = 0.02;
  pivot.scale.setScalar(PUFFLE_SCALE);

  // body + cartoon outline
  const bodyGeo = gradientBody(species);
  // Cartoon body: flat bands of colour, no gloss. A glass coat keeps its shine.
  const bodyMat = species.glass
    ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 })
    : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradientMap() });
  // Glass coat: clear fur, a low facet level and polished like cut crystal.
  if (species.glass && !species.furImage) {
    bodyMat.transparent = true;
    bodyMat.opacity = 0.78;
    bodyMat.roughness = 0.14;
    bodyMat.metalness = 0.12;
    bodyMat.envMapIntensity = 1.4;
  }
  // A painted coat: the fur picture covers the whole body, so the tie-dye and
  // glitter coats keep their look instead of flattening to one colour.
  // A skin that dresses a 3D model also keeps its picture on the plain Puffle.
  const painted = species.furImage || species.modelSkin
    ? furTexture(species.furImage || species.modelSkin)
    : null;
  if (painted) {
    bodyMat.vertexColors = false;
    bodyMat.color.set(0xffffff);
    bodyMat.map = painted;
    bodyMat.roughness = 0.74;
  }
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = BODY_Y;
  body.castShadow = true;
  bodyGeo.computeBoundingBox();
  inner.add(body);
  const faceSurface = faceSurfaceSampler(bodyGeo, inner.position.y);

  const outline = new THREE.Mesh(
    bodyGeo,
    new THREE.MeshBasicMaterial({ color: toonInk(species.body[1]), side: THREE.BackSide })
  );
  outline.position.y = BODY_Y;
  outline.scale.setScalar(1.05);
  inner.add(outline);

  // rig parts the animation drives
  const eyes = [];
  const paws = [];
  const feet = [];
  // A small tuft of fur on the crown, one shade lighter than the body.
  // Every skin gets one, as the hop bounce swings it.
  const crest = new THREE.Group();
  {
    const tuftMat = toonMat(new THREE.Color(species.fluff || species.body[0]).lerp(new THREE.Color(0xffffff), 0.12));
    for (let i = -1; i <= 1; i += 1) {
      const strand = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34 - Math.abs(i) * 0.07, 7), tuftMat);
      strand.position.set(i * 0.1, 0.12 - Math.abs(i) * 0.04, 0.05);
      strand.rotation.z = -i * 0.6;
      strand.rotation.x = -0.3;
      strand.scale.z = 0.7;
      crest.add(strand);
    }
    crest.position.set(0, BODY_Y + BODY_R * 0.9, 0.05);
    inner.add(crest);
  }
  // Bold hair spikes round the crown and the sides, like the cartoon Puffle.
  if (TOON) toonSpikes(species, inner);

  // White face patch: the big soft cloud of the cartoon Puffle. It sits just
  // proud of the body, so the eyes and smile read on clean white.
  if (TOON) toonFace(inner, faceSurface);

  // belly, paws, feet
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 14, 10),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(species.belly).lerp(new THREE.Color(0xffffff), 0.15),
      roughness: 0.85,
    })
  );
  belly.scale.set(1, 0.55, 0.24);
  belly.position.set(0, 0.235, 0.44);
  if (!TOON) inner.add(belly);

  for (const side of [-1, 1]) {
    // Short round arms tucked against the ball, like the plush picture.
    const paw = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      softMat(species.fluff)
    );
    paw.position.set(side * 0.42, 0.3, 0.16);
    paw.scale.set(0.85, 1, 0.85);
    paw.userData.rest = paw.position.clone();
    inner.add(paw);
    paws.push(paw);

    // Small round feet peeking out under the ball, a little bigger so they
    // show from the run camera.
    const foot = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 12, 10),
      new THREE.MeshStandardMaterial({ color: species.body[1], roughness: 0.7 })
    );
    foot.position.set(side * 0.2, 0.045, 0.24);
    foot.scale.set(1, 0.68, 1.2);
    foot.userData.rest = foot.position.clone();
    inner.add(foot);
    feet.push(foot);

    const width = faceSurface.bounds.max.x - faceSurface.bounds.min.x;
    const height = faceSurface.bounds.max.y - faceSurface.bounds.min.y;
    const cheekX = side * width * 0.30;
    const cheekY = BODY_Y - inner.position.y - height * 0.029;
    const cheek = new THREE.Mesh(
      new THREE.SphereGeometry(width * 0.072, 10, 8),
      new THREE.MeshStandardMaterial({ color: species.cheek, roughness: 0.8 })
    );
    cheek.position.set(cheekX, cheekY, faceSurface.frontZ(cheekX, cheekY));
    cheek.scale.set(1, 0.62, 0.35);
    if (!TOON) inner.add(cheek);

    eyes.push(eye(species, side, inner, faceSurface));
  }

  // Rainbow details: coloured paw pads, coloured feet and a bead halo.
  if (species.rainbowDetails) {
    const hues = [0.95, 0.08, 0.16, 0.33, 0.55, 0.75];
    const rainbowMat = (i, light = 0.62) => new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(hues[i % hues.length], 0.92, light),
      roughness: 0.5,
    });
    paws.forEach((paw, i) => { paw.material = rainbowMat(i); });
    feet.forEach((foot, i) => { foot.material = rainbowMat(i + 3, 0.58); });
    const halo = new THREE.Group();
    for (let i = 0; i < 6; i += 1) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(0.3, 0.032, 8, 10, Math.PI / 3),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color().setHSL(hues[i], 0.95, 0.62),
          emissive: new THREE.Color().setHSL(hues[i], 0.95, 0.5),
          emissiveIntensity: 0.6,
          roughness: 0.35,
        })
      );
      arc.rotation.z = (i / 6) * Math.PI * 2;
      halo.add(arc);
    }
    halo.rotation.x = -0.38;
    halo.position.set(0, EAR_Y + EAR_R + 0.46, -0.04);
    halo.scale.setScalar(1.3);
    inner.add(halo);
  }

  // Sonic Rush spin ball: a soft glow shell and two speed rings, shown only
  // while the Puffle rolls. They sit on the body, so they spin with it. They
  // stay small and faint, so the spinning Puffle still shows through them.
  const spinAura = new THREE.Group();
  {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.018, 6, 24), ringMat);
    ring1.rotation.y = Math.PI / 2;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.015, 6, 24), ringMat);
    ring2.rotation.set(Math.PI / 3, Math.PI / 2, 0);
    spinAura.add(shell, ring1, ring2);
    spinAura.position.y = BODY_Y;
    spinAura.visible = false;
    inner.add(spinAura);
  }

  noseAndSmile(inner, faceSurface, species);
  // On the text model the eyes sit on the fur coat, so they are collected
  // there and the Puffle's own eyes are not drawn.
  if (!species.glass) eyes.length = 0;
  else for (const side of [-1, 1]) eyes.push(eye(species, side, inner, faceSurface));
  if (species.rainbow) rainbowSprinkles(inner, faceSurface);
  faceSurface.dispose();
  // Every Puffle in the pictures is a soft furry ball with two round ears, a
  // little curl on the crown, big shiny eyes and a small nose. A painted coat
  // keeps its picture, so the fur lobes stay off it.
  if (!species.furImage && !species.modelSkin) furFringe(species, inner);
  // A glass coat has its own cut facets, so it takes no fur. The eyes of the
  // Puffle live in the fur coat of the model, so they blink there.
  if (!species.glass) plushCoat(species, inner);
  crownCurl(species, inner);
  // No hat, crown or flower sits on the round Puffle either.
  const headMark = false;

  // Glass coat: a scatter of crystal facets on the body, so it reads as cut
  // glass and not only as clear fur.
  if (species.glass) {
    const facetRand = (i) => Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1;
    const facets = new THREE.Group();
    for (let i = 0; i < 26; i++) {
      const y = facetRand(i) * 1.7 - 0.85;
      const a = facetRand(i + 40) * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - (y / 0.92) ** 2)) * BODY_R * 0.985;
      const size = 0.07 + facetRand(i + 90) * 0.09;
      const facet = new THREE.Mesh(
        new THREE.OctahedronGeometry(size, 0),
        new THREE.MeshStandardMaterial({
          color: 0xdff4ff,
          emissive: 0x7fc8ff,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.55,
          roughness: 0.08,
          metalness: 0.2,
          flatShading: true,
        })
      );
      facet.scale.set(1, 1.25, 0.55);
      facet.position.set(Math.cos(a) * r, BODY_Y + y, Math.sin(a) * r);
      facet.lookAt(0, BODY_Y, 0);
      facets.add(facet);
    }
    inner.add(facets);
  }

  // The forehead crystal is not part of the look of the pictures, so it stays
  // hidden. The object is always made, because the animation turns it.
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ visible: false }));
  crystal.visible = false;
  crystal.userData.noSkin = true;
  inner.add(crystal);

  const glowTex = softCircleTexture(128, 0.5);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: species.aura,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glow.scale.setScalar(0.5);
  glow.position.set(0, BODY_Y + 0.38, 0.33);
  glow.visible = crystal.visible;
  inner.add(glow);
  // The same mutation ornaments dress the built-in plush model.
  addGenomeOrnaments(inner, species);

  // aura halo around the whole spirit
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: species.aura,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  aura.scale.setScalar(2.1);
  aura.position.set(0, BODY_Y + 0.08, -0.1);
  inner.add(aura);

  // orbiting petals
  const orbit = new THREE.Group();
  const petalMat = new THREE.MeshStandardMaterial({
    color: species.aura,
    emissive: new THREE.Color(species.aura).multiplyScalar(0.6),
    roughness: 0.4,
  });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(PETAL_GEO, petalMat);
    p.scale.setScalar(0.7 + i * 0.08);
    orbit.add(p);
  }
  orbit.position.y = BODY_Y + 0.05;
  inner.add(orbit);

  // soft ground shadow so the spirit reads as floating just above the grass
  if (!blobShadowTex) blobShadowTex = softCircleTexture(128, 0.35);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.05),
    new THREE.MeshBasicMaterial({
      map: blobShadowTex,
      color: 0x4a2b52,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  shadow.userData.noSkin = true;
  pivot.add(shadow);

  return {
    pivot,
    root,
    inner,
    aura,
    orbit,
    crystal,
    glow,
    shadow,
    speciesId: species.id,
    headMark,
    rig: { eyes, paws, feet, crest },
    spinAura,
    anim: { blinkT: 0, nextBlink: 1.5 + Math.random() * 2.5 },
  };
}

const BLINK_TIME = 0.17;


/**
 * Per-frame life for a Rollo: blinking, idle breathing, a running step,
 * a tucked-up pose in the air, a happy hop after a pickup and a shake
 * when hurt. Options (all optional):
 *   moving   stride speed in rad/s while running on the ground (0 = idle)
 *   airborne true while in the air (paws up, body stretched)
 *   cheer    seconds since a pickup celebration started (0 = none)
 *   hurt     seconds of hurt-shake remaining
 *   rolling  feet pedal around the body during the rolling power
 */
export function animatePuffle(handle, dt, t, opts = {}) {
  const { moving = 0, airborne = false, cheer = -1, hurt = 0, rolling = false, dashing = false, spinning = false, bouncePhase = 0, hop = 0, squash = 0, crest = 0 } = opts;
  const anim = handle.anim;
  // The spin ball glow shows only while the Puffle rolls, and turns with it.
  if (handle.spinAura) {
    handle.spinAura.visible = rolling || dashing || spinning;
    if (handle.spinAura.visible) {
      const speed = dashing ? 30 : spinning ? 44 : 18;
      handle.spinAura.rotation.z += dt * speed;
      handle.spinAura.rotation.y += dt * speed * 0.66;
      const pulse = dashing ? 1 + Math.sin(t * 34) * 0.055 : spinning ? 1 + Math.sin(t * 36) * 0.075 : 1;
      handle.spinAura.scale.setScalar(pulse);
    } else {
      handle.spinAura.scale.setScalar(1);
    }
  }
  // The crest tuft nods as the Puffle hops. It lies flat when the Puffle is
  // still, in the air, or spinning in a fever ball.
  if (handle.rig.crest) {
    handle.rig.crest.rotation.z = crest > 0 && hop > 0 && !airborne && !rolling ? Math.sin(t * 12) * crest : 0;
  }

  // blink: one quick lid-close, then a random pause
  if (anim.blinkT > 0) anim.blinkT = Math.max(0, anim.blinkT - dt);
  else {
    anim.nextBlink -= dt;
    if (anim.nextBlink <= 0) {
      anim.blinkT = BLINK_TIME;
      anim.nextBlink = 2.2 + Math.random() * 3;
    }
  }
  const lid = anim.blinkT > 0 ? 1 - Math.sin((1 - anim.blinkT / BLINK_TIME) * Math.PI) * 0.92 : 1;
  // An eye group closes, and a lid pivot tips its soft lid down over the eye.
  for (const e of handle.rig.eyes) {
    if (e.userData.lid) e.rotation.x = (1 - lid) * 1.5;
    else e.scale.y = lid;
  }

  // breathing, plus a stretch while airborne
  const breath = Math.sin(t * 2.6);
  const air = airborne ? 1 : 0;
  handle.inner.scale.set(
    (1 - breath * 0.009) * (1 - air * 0.03),
    (1 + breath * 0.018) * (1 + air * 0.07),
    (1 - breath * 0.009) * (1 - air * 0.03)
  );
  // While rolling the body is a round ball, with a soft squash and side-to-side
  // wobble. Reset the extra yaw as soon as the roll ends.
  const rollPose = rolling ? rollingAnimationPose(t) : null;
  const movePose = movementAnimationPose(t, { dashing, spinning, bounce: bouncePhase });
  handle.inner.rotation.y = rollPose ? rollPose.bodyYaw : movePose.spinRotation;
  handle.inner.rotation.x = spinning ? Math.sin(t * 18) * 0.08 : 0;
  if (rollPose) handle.inner.scale.setScalar(rollPose.bodyScale);
  else if (spinning) handle.inner.scale.setScalar(movePose.spinCurl);
  else {
    handle.inner.scale.x *= movePose.dashStretch * movePose.bounceSquash;
    handle.inner.scale.y *= movePose.dashStretch * movePose.bounceStretch;
    handle.inner.scale.z *= movePose.dashStretch * movePose.bounceSquash;
  }

  // running: a bounce per stride, feet alternating, arms swinging
  const stride = !airborne && (moving > 0 || rolling) ? 1 : 0;
  const phase = t * (rolling ? 17.5 : moving);
  let bounce = stride ? Math.abs(Math.sin(phase)) * 0.05 : 0;
  if (rolling) bounce *= 0.35;

  // landing-hop celebration after a pickup
  if (cheer >= 0 && cheer < 0.4) bounce += Math.sin((cheer / 0.4) * Math.PI) * 0.14;

  handle.inner.position.y = 0.02 + bounce + hop;
  handle.inner.rotation.z = (hurt > 0 ? Math.sin(hurt * 42) * hurt * 0.45 : 0)
    + (rolling ? 0 : movePose.dashLean + movePose.spinWobble);
  // The Club Penguin hop: the body stretches tall at the top of the bounce
  // and squashes wide on landing.
  if (squash && !rolling && !airborne) {
    const tall = 1 + squash;
    const wideHop = 1 - squash * 0.5;
    handle.inner.scale.x *= wideHop;
    handle.inner.scale.z *= wideHop;
    handle.inner.scale.y *= tall;
    handle.inner.rotation.x = 0.14;
  }

  handle.rig.feet.forEach((foot, i) => {
    const f = Math.sin(phase + i * Math.PI) * stride;
    foot.position.copy(foot.userData.rest);
    if (rolling || spinning) {
      // A rolling or high-speed spinning Puffle tucks into a ball: the feet pull in tight instead of
      // stepping, so the whole body reads as one rolling ball.
      foot.position.set(foot.position.x * 0.55, BODY_Y * 0.42, 0.1);
      const flutter = spinning ? Math.sin(t * 38 + i * Math.PI) * 0.08 : rollingAnimationPose(t, i).limbFlutter * 0.35;
      foot.rotation.x = -0.6 + flutter;
      foot.scale.setScalar(spinning ? 0.62 : 0.7);
    } else {
      foot.scale.setScalar(1);
      foot.position.z += f * 0.06;
      foot.position.y += Math.max(0, f) * 0.035;
      foot.rotation.x = 0;
    }
  });
  handle.rig.paws.forEach((paw, i) => {
    paw.position.copy(paw.userData.rest);
    if (rolling || spinning) {
      const flutter = spinning ? Math.sin(t * 38 + i * Math.PI) * 0.08 : rollingAnimationPose(t, i).limbFlutter;
      paw.rotation.x = 1.2 + flutter;
      paw.position.set(paw.position.x * 0.6, paw.position.y - 0.1 + flutter * 0.035, 0.12);
    } else if (dashing) {
      paw.rotation.x = 0.85;
      paw.position.z -= 0.09;
      paw.position.y += Math.sin(t * 34 + i * Math.PI) * 0.025;
    } else if (airborne) {
      paw.rotation.x = spinning ? -1.25 : -0.9;
      paw.position.y += spinning ? 0.08 : 0.04;
    } else {
      paw.rotation.x = Math.sin(phase + i * Math.PI) * 0.45 * stride;
    }
  });
}

export function disposePuffle(handle) {
  handle.pivot.parent?.remove(handle.pivot);
  handle.pivot.traverse((o) => {
    if (!o.isMesh || o.isSprite) return;
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) m?.dispose?.();
  });
}
