import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildMetroTemplate, buildMetroSky, buildCritterSky, buildSkyCitySky, metroRoadTexture, skyRoadTexture } from './metro-city.js';

/**
 * Candy Dream level art: a smooth dark road with glowing lane lines and
 * candy-cane rails between pink frosting platforms, piled with sweets, plus
 * cotton-candy trees, icing hills and a starry purple night sky with a full
 * moon and glowing rainbow arcs.
 */

export const DREAM_ROAD_HALF = 4.95;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[(Math.random() * list.length) | 0];

const std = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.03, ...extra });
const phys = (color, extra = {}) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.3,
    metalness: 0.02,
    clearcoat: 0.8,
    clearcoatRoughness: 0.14,
    ...extra,
  });

const basic = (color, extra = {}) =>
  new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false, ...extra });

/* ── shared materials ─────────────────────────────────────────── */

const railTexture = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#fff4f2';
  x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#f03850';
  for (let i = -64; i < 128; i += 32) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + 16, 0);
    x.lineTo(i + 80, 64);
    x.lineTo(i + 64, 64);
    x.closePath();
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

// Pastel rainbow candy rail for the cloud-castle level.
const cloudRailTexture = (() => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const x = c.getContext('2d');
  const cols = ['#ff8fc8', '#ffe37a', '#8fe6ff', '#c4a8ff', '#ffffff', '#ffb3dc', '#b8f6e4'];
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, 128, 128);
  for (let i = -8; i < 12; i += 1) {
    x.fillStyle = cols[(i + 8) % cols.length];
    x.beginPath();
    x.moveTo(i * 18, 0);
    x.lineTo(i * 18 + 18, 0);
    x.lineTo(i * 18 + 82, 128);
    x.lineTo(i * 18 + 64, 128);
    x.closePath();
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

// Waffle road: warm tan biscuit with a crisp grid, like the reference art.
const waferTexture = (() => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#c99260';
  x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#e6b681';
  x.lineWidth = 7;
  for (let i = 0; i <= 128; i += 32) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke();
  }
  x.strokeStyle = '#a36a3d';
  x.lineWidth = 2;
  for (let i = 16; i <= 128; i += 32) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

// Pastel rainbow road for the cloud-castle level.
const cloudRoadTexture = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#ffe6a8');
  g.addColorStop(0.25, '#ffd0e4');
  g.addColorStop(0.5, '#e6d4ff');
  g.addColorStop(0.75, '#c6e8ff');
  g.addColorStop(1, '#c8f6e4');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 64);
  x.globalAlpha = 0.55;
  x.fillStyle = '#ffffff';
  for (let i = 0; i < 26; i += 1) {
    const sx = (i * 53) % 256;
    const sy = (i * 29) % 64;
    x.beginPath();
    x.arc(sx, sy, 1.6 + (i % 3), 0, Math.PI * 2);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

const gummy = (color) =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.16,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.93,
    emissive: color,
    emissiveIntensity: 0.24,
  });

const D = {
  road: new THREE.MeshStandardMaterial({ map: waferTexture, roughness: 0.66, metalness: 0 }),
  roadEdge: std(0xbd8452, { roughness: 0.85 }),
  roadBase: std(0xc99260, { roughness: 0.8 }),
  cyan: basic(0x7df7ff),
  cyanGlow: new THREE.MeshBasicMaterial({
    color: 0x2fd8ff, transparent: true, opacity: 0.34,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  }),
  cyanHalo: new THREE.MeshBasicMaterial({
    color: 0xaefbff, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  }),
  magenta: basic(0xff7cf0),
  magentaGlow: new THREE.MeshBasicMaterial({
    color: 0xff42e6, transparent: true, opacity: 0.34,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  }),
  magentaHalo: new THREE.MeshBasicMaterial({
    color: 0xffb0f8, transparent: true, opacity: 0.55,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  }),
  pinkDash: std(0xffa8e6, { emissive: 0xff62cc, emissiveIntensity: 0.85, roughness: 0.32 }),
  rail: new THREE.MeshPhysicalMaterial({
    map: railTexture, roughness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.1,
  }),
  frosting: phys(0xff9ddd, { roughness: 0.36, clearcoat: 0.55, emissive: 0x5e1f4c, emissiveIntensity: 0.2 }),
  frostingLight: phys(0xffcfee, { roughness: 0.34, clearcoat: 0.6, emissive: 0x6e2a5a, emissiveIntensity: 0.18 }),
  frostingDeep: phys(0xff6ac0, { roughness: 0.32, clearcoat: 0.65, emissive: 0x63154a, emissiveIntensity: 0.22 }),
  white: std(0xfff6fb, { roughness: 0.5 }),
  cream: std(0xfff0d8, { roughness: 0.6 }),
  wafer: std(0xd9995c, { roughness: 0.68 }),
  waferDark: std(0xb87840, { roughness: 0.7 }),
  bun: std(0xe8a45a, { roughness: 0.55 }),
  patty: std(0x6b3522, { roughness: 0.75 }),
  cheese: std(0xffc63a, { roughness: 0.4 }),
  lettuce: std(0x7ad95a, { roughness: 0.6 }),
  tomato: std(0xff5a4c, { roughness: 0.45 }),
  sesame: std(0xfff1cf, { roughness: 0.5 }),
  red: phys(0xff3547, { roughness: 0.3, clearcoat: 0.7 }),
  fries: std(0xffd257, { roughness: 0.55 }),
  sausage: std(0xb5503a, { roughness: 0.4 }),
  mustard: std(0xffd84a, { roughness: 0.4, emissive: 0x7a5200, emissiveIntensity: 0.2 }),
  pretzel: phys(0xb56a2e, { roughness: 0.42, clearcoat: 0.4, emissive: 0x4a2208, emissiveIntensity: 0.14 }),
  cup: phys(0xff2f5c, { roughness: 0.14, clearcoat: 1, emissive: 0x6a0a20, emissiveIntensity: 0.2 }),
  cupLid: std(0xfff6fa, { roughness: 0.35 }),
  straw: std(0xffd84a, { roughness: 0.35 }),
  plush: std(0xff5fc0, { roughness: 0.72, emissive: 0x5a1040, emissiveIntensity: 0.18 }),
  choco: phys(0x6b3a28, { roughness: 0.3, clearcoat: 0.7 }),
  nest: std(0xb07a4a, { roughness: 0.95 }),
  nestDark: std(0x8a5a32, { roughness: 0.95 }),
  chick: std(0xffd84a, { roughness: 0.65, emissive: 0x6a4a00, emissiveIntensity: 0.15 }),
  hen: std(0xfff8f4, { roughness: 0.62 }),
  beak: std(0xff9a2e, { roughness: 0.45 }),
  comb: std(0xf2384a, { roughness: 0.45 }),
  eye: std(0x2a1a2a, { roughness: 0.3 }),
  houseWall: std(0xffa3dd, { roughness: 0.48 }),
  houseRoof: phys(0xff5fc0, { roughness: 0.32, clearcoat: 0.55, emissive: 0x5e1550, emissiveIntensity: 0.2 }),
  houseDoor: std(0xe8a56a, { roughness: 0.6 }),
  houseDoorDark: std(0xc98650, { roughness: 0.6 }),
  window: basic(0xffe193),
  cottonA: std(0xfff1fb, { roughness: 1, emissive: 0x6a3a66, emissiveIntensity: 0.26 }),
  cottonB: std(0xffd6f0, { roughness: 1, emissive: 0x6a3060, emissiveIntensity: 0.26 }),
  cottonC: std(0xffbbe6, { roughness: 1, emissive: 0x622a5a, emissiveIntensity: 0.24 }),
  trunk: std(0xc07d52, { roughness: 0.75 }),
  trunkDark: std(0x9d6040, { roughness: 0.78 }),
  hill: std(0xff9ad4, { roughness: 0.55, emissive: 0x5c1e50, emissiveIntensity: 0.16 }),
  hillCap: std(0xffe6f6, { roughness: 0.6, emissive: 0x6a3a66, emissiveIntensity: 0.14 }),
  snow: std(0xfff2fb, { roughness: 0.7 }),
  salt: std(0xfff6e8, { roughness: 0.5 }),
  leaf: std(0x9dff8a, { roughness: 0.5 }),
  leafDark: std(0x5fd85a, { roughness: 0.55 }),
  eggPink: std(0xffb8e0, { roughness: 0.45 }),
  eggBlue: std(0xa8dcff, { roughness: 0.45 }),
  eggMint: std(0xa8f5d8, { roughness: 0.45 }),
  eggLilac: std(0xd0b0ff, { roughness: 0.45 }),
  eggYellow: std(0xffe89a, { roughness: 0.45 }),
  marshmallow: phys(0xfff8fc, { roughness: 0.5, clearcoat: 0.4 }),
  waferCone: std(0xd99a5e, { roughness: 0.72 }),
  citrusOrange: phys(0xffb02e, { roughness: 0.35, clearcoat: 0.5 }),
  citrusLime: phys(0xa8e04a, { roughness: 0.35, clearcoat: 0.5 }),
  citrusPink: phys(0xff8fb0, { roughness: 0.35, clearcoat: 0.5 }),
  citrusRind: std(0xfff2d8, { roughness: 0.5 }),
  lolliRed: phys(0xff4d6e, { roughness: 0.25, clearcoat: 0.8 }),
  lolliBlue: phys(0x5fd0ff, { roughness: 0.25, clearcoat: 0.8 }),
  lolliYellow: phys(0xffe066, { roughness: 0.25, clearcoat: 0.8 }),
  lolliMint: phys(0x8ff0c8, { roughness: 0.25, clearcoat: 0.8 }),
  lolliPurple: phys(0xb88aff, { roughness: 0.25, clearcoat: 0.8 }),
  castleWall: std(0xf2dcc8, { roughness: 0.6 }),
  castlePink: std(0xffb4d8, { roughness: 0.55 }),
  castleBlue: std(0xa8c4ff, { roughness: 0.55 }),
  castleRoof: std(0xb88aff, { roughness: 0.45, emissive: 0x3a1a66, emissiveIntensity: 0.16 }),
  flag: std(0xff5f9e, { roughness: 0.5 }),
  cloudWhite: std(0xffffff, { roughness: 0.95, emissive: 0x6a6a8a, emissiveIntensity: 0.12 }),
  cloudPink: std(0xffe0f2, { roughness: 0.95, emissive: 0x7a4a70, emissiveIntensity: 0.1 }),
  smile: std(0x5a2a4a, { roughness: 0.5 }),
  chip: std(0x6b3a28, { roughness: 0.6 }),
  rainbowA: std(0xff8fc0, { roughness: 0.45 }),
  rainbowB: std(0xffd66e, { roughness: 0.45 }),
  rainbowC: std(0x8fe6ff, { roughness: 0.45 }),
  rainbowD: std(0xa8f0b8, { roughness: 0.45 }),
  rainbowE: std(0xc4a8ff, { roughness: 0.45 }),
};
const CANDY_COLORS = {
  roadMap: waferTexture, roadColor: 0xffffff, roadEdge: 0xbd8452, roadBase: 0xc99260,
  railMap: railTexture,
  frosting: 0xffa5d9, frostingLight: 0xffd6ee, frostingDeep: 0xff6fc0,
  hill: 0xff9bd6, hillCap: 0xffe6f6,
  cotton: [0xffffff, 0xffe2f4, 0xffc4e8],
  cottonEm: 0x6a4a66,
};
/** The critter meadow: the city's road with mint edges and green hills. */
function CRITTER_PALETTE() {
  return { ...METRO_PALETTE(), roadEdge: 0xb8f2e6, hill: 0x9be7b0 };
}
function METRO_PALETTE() {
  // The city's own road and sidewalk pictures; the rail stays the candy rail.
  if (!METRO_COLORS.roadMap) {
    METRO_COLORS.roadMap = metroRoadTexture();
    METRO_COLORS.railMap = CANDY_COLORS.railMap;
  }
  return METRO_COLORS;
}
const CLOUD_COLORS = {
  roadMap: cloudRoadTexture, roadColor: 0xffffff, roadEdge: 0xffd6ec, roadBase: 0xffe6f6,
  railMap: cloudRailTexture,
  frosting: 0xffd4ee, frostingLight: 0xfff4fc, frostingDeep: 0xff9fd4,
  hill: 0xffc6ec, hillCap: 0xffffff,
  cotton: [0xffffff, 0xffe0f5, 0xcfe2ff],
  cottonEm: 0x8a74b0,
};
const METRO_COLORS = {
  roadMap: null, roadColor: 0xffffff, roadEdge: 0xffc2df, roadBase: 0x3d1c0e,
  railMap: null,
  frosting: 0xffd0e8, frostingLight: 0xfff0f8, frostingDeep: 0xff70a6,
  hill: 0xffb8dc, hillCap: 0xffffff,
  cotton: [0xffffff, 0xffe2f4, 0xffc4e8],
  cottonEm: 0x6a4a66,
};
const SKY_COLORS = {
  roadMap: null, roadColor: 0xffffff, roadEdge: 0xff70a6, roadBase: 0x5c2c16,
  railMap: null,
  frosting: 0xffd0e8, frostingLight: 0xfff0f8, frostingDeep: 0xff70a6,
  hill: 0xffb8dc, hillCap: 0xffffff,
  cotton: [0xffffff, 0xffe0f0, 0xffc4e8],
  cottonEm: 0x6a4a66,
};

/* ── The Finishing Touches: six themed road and rail skins ──────── */

const stageTex512 = (draw) => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  draw(c.getContext('2d'), 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const stageRailTex = (a, b, c = null) => stageTex512((x, w, h) => {
  x.fillStyle = a;
  x.fillRect(0, 0, w, h);
  x.fillStyle = b;
  for (let i = -w; i < w * 2; i += 128) {
    x.beginPath();
    x.moveTo(i, 0); x.lineTo(i + 64, 0); x.lineTo(i + 64 + h, h); x.lineTo(i + h, h);
    x.closePath();
    x.fill();
  }
  if (c) {
    x.fillStyle = c;
    for (let i = -w; i < w * 2; i += 256) x.fillRect(i + 72, 0, 18, h);
  }
});

const crystalRoadTexture = stageTex512((x, w, h) => {
  x.fillStyle = '#241448';
  x.fillRect(0, 0, w, h);
  const cols = ['#7a52e8', '#44c8f4', '#b07cff', '#5ad8f0'];
  const n = 4, s = w / n;
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
    x.fillStyle = cols[(r * 2 + c) % cols.length];
    x.fillRect(c * s + 6, r * s + 6, s - 12, s - 12);
    const g = x.createLinearGradient(c * s, r * s, c * s + s, r * s + s);
    g.addColorStop(0, 'rgba(255,255,255,0.45)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.05)');
    g.addColorStop(1, 'rgba(20,6,60,0.25)');
    x.fillStyle = g;
    x.fillRect(c * s + 6, r * s + 6, s - 12, s - 12);
    x.strokeStyle = 'rgba(235,245,255,0.75)';
    x.lineWidth = 4;
    x.strokeRect(c * s + 6, r * s + 6, s - 12, s - 12);
    x.fillStyle = 'rgba(255,255,255,0.35)';
    x.beginPath();
    x.moveTo(c * s + 26, r * s + 26); x.lineTo(c * s + s - 26, r * s + 26); x.lineTo(c * s + 26, r * s + s - 26);
    x.closePath();
    x.fill();
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(c * s + s * 0.68, r * s + s * 0.32, 6, 0, Math.PI * 2);
    x.fill();
  }
});

const volcanoRoadTexture = stageTex512((x, w, h) => {
  x.fillStyle = '#ff8fc0';
  x.fillRect(0, 0, w, h);
  const cols = ['#e6c38b', '#7a4527', '#f0d29a', '#68381f'];
  const n = 4, s = w / n;
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
    const id = (r * 2 + c) % cols.length;
    x.fillStyle = cols[id];
    x.fillRect(c * s + 8, r * s + 8, s - 16, s - 16);
    x.fillStyle = 'rgba(255,220,180,0.22)';
    x.fillRect(c * s + 14, r * s + 14, s - 28, 14);
    x.fillStyle = 'rgba(60,25,10,0.35)';
    for (let i = 0; i < 5; i += 1) {
      const px = c * s + 25 + ((i * 47 + r * 23 + c * 17) % (s - 50));
      const py = r * s + 30 + ((i * 31 + c * 19) % (s - 60));
      x.beginPath(); x.arc(px, py, 5, 0, Math.PI * 2); x.fill();
    }
  }
  x.fillStyle = '#ffe6f4';
  for (let i = 0; i < 24; i += 1) {
    const px = (i * 139) % w, py = (i * 271) % h;
    x.beginPath(); x.arc(px, py, 4 + (i % 4), 0, Math.PI * 2); x.fill();
    x.fillStyle = i % 2 ? 'rgba(255,255,255,0.75)' : '#ffe6f4';
  }
});

const bobaRoadTexture = stageTex512((x, w, h) => {
  x.fillStyle = '#f2ddbd';
  x.fillRect(0, 0, w, h);
  const sw = [['#c98552', '#f7e6c8'], ['#8a5434', '#e8c39a']];
  const n = 2, s = w / n;
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
    const cx = c * s + s / 2, cy = r * s + s / 2;
    const pair = sw[(r + c) % 2];
    for (let i = 7; i > 0; i -= 1) {
      x.fillStyle = pair[i % 2];
      x.beginPath();
      x.arc(cx, cy, (s * 0.52) * (i / 7), (i * 0.9), (i * 0.9) + Math.PI * 1.55);
      x.lineTo(cx, cy);
      x.closePath();
      x.fill();
    }
  }
  x.strokeStyle = 'rgba(70,35,18,0.45)';
  x.lineWidth = 5;
  for (let i = 0; i <= n; i += 1) {
    x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, h); x.stroke();
    x.beginPath(); x.moveTo(0, i * s); x.lineTo(w, i * s); x.stroke();
  }
  for (let i = 0; i < 26; i += 1) {
    const px = (i * 173 + 37) % w, py = (i * 97 + 51) % h, rr = 9 + (i % 5);
    const g = x.createRadialGradient(px - 3, py - 4, 1, px, py, rr);
    g.addColorStop(0, '#6a4a3a');
    g.addColorStop(0.5, '#24130d');
    g.addColorStop(1, '#0d0705');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, rr, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(255,240,220,0.55)';
    x.beginPath(); x.arc(px - rr * 0.3, py - rr * 0.35, rr * 0.22, 0, Math.PI * 2); x.fill();
  }
});

const waffleRoadTexture = stageTex512((x, w, h) => {
  x.fillStyle = '#e8b472';
  x.fillRect(0, 0, w, h);
  x.strokeStyle = '#bd8044';
  x.lineWidth = 9;
  for (let i = -w; i < w * 2; i += 64) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i + w, w); x.stroke();
    x.beginPath(); x.moveTo(i, w); x.lineTo(i + w, 0); x.stroke();
  }
  x.strokeStyle = 'rgba(255,229,178,0.65)';
  x.lineWidth = 3;
  for (let i = -w; i < w * 2; i += 64) {
    x.beginPath(); x.moveTo(i + 4, 6); x.lineTo(i + w + 4, w + 6); x.stroke();
    x.beginPath(); x.moveTo(i + 4, w - 6); x.lineTo(i + w + 4, -6); x.stroke();
  }
  const colors = ['#ff7fae', '#5fd0ff', '#ffe066', '#8ff08a', '#ffffff'];
  for (let i = 0; i < 42; i += 1) {
    const px = (i * 137 + 23) % w, py = (i * 211 + 47) % h;
    x.save();
    x.translate(px, py);
    x.rotate((i * 0.7) % 3);
    x.fillStyle = colors[i % colors.length];
    x.fillRect(-8, -3, 16, 6);
    x.restore();
  }
});

const neonRoadTexture = stageTex512((x, w, h) => {
  x.fillStyle = '#120a2e';
  x.fillRect(0, 0, w, h);
  const n = 4, s = w / n;
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
    x.fillStyle = (r + c) % 2 ? '#1e1252' : '#24165c';
    x.fillRect(c * s, r * s, s, s);
    x.strokeStyle = (r + c) % 2 ? '#39e8ff' : '#ff4fd8';
    x.lineWidth = 5;
    x.shadowColor = (r + c) % 2 ? '#39e8ff' : '#ff4fd8';
    x.shadowBlur = 14;
    x.strokeRect(c * s + 5, r * s + 5, s - 10, s - 10);
    x.shadowBlur = 0;
    x.fillStyle = 'rgba(255,255,255,0.1)';
    x.fillRect(c * s + 18, r * s + s * 0.42, s - 36, 5);
  }
  x.fillStyle = '#ffe066';
  for (let i = 0; i < 22; i += 1) {
    const px = (i * 151 + 11) % w, py = (i * 89 + 29) % h;
    x.beginPath(); x.arc(px, py, 2.5, 0, Math.PI * 2); x.fill();
  }
});

const winterRoadTexture = stageTex512((x, w, h) => {
  x.fillStyle = '#f4fbff';
  x.fillRect(0, 0, w, h);
  const cols = ['#bfeaff', '#d9f4ff', '#a9e0ff', '#e8f9ff'];
  const n = 4, s = w / n;
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
    x.fillStyle = cols[(r + c * 2) % cols.length];
    x.fillRect(c * s + 7, r * s + 7, s - 14, s - 14);
    const g = x.createLinearGradient(c * s, r * s, c * s + s, r * s + s);
    g.addColorStop(0, 'rgba(255,255,255,0.75)');
    g.addColorStop(0.5, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(90,150,200,0.25)');
    x.fillStyle = g;
    x.fillRect(c * s + 7, r * s + 7, s - 14, s - 14);
    x.strokeStyle = '#ffffff';
    x.lineWidth = 7;
    x.strokeRect(c * s + 4, r * s + 4, s - 8, s - 8);
  }
  x.fillStyle = '#ffffff';
  for (let i = 0; i < 18; i += 1) {
    const px = (i * 149 + 31) % w, py = (i * 197 + 17) % h;
    x.save(); x.translate(px, py);
    for (let k = 0; k < 3; k += 1) {
      x.rotate(Math.PI / 3);
      x.fillRect(-12, -2.5, 24, 5);
    }
    x.restore();
  }
  x.fillStyle = '#ff7f9a';
  for (let i = 0; i < 10; i += 1) {
    x.beginPath(); x.arc((i * 211 + 80) % w, (i * 157 + 90) % h, 6, 0, Math.PI * 2); x.fill();
  }
});

const STAGE_STYLES = {
  crystal: {
    roadMap: crystalRoadTexture, railMap: stageRailTex('#5df4ff', '#a678ff', '#ffffff'),
    roadColor: 0xffffff, roadEdge: 0x6a48c8, roadBase: 0x241448, cream: 0xb8a4ff,
    frosting: 0x8f6bff, frostingLight: 0xc8b4ff, frostingDeep: 0x5ad8ff,
    hill: 0x4a2f9e, hillCap: 0x9fe8ff, cotton: [0x8fe6ff, 0xc8b4ff, 0xffb4f0], cottonEm: 0x3a2470,
  },
  volcano: {
    roadMap: volcanoRoadTexture, railMap: stageRailTex('#ff8fc0', '#fff0f6', '#ffd84a'),
    roadColor: 0xffffff, roadEdge: 0x8a4a2c, roadBase: 0x5a2c18, cream: 0xffe0ee,
    frosting: 0xff8fc0, frostingLight: 0xffd0e6, frostingDeep: 0xff5fa8,
    hill: 0x7a4527, hillCap: 0xffd6e6, cotton: [0xffe6f4, 0xffc4e0, 0xfff0f8], cottonEm: 0x8a3a5e,
  },
  boba: {
    roadMap: bobaRoadTexture, railMap: stageRailTex('#3a1e12', '#f2cf9b', '#ffb85c'),
    roadColor: 0xffffff, roadEdge: 0x4a2614, roadBase: 0x2a1408, cream: 0xf2cf9b,
    frosting: 0xe8a45a, frostingLight: 0xffd9a8, frostingDeep: 0x8a5230,
    hill: 0x4a2860, hillCap: 0xffb85c, cotton: [0xffb86a, 0xff7f8a, 0xf2cf9b], cottonEm: 0x5a2a3a,
  },
  waffle: {
    roadMap: waffleRoadTexture, railMap: stageRailTex('#ffb4d8', '#fff4fa', '#ffe066'),
    roadColor: 0xffffff, roadEdge: 0xc98a50, roadBase: 0x9c6435, cream: 0xffe4f0,
    frosting: 0xffb4d8, frostingLight: 0xfff2f8, frostingDeep: 0xff8fbc,
    hill: 0xe7b26f, hillCap: 0xfff2dc, cotton: [0xffffff, 0xffe4f4, 0xd8ecff], cottonEm: 0x8a5a7a,
  },
  neon: {
    roadMap: neonRoadTexture, railMap: stageRailTex('#3df2ff', '#ff4fd8', '#ffe066'),
    roadColor: 0xffffff, roadEdge: 0xff4fd8, roadBase: 0x120a2e, cream: 0x6b5ad8,
    frosting: 0x6b4ad8, frostingLight: 0xb08cff, frostingDeep: 0xff4fd8,
    hill: 0x24165c, hillCap: 0x45f4ff, cotton: [0x45f4ff, 0xff7cf0, 0xffe066], cottonEm: 0x2a1a6a,
  },
  winter: {
    roadMap: winterRoadTexture, railMap: stageRailTex('#f0435c', '#fff6f8', '#3dae6a'),
    roadColor: 0xffffff, roadEdge: 0x8fb8e8, roadBase: 0x4a5a9a, cream: 0xffffff,
    frosting: 0xdff4ff, frostingLight: 0xffffff, frostingDeep: 0xaee8ff,
    hill: 0x8fb8e8, hillCap: 0xffffff, cotton: [0xffffff, 0xe8f4ff, 0xffe4f0], cottonEm: 0x6a7ab0,
  },
};

const SM = {
  rock: std(0x40306e, { roughness: 0.82 }),
  rockWarm: std(0x6b3b24, { roughness: 0.82 }),
  wafer: std(0xd99a5e, { roughness: 0.72 }),
  chocScoop: phys(0x6b3a28, { roughness: 0.4, clearcoat: 0.5 }),
  creamScoop: phys(0xfff3dc, { roughness: 0.45, clearcoat: 0.4 }),
  pinkScoop: phys(0xff9ecb, { roughness: 0.4, clearcoat: 0.5 }),
  cherry: phys(0xe82542, { roughness: 0.25, clearcoat: 0.8 }),
  stem: std(0x3d7a3a, { roughness: 0.6 }),
  cup: phys(0xf0d2a8, { roughness: 0.28, clearcoat: 0.8 }),
  tea: std(0xc58c5a, { roughness: 0.5 }),
  pearl: std(0x2a1710, { roughness: 0.18, metalness: 0.1 }),
  straw: phys(0x7ef0c0, { roughness: 0.3, clearcoat: 0.6 }),
  lantern: std(0xff9d4a, { emissive: 0xff6a1a, emissiveIntensity: 1.1, roughness: 0.5 }),
  lanternRed: std(0xff5a5f, { emissive: 0xff2233, emissiveIntensity: 1.0, roughness: 0.5 }),
  gold: std(0xfff0c0, { emissive: 0xffcf6a, emissiveIntensity: 0.8, roughness: 0.4 }),
  neonCyan: std(0x7df7ff, { emissive: 0x2fd8ff, emissiveIntensity: 1.0, roughness: 0.3 }),
  neonPink: std(0xff7cf0, { emissive: 0xff2fd0, emissiveIntensity: 1.0, roughness: 0.3 }),
  arcadeBody: std(0x2a1a5a, { roughness: 0.4 }),
  pad: std(0x1b1148, { roughness: 0.55 }),
  carrot: std(0xff8a3c, { roughness: 0.5 }),
  screen: basic(0x8ff6ff),
  snow: std(0xf8fcff, { roughness: 0.85 }),
  ice: new THREE.MeshPhysicalMaterial({ color: 0xaee8ff, roughness: 0.15, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.85, emissive: 0x3fc8ff, emissiveIntensity: 0.25 }),
  ginger: std(0xc9804a, { roughness: 0.65 }),
  icing: std(0xfff6fb, { roughness: 0.5 }),
  red: std(0xe6394f, { roughness: 0.45 }),
  green: std(0x3dae6a, { roughness: 0.45 }),
  pinkGlow: std(0xff9ccb, { emissive: 0x7a1c50, emissiveIntensity: 0.5, roughness: 0.5 }),
  window: std(0xffe193, { emissive: 0xffc85a, emissiveIntensity: 0.8, roughness: 0.5 }),
};
function SKY_PALETTE() {
  if (!SKY_COLORS.roadMap) {
    SKY_COLORS.roadMap = skyRoadTexture();
    SKY_COLORS.railMap = CANDY_COLORS.railMap;
  }
  return SKY_COLORS;
}
let dreamStyle = 'candy';
// Painted levels: the painting is the scenery, so only the road is built.
let paintedScenery = false;
export function setPaintedScenery(on) { paintedScenery = !!on; }
export function isPaintedScenery() { return paintedScenery; }
function applyDreamStyle(style) {
  const custom = STAGE_STYLES[style] || null;
  dreamStyle = custom ? style : style === 'cloud' ? 'cloud' : style === 'metro' ? 'metro' : style === 'critter' ? 'critter' : style === 'sky' ? 'sky' : 'candy';
  const C = custom || (dreamStyle === 'cloud' ? CLOUD_COLORS : dreamStyle === 'metro' ? METRO_PALETTE() : dreamStyle === 'critter' ? CRITTER_PALETTE() : dreamStyle === 'sky' ? SKY_PALETTE() : CANDY_COLORS);
  D.road.map = C.roadMap;
  D.road.color.set(C.roadColor);
  D.road.needsUpdate = true;
  D.roadEdge.color.set(C.roadEdge);
  D.roadBase.color.set(C.roadBase);
  D.cream.color.set(C.cream ?? 0xfff0d8);
  D.rail.color.set(C.railColor ?? 0xffffff);
  D.rail.map = C.railMap;
  D.rail.needsUpdate = true;
  D.frosting.color.set(C.frosting);
  D.frostingLight.color.set(C.frostingLight);
  D.frostingDeep.color.set(C.frostingDeep);
  D.hill.color.set(C.hill);
  D.hillCap.color.set(C.hillCap);
  D.cottonA.color.set(C.cotton[0]);
  D.cottonB.color.set(C.cotton[1]);
  D.cottonC.color.set(C.cotton[2]);
  for (const m of [D.cottonA, D.cottonB, D.cottonC]) m.emissive.set(C.cottonEm);
  for (const m of [D.frosting, D.frostingLight, D.frostingDeep, D.hill, D.hillCap]) m.emissiveIntensity = 0.1;
}
D.gummies = [0xff4d63, 0xffd83e, 0x46c9ff, 0x74ee6e, 0xb36bff, 0xff9a3c].map(gummy);
D.sprinkle = [0xff5f9e, 0x5fd0ff, 0xffe066, 0x8ff08a, 0xc08aff, 0xff8a4a].map((c) => std(c, { roughness: 0.5 }));
D.crystal = [0x8ff4ff, 0xff9ee8, 0xc09bff].map((c) =>
  new THREE.MeshPhysicalMaterial({
    color: c, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05,
    transparent: true, opacity: 0.86, emissive: c, emissiveIntensity: 0.35,
  })
);

/* ── shared geometries ────────────────────────────────────────── */

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
  sph: new THREE.SphereGeometry(1, 12, 9),
  cone: new THREE.ConeGeometry(1, 1, 12),
  torus: new THREE.TorusGeometry(1, 0.25, 8, 18),
  octa: mergeVertices(new THREE.OctahedronGeometry(1, 0), 1e-4),
  cup: new THREE.CylinderGeometry(0.44, 0.3, 1.18, 12),
  gable: (() => {
    const shape = new THREE.Shape();
    shape.moveTo(-1, 0);
    shape.lineTo(1, 0);
    shape.lineTo(0, 1);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
    geo.translate(0, 0, -0.5);
    // Keep every shared geometry indexed, so one merged piece stays small.
    return mergeVertices(geo, 1e-4);
  })(),
};

/* ── merged-geometry builder ──────────────────────────────────── */

const _m4 = new THREE.Matrix4();
const _v3 = new THREE.Vector3();
const _q4 = new THREE.Quaternion();
const _e3 = new THREE.Euler();
const _s3 = new THREE.Vector3();

class Builder {
  constructor() {
    this.buckets = new Map();
  }

  add(geo, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    // Keep the shared geometry indexed: cloning and merging it is much cheaper.
    const g = geo.clone();
    _e3.set(rx, ry, rz);
    _q4.setFromEuler(_e3);
    _v3.set(x, y, z);
    _s3.set(sx, sy, sz);
    g.applyMatrix4(_m4.compose(_v3, _q4, _s3));
    let bucket = this.buckets.get(mat.uuid);
    if (!bucket) this.buckets.set(mat.uuid, (bucket = { mat, geos: [] }));
    bucket.geos.push(g);
  }

  finishGroup() {
    const group = new THREE.Group();
    for (const { mat, geos } of this.buckets.values()) {
      const merged = mergeGeometries(geos, false);
      for (const g of geos) g.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.receiveShadow = true;
      mesh.userData.dream = true;
      group.add(mesh);
    }
    this.buckets.clear();
    return group;
  }
}

/* ── road deck, glowing lines and candy rails ─────────────────── */

export function buildDreamDeck(group, len, style = 'candy') {
  applyDreamStyle(style);
  const W = DREAM_ROAD_HALF * 2;
  // Warm waffle road with cream edges (a pastel rainbow road on cloud levels).
  const base = new THREE.Mesh(G.box, D.roadEdge);
  base.scale.set(W + 0.9, 1.1, len + 1.2);
  base.position.y = -0.78;
  group.add(base);
  // Tiled top surface, so the waffle grid keeps the same size on every piece.
  const topGeo = new THREE.PlaneGeometry(W, len);
  const uv = topGeo.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * (W / 2.6), uv.getY(i) * (len / 2.6));
  uv.needsUpdate = true;
  const road = new THREE.Mesh(topGeo, D.road);
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.012;
  road.receiveShadow = true;
  group.add(road);
  // Cream wafer shoulders along both edges of the road.
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(G.box, D.cream);
    shoulder.scale.set(0.62, 0.14, len);
    shoulder.position.set(side * (DREAM_ROAD_HALF - 0.3), 0.02, 0);
    group.add(shoulder);
  }

  // Glowing lane dividers: cyan on the left, magenta on the right.
  for (const [x, core, glow, halo] of [
    [-1.375, D.cyan, D.cyanGlow, D.cyanHalo],
    [1.375, D.magenta, D.magentaGlow, D.magentaHalo],
  ]) {
    const line = new THREE.Mesh(G.box, core);
    line.scale.set(0.12, 0.035, len - 0.3);
    line.position.set(x, 0.03, 0);
    group.add(line);
    const soft = new THREE.Mesh(new THREE.PlaneGeometry(1.1, len - 0.3), glow);
    soft.rotation.x = -Math.PI / 2;
    soft.position.set(x, 0.022, 0);
    group.add(soft);
    const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.4, len - 0.3), halo);
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.set(x, 0.04, 0);
    group.add(haloMesh);
  }

  // No centre dashes: the two glowing lane lines carry the lanes, like the
  // reference art, and the waffle road stays clean between them.

  // Red-and-white candy striped rails along both edges.
  for (const side of [-1, 1]) {
    const geo = new THREE.CylinderGeometry(0.27, 0.27, len, 14, 1, false);
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i += 1) uv.setY(i, uv.getY(i) * (len / 2.6));
    uv.needsUpdate = true;
    geo.rotateX(Math.PI / 2);
    const rail = new THREE.Mesh(geo, D.rail);
    rail.position.set(side * (DREAM_ROAD_HALF + 0.02), 0.27, 0);
    group.add(rail);
  }
}

/* ── props ────────────────────────────────────────────────────── */

const localProp = (b, x, y, z, s) => (geo, mat, px, py, pz, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  b.add(geo, mat, x + px * s, y + py * s, z + pz * s, sx * s, sy * s, sz * s, rx, ry, rz);

function propBear(b, x, y, z, s, mat, eyes = false) {
  const P = localProp(b, x, y, z, s);
  P(G.sph, mat, 0, 0.70, 0, 0.60, 0.68, 0.50);
  P(G.sph, mat, 0, 1.38, 0.04, 0.45, 0.43, 0.41);
  P(G.sph, mat, -0.30, 1.70, 0.02, 0.16, 0.16, 0.14);
  P(G.sph, mat, 0.30, 1.70, 0.02, 0.16, 0.16, 0.14);
  P(G.sph, mat, -0.46, 0.96, 0.14, 0.19, 0.29, 0.21, 0, 0, 0.35);
  P(G.sph, mat, 0.46, 0.96, 0.14, 0.19, 0.29, 0.21, 0, 0, -0.35);
  P(G.sph, mat, -0.33, 0.28, 0.20, 0.27, 0.27, 0.33);
  P(G.sph, mat, 0.33, 0.28, 0.20, 0.27, 0.27, 0.33);
  P(G.sph, mat, 0, 0.40, 0.34, 0.31, 0.35, 0.25);
  if (eyes) {
    P(G.sph, D.white, 0, 1.35, 0.40, 0.17, 0.15, 0.10);
    P(G.sph, D.eye, -0.14, 1.44, 0.43, 0.045, 0.05, 0.03);
    P(G.sph, D.eye, 0.14, 1.44, 0.43, 0.045, 0.05, 0.03);
    P(G.sph, D.eye, 0, 1.33, 0.47, 0.05, 0.04, 0.03);
  }
}

function propBurger(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  P(G.cyl, D.bun, 0, 0.14, 0, 0.66, 0.28, 0.66);
  P(G.cyl, D.patty, 0, 0.36, 0, 0.68, 0.18, 0.68);
  P(G.box, D.cheese, 0, 0.49, 0, 1.12, 0.07, 1.12, 0, Math.PI / 4, 0);
  P(G.cyl, D.lettuce, 0, 0.56, 0, 0.69, 0.09, 0.69);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    P(G.sph, D.lettuce, Math.cos(a) * 0.66, 0.55, Math.sin(a) * 0.66, 0.16, 0.1, 0.16);
  }
  P(G.cyl, D.tomato, 0, 0.64, 0, 0.64, 0.09, 0.64);
  P(G.sph, D.bun, 0, 0.78, 0, 0.69, 0.44, 0.69);
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    P(G.sph, D.sesame, Math.cos(a) * 0.3, 1.06, Math.sin(a) * 0.3, 0.055, 0.03, 0.055);
  }
}

function propFries(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  P(G.box, D.red, 0, 0.5, 0, 0.9, 0.98, 0.56);
  P(G.box, D.frostingDeep, 0, 0.96, 0, 0.94, 0.09, 0.6);
  P(G.sph, D.straw, 0, 0.55, 0.29, 0.17, 0.17, 0.03);
  for (let i = 0; i < 10; i += 1) {
    const px = -0.34 + (i / 9) * 0.68;
    const py = 0.85 + Math.abs(i - 4.5) * 0.02 + rand(-0.05, 0.08);
    const h = rand(0.72, 1.02);
    P(G.box, D.fries, px, py + h / 2, rand(-0.14, 0.14), 0.11, h, 0.11, rand(-0.1, 0.1), 0, rand(-0.12, 0.12));
  }
}

function propHotdog(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  P(G.cyl, D.bun, -0.27, 0.68, 0, 0.24, 1.34, 0.24, 0, 0, 0.05);
  P(G.cyl, D.bun, 0.27, 0.68, 0, 0.24, 1.34, 0.24, 0, 0, -0.05);
  P(G.cyl, D.sausage, 0, 0.86, 0.1, 0.24, 1.62, 0.24);
  P(G.sph, D.sausage, 0, 1.67, 0.1, 0.24, 0.24, 0.24);
  for (let i = 0; i < 9; i += 1) {
    P(G.sph, D.mustard, i % 2 ? 0.09 : -0.09, 0.22 + i * 0.16, 0.34, 0.065, 0.075, 0.065);
  }
}

function propPretzel(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  P(G.torus, D.pretzel, 0, 0.8, 0, 0.56, 0.56, 0.56);
  P(G.torus, D.pretzel, 0, 0.72, 0.03, 0.34, 0.52, 0.42, 0, 0, 0.62);
  P(G.torus, D.pretzel, 0, 0.72, 0.05, 0.34, 0.52, 0.42, 0, 0, -0.62);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    P(G.sph, D.salt, Math.cos(a) * 0.56, 0.8 + Math.sin(a) * 0.56, 0.16, 0.045, 0.045, 0.03);
  }
}

function propCup(b, x, y, z, s, mat = D.cup) {
  const P = localProp(b, x, y, z, s);
  P(G.cup, mat, 0, 0.59, 0, 1, 1, 1);
  P(G.cyl, D.cupLid, 0, 1.21, 0, 0.47, 0.08, 0.47);
  P(G.cyl, D.straw, 0.08, 1.62, 0, 0.045, 0.85, 0.045, 0, 0, -0.16);
  P(G.sph, D.cupLid, 0, 0.68, 0.3, 0.2, 0.27, 0.04);
}

function propNest(b, x, y, z, s, kind = 'chick') {
  const P = localProp(b, x, y, z, s);
  P(G.torus, D.nest, 0, 0.26, 0, 0.58, 0.58, 0.62, Math.PI / 2);
  P(G.torus, D.nestDark, 0, 0.18, 0, 0.48, 0.48, 0.5, Math.PI / 2);
  P(G.cyl, D.nestDark, 0, 0.16, 0, 0.5, 0.1, 0.5);
  const bodyMat = kind === 'chick' ? D.chick : D.hen;
  P(G.sph, bodyMat, 0, 0.54, 0, 0.38, 0.34, 0.36);
  P(G.sph, bodyMat, 0, 0.86, 0.16, 0.26, 0.26, 0.25);
  P(G.sph, bodyMat, -0.34, 0.55, -0.02, 0.17, 0.13, 0.23);
  P(G.sph, bodyMat, 0.34, 0.55, -0.02, 0.17, 0.13, 0.23);
  P(G.cone, D.beak, 0, 0.83, 0.42, 0.075, 0.18, 0.075, Math.PI / 2);
  P(G.sph, D.eye, -0.11, 0.92, 0.36, 0.04, 0.045, 0.03);
  P(G.sph, D.eye, 0.11, 0.92, 0.36, 0.04, 0.045, 0.03);
  if (kind !== 'chick') {
    P(G.sph, D.comb, 0, 1.14, 0.17, 0.07, 0.1, 0.1);
    P(G.sph, D.comb, 0, 1.13, 0.04, 0.09, 0.11, 0.09);
    P(G.sph, D.comb, 0, 0.74, 0.39, 0.045, 0.08, 0.045);
  } else {
    P(G.sph, D.eggYellow, 0.42, 0.3, 0.2, 0.15, 0.19, 0.15);
  }
}

function propCandyHouse(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  // Walls and front gable.
  P(G.box, D.houseWall, 0, 1.18, 0, 2.6, 2.36, 2.2);
  P(G.gable, D.houseWall, 0, 2.36, 0, 1.34, 1.3, 2.2);
  // Roof slabs.
  P(G.box, D.houseRoof, -0.76, 2.98, 0, 2.05, 0.24, 2.68, 0, 0, 0.72);
  P(G.box, D.houseRoof, 0.76, 2.98, 0, 2.05, 0.24, 2.68, 0, 0, -0.72);
  // Top swirl.
  P(G.cone, D.frostingLight, 0, 4.16, 0, 0.34, 1.05, 0.34);
  P(G.sph, D.frostingDeep, 0, 4.74, 0, 0.2, 0.2, 0.2);
  // Roof frosting drips along the eaves.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) {
      const zz = -1.2 + i * 0.48;
      P(G.sph, D.frostingLight, side * 1.52, 2.35 + rand(-0.04, 0.04), zz, 0.19, rand(0.15, 0.28), 0.2);
    }
  }
  P(G.box, D.frostingLight, 0, 3.6, 0, 0.34, 0.2, 2.62);
  // Arched door on the front face.
  P(G.box, D.houseDoorDark, 0, 0.72, 1.13, 0.92, 1.24, 0.08);
  P(G.cyl, D.houseDoorDark, 0, 1.34, 1.13, 0.46, 0.08, 0.46, Math.PI / 2);
  P(G.box, D.houseDoor, 0, 0.72, 1.17, 0.74, 1.08, 0.05);
  P(G.cyl, D.houseDoor, 0, 1.26, 1.17, 0.37, 0.05, 0.37, Math.PI / 2);
  P(G.sph, D.gold ?? D.straw, 0.22, 0.72, 1.22, 0.06, 0.06, 0.05);
  // Warm glowing windows.
  for (const side of [-1, 1]) {
    P(G.cyl, D.window, side * 0.86, 1.3, 1.11, 0.28, 0.06, 0.32, Math.PI / 2);
    P(G.box, D.houseDoorDark, side * 0.86, 1.3, 1.16, 0.05, 0.52, 0.03);
    P(G.box, D.houseDoorDark, side * 0.86, 1.3, 1.16, 0.48, 0.05, 0.03);
  }
  P(G.cyl, D.window, 0, 2.0, 1.11, 0.3, 0.06, 0.3, Math.PI / 2);
  P(G.box, D.houseDoorDark, 0, 2.0, 1.16, 0.05, 0.55, 0.03);
  P(G.box, D.houseDoorDark, 0, 2.0, 1.16, 0.55, 0.05, 0.03);
  // Side window on the road side.
  P(G.box, D.window, -1.32, 1.4, 0.25, 0.06, 0.62, 0.55);
  P(G.box, D.houseDoorDark, -1.36, 1.4, 0.25, 0.03, 0.05, 0.6);
  P(G.box, D.houseDoorDark, -1.36, 1.4, 0.25, 0.03, 0.68, 0.05);
}

function propIceCreamTower(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  P(G.cone, D.wafer, 0, 2.3, 0, 1.45, 4.5, 1.45);
  P(G.torus, D.frostingLight, 0, 0.9, 0, 1.32, 1.32, 0.9, Math.PI / 2);
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const rad = 1.36;
    const len = rand(0.3, 0.65);
    P(G.sph, i % 3 === 0 ? D.frostingDeep : D.frosting, Math.cos(a) * rad, 0.85 - len * 0.4, Math.sin(a) * rad, 0.28, len, 0.28);
  }
  // Wafer lattice lines on the cone face.
  for (let i = 0; i < 4; i += 1) {
    P(G.torus, D.waferDark, 0, 1.5 + i * 0.62, 0, 1.32 - i * 0.22, 1.32 - i * 0.22, 0.25, Math.PI / 2);
  }
  P(G.sph, D.frostingLight, 0, 4.58, 0, 0.32, 0.3, 0.32);
}

function propSprinkleTree(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  P(G.cyl, D.trunk, 0, 0.95, 0, 0.22, 1.9, 0.22);
  P(G.cone, D.cream, 0, 2.55, 0, 1.28, 2.9, 1.28);
  P(G.sph, D.cream, 0, 4.0, 0, 0.52, 0.5, 0.52);
  P(G.torus, D.frosting, 0, 1.14, 0, 1.1, 1.1, 0.6, Math.PI / 2);
  for (let i = 0; i < 10; i += 1) {
    const a = rand(0, Math.PI * 2);
    const t = rand(0.08, 0.8);
    const rad = 1.24 * (1 - t * 0.92);
    P(G.box, pick(D.sprinkle), Math.cos(a) * rad, 1.14 + t * 2.78, Math.sin(a) * rad, 0.08, 0.08, 0.24, rand(-0.8, 0.8), a, rand(-0.8, 0.8));
  }
}

function propCottonTree(b, x, y, z, s, wafer = false) {
  const P = localProp(b, x, y, z, s);
  if (wafer) {
    P(G.cone, D.wafer, 0, 1.7, 0, 0.95, 3.4, 0.95, Math.PI);
    P(G.torus, D.waferDark, 0, 2.6, 0, 0.62, 0.62, 0.28, Math.PI / 2);
    P(G.torus, D.waferDark, 0, 1.85, 0, 0.86, 0.86, 0.28, Math.PI / 2);
  } else {
    P(G.cyl, D.trunk, 0, 1.6, 0, 0.3, 3.2, 0.3);
    P(G.sph, D.trunkDark, 0.35, 3.1, 0, 0.18, 0.5, 0.18, 0, 0, -0.6);
  }
  const puffs = [
    [0, 4.9, 0, 2.25],
    [-1.55, 4.5, 0.3, 1.55],
    [1.55, 4.6, 0.2, 1.6],
    [0.15, 6.0, 0.1, 1.65],
    [-0.95, 5.7, 0.45, 1.3],
    [1.0, 5.5, -0.4, 1.3],
  ];
  const mats = [D.cottonA, D.cottonB, D.cottonC];
  puffs.forEach(([px, py, pz, r], i) => {
    P(G.sph, mats[i % mats.length], px, py, pz, r, r * rand(0.82, 0.95), r);
  });
}

function propCrystals(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  const mat = pick(D.crystal);
  P(G.octa, mat, 0, 0.95, 0, 0.34, 1.1, 0.34, 0, rand(0, 1), 0.08);
  P(G.octa, mat, 0.34, 0.6, 0.1, 0.22, 0.7, 0.22, 0.1, rand(0, 1), -0.28);
  P(G.octa, mat, -0.3, 0.5, -0.08, 0.18, 0.58, 0.18, -0.08, rand(0, 1), 0.3);
}

function propEgg(b, x, y, z, s, mat = pick([D.eggPink, D.eggBlue, D.eggMint, D.eggLilac, D.eggYellow])) {
  const P = localProp(b, x, y, z, s);
  P(G.sph, mat, 0, 0.3, 0, 0.25, 0.34, 0.25);
}

function propDonut(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  P(G.torus, D.bun, 0, 0.52, 0, 0.6, 0.6, 0.8);
  P(G.torus, D.frostingDeep, 0, 0.57, 0.01, 0.58, 0.58, 0.72);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    P(G.box, pick(D.sprinkle), Math.cos(a) * 0.58, 0.68 + rand(0, 0.1), Math.sin(a) * 0.2, 0.07, 0.07, 0.16, 0.4, rand(0, 1), 0);
  }
}

function propLollipop(b, x, y, z, s, mat = pick([D.lolliRed, D.lolliBlue, D.lolliYellow, D.lolliMint, D.lolliPurple])) {
  const P = localProp(b, x, y, z, s);
  P(G.cyl, D.cream, 0, 1.55, 0, 0.09, 3.1, 0.09);
  // Big round swirl candy, face turned toward the road camera.
  P(G.cyl, D.frostingLight, 0, 3.4, 0, 1.15, 0.2, 1.15, Math.PI / 2);
  P(G.torus, mat, 0, 3.4, 0.14, 0.95, 0.95, 0.55);
  P(G.torus, D.frostingLight, 0, 3.4, 0.2, 0.62, 0.62, 0.5);
  P(G.torus, mat, 0, 3.4, 0.26, 0.32, 0.32, 0.5);
  P(G.sph, D.cream, 0, 3.4, 0.3, 0.22, 0.22, 0.16);
}

function propCitrus(b, x, y, z, s, mat = pick([D.citrusOrange, D.citrusLime, D.citrusPink])) {
  const P = localProp(b, x, y, z, s);
  // A giant fruit slice standing on edge, like the cloud-castle art.
  P(G.cyl, mat, 0, 1.15, 0, 1.0, 0.18, 1.0, Math.PI / 2);
  P(G.torus, D.citrusRind, 0, 1.15, 0.06, 1.06, 1.06, 0.7);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    P(G.box, D.citrusRind, Math.cos(a) * 0.38, 1.15 + Math.sin(a) * 0.38, 0.17, 0.72, 0.06, 0.04, 0, 0, a);
  }
  P(G.sph, D.citrusRind, 0, 1.15, 0.22, 0.14, 0.14, 0.05);
}

function propMarshmallow(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  P(G.cyl, D.marshmallow, 0, 0.36, 0, 0.5, 0.72, 0.5);
  P(G.sph, D.marshmallow, 0, 0.72, 0, 0.48, 0.2, 0.48);
  P(G.sph, D.marshmallow, 0, 0.04, 0, 0.5, 0.14, 0.5);
}

function propStarCandy(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  // A smiling gold star on a stick.
  P(G.cyl, D.cream, 0, 1.2, 0, 0.07, 2.4, 0.07);
  P(G.octa, D.straw, 0, 2.7, 0.02, 0.95, 0.95, 0.3);
  P(G.sph, D.eye, -0.2, 2.76, 0.24, 0.07, 0.09, 0.04);
  P(G.sph, D.eye, 0.2, 2.76, 0.24, 0.07, 0.09, 0.04);
  P(G.torus, D.smile, 0, 2.58, 0.24, 0.16, 0.12, 0.08, 0, 0, 0.1);
}

function propCloudPuff(b, x, y, z, s, mat = D.cloudWhite) {
  const P = localProp(b, x, y, z, s);
  const puffs = [[0, 0.55, 0, 1.0], [-0.95, 0.4, 0.15, 0.78], [0.95, 0.42, 0.12, 0.82], [0.3, 0.9, -0.1, 0.8], [-0.45, 0.85, 0.2, 0.7], [0, 0.35, 0.55, 0.8]];
  for (const [px, py, pz, r] of puffs) P(G.sph, mat, px, py, pz, r, r * 0.78, r);
}

function propCloudCastle(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  // A fluffy cloud bank with a pastel castle on top.
  for (const [px, py, pz, r] of [[0, 1.0, 0, 2.7], [-2.0, 0.7, 0.2, 1.9], [2.0, 0.7, 0.1, 1.9], [0.8, 0.9, 0.6, 1.6], [-0.9, 1.0, -0.5, 1.7]]) {
    P(G.sph, D.cloudWhite, px, py, pz, r, r * 0.62, r * 0.9);
  }
  // Main keep and towers.
  const wall = pick([D.castleWall, D.castlePink, D.castleBlue]);
  P(G.box, wall, 0, 3.6, 0, 3.4, 3.4, 2.4);
  P(G.box, D.castlePink, 0, 4.3, 0, 3.8, 0.35, 2.7);
  const towers = [[-1.6, 4.6, 1.6, D.castleRoof], [1.6, 4.8, 1.8, D.castlePink], [0, 5.6, 1.4, D.castleRoof], [-0.95, 3.2, 1.2, D.castleBlue], [0.95, 3.2, 1.2, D.castleBlue]];
  for (const [tx, ty, th, roofMat] of towers) {
    P(G.cyl, wall, tx, ty + th * 0.45, 0, 0.62, th, 0.62);
    P(G.cone, roofMat, tx, ty + th * 0.95 + 0.55, 0, 0.85, 1.5, 0.85);
    P(G.cyl, D.cream, tx, ty + th * 0.95 + 1.42, 0, 0.035, 0.9, 0.035);
    P(G.box, D.flag, tx + 0.28, ty + th * 0.95 + 1.7, 0, 0.55, 0.32, 0.05);
  }
  // Arched door and warm windows.
  P(G.box, D.choco, 0, 3.1, 1.23, 1.0, 1.55, 0.1);
  P(G.cyl, D.choco, 0, 3.85, 1.23, 0.5, 0.1, 0.5, Math.PI / 2);
  P(G.box, D.window, 0, 3.05, 1.29, 0.7, 1.25, 0.06);
  for (const wx of [-0.85, 0.85]) {
    P(G.box, D.window, wx, 4.25, 1.23, 0.42, 0.62, 0.08);
    P(G.cyl, D.window, wx, 3.5, 1.23, 0.28, 0.08, 0.3, Math.PI / 2);
  }
}

function propWaffleMountain(b, x, y, z, s, iceMat = D.frostingLight) {
  const P = localProp(b, x, y, z, s);
  // Giant waffle cone mountain with ice-cream scoops and sprinkles.
  P(G.cone, D.waferCone, 0, 5.2, 0, 4.0, 10.4, 4.0);
  for (let i = 0; i < 5; i += 1) {
    const s = 3.25 - i * 0.6;
    P(G.torus, D.bun, 0, 1.0 + i * 1.6, 0, s, s, 0.42, Math.PI / 2);
  }
  // Crosshatch on the cone face.
  for (const rz of [0.48, -0.48]) {
    P(G.box, D.bun, 0, 4.6, 2.55, 0.24, 7.2, 0.18, 0, 0, rz);
  }
  P(G.sph, iceMat, 0, 10.6, 0, 3.2, 2.4, 3.2);
  P(G.sph, D.frostingLight, 0.6, 12.3, 0.2, 2.3, 1.85, 2.3);
  P(G.sph, D.frostingDeep, -0.5, 13.5, 0, 1.55, 1.3, 1.55);
  // Icing drips on the bottom scoop.
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const r = 2.7;
    P(G.sph, iceMat, Math.cos(a) * r, 9.75 - (i % 3) * 0.25, Math.sin(a) * r * 0.5, 0.45, 0.65, 0.45);
  }
  // Colourful sprinkles.
  for (let i = 0; i < 10; i += 1) {
    const a = rand(0, Math.PI * 2);
    const el = rand(0.15, 1.25);
    P(G.box, pick(D.sprinkle), Math.cos(a) * Math.cos(el) * 2.4, 12.1 + Math.sin(el) * 1.9, 0.8 + Math.sin(a) * Math.cos(el) * 1.6, 0.14, 0.14, 0.42, rand(-1, 1), rand(0, 3), rand(-1, 1));
  }
}

function propGummySlice(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  P(G.cyl, D.citrusOrange, 0, 1.1, 0, 1.3, 0.3, 1.3, Math.PI / 2);
  P(G.torus, D.citrusRind, 0, 1.1, 0.08, 1.36, 1.36, 0.75);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    P(G.box, D.citrusRind, Math.cos(a) * 0.5, 1.1 + Math.sin(a) * 0.5, 0.2, 0.95, 0.07, 0.05, 0, 0, a);
  }
}

/* ── platforms and scenery ────────────────────────────────────── */

function addPlatform(b, side, z0, len) {
  const inner = DREAM_ROAD_HALF + 0.26;
  const width = 5.8;
  const cx = side * (inner + width / 2);
  const topY = 1.0;
  const cz = z0 + len / 2;
  b.add(G.box, D.frosting, cx, topY / 2, cz, width, topY, len);
  b.add(G.box, D.frostingLight, cx, topY + 0.05, cz, width + 0.1, 0.15, len + 0.14);
  // Rounded bullnose along the road edge.
  b.add(G.cyl, D.frostingLight, side * (inner + 0.08), topY + 0.05, cz, 0.17, len + 0.14, 0.17, Math.PI / 2);
  if (dreamStyle === 'cloud') {
    // The cloud-castle platforms are fluffy cloud banks, not flat slabs:
    // round puffs run down the road edge and over the top.
    for (let z = z0 + 0.4; z < z0 + len - 0.2; z += 1.15) {
      const r = 0.55 + Math.random() * 0.35;
      b.add(G.sph, Math.random() < 0.5 ? D.cloudWhite : D.cloudPink, side * (inner + 0.18), topY + 0.02, z, r, r * 0.9, r * 1.1);
      if (Math.random() < 0.5) {
        const r2 = 0.7 + Math.random() * 0.5;
        b.add(G.sph, Math.random() < 0.55 ? D.cloudWhite : D.cottonC, cx + rand(-2.1, 2.1), topY + 0.1, z + 0.4, r2, r2 * 0.62, r2 * 1.25);
      }
    }
    for (const end of [z0 + 0.1, z0 + len - 0.1]) {
      for (let i = 0; i < 4; i += 1) {
        const r = 0.7 + Math.random() * 0.4;
        b.add(G.sph, i % 2 ? D.cloudWhite : D.cloudPink, cx + (i - 1.5) * 1.25, topY + 0.02, end, r, r * 0.7, r * 0.9);
      }
    }
  }
  // Piped icing bumps and hanging drips along the road face.
  for (let z = z0 + 0.5; z < z0 + len - 0.4; z += rand(1.4, 2.1)) {
    b.add(G.sph, D.frostingLight, side * (inner + 0.34), topY + 0.1, z, 0.12, 0.1, 0.19);
    if (Math.random() < 0.75) {
      const dlen = rand(0.22, 0.58);
      b.add(G.sph, D.frosting, side * (inner + 0.02), topY - 0.08 - dlen * 0.45, z + rand(-0.2, 0.2), 0.15, dlen, 0.26);
    }
  }
  // Frosting drips on the two ends.
  for (const end of [z0 + 0.1, z0 + len - 0.1]) {
    for (let i = 0; i < 4; i += 1) {
      const dlen = rand(0.2, 0.5);
      b.add(G.sph, D.frosting, cx + rand(-2.3, 2.3), topY - 0.08 - dlen * 0.4, end, 0.2, dlen, 0.16);
    }
  }
}

const THEMES = [
  ['lollipop', 'gummy', 'lollipop', 'house', 'citrus', 'gummy', 'donut'],
  ['house', 'marshmallow', 'lollipop', 'donut', 'gummy', 'citrus'],
  ['cone', 'gummy', 'lollipop', 'marshmallow', 'egg', 'citrus'],
  ['sprinkletree', 'lollipop', 'house', 'donut', 'gummy', 'gummy', 'marshmallow'],
  ['citrus', 'lollipop', 'gummy', 'donut', 'crystal', 'house'],
  ['burger', 'lollipop', 'fries', 'gummy', 'marshmallow', 'starcandy', 'cup'],
  ['skyscraper', 'lollipop', 'donut', 'skyscraper', 'citrus', 'gummy'],
];
const CLOUD_THEMES = [
  ['cloudcastle', 'lollipop', 'citrus', 'crystal', 'donut'],
  ['lollipop', 'starcandy', 'marshmallow', 'cloudpuff', 'citrus', 'egg'],
  ['cloudcastle', 'citrus', 'donut', 'lollipop', 'crystal'],
  ['cloudpuff', 'lollipop', 'gummy', 'citrus', 'starcandy', 'house'],
];

function addPlatformProps(b, side, z0, len, themeIdx) {
  const baseY = 1.12;
  const inner = DREAM_ROAD_HALF + 0.26;
  const themes = dreamStyle === 'cloud' ? CLOUD_THEMES : THEMES;
  const list = themes[themeIdx % themes.length].slice();
  const usable = Math.max(0.5, len - 2.4);
  const step = usable / list.length;
  list.forEach((kind, i) => {
    const z = z0 + 1.2 + step * (i + 0.5) + rand(-0.25, 0.25);
    const off = kind === 'cloudcastle' ? rand(3.0, 4.4) : rand(1.1, 4.4);
    const x = side * (inner + off);
    const big = kind === 'cloudcastle' ? 0.92 : rand(0.86, 1.02);
    props[kind]?.(b, x, baseY, z, big, side);
  });
  // One big sweet at the road edge on every platform, so the close view is
  // always full of candy: donuts and gummy bears, or cloud puffs and citrus.
  if (dreamStyle === 'candy') {
    if (Math.random() < 0.85) {
      propDonut(b, side * (inner + rand(0.9, 1.7)), baseY, z0 + len * rand(0.25, 0.75), rand(1.35, 1.75));
    }
    if (Math.random() < 0.85) {
      propBear(b, side * (inner + rand(1.2, 2.2)), baseY, z0 + len * rand(0.3, 0.8), rand(1.0, 1.3), pick(D.gummies), false);
    }
  } else {
    if (Math.random() < 0.75) {
      propCitrus(b, side * (inner + rand(1.0, 1.8)), baseY + 0.2, z0 + len * rand(0.3, 0.7), rand(1.3, 1.75));
    }
    if (Math.random() < 0.85) {
      propCloudPuff(b, side * (inner + rand(1.2, 2.2)), baseY, z0 + len * rand(0.2, 0.8), rand(0.75, 1.1), D.cloudWhite);
    }
  }
}

/** A candy skyscraper: a tall frosted tower with a glossy cap, like the city blocks in Candy City. */
function propCandySkyscraper(b, x, y, z, s) {
  const P = localProp(b, x, y, z, s);
  const h = 3.4;
  P(G.box, D.frosting, 0, h / 2, 0, 1.0, h, 1.0);
  P(G.box, D.cloudWhite, 0, h + 0.12, 0, 1.25, 0.24, 1.25);
  for (let i = 1; i < 4; i++) {
    P(G.box, D.lolliBlue, 0, (h * i) / 4, 0, 1.02, 0.14, 1.02);
  }
}

const props = {
  skyscraper: (b, x, y, z, s) => propCandySkyscraper(b, x, y, z, s * 1.1),
  burger: (b, x, y, z, s) => propBurger(b, x, y, z, s * 1.45),
  fries: (b, x, y, z, s) => propFries(b, x, y, z, s * 1.45),
  hotdog: (b, x, y, z, s) => propHotdog(b, x, y, z, s * 1.35),
  pretzel: (b, x, y, z, s) => propPretzel(b, x, y, z, s * 1.7),
  cup: (b, x, y, z, s) => propCup(b, x, y, z, s * 1.35),
  bear: (b, x, y, z, s) => propBear(b, x, y, z, s * 1.05, D.plush, true),
  gummy: (b, x, y, z, s) => propBear(b, x, y, z, s * 0.95, pick(D.gummies), false),
  chocobear: (b, x, y, z, s) => propBear(b, x, y, z, s * 0.85, D.choco, false),
  nest: (b, x, y, z, s) => propNest(b, x, y, z, s * 1.2, Math.random() < 0.55 ? 'chick' : 'hen'),
  house: (b, x, y, z, s) => propCandyHouse(b, x, y, z, s),
  cone: (b, x, y, z, s) => propIceCreamTower(b, x, y, z, s * 0.95),
  crystal: (b, x, y, z, s) => propCrystals(b, x, y, z, s * 1.25),
  egg: (b, x, y, z, s) => propEgg(b, x, y, z, s * 1.25),
  donut: (b, x, y, z, s) => propDonut(b, x, y, z, s * 1.2),
  sprinkletree: (b, x, y, z, s) => propSprinkleTree(b, x, y, z, s * 1.05),
  lollipop: (b, x, y, z, s) => propLollipop(b, x, y, z, s * 1.12),
  citrus: (b, x, y, z, s) => propCitrus(b, x, y, z, s * 1.15),
  marshmallow: (b, x, y, z, s) => propMarshmallow(b, x, y, z, s * 1.25),
  starcandy: (b, x, y, z, s) => propStarCandy(b, x, y, z, s * 1.1),
  cloudpuff: (b, x, y, z, s) => propCloudPuff(b, x, y, z, s * 1.1, Math.random() < 0.5 ? D.cloudWhite : D.cloudPink),
  cloudcastle: (b, x, y, z, s) => propCloudCastle(b, x, y, z, s * 1.05),
};

function addHill(b, x, z, s) {
  const baseY = 0.4;
  b.add(G.sph, D.hill, x, baseY + 2.2 * s, z, 8.2 * s, 6.4 * s, 7.4 * s);
  b.add(G.sph, D.hillCap, x, baseY + 6.2 * s, z, 5.4 * s, 3.6 * s, 5.2 * s);
  for (let i = 0; i < 4; i += 1) {
    const dz = rand(-3.2, 3.2) * s;
    const dlen = rand(1.1, 2.2) * s;
    b.add(G.sph, D.hill, x + rand(-0.5, 0.5) * s, baseY + 4.6 * s - dlen * 0.3, z + dz, 0.8 * s, dlen, 0.8 * s);
  }
}

/**
 * Dress one straight piece with pink frosting platforms, sweets, cotton-candy
 * trees and icing hills. Everything merges into a few meshes.
 */
/* ── The Finishing Touches: themed platforms, props and backdrops ── */

/** One themed platform beside the road: crystal rock, soda stream, tea deck,
 *  frosting cookie, arcade floor or snow bank. */
function addStagePlatform(b, side, z0, len, style) {
  const m = SM;
  const inner = DREAM_ROAD_HALF + 0.26;
  const width = 5.8;
  const cx = side * (inner + width / 2);
  const topY = 1.0;
  const cz = z0 + len / 2;
  const rimX = side * (inner + 0.03);
  if (style === 'crystal') {
    b.add(G.box, m.rock, cx, topY / 2, cz, width, topY, len);
    b.add(G.box, D.frostingLight, cx, topY + 0.05, cz, width + 0.1, 0.15, len + 0.14);
    b.add(G.cyl, m.neonCyan, rimX, topY + 0.05, cz, 0.11, len + 0.16, 0.11, Math.PI / 2);
    for (let z = z0 + rand(0.8, 2); z < z0 + len - 0.6; z += rand(2.4, 3.8)) {
      b.add(G.octa, pick(D.crystal), side * (inner + rand(0.6, 1.5)), topY + rand(0.35, 0.7), z, 0.26, rand(0.5, 1.0), 0.26, rand(-0.2, 0.2), rand(0, 3), side * rand(-0.2, 0.2));
      if (Math.random() < 0.5) {
        b.add(G.octa, pick(D.crystal), side * (inner + rand(2.4, 4.9)), topY + 0.5, z + rand(-1, 1), 0.22, rand(0.45, 0.8), 0.22, rand(-0.2, 0.2), rand(0, 3), rand(-0.2, 0.2));
      }
    }
  } else if (style === 'volcano') {
    b.add(G.box, m.rockWarm, cx, topY / 2, cz, width, topY, len);
    b.add(G.box, m.wafer, cx, topY + 0.05, cz, width + 0.1, 0.15, len + 0.14);
    b.add(G.box, m.pinkGlow, side * (inner + 0.6), topY + 0.14, cz, 0.46, 0.08, len - 0.5);
    b.add(G.box, m.pinkGlow, side * (inner + width - 0.55), topY + 0.14, cz, 0.36, 0.07, len - 0.8);
    for (let z = z0 + rand(0.5, 1.5); z < z0 + len - 0.4; z += rand(1.6, 2.6)) {
      const r = rand(0.14, 0.3);
      b.add(G.sph, Math.random() < 0.5 ? m.snow : m.pinkGlow, side * (inner + 0.6 + rand(-0.2, 0.2)), topY + 0.2, z, r, r, r);
      if (Math.random() < 0.55) b.add(G.sph, m.pinkGlow, side * (inner + rand(1.6, 4.8)), topY + rand(0.18, 0.4), z + rand(-0.5, 0.5), r * 1.2, r * 0.9, r * 1.2);
    }
  } else if (style === 'boba') {
    b.add(G.box, D.trunkDark, cx, topY / 2, cz, width, topY, len);
    b.add(G.box, m.cup, cx, topY + 0.05, cz, width + 0.1, 0.15, len + 0.14);
    b.add(G.cyl, D.trunkDark, rimX, topY + 0.05, cz, 0.12, len + 0.16, 0.12, Math.PI / 2);
    for (let z = z0 + rand(0.6, 2); z < z0 + len - 0.5; z += rand(2.2, 3.6)) {
      const r = rand(0.15, 0.25);
      b.add(G.sph, m.pearl, side * (inner + rand(0.5, 1.0)), topY + 0.2, z, r, r * 0.9, r);
      if (Math.random() < 0.55) b.add(G.sph, m.pearl, side * (inner + rand(2.4, 4.7)), topY + rand(0.25, 0.4), z + rand(-0.8, 0.8), r * 1.15, r, r * 1.15);
    }
  } else if (style === 'waffle') {
    b.add(G.box, m.wafer, cx, topY / 2, cz, width, topY, len);
    b.add(G.box, m.pinkScoop, cx, topY + 0.05, cz, width + 0.1, 0.15, len + 0.14);
    b.add(G.cyl, m.icing, rimX, topY + 0.05, cz, 0.14, len + 0.16, 0.14, Math.PI / 2);
    for (let z = z0 + 0.5; z < z0 + len - 0.4; z += rand(1.4, 2.2)) {
      const dlen = rand(0.22, 0.55);
      b.add(G.sph, m.icing, side * (inner + 0.03), topY - 0.08 - dlen * 0.45, z, 0.14, dlen, 0.24);
      if (Math.random() < 0.6) b.add(G.box, pick(D.sprinkle), side * (inner + rand(0.8, 4.8)), topY + 0.17, z + rand(-0.5, 0.5), 0.12, 0.08, 0.34, 0, rand(0, 3), 0);
    }
  } else if (style === 'neon') {
    b.add(G.box, m.arcadeBody, cx, topY / 2, cz, width, topY, len);
    b.add(G.box, m.pad, cx, topY + 0.05, cz, width + 0.1, 0.15, len + 0.14);
    b.add(G.box, m.neonCyan, rimX, topY + 0.08, cz, 0.12, 0.1, len + 0.16);
    b.add(G.box, m.neonPink, side * (inner + width - 0.08), topY + 0.08, cz, 0.12, 0.1, len + 0.14);
    for (let z = z0 + rand(0.8, 2); z < z0 + len - 0.6; z += rand(2.6, 4)) {
      b.add(G.box, Math.random() < 0.5 ? m.neonCyan : m.gold, cx, topY + 0.14, z, width - 1.4, 0.05, 0.18);
    }
  } else if (style === 'winter') {
    b.add(G.box, D.frosting, cx, topY / 2, cz, width, topY, len);
    b.add(G.box, m.snow, cx, topY + 0.05, cz, width + 0.1, 0.15, len + 0.14);
    for (let z = z0 + rand(0.4, 1.2); z < z0 + len - 0.3; z += rand(1.4, 2.2)) {
      const r = rand(0.26, 0.5);
      b.add(G.sph, m.snow, side * (inner + 0.35), topY + 0.05, z, r * 0.9, r * 0.7, r * 1.4);
      if (Math.random() < 0.4) b.add(G.octa, m.ice, side * (inner + rand(1.2, 4.8)), topY + 0.45, z + rand(-0.5, 0.5), 0.22, 0.55, 0.22, rand(-0.15, 0.15), rand(0, 3), rand(-0.15, 0.15));
    }
  }
}

/** Themed props that sit on the stage platforms. */
function addStagePlatformProps(b, side, z0, len, style, idx, pieceIndex) {
  const m = SM;
  const inner = DREAM_ROAD_HALF + 0.26;
  const baseY = 1.12;
  const count = Math.max(2, Math.round(len / 5.4));
  for (let i = 0; i < count; i += 1) {
    const z = z0 + 1.3 + ((len - 2.6) / count) * (i + 0.5) + rand(-0.35, 0.35);
    const far = i % 2 === 0;
    const x = side * (inner + (far ? rand(3.1, 4.6) : rand(1.2, 2.0)));
    const variant = (idx + i + pieceIndex) % 3;
    const put = (geo, mat, px, py, pz, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
      b.add(geo, mat, x + px, baseY + py, z + pz, sx, sy, sz, rx, ry, rz);
    if (style === 'crystal') {
      if (variant === 0) {
        put(G.box, m.rock, 0, 0.22, 0, 1.5, 0.44, 1.3);
        put(G.octa, D.crystal[(idx + pieceIndex) % 3], 0, 1.05, 0, 0.42, 1.0, 0.42, 0.08, rand(0, 3), 0.06);
        put(G.octa, D.crystal[(idx + pieceIndex + 1) % 3], 0.45, 0.78, 0.15, 0.24, 0.6, 0.24, -0.1, rand(0, 3), -0.3);
        put(G.octa, D.crystal[(idx + pieceIndex + 2) % 3], -0.4, 0.7, -0.1, 0.22, 0.52, 0.22, 0.12, rand(0, 3), 0.28);
        put(G.octa, m.gold, 0.1, 0.5, 0.55, 0.14, 0.2, 0.14);
      } else if (variant === 1) {
        const n = 2 + (i % 2);
        for (let k = 0; k < n; k += 1) {
          const h = rand(1.0, 2.1) * (k === 0 ? 1.15 : 0.66);
          put(G.octa, D.crystal[(k + idx + pieceIndex) % 3], rand(-0.5, 0.5), h * 0.5, rand(-0.35, 0.35), rand(0.26, 0.42), h * 0.55, rand(0.26, 0.42), rand(-0.22, 0.22), rand(0, 3), rand(-0.22, 0.22));
        }
      } else {
        put(G.cyl, m.rock, 0, 0.12, 0, 1.0, 0.24, 1.0);
        put(G.octa, D.crystal[(idx + 1) % 3], 0, 0.85, 0, 0.55, 0.9, 0.55, 0, rand(0, 3), 0);
        put(G.octa, m.gold, 0.55, 0.35, 0.4, 0.2, 0.28, 0.2);
      }
    } else if (style === 'volcano') {
      if (variant === 0) {
        put(G.cup, D.cup, 0, 0.66, 0, 1.25, 1.25, 1.25);
        put(G.cyl, D.cupLid, 0, 1.46, 0, 0.54, 0.1, 0.54);
        put(G.cyl, D.straw, 0.12, 2.0, 0, 0.07, 1.0, 0.07, 0, 0, -0.18);
        put(G.sph, D.cupLid, 0.02, 0.9, 0.44, 0.2, 0.27, 0.05);
      } else if (variant === 1) {
        put(G.cone, m.wafer, 0, 0.9, 0, 1.15, 1.8, 1.15);
        put(G.cyl, m.pinkGlow, 0, 1.78, 0, 0.5, 0.2, 0.5);
        put(G.sph, m.pinkGlow, -0.42, 1.42, 0.38, 0.22, 0.5, 0.22);
        put(G.sph, m.pinkGlow, 0.36, 1.25, 0.42, 0.18, 0.42, 0.18);
        put(G.sph, m.snow, 0.16, 2.12, 0, 0.24, 0.24, 0.24);
        put(G.sph, m.snow, -0.22, 2.28, 0, 0.16, 0.16, 0.16);
      } else {
        put(G.sph, m.pinkScoop, 0, 0.42, 0, 0.5, 0.5, 0.5);
        put(G.sph, m.neonCyan, 0.56, 0.33, 0.15, 0.34, 0.34, 0.34);
        put(G.sph, m.gold, -0.32, 0.32, 0.42, 0.3, 0.3, 0.3);
        put(G.sph, D.cup, 0.1, 0.3, -0.5, 0.28, 0.28, 0.28);
      }
    } else if (style === 'boba') {
      if (variant === 0) {
        put(G.cyl, m.cup, 0, 0.78, 0, 0.58, 1.56, 0.58);
        put(G.cyl, m.creamScoop, 0, 1.62, 0, 0.62, 0.14, 0.62);
        put(G.cyl, m.straw, 0.15, 2.3, 0, 0.075, 1.2, 0.075, 0, 0, -0.2);
        for (const [px, py, pz] of [[-0.3, 0.24, 0.4], [0.02, 0.2, 0.52], [0.32, 0.24, 0.42], [-0.1, 0.52, 0.44]]) put(G.sph, m.pearl, px, py, pz, 0.17, 0.17, 0.12);
      } else if (variant === 1) {
        put(G.cyl, D.trunkDark, 0, 1.6, 0, 0.1, 3.2, 0.1);
        put(G.box, D.trunkDark, 0, 3.2, 0, 1.15, 0.1, 0.1);
        put(G.sph, (idx + i) % 2 ? m.lantern : m.lanternRed, 0.45, 2.95, 0, 0.36, 0.44, 0.36);
        put(G.box, D.trunkDark, 0.45, 3.3, 0, 0.2, 0.07, 0.2);
      } else {
        put(G.box, D.trunkDark, 0, 0.38, 0, 0.92, 0.76, 0.82, 0, 0.18, 0);
        put(G.box, m.wafer, 0, 0.36, 0.12, 0.8, 0.7, 0.78, 0, 0.36, 0);
        put(G.box, D.trunkDark, 0.5, 0.3, -0.18, 0.62, 0.6, 0.58, 0, -0.25, 0);
      }
    } else if (style === 'waffle') {
      if (variant === 0) {
        put(G.cone, m.wafer, 0, 1.05, 0, 0.62, 2.1, 0.62);
        put(G.sph, m.pinkScoop, 0, 2.2, 0, 0.68, 0.55, 0.68);
        put(G.sph, m.creamScoop, 0.12, 2.78, 0.1, 0.46, 0.4, 0.46);
        put(G.sph, m.cherry, 0.14, 3.26, 0.1, 0.2, 0.2, 0.2);
        put(G.cyl, m.stem, 0.14, 3.52, 0.1, 0.035, 0.3, 0.035);
        for (let k = 0; k < 3; k += 1) put(G.box, pick(D.sprinkle), rand(-0.4, 0.4), 2.42 + rand(0, 0.3), rand(0.1, 0.5), 0.07, 0.07, 0.22, rand(-1, 1), rand(0, 3), rand(-1, 1));
      } else if (variant === 1) {
        put(G.torus, D.bun, 0, 0.52, 0, 0.62, 0.6, 0.82);
        put(G.torus, m.pinkScoop, 0, 0.57, 0.01, 0.6, 0.58, 0.74);
        put(G.torus, D.bun, 0.16, 1.05, -0.1, 0.5, 0.48, 0.68);
        put(G.torus, m.creamScoop, 0.16, 1.1, -0.09, 0.48, 0.46, 0.62);
        for (let k = 0; k < 4; k += 1) put(G.box, pick(D.sprinkle), 0.16 + rand(-0.3, 0.3), 1.2, 0.2, 0.07, 0.05, 0.2, 0.4, rand(0, 3), 0);
      } else {
        put(G.cup, m.creamScoop, 0, 0.5, 0, 1.15, 0.85, 1.15);
        put(G.sph, m.pinkScoop, 0, 1.12, 0, 0.62, 0.5, 0.62);
        put(G.sph, m.chocScoop, 0.42, 1.05, 0.1, 0.4, 0.34, 0.4);
        put(G.sph, m.cherry, 0, 1.62, 0, 0.18, 0.18, 0.18);
      }
    } else if (style === 'neon') {
      if (variant === 0) {
        put(G.box, m.arcadeBody, 0, 1.18, 0, 1.15, 2.3, 0.85);
        put(G.box, m.screen, 0, 1.52, 0.44, 0.78, 0.5, 0.06);
        put(G.box, (idx + i) % 2 ? m.neonPink : m.neonCyan, 0, 1.98, 0.44, 0.86, 0.14, 0.06);
        put(G.box, m.neonPink, 0, 2.4, 0, 1.28, 0.16, 0.94);
        put(G.box, m.pad, 0, 0.96, 0.45, 0.84, 0.12, 0.26);
        put(G.cyl, m.neonCyan, 0.12, 0.8, 0.46, 0.15, 0.14, 0.15, Math.PI / 2);
      } else if (variant === 1) {
        put(G.cyl, m.arcadeBody, 0, 0.25, 0, 0.44, 0.5, 0.44);
        put(G.cyl, m.icing, 0, 1.55, 0, 0.16, 2.1, 0.16);
        for (let k = 0; k < 5; k += 1) {
          put(G.torus, [m.neonPink, m.neonCyan, m.gold][k % 3], 0, 0.55 + k * 0.4, 0, 0.48 - k * 0.05, 0.48 - k * 0.05, 0.32, Math.PI / 2, 0, k * 0.25);
        }
        put(G.sph, m.neonPink, 0, 2.75, 0, 0.22, 0.22, 0.22);
      } else {
        put(G.box, m.arcadeBody, 0, 1.3, 0, 0.3, 2.6, 0.3);
        put(G.box, m.arcadeBody, 0, 2.8, 0, 1.15, 0.3, 0.3);
        put(G.torus, (idx + i) % 2 ? m.neonCyan : m.neonPink, 0, 2.45, 0.05, 0.62, 0.62, 0.4);
        put(G.octa, m.gold, 0, 2.45, 0.18, 0.22, 0.28, 0.16);
      }
    } else if (style === 'winter') {
      if (variant === 0) {
        put(G.cyl, D.trunkDark, 0, 0.4, 0, 0.16, 0.8, 0.16);
        put(G.cone, m.green, 0, 1.15, 0, 0.92, 1.5, 0.92);
        put(G.cone, m.snow, 0, 1.55, 0, 0.66, 0.72, 0.66);
        put(G.cone, m.green, 0, 1.85, 0, 0.7, 1.25, 0.7);
        put(G.cone, m.snow, 0, 2.18, 0, 0.5, 0.62, 0.5);
        put(G.cone, m.green, 0, 2.45, 0, 0.48, 1.05, 0.48);
        put(G.cone, m.snow, 0, 2.72, 0, 0.34, 0.52, 0.34);
      } else if (variant === 1) {
        put(G.sph, m.snow, 0, 0.42, 0, 0.52, 0.46, 0.52);
        put(G.sph, m.snow, 0, 0.98, 0, 0.38, 0.36, 0.38);
        put(G.sph, m.snow, 0, 1.42, 0, 0.28, 0.27, 0.28);
        put(G.cone, m.carrot, 0, 1.42, 0.32, 0.07, 0.28, 0.07, Math.PI / 2);
        put(G.sph, m.pearl, -0.1, 1.49, 0.24, 0.035, 0.04, 0.03);
        put(G.sph, m.pearl, 0.1, 1.49, 0.24, 0.035, 0.04, 0.03);
        put(G.box, m.red, 0, 1.2, 0.08, 0.56, 0.12, 0.34);
        put(G.box, m.red, 0.22, 1.02, 0.28, 0.12, 0.36, 0.08, 0, 0, 0.15);
      } else {
        put(G.box, m.red, 0, 0.4, 0, 0.72, 0.72, 0.72, 0, 0.15, 0);
        put(G.box, m.gold, 0, 0.77, 0, 0.12, 0.06, 0.76, 0, 0.15, 0);
        put(G.box, m.gold, 0, 0.42, 0, 0.76, 0.76, 0.12, 0, 0.15, 0);
        put(G.box, m.green, 0.6, 0.3, 0.15, 0.5, 0.55, 0.5, 0, -0.2, 0);
        put(G.box, m.icing, 0.6, 0.59, 0.15, 0.08, 0.05, 0.54, 0, -0.2, 0);
      }
    }
  }
}

/** Tall themed scenery behind the platforms, to replace the candy trees and hills. */
function addStageBackdrop(b, side, style, ROAD) {
  const m = SM;
  const z0 = -TEMPLATE_LEN / 2;
  if (style === 'crystal') {
    for (let z = z0 + rand(4, 10); z < TEMPLATE_LEN / 2 + 6; z += rand(13, 19)) {
      const x = side * (ROAD + rand(13, 17));
      b.add(G.box, m.rock, x, 0.6, z, rand(5, 7), rand(1.2, 2.4), rand(4, 6));
      for (let i = 0; i < 3; i += 1) {
        const h = rand(6, 12) * (i === 0 ? 1 : 0.6);
        b.add(G.octa, D.crystal[i % 3], x + rand(-1.8, 1.8), 1.2 + h * 0.45, z + rand(-1.4, 1.4), rand(1.1, 1.8), h * 0.55, rand(1.1, 1.8), rand(-0.24, 0.24), rand(0, 3), rand(-0.24, 0.24));
      }
    }
  } else if (style === 'volcano') {
    for (let z = z0 + rand(4, 10); z < TEMPLATE_LEN / 2 + 6; z += rand(12, 17)) {
      const x = side * (ROAD + rand(14, 18));
      const h = rand(7, 12);
      b.add(G.cone, m.rockWarm, x, h * 0.5, z, rand(4, 6), h, rand(4, 6));
      b.add(G.cyl, m.pinkGlow, x, h + 0.1, z, rand(1.8, 2.4), 0.6, rand(1.8, 2.4));
      for (let i = 0; i < 4; i += 1) b.add(G.sph, i % 2 ? m.pinkScoop : D.cloudWhite, x + rand(-2.6, 2.6), h + rand(1.2, 4.2), z + rand(-1.6, 1.6), rand(0.5, 0.9));
    }
  } else if (style === 'waffle') {
    for (let z = z0 + rand(3, 9); z < TEMPLATE_LEN / 2 + 4; z += rand(13, 19)) {
      const x = side * (ROAD + rand(14, 20));
      const y = rand(4.5, 8.5);
      for (let i = 0; i < 4; i += 1) b.add(G.sph, i % 2 ? D.cloudWhite : D.cloudPink, x + rand(-3.2, 3.2), y + rand(-0.7, 0.9), z + rand(-2, 2), rand(1.8, 3.2), rand(1.3, 2.2), rand(1.8, 3));
    }
  } else if (style === 'neon') {
    for (let z = z0 + rand(3, 9); z < TEMPLATE_LEN / 2 + 4; z += rand(11, 16)) {
      const x = side * (ROAD + rand(9.5, 13));
      const h = rand(8, 13);
      b.add(G.box, m.arcadeBody, x, h * 0.5, z, rand(1.4, 2.2), h, rand(1.4, 2.2));
      const strip = Math.random() < 0.5 ? m.neonCyan : m.neonPink;
      b.add(G.box, strip, x - side * 0.85, h * 0.5, z + 0.4, 0.24, h * 0.9, 0.24);
      b.add(G.box, m.gold, x, h + 0.3, z, 1.8, 0.22, 1.8);
      b.add(G.torus, strip, x, h + 1.7, z, 0.9, 0.9, 0.5, Math.PI / 2, 0, 0);
    }
  } else if (style === 'winter') {
    for (let z = z0 + rand(3, 9); z < TEMPLATE_LEN / 2 + 4; z += rand(13, 19)) {
      const x = side * (ROAD + rand(12.5, 15.5));
      const s = rand(1.0, 1.4);
      b.add(G.cyl, D.trunkDark, x, 0.8 * s, z, 0.28 * s, 1.6 * s, 0.28 * s);
      b.add(G.cone, m.green, x, 1.6 + 1.15 * s, z, 1.5 * s, 1.5 * s, 1.5 * s);
      b.add(G.cone, m.snow, x, 1.6 + 1.15 * s + 0.4 * s, z, 1.06 * s, 0.72 * s, 1.06 * s);
      b.add(G.cone, m.green, x, 1.6 + 1.95 * s, z, 1.12 * s, 1.25 * s, 1.12 * s);
      b.add(G.cone, m.snow, x, 1.6 + 1.95 * s + 0.38 * s, z, 0.78 * s, 0.62 * s, 0.78 * s);
      b.add(G.cone, m.green, x, 1.6 + 2.65 * s, z, 0.78 * s, 1.05 * s, 0.78 * s);
      b.add(G.cone, m.snow, x, 1.6 + 2.65 * s + 0.33 * s, z, 0.52 * s, 0.52 * s, 0.52 * s);
      b.add(G.sph, m.snow, x + side * 1.8 * s, 0.5, z + 1.4 * s, 1.6 * s, 0.8 * s, 1.4 * s);
    }
  }
}

/** Add the themed landmark pieces of The Finishing Touches on one side. */
function addStageLandmarks(b, side, style, ROAD) {
  const m = SM;
  const z0 = -TEMPLATE_LEN / 2;
  if (style === 'crystal') {
    for (let z = z0 + rand(2, 6); z < TEMPLATE_LEN / 2 + 4; z += rand(10, 15)) {
      const x = side * (ROAD + rand(6.8, 10.5));
      b.add(G.box, m.rock, x, 0.5, z, 5.6, 1.0, 4.6);
      const n = 2 + ((Math.random() * 2) | 0);
      for (let i = 0; i < n; i += 1) {
        const mat = D.crystal[i % D.crystal.length];
        const h = rand(4.6, 9.6) * (i === 0 ? 1 : 0.62);
        b.add(G.octa, mat, x + rand(-1.6, 1.6), 1.2 + h * 0.45, z + rand(-1.2, 1.2), rand(0.9, 1.5), h * 0.55, rand(0.9, 1.5), rand(-0.22, 0.22), rand(0, 3), rand(-0.22, 0.22));
      }
      b.add(G.octa, m.gold, x, 1.4, z + 0.4, 0.4, 0.55, 0.4);
    }
  } else if (style === 'volcano') {
    for (let z = z0 + rand(2, 8); z < TEMPLATE_LEN / 2 + 6; z += rand(12, 17)) {
      const x = side * (ROAD + rand(8.5, 12.5));
      const h = rand(5.5, 9);
      b.add(G.cyl, m.rockWarm, x, 0.35, z, 3.8, 0.7, 3.8);
      b.add(G.cone, m.wafer, x, 0.4 + h * 0.5, z, rand(3.0, 4.2), h, rand(3.0, 4.2));
      b.add(G.cyl, m.pinkGlow, x, 0.4 + h + 0.1, z, 2.1, 0.6, 2.1);
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * Math.PI * 2;
        b.add(G.sph, m.pinkGlow, x + Math.cos(a) * 2.0, 0.4 + h - rand(0.6, 1.8), z + Math.sin(a) * 2.0, 0.7, 1.3, 0.7);
      }
      for (let i = 0; i < 3; i += 1) {
        const a = -0.5 + i * 0.5;
        b.add(G.sph, m.pinkGlow, x + Math.sin(a) * 1.8, 0.4 + h * rand(0.35, 0.8), z + Math.cos(a) * 2.4, 0.42, rand(0.5, 0.95), 0.42);
      }
      // Pink and white soda foam bubbling out of the crater.
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const yy = 0.4 + h + 0.9 + (i % 3) * 0.65;
        const rr = rand(0.45, 0.8) * (i === 0 ? 1.3 : 1);
        b.add(G.sph, i % 2 ? D.cloudWhite : m.pinkScoop, x + Math.cos(a) * rand(0.4, 1.4), yy, z + Math.sin(a) * rand(0.4, 1.4), rr, rr * 0.9, rr);
      }
    }
  } else if (style === 'boba') {
    for (let z = z0 + rand(3, 8); z < TEMPLATE_LEN / 2 + 4; z += rand(13, 18)) {
      const x = side * (ROAD + rand(8.8, 12));
      const k = rand(0.62, 0.74);
      b.add(G.cyl, m.cup, x, 2.9 * k, z, 2.6 * k, 5.4 * k, 2.6 * k);
      b.add(G.cyl, m.creamScoop, x, 5.7 * k, z, 2.85 * k, 0.45 * k, 2.85 * k);
      b.add(G.cyl, m.straw, x + 0.45 * k, 7.5 * k, z, 0.34 * k, 3.6 * k, 0.34 * k, 0, 0, -0.22);
      for (let i = 0; i < 7; i += 1) {
        const a = -0.9 + i * 0.3;
        b.add(G.sph, m.pearl, x + Math.sin(a) * 2.5 * k, 0.45 + (i % 2) * 0.5, z + Math.cos(a) * 2.5 * k, 0.5 * k);
      }
      b.add(G.sph, m.lantern, x - side * 3.2, 6.6 * k + 0.8, z, 0.72, 0.9, 0.72);
    }
    for (let z = z0 + rand(2, 7); z < TEMPLATE_LEN / 2 - 2; z += rand(6, 9)) {
      const x = side * (ROAD + rand(7.0, 8.2));
      b.add(G.cyl, D.trunkDark, x, 1.9, z, 0.12, 1.8, 0.12);
      b.add(G.sph, Math.random() < 0.5 ? m.lantern : m.lanternRed, x, 3.0, z, 0.48, 0.58, 0.48);
      b.add(G.box, D.trunkDark, x, 3.55, z, 0.24, 0.08, 0.24);
    }
  } else if (style === 'waffle') {
    for (let z = z0 + rand(3, 9); z < TEMPLATE_LEN / 2 + 6; z += rand(13, 18)) {
      const x = side * (ROAD + rand(8, 12));
      const h = rand(5.2, 8);
      b.add(G.cone, m.wafer, x, h * 0.5, z, 2.4, h, 2.4);
      b.add(G.sph, Math.random() < 0.5 ? m.pinkScoop : m.creamScoop, x - 0.7, h + 0.4, z, 1.9, 1.5, 1.9);
      b.add(G.sph, Math.random() < 0.5 ? m.creamScoop : m.chocScoop, x + 0.9, h + 0.9, z + 0.3, 1.7, 1.4, 1.7);
      b.add(G.sph, m.cherry, x + 0.1, h + 2.5, z, 0.55);
      b.add(G.cyl, m.stem, x + 0.15, h + 3.15, z, 0.08, 0.8, 0.08);
      for (let i = 0; i < 5; i += 1) {
        b.add(G.box, pick(D.sprinkle), x + rand(-1.5, 1.5), h + 1.5 + rand(-0.3, 0.5), z + rand(-1.2, 1.2), 0.14, 0.14, 0.42, rand(-1, 1), rand(0, 3), rand(-1, 1));
      }
      const bx = x + side * rand(2, 4.5), by = h + rand(5, 9);
      b.add(G.sph, Math.random() < 0.5 ? m.cherry : m.pinkScoop, bx, by, z, 1.0, 1.2, 1.0);
      b.add(G.box, D.white, bx, by - 1.8, z, 0.04, 2.8, 0.04);
    }
  } else if (style === 'neon') {
    for (let z = z0 + rand(4, 10); z < TEMPLATE_LEN / 2 + 4; z += rand(14, 19)) {
      const x = side * (ROAD + rand(9, 12.5));
      if (Math.random() < 0.55) {
        const strip = Math.random() < 0.5 ? m.neonCyan : m.neonPink;
        b.add(G.torus, strip, x, 4.8, z, 4.0, 4.0, 4.0, 0, Math.PI / 2, 0);
        b.add(G.octa, m.gold, x, 8.8, z, 0.5, 0.7, 0.5);
      } else {
        // A big neon billboard beside the road.
        b.add(G.box, m.arcadeBody, x, 5.4, z, 5.4, 3.2, 0.5);
        b.add(G.box, m.pad, x, 5.4, z + 0.3, 4.5, 2.3, 0.08);
        for (let i = 0; i < 3; i += 1) {
          b.add(G.box, i % 2 ? m.neonPink : m.neonCyan, x - 1.2 + i * 1.2, 5.8 - i * 0.5, z + 0.36, 0.7, 0.3, 0.05);
        }
        b.add(G.box, m.gold, x + 1.2, 4.7, z + 0.36, 0.9, 0.25, 0.05);
        b.add(G.box, m.neonCyan, x, 7.15, z + 0.34, 5.0, 0.18, 0.1);
        b.add(G.box, m.neonPink, x, 3.65, z + 0.34, 5.0, 0.18, 0.1);
        b.add(G.box, m.neonPink, x - 2.4, 5.4, z + 0.34, 0.18, 3.0, 0.1);
        b.add(G.box, m.neonCyan, x + 2.4, 5.4, z + 0.34, 0.18, 3.0, 0.1);
        b.add(G.box, m.arcadeBody, x, 1.8, z, 0.6, 3.6, 0.6);
      }
    }
  } else if (style === 'winter') {
    for (let z = z0 + rand(3, 9); z < TEMPLATE_LEN / 2 + 4; z += rand(13, 18)) {
      const x = side * (ROAD + rand(8.5, 12));
      b.add(G.box, m.ginger, x, 1.6, z, 3.6, 3.2, 3.2);
      b.add(G.cone, m.icing, x, 4.4, z, 2.9, 1.9, 2.9);
      b.add(G.box, m.red, x, 1.0, z + 1.62, 0.85, 1.7, 0.08);
      b.add(G.box, m.window, x - 1.0, 2.1, z + 1.62, 0.55, 0.6, 0.06);
      b.add(G.box, m.window, x + 1.0, 2.1, z + 1.62, 0.55, 0.6, 0.06);
      for (const sx of [-1, 1]) {
        b.add(G.cyl, m.red, x + sx * 1.75, 1.6, z - 1.5, 0.27, 3.2, 0.27);
        b.add(G.cyl, m.snow, x + sx * 1.75, 1.6, z - 1.5, 0.29, 0.38, 0.29);
      }
      for (let i = 0; i < 5; i += 1) {
        b.add(G.sph, [m.red, m.green, m.gold][i % 3], x - 1.6 + i * 0.8, 3.5, z + 1.62, 0.18);
      }
      b.add(G.sph, m.snow, x + side * 2.4, 0.6, z + 0.5, 1.6, 0.7, 1.5);
    }
  }
  // Soft snow or rock skirt under everything on the custom levels.
  b.add(G.box, style === 'crystal' ? m.rock : style === 'winter' ? m.snow : style === 'neon' ? m.arcadeBody : style === 'boba' ? m.rockWarm : style === 'volcano' ? m.rockWarm : m.wafer,
    side * (ROAD + 16), 0.1, 0, 14, 0.4, TEMPLATE_LEN, 0, 0, 0);
}

const TEMPLATE_LEN = 36;
const dreamTemplates = new Map();

function buildTemplate(pieceIndex, style) {
  applyDreamStyle(style);
  if (dreamStyle === 'metro' || dreamStyle === 'critter' || dreamStyle === 'sky') return buildMetroTemplate(TEMPLATE_LEN, DREAM_ROAD_HALF, pieceIndex, dreamStyle);
  const b = new Builder();
  // Painted levels: the painting is the scenery, so no props are built.
  if (paintedScenery) return b.finishGroup();
  const ROAD = DREAM_ROAD_HALF;
  if (STAGE_STYLES[dreamStyle]) {
    // The Finishing Touches stages use their own themed platforms, props and
    // backdrop instead of the candy-land houses, fruit wheels and lollipops.
    // A painted level skips all of it: the painting provides the scenery.
    if (paintedScenery) return b.finishGroup();
    for (const side of [-1, 1]) {
      let z = -TEMPLATE_LEN / 2 + 0.6;
      let blockIndex = 0;
      while (z < TEMPLATE_LEN / 2 - 6.5) {
        let blockLen = rand(12.5, 16.5);
        if (z + blockLen > TEMPLATE_LEN / 2 - 2.5) blockLen = TEMPLATE_LEN / 2 - 0.8 - z;
        if (blockLen < 7.5) break;
        addStagePlatform(b, side, z, blockLen, dreamStyle);
        addStagePlatformProps(b, side, z, blockLen, dreamStyle, blockIndex, pieceIndex);
        blockIndex += 1;
        z += blockLen + 1.5;
      }
      addStageLandmarks(b, side, dreamStyle, ROAD);
      addStageBackdrop(b, side, dreamStyle, ROAD);
    }
    return b.finishGroup();
  }
  let theme = (pieceIndex * 2) % (dreamStyle === 'cloud' ? CLOUD_THEMES.length : THEMES.length);
  for (const side of [-1, 1]) {
    let z = -TEMPLATE_LEN / 2 + 0.6;
    while (z < TEMPLATE_LEN / 2 - 6.5) {
      let blockLen = rand(12.5, 16.5);
      if (z + blockLen > TEMPLATE_LEN / 2 - 2.5) blockLen = TEMPLATE_LEN / 2 - 0.8 - z;
      if (blockLen < 7.5) break;
      addPlatform(b, side, z, blockLen);
      addPlatformProps(b, side, z, blockLen, theme);
      theme += 1;
      z += blockLen + 1.5;
    }
    // Cotton-candy trees stand in a row behind the platforms.
    for (let tz = -TEMPLATE_LEN / 2 + rand(2, 6); tz < TEMPLATE_LEN / 2; tz += rand(9, 13)) {
      const tx = side * (ROAD + 7.6 + rand(0.4, 3.4));
      if (Math.random() < 0.7) propCottonTree(b, tx, 0.4, tz, rand(0.86, 1.3), false);
      else propCottonTree(b, tx, 0.4, tz, rand(0.86, 1.22), true);
    }
    // Soft icing hills further back. They stay low, so the candy mountains
    // and cloud castles in front of them are never hidden.
    for (let hz = -TEMPLATE_LEN / 2 + rand(4, 20); hz < TEMPLATE_LEN / 2 + 12; hz += rand(24, 34)) {
      const hx = side * (ROAD + 22 + Math.random() * 12);
      addHill(b, hx, hz, rand(0.7, 1.15));
    }
    if (dreamStyle === 'candy') {
      // Giant waffle-cone mountains with ice-cream scoops: the landmark of the
      // candy land, close enough to read above the candy houses.
      for (let mz = -TEMPLATE_LEN / 2 + rand(4, 12); mz < TEMPLATE_LEN / 2 + 8; mz += rand(24, 32)) {
        const mx = side * (ROAD + 11.5 + rand(0, 4.5));
        const ice = pick([D.frostingLight, D.marshmallow, D.frosting, D.choco]);
        propWaffleMountain(b, mx, 0, mz, rand(0.8, 1.15), ice);
      }
      // Big swirl lollipops in the mid ground make the roadside read as candy.
      for (let lz = -TEMPLATE_LEN / 2 + rand(2, 9); lz < TEMPLATE_LEN / 2; lz += rand(16, 24)) {
        const lx = side * (ROAD + 10.2 + rand(0, 2.6));
        propLollipop(b, lx, 0.4, lz, rand(1.25, 1.9));
      }
      // Soft cloud puffs behind the platforms, like the reference sky line.
      for (let cz = -TEMPLATE_LEN / 2 + rand(2, 10); cz < TEMPLATE_LEN / 2; cz += rand(22, 32)) {
        propCloudPuff(b, side * (ROAD + 19 + rand(0, 7)), 6.5 + rand(0, 4), cz, rand(1.8, 2.8), Math.random() < 0.5 ? D.cloudWhite : D.cloudPink);
      }
    } else if (dreamStyle === 'cloud') {
      // Cloud style: big cloud boats with castles and giant fruit behind.
      for (let cz = -TEMPLATE_LEN / 2 + rand(4, 12); cz < TEMPLATE_LEN / 2 + 8; cz += rand(22, 30)) {
        const cx = side * (ROAD + 13 + rand(0, 7));
        propCloudPuff(b, cx - side * 4, 1.0, cz + 3, rand(2.2, 3.4), D.cloudPink);
        propCloudPuff(b, cx + side * 2.5, 0.8, cz - 4, rand(1.8, 2.6), D.cloudWhite);
        propCloudCastle(b, cx, 0.6, cz, rand(1.15, 1.6));
      }
      for (let fz = -TEMPLATE_LEN / 2 + rand(3, 10); fz < TEMPLATE_LEN / 2; fz += rand(13, 19)) {
        propCitrus(b, side * (ROAD + 9.8 + rand(0, 2.2)), 1.6 + rand(-0.2, 0.3), fz, rand(1.5, 2.1));
        propLollipop(b, side * (ROAD + 11 + rand(0, 2.5)), 0.2, fz + 5, rand(1.2, 1.8));
      }
      // Cloud banks rolling along the far edge of the platform.
      for (let cz = -TEMPLATE_LEN / 2 + rand(2, 8); cz < TEMPLATE_LEN / 2; cz += rand(9, 13)) {
        propCloudPuff(b, side * (ROAD + 12.5 + rand(0, 3)), 3.2 + rand(0, 1.6), cz, rand(1.8, 2.8), Math.random() < 0.5 ? D.cloudWhite : D.cloudPink);
      }
    }
  }
  // A big marshmallow or citrus slice peeks over the platform edges now and then.
  for (const side of [-1, 1]) {
    if (Math.random() < 0.6) {
      const mz = rand(-TEMPLATE_LEN / 2 + 4, TEMPLATE_LEN / 2 - 4);
      propMarshmallow(b, side * (ROAD + 2.2 + rand(0, 2)), 1.08, mz, rand(1.0, 1.5));
    }
    if (dreamStyle === 'cloud' && Math.random() < 0.7) {
      const cz = rand(-TEMPLATE_LEN / 2 + 4, TEMPLATE_LEN / 2 - 4);
      propCloudPuff(b, side * (ROAD + 8.2), 2.4, cz, rand(1.1, 1.7), D.cloudWhite);
    }
  }
  return b.finishGroup();
}

/**
 * Dress one straight piece with pink frosting platforms, sweets, cotton-candy
 * trees and icing hills. Six layouts per art style are built once and cloned,
 * giving long runs more visual variation without rebuilding expensive geometry.
 */
export function decorateDreamPiece(scenery, pieceLen, pieceIndex = 0, style = 'candy') {
  applyDreamStyle(style);
  const key = `${style}:${pieceIndex % 6}:${paintedScenery ? 'p' : 'd'}`;
  let template = dreamTemplates.get(key);
  if (!template) {
    template = buildTemplate(pieceIndex, style);
    dreamTemplates.set(key, template);
  }
  const copy = template.clone(true);
  copy.scale.z = pieceLen / TEMPLATE_LEN;
  copy.userData = {};
  scenery.userData.townGeos = [];
  scenery.userData.spinners = [];
  scenery.userData.hoppers = [];
  scenery.add(copy);
  // The city's spinning signs and the critters' hops are animated in the run loop.
  if (style === 'metro' || style === 'critter') {
    copy.traverse((o) => {
      if (o.userData.spin) scenery.userData.spinners.push(o);
      if (o.userData.hop) scenery.userData.hoppers.push(o);
    });
  }
}

/* ── day skies: bright candy land and pastel cloud kingdom ───── */

const canvasTex = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

const faceTex = (kind) => canvasTex(256, 256, (x, w, h) => {
  const c = w / 2;
  x.clearRect(0, 0, w, h);
  if (kind === 'sun') {
    // Golden sun with a ring of petals.
    x.fillStyle = '#ffd45a';
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      x.beginPath();
      x.ellipse(c + Math.cos(a) * 96, c + Math.sin(a) * 96, 26, 18, a, 0, Math.PI * 2);
      x.fill();
    }
    const g = x.createRadialGradient(c - 18, c - 20, 8, c, c, 72);
    g.addColorStop(0, '#fff2a8');
    g.addColorStop(1, '#ffb93c');
    x.fillStyle = g;
    x.beginPath();
    x.arc(c, c, 70, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#7a3d1e';
    x.beginPath(); x.ellipse(c - 24, c - 12, 8, 11, 0, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(c + 24, c - 12, 8, 11, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#7a3d1e'; x.lineWidth = 9; x.lineCap = 'round';
    x.beginPath(); x.arc(c, c + 8, 26, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
    x.fillStyle = 'rgba(255,120,140,0.55)';
    x.beginPath(); x.arc(c - 44, c + 10, 12, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.arc(c + 44, c + 10, 12, 0, Math.PI * 2); x.fill();
  } else if (kind === 'moon') {
    // Crescent moon with a sleepy face.
    x.fillStyle = '#fff0b8';
    for (let i = 0; i <= 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      x.beginPath();
      x.arc(c + Math.cos(a) * 74, c + Math.sin(a) * 74, 40, 0, Math.PI * 2);
      x.fill();
    }
    x.globalCompositeOperation = 'destination-out';
    x.beginPath();
    x.arc(c + 38, c - 22, 72, 0, Math.PI * 2);
    x.fill();
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#7a4a6a';
    x.beginPath(); x.ellipse(c - 34, c - 8, 6, 8, 0, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(c - 68, c - 14, 5, 7, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#7a4a6a'; x.lineWidth = 6; x.lineCap = 'round';
    x.beginPath(); x.arc(c - 52, c + 18, 13, 0.1 * Math.PI, 0.9 * Math.PI); x.stroke();
  } else if (kind === 'star') {
    // Smiling yellow star.
    x.fillStyle = '#ffe066';
    x.strokeStyle = '#ffb02e';
    x.lineWidth = 8;
    x.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 ? 44 : 104;
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const px = c + Math.cos(a) * r;
      const py = c + Math.sin(a) * r;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#5a3a22';
    x.beginPath(); x.ellipse(c - 20, c - 6, 7, 9, 0, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(c + 20, c - 6, 7, 9, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#5a3a22'; x.lineWidth = 7; x.lineCap = 'round';
    x.beginPath(); x.arc(c, c + 4, 18, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
  }
});

const cloudMat = (color) =>
  new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false });

/** Themed 3D sky decorations for The Finishing Touches stages. */
function buildStageDreamSky(style) {
  applyDreamStyle(style);
  const group = new THREE.Group();
  const floaters = [];
  const mat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false, ...extra });
  const add = (geo, material, x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(rx, ry, rz);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const bob = (mesh, amp = 0.9) => {
    floaters.push({ mesh, y: mesh.position.y, amp, phase: rand(0, 6) });
    return mesh;
  };
  const stars = (count, color, minY = 36, maxY = 96, size = 2.4) => {
    const pos = [];
    for (let i = 0; i < count; i += 1) pos.push(rand(-135, 135), rand(minY, maxY), -150 - rand(0, 34));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, opacity: 0.88, depthWrite: false, fog: false, toneMapped: false }));
    pts.frustumCulled = false;
    group.add(pts);
    return pts;
  };
  const cloud = (x, y, z, s, color, opacity = 0.72) => {
    const mm = mat(color, opacity < 1 ? { transparent: true, opacity } : {});
    for (const [px, py, pz, r] of [[0, 0, 0, 1], [-1.1, -0.2, 0.1, 0.78], [1.1, -0.15, 0, 0.82], [0.4, 0.55, 0, 0.74], [-0.4, 0.5, 0, 0.66], [0, -0.32, 0.45, 0.72]]) {
      add(G.sph, mm, x + px * s, y + py * s, z + pz * s, r * s, r * s * 0.82, r * s);
    }
  };
  const disc = (x, y, z, r, color, opacity = 0.9) => add(new THREE.CircleGeometry(r, 36), mat(color, { transparent: true, opacity }), x, y, z);
  if (style === 'crystal') {
    stars(110, 0xd8f0ff, 24, 96, 2.2);
    for (let i = 0; i < 34; i += 1) {
      const colors = [0x6fe8ff, 0xc8b4ff, 0xff9ee8, 0x8f6bff];
      const m = add(G.octa, mat(colors[i % colors.length], { transparent: true, opacity: 0.86 }), rand(-108, 108), rand(22, 88), -126 - rand(0, 36), rand(1.4, 4.6), rand(3, 8), rand(1.4, 4.6), rand(-0.4, 0.4), rand(0, 3), rand(-0.4, 0.4));
      if (i % 3 === 0) bob(m, 0.7);
    }
    for (let i = 0; i < 20; i += 1) {
      add(G.octa, mat(i % 2 ? 0x8ff8ff : 0xffb0f0), rand(-100, 100), rand(30, 86), -118 - rand(0, 24), 0.25, 0.4, 0.25);
    }
  } else if (style === 'volcano') {
    disc(58, 62, -170, 15, 0xfff0c0, 0.9);
    // A soda volcano on the horizon: wafer cone, pink crater and a frothy plume.
    add(new THREE.ConeGeometry(1, 1, 20), mat(0x9c4a36), 0, 12, -160, 40, 30, 22);
    add(new THREE.CylinderGeometry(1, 1, 1, 20), mat(0xff7fb0), 0, 27.2, -160, 11, 1.4, 7);
    for (let i = 0; i < 7; i += 1) {
      const a = -0.52 + i * 0.174;
      add(G.sph, mat(i % 2 ? 0xff9ecb : 0xffc4e0), Math.sin(a) * 13, 27 - Math.abs(a) * 6, -150 + Math.cos(a) * 4, 2.6, 1.9, 2.6);
    }
    for (let i = 0; i < 12; i += 1) {
      const a = rand(-0.7, 0.7);
      add(G.sph, mat(i % 2 ? 0xff8fc0 : 0xffb4d8), Math.sin(a) * rand(11, 19), rand(7, 21), -150 + Math.cos(a) * 6 + rand(-2, 2), rand(1.0, 1.8), rand(0.8, 1.5), rand(1.0, 1.8));
    }
    for (let i = 0; i < 8; i += 1) cloud(rand(-98, 98), rand(42, 68), -150 - rand(0, 22), rand(4, 7.5), i % 2 ? 0xffc4d8 : 0xffe2ec, 1);
    // Soda bubbles: glassy pink spheres with a small white glint, low in the sky.
    for (let i = 0; i < 20; i += 1) {
      const r = rand(0.34, 0.82);
      const bub = new THREE.Group();
      const body = new THREE.Mesh(G.sph, mat(i % 2 ? 0xffe6f4 : 0xffffff, { transparent: true, opacity: 0.3, depthWrite: false }));
      body.scale.set(r, r, r);
      const glint = new THREE.Mesh(G.sph, mat(0xffffff, { transparent: true, opacity: 0.85, depthWrite: false }));
      glint.scale.set(r * 0.26, r * 0.26, r * 0.26);
      glint.position.set(-r * 0.34, r * 0.36, r * 0.5);
      bub.add(body, glint);
      bub.position.set(rand(-95, 95), rand(13, 46), -104 - rand(0, 24));
      bub.frustumCulled = false;
      group.add(bub);
      if (i % 3 === 0) bob(bub, rand(0.8, 1.7));
    }
    stars(40, 0xfff0e0, 55, 96, 2);
  } else if (style === 'boba') {
    disc(-48, 64, -154, 18, 0xfff2c0, 0.95);
    stars(120, 0xfff0c8, 28, 96, 2.3);
    for (let i = 0; i < 13; i += 1) {
      const x = -108 + i * 18;
      const y = 31 + Math.sin(i * 0.8) * 6;
      const l = add(G.sph, mat(i % 2 ? 0xff8f4a : 0xff5a5f), x, y, -138, 1.6, 2.0, 1.6);
      bob(l, 0.5);
      add(G.box, mat(0x3a2418), x, y + 2.4, -138, 0.14, 2.5, 0.14);
      if (i < 12) add(G.box, mat(0x3a2418), x + 9, y + 2.3 + Math.sin((i + 1) * 0.8) * 3, -138, 18, 0.16, 0.16, 0, 0, Math.cos(i * 0.8) * 0.1);
    }
    for (let i = 0; i < 8; i += 1) cloud(rand(-100, 100), rand(16, 34), -142 - rand(0, 20), rand(4, 7), 0x5a3a7a);
  } else if (style === 'waffle') {
    disc(62, 58, -172, 17, 0xfff0b0, 0.9);
    stars(70, 0xffffff, 40, 96, 2.2);
    const bands = [0xff8fc0, 0xffb07a, 0xffe27a, 0x8cf0ae, 0x7fe6ff, 0xb7a0ff];
    bands.forEach((color, i) => {
      add(new THREE.TorusGeometry(66 - i * 2.2, 1.4, 8, 48, Math.PI), mat(color, { transparent: true, opacity: 0.72 }), 0, 4, -172);
    });
    for (let i = 0; i < 10; i += 1) cloud(rand(-105, 105), rand(24, 68), -140 - rand(0, 28), rand(4.5, 8.5), i % 2 ? 0xffffff : 0xffe4f4);
    for (let i = 0; i < 9; i += 1) {
      const x = rand(-95, 95), y = rand(28, 62), z = -126 - rand(0, 24);
      const b = add(G.sph, mat(i % 2 ? 0xff5f8f : 0xffd84a), x, y, z, 1.2, 1.5, 1.2);
      bob(b, 0.8);
      add(G.box, mat(0xffffff, { transparent: true, opacity: 0.7 }), x, y - 4, z, 0.1, 5, 0.1);
    }
  } else if (style === 'neon') {
    disc(-52, 56, -174, 22, 0xff4fd8, 0.55);
    add(new THREE.TorusGeometry(25, 1.2, 8, 44), mat(0x5df6ff), -52, 56, -173);
    add(new THREE.TorusGeometry(31, 0.7, 8, 44), mat(0xffe066), -52, 56, -172, 1, 1, 1, 0, 0, 0.4);
    // A little neon skyline behind the arcade.
    for (let i = 0; i < 14; i += 1) {
      const x = -112 + i * 17 + rand(-3, 3);
      const z = -134 - rand(0, 14);
      const h = rand(10, 28);
      add(G.box, mat(i % 3 === 0 ? 0x1c1248 : 0x241a58), x, h / 2, z, rand(6, 10), h, 6);
      add(G.box, mat(i % 2 ? 0x45f4ff : 0xff4fd8, { transparent: true, opacity: 0.85 }), x, h + 0.4, z + 2.2, rand(3.6, 6.2), 0.5, 0.5);
    }
    stars(140, 0x9ff8ff, 24, 96, 2.4);
    for (let i = 0; i < 12; i += 1) {
      const x = rand(-100, 100), y = rand(26, 78), z = -124 - rand(0, 30);
      const m = i % 3 === 0 ? 0xffe066 : i % 2 ? 0xff4fd8 : 0x45f4ff;
      const o = add(G.torus, mat(m, { transparent: true, opacity: 0.8 }), x, y, z, rand(1.5, 3), rand(1.5, 3), rand(1.5, 3), rand(0, 3), rand(0, 3), 0);
      bob(o, 0.9);
    }
    for (let i = 0; i < 14; i += 1) {
      add(G.box, mat(i % 2 ? 0x45f4ff : 0xff4fd8, { transparent: true, opacity: 0.22 }), -104 + i * 16, 2, -128, 0.5, 40, 0.5);
    }
  } else if (style === 'winter') {
    disc(-52, 64, -156, 19, 0xfff6dc, 0.95);
    stars(110, 0xffffff, 30, 96, 2.4);
    for (let i = 0; i < 8; i += 1) cloud(rand(-100, 100), rand(22, 52), -140 - rand(0, 24), rand(5, 9), i % 2 ? 0xffffff : 0xdff0ff);
    for (let i = 0; i < 12; i += 1) {
      const x = -105 + i * 19, y = 48 + Math.sin(i * 0.75) * 8;
      add(G.sph, mat([0xff5f7a, 0xffd84a, 0x8fe0a0][i % 3]), x, y, -134, 1.4, 1.4, 1.4);
      if (i < 11) add(G.box, mat(0xdff0ff, { transparent: true, opacity: 0.65 }), x + 9.5, y + Math.sin((i + 1) * 0.75) * 4, -134, 19, 0.14, 0.14, 0, 0, Math.cos(i * 0.75) * 0.1);
    }
    const snowPos = [];
    for (let i = 0; i < 190; i += 1) snowPos.push(rand(-120, 120), rand(4, 90), -80 - rand(0, 70));
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(snowPos, 3));
    const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 3.2, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false, fog: false, toneMapped: false }));
    snow.frustumCulled = false;
    group.add(snow);
    floaters.push({ mesh: snow, y: 0, amp: 0, phase: 0, snow: true });
  }
  group.userData.fog = false;
  const update = (t) => {
    for (const f of floaters) {
      if (f.snow) f.mesh.rotation.z = Math.sin(t * 0.12) * 0.03;
      else f.mesh.position.y = f.y + Math.sin(t * 0.7 + f.phase) * f.amp;
    }
  };
  return { group, update };
}

export function buildDreamSky(style = 'candy') {
  if (style === 'critter') return buildCritterSky();
  if (style === 'sky') return buildSkyCitySky();
  if (style === 'metro') return buildMetroSky();
  if (STAGE_STYLES[style]) return buildStageDreamSky(style);
  applyDreamStyle(style);
  const group = new THREE.Group();
  const cloud = style === 'cloud';
  const bands = cloud
    ? [0xff7fc4, 0xffa070, 0xffe27a, 0x8cf0ae, 0x7fe6ff, 0xb7c4ff]
    : [0xff5fa8, 0xff8f6b, 0xffd85e, 0x8be88a, 0x6fdcff, 0xb0a0ff];
  const arcs = cloud
    ? [{ r: 78, x: 0, y: 4, z: -172 }, { r: 46, x: -88, y: 2, z: -150 }, { r: 46, x: 88, y: 2, z: -150 }]
    : [{ r: 76, x: 0, y: 3, z: -166 }, { r: 38, x: 70, y: 1, z: -112 }];
  bands.forEach((color, i) => {
    const geos = [];
    const glows = [];
    for (const { r, x, y, z } of arcs) {
      const rr = r - i * 2.5;
      if (rr < 6) continue;
      const core = new THREE.TorusGeometry(rr, 1.25, 8, 72, Math.PI);
      core.translate(x, y, z);
      geos.push(core);
      const glow = new THREE.TorusGeometry(rr, 2.8, 8, 72, Math.PI);
      glow.translate(x, y, z - 0.7);
      glows.push(glow);
    }
    if (geos.length) {
      const m = new THREE.Mesh(mergeGeometries(geos), basic(color, { transparent: true, opacity: 0.94 }));
      m.frustumCulled = false;
      group.add(m);
    }
    if (glows.length) {
      const m = new THREE.Mesh(mergeGeometries(glows), basic(color, { transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.frustumCulled = false;
      group.add(m);
    }
  });

  // Look helper for the round puff clouds.
  const makeCloud = (x, y, z, scale, mat = cloudMat(0xffffff)) => {
    const g = new THREE.Group();
    const parts = [[0, 0, 0, 1.0], [-1.05, -0.2, 0.1, 0.76], [1.05, -0.18, 0.05, 0.8], [0.4, 0.52, 0, 0.74], [-0.45, 0.48, 0.05, 0.66], [0, -0.34, 0.42, 0.72]];
    for (const [px, py, pz, r] of parts) {
      const m = new THREE.Mesh(G.sph, mat);
      m.position.set(px, py, pz);
      m.scale.set(r, r * 0.84, r);
      m.frustumCulled = false;
      g.add(m);
    }
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    return g;
  };
  const cloudList = [];
  const cloudOrbit = [];
  const white = cloudMat(0xffffff);
  const pinkCloud = cloudMat(cloud ? 0xffe0f6 : 0xffe4f3);
  // Puffy cloud banks along the horizon and high in the sky.
  const cloudSpecs = cloud
    ? [[-72, 16, -124, 8], [-44, 30, -142, 7], [52, 24, -128, 8.5], [84, 40, -150, 7], [-18, 48, -164, 6], [20, 12, -116, 5], [-92, 44, -158, 6], [96, 14, -120, 7], [-8, 66, -176, 5.5], [-64, 60, -166, 5], [60, 68, -172, 5.5], [0, 30, -150, 5]]
    : [[-56, 26, -126, 8], [-30, 42, -146, 6.5], [50, 30, -132, 8.5], [24, 46, -150, 6.5], [74, 20, -118, 7], [-78, 34, -142, 7], [10, 54, -168, 6], [-42, 16, -118, 6], [-64, 56, -160, 5.5], [62, 60, -164, 6], [-6, 66, -176, 5], [86, 48, -156, 5.5]];
  cloudSpecs.forEach(([x, y, z, s], i) => {
    const c = makeCloud(x, y, z, s, i % 3 === 0 ? pinkCloud : white);
    group.add(c);
    cloudOrbit.push({ mesh: c, x, y, z, phase: i * 1.7, amp: 0.6 + (i % 3) * 0.35 });
  });
  if (cloud) {
    // Low cloud sea under the cloud castles.
    for (let i = 0; i < 12; i += 1) {
      const x = -104 + i * 19 + (i % 2) * 5;
      const c = makeCloud(x, 4 + (i % 3) * 2.2, -138 - (i % 3) * 8, 7.5 + (i % 4) * 1.4, i % 2 ? white : pinkCloud);
      group.add(c);
      cloudList.push(c);
    }
  }

  // Sun with a smiling face (both styles, warm gold).
  const sun = new THREE.Mesh(
    new THREE.PlaneGeometry(32, 32),
    new THREE.MeshBasicMaterial({ map: faceTex('sun'), transparent: true, fog: false, toneMapped: false })
  );
  sun.position.set(cloud ? 52 : 40, cloud ? 62 : 52, -150);
  sun.frustumCulled = false;
  group.add(sun);
  // A soft glow behind the sun.
  const glowTex = canvasTex(128, 128, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,236,160,0.75)');
    g.addColorStop(0.4, 'rgba(255,200,110,0.28)');
    g.addColorStop(1, 'rgba(255,180,80,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.9, depthWrite: false, fog: false, toneMapped: false }));
  sunGlow.scale.set(54, 54, 1);
  sunGlow.position.copy(sun.position);
  group.add(sunGlow);

  if (cloud) {
    // Crescent moon and floating stars with friendly faces.
    const moon = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshBasicMaterial({ map: faceTex('moon'), transparent: true, fog: false, toneMapped: false }));
    moon.position.set(-56, 72, -138);
    moon.frustumCulled = false;
    group.add(moon);
    // Floating castles in the sky on two cloud boats.
    const makeSkyCastle = (x, y, z, s, wallMat, roofMat) => {
      const c = new THREE.Group();
      const boat = makeCloud(0, 0, 0, 3.4 * s, white);
      c.add(boat);
      const wall = (geo, mat, px, py, pz, sx, sy, sz, rx = 0) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(px, py, pz); m.scale.set(sx, sy, sz); m.rotation.x = rx;
        c.add(m);
      };
      wall(G.box, wallMat, 0, 3.2 * s, 0, 3.0 * s, 3.0 * s, 2.2 * s);
      for (const tx of [-1.35, 0, 1.35]) {
        const th = (tx === 0 ? 4.6 : 3.4) * s;
        wall(G.cyl, wallMat, tx * s, (2.3 * s) + th * 0.5, 0, 0.62 * s, th, 0.62 * s);
        wall(G.cone, roofMat, tx * s, (2.3 * s) + th + 0.75 * s, 0, 0.9 * s, 1.5 * s, 0.9 * s);
        wall(G.box, D.flag, tx * s + 0.3 * s, (2.3 * s) + th + 1.35 * s, 0, 0.55 * s, 0.3 * s, 0.04);
      }
      wall(G.box, D.window, 0, 3.0 * s, 1.13 * s, 0.5 * s, 0.72 * s, 0.05);
      c.position.set(x, y, z);
      return c;
    };
    group.add(makeSkyCastle(-74, 52, -150, 2.0, D.castlePink, D.castleRoof));
    group.add(makeSkyCastle(76, 56, -154, 2.2, D.castleBlue, D.castlePink));
    group.add(makeSkyCastle(-38, 42, -176, 1.4, D.castleWall, D.castleRoof));
    // Ringed planets.
    for (const [px, py, col] of [[-92, 84, 0xffc6e8], [92, 86, 0xbfe4ff], [-18, 92, 0xffe6a8]]) {
      const planet = new THREE.Mesh(G.sph, cloudMat(0xffd0ec));
      planet.position.set(px, py, -164);
      planet.scale.set(5.0, 5.0, 5.0);
      group.add(planet);
      const ring = new THREE.Mesh(new THREE.RingGeometry(6.8, 10.4, 28), new THREE.MeshBasicMaterial({ color: 0xb8a8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.85, fog: false }));
      ring.position.copy(planet.position);
      ring.rotation.set(Math.PI * 0.42, 0.15, 0);
      group.add(ring);
    }
    // Little smiling stars and sparkles high enough to show above the clouds.
    const starMat = new THREE.SpriteMaterial({ map: faceTex('star'), transparent: true, fog: false, depthWrite: false, toneMapped: false });
    for (const [sx, sy, sz, s] of [[-86, 56, -134, 14], [88, 62, -140, 12], [-28, 80, -156, 11], [34, 86, -164, 12], [-60, 90, -160, 9], [72, 44, -128, 10], [2, 92, -170, 9]]) {
      const sp = new THREE.Sprite(starMat);
      sp.position.set(sx, sy, sz);
      sp.scale.set(s, s, 1);
      group.add(sp);
    }
    // A soft field of tiny white stars in the upper sky.
    const starPos = [];
    let sseed = 2024;
    const srnd = () => { sseed = (sseed * 16807) % 2147483647; return sseed / 2147483647; };
    for (let i = 0; i < 90; i += 1) {
      starPos.push((srnd() * 2 - 1) * 125, 48 + srnd() * 62, -150 - srnd() * 24);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const starDots = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false, fog: false, toneMapped: false }));
    starDots.frustumCulled = false;
    group.add(starDots);
  } else {
    // Bright candy day: small kites and candy-coloured sparkles in the sky.
    const starMat = new THREE.SpriteMaterial({ map: faceTex('star'), transparent: true, fog: false, depthWrite: false, toneMapped: false });
    for (const [sx, sy, sz, s] of [[-52, 58, -150, 8], [64, 66, -160, 7], [-80, 40, -140, 6], [16, 72, -170, 6]]) {
      const sp = new THREE.Sprite(starMat);
      sp.position.set(sx, sy, sz);
      sp.scale.set(s, s, 1);
      group.add(sp);
    }
  }

  group.userData.fog = false;
  const update = (t) => {
    for (const c of cloudOrbit) {
      c.mesh.position.y = c.y + Math.sin(t * 0.7 + c.phase) * c.amp;
    }
    for (const c of cloudList) {
      c.position.y += Math.sin(t * 0.9 + c.position.x * 0.2) * 0.002;
    }
    sun.position.y = (cloud ? 62 : 52) + Math.sin(t * 0.8) * 0.5;
    sunGlow.position.copy(sun.position);
    sunGlow.material.opacity = 0.78 + Math.sin(t * 1.5) * 0.1;
  };
  return { group, update };
}
