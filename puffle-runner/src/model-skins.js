import * as THREE from 'three';
import { faceMask, patternMask, patternTint } from './puffle-patterns.js';

/**
 * Skin pictures and colours for the character models.
 *
 * The character model is drawn with thousands of tiny dots through the whole
 * body. A picture of a whole Puffle cannot show a face on it, so every skin
 * uses a close picture of that Puffle's fur: its pattern, its sparkle and the
 * colour of its eyes. The eyes of the model itself stay on top and never change.
 */
export const MODEL_SKINS = {
  galaxy: { picture: 'model-galaxy', base: '#8a5ae0' },
  lava: { picture: 'model-lava', base: '#e0622a' },
  gold: { picture: 'model-gold', base: '#e8bc6a' },
  neon: { picture: 'model-neon', base: '#3a3a5a' },
  // The fur skins. They have no fur picture, so the model keeps the Confetti
  // look. Their own iris sits over the model's eyes (see eyeOf).
  rainbowfleece: { picture: 'rainbowfleece', iris: '#ffd0ea' },
  prismpelt: { picture: 'rainbow', iris: '#fff0ff' },
  aurorafur: { picture: 'aurora', iris: '#d8fff0' },
  sunsetfur: { picture: 'sunset', iris: '#ffe0c0' },
  candyfur: { picture: 'candyfur', iris: '#ffe8ff' },
  spectrumfur: { picture: 'spectrum', iris: '#ffe6f6' },
  babyrainbowfur: { picture: 'babyrainbow', iris: '#fff0ff' },
  holofur: { picture: 'holo', iris: '#e8ffff' },
  glitterswirlfur: { picture: 'glitterswirl', iris: '#fff0d0' },
};
export function registerUserSkin(id, image) {
  if (typeof id === 'string' && typeof image === 'string' && image.startsWith('data:image/')) MODEL_SKINS[id] = { picture: image };
}

/** The iris colour for a skin name, or an empty string when it has none. */
const eyeOf = (skin) => (skin && MODEL_SKINS[skin] ? MODEL_SKINS[skin].iris || '' : '');

/**
 * The coat pictures the player sent. A Puffle with one of these pictures wears
 * it right round the model, by its height, so every part of the model takes the
 * colours of the picture. The round Puffle wears the same picture.
 */
export const COAT_PICTURES = {
  moss: '/assets/coat-moss.webp',
  galaxy: '/assets/coat-galaxy.webp',
  candycane: '/assets/coat-candycane.webp',
  chrome: '/assets/coat-chrome.webp',
  steam: '/assets/coat-steam.webp',
  coins: '/assets/coat-coins.webp',
  cloud: '/assets/coat-cloud.webp',
  biolum: '/assets/coat-biolum.webp',
};

/** The eye colour each coat picture gives its Puffle. */
export const COAT_IRIS = {
  moss: '#8fe05a',
  galaxy: '#c9a8ff',
  candycane: '#e0243a',
  chrome: '#7fe8ff',
  steam: '#ffb347',
  coins: '#ffd45c',
  cloud: '#4aa8e8',
  biolum: '#a8ff8a',
};

/** The iris colour for a coat picture name, or an empty string. */
export const coatIris = (name) => COAT_IRIS[name] || '';

/** The coat pictures that glow, so their eyes glow too. */
export const GLOW_COATS = new Set(['biolum']);

const coatPictures = new Map();
/** The picture for a coat name; loaded once and kept. */
export function coatPicture(name) {
  const url = String(name || '').startsWith('data:image/') ? name : COAT_PICTURES[name];
  if (!url) return null;
  let texture = coatPictures.get(name);
  if (!texture) {
    texture = new THREE.TextureLoader().load(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    // The model wraps the picture twice round itself, left to right, so the
    // pattern stays small on the fur.
    texture.repeat.set(2, 1);
    texture.offset.set(0, 0);
    coatPictures.set(name, texture);
  }
  return texture;
}

/**
 * The shop card puts a skin on a pale copy of the model. The copy uses map
 * coordinates with the top at v = 0; a picture made for the round Puffle has
 * the top at v = 1. The copy would show its fur upside down, so its eyes would
 * look like a frowning face. This swaps the top and bottom of the coordinates
 * back, and the picture sits the right way up.
 */
export function rightWayUp(root) {
  root.traverse((object) => {
    if (!skinPart(object) || !object.geometry) return;
    if (object.userData.turnedUp) return;
    const uv = object.geometry.getAttribute('uv');
    if (!uv) return;
    const copy = uv.clone();
    for (let i = 0; i < copy.count; i += 1) copy.setY(i, 1 - copy.getY(i));
    object.geometry.setAttribute('uv', copy);
    object.userData.turnedUp = true;
  });
}

/**
 * The skin pictures, for the Puffle coat. The picks the game bundles are
 * listed first; a skin with no picture of its own has none.
 */
const FUR_PICTURES = {
  spectrum: '/src/assets/fur-spectrum.jpg',
  babyrainbow: '/src/assets/fur-babyrainbow.jpg',
  holo: '/src/assets/fur-holo.jpg',
  glitterswirl: '/src/assets/fur-glitterswirl.jpg',
  rainbowfleece: '/src/assets/fur-babyrainbow.jpg',
  prismpelt: '/src/assets/fur-spectrum.jpg',
  aurorafur: '/src/assets/fur-holo.jpg',
  sunsetfur: '/src/assets/fur-spectrum.jpg',
  candyfur: '/src/assets/fur-babyrainbow.jpg',
  galaxy: '/assets/model-galaxy.jpg',
  lava: '/assets/model-lava.jpg',
  gold: '/assets/model-gold.jpg',
  neon: '/assets/model-neon.jpg',
};
export const FUR_SKIN_URLS = { ...FUR_PICTURES };

/** The picture of a skin by its name, or an empty string. */
export const furPictureUrl = (name) => FUR_PICTURES[name] || '';

/**
 * A little past the base colour, for shading: the dots are small and the track
 * is bright, so a darker base alone would read as a shadow in the run.
 */
const SKIN_BRIGHTNESS = 1.3;

/** Where a model copy is drawn, and the last skin it took. */
const canvasOf = new WeakMap();

/** Tell the skins which card this model copy is drawn on. */
export function claimModel(root, canvas) {
  const held = canvasOf.get(root);
  if (held) held.canvas = canvas;
  else canvasOf.set(root, { canvas, skin: null });
}

/**
 * A fur picture made from the coat of a Puffle, so the white model wears the
 * same colours and pattern the round Puffle does. It is drawn once per Puffle
 * and kept, like a skin picture.
 *
 * The picture is read by height only: the left of the picture is the bottom of
 * the body and the top of the picture is the top of the body. That way every
 * part of the model, even a hand or a foot, takes the colour of its own height.
 */
const coatTextures = new Map();
export function coatTexture(species) {
  // A picture coat: the player's own picture, right round the body.
  if (species.coatPicture) return coatPicture(species.coatPicture);
  const key = [species.body[0], species.body[1], species.pattern, species.patternScale, species.patternStrength, (species.patternColors || []).join(',')].join('|');
  if (coatTextures.has(key)) return coatTextures.get(key);
  const body = species.body[1];
  const fluff = species.body[0];
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // The bottom of the body is the darker colour and the top is the lighter
  // one, the same way the round Puffle fades.
  const sky = ctx.createLinearGradient(0, size, 0, 0);
  sky.addColorStop(0, body);
  sky.addColorStop(0.55, body);
  sky.addColorStop(1, fluff);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);
  // The pattern of the Puffle. The face fades it out, as on the round Puffle.
  const palette = (species.patternColors || []).map((hex) => new THREE.Color(hex));
  if (species.pattern && species.pattern !== 'plain' && palette.length) {
    const color = new THREE.Color();
    const strength = Math.min(0.95, (species.patternStrength || 0.18) * 3);
    const scale = species.patternScale || 1;
    const TAU = Math.PI * 2;
    for (let y = 0; y < size; y += 2) {
      const ny = ((size - y) / size) * 2 - 1;
      for (let x = 0; x < size; x += 2) {
        const around = x / size;
        const angle = (around - 0.5) * TAU;
        const r = Math.sqrt(Math.max(0, 1 - ny * ny));
        const nx = Math.sin(angle) * r;
        const nz = Math.cos(angle) * r;
        const k = faceMask(nx, ny, nz, patternMask(species.pattern, nx, ny, nz, scale));
        if (k <= 0.001) continue;
        color.set(patternTint(species.pattern, nx, ny, nz, scale, palette));
        ctx.globalAlpha = Math.max(0, Math.min(0.95, k * strength));
        ctx.fillStyle = `#${color.getHexString()}`;
        ctx.fillRect(x, size - y - 2, 2, 2);
      }
    }
    ctx.globalAlpha = 1;
  }
  // Soft fur speckle, so the coat reads as cloth and not as flat paint.
  let seed = 7;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 1400; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.6;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.10)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.flipY = false;
  coatTextures.set(key, texture);
  return texture;
}

const textures = new Map();
/** Skin shapes by their original shape, shared by every copy of a model. */
const geometries = new WeakMap();

/** The picture for a skin name or a skin id; loaded once and kept. */
function skinTexture(url) {
  if (!url) return null;
  let texture = textures.get(url);
  if (!texture) {
    texture = new THREE.TextureLoader().load(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    // Two pictures over the front, so the fur pattern is small, not one blob.
    texture.repeat.set(2, 2);
    textures.set(url, texture);
  }
  return texture;
}

/**
 * A copy of the model's shape with skin map coordinates.
 *
 * The positions are whole numbers from 0 to 65535. This builds the map
 * coordinates in 0..1: left to right over the front, and top to bottom.
 */
function skinGeometry(source) {
  if (geometries.has(source)) return geometries.get(source);
  const geometry = source.clone();
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  if (!position || !uv) return null;
  const mid = 32767.5;
  const span = 65535;
  for (let i = 0; i < position.count; i += 1) {
    const x = (position.getX(i) - mid) / span;
    const y = (position.getY(i) - mid) / span;
    const z = (position.getZ(i) - mid) / span;
        const around = (Math.atan2(x, z) / (Math.PI * 2) + 0.5 + 1) % 1;
    const up = Math.min(1, Math.max(0, 0.5 - y));
    uv.setXY(i, around, up);
  }
  uv.needsUpdate = true;
  geometries.set(source, geometry);
  return geometry;
}

/** True for a sheet skin: the ones sold with a 3D card. */
export const isSheetSkin = (name) => !!MODEL_SKINS[name] && !MODEL_SKINS[name].retired;

/** True when a skin's picture is loaded and can be drawn. */
export function skinPictureReady(skin) {
  const texture = skinTexture(pictureOf(skin));
  return !!(texture && texture.image && texture.image.width);
}

/** The skin picture URL for a skin name, or the name itself when it is one. */
const pictureOf = (name) => (MODEL_SKINS[name] ? (String(MODEL_SKINS[name].picture).startsWith('data:image/') ? MODEL_SKINS[name].picture : `/assets/${MODEL_SKINS[name].picture}.jpg`) : name);

/** True when an object is an eye, face part or shadow, not a skin-able body. */
const isFacePart = (object) => {
  for (let o = object; o; o = o.parent) {
    if (o.userData && (o.userData.eyeRig || o.userData.faceRig || o.userData.eyeOverlay)) return true;
  }
  return false;
};
const skinPart = (object) => !!(object && object.isMesh && !object.userData?.noSkin && !isFacePart(object));

/**
 * Find every mesh in a model (or in a copy of it) and keep its own picture
 * and shape, so a second skin can replace the first. Eye rigs and shadows are
 * copied with their own material, but never remember a skin-able shape.
 */
export function rememberModel(root) {
  root.traverse((object) => {
    if (!object.isMesh) return;
    const material = object.material?.clone ? object.material.clone() : object.material;
    if (!material) return;
    object.material = material;
    if (!skinPart(object)) return;
    if (!object.userData.ownMap) object.userData.ownMap = material.map;
    if (!object.userData.ownGeometry) object.userData.ownGeometry = object.geometry;
    if (!object.userData.ownColor && material.color) object.userData.ownColor = `#${material.color.getHexString()}`;
  });
}

/**
 * Put a skin on a model.
 *
 * The dots take the skin picture for their pattern and sparkle, and the
 * material is tinted with the skin's one base colour. Two skins on the same
 * model then look clearly different, even where the picture alone is pale.
 */
/** True when the skin has its own fur picture on the model. */
export const skinHasPicture = (skin) => {
  const texture = skinTexture(pictureOf(skin));
  return !!(texture && texture.image && texture.image.width);
};

export function applyModelSkin(root, skin) {
  const url = pictureOf(skin);
  rememberModel(root);
  // A model copy that another card still shows keeps its own skin.
  const held = canvasOf.get(root);
  if (held && held.skin && held.skin !== skin && held.canvas.isConnected) return;
  if (held) held.skin = skin;
  // A skin with no picture uses the model's own look, not a missing texture.
  const texture = skinTexture(url);
  // A skin with no fur picture keeps the coat colour of the model copy, and
  // only its eyes change.
  if (!texture || !texture.image || !texture.image.width) {
    keepModelLook(root);
    return;
  }
  // The same picture, turned so that the face sits in the middle of the model.
  texture.center.set(0.5, 0.5);
  texture.offset.set(0.25, 0);
  root.traverse((object) => {
    if (!skinPart(object)) return;
    const skinShape = skinGeometry(object.userData.ownGeometry);
    if (!skinShape) return;
    object.geometry = skinShape;
    // The eyes keep the colour that the skin art shows for them: the picture
    // goes on the model as it is, without a tint over it.
    object.material.map = texture;
    object.material.color.set('#ffffff');
    object.material.vertexColors = false;
    object.material.transparent = false;
    object.material.opacity = 1;
    if (object.material.emissive) object.material.emissive.set('#000000');
    object.material.roughness = 0.9;
    object.material.metalness = 0;
    object.material.needsUpdate = true;
  });
  // The card reads this, so it knows the coat is painted and not white.
  root.userData.painting = skin;
}

/** Take a copied model back to its own picture, shape and coat colour. */
export function keepModelLook(root) {
  root.traverse((object) => {
    if (!skinPart(object) || !object.userData.ownGeometry) return;
    object.geometry = object.userData.ownGeometry;
    if (object.material.map !== object.userData.ownMap) {
      object.material.map = object.userData.ownMap || null;
      object.material.needsUpdate = true;
    }
    // The coat colour of the copy comes back after a skin picture was on it.
    if (object.userData.ownColor && object.material.color) {
      object.material.color.set(object.userData.ownColor);
      object.material.needsUpdate = true;
    }
  });
}

/** Small light pictures for the white of an eye and its glint. */
function eyeDotTexture(soft) {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  if (soft) ctx.ellipse(size / 2, size / 2, size * 0.5, size * 0.42, 0, 0, Math.PI * 2);
  else ctx.arc(size / 2, size / 2, size * 0.34, 0, Math.PI * 2);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
let eyeWhiteTex = null;
let eyeGlintTex = null;

/**
 * The stitched eyes of the Confetti model show as two pale dots on a small
 * texture in the middle of its picture. A skin with no fur picture would keep
 * those dots, so this covers them with one eye per side in the skin's colour.
 * The dark pupil of the model sits in front, so the eyes still blink and move.
 *
 * A character that already has its own eye rig keeps it: never add a second
 * pair. A raw model with no eye rig gets one pair, glued to the root.
 */
export function dressModelEyes(root, skin, eyeWhite = 0xffffff) {
  let hasEyes = false;
  root.traverse((object) => {
    if (object.userData?.eyeRig || object.userData?.eyeOverlay) hasEyes = true;
  });
  if (hasEyes) return;
  const iris = eyeOf(skin) || coatIris(skin);
  // Measure the body in the root's own space, so the eyes stay glued to it
  // even when the model file is scaled or moved inside its group.
  root.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const bounds = new THREE.Box3();
  const part = new THREE.Box3();
  root.traverse((object) => {
    if (!skinPart(object) || !object.geometry) return;
    object.geometry.computeBoundingBox();
    if (!object.geometry.boundingBox) return;
    part.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld).applyMatrix4(inverse);
    bounds.union(part);
  });
  if (bounds.isEmpty()) return;
  const size = bounds.getSize(new THREE.Vector3());
  const width = Math.min(size.x, size.z) || size.x || 1;
  const eye = width * 0.1;
  const y = bounds.min.y + size.y * 0.655;
  const z = bounds.max.z - eye * 0.25;
  if (!eyeWhiteTex) eyeWhiteTex = eyeDotTexture(true);
  if (!eyeGlintTex) eyeGlintTex = eyeDotTexture(false);
  const rig = new THREE.Group();
  rig.userData.eyeOverlay = true;
  root.add(rig);
  for (const side of [-1, 1]) {
    const group = new THREE.Group();
    group.userData.eyeOverlay = true;
    group.position.set(side * width * 0.175, y, z);
    rig.add(group);
    const make = (radius, dx, dy, dz, material) => {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 12), material);
      mesh.position.set(dx, dy, dz);
      group.add(mesh);
      return mesh;
    };
    make(
      eye,
      side * eye * 0.9,
      0,
      0,
      new THREE.MeshBasicMaterial({ map: eyeWhiteTex, color: eyeWhite, transparent: true, depthWrite: false })
    );
    if (iris) {
      make(
        eye * 0.68,
        side * eye * 0.92,
        -eye * 0.04,
        eye * 0.1,
        new THREE.MeshBasicMaterial({ color: iris, depthWrite: false })
      );
    }
    make(
      eye * 0.28,
      side * eye * 0.88,
      eye * 0.02,
      eye * 0.22,
      new THREE.MeshBasicMaterial({ color: 0x14101e, depthWrite: false })
    );
    make(
      eye * 0.2,
      side * eye * 0.86,
      eye * 0.3,
      eye * 0.3,
      new THREE.MeshBasicMaterial({ map: eyeGlintTex, transparent: true, depthWrite: false })
    );
  }
}

/** Take the model's own look back, after a skin was put on it. */
export function clearModelSkin(root) {
  root.traverse((object) => {
    if (object.userData.eyeOverlay && object.isGroup) {
      if (object.parent) object.parent.remove(object);
      return;
    }
    if (!skinPart(object) || !object.userData.ownGeometry) return;
    object.geometry = object.userData.ownGeometry;
    object.material.map = object.userData.ownMap || null;
    if (object.userData.ownColor && object.material.color) object.material.color.set(object.userData.ownColor);
    object.material.needsUpdate = true;
  });
}

/** Load every skin picture now, so the first card is already painted. */
export function preloadModelSkins() {
  const load = () => {
    for (const skin of Object.values(MODEL_SKINS)) skinTexture(`/assets/${skin.picture}.jpg`);
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(load);
  else setTimeout(load, 0);
}
