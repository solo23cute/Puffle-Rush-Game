import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOSSOM_GEO, BLOSSOM_CORE_GEO, PETAL_GEO, softCircleTexture } from './shapes.js';
import furSpectrum from './assets/fur-spectrum.jpg';
import furBabyRainbow from './assets/fur-babyrainbow.jpg';
import furHolo from './assets/fur-holo.jpg';
import furGlitterSwirl from './assets/fur-glitterswirl.jpg';

/** Painted fur coats: the body wears the picture instead of a flat colour. */
const FUR_IMAGES = {
  spectrum: furSpectrum,
  babyrainbow: furBabyRainbow,
  holo: furHolo,
  glitterswirl: furGlitterSwirl,
};
const furTextures = new Map();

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

function furTexture(key) {
  if (!FUR_IMAGES[key]) return null;
  let tex = furTextures.get(key);
  if (!tex) {
    tex = new THREE.TextureLoader().load(FUR_IMAGES[key]);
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

let blobShadowTex = null;
const softMat = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, ...extra });

function displace(geo) {
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const d = v.length();
    const n = 1 + 0.035 * Math.sin(v.y * 9 + v.x * 6) + 0.028 * Math.sin(v.z * 11 - v.y * 5);
    v.multiplyScalar((BODY_R * n) / d);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
}

function rainbowFurColor(x, y, z, target) {
  const hue = THREE.MathUtils.euclideanModulo(0.52 + x * 0.72 + z * 0.12 + y * 0.08, 1);
  // Soft pastel rainbow. A low saturation turns the green band into mint, so
  // the coat no longer shows a hard green patch on one side of the body.
  return target.setHSL(hue, 0.56, 0.72 - Math.abs(y) * 0.03);
}

/**
 * Fur pattern mask for the 100 Puffle styles. Returns 0..1 across the body
 * surface, so the pattern is painted into the same vertex colours as the
 * gradient instead of needing a texture per style.
 */
function patternMask(kind, x, y, z, scale) {
  const a = Math.atan2(z, x);
  // The densities climb from soft to fine. Compressing the top of the range
  // keeps the finest styles from shrinking below the fur mesh's resolution,
  // where they read as dirt instead of a pattern.
  const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
  switch (kind) {
    case 'stripes': return 0.5 + 0.5 * Math.sin(y * 15 * s + a * 1);
    case 'spots': return Math.max(0, Math.sin(x * 6 * s) * Math.sin(y * 7 * s) * Math.sin(z * 6 * s));
    case 'swirl': return 0.5 + 0.5 * Math.sin(a * 3 + y * 5.5 * s);
    case 'checker': {
      const n = Math.max(2, 2 * Math.round(2 * s));
      const cell = Math.floor((a / (Math.PI * 2) + 0.5 + 0.5 / n) * n) % n;
      return (cell + Math.floor((y + 1) * 3.2 * s)) % 2 ? 1 : 0;
    }
    case 'speckle': return Math.pow(Math.max(0, Math.sin(x * 7.5 * s) * Math.cos(z * 7 * s) * Math.sin(y * 6.5 * s)), 0.6);
    case 'waves': return 0.5 + 0.5 * Math.sin(y * 12 * s + Math.sin(a * 2) * 1.5);
    case 'rings': return 0.5 + 0.5 * Math.sin(y * 13 * s);
    case 'patches': return Math.sin(x * 3 * s) * Math.cos(z * 2.6 * s) + Math.sin(y * 3.4 * s) > 0.25 ? 1 : 0;
    case 'sparkle': return Math.pow(Math.max(0, Math.sin(x * 6.5 * s) * Math.sin(z * 7.5 * s) * Math.sin(y * 6 * s)), 3);
    // Plinko skins: soft bokeh discs, rainbow light streaks, dark doodle
    // blobs and gold star flecks.
    case 'bokeh': {
      const gx = x * 4.2 * s;
      const gy = y * 4.8 * s;
      const gz = z * 4.2 * s;
      const d = Math.hypot(gx - Math.round(gx), gy - Math.round(gy), gz - Math.round(gz));
      return d < 0.46 ? Math.pow(1 - d / 0.46, 0.8) : 0;
    }
    case 'streaks': return 0.5 + 0.5 * Math.sin(a * Math.max(1, Math.round(22 * s)));
    case 'doodle': return Math.sin(x * 5.5 * s) * Math.cos(z * 4.5 * s) + Math.sin(y * 5 * s) > 0.2 ? 1 : 0;
    case 'goldstars': return Math.pow(Math.max(0, Math.sin(x * 8 * s) * Math.sin(z * 9 * s) * Math.sin(y * 7 * s)), 2);
    // Candy skins: packed glossy jelly blobs and a fine sugar crust.
    case 'gummy': {
      const gx = x * 3.2 * s;
      const gy = y * 3.6 * s;
      const gz = z * 3.2 * s;
      const d = Math.hypot(gx - Math.round(gx), gy - Math.round(gy), gz - Math.round(gz));
      return d < 0.62 ? Math.pow(1 - d / 0.62, 0.55) : 0;
    }
    case 'sugared': return Math.pow(Math.max(0, Math.sin(x * 21 * s) * Math.sin(z * 23 * s) * Math.sin(y * 22 * s)), 5);
    // Cosmic skins: concentric rainbow bands that swirl around the body, and
    // dark oil-slick marble.
    case 'prismswirl': {
      const r = Math.hypot(x, y * 1.1, z);
      return 0.5 + 0.5 * Math.sin(r * 16 * s + a * 2);
    }
    case 'oilslick': return 0.5 + 0.5 * Math.sin(y * 7 * s + Math.sin(a * 3) * 2.4 + x * 3 * s);
    // Op-art wedges and molten veins.
    case 'sunburst': {
      const n = Math.max(2, 2 * Math.round(11 * s));
      const t = (a / (Math.PI * 2) + 0.5 + 0.25 / n) * n;
      return t - Math.floor(t) < 0.5 ? 1 : 0;
    }
    case 'embervein': return Math.pow(Math.max(0, Math.sin(y * 8 * s + Math.sin(a * 3) * 3.1 + Math.sin(x * 2.4) * 1.6)), 10);
    // Light rain: soft vertical shafts, and the same in rose with bokeh dots.
    case 'lightfall': return Math.pow(0.5 + 0.5 * Math.sin(a * Math.max(1, Math.round(14 * s))), 2);
    case 'rosebeam': {
      const beams = Math.pow(0.5 + 0.5 * Math.sin(a * Math.max(1, Math.round(12 * s))), 3);
      const dots = Math.pow(Math.max(0, Math.sin(x * 9 * s) * Math.sin(y * 9 * s) * Math.sin(z * 9 * s)), 6);
      return Math.max(beams, dots);
    }
    // Long rainbow fur, soft pastel marble, a comet band with stars, and
    // layered translucent petals.
    case 'rainbowfleece': return Math.pow(0.5 + 0.5 * Math.sin(y * 20 * s + Math.sin(x * 4.2) * 2.6 + Math.sin(z * 3.1) * 1.4), 3);
    case 'pastelwisp': return Math.pow(0.5 + 0.5 * Math.sin(x * 3.6 * s + Math.sin(y * 3.2) * 2.2 + Math.sin(z * 2.4) * 1.6), 2);
    // A dense pelt of long rainbow fur: fine strands in soft S-curls.
    case 'prismpelt': return Math.pow(0.5 + 0.5 * Math.sin(y * 24 * s + Math.sin(a * 3 + y * 2.2) * 3.2), 0.65);
    // Three more long-fur coats: aurora curtains, sunset bands and candy floss.
    case 'aurorafur': return Math.pow(0.5 + 0.5 * Math.sin(a * 5 + y * 3.4 * s), 1.1);
    case 'sunsetfur': return Math.pow(0.5 + 0.5 * Math.sin((x + y * 0.8) * 7 * s), 0.9);
    case 'candyfur': return Math.pow(0.5 + 0.5 * Math.sin(a * 3 + y * 6 * s + Math.sin(x * 3) * 1.2), 0.8);
    case 'comettail': {
      const band = Math.exp(-Math.pow((x + y * 0.7 + 0.2) * 3.4 * s, 2));
      const stars = Math.pow(Math.max(0, Math.sin(x * 20 * s) * Math.sin(y * 21 * s) * Math.sin(z * 20 * s)), 5);
      return Math.max(band, stars);
    }
    case 'petalglow': {
      const petals = Math.sin(x * 8.5 * s) * Math.sin(y * 8.5 * s) + Math.sin(z * 8.5 * s) * Math.cos(x * 8.5 * s);
      return Math.pow(Math.max(0, petals), 1.6);
    }
    default: return 0;
  }
}

/** Picks the colour a multi-colour skin paints with, from its own palette. */
function patternTint(kind, x, y, z, scale, palette) {
  if (kind === 'streaks') {
    const t = Math.atan2(z, x) / (Math.PI * 2) + 0.5 + 0.5 / palette.length;
    return palette[Math.floor(t * palette.length) % palette.length];
  }
  if (kind === 'prismswirl') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const r = Math.hypot(x, y * 1.1, z);
    const idx = Math.abs(Math.floor((r * 16 * s + Math.sin(Math.atan2(z, x) * 2) * 2) / Math.PI)) % palette.length;
    return palette[idx];
  }
  if (kind === 'oilslick') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const v = Math.sin(y * 7 * s + Math.sin(Math.atan2(z, x) * 3) * 2.4 + x * 3 * s);
    const idx = Math.abs(Math.floor((v + 1) * 0.5 * palette.length)) % palette.length;
    return palette[idx];
  }
  if (kind === 'sunburst') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const n = Math.max(2, 2 * Math.round(4 * s));
    const idx = Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 0.5 + 0.5 / n) * n) % n % palette.length;
    return palette[idx];
  }
  if (kind === 'embervein') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const v = Math.sin(y * 8 * s + Math.sin(Math.atan2(z, x) * 3) * 3.1 + Math.sin(x * 2.4) * 1.6);
    return palette[Math.abs(Math.floor((v + 1) * 0.5 * palette.length)) % palette.length];
  }
  if (kind === 'rainbowfleece') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const idx = Math.abs(Math.floor((y * 20 * s + Math.sin(x * 4.2) * 2.6) / (Math.PI * 0.9))) % palette.length;
    return palette[idx];
  }
  if (kind === 'aurorafur' || kind === 'sunsetfur' || kind === 'candyfur') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const a = Math.atan2(z, x);
    // Whole bands around the body, centred off the wrap, so the cut never shows.
    const bands = kind === 'aurorafur' ? 5 : 4;
    const cell = Math.floor((a / (Math.PI * 2) + 0.5 + 0.5 / bands) * bands) % bands;
    const v = kind === 'sunsetfur'
      ? (x + y * 0.8) * 3.4 * s
      : cell + y * (kind === 'aurorafur' ? 1.6 : 2.2) * s;
    return palette[Math.abs(Math.floor(v)) % palette.length];
  }
  if (kind === 'prismpelt') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const a = Math.atan2(z, x);
    const cell = Math.floor((a / (Math.PI * 2) + 0.5 + 0.5 / 7) * 7) % 7;
    const v = cell + Math.sin(y * 5.5 * s) * 1.4;
    return palette[Math.abs(Math.floor(v * s)) % palette.length];
  }
  if (kind === 'pastelwisp' || kind === 'comettail' || kind === 'petalglow') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const v = Math.sin(x * 5.2 * s + y * 4.1 * s) + Math.cos(z * 4.6 * s + y * 2.3 * s);
    const idx = Math.abs(Math.floor((v + 2) * 0.5 * palette.length)) % palette.length;
    return palette[idx];
  }
  if (kind === 'lightfall') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const n = Math.max(2, 2 * Math.round(2.5 * s));
    const idx = Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 0.5 + 0.5 / n) * n) % n % palette.length;
    return palette[idx];
  }
  if (kind === 'bokeh' || kind === 'goldstars' || kind === 'gummy' || kind === 'sugared') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const [fx, fy, fz] = kind === 'gummy' ? [3.2, 3.6, 3.2] : kind === 'sugared' ? [21, 22, 23] : [4.2, 4.8, 4.2];
    // The 0.37 offset keeps the cell edges off the z = 0 plane, where the angle wraps.
    const h = Math.sin(Math.floor(x * fx * s + 0.37) * 127.1 + Math.floor(y * fy * s + 0.37) * 311.7 + Math.floor(z * fz * s + 0.37) * 74.7) * 43758.5453;
    return palette[Math.abs(Math.floor(h)) % palette.length];
  }
  return palette[0];
}

function gradientBody(species) {
  // A painted coat needs clean UVs, so it wears a sphere; the rest keep the
  // fluffier icosphere silhouette.
  const geo = species.furImage
    ? new THREE.SphereGeometry(BODY_R, 48, 32)
    : new THREE.IcosahedronGeometry(BODY_R, 5);
  displace(geo);

  const top = new THREE.Color(species.body[0]);
  const bottom = new THREE.Color(species.body[1]);
  const skinTints = Array.isArray(species.patternColors) && species.patternColors.length
    ? species.patternColors.map((hex) => new THREE.Color(hex))
    : null;
  const colors = [];
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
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
      const front = THREE.MathUtils.clamp((nz - 0.42) / 0.4, 0, 1);
      const around = THREE.MathUtils.smoothstep(ny, -0.5, -0.05)
        * (1 - THREE.MathUtils.smoothstep(ny, 0.5, 0.85));
      const keepFace = 1 - front * around * 0.95;
      const k = patternMask(species.pattern, nx, ny, nz, species.patternScale || 1) * keepFace;
      if (k > 0) {
        const tint = skinTints
          ? patternTint(species.pattern, nx, ny, nz, species.patternScale || 1, skinTints)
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
  const x = side * width * 0.16;
  const y = centerY + height * 0.12;
  const r = width * 0.145;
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

  const rim = new THREE.Mesh(
    new THREE.SphereGeometry(r, 18, 16),
    new THREE.MeshStandardMaterial({ color: 0x2c2444, roughness: 0.45 })
  );
  place(rim, 0, 0, -r * 0.08);

  const sclera = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.95, 20, 18),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14 })
  );
  place(sclera, 0, 0, r * 0.08);

  const iris = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.71, 18, 16),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(species.iris).lerp(new THREE.Color(0x2c3a8c), 0.4),
      roughness: 0.12,
      emissive: new THREE.Color(species.iris).multiplyScalar(0.3),
    })
  );
  place(iris, 0, -r * 0.03, r * 0.38);

  const pupil = new THREE.Mesh(
    new THREE.SphereGeometry(r * 0.46, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0x17122a, roughness: 0.2 })
  );
  place(pupil, 0, 0, r * 0.66);

  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const shine = new THREE.Mesh(new THREE.SphereGeometry(r * 0.22, 10, 8), shineMat);
  place(shine, r * 0.21, r * 0.28, r * 0.84);
  const shine2 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.105, 8, 6), shineMat);
  place(shine2, -r * 0.24, -r * 0.25, r * 0.84);

  return group;
}

function noseAndSmile(parent, surface) {
  const width = surface.bounds.max.x - surface.bounds.min.x;
  const height = surface.bounds.max.y - surface.bounds.min.y;
  const centerY = BODY_Y - parent.position.y;
  const noseY = centerY + height * 0.037;
  const noseR = width * 0.0326;
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(noseR, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xff93b4, roughness: 0.45 })
  );
  nose.position.set(0, noseY, surface.frontZ(0, noseY) - noseR * 0.32);
  nose.scale.set(1.3, 0.9, 0.7);
  parent.add(nose);

  const smileY = centerY + height * 0.012;
  const smileR = width * 0.043;
  const geo = new THREE.TorusGeometry(smileR, width * 0.0082, 6, 12, Math.PI);
  const smile = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x8c3556 }));
  smile.position.set(0, smileY, surface.frontZ(0, smileY) + width * 0.004);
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
 * Fine fur: many small lobes merged into one draw call. Each lobe takes the body
 * gradient colour at its own height, so the fringe softens the silhouette instead
 * of reading as a ring of beads.
 */
function furFringe(species, parent) {
  const top = new THREE.Color(species.body[0]);
  const bottom = new THREE.Color(species.body[1]);
  const fluff = new THREE.Color(species.fluff);
  const col = new THREE.Color();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const base = new THREE.SphereGeometry(0.026, 6, 4);
  const parts = [];
  const dir = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const count = FUR_DETAIL;
  for (let i = 0; i < count; i++) {
    const yy = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - yy * yy));
    const theta = i * 2.399963;
    dir.set(Math.cos(theta) * r, yy, Math.sin(theta) * r).normalize();
    // leave the face clear so the eyes keep their edge
    if (dir.z > 0.34 && dir.y > -0.5 && dir.y < 0.76) continue;
    const wob = 1 + 0.006 * Math.sin(i * 1.7);
    pos.copy(dir).multiplyScalar(BODY_R * 0.982 * wob);
    pos.y += BODY_Y;

    const t = THREE.MathUtils.clamp((pos.y - BODY_Y + BODY_R) / (BODY_R * 2), 0, 1);
    if (species.rainbow) {
      rainbowFurColor(dir.x, dir.y, dir.z, col);
    } else {
      col.copy(bottom).lerp(top, Math.pow(t, 1.15)).lerp(fluff, 0.2);
    }

    const g = base.clone();
    g.translate(pos.x, pos.y, pos.z);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) col.toArray(arr, k * 3);
    g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
    parts.push(g);
  }
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  base.dispose();
  if (!merged) return;
  const mesh = new THREE.Mesh(merged, mat);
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
  const top = BODY_Y + 0.5;

  if (type === 'leaf') {
    for (const side of [-1, 1]) {
      const leaf = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.42, 5),
        new THREE.MeshStandardMaterial({ color: 0x74d24a, roughness: 0.5 })
      );
      leaf.scale.set(1, 1, 0.32);
      leaf.position.set(side * 0.23, top + 0.02, 0.02);
      leaf.rotation.z = side * -0.62;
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
    flower.scale.setScalar(0.62);
    flower.position.set(0, top + 0.06, 0.04);
    flower.rotation.x = 0.45;
    g.add(flower);
    const core = new THREE.Mesh(
      BLOSSOM_CORE_GEO,
      new THREE.MeshStandardMaterial({ color: 0xffe27a, emissive: 0xffb01f, emissiveIntensity: 0.5 })
    );
    core.scale.setScalar(0.7);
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
    flower.scale.setScalar(0.95);
    flower.position.set(0, top + 0.06, 0.04);
    flower.rotation.x = 0.45;
    g.add(flower);
    const core = new THREE.Mesh(BLOSSOM_CORE_GEO, softMat(0xffe27a));
    core.position.set(0, top + 0.09, 0.14);
    g.add(core);
  } else if (type === 'cloud') {
    const mat = softMat(0xffffff);
    for (const [x, y, z, s] of [
      [0, top + 0.04, 0, 0.2],
      [-0.16, top - 0.02, 0.02, 0.15],
      [0.16, top - 0.02, 0.02, 0.15],
    ]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 6), mat);
      puff.position.set(x, y, z);
      puff.scale.set(1, 0.8, 0.9);
      g.add(puff);
    }
  } else if (type === 'ice') {
    g.add(shard('#bff2ff', -0.2, top + 0.02, 0.02, 0.2, 0.5, 1));
    g.add(shard('#e6ffff', 0.02, top + 0.1, 0.02, 0, 0, 1.15));
    g.add(shard('#aee8ff', 0.22, top - 0.02, 0.02, -0.2, -0.55, 0.9));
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
          0.85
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
    star.position.set(0, top + 0.16, 0.02);
    g.add(star);
  } else if (type === 'halo') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.032, 8, 22),
      new THREE.MeshStandardMaterial({
        color: 0xffe27a,
        emissive: 0xffb01f,
        emissiveIntensity: 1.1,
        roughness: 0.2,
      })
    );
    halo.position.set(0, top + 0.26, 0);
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
      wing.position.set(side * 0.44, BODY_Y + 0.18, -0.1);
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
      stalk.position.set(side * 0.11, top + 0.24, 0.06);
      stalk.rotation.z = side * 0.26;
      g.add(stalk);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), softMat(0xd6f3ff));
      knob.position.set(side * 0.17, top + 0.4, 0.06);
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
    const moon = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.045, 8, 18, Math.PI * 1.25),
      new THREE.MeshStandardMaterial({
        color: 0xffd98a,
        emissive: 0xffae3c,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      })
    );
    moon.position.set(0, top + 0.14, 0.05);
    moon.rotation.z = Math.PI * 0.35;
    g.add(moon);
  } else if (type === 'antler') {
    const mat = softMat(0xd9c6ff);
    for (const side of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.3, 5), mat);
      base.position.set(side * 0.19, top + 0.12, 0);
      base.rotation.z = side * 0.3;
      g.add(base);
      for (let i = 0; i < 2; i++) {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.18, 5), mat);
        branch.position.set(side * (0.24 + i * 0.05), top + 0.24 + i * 0.08, 0);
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
    dorsal.position.set(0, top - 0.01, -0.08);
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
      crest.position.set(i * 0.07, top + 0.06, 0.02);
      crest.rotation.z = -i * 0.5;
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
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.46, 8), hornMat);
    horn.position.set(0, top + 0.2, 0.04);
    horn.rotation.x = -0.12;
    g.add(horn);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055 - i * 0.014, 0.012, 6, 14), hornMat);
      ring.position.set(0, top + 0.08 + i * 0.12, 0.04);
      ring.rotation.x = Math.PI / 2 - 0.12;
      g.add(ring);
    }
  } else if (type === 'skull') {
    // Sugar skull: a little painted skull perched on the crown.
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xfff8f2, roughness: 0.55 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), boneMat);
    head.position.set(0, top + 0.1, 0.06);
    head.scale.set(1, 1, 0.78);
    g.add(head);
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), boneMat);
    jaw.position.set(0, top + 0.015, 0.11);
    jaw.scale.set(1, 0.7, 0.8);
    g.add(jaw);
    const socketMat = new THREE.MeshStandardMaterial({ color: 0x3a1a2a, roughness: 0.8 });
    for (const side of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), socketMat);
      socket.position.set(side * 0.052, top + 0.115, 0.16);
      g.add(socket);
    }
    for (const [x, color] of [[-0.11, 0xff6fae], [0.11, 0x5fffd0]]) {
      const flower = new THREE.Mesh(
        new THREE.SphereGeometry(0.026, 8, 6),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.5 })
      );
      flower.position.set(x, top + 0.16, 0.11);
      g.add(flower);
    }
  } else if (type === 'fox' || type === 'bunny' || type === 'owl') {
    const color = type === 'fox' ? 0xc96835 : type === 'bunny' ? 0xf0b8d7 : 0x98704e;
    const earMat = softMat(color, { side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(
        new THREE.ConeGeometry(type === 'bunny' ? 0.12 : 0.15, type === 'bunny' ? 0.72 : 0.5, 6),
        earMat
      );
      ear.position.set(side * 0.24, top + (type === 'bunny' ? 0.32 : 0.16), -0.02);
      ear.rotation.z = side * (type === 'fox' ? -0.18 : 0.12);
      ear.scale.z = 0.45;
      g.add(ear);
      if (type === 'bunny') {
        const inner = new THREE.Mesh(
          new THREE.ConeGeometry(0.06, 0.48, 6),
          softMat(0xff9ecf, { side: THREE.DoubleSide })
        );
        inner.position.set(side * 0.24, top + 0.34, 0.055);
        inner.rotation.z = side * 0.12;
        inner.scale.z = 0.3;
        g.add(inner);
      }
    }
    if (type === 'owl') {
      const browMat = softMat(color);
      for (const side of [-1, 1]) {
        const brow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.27, 5), browMat);
        brow.position.set(side * 0.2, top + 0.08, 0.06);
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
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), softMat(0x59677b));
      ear.position.set(side * 0.33, top + 0.02, -0.06);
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
      const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.28, 6), softMat(0x68471b));
      antenna.position.set(side * 0.12, top + 0.12, 0.04);
      antenna.rotation.z = side * 0.45;
      g.add(antenna);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), softMat(0xffcf4f));
      tip.position.set(side * 0.18, top + 0.25, 0.04);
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
  }

  return g;
}

function buildImportedPuffle(species, source) {
  const pivot = new THREE.Group();
  const root = new THREE.Group();
  const inner = new THREE.Group();
  pivot.add(root);
  root.add(inner);
  inner.position.y = 0.02;
  pivot.scale.setScalar(PUFFLE_SCALE);

  const model = source.clone(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const extent = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(extent) || extent <= 0) return null;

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
  });
  inner.add(model);

  if (!blobShadowTex) blobShadowTex = softCircleTexture(128, 0.35);
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: blobShadowTex,
      color: species.aura,
      transparent: true,
      opacity: 0.34,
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
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glow.scale.setScalar(0.9);
  glow.position.set(0, 0.9, 0.1);
  inner.add(glow);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.09, 0),
    new THREE.MeshStandardMaterial({
      color: species.crystal,
      emissive: species.crystal,
      emissiveIntensity: 0.45,
      roughness: 0.28,
    })
  );
  crystal.position.set(0, 0.99, 0.06);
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
  pivot.add(shadow);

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
    rig: { eyes: [], paws: [], feet: [] },
    anim: { blinkT: 0, nextBlink: 1.5 + Math.random() * 2.5 },
  };
}

export function buildPuffle(species, importedModel = null) {
  if (importedModel) {
    const imported = buildImportedPuffle(species, importedModel);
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
  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 });
  // A painted coat: the fur picture covers the whole body, so the tie-dye and
  // glitter coats keep their look instead of flattening to one colour.
  const painted = species.furImage ? furTexture(species.furImage) : null;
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
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(species.body[1]).lerp(new THREE.Color(0xffffff), 0.2).multiplyScalar(0.88),
      side: THREE.BackSide,
    })
  );
  outline.position.y = BODY_Y;
  outline.scale.setScalar(1.035);
  inner.add(outline);

  // rig parts the animation drives
  const eyes = [];
  const paws = [];
  const feet = [];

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
  inner.add(belly);

  for (const side of [-1, 1]) {
    const paw = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 10, 8),
      softMat(species.fluff)
    );
    paw.position.set(side * 0.34, 0.24, 0.33);
    paw.scale.set(1, 0.85, 0.9);
    paw.userData.rest = paw.position.clone();
    inner.add(paw);
    paws.push(paw);

    const foot = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 12, 10),
      new THREE.MeshStandardMaterial({ color: species.belly, roughness: 0.58 })
    );
    foot.position.set(side * 0.17, 0.07, 0.26);
    foot.scale.set(1.05, 0.62, 1.45);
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
    inner.add(cheek);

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
    halo.position.set(0, BODY_Y + 0.68, -0.04);
    inner.add(halo);
  }

  noseAndSmile(inner, faceSurface);
  if (species.rainbow) rainbowSprinkles(inner, faceSurface);
  faceSurface.dispose();
  furFringe(species, inner);
  inner.add(headpiece(species.accessory, species));

  // forehead crystal + glow
  const crystal = shard(species.crystal, 0, BODY_Y + 0.4, 0.31, 0, 0, 1.05);
  crystal.rotation.x = -0.35;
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
  inner.add(glow);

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
    rig: { eyes, paws, feet },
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
  const { moving = 0, airborne = false, cheer = -1, hurt = 0, rolling = false } = opts;
  const anim = handle.anim;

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
  for (const e of handle.rig.eyes) e.scale.y = lid;

  // breathing, plus a stretch while airborne
  const breath = Math.sin(t * 2.6);
  const air = airborne ? 1 : 0;
  handle.inner.scale.set(
    (1 - breath * 0.009) * (1 - air * 0.03),
    (1 + breath * 0.018) * (1 + air * 0.07),
    (1 - breath * 0.009) * (1 - air * 0.03)
  );

  // running: a bounce per stride, feet alternating, arms swinging
  const stride = !airborne && (moving > 0 || rolling) ? 1 : 0;
  const phase = t * (rolling ? 17.5 : moving);
  let bounce = stride ? Math.abs(Math.sin(phase)) * 0.05 : 0;
  if (rolling) bounce *= 0.35;

  // landing-hop celebration after a pickup
  if (cheer >= 0 && cheer < 0.4) bounce += Math.sin((cheer / 0.4) * Math.PI) * 0.14;

  handle.inner.position.y = 0.02 + bounce;
  handle.inner.rotation.z = hurt > 0 ? Math.sin(hurt * 42) * hurt * 0.45 : 0;

  handle.rig.feet.forEach((foot, i) => {
    const f = Math.sin(phase + i * Math.PI) * stride;
    foot.position.copy(foot.userData.rest);
    if (rolling) {
      const orbit = phase + i * Math.PI;
      foot.position.y = BODY_Y + Math.sin(orbit) * 0.48;
      foot.position.z = Math.cos(orbit) * 0.48;
      foot.rotation.x = -orbit;
    } else {
      foot.position.z += f * 0.06;
      foot.position.y += Math.max(0, f) * 0.035;
      foot.rotation.x = 0;
    }
  });
  handle.rig.paws.forEach((paw, i) => {
    paw.position.copy(paw.userData.rest);
    if (rolling) {
      paw.rotation.x = 0.7;
      paw.position.y -= 0.04;
    } else if (airborne) {
      paw.rotation.x = -0.9;
      paw.position.y += 0.04;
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
