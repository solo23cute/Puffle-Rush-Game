import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BIOMES } from './catalog.js';
import { usesPastelWash } from './biome-style.js';
import { applyLevelType, levelTypeForIndex } from './level-types.js';
import { PLAN_COURSES, PLAN_OBSTACLES, PLAN_META } from './levels.js';
import { laneIndexToOffset, laneIndices } from './lane-layout.js';
import { nextRollingRouteEvent } from './rolling-route.js';
import { splitBonusSide } from './split-rewards.js';
import { aerialSequenceForBiome } from './aerial-sequence.js';
import { aerialChallengeForBiome } from './aerial-challenge.js';
import { gatewayStyleForBiome } from './gateway-style.js';
import { seasonalAccentForBiome } from './seasonal-accent.js';
import { biomeInteractionForBiome } from './biome-interaction.js';
import { biomeSceneryMotion } from './biome-scenery-motion.js';
import { biomeLandmarkProfileForBiome } from './biome-landmark-profile.js';
import { biomeTransitionProgress } from './biome-transition.js';
import { biomeRollingEncounterForBiome } from './biome-rolling-encounters.js';
import { biomeRollChallengeHazards, biomeRollChallengeHazardForRow } from './biome-roll-challenge.js';
import { biomeBranchRouteForBiome, biomeBranchChallengeSequence } from './biome-branch-route.js';
import { biomeSetPieceForBiome } from './biome-set-pieces.js';
import { biomeSetPieceLauncherForBiome, biomeSetPieceLaneForBiome } from './biome-set-piece-course.js';
import { biomeSetPieceFeedbackPose, biomeSetPieceFeedbackStyle } from './biome-set-piece-feedback.js';
import { BLOSSOM_GEO, BLOSSOM_CORE_GEO } from './shapes.js';
import { stageForRealm, isStageRealm, PAINTED_LEVEL_IDS } from './stages.js';
import { buildDreamDeck, decorateDreamPiece, buildDreamSky, isPaintedScenery } from './dream-world.js';
import { FOODS, foodKind, foodOf, buildFoodMesh } from './foods.js';
import { METRO_REALMS, CRITTER_REALMS, SKY_REALMS, updateMetro, critterBillboardTexture, skySwirlTexture } from './metro-city.js';

/**
 * A lane-based endless causeway for the Puffle Rush worlds.
 *
 * The path is a chain of straight pieces and 90° corner arcs. Everything is
 * addressed by arc length `s` (metres travelled), so the runner only needs to
 * track `s`, a lane and a jump height. Three lanes sit at -LANE_W, 0, +LANE_W.
 */

export const LANE_W = 2.75;
// A wide street: three running lanes, plus shoulder on both sides, and corners
// loose enough to sweep through instead of clipping the scenery.
// A wide deck: the three running lanes stay in the middle, and the team runs
// on the open sides instead of crowding the runner.
export const TRACK_HALF = 14.25;
const CORNER_R = 11.5;
const QUARTER = Math.PI / 2;
const GEN_AHEAD = 245;
const KEEP_BEHIND = 36;
const MAX_ACTIVE_PIECES = 18;

const fwdOf = (yaw) => [Math.sin(yaw), -Math.cos(yaw)];
const rightOf = (yaw) => [Math.cos(yaw), Math.sin(yaw)];
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[(Math.random() * list.length) | 0];
const laneOffsets = (laneCount) => laneIndices(laneCount)
  .map((index) => laneIndexToOffset(index, laneCount, LANE_W) / LANE_W);
const WHITE = new THREE.Color(0xffffff);

/* One pastel palette for the whole level. Rails, roadside props and obstacles
   lift toward the same soft light that the painted skies and floors use, so a
   realm reads as one picture. */
/** A soft dark patch on the deck, so a candy hazard reads on the pattern. */
const addDeckShadow = (g, rx, rz) => {
  const shadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(rx, rz, 1);
  shadow.position.y = 0.03;
  g.add(shadow);
};
const PASTEL_TINT = new THREE.Color(0xfff2fb);
/** Step a colour toward the candy white the wash uses. Props, biomes and
 *  rails all come through here, so the whole level shares one palette. */
const pastelColor = (value, amount = 0.55) =>
  new THREE.Color(value).lerp(PASTEL_TINT, Math.min(0.9, amount * 0.8));
const pastelize = (mat, amount = 0.5) => {
  if (!mat || !mat.color) return mat;
  mat.color.copy(pastelColor(mat.color, amount));
  if (mat.emissive) mat.emissive.copy(pastelColor(mat.emissive, amount * 0.8));
  if (typeof mat.emissiveIntensity === 'number') mat.emissiveIntensity *= 0.85;
  return mat;
};
const PASTEL_BIOME_KEYS = ['grass', 'grassAlt', 'dirt', 'rock', 'rockDark', 'leaf', 'leafDark', 'blossom', 'crystal', 'sky', 'fog'];
const pastelBiome = (b) => {
  const out = { ...b };
  for (const key of PASTEL_BIOME_KEYS) {
    if (out[key]) out[key] = `#${pastelColor(out[key]).getHexString()}`;
  }
  return out;
};

/* Pastel page dressing: the twisted candy rails beside a rolling road, and the
   pearly lip between its lanes. Shared by every road piece. */
const PASTEL_RAIL_COLORS = [0xff9ec7, 0xfff2a6, 0xa8f0d8, 0xa6d8ff];
const rushRailMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 95, specular: 0xffffff });
const rushLipMat = new THREE.MeshPhongMaterial({ color: 0xe9d6f7, emissive: 0xd8b4fe, emissiveIntensity: 0.22, shininess: 90 });
const PASTEL_RAINBOW = [0xff9ec7, 0xffcfa3, 0xfff5a8, 0xb5f5d1, 0xa6e1ff, 0xd3b5ff];
// Woollen sky crafts from the pastel page: sun, petals, moon and planets.
const yarnSunMat = new THREE.MeshStandardMaterial({ color: 0xffeab5, emissive: 0xffd57e, emissiveIntensity: 0.35, roughness: 0.95 });
const yarnMoonMat = new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffeec2, emissiveIntensity: 0.3, roughness: 0.95 });
const yarnPlanetMat = new THREE.MeshStandardMaterial({ color: 0xffcfdf, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.9 });
/** A five-point star, for the pastel page's shooting stars and star props. */
const pastelStarGeo = (() => {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.72 : 0.34;
    if (i === 0) shape.moveTo(Math.cos(a) * r, -Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, -Math.sin(a) * r);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 3 });
  geo.center();
  return geo;
})();
/** The rainbow swirl on a lollipop, painted once. */
const pastelSwirlMat = new THREE.MeshPhongMaterial({ shininess: 110, specular: 0xffffff, map: (() => {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const cols = ['#ff85b3', '#ffb978', '#fff08a', '#95f0bd', '#87d8ff', '#d5a8ff'];
  for (let r = 126, k = 0; r > 0; r -= 14, k += 1) {
    ctx.fillStyle = cols[k % cols.length];
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 8; a += 0.15) {
    const rad = a * 4.8;
    const x = 128 + Math.cos(a) * rad;
    const y = 128 + Math.sin(a) * rad;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})() });

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 40);
const icoGeo = new THREE.IcosahedronGeometry(0.5, 1);
const coneGeo = new THREE.ConeGeometry(0.5, 1, 7);
const gemGeo = new THREE.OctahedronGeometry(0.34, 0);
const ringGeo = new THREE.TorusGeometry(0.5, 0.05, 8, 20);
const eggGeo = new THREE.SphereGeometry(0.42, 16, 12);
const swirlRingGeo = new THREE.TorusGeometry(0.5, 0.2, 10, 22);
// Fruit wheel parts: a rounded rind ring and a soft contact shadow.
const citrusRimGeo = new THREE.TorusGeometry(0.88, 0.19, 10, 26);
// One juicy pie slice of a fruit wheel, already turned to face the runner.
const citrusSegGeo = new THREE.CylinderGeometry(0.86, 0.86, 0.4, 14, 1, false, 0, Math.PI / 4 - 0.05);
citrusSegGeo.rotateX(Math.PI / 2);
/** The dark strip under a lane line, so the line reads on any floor picture. */
const laneUnderMat = new THREE.MeshBasicMaterial({
  color: 0x3a2634,
  transparent: true,
  // Soft shading under each line: enough to read on a bright floor picture,
  // but light enough that the line no longer looks like a black bar.
  opacity: 0.42,
  depthWrite: false,
});
/** Candy realms run on a waffle floor with neon lane lines, as in the Candy Rush art. */
const CANDY_TRACK_REALMS = new Set(['pastelcloudway', 'berryswirl', 'sugarrush', 'bubblegumbayou', 'cinnamonspire', 'candymoon', 'candyfloss']);
const neonCyanMat = new THREE.MeshBasicMaterial({ color: 0x5ff3ff, toneMapped: false });
const neonMagentaMat = new THREE.MeshBasicMaterial({ color: 0xff5ad8, toneMapped: false });
let waffleTex = null;
/** A waffle tile: golden squares with dimples, split by chocolate grooves. Two cells per picture. */
function waffleTexture() {
  if (waffleTex) return waffleTex;
  const n = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const g = canvas.getContext('2d');
  g.fillStyle = '#6b3d22';
  g.fillRect(0, 0, n, n);
  const cell = n / 2;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const cx = x * cell + cell / 2;
      const cy = y * cell + cell / 2;
      const grad = g.createRadialGradient(cx, cy, 6, cx, cy, cell * 0.62);
      grad.addColorStop(0, '#ffe2a6');
      grad.addColorStop(1, '#d88f3a');
      g.fillStyle = grad;
      g.fillRect(x * cell + 9, y * cell + 9, cell - 18, cell - 18);
      g.fillStyle = 'rgba(120, 60, 20, 0.32)';
      for (const [dx, dy] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
        g.beginPath();
        g.arc(cx + dx * cell, cy + dy * cell, cell * 0.075, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  waffleTex = new THREE.CanvasTexture(canvas);
  waffleTex.wrapS = THREE.RepeatWrapping;
  waffleTex.wrapT = THREE.RepeatWrapping;
  waffleTex.colorSpace = THREE.SRGBColorSpace;
  waffleTex.anisotropy = 8;
  return waffleTex;
}
const contactShadowGeo = new THREE.CircleGeometry(0.95, 20);
const contactShadowMat = new THREE.MeshBasicMaterial({
  color: 0x2a1626,
  transparent: true,
  opacity: 0.44,
  depthWrite: false,
});
/** A soft two-layer halo, so a candy prop reads as candy from far away. */
const addCandyGlow = (group, tex, color, sx = 2.8, sy = 2.2, y = 1.0, opacity = 0.55) => {
  if (!tex) return;
  const halo = (w, h, o) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex,
      color,
      transparent: true,
      opacity: o,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    sprite.scale.set(w, h, 1);
    sprite.position.set(0, y, -0.3);
    group.add(sprite);
  };
  halo(sx, sy, opacity * 0.65);
  halo(sx * 0.6, sy * 0.6, opacity);
  // A wide, faint veil that also shows on bright pastel floors, where an
  // additive halo alone washes out.
  const veil = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex,
    color,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  }));
  veil.scale.set(sx * 1.45, sy * 1.45, 1);
  veil.position.set(0, y, -0.45);
  group.add(veil);
};
const smileGeo = new THREE.TorusGeometry(0.13, 0.03, 8, 16, Math.PI);
const caneHookGeo = new THREE.TorusGeometry(0.24, 0.1, 8, 16, Math.PI);
// Donut arch: a half ring of dough that stands across the lane.
const donutArchGeo = new THREE.TorusGeometry(1, 0.42, 14, 36, Math.PI);
// Peppermint disc: a striped wheel standing on its edge, like a rolling mint.
const peppermintGeo = new THREE.CylinderGeometry(1, 1, 0.12, 40);
const eggMarkGeo = new THREE.OctahedronGeometry(0.14, 0);
const lampGeo = new THREE.SphereGeometry(0.2, 10, 8);
const foliageGeo = new THREE.SphereGeometry(1, 14, 12);
// Molten cotton candy: the puffs keep the candy-cane silhouette but glow like
// lava, which is what the Chocolate Lava realm's trees are made of.
// ── Lucky Galaxy charm shaping ──────────────────────────────────
const charmStarGeo = (() => {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? 0.44 : 1;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.05,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
})();
const charmCrescentGeo = (() => {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, 1, Math.PI * 0.5, Math.PI * 1.5, false);
  shape.absarc(0.52, 0, 0.92, Math.PI * 1.5, Math.PI * 0.5, true);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.28, bevelEnabled: false });
  geo.center();
  return geo;
})();
const galaxySpiralGeo = (() => {
  const points = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const angle = t * Math.PI * 3.2;
    const radius = 0.16 + t * 1.55;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, (t - 0.5) * 0.45));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 110, 0.1, 6, false);
})();
const rainbowArcGeo = new THREE.TorusGeometry(1, 0.055, 6, 26, Math.PI);
const CHARM_STAR = new THREE.MeshStandardMaterial({ color: 0xffd34a, emissive: 0xffa31c, emissiveIntensity: 0.55, roughness: 0.4, metalness: 0.35 });
const CHARM_MOON = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffc46b, emissiveIntensity: 0.4, roughness: 0.5 });
const CHARM_TRUNK = new THREE.MeshStandardMaterial({ color: 0x9a7ae0, roughness: 0.68 });
const GALAXY_BLUE = new THREE.MeshBasicMaterial({ color: 0x8bd8ff, transparent: true, opacity: 0.92 });
const GALAXY_PINK = new THREE.MeshBasicMaterial({ color: 0xffa8e0, transparent: true, opacity: 0.92 });
const GALAXY_CORE = new THREE.MeshBasicMaterial({ color: 0xffffff });
const RAINBOW = [0xff6f8f, 0xffb04a, 0xffef8a, 0x8ff0a8, 0x8fd8ff].map(
  (color) => new THREE.MeshBasicMaterial({ color })
);

const LAVA_CANDY = [
  new THREE.MeshStandardMaterial({ color: 0xff7a2a, emissive: 0xff3f08, emissiveIntensity: 0.7, roughness: 0.72 }),
  new THREE.MeshStandardMaterial({ color: 0xffb44a, emissive: 0xff7a12, emissiveIntensity: 0.55, roughness: 0.78 }),
  new THREE.MeshStandardMaterial({ color: 0xff5a2e, emissive: 0xc92404, emissiveIntensity: 0.8, roughness: 0.66 }),
];
const spaghettiSpiralGeo = (() => {
  const points = [];
  for (let i = 0; i <= 56; i++) {
    const t = i / 56;
    const angle = t * Math.PI * 4;
    const radius = 0.58 + Math.sin(t * Math.PI * 2) * 0.08;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, t * 2.25, Math.sin(angle) * radius));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 80, 0.105, 8, false);
})();
const spaghettiArchGeo = (() => {
  const points = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    points.push(new THREE.Vector3(
      -TRACK_HALF + TRACK_HALF * 2 * t,
      4.1 + Math.sin(t * Math.PI) * 1.15,
      0
    ));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, 0.14, 8, false);
})();
/* Candy stripes for the slide: a small repeating tile in the level's own door
   colour with a bright band, so the tube reads as a sweet slide and never as a
   plain pale wall. Cached per colour pair, since every treehouse asks again. */
const slideStripeCache = new Map();
export function slideStripeTexture(baseHex, stripeHex, bands = 4, alongU = false) {
  const key = `${baseHex}|${stripeHex}|${bands}|${alongU ? 'u' : 'v'}`;
  const hit = slideStripeCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#' + new THREE.Color(baseHex).getHexString();
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#' + new THREE.Color(stripeHex).getHexString();
  // Two bands per tile, so the tile tiles into an even candy stripe.
  ctx.fillRect(0, 0, 64, 22);
  ctx.fillRect(0, 32, 64, 22);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (alongU) tex.repeat.set(bands, 1);
  else tex.repeat.set(1, bands);
  tex.colorSpace = THREE.SRGBColorSpace;
  slideStripeCache.set(key, tex);
  return tex;
}

/* Candy cane: a long straight stick that hooks over at the top and curls back
   down, with spiral stripes baked into the tube's vertex colours so every realm
   can tint its canes from its own palette without extra materials. The mesh is
   built once per colour pair and re-scaled per instance. */
const CANE_HEIGHT = 8.0;
const CANE_HOOK = 0.75;
const CANE_WHITE = new THREE.Color(0xffffff);
const caneGeoCache = new Map();
function candyCaneGeometry(stripe, base) {
  const key = `${stripe}|${base}`;
  const cached = caneGeoCache.get(key);
  if (cached) return cached;
  const hookY = CANE_HEIGHT - CANE_HOOK;
  const points = [];
  for (let i = 0; i <= 10; i++) points.push(new THREE.Vector3(0, (hookY * i) / 10, 0));
  const sweep = Math.PI * 1.22;
  for (let i = 1; i <= 26; i++) {
    const angle = Math.PI - (sweep * i) / 26;
    points.push(new THREE.Vector3(
      CANE_HOOK + Math.cos(angle) * CANE_HOOK,
      hookY + Math.sin(angle) * CANE_HOOK,
      0
    ));
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 72, 0.17, 9, false);
  const uv = geo.getAttribute('uv');
  const colors = new Float32Array(geo.getAttribute('position').count * 3);
  const stripeColor = new THREE.Color(stripe);
  const baseColor = new THREE.Color(base);
  for (let i = 0; i < uv.count; i++) {
    const band = Math.sin((uv.getY(i) * 11 + uv.getX(i)) * Math.PI * 2) > 0;
    (band ? stripeColor : baseColor).toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  caneGeoCache.set(key, geo);
  return geo;
}
const candyCaneMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.28,
  metalness: 0.02,
});
const arrowGeo = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0, 0, -0.8, -0.62, 0, 0.42, 0.62, 0, 0.42], 3)
  );
  g.computeVertexNormals();
  return g;
})();

const std = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.04, ...extra });

const M = {
  floor: std(0xe6d9c4),
  floorAlt: std(0xd9cbb4),
  base: std(0x8f7f6a),
  rail: std(0xc7b69c),
  rim: std(0xfff0d6, { emissive: 0x2a1a10, emissiveIntensity: 0.15 }),
  seam: std(0xb3a189),
  lane: std(0xfff6e6),
  leaf: std(0x5fbe4c),
  leafDark: std(0x3f9a3c),
  trunk: std(0x8f6547),
  rock: std(0xa8998a),
  rockDark: std(0x655b56),
  statue: std(0xc4b8a4),
  statueDark: std(0x8f8170),
  wood: std(0xb98a68),
  woodDark: std(0x7e583c),
  gold: std(0xffcf45, { metalness: 0.5, roughness: 0.3, emissive: 0x7a4a00, emissiveIntensity: 0.4 }),
  gem: std(0xffb8dc, { emissive: 0xff4f96, emissiveIntensity: 0.5, roughness: 0.25, metalness: 0.1 }),
  spike: std(0x7cf0b0, { emissive: 0x1fbf78, emissiveIntensity: 0.55, roughness: 0.35 }),
  fire: new THREE.MeshBasicMaterial({ color: 0xff8a2a }),
  flame: new THREE.MeshBasicMaterial({ color: 0xffd36e, transparent: true, opacity: 0.92 }),
  crystal: std(0x8ff0ff, { emissive: 0x2fb6c9, emissiveIntensity: 0.9, roughness: 0.3 }),
  rune: new THREE.MeshBasicMaterial({ color: 0xffd6f0 }),
  arrow: new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.85 }),
  pit: new THREE.MeshBasicMaterial({ color: 0x1b1424 }),
  pitRim: std(0x6f5a7a, { emissive: 0x2a1a3a, emissiveIntensity: 0.4 }),
  lava: std(0xff7a1e, { emissive: 0xff5510, emissiveIntensity: 1.6, roughness: 0.5 }),
  boulder: std(0xa89ab0, { roughness: 0.9 }),
  metal: std(0x9aa6b8, { metalness: 0.65, roughness: 0.32 }),
  rope: std(0x6f5a44, { roughness: 0.85 }),
  water: new THREE.MeshStandardMaterial({
    color: 0x5fd8e8,
    transparent: true,
    opacity: 0.82,
    roughness: 0.2,
    metalness: 0.1,
    emissive: 0x1f7a92,
    emissiveIntensity: 0.35,
  }),
  toxicWater: new THREE.MeshPhysicalMaterial({
    color: 0x82d834,
    transparent: true,
    opacity: 0.88,
    roughness: 0.2,
    emissive: 0x315e16,
    emissiveIntensity: 0.55,
    clearcoat: 0.7,
  }),
  iceWater: new THREE.MeshPhysicalMaterial({
    color: 0xa8efff,
    transparent: true,
    opacity: 0.78,
    roughness: 0.12,
    metalness: 0.08,
    emissive: 0x397d9b,
    emissiveIntensity: 0.25,
    clearcoat: 0.9,
  }),
  chocolateWater: new THREE.MeshPhysicalMaterial({
    color: 0x4b2118,
    transparent: true,
    opacity: 0.96,
    roughness: 0.14,
    metalness: 0.14,
    emissive: 0x241006,
    emissiveIntensity: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  }),
  syrupRipple: new THREE.MeshBasicMaterial({ color: 0xffd5e8, transparent: true, opacity: 0.9 }),
  foam: new THREE.MeshBasicMaterial({ color: 0xd8fbff, transparent: true, opacity: 0.65 }),
  path: std(0xffdda0, { roughness: 0.86 }),
  pathEdge: std(0xff91bd, { emissive: 0x7d1744, emissiveIntensity: 0.2 }),
  rushTiles: [
    std(0x75d9ff, { roughness: 0.5, metalness: 0.08, emissive: 0x16496a, emissiveIntensity: 0.18 }),
    std(0xff92cc, { roughness: 0.5, metalness: 0.08, emissive: 0x6a2149, emissiveIntensity: 0.18 }),
    std(0xffd66e, { roughness: 0.5, metalness: 0.08, emissive: 0x73521c, emissiveIntensity: 0.18 }),
  ],
  candy: std(0xff4f9b, { emissive: 0x81204a, emissiveIntensity: 0.25 }),
  citrusOrange: std(0xffab3d, { emissive: 0xd1570a, emissiveIntensity: 0.42, roughness: 0.5 }),
  citrusLime: std(0x8ee06f, { emissive: 0x3f8a1f, emissiveIntensity: 0.42, roughness: 0.5 }),
  citrusGrapefruit: std(0xff7f8e, { emissive: 0xd63a52, emissiveIntensity: 0.42, roughness: 0.5 }),
  inkFace: std(0x3d2836, { roughness: 0.7 }),
  candyCream: std(0xffeff8),
  cotton: std(0xffb9e8, { emissive: 0x71365f, emissiveIntensity: 0.12 }),
  magma: std(0xff6538, { emissive: 0xb52c12, emissiveIntensity: 1.1 }),
  mushroom: std(0xd58cff, { emissive: 0x6533a0, emissiveIntensity: 0.55 }),
  mushroomStem: std(0xc8f4ff, { emissive: 0x40758c, emissiveIntensity: 0.2 }),
  cactus: std(0x5cae62, { roughness: 0.82 }),
  snow: std(0xeaffff, { emissive: 0x7cc9ef, emissiveIntensity: 0.18, roughness: 0.82 }),
  cloud: std(0xffffff, { emissive: 0x9bdcff, emissiveIntensity: 0.18, roughness: 0.9 }),
  toxic: std(0x9bea42, { emissive: 0x4e8f20, emissiveIntensity: 0.55, roughness: 0.4 }),
  sand: std(0xe5bd73, { roughness: 0.92 }),
  coral: std(0xff789f, { emissive: 0x9b2b68, emissiveIntensity: 0.2, roughness: 0.62 }),
  neon: std(0x52f4dd, { emissive: 0x16b59f, emissiveIntensity: 1.15, roughness: 0.36 }),
  goldStone: std(0xffd77e, { emissive: 0x80521e, emissiveIntensity: 0.2, metalness: 0.18 }),
  cosmic: std(0x9b83ff, { emissive: 0x5139c2, emissiveIntensity: 0.75, roughness: 0.32 }),
  chocolate: new THREE.MeshPhysicalMaterial({
    color: 0x5b2b1c,
    roughness: 0.25,
    metalness: 0.06,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
  }),
  caramel: std(0xffc15c, { roughness: 0.3, metalness: 0.06, emissive: 0x63300d, emissiveIntensity: 0.12 }),
  gumball: new THREE.MeshPhysicalMaterial({
    color: 0xff4f9b,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  }),
  gumdrop: new THREE.MeshPhysicalMaterial({
    color: 0x85e879,
    roughness: 0.24,
    metalness: 0,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12,
  }),
  gummyBear: new THREE.MeshPhysicalMaterial({
    color: 0xff4f94,
    roughness: 0.14,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.95,
    emissive: 0x5a1030,
    emissiveIntensity: 0.26,
  }),
  gummy: new THREE.MeshPhysicalMaterial({
    color: 0xff6fae,
    roughness: 0.22,
    metalness: 0.02,
    clearcoat: 0.9,
    clearcoatRoughness: 0.18,
  }),
  gummyWater: new THREE.MeshPhysicalMaterial({
    color: 0xe875c2,
    transparent: true,
    opacity: 0.82,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.95,
    clearcoatRoughness: 0.1,
  }),
  gummyRipple: new THREE.MeshBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.9 }),
  candyCloud: std(0xffeff8, { emissive: 0x923e78, emissiveIntensity: 0.22, roughness: 0.94 }),
  alienBlue: std(0x49cfff, { emissive: 0x116caa, emissiveIntensity: 0.55, roughness: 0.28 }),
  alienGreen: std(0x79f06a, { emissive: 0x277c38, emissiveIntensity: 0.5, roughness: 0.3 }),
  alienPurple: std(0x9b6bff, { emissive: 0x5426ac, emissiveIntensity: 0.6, roughness: 0.28 }),
  spaghetti: std(0xe9b84e, { roughness: 0.38, metalness: 0.02 }),
  tomatoSauce: std(0xb83f32, { roughness: 0.3 }),
  meatball: std(0x925034, { roughness: 0.75 }),
  parmesan: std(0xffe6a2, { roughness: 0.6 }),
};

// Scenery, props and every obstacle wear the pastel palette. Track materials
// come from the pastel biome in setBiome, so they stay brighter than the props.
const PASTEL_MATERIALS = [
  'rail', 'rim', 'seam', 'rock', 'rockDark', 'statue', 'statueDark', 'wood', 'woodDark',
  'leaf', 'leafDark', 'trunk', 'gold', 'spike', 'crystal', 'boulder', 'metal', 'rope',
  'candy', 'cotton', 'mushroom', 'mushroomStem', 'cactus', 'snow', 'cloud', 'sand',
  'coral', 'neon', 'goldStone', 'cosmic', 'toxic', 'magma', 'chocolate', 'caramel',
  'gumdrop', 'gumball', 'gummyBear', 'gummy', 'candyCloud', 'alienBlue', 'alienGreen',
  'alienPurple', 'spaghetti', 'tomatoSauce', 'meatball', 'parmesan', 'gem',
];
for (const key of PASTEL_MATERIALS) pastelize(M[key]);

/* Per-realm architecture. Every level builds its village from its own wall,
   band, roof and glow materials so the skyline matches the realm it sits in. */
/** The food and treat realms that share the dessert landmark below. */
const FOOD_REALMS = new Set([
  'caramel', 'waffle', 'pancake', 'cupcake', 'cookie', 'pretzel', 'macaron',
  'croissant', 'pie', 'muffin', 'brownie', 'fudge', 'nougat', 'taffy',
  'marshmallow', 'smore', 'icecream', 'gelato', 'sorbet', 'milkshake', 'soda',
  'bubblegum', 'cottoncandy', 'popcorn', 'cereal', 'toast', 'jam',
  'peanutbutter', 'jelly', 'pudding', 'cheesecake', 'tiramisu', 'cannoli',
  'churro', 'baklava', 'gingerbread', 'marzipan', 'licorice', 'jawbreaker',
  'banana', 'cherry', 'grape', 'watermelon', 'pineapple', 'coconut', 'kiwi',
  'peach', 'ramen', 'sushi',
]);

const REALM_ARCHITECTURE = {
  palmie: {
    walls: [M.wood, M.trunk], bands: M.woodDark, roof: 'cone', roofMat: M.leafDark,
    trim: M.woodDark, glow: M.gold, floors: [1, 1], fh: [1.5, 2.0], size: [2.4, 3.2], gap: 15, curb: true,
  },
  radioactive: {
    walls: [M.metal, M.rockDark], bands: M.toxic, roof: 'flat', roofMat: M.metal,
    trim: M.toxic, glow: M.toxic, floors: [1, 3], fh: [1.25, 1.7], size: [2.2, 3.0], gap: 13, curb: false,
  },
  crystal: {
    walls: [M.rockDark, M.rock], bands: M.rockDark, roof: 'spire', roofMat: M.crystal,
    trim: M.crystal, glow: M.crystal, floors: [1, 2], fh: [1.6, 2.2], size: [2.0, 2.8], gap: 13, curb: true,
  },
  frost: {
    walls: [M.snow, M.rock], bands: M.snow, roof: 'dome', roofMat: M.snow,
    trim: M.crystal, glow: M.crystal, floors: [1, 2], fh: [1.35, 1.8], size: [2.4, 3.2], gap: 14, curb: true,
  },
  shadow: {
    walls: [M.rockDark, M.boulder], bands: M.statueDark, roof: 'gable', roofMat: M.rockDark,
    trim: M.statueDark, glow: M.rune, floors: [1, 3], fh: [1.4, 1.9], size: [2.2, 3.0], gap: 14, curb: false,
  },
  neon: {
    walls: [M.rockDark, M.metal], bands: M.neon, roof: 'flat', roofMat: M.neon,
    trim: M.neon, glow: M.neon, floors: [1, 4], fh: [1.15, 1.5], size: [2.2, 3.0], gap: 12, curb: false,
  },
  dream: {
    walls: [M.cloud, M.cotton], bands: M.candyCloud, roof: 'dome', roofMat: M.cotton,
    trim: M.candyCloud, glow: M.candyCloud, floors: [1, 2], fh: [1.4, 1.9], size: [2.6, 3.4], gap: 15, curb: false,
  },
  sugarcloud: {
    walls: [M.candyCream, M.cloud], bands: M.cotton, roof: 'cone', roofMat: M.cotton,
    trim: M.gold, glow: M.crystal, floors: [1, 3], fh: [1.4, 1.9], size: [2.4, 3.2], gap: 14, curb: true,
  },
  prismatica: {
    walls: [M.cosmic, M.cloud], bands: M.neon, roof: 'spire', roofMat: M.crystal,
    trim: M.neon, glow: M.crystal, floors: [1, 3], fh: [1.3, 1.8], size: [2.2, 3.0], gap: 13, curb: false,
  },
  spectrum: {
    walls: [M.cloud, M.cotton], bands: M.candyCloud, roof: 'spire', roofMat: M.candy,
    trim: M.gold, glow: M.crystal, floors: [1, 2], fh: [1.4, 1.9], size: [2.4, 3.2], gap: 14, curb: false,
  },
  opalmoon: {
    walls: [M.candyCream, M.cloud], bands: M.candyCloud, roof: 'dome', roofMat: M.cotton,
    trim: M.gold, glow: M.crystal, floors: [1, 2], fh: [1.3, 1.8], size: [2.4, 3.4], gap: 15, curb: true,
  },
  lullaby: {
    walls: [M.cloud, M.cosmic], bands: M.candyCloud, roof: 'spire', roofMat: M.candy,
    trim: M.gold, glow: M.crystal, floors: [1, 2], fh: [1.35, 1.9], size: [2.4, 3.2], gap: 14, curb: false,
  },
  toybox: {
    walls: [M.candyCream, M.crystal], bands: M.candy, roof: 'flat', roofMat: M.candy,
    trim: M.gold, glow: M.crystal, floors: [2, 3], fh: [1.25, 1.7], size: [2.2, 3.0], gap: 13, curb: true,
  },
  pastelcloudway: {
    walls: [M.candyCream, M.candyCloud], bands: M.candyCloud, roof: 'spire', roofMat: M.candy,
    trim: M.gold, glow: M.crystal, floors: [1, 2], fh: [1.3, 1.9], size: [2.4, 3.2], gap: 14, curb: false,
  },
  berryswirl: {
    walls: [M.candy, M.caramel], bands: M.candyCream, roof: 'dome', roofMat: M.caramel,
    trim: M.gold, glow: M.candy, floors: [1, 2], fh: [1.25, 1.8], size: [2.3, 3.1], gap: 14, curb: true,
  },
  starlightcrochet: {
    walls: [M.cosmic, M.cloud], bands: M.crystal, roof: 'spire', roofMat: M.rune,
    trim: M.gold, glow: M.crystal, floors: [1, 2], fh: [1.35, 1.95], size: [2.4, 3.2], gap: 15, curb: false,
  },
  sugarrush: {
    walls: [M.candyCream, M.crystal], bands: M.candy, roof: 'flat', roofMat: M.candy,
    trim: M.crystal, glow: M.crystal, floors: [1, 2], fh: [1.2, 1.6], size: [2.2, 2.9], gap: 13, curb: true,
  },
  bubblegumbayou: {
    walls: [M.candyCream, M.cotton], bands: M.candyCloud, roof: 'dome', roofMat: M.candy,
    trim: M.crystal, glow: M.crystal, floors: [1, 2], fh: [1.3, 1.8], size: [2.3, 3.0], gap: 14, curb: true,
  },
  neonnectar: {
    walls: [M.cloud, M.candyCream], bands: M.neon, roof: 'spire', roofMat: M.crystal,
    trim: M.neon, glow: M.crystal, floors: [2, 3], fh: [1.25, 1.7], size: [2.2, 2.9], gap: 13, curb: false,
  },
  opaltundra: {
    walls: [M.snow, M.cloud], bands: M.snow, roof: 'dome', roofMat: M.crystal,
    trim: M.crystal, glow: M.crystal, floors: [1, 2], fh: [1.4, 1.9], size: [2.4, 3.2], gap: 14, curb: true,
  },
  cinnamonspire: {
    walls: [M.caramel, M.candyCream], bands: M.candy, roof: 'stepped', roofMat: M.caramel,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.3, 1.7], size: [2.3, 3.0], gap: 14, curb: true,
  },
  lagoonlace: {
    walls: [M.candyCream, M.crystal], bands: M.candyCloud, roof: 'dome', roofMat: M.crystal,
    trim: M.crystal, glow: M.crystal, floors: [1, 2], fh: [1.25, 1.7], size: [2.2, 2.9], gap: 14, curb: true,
  },
  peachparfait: {
    walls: [M.candyCream, M.caramel], bands: M.candy, roof: 'dome', roofMat: M.candy,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.3, 1.8], size: [2.3, 3.0], gap: 14, curb: true,
  },
  mintmeridian: {
    walls: [M.snow, M.crystal], bands: M.crystal, roof: 'spire', roofMat: M.crystal,
    trim: M.crystal, glow: M.crystal, floors: [2, 3], fh: [1.4, 1.9], size: [2.2, 2.9], gap: 13, curb: false,
  },
  violetvortex: {
    walls: [M.cosmic, M.cotton], bands: M.neon, roof: 'spire', roofMat: M.crystal,
    trim: M.neon, glow: M.crystal, floors: [1, 3], fh: [1.3, 1.8], size: [2.3, 3.1], gap: 14, curb: false,
  },
  rosereef: {
    walls: [M.candyCream, M.candy], bands: M.coral, roof: 'dome', roofMat: M.candy,
    trim: M.gold, glow: M.candy, floors: [1, 2], fh: [1.25, 1.7], size: [2.2, 2.9], gap: 14, curb: true,
  },
  lemonlane: {
    walls: [M.candyCream, M.snow], bands: M.gold, roof: 'flat', roofMat: M.gold,
    trim: M.crystal, glow: M.gold, floors: [1, 2], fh: [1.25, 1.7], size: [2.2, 2.9], gap: 13, curb: true,
  },
  frostfern: {
    walls: [M.snow, M.crystal], bands: M.snow, roof: 'spire', roofMat: M.crystal,
    trim: M.crystal, glow: M.crystal, floors: [1, 3], fh: [1.35, 1.9], size: [2.3, 3.0], gap: 14, curb: false,
  },
  amberautumn: {
    walls: [M.caramel, M.candyCream], bands: M.gold, roof: 'stepped', roofMat: M.caramel,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.3, 1.8], size: [2.3, 3.0], gap: 14, curb: true,
  },
  pearlpier: {
    walls: [M.cloud, M.snow], bands: M.crystal, roof: 'dome', roofMat: M.crystal,
    trim: M.crystal, glow: M.crystal, floors: [2, 3], fh: [1.3, 1.8], size: [2.3, 3.1], gap: 14, curb: true,
  },
  glitterswirl: {
    walls: [M.candyCream, M.candy], bands: M.candyCloud, roof: 'dome', roofMat: M.candy,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.25, 1.75], size: [2.3, 3.0], gap: 14, curb: true,
  },
  iridescent: {
    walls: [M.cloud, M.crystal], bands: M.crystal, roof: 'spire', roofMat: M.crystal,
    trim: M.gold, glow: M.crystal, floors: [1, 2], fh: [1.35, 1.9], size: [2.4, 3.2], gap: 14, curb: false,
  },
  candymoon: {
    walls: [M.candyCream, M.cotton], bands: M.candyCloud, roof: 'dome', roofMat: M.cotton,
    trim: M.gold, glow: M.crystal, floors: [1, 3], fh: [1.4, 1.95], size: [2.4, 3.2], gap: 15, curb: true,
  },
  candyfloss: {
    walls: [M.cosmic, M.candyCream], bands: M.candy, roof: 'cone', roofMat: M.cotton,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.3, 1.85], size: [2.3, 3.1], gap: 14, curb: false,
  },
  starglitter: {
    walls: [M.candyCream, M.candy], bands: M.candyCloud, roof: 'dome', roofMat: M.candy,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.3, 1.85], size: [2.4, 3.2], gap: 14, curb: false,
  },
  gummystars: {
    walls: [M.cloud, M.candyCream], bands: M.crystal, roof: 'spire', roofMat: M.crystal,
    trim: M.gold, glow: M.crystal, floors: [1, 3], fh: [1.35, 1.9], size: [2.3, 3.1], gap: 14, curb: true,
  },
  fruitparade: {
    walls: [M.candyCream, M.snow], bands: M.candyCloud, roof: 'cone', roofMat: M.cotton,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.25, 1.75], size: [2.2, 3.0], gap: 13, curb: true,
  },
  woolcosmos: {
    walls: [M.cotton, M.cosmic], bands: M.candy, roof: 'dome', roofMat: M.cosmic,
    trim: M.gold, glow: M.crystal, floors: [1, 2], fh: [1.3, 1.85], size: [2.2, 3.0], gap: 13, curb: false,
  },
  mallowswirl: {
    walls: [M.candyCream, M.candy], bands: M.candyCloud, roof: 'cone', roofMat: M.cotton,
    trim: M.crystal, glow: M.crystal, floors: [1, 2], fh: [1.25, 1.8], size: [2.3, 3.0], gap: 14, curb: true,
  },
  creamrainbow: {
    walls: [M.snow, M.candyCream], bands: M.candyCloud, roof: 'stepped', roofMat: M.candy,
    trim: M.gold, glow: M.crystal, floors: [1, 3], fh: [1.3, 1.85], size: [2.4, 3.1], gap: 14, curb: true,
  },
  woolrainbow: {
    walls: [M.candyCream, M.cotton], bands: M.coral, roof: 'dome', roofMat: M.cotton,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.35, 1.9], size: [2.3, 3.1], gap: 14, curb: false,
  },
  cuddlecloud: {
    walls: [M.cloud, M.candyCream], bands: M.candy, roof: 'cone', roofMat: M.candy,
    trim: M.gold, glow: M.crystal, floors: [1, 2], fh: [1.25, 1.75], size: [2.2, 2.9], gap: 13, curb: true,
  },
  silkveil: {
    walls: [M.cosmic, M.rock], bands: M.neon, roof: 'spire', roofMat: M.crystal,
    trim: M.neon, glow: M.crystal, floors: [1, 3], fh: [1.3, 1.8], size: [2.2, 3.0], gap: 13, curb: false,
  },
  starwish: {
    walls: [M.rockDark, M.cosmic], bands: M.gold, roof: 'dome', roofMat: M.crystal,
    trim: M.gold, glow: M.crystal, floors: [1, 2], fh: [1.4, 1.9], size: [2.3, 3.1], gap: 14, curb: false,
  },
  rainbowveil: {
    walls: [M.cosmic, M.rockDark], bands: M.coral, roof: 'flat', roofMat: M.neon,
    trim: M.coral, glow: M.crystal, floors: [1, 3], fh: [1.3, 1.8], size: [2.2, 3.0], gap: 13, curb: false,
  },
  sorbetcloud: {
    walls: [M.cloud, M.candyCream], bands: M.candyCloud, roof: 'cone', roofMat: M.cotton,
    trim: M.gold, glow: M.crystal, floors: [1, 2], fh: [1.35, 1.9], size: [2.4, 3.2], gap: 14, curb: false,
  },
  spirit: {
    walls: [M.wood, M.statue], bands: M.gold, roof: 'stepped', roofMat: M.leafDark,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.3, 1.7], size: [2.2, 3.0], gap: 14, curb: true,
  },
  sky: {
    walls: [M.cloud, M.statue], bands: M.gold, roof: 'stepped', roofMat: M.cloud,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.4, 1.9], size: [2.2, 3.0], gap: 15, curb: false,
  },
  ocean: {
    walls: [M.coral, M.sand], bands: M.candyCream, roof: 'dome', roofMat: M.coral,
    trim: M.candyCream, glow: M.crystal, floors: [1, 2], fh: [1.35, 1.8], size: [2.4, 3.2], gap: 14, curb: true,
  },
  desert: {
    walls: [M.sand, M.goldStone], bands: M.goldStone, roof: 'dome', roofMat: M.sand,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.5, 2.0], size: [2.2, 3.0], gap: 14, curb: true,
  },
  volcano: {
    walls: [M.rockDark, M.boulder], bands: M.magma, roof: 'gable', roofMat: M.rockDark,
    trim: M.magma, glow: M.magma, floors: [1, 2], fh: [1.4, 1.9], size: [2.2, 3.0], gap: 13, curb: false,
  },
  temple: {
    walls: [M.statue, M.goldStone], bands: M.gold, roof: 'stepped', roofMat: M.goldStone,
    trim: M.gold, glow: M.gold, floors: [1, 2], fh: [1.6, 2.1], size: [2.4, 3.2], gap: 14, curb: true,
  },
  galaxy: {
    walls: [M.cosmic, M.rockDark], bands: M.gem, roof: 'dome', roofMat: M.cosmic,
    trim: M.gem, glow: M.gem, floors: [1, 3], fh: [1.3, 1.75], size: [2.2, 3.0], gap: 13, curb: false,
  },
  rift: {
    walls: [M.boulder, M.rockDark], bands: M.cosmic, roof: 'spire', roofMat: M.cosmic,
    trim: M.cosmic, glow: M.cosmic, floors: [1, 2], fh: [1.5, 2.0], size: [2.0, 2.8], gap: 13, curb: false,
  },
  creator: {
    walls: [M.candyCream, M.statue], bands: M.statueDark, roof: 'flat', roofMat: M.candyCream,
    trim: M.statueDark, glow: M.crystal, floors: [1, 3], fh: [1.4, 1.8], size: [2.2, 3.0], gap: 14, curb: true,
  },
  farland: {
    walls: [M.mushroomStem, M.mushroom], bands: M.alienPurple, roof: 'dome', roofMat: M.mushroom,
    trim: M.alienPurple, glow: M.alienBlue, floors: [1, 2], fh: [1.4, 1.9], size: [2.4, 3.2], gap: 14, curb: false,
  },
  spaghetti: {
    walls: [M.spaghetti, M.caramel], bands: M.parmesan, roof: 'gable', roofMat: M.tomatoSauce,
    trim: M.parmesan, glow: M.meatball, floors: [1, 2], fh: [1.35, 1.8], size: [2.4, 3.2], gap: 14, curb: true,
  },
};

/* Candy realms share one sweet town builder but swap in their own sweets. */
const CANDY_TOWN_TONES = {
  candy: {
    body: [M.chocolate, M.caramel], band: M.candyCream, roof: M.cotton, finial: M.gumdrop,
    awning: M.candy, curb: M.candyCream, stripe: M.candy, cap: M.caramel, trunk: M.chocolate, glow: M.neon,
    canopies: [M.cotton, M.candy, M.candyCloud, M.caramel, M.gummy],
  },
  caneforest: {
    body: [M.candyCream, M.cotton], band: M.candy, roof: M.candy, finial: M.gumdrop,
    awning: M.candyCream, curb: M.candyCream, stripe: M.candy, cap: M.cotton, trunk: M.candyCream, glow: M.neon,
    canopies: [M.cotton, M.candy, M.candyCloud, M.gummy],
  },
  donut: {
    body: [M.caramel, M.chocolate], band: M.candyCream, roof: M.candy, finial: M.gumball,
    awning: M.candyCream, curb: M.caramel, stripe: M.candy, cap: M.candyCream, trunk: M.caramel, glow: M.candy,
    canopies: [M.caramel, M.candy, M.candyCloud],
  },
  chocolate: {
    body: [M.chocolate, M.caramel], band: M.caramel, roof: M.chocolate, finial: M.caramel,
    awning: M.caramel, curb: M.caramel, stripe: M.chocolate, cap: M.caramel, trunk: M.chocolate, glow: M.caramel,
    canopies: [M.chocolate, M.caramel, M.meatball],
  },
  lollipop: {
    body: [M.candy, M.cotton], band: M.candyCream, roof: M.coral, finial: M.gumdrop,
    awning: M.candyCream, curb: M.candyCream, stripe: M.coral, cap: M.candy, trunk: M.candyCream, glow: M.crystal,
    canopies: [M.coral, M.candy, M.crystal],
  },
  gummy: {
    body: [M.gummy, M.gumdrop], band: M.alienBlue, roof: M.gummy, finial: M.gumdrop,
    awning: M.alienPurple, curb: M.alienPurple, stripe: M.alienGreen, cap: M.gummy, trunk: M.gummy, glow: M.alienBlue,
    canopies: [M.gummy, M.gumdrop, M.alienBlue],
  },
};

/* Door, tube and town skins painted from the pastel sky references: a soft
 * cloud bank, a bold sweet cloud, a gold-star nebula and a neon moon sky.
 * Every level wears one, so its treehouse door and its town agree. */
// Each skin owns its own materials, so the realm's colour tint cannot reach
// them and every level keeps the colour its skin was painted with.
const SKY_SKINS = {
  cloudpastel: {
    wall: std(0xfff3fb), band: std(0xffb6e0), trim: std(0xffffff),
    glow: std(0xfff0b8, { emissive: 0x8a6a12, emissiveIntensity: 0.3 }), door: std(0xff8fca),
    roof: std(0xffc6ea), shell: 0xffc2e2, shellGlow: 0xff86c4,
    price: 4, currency: 'blossoms',
  },
  sweetcloud: {
    wall: std(0xe8f6ff), band: std(0xff5fa8), trim: std(0xffe2f2),
    glow: std(0xfff59a, { emissive: 0x8a6a12, emissiveIntensity: 0.3 }), door: std(0xff2f86),
    roof: std(0xffa8d8), shell: 0xffa9d8, shellGlow: 0xff5fa8,
    price: 6, currency: 'blossoms',
  },
  starry: {
    wall: std(0xf3e2ff), band: std(0xb98cff), trim: std(0xffd76a, { metalness: 0.35, roughness: 0.35 }),
    glow: std(0xfff2a8, { emissive: 0x8a6a12, emissiveIntensity: 0.35 }), door: std(0xffb0e0),
    roof: std(0x9b6bf0), shell: 0xd9c0ff, shellGlow: 0xa87bff,
    price: 8, currency: 'blossoms',
  },
  neonmoon: {
    wall: std(0xd8fbff), band: std(0x33e6d0), trim: std(0x8ff0ff, { emissive: 0x1d8fa0, emissiveIntensity: 0.4 }),
    glow: std(0x8ff0ff, { emissive: 0x1d8fa0, emissiveIntensity: 0.5 }), door: std(0xff79d8),
    roof: std(0x2ee6c8), shell: 0x9ff2ff, shellGlow: 0x2fc9e0,
    price: 10, currency: 'blossoms',
  },
};

const EGG_MATERIALS = {
  common: std(0x9fe3b0, { emissive: 0x285a37, emissiveIntensity: 0.25, roughness: 0.3 }),
  rare: std(0x8fd8ff, { emissive: 0x235b8a, emissiveIntensity: 0.35, roughness: 0.28 }),
  epic: std(0xc6a8ff, { emissive: 0x54338a, emissiveIntensity: 0.4, roughness: 0.25 }),
  legendary: std(0xffd36e, { emissive: 0x865014, emissiveIntensity: 0.45, roughness: 0.22 }),
};

const POWER_KINDS = [
  'magnet',
  'shield',
  'boost',
  'freeze',
  'spring',
  'glide',
  'dash',
  'collector',
  'rainbowDash',
  'crystalBooster',
  'doubleRewards',
  'luckyStar',
  'tripleXp',
  'rocket',
  'warp',
  'infiniteJump',
  'invisible',
  'megaCoin',
  'jetpack',
  'pollenBurst',
  'tidalFloat',
  'candyBurst',
  'roll',
  'sonic',
  'zipline',
  'pogo',
  'slowmo',
  'coinStorm',
  'autopilot',
  'doubleJump',
  'goldRush',
  'bulldoze',
  'lollipopLift',
  'donutDash',
  'cupcakeCrown',
  'burgerBlast',
  'chocoWave',
];

const POWER_COLORS = {
  jetpack: 0xff9f4a,
  magnet: 0xff7fbf,
  shield: 0x7ee6ff,
  boost: 0xffd34a,
  freeze: 0x8fd8ff,
  spring: 0x8ff0a8,
  glide: 0xbfa8ff,
  dash: 0xff7a4a,
  collector: 0xc6a8ff,
  rainbowDash: 0xff8fc2,
  crystalBooster: 0x8ff0ff,
  doubleRewards: 0xffd34a,
  luckyStar: 0xfff3a8,
  tripleXp: 0xbfa8ff,
  rocket: 0xff7a4a,
  warp: 0xa89aff,
  infiniteJump: 0xc6ffd6,
  invisible: 0xd8c8ff,
  megaCoin: 0xffd34a,
  pollenBurst: 0xa8ef78,
  tidalFloat: 0x66dff0,
  candyBurst: 0xff8fc2,
  roll: 0xa8ef78,
  sonic: 0xffe23a,
  zipline: 0x8ff0ff,
  pogo: 0xffd36e,
  slowmo: 0x8fd8ff,
  coinStorm: 0xffd34a,
  autopilot: 0x8ff0ff,
  doubleJump: 0xc6ffd6,
  goldRush: 0xffe27a,
  bulldoze: 0xff9f4a,
  lollipopLift: 0xff9fd6,
  donutDash: 0xffb3d9,
  cupcakeCrown: 0xffe0f0,
  burgerBlast: 0xffb347,
  chocoWave: 0x8b5a3c,
};

const BIOME_POWERUPS = {
  candy: ['candyBurst', 'candyMagnet', 'bubblegumShield', 'gummyBounce', 'sugarFever'],
  donut: ['candyBurst', 'sugarRush', 'candyMagnet', 'mintChill'],
  chocolate: ['candyBurst', 'shield', 'boost', 'megaCoin'],
  lollipop: ['candyBurst', 'rainbowDash', 'taffyTurbo', 'tripleSprinkle'],
  gummy: ['candyBurst', 'gummyBounce', 'bubblegumShield', 'candyComet'],
  caneforest: ['candyBurst', 'magnet', 'shield', 'spring'],
  chocolatelava: ['dash', 'rocket', 'candyBurst', 'pogo'],
  luckygalaxy: ['glide', 'jetpack', 'luckyStar', 'zipline', 'tripleXp'],
  palmie: ['pollenBurst', 'tidalFloat', 'zipline'],
  radioactive: ['pollenBurst', 'radio'],
  crystal: ['crystalBooster', 'collector'],
  frost: ['freeze', 'tidalFloat'],
  shadow: ['invisible', 'warp'],
  neon: ['dash', 'rainbowDash', 'sonic'],
  dream: ['glide', 'infiniteJump'],
  spirit: ['pollenBurst', 'collector'],
  sky: ['glide', 'jetpack', 'zipline'],
  ocean: ['tidalFloat', 'glide'],
  desert: ['boost', 'megaCoin'],
  volcano: ['dash', 'rocket', 'sonic'],
  temple: ['shield', 'luckyStar'],
  galaxy: ['warp', 'tripleXp', 'zipline'],
  rift: ['freeze', 'warp'],
  creator: ['rainbowDash', 'infiniteJump'],
  farland: ['candyBurst', 'warp', 'spring', 'shield'],
  spaghetti: ['candyBurst', 'magnet', 'spring', 'shield'],
};

const BIOME_BOUNCES = {
  candy: ['bounceGumdrop', 'candyBurst'],
  critterkingdom: ['bounceGumdrop', 'bounceGumball'],
  skycity: ['bounceGumdrop', 'bounceGumball'],
  donut: ['bounceGumball', 'candyBurst'],
  chocolate: ['bounceGumdrop', 'shield'],
  lollipop: ['tree', 'pollenBurst'],
  gummy: ['bounceGumdrop', 'spring'],
  caneforest: ['bounceGumdrop', 'candyBurst'],
  berry: ['bounceGumdrop', 'berry'],
  citrus: ['bounceGumdrop', 'candyBurst'],
  tropical: ['bounceGumdrop', 'spring'],
  chocolatelava: ['chocoBar', 'bounceGumdrop'],
  luckygalaxy: ['bounceCloud', 'glide'],
  palmie: ['bounceWater', 'tidalFloat'],
  radioactive: ['bounceWater', 'shield'],
  crystal: ['bounceCrystal', 'crystalBooster'],
  frost: ['bounceIce', 'spring'],
  shadow: ['bounceMushroom', 'pollenBurst'],
  neon: ['bouncePortal', 'dash'],
  dream: ['bounceCloud', 'glide'],
  spirit: ['tree', 'pollenBurst'],
  sky: ['bounceCloud', 'jetpack'],
  ocean: ['bounceWater', 'tidalFloat'],
  desert: ['bounceSand', 'spring'],
  volcano: ['bounceVent', 'rocket'],
  temple: ['bounceRune', 'shield'],
  galaxy: ['bouncePortal', 'tripleXp'],
  rift: ['bouncePortal', 'freeze'],
  creator: ['bouncePortal', 'rainbowDash'],
  farland: ['bounceAlienGummy', 'candyBurst'],
  spaghetti: ['bounceGumdrop', 'candyBurst'],
};

// Levels whose trail is a flowered meadow rather than a painted runway.
const GRASS_BIOMES = new Set(['palmie', 'spirit', 'radioactive', 'crystal', 'berry', 'citrus', 'tropical', 'savanna', 'maple', 'sakura', 'lavender', 'cloudforest', 'riceterrace', 'tundra', 'mangrove']);
// Sweet realms can lay their track on a gummy pour or a sugar crust instead of
// their usual ground. No new realm is made for them: it is a skin on the ones
// already there.
const SWEET_SKIN_BIOMES = new Set(['candy', 'donut', 'lollipop', 'gummy', 'caneforest', 'berry', 'citrus', 'chocolatelava']);
// The neon, dream and galaxy realms wear the rainbow pour; the deep-space
// realms wear the nebula.
const RAINBOW_SKIN_BIOMES = new Set(['neon', 'dream', 'luckygalaxy', 'spectrum']);

// Realms painted as a deep night sky. Their trails glow harder, because a dark
// sky hides a normal rim of light.
const DARK_SKY_BIOMES = new Set([
  'starwish', 'rainbowveil', 'silkveil', 'starlightcrochet', 'neonnectar', 'prismatica',
]);
const NEBULA_SKIN_BIOMES = new Set(['galaxy', 'rift', 'starlit', 'creator', 'temple', 'prismatica']);
// Glowing tile cities and molten vein valleys.
const PIXEL_SKIN_BIOMES = new Set(['neon', 'obsidian']);
const EMBER_SKIN_BIOMES = new Set(['volcano', 'chocolatelava']);
// Light rain and rose rain: night skies laid on the ground.
const LIGHT_SKIN_BIOMES = new Set(['starlit', 'obsidian']);
const ROSE_SKIN_BIOMES = new Set(['dream', 'luckygalaxy']);
// Rainbow-washed planks for the realms built out of wood.
const WOOD_SKIN_BIOMES = new Set(['bamboo', 'maple', 'mangrove', 'cloudforest']);
// Sunlit shallows, lagoons and wet shelves: the water realms.
const WATER_SKIN_BIOMES = new Set(['ocean', 'coral', 'saltflat', 'biolum', 'mangrove', 'riceterrace', 'opalmoon']);
// Printed patterns that suit particular families of realms.
const SWEET_PRINT_BIOMES = new Set(['candy', 'cake', 'donut', 'chocolate', 'lollipop', 'gummy', 'caneforest', 'chocolatelava', 'cottoncandy', 'bubblegum', 'marshmallow', 'icecream', 'cupcake', 'taffy', 'jelly', 'soda']);
// Candy-cloud hazards from the pastel sky level: they can turn up on any level.
const PASTEL_HAZARDS = ['citrusWheel', 'caneHurdle', 'caneBar', 'cloudBlocker', 'citrusWheel', 'candyTaxi'];
// The pastel look of the four plan stages. Every level can wear it, and the
// player picks the look from the LEVELS panel.
const PASTEL_LOOKS = [
  { id: 'pastel', name: 'Candy Dream', skyTop: 0x1b0d4a, skyMid: 0x3f1f7c, skyBot: 0x8a57bd, fog: 0x7a52b2, track: [0xffd4e9, 0xffe8c8, 0xd8f7eb, 0xd4ecff, 0xecd6ff], rail: [0xff6fae, 0xffd84a, 0x7ff0e0, 0xa8d0ff], accent: 0x9fe9ff },
  { id: 'berry', name: 'Dream Berry', skyTop: 0x241050, skyMid: 0x52257f, skyBot: 0x9a5cc6, fog: 0x8659be, track: [0xffc2d4, 0xffd8be, 0xfff1c9, 0xffcfd2, 0xf3c4fb], rail: [0xff62c8, 0xffe47a, 0xff8fb0, 0xc9a0ff], accent: 0xff9ee8 },
  { id: 'cosmos', name: 'Dream Cosmos', skyTop: 0x170b40, skyMid: 0x382070, skyBot: 0x7a4fc0, fog: 0x6e4aa8, track: [0xd8b4fe, 0xa5f3fc, 0xfbcfe8, 0xc7d2fe, 0x99f6e4], rail: [0xc084fc, 0x6ff0ff, 0xff7cd8, 0x93c5fd], accent: 0x8fe8ff },
  { id: 'sugar', name: 'Dream Sugar', skyTop: 0x200f52, skyMid: 0x4a237f, skyBot: 0x9a5ac8, fog: 0x8358bc, track: [0xa5f3fc, 0xfbcfe8, 0xfde68a, 0xbbf7d0, 0xddd6fe], rail: [0x6ff0ff, 0xff5fd8, 0xffe47a, 0xc084fc], accent: 0xffe48a },
];
export const pastelLook = (id) => PASTEL_LOOKS.find((l) => l.id === id) || null;
const GOLD_SKIN_BIOMES = new Set(['luckygalaxy', 'temple', 'creator']);
const GINGHAM_SKIN_BIOMES = new Set(['dream', 'sakura', 'berry', 'lavender', 'candy']);
const BOKEH_SKIN_BIOMES = new Set(['neon', 'rift', 'galaxy', 'starlit', 'luckygalaxy']);
const RED_SKIN_BIOMES = new Set(['volcano', 'obsidian', 'stormpeak']);
const LEOPARD_SKIN_BIOMES = new Set(['savanna', 'mesa']);
const BUTTERFLY_SKIN_BIOMES = new Set(['farland', 'dream', 'neon']);
const HALFTONE_SKIN_BIOMES = new Set(['neon', 'obsidian', 'rift']);
const CLOUD_SKIN_BIOMES = new Set(['temple', 'geyser']);
// Floors that can turn up on any level at all.
const UNIVERSAL_SKIN_BIOMES = new Set(BIOMES.map((b) => b.id));
// The candy-cloud artwork opens the sweet cloud realms on its pastel runway.
const LEAD_FLOORS = {
  candy: 'pastelSky',
  sugarcloud: 'pastelSky',
  sorbetcloud: 'pastelSky',
  // The newer realms open on their own floor, so the ground matches the sky.
  toybox: 'toyBlockPop',
  pastelcloudway: 'pastelCloudway',
  berryswirl: 'berrySwirlFloor',
  starlightcrochet: 'crochetCosmos',
  sugarrush: 'sugarRush',
  bubblegumbayou: 'bubblegumBayou',
  neonnectar: 'neonNectar',
  opaltundra: 'opalTundra',
  cinnamonspire: 'cinnamonSpire',
  lagoonlace: 'lagoonLace',
  peachparfait: 'peachParfait',
  mintmeridian: 'mintMeridian',
  violetvortex: 'violetVortex',
  rosereef: 'roseReef',
  lemonlane: 'lemonLane',
  frostfern: 'frostFern',
  amberautumn: 'amberAutumn',
  pearlpier: 'pearlPier',
  glitterswirl: 'glitterSwirl',
  iridescent: 'iridescentRibbon',
  candymoon: 'candyMoonDrift',
  candyfloss: 'candyflossNebula',
  starglitter: 'starglitterGalaxy',
  gummystars: 'gummyStarSky',
  fruitparade: 'fruitParadeGloss',
  woolcosmos: 'woolCosmos',
  mallowswirl: 'mallowSwirl',
  creamrainbow: 'creamRainbow',
  woolrainbow: 'woolRainbow',
  cuddlecloud: 'cuddleCloud',
  crystalcavernglaze: 'crystalCavernGlaze',
  bubblegumsodavolcano: 'bubblegumSodaVolcano',
  midnightbobabazaar: 'midnightBobaBazaar',
  waffleconeskyway: 'waffleConeSkyway',
  neonarcadetaffy: 'neonArcadeTaffy',
  winterfestivalfrosting: 'winterFestivalFrosting',
};
const FLOWER_MATS = [0xffffff, 0xffe6f2, 0xffb2d6, 0xa8d2ff, 0xc7b4ff, 0xfff0b0].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0 })
);
const FLOWER_CENTER_MAT = new THREE.MeshStandardMaterial({ color: 0xffd75e, roughness: 0.6, metalness: 0 });
const PEBBLE_MAT = new THREE.MeshStandardMaterial({ color: 0xcdc4bb, roughness: 0.9, metalness: 0 });

// Boosts that are not tied to any one realm, so every level can hand them out.
const ROAMING_POWERS = ['pogo', 'slowmo', 'coinStorm', 'autopilot', 'doubleJump', 'goldRush', 'bulldoze', 'ghostBane'];

const pickBiomePower = (biome) => {
  const signature = BIOME_POWERUPS[biome.id] || [];
  const sweetBiome = ['candy', 'donut', 'chocolate', 'lollipop', 'gummy', 'farland', 'spaghetti', 'caneforest', 'chocolatelava'].includes(biome.id);
  const roll = Math.random();
  // The roaming boosts appear in every level, sweet realms included.
  if (roll < 0.34) return pick(ROAMING_POWERS);
  if (signature.length && (sweetBiome || roll < 0.72)) return pick(signature);
  return pick(POWER_KINDS);
};

/**
 * Sample the light colour of a floor picture: the strongest hue in the tile,
 * pushed bright and saturated so it still reads as light on the road.
 */
const sampleSkinGlow = (tex) => {
  try {
    const image = tex && tex.image;
    if (!image || !image.width) return null;
    const size = 24;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    let vx = 0;
    let vy = 0;
    let sat = 0;
    let light = 0;
    let weight = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const l = (max + min) / 2;
      const d = max - min;
      if (d < 0.03) continue;
      let h = 0;
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
      const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      const w = 0.1 + s * s * 2.4;
      vx += Math.cos(h * Math.PI * 2) * w;
      vy += Math.sin(h * Math.PI * 2) * w;
      sat += s * w;
      light += l * w;
      weight += w;
    }
    if (!weight) return null;
    let hue = Math.atan2(vy, vx) / (Math.PI * 2);
    if (hue < 0) hue += 1;
    const color = new THREE.Color().setHSL(
      hue,
      Math.min(0.95, Math.max(0.62, (sat / weight) * 1.5)),
      Math.min(0.72, Math.max(0.56, light / weight)),
    );
    return color;
  } catch {
    return null;
  }
};

function captureBiomePalette(world) {
  const materials = new Set(Object.values(M));
  for (const material of [world.grassMaterial, world.glowMat, world.glowSideMat, world.glowSpriteMat, world.ringGlowMat]) {
    if (material) materials.add(material);
  }
  for (const material of world.ringPalette || []) materials.add(material);
  if (world.floraMats) for (const material of Object.values(world.floraMats)) materials.add(material);
  return [...materials]
    .filter((material) => material?.color?.isColor)
    .map((material) => ({
      material,
      color: material.color.clone(),
      emissive: material.emissive?.clone() || null,
    }));
}

function applyBiomePaletteTransition(transition, progress) {
  for (const entry of transition.from) {
    const target = transition.toByMaterial.get(entry.material);
    if (!target) continue;
    entry.material.color.copy(entry.color).lerp(target.color, progress);
    if (entry.emissive && target.emissive && entry.material.emissive) {
      entry.material.emissive.copy(entry.emissive).lerp(target.emissive, progress);
    }
  }
}

export class World {
  constructor(scene, textures) {
    this.scene = scene;
    this.tex = textures;
    this.grassMaterial = new THREE.MeshStandardMaterial({
      map: textures.grass,
      roughness: 0.94,
      metalness: 0,
    });
    this.fieldTexture = textures.field || null;
    this.grassy = false;
    // The six coat pictures the player sent. Each one wraps its own floor copy,
    // so a skin can be lifted off the floor again without touching the others.
    this.coatFloorTex = {};
    for (const [name, tex] of Object.entries(textures.coatFloorTex || {})) {
      if (!tex || !tex.clone) continue;
      this.coatFloorTex[name] = tex.clone();
      this.coatFloorTex[name].needsUpdate = true;
    }
    /** The coat pictures on the floor this realm wears, by their names. */
    this.floorCoats = [];
    // Neon glow shared by every platform in every realm: a bright rim, the
    // light that spills off the slab sides, and the halos over the edges.
    this.glowMat = new THREE.MeshBasicMaterial({
      color: 0x9ff4ff,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.glowSideMat = new THREE.MeshBasicMaterial({
      color: 0x9ff4ff,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.glowSpriteMat = new THREE.SpriteMaterial({
      map: this.tex.sparkle || null,
      color: 0x9ff4ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    // Rings and the level floor share this light: it takes the realm's gem
    // colour, pulled toward the colour of the floor of this stretch of level.
    this.ringGlowMat = new THREE.MeshBasicMaterial({
      color: 0x9ff4ff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    this.decoRings = [];
    this.ringPulse = 0;
    this.entryGlow = 0;
    // Dark realms get a stronger glow, so the trail still stands out.
    this.glowBoost = 1;
    this.groundSkins = [
      // The player's own coat pictures, on the floor of every realm.
      ...Object.entries(this.coatFloorTex)
        .map(([name, tex]) => ({ name: `coat-${name}`, tex, white: true, coat: true, for: UNIVERSAL_SKIN_BIOMES })),
      textures.gummyGround ? { name: 'gummy', tex: textures.gummyGround, lift: 0.3, for: SWEET_SKIN_BIOMES } : null,
      textures.sugarGround ? { name: 'sugar', tex: textures.sugarGround, lift: 0.66, for: SWEET_SKIN_BIOMES } : null,
      textures.rainbowGround ? { name: 'rainbow', tex: textures.rainbowGround, white: true, for: RAINBOW_SKIN_BIOMES } : null,
      textures.nebulaGround ? { name: 'nebula', tex: textures.nebulaGround, white: true, for: NEBULA_SKIN_BIOMES } : null,
      textures.pixelGround ? { name: 'pixel', tex: textures.pixelGround, white: true, for: PIXEL_SKIN_BIOMES } : null,
      textures.emberGround ? { name: 'ember', tex: textures.emberGround, white: true, for: EMBER_SKIN_BIOMES } : null,
      textures.lightGround ? { name: 'light', tex: textures.lightGround, white: true, for: LIGHT_SKIN_BIOMES } : null,
      textures.roseGround ? { name: 'rose', tex: textures.roseGround, white: true, for: ROSE_SKIN_BIOMES } : null,
      textures.woodGround ? { name: 'wood', tex: textures.woodGround, white: true, for: WOOD_SKIN_BIOMES } : null,
      textures.blushGround ? { name: 'blush', tex: textures.blushGround, white: true, for: WATER_SKIN_BIOMES } : null,
      textures.iridescentGround ? { name: 'iridescent', tex: textures.iridescentGround, white: true, for: WATER_SKIN_BIOMES } : null,
      textures.causticsGround ? { name: 'caustics', tex: textures.causticsGround, white: true, for: WATER_SKIN_BIOMES } : null,
      textures.sunlitSeaGround ? { name: 'sunlitSea', tex: textures.sunlitSeaGround, white: true, for: WATER_SKIN_BIOMES } : null,
      textures.candyTileGround ? { name: 'candyTile', tex: textures.candyTileGround, white: true, for: SWEET_PRINT_BIOMES } : null,
      textures.gumdropGround ? { name: 'gumdrop', tex: textures.gumdropGround, white: true, for: SWEET_PRINT_BIOMES } : null,
      textures.gummyBearGround ? { name: 'gummyBear', tex: textures.gummyBearGround, white: true, for: SWEET_PRINT_BIOMES } : null,
      textures.goldStarGround ? { name: 'goldStar', tex: textures.goldStarGround, white: true, for: GOLD_SKIN_BIOMES } : null,
      textures.ginghamGround ? { name: 'gingham', tex: textures.ginghamGround, white: true, for: GINGHAM_SKIN_BIOMES } : null,
      textures.bokehGround ? { name: 'bokeh', tex: textures.bokehGround, white: true, for: BOKEH_SKIN_BIOMES } : null,
      textures.redStreakGround ? { name: 'redStreak', tex: textures.redStreakGround, white: true, for: RED_SKIN_BIOMES } : null,
      textures.leopardGround ? { name: 'leopard', tex: textures.leopardGround, white: true, for: LEOPARD_SKIN_BIOMES } : null,
      textures.butterflyGround ? { name: 'butterfly', tex: textures.butterflyGround, white: true, for: BUTTERFLY_SKIN_BIOMES } : null,
      textures.halftoneGround ? { name: 'halftone', tex: textures.halftoneGround, white: true, for: HALFTONE_SKIN_BIOMES } : null,
      textures.redCloudGround ? { name: 'redCloud', tex: textures.redCloudGround, white: true, for: CLOUD_SKIN_BIOMES } : null,
      textures.rainbowDripGround ? { name: 'rainbowDrip', tex: textures.rainbowDripGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.pastelCheckerGround ? { name: 'pastelChecker', tex: textures.pastelCheckerGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.puffyStarGround ? { name: 'puffyStar', tex: textures.puffyStarGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.gummyHeartGround ? { name: 'gummyHeart', tex: textures.gummyHeartGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.sweetShopGround ? { name: 'sweetShop', tex: textures.sweetShopGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.pastelFruitGround ? { name: 'pastelFruit', tex: textures.pastelFruitGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.galaxySwirlGround ? { name: 'galaxySwirl', tex: textures.galaxySwirlGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.kawaiiGround ? { name: 'kawaii', tex: textures.kawaiiGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.crochetGround ? { name: 'crochet', tex: textures.crochetGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.teddyGround ? { name: 'teddy', tex: textures.teddyGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.butterflyGlowGround ? { name: 'butterflyGlow', tex: textures.butterflyGlowGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.bubbleGround ? { name: 'bubble', tex: textures.bubbleGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.nebulaWashGround ? { name: 'nebulaWash', tex: textures.nebulaWashGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.starCloudGround ? { name: 'starCloud', tex: textures.starCloudGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.pastelBurstGround ? { name: 'pastelBurst', tex: textures.pastelBurstGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.rainbowSpiralGround ? { name: 'rainbowSpiral', tex: textures.rainbowSpiralGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.candyCuddleGround ? { name: 'candyCuddle', tex: textures.candyCuddleGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.candyFruitGround ? { name: 'candyFruit', tex: textures.candyFruitGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.candyStarGround ? { name: 'candyStar', tex: textures.candyStarGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.rainbowGummyGround ? { name: 'rainbowGummy', tex: textures.rainbowGummyGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.marshmallowSwirlGround ? { name: 'marshmallowSwirl', tex: textures.marshmallowSwirlGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.buttercreamGround ? { name: 'buttercream', tex: textures.buttercreamGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.rainbowRoadGround ? { name: 'rainbowRoad', tex: textures.rainbowRoadGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.crochetRainbowGround ? { name: 'crochetRainbow', tex: textures.crochetRainbowGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.starDustGround ? { name: 'starDust', tex: textures.starDustGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.rainbowNebulaGround ? { name: 'rainbowNebula', tex: textures.rainbowNebulaGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.glitterWaveGround ? { name: 'glitterWave', tex: textures.glitterWaveGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.vaporCloudGround ? { name: 'vaporCloud', tex: textures.vaporCloudGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.puzzleGround ? { name: 'puzzle', tex: textures.puzzleGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.toyBrickGround ? { name: 'toyBrick', tex: textures.toyBrickGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.rainbowBrickGround ? { name: 'rainbowBrick', tex: textures.rainbowBrickGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.bubbleGlitterGround ? { name: 'bubbleGlitter', tex: textures.bubbleGlitterGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.rainbowMistGround ? { name: 'rainbowMist', tex: textures.rainbowMistGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.moonCloudGround ? { name: 'moonCloud', tex: textures.moonCloudGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.lightRibbonGround ? { name: 'lightRibbon', tex: textures.lightRibbonGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.gemSparkleGround ? { name: 'gemSparkle', tex: textures.gemSparkleGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.swirlBowGround ? { name: 'swirlBow', tex: textures.swirlBowGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.violetNebulaGround ? { name: 'violetNebula', tex: textures.violetNebulaGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.flutterDustGround ? { name: 'flutterDust', tex: textures.flutterDustGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.petalFrostGround ? { name: 'petalFrost', tex: textures.petalFrostGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.glossStarGround ? { name: 'glossStar', tex: textures.glossStarGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.rainbowBeamGround ? { name: 'rainbowBeam', tex: textures.rainbowBeamGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.glitterSpiralGround ? { name: 'glitterSpiral', tex: textures.glitterSpiralGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.cosmicJellyGround ? { name: 'cosmicJelly', tex: textures.cosmicJellyGround, white: true, locked: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.mallowGlitterGround ? { name: 'mallowGlitter', tex: textures.mallowGlitterGround, white: true, locked: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.pearlBubbleGround ? { name: 'pearlBubble', tex: textures.pearlBubbleGround, white: true, locked: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.glitterSilkGround ? { name: 'glitterSilk', tex: textures.glitterSilkGround, white: true, locked: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.leopardPastelGround ? { name: 'leopardPastel', tex: textures.leopardPastelGround, white: true, when: 'weekend', for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.tieDyePopGround ? { name: 'tieDyePop', tex: textures.tieDyePopGround, white: true, when: 'sunset', for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.checkerGlossGround ? { name: 'checkerGloss', tex: textures.checkerGlossGround, white: true, when: 'day', for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.wishCloudGround ? { name: 'wishCloud', tex: textures.wishCloudGround, white: true, when: 'night', for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.lullabyStarGround ? { name: 'lullabyStar', tex: textures.lullabyStarGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.prismSmokeGround ? { name: 'prismSmoke', tex: textures.prismSmokeGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.spectrumCloudGround ? { name: 'spectrumCloud', tex: textures.spectrumCloudGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.opalGlassGround ? { name: 'opalGlass', tex: textures.opalGlassGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.silkMarbleGround ? { name: 'silkMarble', tex: textures.silkMarbleGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.wishStarTileGround ? { name: 'wishStarTile', tex: textures.wishStarTileGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.sashStarGround ? { name: 'sashStar', tex: textures.sashStarGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.sorbetFluffGround ? { name: 'sorbetFluff', tex: textures.sorbetFluffGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.rainbowSwirlGlowGround ? { name: 'rainbowSwirlGlow', tex: textures.rainbowSwirlGlowGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.moonStarGlowGround ? { name: 'moonStarGlow', tex: textures.moonStarGlowGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.planetPuffGround ? { name: 'planetPuff', tex: textures.planetPuffGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.orchidDreamGround ? { name: 'orchidDream', tex: textures.orchidDreamGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.bubbleGlowGround ? { name: 'bubbleGlow', tex: textures.bubbleGlowGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.starShineGround ? { name: 'starShine', tex: textures.starShineGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.glitterMarbleGround ? { name: 'glitterMarble', tex: textures.glitterMarbleGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.pastelRayGround ? { name: 'pastelRay', tex: textures.pastelRayGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.jigsawPastelGround ? { name: 'jigsawPastel', tex: textures.jigsawPastelGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.brickStudsPastelGround ? { name: 'brickStudsPastel', tex: textures.brickStudsPastelGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.rainbowBrickGlowGround ? { name: 'rainbowBrickGlow', tex: textures.rainbowBrickGlowGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.checkerSoftGround ? { name: 'checkerSoft', tex: textures.checkerSoftGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.pastelSkyGround ? { name: 'pastelSky', tex: textures.pastelSkyGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.toyBlockPopGround ? { name: 'toyBlockPop', tex: textures.toyBlockPopGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.toyTrainGround ? { name: 'toyTrain', tex: textures.toyTrainGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.toyBalloonGround ? { name: 'toyBalloon', tex: textures.toyBalloonGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.toyDinoGround ? { name: 'toyDino', tex: textures.toyDinoGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.toyRocketGround ? { name: 'toyRocket', tex: textures.toyRocketGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.toyCrayonGround ? { name: 'toyCrayon', tex: textures.toyCrayonGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.toyRobotGround ? { name: 'toyRobot', tex: textures.toyRobotGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.toyKiteGround ? { name: 'toyKite', tex: textures.toyKiteGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.toyBallGround ? { name: 'toyBall', tex: textures.toyBallGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.toyBubblesGround ? { name: 'toyBubbles', tex: textures.toyBubblesGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.violetNebulaDriftGround ? { name: 'violetNebulaDrift', tex: textures.violetNebulaDriftGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.deepStarFieldGround ? { name: 'deepStarField', tex: textures.deepStarFieldGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.rainbowGalaxyBandGround ? { name: 'rainbowGalaxyBand', tex: textures.rainbowGalaxyBandGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.marbledNebulaCloudGround ? { name: 'marbledNebulaCloud', tex: textures.marbledNebulaCloudGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.pastelCloudwayGround ? { name: 'pastelCloudway', tex: textures.pastelCloudwayGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.berrySwirlFloorGround ? { name: 'berrySwirlFloor', tex: textures.berrySwirlFloorGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.crochetCosmosGround ? { name: 'crochetCosmos', tex: textures.crochetCosmosGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.sugarRushGround ? { name: 'sugarRush', tex: textures.sugarRushGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.bubblegumBayouGround ? { name: 'bubblegumBayou', tex: textures.bubblegumBayouGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.neonNectarGround ? { name: 'neonNectar', tex: textures.neonNectarGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.opalTundraGround ? { name: 'opalTundra', tex: textures.opalTundraGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.cinnamonSpireGround ? { name: 'cinnamonSpire', tex: textures.cinnamonSpireGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.lagoonLaceGround ? { name: 'lagoonLace', tex: textures.lagoonLaceGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.peachParfaitGround ? { name: 'peachParfait', tex: textures.peachParfaitGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.mintMeridianGround ? { name: 'mintMeridian', tex: textures.mintMeridianGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.violetVortexGround ? { name: 'violetVortex', tex: textures.violetVortexGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.roseReefGround ? { name: 'roseReef', tex: textures.roseReefGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.lemonLaneGround ? { name: 'lemonLane', tex: textures.lemonLaneGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.frostFernGround ? { name: 'frostFern', tex: textures.frostFernGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.amberAutumnGround ? { name: 'amberAutumn', tex: textures.amberAutumnGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.pearlPierGround ? { name: 'pearlPier', tex: textures.pearlPierGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.glitterSwirlGround ? { name: 'glitterSwirl', tex: textures.glitterSwirlGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.iridescentRibbonGround ? { name: 'iridescentRibbon', tex: textures.iridescentRibbonGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.candyMoonDriftGround ? { name: 'candyMoonDrift', tex: textures.candyMoonDriftGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.candyflossNebulaGround ? { name: 'candyflossNebula', tex: textures.candyflossNebulaGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.starglitterGalaxyGround ? { name: 'starglitterGalaxy', tex: textures.starglitterGalaxyGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.gummyStarSkyGround ? { name: 'gummyStarSky', tex: textures.gummyStarSkyGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.fruitParadeGlossGround ? { name: 'fruitParadeGloss', tex: textures.fruitParadeGlossGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.woolCosmosGround ? { name: 'woolCosmos', tex: textures.woolCosmosGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.mallowSwirlGround ? { name: 'mallowSwirl', tex: textures.mallowSwirlGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.creamRainbowGround ? { name: 'creamRainbow', tex: textures.creamRainbowGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.woolRainbowGround ? { name: 'woolRainbow', tex: textures.woolRainbowGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.cuddleCloudGround ? { name: 'cuddleCloud', tex: textures.cuddleCloudGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.crystalCavernGlazeGround ? { name: 'crystalCavernGlaze', tex: textures.crystalCavernGlazeGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.bubblegumSodaVolcanoGround ? { name: 'bubblegumSodaVolcano', tex: textures.bubblegumSodaVolcanoGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.midnightBobaBazaarGround ? { name: 'midnightBobaBazaar', tex: textures.midnightBobaBazaarGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.waffleConeSkywayGround ? { name: 'waffleConeSkyway', tex: textures.waffleConeSkywayGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.neonArcadeTaffyGround ? { name: 'neonArcadeTaffy', tex: textures.neonArcadeTaffyGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
      textures.winterFestivalFrostingGround ? { name: 'winterFestivalFrosting', tex: textures.winterFestivalFrostingGround, white: true, for: UNIVERSAL_SKIN_BIOMES } : null,
    ].filter(Boolean);
    this.biomeSkin = null;
    this.biomeId = '';
    // Every floor carries its own light colour, sampled from its own picture,
    // so the rails, rings and glow take the floor's colours in every realm.
    // Each floor's glow is sampled when a level first wears it, so boot
    // reads no floor pixels.
    // Locked floors stay out of the random pool until the player buys them.
    this.allGroundSkins = this.groundSkins;
    this.floorUnlocked = () => true;
    this.floorMood = 'day';
    // The player's own coat pictures are not picked for a level on their own;
    // they are put on the floor by the skin you wear (see setPlayerCoat).
    this.universalSkins = this.groundSkins.filter((skin) => skin.for === UNIVERSAL_SKIN_BIOMES && !skin.coat);
    this.playerCoatSkin = null;
    this.skinFloorMats = new Map();
    this.sectionSkin = null;
    this.nextFloorChange = 0;
    this.camera = textures.camera || null;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.pieces = [];
    this.obstacles = [];
    this.pickups = [];
    this.gates = [];
    // Set by the game: whether the level beyond a portal is unlocked.
    this.gateOpen = this.gateOpen || (() => true);
    this.biomeIndex = 0;
    this.biome = BIOMES[0];
    this.courseMode = 'biomes';
    this.paintedLevel = false;
    this.time = 0;
    this.playerS = 0;
    this.meltMaterials = {
      chocolate: new THREE.MeshStandardMaterial({ color: 0x5a2c1a, roughness: 0.2, metalness: 0.04, emissive: 0x2c1006, emissiveIntensity: 0.5 }),
      cocoa: new THREE.MeshStandardMaterial({ color: 0x3f1c12, roughness: 0.16, metalness: 0.05, emissive: 0x240b04, emissiveIntensity: 0.6 }),
      cotton: new THREE.MeshStandardMaterial({ color: 0xff8ec9, roughness: 0.18, metalness: 0.02, emissive: 0x8a2f5f, emissiveIntensity: 0.55 }),
    };
    this.melt = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), this.meltMaterials.chocolate);
    this.melt.rotation.x = -Math.PI / 2;
    this.melt.position.y = -13;
    this.melt.renderOrder = -1;
    this.root.add(this.melt);
    this.coinMat = new THREE.SpriteMaterial({
      map: textures.coin,
      transparent: true,
      depthWrite: false,
    });
    // Biome setup and the first track build happen in Game.resetRun(), right
    // after boot. Doing them here too built the first world twice.
  }

  /* ── lifecycle ─────────────────────────────────────────────── */

  reset() {
    for (const p of this.pieces) {
      this.root.remove(p.group);
      p.floorGeo?.dispose();
      p.floorGeos?.forEach((geometry) => geometry.dispose());
      p.routeMaterials?.forEach((material) => material.dispose());
      p.scenery?.userData.townGeos?.forEach((geometry) => geometry.dispose());
    }
    for (const o of this.obstacles) this.root.remove(o.mesh);
    for (const pk of this.pickups) this.removePickup(pk);
    for (const g of this.gates) this.root.remove(g.mesh);
    this.pieces = [];
    this.obstacles = [];
    this.pickups = [];
    this.gates = [];
    this.total = 0;
    this.cursor = { x: 0, z: 0 };
    this.yaw = 0;
    this.playerS = 0;
    this.recoveryQueue = [];
    this.recoveryStart = 0;
    this.serial = 1;
    for (const m of this.meltMountains || []) this.root.remove(m.group);
    this.meltMountains = [];
    for (const t of this.treeSlides || []) this.root.remove(t.group);
    this.treeSlides = [];
    this.nextTreeSlide = 60;
    this.nextSplit = 240;
    this.clearLaunchRig();
    this.nextPower = 175;
    this.nextBounce = 190;
    this.nextPetal = 130;
    this.caveTurnPending = false;
    this.nextMeatball = 105;
    this.nextEgg = 160;
    this.nextTreat = 210;
    this.nextFood = 150;
    this.nextTaxiFeed = 120;
    this.nextKey = 280;
    this.nextBooster = 230;
    // One spare cap per level, first one a little way into the run.
    this.nextCap = 130 + Math.random() * 90;
    this.rideMode = null;
    this.nextGate = this.planMeta ? this.planMeta.length : 760;
    this.nextSpecial = 260;
    this.specialIdx = 0;
    this.specialCycle = ['zip', 'cart', 'water'];
    this.bridgeTurnPending = false;
    this.straightsUntilCorner = 3;
    this.rollerPattern = 0;
    this.nextTurnDir = Math.random() < 0.5 ? -1 : 1;
    this.addStraight(64, true);
    while (this.total < GEN_AHEAD) this.grow();
    // One finish line per run, far enough that a good run has to earn it.
    this.finishS = 2500;
    this.buildFinishBanner();
  }

  /** A clean checkered finish banner across the road, at the end of a run. */
  buildFinishBanner() {
    if (this.finishBanner) {
      this.root.remove(this.finishBanner);
      this.finishBanner = null;
    }
    if (!this.finishS) return;
    // The banner can stand only once the road has reached the end of the run.
    // Without this it is built over the void past the first short stretch.
    if (this.total < this.finishS + 12) return;
    const frame = this.frameAt(this.finishS);
    const at = this.pointAt(this.finishS, 0, 0);
    const group = new THREE.Group();
    group.position.set(at.x, 0, at.z);
    group.rotation.y = -frame.yaw;
    const ink = std(0x3b2f4f, { roughness: 0.55 });
    // Two straight posts, each with a gold cap, so the frame reads at speed.
    for (const side of [-1, 1]) {
      const px = side * (TRACK_HALF + 0.55);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 6.4, 12), M.rail);
      post.position.set(px, 3.2, 0);
      post.castShadow = true;
      group.add(post);
      // A bigger gold cap with a warm halo, so both caps show from far away
      // and shine at night.
      const capMat = M.gold.clone();
      if (capMat.emissive) {
        capMat.emissive.set(0xffb733);
        capMat.emissiveIntensity = 0.85;
      }
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), capMat);
      cap.position.set(px, 6.55, 0);
      group.add(cap);
      if (this.tex.sparkle) {
        const capGlow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: this.tex.sparkle,
          color: 0xffd166,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }));
        capGlow.scale.set(2.0, 2.0, 1);
        capGlow.position.set(px, 6.55, 0);
        group.add(capGlow);
      }
    }
    // Two crisp rows of checkers: soft white against deep plum.
    const cols = 12;
    const cell = (TRACK_HALF * 2) / cols;
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const tile = new THREE.Mesh(new THREE.BoxGeometry(cell, 0.7, 0.16), (r + c) % 2 ? ink : M.cloud);
        tile.position.set(-TRACK_HALF + cell * (c + 0.5), 5.35 + r * 0.7, 0);
        group.add(tile);
      }
    }
    const trim = new THREE.Mesh(new THREE.BoxGeometry(TRACK_HALF * 2 + 0.6, 0.16, 0.2), M.gold);
    trim.position.set(0, 4.92, 0);
    group.add(trim);
    // The word FINISH on a cream plate, hung on the centre of the bar.
    // A slightly larger plate, so the word still reads from 60 m away.
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.55), new THREE.MeshBasicMaterial({
      map: this.finishSignTexture(), transparent: true, side: THREE.DoubleSide,
    }));
    sign.position.set(0, 5.7, 0.14);
    group.add(sign);
    this.root.add(group);
    this.finishBanner = group;
  }

  /** The word FINISH on a soft cream plate, drawn once and reused. */
  finishSignTexture() {
    if (this.finishSignTex) return this.finishSignTex;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    const r = 34;
    ctx.beginPath();
    ctx.moveTo(r, 6);
    ctx.lineTo(640 - r, 6);
    ctx.quadraticCurveTo(640 - 6, 6, 640 - 6, 6 + r);
    ctx.lineTo(640 - 6, 154 - r);
    ctx.quadraticCurveTo(640 - 6, 154, 640 - r, 154);
    ctx.lineTo(r, 154);
    ctx.quadraticCurveTo(6, 154, 6, 154 - r);
    ctx.lineTo(6, 6 + r);
    ctx.quadraticCurveTo(6, 6, r, 6);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 250, 242, 0.96)';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#ffcf45';
    ctx.stroke();
    ctx.fillStyle = '#3b2f4f';
    ctx.font = 'bold 88px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH', 320, 86);
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    this.finishSignTex = tex;
    return tex;
  }

  /** The newer realms each grow one recognisable plant or rock family, built
   *  from the shared low-poly parts and tinted from the realm's own palette. */
  addFlourish(scenery, x, z, side) {
    const id = this.biome.id;
    const FM = this.floraMats;
    if (!FM) return;
    // The pastel road keeps its sides soft: a lollipop, a candy cane, a star
    // or a berry, never the realm's own rocks and plants.
    if (this.courseMode === 'rolling') {
      this.addPastelProp(scenery, x, z, side);
      return;
    }
    const put = (mesh, mat, px, py, pz) => {
      mesh.material = mat;
      mesh.position.set(px, py, pz);
      mesh.castShadow = true;
      // Keep a compact list so only deliberately animated flora is visited
      // during the frame update; static scenery remains untouched.
      mesh.userData.floraMotion = { phase: rand(0, Math.PI * 2), biomeId: id };
      scenery.userData.motionMeshes ||= [];
      scenery.userData.motionMeshes.push(mesh);
      scenery.add(mesh);
      return mesh;
    };
    const stalk = (mat, rad, h, px, py, pz, tilt = 0) => {
      const m = put(new THREE.Mesh(cylGeo), mat, px, py, pz);
      m.scale.set(rad, h, rad);
      m.rotation.z = tilt;
      return m;
    };
    const blob = (mat, s, px, py, pz) => {
      const m = put(new THREE.Mesh(foliageGeo), mat, px, py, pz);
      m.scale.set(s, s * 0.82, s);
      return m;
    };
    const spike = (mat, rad, h, px, py, pz, tilt = 0, spin = 0) => {
      const m = put(new THREE.Mesh(coneGeo), mat, px, py, pz);
      m.scale.set(rad, h, rad);
      m.rotation.set(tilt, spin, tilt * 0.7);
      return m;
    };
    const slab = (mat, sx, sy, sz, px, py, pz) => {
      const m = put(new THREE.Mesh(boxGeo), mat, px, py, pz);
      m.scale.set(sx, sy, sz);
      return m;
    };
    // Crystal level types grow their design inside the level, beside
    // the track: shard clusters and stalactites in Amethyst Hollow,
    // tall spires and prism arches on Prism Peaks, split geode domes
    // and gem flowers in Geode Garden. Original code-drawn scenery.
    const crystalScenery = this.levelType?.scenery;
    if (crystalScenery === 'amethyst-hollow') {
      for (let i = 0; i < 5; i++) {
        spike(i % 2 ? FM.glow : FM.a, rand(0.28, 0.55), rand(1.1, 2.6),
          x + rand(-2.6, 2.6), rand(0.4, 1.0), z + rand(-2.6, 2.6), rand(-0.3, 0.3), rand(0, 3));
      }
      // Hanging stalactite shards and a lantern orb on a stone stalk.
      const hang = spike(FM.glow, 0.34, rand(1.2, 1.9), x + rand(-1.6, 1.6), rand(3.4, 4.4), z + rand(-1.6, 1.6), Math.PI, rand(0, 3));
      hang.rotation.x = Math.PI;
      stalk(FM.b, 0.09, 1.5, x + side * 1.2, 0.75, z + rand(-1.4, 1.4));
      blob(FM.glow, 0.34, x + side * 1.2, 1.65, z);
      return;
    }
    if (crystalScenery === 'prism-peaks') {
      const h = rand(3.2, 5.2);
      spike(FM.glow, rand(0.7, 1.05), h, x, h * 0.42, z, rand(-0.08, 0.08), rand(0, 3));
      spike(FM.a, rand(0.4, 0.65), h * 0.62, x + side * rand(1.2, 2.0), h * 0.26, z + rand(-1.4, 1.4), rand(-0.2, 0.2), rand(0, 3));
      // Leaning prism arch shard and a floating gem.
      spike(FM.c, 0.3, rand(2.2, 3.0), x - side * 1.5, 1.1, z + rand(-1, 1), side * 0.55, rand(0, 3));
      blob(FM.glow, rand(0.26, 0.4), x + rand(-1.8, 1.8), rand(2.2, 3.4), z + rand(-1.8, 1.8));
      return;
    }
    if (crystalScenery === 'geode-garden') {
      // Split geode dome: stone shell with crystal spikes inside.
      const dome = blob(FM.b, rand(1.1, 1.6), x, 0.35, z);
      dome.scale.y *= 0.72;
      for (let i = 0; i < 4; i++) {
        spike(i % 2 ? FM.glow : FM.c, rand(0.2, 0.38), rand(0.7, 1.4),
          x + rand(-0.7, 0.7), rand(0.6, 1.0), z + rand(-0.7, 0.7), rand(-0.35, 0.35), rand(0, 3));
      }
      // Gem flowers and crystal sprouts in the grass.
      for (let i = 0; i < 3; i++) {
        const px = x + rand(-2.6, 2.6);
        const pz = z + rand(-2.6, 2.6);
        stalk(FM.a, 0.055, 0.65, px, 0.32, pz);
        blob(FM.glow, 0.24, px, 0.78, pz);
        spike(FM.c, 0.16, 0.55, px + rand(-0.8, 0.8), 0.24, pz + rand(-0.8, 0.8), rand(-0.2, 0.2), rand(0, 3));
      }
      return;
    }
    if (id === 'savanna') {
      const h = rand(3.2, 4.6);
      stalk(FM.b, 0.22, h, x, h * 0.5, z);
      for (let i = 0; i < 3; i++) {
        const crown = blob(FM.a, rand(1.4, 2.2), x + rand(-1.1, 1.1), h + rand(-0.1, 0.3), z + rand(-1.1, 1.1));
        crown.scale.y = 0.26;
      }
      return;
    }
    if (id === 'bamboo') {
      const grove = 4 + Math.floor(Math.random() * 2);
      for (let i = 0; i < grove; i++) {
        const h = rand(3.4, 6.4);
        const bx = x + rand(-2.4, 2.4);
        const bz = z + rand(-2.4, 2.4);
        stalk(i % 2 ? FM.a : FM.b, 0.1, h, bx, h * 0.5, bz, rand(-0.05, 0.05));
        spike(FM.a, 0.09, 1.1, bx, h - 0.55, bz, rand(1.0, 1.5), rand(0, 3));
      }
      return;
    }
    if (id === 'maple' || id === 'sakura') {
      const h = rand(3.0, 4.8);
      stalk(FM.b, 0.24, h, x, h * 0.5, z);
      const blooms = id === 'sakura' ? 5 : 3;
      for (let i = 0; i < blooms; i++) {
        const mat = id === 'sakura' ? FM.c : i % 2 ? FM.a : FM.b;
        blob(mat, rand(1.0, 1.6), x + rand(-1.2, 1.2), h + rand(-0.3, 0.9), z + rand(-1.2, 1.2));
      }
      return;
    }
    if (id === 'lavender') {
      for (let i = 0; i < 7; i++) {
        const px = x + rand(-3.2, 3.2);
        const pz = z + rand(-3.2, 3.2);
        stalk(FM.b, 0.07, 0.7, px, 0.35, pz);
        spike(FM.c, 0.24, 0.7, px, 0.95, pz, rand(-0.12, 0.12), rand(0, 3));
      }
      return;
    }
    if (id === 'tundra') {
      for (let i = 0; i < 6; i++) {
        spike(FM.a, rand(0.2, 0.4), rand(0.24, 0.5), x + rand(-3, 3), 0.14, z + rand(-3, 3), rand(-0.2, 0.2), rand(0, 3));
      }
      blob(FM.b, rand(0.5, 0.9), x + side * rand(0.6, 2), 0.2, z + rand(-1.5, 1.5));
      return;
    }
    if (id === 'saltflat') {
      for (let i = 0; i < 3; i++) {
        const tile = slab(FM.c, rand(1.2, 2.2), 0.1, rand(1.2, 2.2), x + rand(-2.6, 2.6), 0.05, z + rand(-2.6, 2.6));
        tile.rotation.y = rand(0, 1);
      }
      const pool = put(new THREE.Mesh(icoGeo), M.water, x + rand(-2, 2), -0.1, z + rand(-2, 2));
      pool.scale.set(rand(1.6, 2.6), 0.06, rand(1.6, 2.6));
      return;
    }
    if (id === 'coral') {
      for (let i = 0; i < 3; i++) {
        spike(FM.c, rand(0.3, 0.55), rand(0.9, 1.7), x + rand(-2, 2), rand(0.4, 0.8), z + rand(-2, 2), rand(-0.2, 0.2), rand(0, 3));
      }
      for (let i = 0; i < 2; i++) {
        stalk(FM.a, rand(0.16, 0.26), rand(0.7, 1.3), x + rand(-2.2, 2.2), 0.45, z + rand(-2.2, 2.2), rand(-0.15, 0.15));
      }
      return;
    }
    if (id === 'geyser') {
      const mound = put(new THREE.Mesh(icoGeo), M.rock, x, 0.2, z);
      mound.scale.set(rand(1.2, 2), rand(0.5, 0.9), rand(1.2, 2));
      for (let i = 0; i < 3; i++) {
        const steam = blob(FM.c, rand(0.5, 0.85), x + rand(-0.8, 0.8), rand(1.0, 2.0), z + rand(-0.8, 0.8));
        steam.scale.y *= 0.7;
      }
      return;
    }
    if (id === 'cloudforest') {
      const h = rand(4.0, 6.2);
      const trunk = stalk(FM.b, 0.26, h, x, h * 0.5, z);
      trunk.rotation.z = rand(-0.05, 0.05);
      for (let i = 0; i < 3; i++) {
        blob(FM.a, rand(1.1, 1.8), x + rand(-1.4, 1.4), h * 0.72 + i * 0.5, z + rand(-1.4, 1.4));
      }
      for (let i = 0; i < 4; i++) {
        stalk(FM.a, 0.05, rand(0.8, 1.8), x + rand(-1.2, 1.2), h * 0.55, z + rand(-1.2, 1.2), rand(-0.1, 0.1));
      }
      return;
    }
    if (id === 'riceterrace') {
      for (let i = 0; i < 3; i++) {
        const y = 0.15 + i * 0.24;
        const step = slab(FM.b, rand(2.0, 2.8) - i * 0.4, 0.14, rand(1.6, 2.4), x + side * (i * 0.5), y, z + rand(-1.2, 1.2));
        step.rotation.y = rand(0, 0.6);
        const water = slab(M.water, step.scale.x * 0.92, 0.03, step.scale.z * 0.92, x + side * (i * 0.5), y + 0.1, z + rand(-0.1, 0.1));
        water.rotation.y = step.rotation.y;
      }
      return;
    }
    if (id === 'biolum') {
      for (let i = 0; i < 3; i++) {
        stalk(FM.glow, 0.09, rand(0.7, 1.2), x + rand(-2, 2), 0.5, z + rand(-2, 2));
        blob(FM.glow, rand(0.3, 0.5), x + rand(-2, 2), rand(1.0, 1.5), z + rand(-2, 2));
      }
      return;
    }
    if (id === 'obsidian') {
      for (let i = 0; i < 4; i++) {
        spike(FM.b, rand(0.3, 0.6), rand(1.2, 2.6), x + rand(-2.4, 2.4), rand(0.5, 1.0), z + rand(-2.4, 2.4), rand(-0.4, 0.4), rand(0, 3));
      }
      return;
    }
    if (id === 'honeycomb') {
      for (let i = 0; i < 2; i++) {
        const h = rand(1.4, 2.4);
        stalk(FM.c, rand(0.5, 0.8), h, x + rand(-1.6, 1.6), h * 0.5, z + rand(-1.6, 1.6));
      }
      const drip = spike(FM.a, 0.24, 0.7, x + rand(-1, 1), 0.5, z + rand(-1, 1), Math.PI, 0);
      drip.position.y = 0.9;
      return;
    }
    if (id === 'mangrove') {
      const h = rand(2.4, 3.6);
      for (const dir of [-1, 1]) {
        stalk(FM.b, 0.12, 1.8, x + dir * 0.6, 0.55, z, dir * 0.7);
      }
      stalk(FM.b, 0.18, h, x, h * 0.5, z);
      blob(FM.a, rand(1.2, 1.9), x, h + 0.2, z);
      return;
    }
    if (id === 'stormpeak') {
      for (let i = 0; i < 3; i++) {
        spike(FM.b, rand(0.4, 0.8), rand(2.0, 4.2), x + rand(-2.6, 2.6), rand(1.0, 2.0), z + rand(-2.6, 2.6), rand(-0.18, 0.18), rand(0, 3));
      }
      return;
    }
    if (id === 'glacier') {
      for (let i = 0; i < 4; i++) {
        spike(FM.c, rand(0.3, 0.6), rand(1.2, 2.8), x + rand(-2.4, 2.4), rand(0.6, 1.2), z + rand(-2.4, 2.4), rand(-0.25, 0.25), rand(0, 3));
      }
      return;
    }
    if (id === 'mesa') {
      const layers = 4;
      for (let i = 0; i < layers; i++) {
        const w = 1.9 - i * 0.32;
        stalk(i % 2 ? FM.a : FM.b, w, rand(0.5, 0.85), x, 0.3 + i * 0.72, z);
      }
      return;
    }
    if (id === 'starlit') {
      for (let i = 0; i < 3; i++) {
        const px = x + rand(-2.6, 2.6);
        const pz = z + rand(-2.6, 2.6);
        stalk(FM.b, 0.06, 0.9, px, 0.45, pz);
        blob(FM.glow, rand(0.22, 0.38), px, 1.05, pz);
      }
      return;
    }
    if (id === 'mint') {
      for (let i = 0; i < 3; i++) {
        spike(FM.c, rand(0.24, 0.42), rand(0.7, 1.4), x + rand(-2, 2), rand(0.4, 0.7), z + rand(-2, 2), rand(-0.2, 0.2), rand(0, 3));
      }
      const pool = put(new THREE.Mesh(icoGeo), M.water, x + rand(-1.8, 1.8), -0.05, z + rand(-1.8, 1.8));
      pool.scale.set(rand(1.4, 2.4), 0.06, rand(1.4, 2.4));
      return;
    }
    if (id === 'geode') {
      for (let i = 0; i < 4; i++) {
        spike(i % 2 ? FM.c : FM.glow, rand(0.24, 0.5), rand(0.8, 1.8), x + rand(-2, 2), rand(0.4, 0.9), z + rand(-2, 2), rand(-0.35, 0.35), rand(0, 3));
      }
      return;
    }
  }

  setBiome(index, biomeOverride = null) {
    const raw = biomeOverride || BIOMES[index % BIOMES.length];
    this.customBiomeOverride = biomeOverride;
    const transitionFrom = this.biomeId && this.biomeId !== raw.id
      ? captureBiomePalette(this)
      : null;
    // Only the deliberately soft starter realms receive the pastel wash.
    // Dark, neon, icy, volcanic and other themed worlds keep their own colours.
    // The level type (Snowy Hills / Crystal Cave / Galaxy / Candy Kingdom)
    // dresses the palette, so worlds of eight levels visibly differ.
    const b = applyLevelType(usesPastelWash(raw.id) ? pastelBiome(raw) : raw, index % BIOMES.length);
    this.levelType = levelTypeForIndex(index % BIOMES.length);
    this.biomeRaw = raw;
    this.biome = b;
    // One of the plan stages owns its own sky, track and rails.
    this.stage = biomeOverride ? null : (isStageRealm(index) ? stageForRealm(index) : null);
    // Painted stages show their painted art as the level: the 3D deck, the
    // melt floor and the roadside scenery stay hidden so the painting shows.
    const wasPainted = this.paintedLevel;
    this.paintedLevel = !!(this.stage && this.stage.painted) || PAINTED_LEVEL_IDS.has(b.id);
    if (this.melt) this.melt.visible = !this.paintedLevel;
    // A painted level shows no pastel dream sky over the picture.
    if (this.paintedLevel && this.pastelSkyGroup) this.pastelSkyGroup.visible = false;
    // The rolling road art: bright candy land, or the pastel cloud castle.
    this.dreamArt = METRO_REALMS.has(b.id) ? 'metro' : CRITTER_REALMS.has(b.id) ? 'critter' : SKY_REALMS.has(b.id) ? 'sky' : this.stage && ['cloud', 'crystal', 'volcano', 'boba', 'waffle', 'neon', 'winter'].includes(this.stage.art) ? this.stage.art : 'candy';
    // Authored realms follow a written course of items, one row per distance.
    this.plan = PLAN_COURSES[b.id] || null;
    this.planCursor = 0;
    // The plan also sets the pace and the length of its own level. A stage
    // stage wins: its length, pace and props come from the stage list.
    this.planMeta = this.stage
      ? {
        speed: this.stage.speed,
        length: this.stage.length,
        props: PLAN_META[b.id]?.props,
        laneCount: PLAN_META[b.id]?.laneCount,
      }
      : PLAN_META[b.id] || null;
    // Authored showcase realms may opt into wider supported layouts; all existing
    // realms retain their established three-lane movement and course coordinates.
    this.laneCount = this.planMeta?.laneCount || 3;
    // Full plan speed: the fastest levels run at the pace written for them.
    // One floor picture now stretches over four road tiles, so the art runs
    // for about 18 m before it starts again.
    this.tileArtSpan = 4;
    this.tilePhases = [];
    // Tuned pace: a plan speed of 22 runs at 1.0. The fastest level (34) runs
    // at about 1.55, so the top end stays readable on a phone.
    this.planSpeed = this.planMeta ? this.planMeta.speed / 22 : 1;
    // A stage runs at its own pace; its plan speed matches that pace.
    if (this.stage) this.planSpeed = this.stage.speed / 26;
    // A new level entry rechecks the day and hour, so time floors come and go.
    this.refreshFloorSkins();
    // The pastel look paints the rails in its own four colours.
    const look = this.currentPastelLook();
    if (look) {
      M.rail.color.set(look.rail[0]).lerp(WHITE, 0.12);
      M.rim.color.set(look.rail[1]).lerp(WHITE, 0.3);
      M.pathEdge.color.set(look.rail[2] || look.accent);
    }
    if (!this.floraMats) {
      this.floraMats = {
        a: std(0xffffff),
        b: std(0xffffff),
        c: std(0xffffff),
        glow: std(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.3 }),
      };
    }
    this.floraMats.a.color.set(b.leaf);
    this.floraMats.b.color.set(b.leafDark);
    this.floraMats.c.color.set(b.blossom || b.crystal);
    this.floraMats.glow.color.set(b.crystal);
    this.floraMats.glow.emissive.set(new THREE.Color(b.crystal).multiplyScalar(0.6));
    // Cherry-blossom coins wear the realm's own blossom colour. A blossom
    // swatch is almost white, so deepen it until the five petals read against
    // the pastel ground. Realms with a plain white blossom borrow the colour
    // of their crystal instead, which is the accent that world is built on.
    const blossomHsl = { h: 0, s: 0, l: 0 };
    const leafHsl = { h: 0, s: 0, l: 0 };
    new THREE.Color(raw.blossom || raw.crystal).getHSL(blossomHsl);
    new THREE.Color(raw.leaf || raw.crystal).getHSL(leafHsl);
    // Most blossom swatches are white, so those realms take the hue of their
    // own foliage instead. Saturation and lightness come from the realm too, so
    // the flower stays bright but never fades into the pastel ground.
    const hue = blossomHsl.s >= 0.22 ? blossomHsl.h : leafHsl.h;
    this.coinMat.color.setHSL(hue, Math.min(0.9, Math.max(0.45, leafHsl.s)), 0.74);
    if (this.levelType?.coin) this.coinMat.color.set(this.levelType.coin);
    this.feverLook = false;
    this.coinColorBeforeFever = null;
    this.biomeIndex = index;
    this.biomeId = b.id;
    // Each realm exposes its own rolling encounter signature to course generation.
    this.biomeRollEncounter = biomeRollingEncounterForBiome(b.id);
    this.rideMode = null;
    const meltKey = ['candy', 'donut', 'lollipop', 'gummy'].includes(b.id)
      ? 'cotton'
      : b.id === 'chocolate'
        ? 'cocoa'
        : 'chocolate';
    if (this.melt) this.melt.material = this.meltMaterials[meltKey];
    this.meltName = b.id === 'caneforest'
      ? 'MOLTEN LAVA'
      : meltKey === 'cotton' ? 'HOT COTTON CANDY' : meltKey === 'cocoa' ? 'HOT COCOA' : 'HOT CHOCOLATE';
    M.floor.color.set(b.rock).lerp(WHITE, 0.24);
    M.floorAlt.color.set(b.rock).lerp(WHITE, 0.16);
    M.base.color.set(b.rockDark).multiplyScalar(0.72);
    M.rail.color.set(b.rock).lerp(WHITE, 0.18);
    M.seam.color.set(b.rockDark).lerp(WHITE, 0.15);
    M.rim.color.set(b.crystal).lerp(WHITE, 0.28);
    // A deep ink tint on the lane guides, so they read on very pale floors.
    M.lane.color.set(new THREE.Color(0x263747)).lerp(new THREE.Color(b.crystal), 0.22);
    M.leaf.color.set(b.leaf);
    M.leafDark.color.set(b.leafDark);
    M.crystal.color.set(b.crystal);
    M.crystal.emissive.set(new THREE.Color(b.crystal).multiplyScalar(0.45));
    M.statue.color.set(b.rock).lerp(WHITE, 0.35);
    M.rock.color.set(b.rockDark).lerp(WHITE, 0.2);
    M.rockDark.color.set(b.id === 'candy' ? 0x754451 : b.rockDark).lerp(WHITE, 0.08);
    M.water.color.set(b.crystal).lerp(new THREE.Color(0x38c6e0), 0.5);
    M.water.emissive.set(new THREE.Color(b.crystal).multiplyScalar(0.25));
    this.grassMaterial.color.set(b.grass);
    M.spaghetti.color.set(0xf0c452);
    this.updateCourseMaterials();
    // Grass levels run on the flowered meadow art.
    this.grassy = GRASS_BIOMES.has(b.id) && !!this.fieldTexture;
    if (this.grassy) {
      this.grassMaterial.map = this.fieldTexture;
      this.grassMaterial.color.set(b.grass).lerp(WHITE, 0.78);
    } else {
      this.grassMaterial.map = this.tex.grass;
    }
    // Some realms can wear a ground skin for the level: gummy or sugar on the
    // sweet realms, rainbow pour or nebula on the neon and deep-space ones.
    this.biomeSkin = null;
    const skins = this.groundSkins.filter((skin) => skin.for.has(b.id));
    // Every level entry wears a fresh floor from every skin it can take.
    if (skins.length) {
      let skin = skins[(Math.random() * skins.length) | 0];
      // Sweet cloud realms always start on the pastel runway floor.
      const leadSky = LEAD_FLOORS[b.id];
      const leadSkin = leadSky ? skins.find((s) => s.name === leadSky) : null;
      if (leadSkin) {
        skin = leadSkin;
      } else if (skins.length > 1 && skin.name === this.lastSkinName) {
        skin = skins[(skins.indexOf(skin) + 1) % skins.length];
      }
      this.lastSkinName = skin.name;
      this.biomeSkin = skin;
    } else {
      // No floor of its own: take a universal one, so the road never goes bare.
      this.biomeSkin = this.universalSkins[0] || null;
    }
    if (this.biomeSkin) {
      const own = this.biomeSkin;
      this.grassMaterial.map = this.skinTexture(own);
      // These textures either carry their own colours or take the realm grass.
      if (own.white) this.grassMaterial.color.set(0xffffff);
      else this.grassMaterial.color.set(b.grass).lerp(WHITE, own.lift);
    }
    // The playroom ground is toy brick, never the green felt of one floor.
    if (b.id === 'toybox') {
      const toyGround = this.allGroundSkins.find((skin) => skin.name === 'toyBlockPop');
      if (toyGround) {
        this.grassMaterial.map = this.skinTexture(toyGround);
        this.grassMaterial.color.set(0xffffff);
      }
    }
    // A worn coat picture lies on top of the floor, in every realm.
    if (this.playerCoatSkin) {
      this.grassMaterial.map = this.playerCoatSkin.tex;
      this.grassMaterial.color.set(0xffffff);
    }
    this.grassMaterial.needsUpdate = true;
    // The run starts on the level floor, then rolls new floors as you go.
    // The pastel runway realms keep their own floor for this first stretch.
    this.sectionSkin = LEAD_FLOORS[b.id] && this.biomeSkin ? this.biomeSkin : null;
    this.nextFloorChange = this.total;
    // The whole floor glows as the level begins, then settles to its colour.
    this.updateCourseMaterials();
    this.entryGlow = 1;
    this.decoRings = [];
    this.ringPulse = 0;
    // Fresh ring colours on every level entry, taken from this floor and realm.
    this.makeRingPalette();
    M.pit.color.set(b.id === 'volcano' ? 0x8c321f : 0x1b1424);
    M.pitRim.color.set(b.id === 'volcano' ? 0xff7542 : b.rock);
    M.pitRim.emissive.set(b.id === 'volcano' ? 0xa92e14 : 0x2a1a3a);
    if (transitionFrom) {
      const transitionTo = captureBiomePalette(this);
      // Start from the previous realm's palette, then blend the shared scenery
      // materials toward the new realm over a short, eased arrival.
      applyBiomePaletteTransition({ from: transitionFrom, toByMaterial: new Map(transitionTo.map((entry) => [entry.material, entry])) }, 0);
      this.biomeTransition = {
        from: transitionFrom,
        toByMaterial: new Map(transitionTo.map((entry) => [entry.material, entry])),
        elapsed: 0,
        duration: 2.4,
      };
    } else {
      this.biomeTransition = null;
    }
    this.refreshFuturePowerups();
    // Every level lays out its own zip line and its own Sonic pickups.
    this.nextZipline = this.total + rand(80, 170);
    // One spare cap floats somewhere in each level.
    this.nextCap = this.total + rand(120, 230);
    this.nextSonic = this.total + rand(45, 120);
    // Entering or leaving a painted stage changes the look of the road on the
    // pieces already built ahead. Update their 3D deck now, so the change is
    // clean at the portal line.
    if (wasPainted !== this.paintedLevel && this.pieces?.length) this.applyPaintedRoad();
    return b;
  }

  refreshFuturePowerups() {
    if (!this.pickups?.length) return;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pickup = this.pickups[i];
      if (pickup.kind !== 'power' || pickup.s <= this.playerS + 2) continue;
      const { s, lane, y } = pickup;
      this.removePickup(pickup);
      this.pickups.splice(i, 1);
      this.addPickup('power', s, lane, y, this.pickPowerKind());
    }
  }

  /** Holo Fever turns the drop coins to gold and back when it ends. */
  setFeverLook(on) {
    if (!this.coinMat) return;
    if (on === this.feverLook) return;
    this.feverLook = !!on;
    if (on) {
      this.coinColorBeforeFever = this.coinMat.color.clone();
      this.coinMat.color.set(0xffd34a);
    } else if (this.coinColorBeforeFever) {
      this.coinMat.color.copy(this.coinColorBeforeFever);
    }
  }

  setCourseMode(mode = 'biomes') {
    this.courseMode = mode === 'rolling' ? 'rolling' : 'biomes';
    // The pastel page sky belongs to the rolling road only.
    if ((this.courseMode !== 'rolling' || this.paintedLevel) && this.pastelSkyGroup) this.pastelSkyGroup.visible = false;
    else if (this.pastelSkyGroup) this.pastelSkyGroup.visible = true;
    this.paintRushRails();
    this.updateCourseMaterials();
  }

  /**
   * The pastel look for every level: a stage sky, its track colours and its
   * rails. 'auto' keeps the four plan stages on their own look and gives every
   * other level the first pastel look.
   */
  setPastelLook(id = 'auto') {
    this.pastelLookId = id || 'auto';
    this.pastel = id === 'auto' ? null : pastelLook(id);
    if (this.biome) {
      this.setBiome(this.biomeIndex || 0, this.customBiomeOverride || null);
    }
  }

  /** The look this level wears now. */
  currentPastelLook() {
    if (this.pastel) return this.pastel;
    // On auto, the level type paints the sky and track (stage levels keep
    // their stage look below, Candy Kingdom keeps the pastel dream).
    if (!this.stage && this.levelType?.look) return this.levelType.look;
    const n = this.stage ? this.stage.n : 0;
    return pastelLook(n === 1 || n === 5 ? 'pastel' : n === 2 ? 'berry' : n === 3 || n === 6 ? 'cosmos' : 'sugar') || PASTEL_LOOKS[0];
  }


  clearLaunchRig() {
    if (!this.launchRig) return;
    this.root.remove(this.launchRig);
    this.launchRig = null;
  }

  removePickup(pk) {
    this.root.remove(pk.mesh);
    if (pk.kind !== 'power') return;
    pk.mesh.traverse((object) => {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material?.dispose?.();
    });
  }

  addLaunchRig(kind, s) {
    this.clearLaunchRig();
    const rig = new THREE.Group();
    const frame = this.frameAt(s);
    const base = new THREE.Mesh(boxGeo, M.woodDark);
    base.scale.set(3.2, 0.28, 4.2);
    base.position.set(0, 0.16, 0);
    rig.add(base);

    if (kind === 'slingshot') {
      for (const side of [-1, 1]) {
        const fork = new THREE.Mesh(cylGeo, M.wood);
        fork.scale.set(0.3, 3.2, 0.3);
        fork.position.set(side * 1.05, 1.72, 0);
        fork.rotation.z = side * 0.12;
        rig.add(fork);
        const band = new THREE.Mesh(cylGeo, M.pathEdge);
        band.scale.set(0.075, 2.3, 0.075);
        band.rotation.z = Math.PI / 2;
        band.position.set(side * 1.05, 3.18, 0.08);
        rig.add(band);
      }
      const pouch = new THREE.Mesh(icoGeo, M.candy);
      pouch.scale.set(1.25, 0.44, 0.55);
      pouch.position.set(0, 1.35, 0.16);
      rig.add(pouch);
    } else if (kind === 'cannon') {
      const barrel = new THREE.Mesh(cylGeo, M.metal);
      barrel.scale.set(0.95, 2.7, 0.95);
      barrel.rotation.x = -Math.PI / 2;
      barrel.position.set(0, 1.02, 0.15);
      rig.add(barrel);
      const muzzle = new THREE.Mesh(ringGeo, M.gold);
      muzzle.scale.set(1.12, 1.12, 0.4);
      muzzle.position.set(0, 1.02, -1.15);
      rig.add(muzzle);
    } else if (kind === 'donut') {
      const dough = new THREE.Mesh(ringGeo, M.caramel);
      dough.scale.set(2.9, 2.9, 0.82);
      dough.position.set(0, 0.92, -0.35);
      rig.add(dough);

      const icing = new THREE.Mesh(ringGeo, M.candy);
      icing.scale.set(2.68, 2.68, 0.9);
      icing.position.set(0, 0.99, -0.39);
      rig.add(icing);

      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2;
        const sprinkle = new THREE.Mesh(boxGeo, i % 2 ? M.gold : M.crystal);
        sprinkle.scale.set(0.1, 0.32, 0.08);
        sprinkle.position.set(Math.cos(angle) * 1.12, 0.99 + Math.sin(angle) * 1.12, -0.14);
        sprinkle.rotation.z = -angle;
        rig.add(sprinkle);
      }

      for (let i = 0; i < 5; i++) {
        const z = -1.5 - i * 1.65;
        const y = 0.78 - i * 0.14;
        const slide = new THREE.Mesh(boxGeo, i % 2 ? M.candyCream : M.candy);
        slide.scale.set(2.7, 0.18, 1.85);
        slide.position.set(0, y, z);
        slide.rotation.x = -0.09;
        rig.add(slide);

        for (const side of [-1, 1]) {
          const rail = new THREE.Mesh(boxGeo, M.candyCream);
          rail.scale.set(0.16, 0.3, 1.8);
          rail.position.set(side * 1.28, y + 0.18, z);
          rail.rotation.x = -0.09;
          rig.add(rail);
        }
      }
    } else if (kind === 'board') {
      const springs = new THREE.Group();
      for (const x of [-0.82, 0.82]) {
        for (const z of [-0.78, 0.78]) {
          for (let coil = 0; coil < 4; coil++) {
            const spring = new THREE.Mesh(ringGeo, coil % 2 ? M.gold : M.crystal);
            spring.scale.set(0.5, 0.5, 0.7);
            spring.rotation.x = Math.PI / 2;
            spring.position.set(x, 0.38 + coil * 0.2, z);
            springs.add(spring);
          }
        }
      }
      rig.add(springs);

      const deck = new THREE.Mesh(boxGeo, M.wood);
      deck.scale.set(2.65, 0.24, 2.85);
      deck.position.set(0, 1.28, -0.3);
      deck.rotation.x = -0.08;
      rig.add(deck);
      const top = new THREE.Mesh(boxGeo, M.pathEdge);
      top.scale.set(2.45, 0.12, 2.6);
      top.position.set(0, 1.43, -0.32);
      top.rotation.x = -0.08;
      rig.add(top);
      for (const side of [-1, 1]) {
        const grip = new THREE.Mesh(boxGeo, M.gold);
        grip.scale.set(0.16, 0.035, 1.75);
        grip.position.set(side * 0.8, 1.51, -0.34);
        rig.add(grip);
      }
      const bumper = new THREE.Mesh(boxGeo, M.candy);
      bumper.scale.set(2.8, 0.22, 0.28);
      bumper.position.set(0, 1.45, -1.72);
      rig.add(bumper);
      const glow = new THREE.Mesh(ringGeo, M.crystal);
      glow.scale.set(2.1, 2.1, 0.28);
      glow.position.set(0, 0.08, -0.3);
      rig.add(glow);
    } else if (kind === 'cannonball') {
      const barrel = new THREE.Mesh(cylGeo, M.metal);
      barrel.scale.set(0.82, 2.3, 0.82);
      barrel.rotation.x = -Math.PI / 2 - 0.52;
      barrel.position.set(0, 1.25, 0.55);
      rig.add(barrel);
      const muzzle = new THREE.Mesh(ringGeo, M.gold);
      muzzle.scale.set(0.98, 0.98, 0.4);
      muzzle.rotation.x = -0.52;
      muzzle.position.set(0, 1.85, -0.3);
      rig.add(muzzle);
      for (let i = 0; i < 3; i++) {
        const ball = new THREE.Mesh(icoGeo, M.statueDark);
        ball.scale.setScalar(1.15);
        ball.position.set(-1.15 + i * 1.15, 0.62, -1.35);
        rig.add(ball);
      }
    } else if (kind === 'rocket') {
      const pad = new THREE.Mesh(cylGeo, M.metal);
      pad.scale.set(1.7, 0.24, 1.7);
      pad.position.y = 0.2;
      rig.add(pad);
      for (const side of [-1, 1]) {
        const tower = new THREE.Mesh(boxGeo, M.woodDark);
        tower.scale.set(0.16, 4.6, 0.16);
        tower.position.set(side * 1.75, 2.35, 0.7);
        rig.add(tower);
      }
      const arm = new THREE.Mesh(boxGeo, M.wood);
      arm.scale.set(3.5, 0.14, 0.14);
      arm.position.set(0, 4.15, 0.7);
      rig.add(arm);
      const jet = new THREE.Mesh(coneGeo, M.fire);
      jet.scale.set(0.6, 1.2, 0.6);
      jet.position.y = 0.95;
      rig.add(jet);
    } else if (kind === 'boomerang') {
      const post = new THREE.Mesh(boxGeo, M.wood);
      post.scale.set(0.22, 2.5, 0.22);
      post.position.set(0, 1.25, 1.2);
      rig.add(post);
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(boxGeo, M.statueDark);
        arm.scale.set(1.15, 0.15, 0.32);
        arm.position.set(side * 0.52, 2.6, 1.2);
        arm.rotation.z = side * 0.72;
        rig.add(arm);
      }
    } else if (kind === 'geyser') {
      const pool = new THREE.Mesh(cylGeo, M.water);
      pool.scale.set(1, 1, 1.5);
      pool.position.y = 0.3;
      rig.add(pool);
      const spray = new THREE.Mesh(coneGeo, M.foam);
      spray.scale.set(0.75, 2.3, 0.75);
      spray.position.set(0, 1.4, 0);
      rig.add(spray);
    } else if (kind === 'horseshoe') {
      // The lucky horseshoe: a giant golden charm standing over the trail.
      const shoe = new THREE.Mesh(new THREE.TorusGeometry(1, 0.19, 8, 26, Math.PI * 1.35), M.gold);
      shoe.scale.setScalar(1.95);
      shoe.rotation.z = -Math.PI * 0.175;
      shoe.position.set(0, 2.9, 0);
      shoe.castShadow = true;
      rig.add(shoe);
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(boxGeo, M.gold);
        leg.scale.set(0.34, 2.0, 0.34);
        leg.position.set(side * 1.66, 1.0, 0);
        rig.add(leg);
      }
      for (let i = 0; i < 7; i++) {
        const angle = -Math.PI * 0.18 + (i / 6) * Math.PI * 1.36;
        const stud = new THREE.Mesh(icoGeo, i % 2 ? M.crystal : M.cloud);
        stud.scale.setScalar(0.16);
        stud.position.set(Math.cos(angle) * 1.95, 2.9 + Math.sin(angle) * 1.95, 0);
        rig.add(stud);
      }
    } else {
      const deck = new THREE.Mesh(boxGeo, M.pathEdge);
      deck.scale.set(2.4, 0.38, 2.4);
      deck.position.set(0, 0.48, 0.1);
      rig.add(deck);
      const paddle = new THREE.Mesh(boxGeo, M.wood);
      paddle.scale.set(2.7, 0.34, 0.42);
      paddle.position.set(0, 1.25, 1.1);
      paddle.rotation.x = 0.18;
      rig.add(paddle);
    }

    rig.position.set(frame.x, 0, frame.z);
    rig.rotation.y = -frame.yaw;
    this.root.add(rig);
    this.launchRig = rig;
  }

  pickPowerKind() {
    return pickBiomePower(this.biome);
  }

  /** The rails, lane guides, rims and rings take the light of this level. */
  refreshLevelGlow() {
    const levelLight = this.levelLight();
    // A night sky pulls the eye away from the trail, so its glow runs hotter.
    this.glowBoost = DARK_SKY_BIOMES.has(this.biome?.id) ? 1.6 : 1;
    const boost = this.glowBoost;
    M.pathEdge.emissive.copy(levelLight).multiplyScalar(0.44 * boost);
    M.rail.emissive.copy(levelLight).multiplyScalar(0.52 * boost);
    M.lane.emissive.copy(levelLight).multiplyScalar(0.16 * boost);
    M.rim.emissive.copy(levelLight).multiplyScalar(0.46 * boost);
    if (this.glowMat) {
      const light = levelLight.clone().lerp(WHITE, 0.2);
      this.glowMat.color.copy(light);
      this.glowSideMat.color.copy(light);
      this.glowSpriteMat.color.copy(light);
      this.glowMat.opacity = Math.min(1, 0.65 * boost);
      this.glowSideMat.opacity = Math.min(1, 0.26 * boost);
      this.glowSpriteMat.opacity = Math.min(1, 0.55 * boost);
      if (this.ringGlowMat) this.ringGlowMat.color.copy(light);
    }
  }

  /**
   * The light colour of the level. It starts from the realm's own gem colour
   * and leans toward the floor the Puffle is running on, so the floor, the
   * rings and the rails take the colour of that biome and that floor.
   */
  levelLight() {
    const base = new THREE.Color(this.biome?.crystal || '#ffffff');
    const skin = this.sectionSkin || this.biomeSkin;
    if (!skin?.name) return base;
    // The colour comes from the floor picture itself, so each of the 87 floors
    // lights its own level in its own colours, in any realm.
    let tint = skin.glow;
    if (!tint) {
      let hash = 0;
      for (let i = 0; i < skin.name.length; i += 1) hash = (hash * 31 + skin.name.charCodeAt(i)) >>> 0;
      tint = new THREE.Color().setHSL((hash % 360) / 360, 0.7, 0.6);
    }
    // Mostly the floor colour, with a good share of the realm's gem behind it,
    // so the light shows both the floor and the realm it runs through.
    return tint.clone().lerp(base, 0.22).lerp(WHITE, 0.12);
  }

  updateCourseMaterials() {
    const b = this.biome;
    const runwayColor =
      b.id === 'volcano' ? 0x8b4b37
        : b.id === 'candy' ? 0xffd5ec
          : b.id === 'spaghetti' ? 0xe9bf60
            : b.id === 'desert' ? 0xe7d19c : 0xffdda0;
    M.path.color.set(runwayColor).lerp(new THREE.Color(b.crystal), b.id === 'volcano' ? 0.08 : 0.1);
    M.pathEdge.color.set(b.crystal).lerp(new THREE.Color(0xff91bd), 0.5);
    this.refreshLevelGlow();

    const palettes = {
      candy: [0xd96eaa, 0xffb5d8, 0xffd6a0],
      donut: [0xb96756, 0xffa3c6, 0xffd26e],
      chocolate: [0x56372f, 0x9a6546, 0xf0c78c],
      lollipop: [0x49a878, 0xff7dab, 0x63d9ef],
      gummy: [0x547e75, 0xa977bd, 0xf08db2],
      palmie: [0x5c9b4e, 0x83b85b, 0xc3bb72],
      radioactive: [0x83a83d, 0xacc94d, 0x568b67],
      crystal: [0x5faeaa, 0x83ccda, 0xa2a0d4],
      frost: [0x94bdcf, 0xe7f4f4, 0xb5d5e8],
      shadow: [0x7256ba, 0xb089eb, 0x44356f],
      neon: [0x3cd8bd, 0xff70d7, 0x64c9ff],
      dream: [0xc1a0ec, 0xffa5d6, 0xffe6a8],
      spirit: [0x70a882, 0xa9c781, 0x81bcb4],
      sky: [0x8bb8d1, 0xdde8e9, 0xd2bd83],
      ocean: [0x347e9e, 0x4ca6a2, 0x9cc9ce],
      desert: [0xb9945e, 0xd8bd79, 0x9eb18a],
      volcano: [0x774840, 0xb45b3e, 0xc58a4c],
      temple: [0xc1aa78, 0xe0ce96, 0xa89bba],
      galaxy: [0x534d85, 0x8d79b5, 0x6296b2],
      rift: [0x9a83d0, 0x65dcd1, 0xf18cca],
      creator: [0xf3d7ff, 0xffa9d7, 0x9eeaff],
      farland: [0x168fd2, 0x48cb76, 0x8859e8],
      spaghetti: [0xe8c05d, 0xc6533f, 0xf4dfa0],
    };
    const look = this.currentPastelLook();
    const colors = look ? look.track : palettes[b.id] || [0x75d9ff, 0xff92cc, 0xffd66e];
    // The lane tiles wear the floor picture of this level, so the floor the
    // player picked is the one they see under their feet while running.
    const skin = this.sectionSkin || this.biomeSkin;
    const skinTex = skin ? this.skinTexture(skin) : null;
    for (let i = 0; i < M.rushTiles.length; i++) {
      const tint = new THREE.Color(this.courseMode === 'rolling' ? colors[i] : [0x75d9ff, 0xff92cc, 0xffd66e][i]);
      const mat = M.rushTiles[i];
      if (mat.map !== skinTex) {
        mat.map = skinTex;
        mat.needsUpdate = true;
      }
      // With art on the tile the colour stays pure white, so the picture
      // keeps all of its own colours. Without art the tile stays pastel.
      if (skinTex) mat.color.set(0xffffff);
      else mat.color.copy(tint).lerp(WHITE, 0.5);
    }
    // Long floor art: each tile shows one slice of the picture, and four tiles
    // in a row make one full copy. The art runs about 18 m before it repeats.
    // The art sits on the long tiles, one picture per tile. Long tiles make the
    // picture cover more road, so the floor reads as longer art.
    this.tilePhases = [];
  }

  /* ── path maths ────────────────────────────────────────────── */

  frameAt(s) {
    const p = this.pieceAt(s);
    let x = 0;
    let z = 0;
    let yaw = 0;
    if (p) {
      if (p.type === 'straight') {
        const t = THREE.MathUtils.clamp(s - p.s0, 0, p.len);
        const f = fwdOf(p.yaw0);
        x = p.start.x + f[0] * t;
        z = p.start.z + f[1] * t;
        yaw = p.yaw0;
      } else if (p.type === 'roller') {
        const pointAt = (at) => {
          const u = THREE.MathUtils.clamp((at - p.s0) / p.len, 0, 1);
          const lateral = p.roller.lateral(u);
          const f = fwdOf(p.yaw0);
          const r = rightOf(p.yaw0);
          return {
            x: p.start.x + f[0] * (at - p.s0) + r[0] * lateral,
            z: p.start.z + f[1] * (at - p.s0) + r[1] * lateral,
          };
        };
        const point = pointAt(s);
        const before = pointAt(s - 0.08);
        const after = pointAt(s + 0.08);
        x = point.x;
        z = point.z;
        yaw = Math.atan2(after.x - before.x, before.z - after.z);
      } else {
        const phi = THREE.MathUtils.clamp((s - p.s0) / p.R, 0, QUARTER);
        yaw = p.yaw0 + p.turn * phi;
        const r = rightOf(yaw);
        x = p.center.x - r[0] * p.R * p.turn;
        z = p.center.z - r[1] * p.R * p.turn;
      }
    }
    return { x, z, yaw, right: rightOf(yaw), fwd: fwdOf(yaw) };
  }

  pieceAt(s) {
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      if (s >= p.s0 && s <= p.s1) return p;
    }
    if (!this.pieces.length) return null;
    if (s < this.pieces[0].s0) return this.pieces[0];
    return this.pieces[this.pieces.length - 1];
  }

  /** Which set piece ("run", "zip", "cart", "water") the path is in at s. */
  modeAt(s) {
    const p = this.pieceAt(s);
    return (p && p.mode) || 'run';
  }

  pointAt(s, lane = 0, y = 0) {
    const f = this.frameAt(s);
    return new THREE.Vector3(
      f.x + f.right[0] * lane * LANE_W,
      y,
      f.z + f.right[1] * lane * LANE_W
    );
  }

  /** The next corner within reach of the runner, if any. */
  upcomingTurn(s) {
    for (const p of this.pieces) {
      if (p.type !== 'corner') continue;
      const dist = p.s0 - s;
      if (dist >= -0.8 && dist < 24) return { dir: p.turn, dist, s: p.s0 };
      if (dist >= 24) break;
    }
    return null;
  }

  crossedCorner(prevS, s) {
    for (const p of this.pieces) {
      if (p.type !== 'corner') continue;
      if (prevS < p.s0 && s >= p.s0) return p;
      if (p.s0 > s) break;
    }
    return null;
  }

  /** Reveal the path ahead and drop everything the runner has left behind. */
  update(s) {
    this.playerS = s;
    let guard = 0;
    while (this.total < s + GEN_AHEAD && guard++ < 12) this.grow();

    for (const p of this.pieces) {
      if (p.scenery && p.s1 > s && p.s0 < s + GEN_AHEAD && p.biomeIndex !== this.biomeIndex) {
        this.populateScenery(p);
      }
      // The split rotators keep turning while you are on the trail.
      if (p.rotator) p.rotator.rotation.y = s * 0.9;
      // Helicopter rotors keep spinning over the tree houses.
      if (p.rotor) p.rotor.rotation.y = (s * 6.5) % (Math.PI * 2);
      // Biome flora gets a restrained, signature motion: leaves breathe,
      // coral drifts, crystals shimmer and candy props gently bounce.
      const movingFlora = p.scenery?.userData?.motionMeshes;
      if (movingFlora?.length) {
        const motionTime = s * 0.055;
        for (const mesh of movingFlora) {
          const base = mesh.userData.floraMotion;
          if (!base) continue;
          // Capture after the prop builder has applied its final shape/tilt.
          if (!base.initialized) {
            base.baseY = mesh.position.y;
            base.baseX = mesh.position.x;
            base.baseZ = mesh.position.z;
            base.baseRotationX = mesh.rotation.x;
            base.baseRotationY = mesh.rotation.y;
            base.baseRotationZ = mesh.rotation.z;
            base.baseScaleY = mesh.scale.y;
            base.initialized = true;
          }
          const pose = biomeSceneryMotion(base.biomeId, motionTime, base.phase);
          mesh.rotation.x = base.baseRotationX + pose.tilt;
          mesh.rotation.y = base.baseRotationY + pose.twist;
          mesh.rotation.z = base.baseRotationZ + pose.sway;
          mesh.position.x = base.baseX + pose.driftX;
          mesh.position.y = base.baseY + pose.bob;
          mesh.position.z = base.baseZ + pose.driftZ;
          mesh.scale.y = base.baseScaleY * pose.pulse;
        }
      }
    }

    while (
      this.pieces.length > 3 &&
      (this.pieces[0].s1 < s - KEEP_BEHIND ||
        (this.pieces.length > MAX_ACTIVE_PIECES && this.pieces[0].s1 < s))
    ) {
      const p = this.pieces.shift();
      this.root.remove(p.group);
      p.floorGeo?.dispose();
      p.floorGeos?.forEach((geometry) => geometry.dispose());
      p.scenery?.userData.townGeos?.forEach((geometry) => geometry.dispose());
      if (p.scenery) p.scenery.userData.townGeos = [];
    }
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      if (o.kind === 'launcher' && o.feedbackRing) {
        const pose = biomeSetPieceFeedbackPose(o.setPiece?.family, s * 0.9 + o.s * 0.013);
        o.marker.rotation.y = pose.spin;
        o.marker.scale.setScalar(pose.pulse);
        o.feedbackRing.rotation.z = -pose.spin * 0.72;
        const ringScale = 1 + pose.pulse * 0.08;
        o.feedbackRing.scale.set(2.35 * ringScale, 2.35 * ringScale, 0.72);
        for (let j = 0; j < o.feedbackBits.length; j += 1) {
          const bit = o.feedbackBits[j];
          const angle = bit.userData.feedbackAngle + pose.spin * 0.55;
          bit.position.set(Math.cos(angle) * 2.05, 0.42 + pose.bob + Math.sin(angle * 2 + pose.spin) * 0.12, Math.sin(angle) * 2.05);
          bit.rotation.y = -angle;
          bit.scale.setScalar(0.72 + pose.sparkle * 0.22);
        }
      }
      if (o.s < s - KEEP_BEHIND) {
        this.root.remove(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      if (pk.s < s - KEEP_BEHIND || (pk.taken && pk.s < s - 8)) {
        this.removePickup(pk);
        this.pickups.splice(i, 1);
      }
    }
    for (let i = this.gates.length - 1; i >= 0; i--) {
      const g = this.gates[i];
      if (g.s < s - 60) {
        this.root.remove(g.mesh);
        this.gates.splice(i, 1);
      }
    }
  }

  /** The chocolate petal that catches a fall, ringed by chocolate bears. */
  /** A chocolate petal pad lying flat on the deck, ringed by three bears. */
  buildPetalPad() {
    const group = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(foliageGeo, M.chocolate);
      petal.scale.set(1.18, 0.22, 0.82);
      petal.position.set(Math.cos(angle) * 0.82, 0.1, Math.sin(angle) * 0.82);
      petal.rotation.y = -angle;
      petal.receiveShadow = true;
      group.add(petal);
    }
    const core = new THREE.Mesh(ringGeo, M.caramel);
    core.scale.set(1.32, 1.32, 0.42);
    core.rotation.x = Math.PI / 2;
    core.position.y = 0.12;
    group.add(core);
    const disc = new THREE.Mesh(cylGeo, M.caramel);
    disc.scale.set(0.72, 0.18, 0.72);
    disc.position.y = 0.14;
    group.add(disc);
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * Math.PI * 2 + 0.4;
      const bear = new THREE.Group();
      bear.position.set(Math.cos(angle) * 1.85, 0.05, Math.sin(angle) * 1.85);
      bear.rotation.y = -angle + Math.PI / 2;
      const body = new THREE.Mesh(foliageGeo, M.chocolate);
      body.scale.set(0.38, 0.46, 0.37);
      body.position.y = 0.46;
      body.castShadow = true;
      bear.add(body);
      const head = new THREE.Mesh(foliageGeo, M.chocolate);
      head.scale.setScalar(0.27);
      head.position.y = 0.88;
      bear.add(head);
      const muzzle = new THREE.Mesh(foliageGeo, M.caramel);
      muzzle.scale.set(0.15, 0.11, 0.1);
      muzzle.position.set(0, 0.83, 0.23);
      bear.add(muzzle);
      for (const side of [-1, 1]) {
        const ear = new THREE.Mesh(foliageGeo, M.chocolate);
        ear.scale.setScalar(0.11);
        ear.position.set(side * 0.17, 1.05, 0);
        bear.add(ear);
        const arm = new THREE.Mesh(cylGeo, M.chocolate);
        arm.scale.set(0.09, 0.46, 0.09);
        arm.position.set(side * 0.31, 0.66, 0.05);
        arm.rotation.z = side * 1.2;
        bear.add(arm);
      }
      group.add(bear);
    }
    return group;
  }

  /** Nearest petal pad on the deck, or a fresh one laid a little way ahead. */
  petalRescue(s) {
    let best = null;
    for (const o of this.obstacles) {
      if (o.kind !== 'petal' || o.cleared) continue;
      const ds = o.s - s;
      if (ds < -16 || ds > 70) continue;
      if (!best || Math.abs(ds) < Math.abs(best.s - s)) best = o;
    }
    if (best) return best;
    const at = s + 14;
    this.addObstacle('petal', at, 0);
    return this.obstacles[this.obstacles.length - 1];
  }

  /** Shove a loose candy ball to one side so the runner can pass. */
  shoveObstacle(o, dir) {
    if (!o.pushable) return;
    o.pushVel = (dir || 1) * 11;
    o.pushCd = 0.28;
  }

  /** Drop everything generated past `s` so a fresh chain can be built there. */
  rewindTo(s) {
    const keep = [];
    for (const p of this.pieces) {
      if (p.s1 <= s + 0.001) {
        keep.push(p);
        continue;
      }
      this.root.remove(p.group);
      p.floorGeo?.dispose();
      p.floorGeos?.forEach((geometry) => geometry.dispose());
      p.scenery?.userData.townGeos?.forEach((geometry) => geometry.dispose());
    }
    this.pieces = keep;
    this.obstacles = this.obstacles.filter((o) => {
      if (o.s <= s + 0.001) return true;
      this.root.remove(o.mesh);
      return false;
    });
    for (const pk of [...this.pickups]) if (pk.s > s + 0.001) this.removePickup(pk);
    this.pickups = this.pickups.filter((pk) => pk.s <= s + 0.001);
    this.gates = this.gates.filter((g) => {
      if (g.s <= s + 0.001) return true;
      this.root.remove(g.mesh);
      return false;
    });
    const last = keep[keep.length - 1];
    this.total = last ? last.s1 : s;
    const frame = this.frameAt(Math.max(0.05, this.total - 0.05));
    this.cursor = { x: frame.x, z: frame.z };
    this.yaw = frame.yaw;
    if (this.playerS > this.total) this.playerS = this.total;
  }

  /**
   * The way back after a chocolate-petal catch: down a loop slide, round a
   * corner, through a tunnel, round another candy loop, then up onto an
   * elevated cliff that rejoins the trail.
   */
  planRecoveryRoute(fromS) {
    this.rewindTo(fromS);
    this.recoveryQueue = ['slide', 'corner', 'tunnel', 'loop', 'cliff'];
    this.recoveryStart = this.total;
    let guard = 0;
    while (this.recoveryQueue.length && guard++ < 8) this.grow();
    return { start: this.recoveryStart, end: this.total };
  }

  clearAhead(s, dist) {
    for (const o of this.obstacles) {
      if (o.s > s && o.s < s + dist) {
        o.cleared = true;
        o.mesh.visible = false;
      }
    }
  }

  /**
   * The dirt flower's way home: the trail itself climbs a mountain. A roller
   * piece with a mountain profile, dressed with rock shoulders and cream caps.
   */
  planMountainRoute(fromS) {
    this.rewindTo(fromS);
    this.recoveryQueue = [];
    const piece = this.addMeltMountainTrack(56);
    this.recoveryStart = piece.s0;
    let guard = 0;
    while (this.total < fromS + GEN_AHEAD && guard++ < 40) this.grow();
    return piece;
  }

  addMeltMountainTrack(len = 56) {
    this.addRoller(len, 'mountain');
    const piece = this.pieces[this.pieces.length - 1];
    this.clearAhead(piece.s0, len);
    this.dressMountain(piece);
    return piece;
  }

  /** Rock shoulders, cream caps and candy markers along a mountain trail. */
  dressMountain(piece) {
    const group = piece.group;
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.5) / 9;
      const s = piece.s0 + u * piece.len;
      const ground = this.groundHeight(s);
      const frame = this.frameAt(s);
      for (const side of [-1, 1]) {
        if (Math.random() < 0.3) continue;
        const off = TRACK_HALF + rand(2.4, 7.5);
        const scaleY = rand(3.2, 6.8);
        const rock = new THREE.Mesh(coneGeo, M.rock);
        rock.scale.set(rand(2.4, 4.8), scaleY, rand(2.4, 4.8));
        rock.position.set(
          frame.x + frame.right[0] * side * off,
          ground + scaleY * 0.45 - 0.6,
          frame.z + frame.right[1] * side * off
        );
        rock.rotation.y = rand(0, Math.PI);
        rock.name = 'meltmountain';
        group.add(rock);
        const cap = new THREE.Mesh(coneGeo, M.candyCream);
        cap.scale.set(rock.scale.x * 0.52, scaleY * 0.3, rock.scale.z * 0.52);
        cap.position.set(rock.position.x, rock.position.y + scaleY * 0.4, rock.position.z);
        cap.name = 'meltmountain';
        group.add(cap);
        if (Math.random() < 0.45) {
          const post = new THREE.Mesh(boxGeo, M.candy);
          post.scale.set(0.3, 1.1, 0.3);
          post.position.set(
            frame.x + frame.right[0] * side * (TRACK_HALF + 0.42),
            ground + 0.55,
            frame.z + frame.right[1] * side * (TRACK_HALF + 0.42)
          );
          post.name = 'meltmountain';
          group.add(post);
        }
      }
    }
  }

  /**
   * The new path a dirt flower lays down: two rock shoulders with a candy pass
   * between them, so the trail climbs over a mountain instead of under it.
   */
  addMeltMountain(s) {
    const group = new THREE.Group();
    const at = this.pointAt(s, 0, 0);
    const f = this.frameAt(s);
    group.position.set(at.x, at.y, at.z);
    // fwd is [x, z]: index 1 is the z part. Reading index 2 gave NaN and the
    // whole mountain never drew.
    group.rotation.y = Math.atan2(f.fwd[0], f.fwd[1]);
    for (const side of [-1, 1]) {
      const peak = new THREE.Mesh(coneGeo, M.rock);
      peak.scale.set(rand(6.2, 7.2), rand(9, 12), rand(6.2, 7.2));
      peak.position.set(side * rand(12.2, 13.2), 3.0, rand(-1.5, 1.5));
      peak.name = 'meltmountain';
      group.add(peak);
      const cap = new THREE.Mesh(coneGeo, M.candyCream);
      cap.scale.set(2.9, 2.6, 2.9);
      cap.position.set(peak.position.x, 8.0, peak.position.z);
      cap.name = 'meltmountain';
      group.add(cap);
      // A striped candy path climbing the shoulder beside the trail.
      const climb = new THREE.Mesh(boxGeo, M.candy);
      climb.scale.set(2.0, 0.2, 15);
      climb.position.set(side * 4.4, 0.5, 2.5);
      climb.rotation.z = side * 0.2;
      climb.name = 'meltmountain';
      group.add(climb);
    }
    // Glowing arch over the pass where the trail goes through.
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.32, 8, 22, Math.PI), M.crystal);
    arch.position.y = 4.6;
    arch.name = 'meltmountain';
    group.add(arch);
    this.root.add(group);
    if (!this.meltMountains) this.meltMountains = [];
    this.meltMountains.push({ s, group });
    return group;
  }

  /**
   * A treehouse over the trail with an open doorway, a loop-the-loop and a
   * chute out the top: running into it starts the slide ride.
   */
  /**
   * The pastel sky skin this level wears. The level's own name picks one of
   * the four looks and then shifts its hues a little, so every level has one
   * skin of its own and two levels never open the same door.
   */
  treehouseSkin() {
    const levelId = String((this.biome && this.biome.id) || 'candy');
    // A skin the player picked wins on every level. 'auto' lets each level
    // keep its own skin.
    const picked = this.pickedSkin && SKY_SKINS[this.pickedSkin] ? this.pickedSkin : null;
    const id = picked ? 'pick:' + picked : 'level:' + levelId;
    if (!this.skinCache) this.skinCache = new Map();
    const cached = this.skinCache.get(id);
    if (cached) return cached;
    let h = 0;
    for (let i = 0; i < levelId.length; i += 1) h = (h * 33 + levelId.charCodeAt(i)) % 9973;
    const keys = Object.keys(SKY_SKINS);
    const base = picked ? SKY_SKINS[picked] : SKY_SKINS[keys[h % keys.length]];
    // A small turn of the colour wheel, from -16 to +16 degrees. A picked skin
    // keeps the colours it was painted with.
    const turn = picked ? 0 : ((h % 33) - 16) / 360;
    const hsl = { h: 0, s: 0, l: 0 };
    const tint = (material) => {
      const out = material.clone();
      out.color.getHSL(hsl);
      out.color.setHSL((hsl.h + turn + 1) % 1, hsl.s, hsl.l);
      if (out.emissive) {
        out.emissive.getHSL(hsl);
        out.emissive.setHSL((hsl.h + turn + 1) % 1, hsl.s, hsl.l);
      }
      return out;
    };
    const shell = new THREE.Color(base.shell).offsetHSL(turn, 0, 0);
    const skin = {
      wall: tint(base.wall), band: tint(base.band), trim: tint(base.trim),
      glow: tint(base.glow), door: tint(base.door), roof: tint(base.roof),
      // A plain door colour for code that only needs the hex, like the
      // slide stripes and the portal light.
      doorHex: tint(base.door).color.getHex(),
      // Three.js colour offsetHSL returns a new colour; it does not change
      // the original. Keep the plain hex so the glass shell can read it.
      shell: shell.getHex(), shellGlow: shell.clone().offsetHSL(0.02, 0.25, -0.18).getHex(),
    };
    this.skinCache.set(id, skin);
    return skin;
  }

  /** The skin the player picked: one of the four, or 'auto' for one per level. */
  setDoorSkin(id) {
    this.pickedSkin = id && SKY_SKINS[id] ? id : null;
  }

  /** The four skins, for the shop cards. */
  doorSkinChoices() {
    return Object.entries(SKY_SKINS).map(([id, s]) => ({
      id,
      name: id === 'cloudpastel' ? 'Soft Cloud' : id === 'sweetcloud' ? 'Sweet Cloud' : id === 'starry' ? 'Gold Star' : 'Neon Moon',
      door: '#' + new THREE.Color(s.shell).getHexString(),
      wall: '#' + new THREE.Color(s.shell).offsetHSL(0, -0.25, 0.2).getHexString(),
      band: '#' + new THREE.Color(s.shellGlow).getHexString(),
      price: s.price, currency: s.currency,
    }));
  }

  addTreehouseSlide(s) {
    const group = new THREE.Group();
    const at = this.pointAt(s, 0, 0);
    const f = this.frameAt(s);
    group.position.set(at.x, at.y, at.z);
    // fwd is [x, z]: index 1 is the z part. Index 2 was undefined, so the
    // treehouse turned NaN and the whole slide stayed invisible.
    group.rotation.y = Math.atan2(f.fwd[0], f.fwd[1]);
    const [stripe] = this.caneColours();
    // The level's own skin picks the door and shell colours, so no two levels
    // open the same door.
    const skin = this.treehouseSkin();
    const cream = M.candyCream;
    const pink = new THREE.MeshStandardMaterial({ color: 0xffa8da, roughness: 0.5, emissive: 0x5a2548, emissiveIntensity: 0.32 });
    const wafer = new THREE.MeshStandardMaterial({ color: 0xd79a5c, roughness: 0.72 });
    const lit = new THREE.MeshStandardMaterial({ color: 0xfff0bd, emissive: 0xffb347, emissiveIntensity: 1.35, roughness: 0.4 });
    const put = (geometry, material, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0, shadow = false) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = shadow;
      mesh.name = 'treeslide';
      group.add(mesh);
      return mesh;
    };
    // Two frosted candy-cane posts holding the treehouse over the track.
    const postX = TRACK_HALF + 0.5;
    for (const side of [-1, 1]) {
      put(cylGeo, skin.wall, side * postX, 2.15, 0, 0.4, 4.5, 0.4, 0, 0, side * 0.02, true);
      for (let i = 0; i < 7; i += 1) {
        put(ringGeo, skin.band, side * postX, 0.6 + i * 0.56, 0, 0.46, 0.46, 0.16, Math.PI / 2);
      }
      put(cylGeo, cream, side * postX, 0.22, 0, 0.68, 0.36, 0.68, 0, 0, 0, true);
      put(icoGeo, M.gold, side * postX, 4.56, 0, 0.34, 0.34, 0.34);
      // Rungs up to the deck.
      for (let i = 0; i < 5; i += 1) {
        put(boxGeo, cream, side * postX, 0.75 + i * 0.72, 0.42, 0.58, 0.09, 0.09);
      }
      // A warm lantern hangs on the outside of each post.
      put(boxGeo, cream, side * (postX + 0.32), 4.05, 0.75, 0.9, 0.1, 0.1);
      put(cylGeo, M.gold, side * (postX + 0.68), 3.82, 0.75, 0.05, 0.42, 0.05);
      put(icoGeo, lit, side * (postX + 0.68), 3.52, 0.75, 0.3, 0.36, 0.3);
      put(coneGeo, pink, side * (postX + 0.68), 3.8, 0.75, 0.5, 0.5, 0.5, 0, Math.PI / 4, 0);
    }
    // Deck with a thick icing edge, soft drips and cream railings.
    const deckY = 4.4;
    put(boxGeo, cream, 0, deckY, 0, TRACK_HALF * 2 + 2.7, 0.28, 3.0, 0, 0, 0, true);
    for (const side of [-1, 1]) {
      put(boxGeo, pink, side * (TRACK_HALF + 1.42), deckY - 0.04, 0, 0.26, 0.46, 3.12, 0, 0, 0, true);
      put(boxGeo, pink, 0, deckY - 0.04, -1.54, TRACK_HALF * 2 + 3.1, 0.46, 0.26, 0, 0, 0, true);
      put(boxGeo, pink, 0, deckY - 0.04, 1.54, TRACK_HALF * 2 + 3.1, 0.46, 0.26, 0, 0, 0, true);
      put(boxGeo, cream, side * (TRACK_HALF + 1.26), deckY + 0.74, 0, 0.12, 0.12, 2.94);
      put(boxGeo, cream, side * (TRACK_HALF + 1.26), deckY + 0.4, 0, 0.1, 0.1, 2.94);
      for (let i = 0; i < 4; i += 1) {
        put(cylGeo, cream, side * (TRACK_HALF + 1.26), deckY + 0.38, -1.15 + i * 0.77, 0.11, 0.74, 0.11);
      }
    }
    // Icing drips hang from the deck edges. The front drips stay on the wings
    // so they never cross the open tunnel mouth.
    for (let i = 0; i < 12; i += 1) {
      const dx = -TRACK_HALF - 1.3 + i * ((TRACK_HALF * 2 + 2.6) / 11);
      const len = 0.16 + ((i * 7) % 5) * 0.035;
      put(icoGeo, pink, dx, deckY - 0.34 - len * 0.3, -1.64, 0.15, len, 0.15);
      if (Math.abs(dx) > 2.5) put(icoGeo, pink, dx, deckY - 0.34 - len * 0.3, 1.64, 0.15, len, 0.15);
    }
    // Bunting flags along the front lip of the deck.
    const flagMats = [pink, cream, M.gold, skin.band];
    for (let i = 0; i < 13; i += 1) {
      const fx = -TRACK_HALF - 1.35 + i * ((TRACK_HALF * 2 + 2.7) / 12);
      put(coneGeo, flagMats[i % flagMats.length], fx, deckY - 0.62, 1.7, 0.3, 0.42, 0.1, Math.PI, 0, 0);
    }
    // Cabin: cream walls with pink corner boards and a band at the base.
    put(boxGeo, skin.wall, 0, 5.34, -0.35, 3.7, 1.66, 2.2, 0, 0, 0, true);
    put(boxGeo, cream, 0, 4.63, -0.35, 3.86, 0.18, 2.36);
    for (const side of [-1, 1]) {
      put(boxGeo, pink, side * 1.82, 5.34, -0.35, 0.16, 1.66, 2.32);
    }
    // Round attic window.
    put(cylGeo, lit, 0, 5.95, 0.78, 0.5, 0.1, 0.5, Math.PI / 2, 0, 0);
    put(new THREE.TorusGeometry(0.52, 0.07, 8, 22), cream, 0, 5.95, 0.86, 1, 1, 1);
    // Two glowing windows with frames and wafer cross bars.
    for (const wx of [-1.05, 1.05]) {
      put(boxGeo, cream, wx, 5.42, 0.76, 0.98, 0.98, 0.12);
      put(boxGeo, lit, wx, 5.42, 0.85, 0.76, 0.76, 0.08);
      put(boxGeo, wafer, wx, 5.42, 0.9, 0.08, 0.76, 0.05);
      put(boxGeo, wafer, wx, 5.42, 0.9, 0.76, 0.08, 0.05);
      // A little flower box under each window.
      put(boxGeo, pink, wx, 4.82, 0.94, 1.0, 0.2, 0.3);
      for (let i = 0; i < 3; i += 1) {
        put(icoGeo, i % 2 ? M.gumdrop : cream, wx - 0.3 + i * 0.3, 4.99, 0.96, 0.15, 0.15, 0.15);
      }
    }
    // Roof: a soft striped cone with an icing band and a gold topper.
    put(coneGeo, skin.roof, 0, 6.72, -0.35, 2.9, 1.75, 2.3, 0, Math.PI / 4, 0, true);
    put(coneGeo, pink, 0, 6.6, -0.35, 3.02, 0.55, 2.42, 0, Math.PI / 4, 0);
    put(icoGeo, M.gold, 0, 7.66, -0.35, 0.24, 0.24, 0.24);
    // Chimney with a cotton-candy puff.
    put(cylGeo, wafer, 1.02, 7.05, -0.85, 0.42, 0.9, 0.42);
    put(ringGeo, cream, 1.02, 7.5, -0.85, 0.6, 0.6, 0.22, Math.PI / 2);
    for (const [dx, dy, dz, r] of [[0, 0.32, 0, 0.42], [-0.3, 0.18, 0.05, 0.28], [0.28, 0.2, -0.06, 0.3], [0.05, 0.6, 0.02, 0.28]]) {
      put(foliageGeo, M.cloud, 1.02 + dx, 7.72 + dy, -0.85 + dz, r, r * 0.8, r);
    }
    // The open doorway you run into: a wide glowing mouth with a candy
    // chute running down to the track so the slide entrance is unmissable.
    // The mouth sits under the deck and reaches down to the road, so the door
    // is a real way in and not a hoop floating over the track.
    const doorR = 1.95;
    const doorY = 2.25;
    const casing = new THREE.Mesh(new THREE.TorusGeometry(doorR, 0.4, 10, 28), skin.band);
    casing.position.set(0, doorY, 0.44);
    casing.castShadow = true;
    casing.name = 'treeslide';
    group.add(casing);
    const doorway = new THREE.Mesh(new THREE.TorusGeometry(doorR, 0.32, 8, 24), skin.door);
    doorway.position.set(0, doorY, 0.56);
    doorway.name = 'treeslide';
    group.add(doorway);
    // A soft rim inside the door, so the skin colour sits on the door only.
    const inner = new THREE.Mesh(new THREE.TorusGeometry(doorR, 0.12, 6, 24), skin.trim);
    inner.position.set(0, doorY, 0.68);
    inner.name = 'treeslide';
    group.add(inner);
    // A thick cream frosting frame around the door, with gold candy studs.
    put(new THREE.TorusGeometry(doorR + 0.48, 0.13, 8, 30), cream, 0, doorY, 0.32, 1, 1, 1, 0, 0, 0, true);
    for (let i = 0; i < 7; i += 1) {
      const a = (Math.PI * (0.18 + (i / 6) * 0.64));
      put(gemGeo, i % 2 ? M.gold : pink, Math.cos(a) * (doorR + 0.48), doorY + Math.sin(a) * (doorR + 0.48), 0.45, 0.18, 0.18, 0.18);
    }
    // A candy sill ties the frame to the deck under the runner's feet.
    const sill = new THREE.Mesh(boxGeo, pink);
    sill.scale.set(doorR * 2 + 1.1, 0.32, 0.8);
    sill.position.set(0, 0.16, 0.44);
    sill.name = 'treeslide';
    group.add(sill);
    for (const side of [-1, 1]) {
      put(icoGeo, M.gold, side * (doorR + 0.36), 0.3, 0.56, 0.3, 0.3, 0.3);
    }
    // A light ring inside the doorway, not a filled disc: the mouth stays open
    // and only its rim glows.
    const glow = new THREE.Mesh(
      new THREE.RingGeometry(doorR - 0.5, doorR - 0.05, 44),
      new THREE.MeshBasicMaterial({
        // A normal blend, not an additive one: additive light turned the whole
        // mouth white and hid the skin colour. The door is a THREE.Color, but
        // read it plainly so a non-colour never stops the level build.
        color: (skin.door && skin.door.color) || 0xffffff,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
        depthWrite: false,
      })
    );
    glow.position.set(0, doorY, 0.62);
    glow.name = 'treeslide';
    group.add(glow);
    // A candy half-tube over the road behind the mouth. The runner keeps the
    // open road below, and the sky no longer shows through the doorway.
    const shellSegs = 14;
    const shellR = doorR + 0.02;
    const shellY = doorY;
    const shellPos = [];
    const shellUv = [];
    const shellIdx = [];
    for (const z of [0.56, 7.6]) {
      for (let i = 0; i <= shellSegs; i += 1) {
        const a = (Math.PI * i) / shellSegs;
        shellPos.push(Math.cos(a) * shellR, shellY + Math.sin(a) * shellR, z);
        shellUv.push(i / shellSegs, z / 7.6);
      }
    }
    for (let i = 0; i < shellSegs; i += 1) {
      const a = i;
      const b = i + 1;
      const c = i + shellSegs + 1;
      const d = c + 1;
      shellIdx.push(a, c, b, b, c, d);
    }
    const shellGeo = new THREE.BufferGeometry();
    shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(shellPos, 3));
    shellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shellUv, 2));
    shellGeo.setIndex(shellIdx);
    shellGeo.computeVertexNormals();
    // The shell wears the level's door colour in candy stripes: the runner
    // looks up at these walls the whole way through, so the bands keep the
    // slide from reading as a plain pale tube. A pale door gets the level's
    // dark cane colour as its band, a deep door gets a cream band, so the
    // stripes always show.
    const doorC = new THREE.Color(skin.door.color);
    const doorLuma = 0.2126 * doorC.r + 0.7152 * doorC.g + 0.0722 * doorC.b;
    // Both sides stay THREE.Colors, so the stripe painter always gets a hex.
    const bandC = doorLuma > 0.5 ? new THREE.Color(stripe) : new THREE.Color(0xfff2fb);
    const stripeTex = slideStripeTexture(doorC.getHex(), bandC.getHex(), 4);
    const shellMat = new THREE.MeshStandardMaterial({
      map: stripeTex,
      emissiveMap: stripeTex,
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.62,
      roughness: 0.5,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    const shell = new THREE.Mesh(shellGeo, shellMat);
    shell.name = 'treeslide';
    group.add(shell);
    for (const side of [-1, 1]) {
      const chute = new THREE.Mesh(boxGeo, pink);
      chute.scale.set(0.26, 0.26, 3.6);
      chute.position.set(side * 1.75, 0.95, 2.4);
      chute.rotation.x = 0.62;
      chute.name = 'treeslide';
      group.add(chute);
    }
    const chuteBed = new THREE.Mesh(boxGeo, cream);
    chuteBed.scale.set(3.7, 0.16, 3.6);
    chuteBed.position.set(0, 0.55, 2.4);
    chuteBed.rotation.x = 0.62;
    chuteBed.name = 'treeslide';
    group.add(chuteBed);
    // The loop-the-loop the slide throws you through, with a soft pink halo.
    const loop = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.3, 8, 26), skin.band);
    loop.position.set(0, 3.0, 7.5);
    loop.castShadow = true;
    loop.name = 'treeslide';
    group.add(loop);
    const loopTrim = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.12, 6, 26), skin.trim);
    loopTrim.position.set(0, 3.0, 7.62);
    loopTrim.name = 'treeslide';
    group.add(loopTrim);
    put(new THREE.TorusGeometry(2.82, 0.14, 6, 28), pink, 0, 3.0, 7.38, 1, 1, 1);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      put(icoGeo, i % 2 ? M.gold : cream, Math.cos(a) * 2.82, 3.0 + Math.sin(a) * 2.82, 7.42, 0.2, 0.2, 0.2);
    }
    // The chute climbing out of the loop into the sky.
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(boxGeo, pink);
      rail.scale.set(0.28, 0.28, 13);
      rail.position.set(side * 1.5, 4.4, 14);
      rail.rotation.x = -0.34;
      rail.name = 'treeslide';
      group.add(rail);
    }
    const bed = new THREE.Mesh(boxGeo, cream);
    bed.scale.set(3.0, 0.18, 13);
    bed.position.set(0, 3.9, 14);
    bed.rotation.x = -0.34;
    bed.name = 'treeslide';
    group.add(bed);
    // Frosting bands up the climbing chute, so the exit reads from the track.
    for (let i = 0; i < 5; i += 1) {
      put(boxGeo, pink, 0, 3.3 + i * 0.96, 9.2 + i * 2.25, 3.12, 0.16, 0.5, -0.34);
    }
    this.root.add(group);
    if (!this.treeSlides) this.treeSlides = [];
    this.treeSlides.push({ s: s + 0.5, used: false, group });
    return group;
  }

  /** A long crystal spike bed for the zip line to soar over. */
  addSpikeField(s0, length) {
    let added = 0;
    for (let s = s0; s <= s0 + length; s += 6) {
      for (const lane of laneOffsets(this.laneCount)) {
        if (Math.random() < 0.6) continue;
        this.addObstacle('spikes', s, lane);
        added += 1;
      }
    }
    return added;
  }

  /* ── generation ────────────────────────────────────────────── */

  grow() {
    // Put the finish banner up as soon as the road reaches the finish line.
    if (!this.finishBanner) this.buildFinishBanner();
    // A chocolate-petal catch drops the runner onto a scripted way back: slide,
    // corner, tunnel, a second loop, then an elevated cliff onto the trail.
    if (this.recoveryQueue.length) {
      const step = this.recoveryQueue.shift();
      if (step === 'slide') this.addRoller(32, 'loop-slide');
      else if (step === 'loop') this.addRoller(36, 'loop-slide');
      else if (step === 'corner') this.addCorner(this.nextTurnDir || 1);
      else if (step === 'tunnel') this.addStraight(46, false, 'cave');
      else if (step === 'cliff') this.addStraight(50, false, 'cliff');
      return;
    }
    // A painted level keeps the straight road of its painting all the way:
    // no corners, cliffs, caves, rollers or set pieces over the art.
    if (this.paintedLevel) {
      this.addStraight(rand(28, 44));
      return;
    }
    if (this.courseMode === 'rolling') {
      // Rolling Rush now gets its own authored-feeling route rhythm: a split
      // deck gives a left/right reward choice, then a broad corner bends the
      // whole road before the next stretch of playful roller profiles.
      const routeEvent = nextRollingRouteEvent(this.total, this.nextSplit, this.nextSpecial);
      if (routeEvent === 'branch') {
        this.addSplitPaths();
        this.nextSplit = this.total + rand(420, 520);
        this.nextSpecial = this.total + rand(110, 150);
        return;
      }
      if (routeEvent === 'turn') {
        this.addCorner(this.nextTurnDir);
        this.nextTurnDir = Math.random() < 0.5 ? -1 : 1;
        this.nextSpecial = this.total + rand(180, 240);
        return;
      }
      if (this.total > 90 && Math.random() < 0.34) {
        this.addRoller(rand(34, 42));
        return;
      }
      this.addStraight(rand(30, 40));
      return;
    }

    if (this.bridgeTurnPending) {
      this.bridgeTurnPending = false;
      this.addCorner(this.nextTurnDir);
      this.nextTurnDir = Math.random() < 0.5 ? -1 : 1;
      this.straightsUntilCorner = Math.random() < 0.45 ? 2 : 1;
      return;
    }

    // Rotate through the zip line, mine cart and rapids set pieces.
    if (this.total >= this.nextSpecial) {
      const mode = this.specialCycle[this.specialIdx++ % this.specialCycle.length];
      // Zip lines run long: one cable carries you around the whole level.
      this.addStraight(mode === 'zip' ? rand(150, 210) : rand(46, 58), false, mode);
      this.nextSpecial = this.total + 520;
      // Cart tracks and cables run straight into the next bend.
      this.straightsUntilCorner = mode === 'cart' || mode === 'zip' ? 0 : 2;
      return;
    }
    // Every level has a split down the middle, scheduled so you always meet one.
    if (this.total >= this.nextSplit) {
      this.addSplitPaths();
      this.nextSplit = this.total + rand(380, 560);
      this.straightsUntilCorner = Math.max(1, this.straightsUntilCorner);
      return;
    }
    // Showcase pieces: cliff dives, tube runs, loops and corkscrews, all random.
    if (this.total > 190 && Math.random() < 0.22) {
      const showcase = [
        'cliff-dive', 'tube-run', 'loop-de-loop', 'corkscrew', 'loop-slide',
        'water-dive', 'water-dive', 'cave-roll', 'cave-roll', 'wave-slide', 'wave-slide',
        'liquid-slide', 'liquid-slide', 'treehouse-lift',
      ];
      // Candy realms pour their own milk, so their pools and slides turn up
      // far more often: swim through strawberry milk on the candy maps.
      const milkBiome = ['candy', 'donut', 'chocolate', 'lollipop', 'gummy', 'caneforest', 'berry', 'chocolatelava'].includes(this.biome.id);
      const pickIndex = milkBiome && Math.random() < 0.45
        ? showcase.indexOf(Math.random() < 0.5 ? 'water-dive' : 'liquid-slide')
        : Math.floor(Math.random() * showcase.length);
      this.addRoller(rand(36, 46), showcase[pickIndex]);
      this.straightsUntilCorner = Math.max(1, this.straightsUntilCorner);
      return;
    }
    // A bridge that lifts, turns and rolls you over on the way through.
    if (this.total > 240 && Math.random() < 0.11) {
      this.addSpinBridge();
      this.straightsUntilCorner = Math.max(1, this.straightsUntilCorner);
      return;
    }
    // Now and then the trail itself changes plane: banked, tilted, sloping.
    if (this.total > 130 && Math.random() < 0.24) {
      this.addTiltedPath();
      this.straightsUntilCorner = Math.max(1, this.straightsUntilCorner);
      return;
    }
    if (this.straightsUntilCorner <= 0) {
      // Caves often take the bend with you: the tunnel turns, not just the road.
      const caveTurn = this.caveTurnPending || (this.total > 200 && Math.random() < 0.3);
      this.caveTurnPending = false;
      this.addCorner(this.nextTurnDir, caveTurn);
      this.nextTurnDir = Math.random() < 0.5 ? -1 : 1;
      this.straightsUntilCorner = Math.random() < 0.45 ? 2 : 1;
      // The tunnel keeps going after it bends.
      if (caveTurn) this.addStraight(rand(34, 42), false, 'cave');
    } else if (this.total > 120 && Math.random() < 0.46) {
      if (Math.random() < 0.24) {
        this.addRoller(rand(34, 42));
      } else {
        const mode = Math.random() < 0.5 ? 'cliff' : 'cave';
        this.addStraight(mode === 'cliff' ? rand(46, 50) : rand(40, 46), false, mode);
        if (mode === 'cliff') {
          this.bridgeTurnPending = true;
        } else {
          // The tunnel bends: the very next corner is built inside the cave.
          this.caveTurnPending = true;
          this.straightsUntilCorner = 1;
        }
      }
      this.straightsUntilCorner -= 1;
    } else {
      this.addStraight(rand(28, 44));
      this.straightsUntilCorner -= 1;
    }
  }

  addRoller(len, forcePattern) {
    const patterns = [
      { name: 'high-rise', height: (u) => 3.1 * Math.sin(Math.PI * u) ** 2, lateral: () => 0 },
      { name: 'dip-and-rise', height: (u) => -1.65 * Math.sin(Math.PI * u) ** 2, lateral: () => 0 },
      {
        name: 'sidewinder-drop',
        height: (u) => -1.45 * Math.sin(Math.PI * u) ** 2,
        lateral: (u) => 2.7 * Math.sin(Math.PI * 2 * u) * Math.sin(Math.PI * u) ** 2,
      },
      {
        name: 'bouncy-zigzag',
        height: (u) => 1.35 * Math.sin(Math.PI * 3 * u) ** 2 * Math.sin(Math.PI * u) ** 2,
        lateral: (u) => 1.25 * Math.sin(Math.PI * 4 * u) * Math.sin(Math.PI * u) ** 2,
      },
      // The dirt flower's way home: a broad climb to a crest, then back down.
      {
        name: 'mountain',
        height: (u) => 6.4 * Math.sin(Math.PI * THREE.MathUtils.clamp(u, 0, 1)) ** 1.3,
        lateral: () => 0,
      },
      // Climbs into a candy loop and slides back down the far side.
      {
        name: 'loop-slide',
        loop: true,
        height: (u) => (u <= 0.4
          ? 4.4 * Math.sin((Math.PI / 2) * (u / 0.4))
          : 4.4 * Math.cos((Math.PI / 2) * ((u - 0.4) / 0.6))),
        lateral: (u) => 2.1 * Math.sin(Math.PI * 2 * u) * Math.sin(Math.PI * u),
      },
      // A sheer cliff dive: the ground falls away, then climbs back out.
      {
        name: 'cliff-dive',
        height: (u) => -5.4 * Math.sin(Math.PI * u) ** 1.35,
        lateral: () => 0,
      },
      // A tube run: up the pipe, over the top, and back down it.
      {
        name: 'tube-run',
        tube: true,
        height: (u) => 4.6 * Math.sin(Math.PI * u) ** 1.1,
        lateral: (u) => 1.1 * Math.sin(Math.PI * 2 * u),
      },
      // A full loop-de-loop: climb up, round the ring, drop out the far side.
      {
        name: 'loop-de-loop',
        loop: true,
        height: (u) => (u <= 0.36
          ? 5.6 * Math.sin((Math.PI / 2) * (u / 0.36))
          : 5.6 * Math.cos((Math.PI / 2) * ((u - 0.36) / 0.64))),
        lateral: (u) => 1.6 * Math.sin(Math.PI * 2 * u) * Math.sin(Math.PI * u),
      },
      // A corkscrew that twists the deck under your feet.
      {
        name: 'corkscrew',
        height: (u) => 2.2 * Math.sin(Math.PI * u),
        lateral: (u) => 2.4 * Math.sin(Math.PI * 3 * u) * Math.sin(Math.PI * u),
        bank: (u) => 0.42 * Math.sin(Math.PI * 2 * u) * Math.sin(Math.PI * u),
      },
      // Dive into a pool and swim through it before climbing out.
      {
        name: 'water-dive',
        water: true,
        height: (u) => -2.9 * Math.sin(Math.PI * u) ** 0.85,
        lateral: () => 0,
      },
      // A cave that rolls right over, rock all the way around the deck.
      {
        name: 'cave-roll',
        cave: true,
        height: (u) => 2.1 * Math.sin(Math.PI * u),
        lateral: (u) => 1.4 * Math.sin(Math.PI * 2 * u) * Math.sin(Math.PI * u),
        bank: (u) => 0.8 * Math.sin(Math.PI * 2 * u) * Math.sin(Math.PI * u),
      },
      // Rolling ocean waves: crests, troughs and a deck that tips over each one.
      {
        name: 'wave-slide',
        wave: true,
        height: (u) => 1.7 * Math.sin(Math.PI * 2.5 * u) * Math.sin(Math.PI * u),
        lateral: (u) => 1.5 * Math.sin(Math.PI * 3 * u) * Math.sin(Math.PI * u),
        bank: (u) => 0.42 * Math.sin(Math.PI * 3 * u) * Math.sin(Math.PI * u),
      },
      // A water slide that spirals right over as you ride it down.
      {
        name: 'liquid-slide',
        water: true,
        height: (u) => -1.5 * Math.sin(Math.PI * u) + 0.7 * Math.sin(Math.PI * 2 * u),
        lateral: (u) => 1.7 * Math.sin(Math.PI * 2 * u) * Math.sin(Math.PI * u),
        bank: (u) => 1.15 * Math.sin(Math.PI * 2 * u) * Math.sin(Math.PI * u),
      },
      // A helicopter lift up to a tree house, then a drop back to the trail.
      {
        name: 'treehouse-lift',
        lift: true,
        height: (u) => (u <= 0.55
          ? 9.2 * Math.sin((Math.PI / 2) * (u / 0.55))
          : 9.2 * Math.cos((Math.PI / 2) * ((u - 0.55) / 0.45))),
        lateral: (u) => 0.9 * Math.sin(Math.PI * u),
      },
    ];
    const profile = (forcePattern && typeof forcePattern === 'object' ? forcePattern : null)
      || (forcePattern && patterns.find((entry) => entry.name === forcePattern))
      || patterns[this.rollerPattern++ % patterns.length];
    // The candy ring and other tall loops sat over the camera and read as a
    // white band across the view, so a rolling run keeps the calm patterns.
    const calm = profile.loop || profile.tube ? patterns.filter((p) => !p.loop && !p.tube) : null;
    const shape = calm && this.courseMode === 'rolling'
      ? calm[this.rollerPattern % calm.length]
      : profile;
    const start = { ...this.cursor };
    const yaw = this.yaw;
    const s0 = this.total;
    const group = new THREE.Group();
    this.root.add(group);
    const piece = {
      id: this.serial++,
      type: 'roller',
      s0,
      s1: s0 + len,
      len,
      // Water dives are ridden as rapids: the existing swim/raft mode drives them.
      mode: shape.water ? 'water' : 'run',
      start,
      yaw0: yaw,
      group,
      scenery: new THREE.Group(),
      biomeIndex: this.biomeIndex,
      roller: shape,
      bank: shape.bank || null,
      floorGeos: [],
    };
    group.add(piece.scenery);
    this.pieces.push(piece);
    this.buildRollerTrack(piece);
    // A run's deck stays plain: the candy ring over the track read as clutter.
    if (shape.loop && this.courseMode !== 'rolling') this.buildLoopRing(piece);
    if (shape.tube) this.buildTubeShell(piece);
    if (shape.name === 'liquid-slide') this.buildLiquidSlide(piece);
    else if (shape.water) this.buildWaterRun(piece);
    if (shape.cave) this.buildCaveRoll(piece);
    if (shape.wave) this.buildWaveSlide(piece);
    if (shape.lift) this.buildTreehouseLift(piece);
    this.total = piece.s1;
    const f = fwdOf(yaw);
    this.cursor = { x: start.x + f[0] * len, z: start.z + f[1] * len };
    this.yaw = yaw;
    this.populateStraight(piece);
  }

  /** A deep pool the trail dives into, with foam, bubbles and a swimming line. */
  buildWaterRun(piece) {
    const waterMat = M.water.clone();
    const liquid = this.liquidFor();
    piece.liquid = liquid;
    waterMat.color.set(liquid.color);
    waterMat.emissive.set(liquid.color).multiplyScalar(0.28);
    waterMat.transparent = true;
    waterMat.opacity = 0.78;
    const rows = Math.max(6, Math.round(piece.len / 4));
    for (let i = 0; i < rows; i++) {
      const s = piece.s0 + (piece.len * (i + 0.5)) / rows;
      const frame = this.frameAt(s);
      const slab = new THREE.Mesh(boxGeo, waterMat);
      slab.scale.set(TRACK_HALF * 2 + 1.6, 0.18, piece.len / rows + 0.6);
      // The water line follows the dip, so the pool reads as one deep channel.
      slab.position.set(frame.x, this.groundHeight(s) + 0.35, frame.z);
      slab.rotation.y = -frame.yaw;
      slab.name = 'waterrun';
      piece.group.add(slab);
    }
    // Pool walls and a splash of bubbles under the surface.
    for (let i = 0; i <= 6; i++) {
      const s = piece.s0 + (piece.len * i) / 6;
      const frame = this.frameAt(s);
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(boxGeo, M.rock);
        wall.scale.set(0.9, 2.2, piece.len / 6 + 0.4);
        wall.position.set(
          frame.x + frame.right[0] * side * (TRACK_HALF + 1.1),
          this.groundHeight(s) - 0.9,
          frame.z + frame.right[1] * side * (TRACK_HALF + 1.1)
        );
        wall.rotation.y = -frame.yaw;
        wall.name = 'waterrun';
        piece.group.add(wall);
      }
    }
    for (let i = 0; i < 26; i++) {
      const u = Math.random();
      const s = piece.s0 + piece.len * u;
      const frame = this.frameAt(s);
      const bubble = new THREE.Mesh(foliageGeo, M.foam);
      const lateral = rand(-TRACK_HALF, TRACK_HALF);
      bubble.scale.setScalar(rand(0.06, 0.16));
      bubble.position.set(
        frame.x + frame.right[0] * lateral,
        this.groundHeight(s) + 0.35 - rand(0.15, 0.85),
        frame.z + frame.right[1] * lateral
      );
      bubble.name = 'waterrun';
      piece.group.add(bubble);
    }
  }

  /** What the liquid in this realm is made of: water, milk, cocoa, cream or floss. */
  liquidFor(biome = this.biome) {
    const id = biome?.id || 'candy';
    if (id === 'chocolate' || id === 'chocolatelava' || id === 'donut') {
      return { name: 'melted chocolate', color: 0x8a4a2a, foam: 0xd9a479, splash: 0x6b3a26 };
    }
    if (id === 'frost') return { name: 'ice cream', color: 0xfff0d6, foam: 0xffffff, splash: 0xffe6c2 };
    if (id === 'dream' || id === 'creator' || id === 'temple') {
      return { name: 'cotton candy', color: 0xffb3e0, foam: 0xffe0f2, splash: 0xff8fce };
    }
    if (id === 'candy' || id === 'caneforest' || id === 'lollipop') {
      return { name: 'strawberry milk', color: 0xffb8cf, foam: 0xffffff, splash: 0xff8fb4 };
    }
    if (id === 'gummy' || id === 'berry') {
      return { name: 'milk', color: 0xfff4ef, foam: 0xffffff, splash: 0xffe3ee };
    }
    if (id === 'citrus' || id === 'tropical') {
      return { name: 'fruit juice', color: 0xffd87a, foam: 0xfff6d2, splash: 0xffb84a };
    }
    const extraLiquids = {
      savanna: { name: 'acacia nectar', color: 0xe8a83c, foam: 0xfff0c0, splash: 0xc9802a },
      bamboo: { name: 'matcha milk', color: 0xb8e0a8, foam: 0xf0fff0, splash: 0x8fc88a },
      maple: { name: 'maple syrup', color: 0xb06a2a, foam: 0xffd6a0, splash: 0x8a4a1a },
      sakura: { name: 'cherry milk', color: 0xffc6da, foam: 0xffffff, splash: 0xff9ec4 },
      tundra: { name: 'snowmelt', color: 0xd8eef5, foam: 0xffffff, splash: 0xbfe0ee },
      saltflat: { name: 'brine', color: 0xd8fff6, foam: 0xffffff, splash: 0xb8f0e8 },
      coral: { name: 'seafoam', color: 0x7ff0e0, foam: 0xffffff, splash: 0x5fd8c8 },
      geyser: { name: 'mineral spring', color: 0xc6e8f0, foam: 0xffffff, splash: 0xa8d8e8 },
      cloudforest: { name: 'cloud dew', color: 0xcfe8f0, foam: 0xffffff, splash: 0xb0d8e0 },
      riceterrace: { name: 'rice milk', color: 0xf0f8ea, foam: 0xffffff, splash: 0xd8f0d0 },
      biolum: { name: 'glow water', color: 0x7fffe8, foam: 0xd8fff8, splash: 0x5fe0d0 },
      obsidian: { name: 'hot spring', color: 0x9a8fc0, foam: 0xd8d0f0, splash: 0x7a6fa0 },
      honeycomb: { name: 'honey', color: 0xffb62a, foam: 0xffe6a8, splash: 0xe0901a },
      lavender: { name: 'lavender milk', color: 0xd8c6f5, foam: 0xf5f0ff, splash: 0xb8a0e0 },
      mangrove: { name: 'brackish water', color: 0x8fb89a, foam: 0xe0f0e0, splash: 0x6f9878 },
      stormpeak: { name: 'rain water', color: 0x8fb0d8, foam: 0xffffff, splash: 0x6f90c0 },
      glacier: { name: 'glacier melt', color: 0xbfe8ff, foam: 0xffffff, splash: 0x8fd0f0 },
      mesa: { name: 'cactus water', color: 0xa8d88a, foam: 0xe8ffe0, splash: 0x88b86a },
      starlit: { name: 'starlight', color: 0xfff0a8, foam: 0xffffff, splash: 0xe8d878 },
      mint: { name: 'mint milk', color: 0xd8fff0, foam: 0xffffff, splash: 0xb0f0e0 },
      geode: { name: 'crystal dew', color: 0xe0d0ff, foam: 0xffffff, splash: 0xc0a8f0 },
    };
    if (extraLiquids[id]) return extraLiquids[id];
    return { name: 'water', color: 0x5fd8e8, foam: 0xffffff, splash: 0x8fe8ff };
  }

  /** Spiral water slide: liquid ribbons, droplets and splash fans around it. */
  buildLiquidSlide(piece) {
    const liquid = this.liquidFor();
    piece.liquid = liquid;
    const mat = M.water.clone();
    mat.color.set(liquid.color);
    mat.emissive.set(liquid.color).multiplyScalar(0.3);
    mat.transparent = true;
    mat.opacity = 0.8;
    piece.slideMaterial = mat;
    const rows = Math.max(8, Math.round(piece.len / 2.6));
    for (let i = 0; i < rows; i++) {
      const s = piece.s0 + (piece.len * (i + 0.5)) / rows;
      const frame = this.frameAt(s);
      const bank = this.bankAt(piece, s);
      const slab = new THREE.Mesh(boxGeo, mat);
      slab.scale.set(TRACK_HALF * 2 + 0.9, 0.16, piece.len / rows + 0.4);
      slab.position.set(frame.x, this.groundHeight(s) + 0.3, frame.z);
      slab.rotation.y = -frame.yaw;
      slab.rotation.z = bank; // the channel leans with the spiral
      slab.name = 'liquidslide';
      piece.group.add(slab);
    }
    const droplets = Math.round(piece.len * 0.7);
    for (let i = 0; i < droplets; i++) {
      const s = piece.s0 + Math.random() * piece.len;
      const frame = this.frameAt(s);
      const side = Math.random() < 0.5 ? -1 : 1;
      const drop = new THREE.Mesh(foliageGeo, mat);
      drop.scale.setScalar(rand(0.08, 0.22));
      drop.position.set(
        frame.x + frame.right[0] * side * rand(TRACK_HALF, TRACK_HALF + 1.4),
        this.groundHeight(s) + rand(0.4, 2.2),
        frame.z + frame.right[1] * side * rand(TRACK_HALF, TRACK_HALF + 1.4)
      );
      drop.name = 'liquidslide';
      piece.group.add(drop);
    }
    // Side splash fans at the steepest turns.
    for (let i = 1; i < 4; i++) {
      const s = piece.s0 + (piece.len * i) / 4;
      const frame = this.frameAt(s);
      for (const side of [-1, 1]) {
        const fan = new THREE.Mesh(coneGeo, mat);
        fan.scale.set(0.9, 1.8, 0.9);
        fan.position.set(
          frame.x + frame.right[0] * side * (TRACK_HALF + 0.8),
          this.groundHeight(s) + 0.7,
          frame.z + frame.right[1] * side * (TRACK_HALF + 0.8)
        );
        fan.rotation.z = side * 0.9;
        fan.name = 'liquidslide';
        piece.group.add(fan);
      }
    }
  }

  /** Rock shell with lamps: a cave that turns the deck through a full roll. */
  buildCaveRoll(piece) {
    const radius = 4.1;
    const rings = Math.max(6, Math.round(piece.len / 4.5));
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x3c2c46,
      roughness: 0.92,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i <= rings; i++) {
      const s = Math.min(piece.s0 + (piece.len * i) / rings, piece.s1 - 0.01);
      const frame = this.frameAt(s);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.55, 7, 22), rockMat);
      ring.position.set(frame.x, this.groundHeight(s) + radius * 0.62, frame.z);
      ring.rotation.y = -frame.yaw;
      ring.name = 'caveroll';
      piece.group.add(ring);
      if (i % 2 === 0) {
        const lamp = new THREE.Mesh(foliageGeo, M.fire);
        lamp.scale.setScalar(0.5);
        lamp.position.set(frame.x, this.groundHeight(s) + radius * 1.2, frame.z);
        piece.group.add(lamp);
      }
    }
    // Long rock ribs down the tunnel, so the rings are one connected cave and
    // not a line of loose hoops over the road.
    const up = new THREE.Vector3(0, 1, 0);
    const rims = [];
    for (let i = 0; i <= rings; i++) {
      const s = Math.min(piece.s0 + (piece.len * i) / rings, piece.s1 - 0.01);
      const frame = this.frameAt(s);
      rims.push({
        c: new THREE.Vector3(frame.x, this.groundHeight(s) + radius * 0.62, frame.z),
        right: new THREE.Vector3(frame.right[0], 0, frame.right[1]),
      });
    }
    for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const c = Math.cos(angle) * radius;
      const h = Math.sin(angle) * radius;
      for (let i = 1; i < rims.length; i += 1) {
        const a = rims[i - 1];
        const b = rims[i];
        const pa = a.c.clone().addScaledVector(a.right, c).addScaledVector(up, h);
        const pb = b.c.clone().addScaledVector(b.right, c).addScaledVector(up, h);
        const dir = pb.clone().sub(pa);
        const rib = new THREE.Mesh(boxGeo, rockMat);
        rib.scale.set(0.34, 0.34, dir.length());
        rib.position.copy(pa).add(pb).multiplyScalar(0.5);
        rib.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize());
        rib.name = 'caveroll';
        piece.group.add(rib);
      }
    }
  }

  /** Foam crests and spray riding the top of each wave. */
  buildWaveSlide(piece) {
    const step = 3.4;
    for (let s = piece.s0 + 2; s < piece.s1 - 2; s += step) {
      const frame = this.frameAt(s);
      const y = this.groundHeight(s);
      const slope = this.groundHeight(s + 0.4) - this.groundHeight(s - 0.4);
      if (slope > 0.05) {
        const crest = new THREE.Mesh(boxGeo, M.foam);
        crest.scale.set(TRACK_HALF * 2, 0.1, 0.5);
        crest.position.set(frame.x, y + 0.16, frame.z);
        crest.rotation.y = -frame.yaw;
        crest.name = 'waveslide';
        piece.group.add(crest);
      }
      for (const side of [-1, 1]) {
        const spray = new THREE.Mesh(foliageGeo, M.water);
        spray.scale.setScalar(rand(0.14, 0.3));
        spray.position.set(
          frame.x + frame.right[0] * side * (TRACK_HALF + 0.7),
          y + rand(0.2, 1.1),
          frame.z + frame.right[1] * side * (TRACK_HALF + 0.7)
        );
        spray.name = 'waveslide';
        piece.group.add(spray);
      }
    }
  }

  /** A tree house at the crest of the lift, with a helicopter waiting above. */
  buildTreehouseLift(piece) {
    const peakS = piece.s0 + piece.len * 0.55;
    const frame = this.frameAt(peakS);
    const base = this.groundHeight(peakS);
    const house = new THREE.Group();
    house.position.set(
      frame.x + frame.right[0] * (TRACK_HALF + 3.4),
      base,
      frame.z + frame.right[1] * (TRACK_HALF + 3.4)
    );
    house.rotation.y = -frame.yaw;
    // The trunk reaches from the crest all the way down to the trail below.
    const trunkHeight = Math.max(3, base);
    const trunk = new THREE.Mesh(cylGeo, M.woodDark);
    trunk.scale.set(1.1, trunkHeight, 1.1);
    trunk.position.y = -trunkHeight / 2 + 0.2;
    house.add(trunk);
    const deck = new THREE.Mesh(boxGeo, M.wood);
    deck.scale.set(5.2, 0.4, 5.2);
    deck.position.y = 2.6;
    house.add(deck);
    const hut = new THREE.Mesh(boxGeo, M.woodDark);
    hut.scale.set(3.2, 2.4, 3.2);
    hut.position.y = 3.9;
    house.add(hut);
    const roof = new THREE.Mesh(coneGeo, M.leafDark || M.leaf);
    roof.scale.set(2.6, 1.6, 2.6);
    roof.position.y = 5.9;
    house.add(roof);
    const windowGlow = new THREE.Mesh(boxGeo, M.fire);
    windowGlow.scale.set(0.9, 0.7, 0.12);
    windowGlow.position.set(0, 4.1, 1.66);
    house.add(windowGlow);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(boxGeo, M.wood);
      rail.scale.set(5.2, 0.12, 0.12);
      rail.position.set(0, 3.1, side * 2.55);
      house.add(rail);
    }
    piece.group.add(house);

    // The helicopter that carries you up to the deck.
    const copter = new THREE.Group();
    copter.position.set(frame.x, base + 7.6, frame.z);
    const body = new THREE.Mesh(boxGeo, M.metal || M.rail);
    body.scale.set(2.4, 1.1, 1.4);
    copter.add(body);
    const cabin = new THREE.Mesh(boxGeo, M.candyCream || M.candy);
    cabin.scale.set(1.1, 0.8, 1.2);
    cabin.position.set(0.6, 0.15, 0);
    copter.add(cabin);
    const tail = new THREE.Mesh(boxGeo, M.metal || M.rail);
    tail.scale.set(2.2, 0.35, 0.35);
    tail.position.set(-2.1, 0.2, 0);
    copter.add(tail);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 0.07, 18), M.rail);
    rotor.position.y = 0.75;
    rotor.material = rotor.material.clone();
    rotor.material.transparent = true;
    rotor.material.opacity = 0.55;
    copter.add(rotor);
    const mast = new THREE.Mesh(cylGeo, M.rail);
    mast.scale.set(0.14, 0.7, 0.14);
    mast.position.y = 0.45;
    copter.add(mast);
    piece.group.add(copter);
    piece.rotor = rotor;
  }

  /** A translucent candy tube wrapped around a tube-run piece. */
  buildTubeShell(piece) {
    const material = new THREE.MeshStandardMaterial({
      color: 0xcfe9ff,
      emissive: 0x6fd0ff,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      roughness: 0.3,
    });
    const radius = 3.5;
    // A few soft rings only: a ring every five metres turned the pipe into a
    // wall of glass in front of the runner.
    const rings = Math.max(2, Math.round(piece.len / 14));
    for (let i = 0; i <= rings; i++) {
      const s = Math.min(piece.s0 + (piece.len * i) / rings, piece.s1 - 0.01);
      const frame = this.frameAt(s);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.16, 8, 26), material);
      ring.position.set(frame.x, this.groundHeight(s) + radius * 0.55, frame.z);
      ring.rotation.y = -frame.yaw;
      ring.name = 'tuberun';
      piece.group.add(ring);
    }
  }

  /** A bridge that lifts you, turns, and rolls the deck right over. */
  addSpinBridge(len = rand(46, 58)) {
    const dir = Math.random() < 0.5 ? -1 : 1;
    const turns = 1 + Math.floor(Math.random() * 2);
    const profile = {
      name: 'spin-bridge',
      height: (u) => 2.0 * Math.sin(Math.PI * u) + 0.8 * Math.sin(Math.PI * 2 * u),
      lateral: (u) => 1.2 * Math.sin(Math.PI * 2 * u) * Math.sin(Math.PI * u),
      bank: (u) => dir * 0.55 * Math.sin(Math.PI * turns * u) * Math.sin(Math.PI * u),
    };
    this.addRoller(len, profile);
    const piece = this.pieces[this.pieces.length - 1];
    piece.spinBridge = true;
    for (let i = 0; i <= 12; i++) {
      const s = Math.min(piece.s0 + (piece.len * i) / 12, piece.s1 - 0.01);
      const frame = this.frameAt(s);
      for (const side of [-1, 1]) {
        const lateral = side * (TRACK_HALF - 0.15);
        const rail = new THREE.Mesh(boxGeo, M.rail);
        rail.scale.set(0.28, 0.5, 0.28);
        rail.position.set(
          frame.x + frame.right[0] * lateral,
          this.groundHeight(s, lateral) + 0.28,
          frame.z + frame.right[1] * lateral
        );
        rail.name = 'spinbridge';
        piece.group.add(rail);
      }
    }
    return piece;
  }

  /** The candy loop the runner climbs into and slides out of. */
  buildLoopRing(piece) {
    const peakS = piece.s0 + piece.len * 0.4;
    const frame = this.frameAt(peakS);
    const base = this.pointAt(peakS, 0, 0);
    const ringGroup = new THREE.Group();
    ringGroup.position.copy(base);
    ringGroup.rotation.y = -frame.yaw;
    const radius = 4.6;
    const centreY = radius * 0.62;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.42, 12, 48), M.candy);
    ring.position.y = centreY;
    ring.castShadow = true;
    ringGroup.add(ring);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.8, 0.22, 10, 40), M.candyCream);
    inner.position.y = centreY;
    ringGroup.add(inner);
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const bead = new THREE.Mesh(foliageGeo, i % 2 ? M.chocolate : M.caramel);
      bead.scale.setScalar(0.3);
      bead.position.set(Math.cos(angle) * radius, centreY + Math.sin(angle) * radius, 0);
      ringGroup.add(bead);
    }
    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(boxGeo, M.chocolate);
      foot.scale.set(1.1, 1.6, 1.5);
      foot.position.set(side * radius * 0.55, 0.4, 0);
      foot.castShadow = true;
      ringGroup.add(foot);
    }
    piece.group.add(ringGroup);
  }

  buildRollerTrack(piece) {
    if (!piece.floorMat) {
      const skin = this.rollSectionSkin(piece.s0);
      piece.floorMat = this.skinMaterial(skin, 'floor');
      piece.pathMat = this.skinMaterial(skin, 'path');
      piece.skinName = skin?.name || '';
    }
    const rows = Math.ceil(piece.len * 1.5);
    const makeStrip = (halfWidth, yOffset, material) => {
      const positions = [];
      const uvs = [];
      const indices = [];
      for (let row = 0; row <= rows; row++) {
        const s = piece.s0 + (piece.len * row) / rows;
        const frame = this.frameAt(s);
        const y = this.groundHeight(s) + yOffset;
        const bank = piece.bank ? this.bankAt(piece, s) : 0;
        for (const side of [-1, 1]) {
          positions.push(
            frame.x + frame.right[0] * halfWidth * side,
            y + bank * halfWidth * side,
            frame.z + frame.right[1] * halfWidth * side
          );
          uvs.push(side === -1 ? 0 : (halfWidth * 2) / 2.4, row / rows * piece.len / 3.8);
        }
        if (row < rows) {
          const i = row * 2;
          indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      piece.floorGeos.push(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.receiveShadow = true;
      groupAdd(mesh);
    };
    const groupAdd = (mesh) => piece.group.add(mesh);
    // The runway wears the floor picture, so one strip covers the full width.
    makeStrip(TRACK_HALF, -0.08, this.deckMaterial(piece));
    // Lane lines and borders ride the slope with the deck, so the running line
    // never breaks up over a crest, a dip or a bank.
    const makeGuide = (lateral, halfWidth, material, lift = 0.04) => {
      const positions = [];
      const indices = [];
      for (let row = 0; row <= rows; row++) {
        const s = piece.s0 + (piece.len * row) / rows;
        const frame = this.frameAt(s);
        const bank = piece.bank ? this.bankAt(piece, s) : 0;
        for (const side of [-1, 1]) {
          const lat = lateral + side * halfWidth;
          positions.push(
            frame.x + frame.right[0] * lat,
            this.groundHeight(s) + bank * lat + lift,
            frame.z + frame.right[1] * lat
          );
        }
        if (row < rows) {
          const i = row * 2;
          indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      piece.floorGeos.push(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.receiveShadow = true;
      groupAdd(mesh);
    };
    const candyTrack = this.isCandyTrack();
    [-LANE_W / 2, LANE_W / 2].forEach((laneEdge, i) => {
      // A soft dark strip under each line, then the wider line on top. Candy
      // realms glow cyan on the left and magenta on the right.
      makeGuide(laneEdge, 0.4, laneUnderMat, 0.06);
      makeGuide(laneEdge, 0.16, candyTrack ? (i === 0 ? neonCyanMat : neonMagentaMat) : M.lane, 0.13);
    });
    for (const edge of [-1, 1]) makeGuide(edge * TRACK_HALF * 0.9, 0.12, M.pathEdge, 0.05);
    // The same glow rim, bent over the slope with the deck.
    for (const edge of [-1, 1]) makeGuide(edge * (TRACK_HALF - 0.06), 0.075, this.glowMat, 0.12);
    if (this.glowSpriteMat.map) {
      for (let row = 6; row < rows; row += 30) {
        const s = piece.s0 + (piece.len * row) / rows;
        const frame = this.frameAt(s);
        for (const side of [-1, 1]) {
          const halo = new THREE.Sprite(this.glowSpriteMat);
          halo.scale.set(2.2, 2.2, 1);
          halo.position.set(
            frame.x + frame.right[0] * side * TRACK_HALF,
            this.groundHeight(s) + 0.35,
            frame.z + frame.right[1] * side * TRACK_HALF
          );
          groupAdd(halo);
        }
      }
    }
    for (const edge of [-1, 1]) {
      for (let row = 0; row < rows; row += 1) {
        const s0 = piece.s0 + (piece.len * row) / rows;
        const s1 = piece.s0 + (piece.len * Math.min(rows, row + 1)) / rows;
        const a = this.pointAt(s0, 0, this.groundHeight(s0, edge * (TRACK_HALF + 0.18)) + 1.02);
        const b = this.pointAt(s1, 0, this.groundHeight(s1, edge * (TRACK_HALF + 0.18)) + 1.02);
        const frame = this.frameAt((s0 + s1) / 2);
        const midpoint = a.clone().add(b).multiplyScalar(0.5);
        midpoint.x += frame.right[0] * edge * (TRACK_HALF + 0.18);
        midpoint.z += frame.right[1] * edge * (TRACK_HALF + 0.18);
        const direction = b.clone().sub(a);
        direction.x += frame.right[0] * edge * (TRACK_HALF + 0.18) * 0.015;
        direction.z += frame.right[1] * edge * (TRACK_HALF + 0.18) * 0.015;
        const rail = new THREE.Mesh(boxGeo, M.rail);
        // Each rail overlaps its neighbour, so a slope shows one unbroken rail.
        rail.scale.set(0.36, 0.2, direction.length() + 0.4);
        rail.position.copy(midpoint);
        rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction.normalize());
        groupAdd(rail);
      }
    }
  }

  /**
   * A glow rim that follows a deck that climbs or drops, used by the cliff
   * courses. The geometry is built in the piece's own space, so it stays on
   * the deck through every ramp.
   */
  addSurfaceGlow(group, piece) {
    const rows = Math.max(12, Math.ceil(piece.len));
    for (const side of [-1, 1]) {
      const positions = [];
      const indices = [];
      for (let row = 0; row <= rows; row += 1) {
        const s = piece.s0 + (piece.len * row) / rows;
        const z = -piece.len / 2 + (piece.len * row) / rows;
        const raw = this.groundHeight(s);
        // A jump gap keeps the light level instead of diving into the pit.
        const y = raw < -2 ? this.groundHeight(piece.s0 + 1) : raw;
        for (const edge of [-1, 1]) {
          positions.push(side * (TRACK_HALF - 0.06) + edge * 0.08, y + 0.14, z);
        }
        if (row < rows) {
          const i = row * 2;
          indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, this.glowMat);
      group.add(mesh);
    }
  }

  /** A glowing edge and side light along a straight platform. */
  addPlatformGlow(group, len) {
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(boxGeo, this.glowMat);
      rim.scale.set(0.15, 0.05, len);
      rim.position.set(side * (TRACK_HALF - 0.06), 0.13, 0);
      group.add(rim);
      // Light spilling down the outside of the slab.
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.85), this.glowSideMat);
      panel.rotation.y = side * Math.PI / 2;
      panel.position.set(side * (TRACK_HALF + 0.52), -0.42, 0);
      group.add(panel);
      if (this.glowSpriteMat.map) {
        for (let z = -len / 2 + 3; z < len / 2 - 2; z += 18) {
          const halo = new THREE.Sprite(this.glowSpriteMat);
          halo.scale.set(2.2, 2.2, 1);
          halo.position.set(side * TRACK_HALF, 0.35, z);
          group.add(halo);
        }
      }
    }
  }

  /** Keep only bought floors, plus the ones that fit today and this hour. */
  refreshFloorSkins() {
    const weekend = [0, 6].includes(new Date().getDay());
    this.groundSkins = this.allGroundSkins.filter((skin) => {
      if (skin.locked && !this.floorUnlocked(skin.name)) return false;
      if (!skin.when) return true;
      if (skin.when === 'weekend') return weekend;
      return skin.when === this.floorMood;
    });
    this.universalSkins = this.groundSkins.filter((skin) => skin.for === UNIVERSAL_SKIN_BIOMES && !skin.coat);
  }

  /** Keep only the floors the player has unlocked in the shop. */
  setFloorFilter(isUnlocked) {
    this.floorUnlocked = isUnlocked;
    this.refreshFloorSkins();
  }

  /** Day, sunset or night: some floors only show at one of them. */
  setFloorMood(mood) {
    this.floorMood = ['day', 'sunset', 'night'].includes(mood) ? mood : 'day';
    this.refreshFloorSkins();
  }

  /**
   * A floor material locked to one skin, shared by every piece that wears it.
   * The runway takes the floor material too, so the realm's picture runs the
   * full width of the track instead of stopping at a flat centre strip.
   */
  /** The picture of a floor, painted on first use, and its light colour. */
  skinTexture(skin) {
    const tex = this.paintSkin
      ? this.paintSkin(skin)
      : (typeof skin.tex === 'function' ? skin.tex() : skin.tex);
    if (skin.glow === undefined) skin.glow = sampleSkinGlow(tex);
    return tex;
  }

  /** The tile material for one road tile, sliced so the floor art runs long. */
  rushTileMaterial(row, lane) {
    // Candy realms lay the waffle floor on every lane tile, not the rainbow tiles.
    if (this.isCandyTrack()) return this.waffleMaterial();
    return M.rushTiles[Math.abs(row + lane + 3) % M.rushTiles.length];
  }

  /** The deck of a road piece: never the bare grass, always a floor picture. */
  deckMaterial(piece) {
    if (this.courseMode === 'rolling') return this.rushLaneMaterial(piece);
    if (piece && piece.floorMat) return piece.floorMat;
    const skin = this.sectionSkin || this.biomeSkin || this.universalSkins[0] || null;
    return this.skinMaterial(skin, 'floor');
  }

  /**
   * The rolling-rush deck from the pastel sky page: the middle lane is a white
   * marble road, and the two side lanes wear the level's floor picture. The
   * floor the player picked still shows under their feet.
   */
  rushLaneMaterial(piece) {
    const skin = (piece && piece.skin) || this.sectionSkin || this.biomeSkin || this.universalSkins[0] || null;
    let mat = this.rushSideMats?.get(skin?.name || '');
    if (!mat) {
      this.rushSideMats ||= new Map();
      mat = this.grassMaterial.clone();
      mat.map = skin ? this.skinTexture(skin) : this.grassMaterial.map;
      mat.color.set(skin && skin.white ? 0xffffff : (skin ? this.grassMaterial.color.getHex() : 0xffffff));
      mat.needsUpdate = true;
      this.rushSideMats.set(skin?.name || '', mat);
    }
    return mat;
  }

  /** The white marbled centre of the rolling-rush deck, painted once. */
  rushCentreMaterial() {
    if (this.rushCentreMat) return this.rushCentreMat;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fffafc';
    ctx.fillRect(0, 0, 512, 1024);
    // Soft pearl ribbons down the road.
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 214, 240, 0.75)' : 'rgba(214, 236, 255, 0.75)';
      ctx.lineWidth = 26 + (i % 3) * 16;
      const bx = (i / 6) * 512;
      for (let y = 0; y <= 1024; y += 16) {
        const wave = Math.sin((y / 1024) * Math.PI * 4 + i * 0.9) * 46;
        if (y === 0) ctx.moveTo(bx + wave, y);
        else ctx.lineTo(bx + wave, y);
      }
      ctx.stroke();
    }
    // Tiny star glints, like the page's sparkle.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    for (let k = 0; k < 90; k += 1) {
      const sx = (k * 79) % 512;
      const sy = (k * 151) % 1024;
      ctx.beginPath();
      ctx.arc(sx, sy, (k % 3) + 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 0.5);
    this.rushCentreMat = new THREE.MeshStandardMaterial({
      map: tex,
      color: 0xffffff,
      roughness: 0.55,
      metalness: 0.06,
    });
    return this.rushCentreMat;
  }

  /** Pearly raised lips between the lanes, bent along a rolling road. */
  addrushLips(group, len) {
    const rows = Math.max(8, Math.ceil(len / 1.5));
    for (const lateral of [-LANE_W, LANE_W]) {
      const positions = [];
      const indices = [];
      for (let row = 0; row <= rows; row += 1) {
        const z = -len / 2 + (len * row) / rows;
        for (const side of [-1, 1]) positions.push(lateral + side * 0.14, 0.07, z);
        if (row < rows) {
          const i = row * 2;
          indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      group.add(new THREE.Mesh(geometry, rushLipMat));
    }
  }

  /**
   * The twisted candy rail that runs along both edges of the rolling-rush
   * deck, as on the pastel sky page: four pastel strands wound together.
   * One short segment is shared by the whole level.
   */
  rushRailGeo() {
    if (this.rushRailGeoCache) return this.rushRailGeoCache;
    const parts = [];
    for (let strand = 0; strand < 4; strand += 1) {
      const pts = [];
      const phase = (strand / 4) * Math.PI * 2;
      for (let i = 0; i <= 20; i += 1) {
        const frac = i / 20;
        const ang = frac * Math.PI * 4 + phase;
        pts.push(new THREE.Vector3(Math.cos(ang) * 0.15, 0.3 + Math.sin(ang) * 0.15, -frac * 12));
      }
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.13, 7, false);
      const color = new THREE.Color(PASTEL_RAIL_COLORS[strand]);
      const colors = new Float32Array(tube.getAttribute('position').count * 3);
      for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
      tube.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      parts.push(tube);
    }
    const merged = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    this.rushRailGeoCache = merged;
    return merged;
  }

  /** The twisted rails take the rolling-rush look's own four colours. */
  paintRushRails() {
    const look = this.currentPastelLook() || PASTEL_LOOKS[0];
    const colors = (look.rail || PASTEL_RAIL_COLORS).slice(0, 4);
    const rail = rushRailMat;
    rail.vertexColors = false;
    rail.color.set(colors[0]);
    // One material for all strands, so the twist reads as a single rope.
    rail.needsUpdate = true;
  }

  /** True in the sweet realms, which take the waffle floor and the neon lane lines. */
  isCandyTrack() {
    const id = this.biome?.id || '';
    return id.startsWith('cl-') || CANDY_TRACK_REALMS.has(id);
  }

  waffleMaterial() {
    if (!this.waffleMat) {
      this.waffleMat = new THREE.MeshStandardMaterial({ map: waffleTexture(), roughness: 0.62, metalness: 0 });
    }
    return this.waffleMat;
  }

  skinMaterial(skin, kind) {
    if (kind === 'floor' && this.isCandyTrack()) return this.waffleMaterial();
    // Never fall back to the bare grass colour: that is the flat green patch
    // that used to show across the road. Use a real floor picture instead.
    if (!skin) skin = this.biomeSkin || this.universalSkins[0] || null;
    if (!skin) return this.grassMaterial;
    const store = this.skinFloorMats;
    let mat = store.get(skin.name);
    if (!mat) {
      mat = this.grassMaterial.clone();
      // The floor is pastel-painted on first use, so boot stays cheap.
      mat.map = this.skinTexture(skin);
      mat.color.set(skin.white ? 0xffffff : this.grassMaterial.color.getHex());
      mat.needsUpdate = true;
      store.set(skin.name, mat);
    }
    return mat;
  }

  /** A fresh floor every so often down the trail, so one level keeps changing. */
  rollSectionSkin(s = this.total) {
    // Recheck the clock so a floor can change at midnight or at sunset.
    this.refreshFloorSkins();
    const pool = this.universalSkins;
    if (!pool.length) return this.biomeSkin;
    if (!this.sectionSkin) {
      this.sectionSkin = this.biomeSkin || pool[(Math.random() * pool.length) | 0];
      this.nextFloorChange = s + rand(120, 190);
      this.refreshLevelGlow();
      this.updateCourseMaterials();
      return this.sectionSkin;
    }
    if (s < this.nextFloorChange) return this.sectionSkin;
    let skin = pool[(Math.random() * pool.length) | 0];
    if (this.biomeId === 'toybox') {
      // The toy realm hands out a new toy floor every stretch, never a plain one.
      const toys = pool.filter((s) => s.name.startsWith('toy'));
      const fresh = toys.filter((s) => s.name !== this.sectionSkin?.name);
      const list = fresh.length ? fresh : toys;
      if (list.length) skin = list[(Math.random() * list.length) | 0];
    } else if (LEAD_FLOORS[this.biomeId] && this.biomeSkin) {
      // A realm with its own floor keeps that floor for the whole level, so the
      // new realms always look like themselves.
      skin = this.biomeSkin;
    } else if (pool.length > 1 && skin.name === this.sectionSkin.name) {
      skin = pool[(pool.indexOf(skin) + 1) % pool.length];
    }
    this.sectionSkin = skin;
    this.nextFloorChange = s + rand(120, 190);
    // A new floor brings a new light and a new picture with it, like a new
    // room in the level.
    this.refreshLevelGlow();
    this.updateCourseMaterials();
    return skin;
  }

  /** Show or hide the 3D road and set pieces on pieces already on the track. */
  applyPaintedRoad() {
    const painted = this.paintedLevel;
    for (const p of this.pieces) {
      if (p.type !== 'straight') {
        if (p.group) p.group.visible = !painted;
        continue;
      }
      if (!p.deck) continue;
      p.deck.visible = !painted;
      if (!painted && this.courseMode !== 'rolling' && p.deck.children.length === 0) {
        const floorMat = this.skinMaterial(this.biomeSkin, 'floor');
        const pathMat = this.skinMaterial(this.biomeSkin, 'path');
        this.buildBiomeDeck(p.deck, p.len, floorMat, pathMat);
      }
      if (painted) {
        // Let the usual scenery pass do its cleanup (geometries, water lists).
        if (p.biomeIndex !== this.biomeIndex) this.populateScenery(p);
        else {
          if (p.scenery) p.scenery.clear();
          p.biomeIndex = this.biomeIndex;
        }
      }
    }
    for (const t of this.treeSlides || []) {
      if (!t.group) continue;
      if (painted) {
        t.used = true;
        t.group.visible = false;
      } else if (!t.used) t.group.visible = true;
    }
  }

  /**
   * The 3D deck of a Biome Run straight: the floor picture, base, collars,
   * trim, lane guides and rails. Kept in one group so a painted stage can
   * hide it and a later stage can show or rebuild it.
   */
  buildBiomeDeck(deck, len, floorMat, pathMat) {
    const floorGeo = new THREE.PlaneGeometry(TRACK_HALF * 2, len);
    const uv = floorGeo.getAttribute('uv');
    const tilesZ = len / 3.8;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * ((TRACK_HALF * 2) / 2.4), uv.getY(i) * tilesZ);
    }
    uv.needsUpdate = true;
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    floor.receiveShadow = true;
    deck.add(floor);

    const base = new THREE.Mesh(boxGeo, M.base);
    base.scale.set(TRACK_HALF * 2 + 0.9, 5.2, len + 1.2);
    base.position.y = -2.62;
    deck.add(base);

    // Seam collars: a lip under each end that slides over the next piece, so
    // the deck never shows a slit or a step where two sections meet.
    for (const end of [-1, 1]) {
      const collar = new THREE.Mesh(boxGeo, pathMat);
      // Wider than before, so it reaches past the joint and covers the lip of
      // a bend, cave mouth or cable platform that starts on the next piece.
      collar.scale.set(TRACK_HALF * 2 + 0.9, 0.5, 3.6);
      collar.position.set(0, -0.32, end * (len / 2 - 0.2));
      collar.receiveShadow = true;
      deck.add(collar);
    }

    // glowing edge trim
    for (const side of [-1, 1]) {
      const trim = new THREE.Mesh(boxGeo, M.rim);
      trim.scale.set(0.34, 0.16, len);
      trim.position.set(side * (TRACK_HALF - 0.1), 0.02, 0);
      deck.add(trim);
      const rail = new THREE.Mesh(boxGeo, M.rail);
      rail.scale.set(0.36, 0.2, len);
      rail.position.set(side * (TRACK_HALF + 0.18), 1.02, 0);
      deck.add(rail);
    }

    // Raised color rails and bright lane guides make the three routes readable at speed.
    for (const edge of [-1, 1]) {
      const curb = new THREE.Mesh(boxGeo, M.pathEdge);
      curb.scale.set(0.16, 0.06, len - 0.4);
      curb.position.set(edge * TRACK_HALF * 0.9, 0.065, 0);
      deck.add(curb);
    }

    for (const laneEdge of [-LANE_W / 2, LANE_W / 2]) {
      // A soft dark strip under each line, so it reads on any floor picture.
      const under = new THREE.Mesh(boxGeo, laneUnderMat);
      under.scale.set(1, 0.03, len - 0.6);
      // Sits well above the rolling-rush tiles, so the dark band is never
      // buried in them. The line then rides above the band.
      under.position.set(laneEdge, 0.2, 0);
      deck.add(under);
      const line = new THREE.Mesh(boxGeo, M.lane);
      line.scale.set(0.32, 0.04, len - 0.6);
      line.position.set(laneEdge, 0.24, 0);
      deck.add(line);
    }

    // balustrade posts
    const step = 8.5;
    for (let z = -len / 2 + 2; z < len / 2 - 1; z += step) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(boxGeo, M.rail);
        post.scale.set(0.5, 1.05, 0.5);
        post.position.set(side * (TRACK_HALF + 0.18), 0.5, z);
        post.castShadow = true;
        deck.add(post);
        const cap = new THREE.Mesh(boxGeo, M.rim);
        cap.scale.set(0.62, 0.1, 0.62);
        cap.position.set(side * (TRACK_HALF + 0.18), 1.08, z);
        deck.add(cap);
      }
    }

    // stone seams
    for (let z = -len / 2 + 3; z < len / 2 - 2; z += 5.2) {
      const seam = new THREE.Mesh(boxGeo, M.seam);
      seam.scale.set(TRACK_HALF * 1.42, 0.025, 0.08);
      seam.position.set(0, 0.04, z);
      deck.add(seam);
    }

    // braziers
    for (let z = -len / 2 + 6; z < len / 2 - 4; z += 18) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.35) continue;
        const post = new THREE.Mesh(cylGeo, M.statueDark);
        post.scale.set(0.22, 1.35, 0.22);
        post.position.set(side * (TRACK_HALF - 0.42), 0.67, z);
        deck.add(post);
        const bowl = new THREE.Mesh(cylGeo, M.rail);
        bowl.scale.set(0.34, 0.16, 0.34);
        bowl.position.set(side * (TRACK_HALF - 0.42), 1.4, z);
        deck.add(bowl);
        const flame = new THREE.Mesh(coneGeo, M.flame);
        flame.scale.set(0.3, 0.5, 0.3);
        flame.position.set(side * (TRACK_HALF - 0.42), 1.68, z);
        deck.add(flame);
        const lamp = new THREE.Mesh(lampGeo, M.fire);
        lamp.position.set(side * (TRACK_HALF - 0.42), 1.52, z);
        deck.add(lamp);
      }
    }
  }

  addStraight(len, safe = false, mode = 'run') {

    // A cart or cable run keeps its rails/cable through the pieces after it,
    // all the way to the bend, so the tracks never break mid-level.
    const ride = this.rideMode === 'cart' || this.rideMode === 'zip' ? this.rideMode : null;
    if (mode === 'cart' || mode === 'zip') this.rideMode = mode;
    const start = { ...this.cursor };
    const yaw = this.yaw;
    const s0 = this.total;
    const s1 = s0 + len;
    // Straight pieces pick up the floor of this stretch of the level.
    const sectionSkin = this.rollSectionSkin(s0);
    const floorMat = this.skinMaterial(sectionSkin, 'floor');
    const pathMat = this.skinMaterial(sectionSkin, 'path');
    const group = new THREE.Group();
    const f = fwdOf(yaw);
    group.position.set(start.x + f[0] * len * 0.5, 0, start.z + f[1] * len * 0.5);
    group.rotation.y = -yaw;
    this.root.add(group);

    const rolling = this.courseMode === 'rolling';
    // Painted stages: the painting is the road. The 3D deck is still built,
    // but hidden, so it can show at once when a later stage needs it back.
    const painted = this.paintedLevel;
    const deck = new THREE.Group();
    deck.visible = !painted;
    group.add(deck);
    if (rolling) buildDreamDeck(deck, len, this.dreamArt || 'candy');
    else if (!painted) this.buildBiomeDeck(deck, len, floorMat, pathMat);

    // The glowing rim that makes every platform read like a neon slope.
    // A run's deck is plain: the side glow and its halo sprites read as
    // clutter over the track, so only the cliff course keeps its rim light.
    if (mode === 'cliff') this.addPlatformGlow(group, len);

    if (mode === 'zip' || ride === 'zip') {
      const cableY = 3.72;
      const sagAt = (t) => cableY - Math.sin(Math.PI * t) * 0.2;
      const cablePts = [];
      for (let i = 0; i <= 12; i += 1) {
        const t = i / 12;
        cablePts.push(new THREE.Vector3(0, sagAt(t), -len / 2 + len * t));
      }
      const cableCurve = new THREE.CatmullRomCurve3(cablePts);
      // One thick rope with a glowing strand under it: easy to read in the air.
      group.add(new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 48, 0.055, 6, false), M.metal));
      const glow = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 48, 0.035, 6, false), M.neon);
      glow.position.y = -0.06;
      group.add(glow);
      for (let t = 0.1; t < 0.99; t += 0.13) {
        const bead = new THREE.Mesh(lampGeo, M.crystal);
        bead.scale.setScalar(1.15);
        bead.position.set(0, sagAt(t) - 0.1, -len / 2 + len * t);
        group.add(bead);
      }
      // Towers, flags and bunting hold the cable up all the way round, so a
      // long ride never looks like a bare wire over empty air.
      for (let z = -len / 2 + 14; z < len / 2 - 12; z += 26) {
        for (const side of [-1, 1]) {
          const leg = new THREE.Mesh(boxGeo, M.metal);
          leg.scale.set(0.3, 4.3, 0.3);
          leg.position.set(side * (TRACK_HALF + 2.8), 2.15, z);
          leg.castShadow = true;
          group.add(leg);
          const arm = new THREE.Mesh(boxGeo, M.metal);
          arm.scale.set(3.1, 0.24, 0.24);
          arm.position.set(side * (TRACK_HALF + 1.35), 4.1, z);
          group.add(arm);
          const flag = new THREE.Mesh(boxGeo, M.rim);
          flag.scale.set(0.07, 0.52, 0.68);
          flag.position.set(side * (TRACK_HALF + 0.25), 4.55, z);
          group.add(flag);
        }
        for (let i = 0; i < 4; i += 1) {
          const pennant = new THREE.Mesh(boxGeo, i % 2 === 0 ? M.gold : M.candy);
          pennant.scale.set(0.3, 0.32, 0.06);
          pennant.position.set(
            -TRACK_HALF + 0.9 + (i * (TRACK_HALF * 2 - 1.8)) / 3,
            4.35 - Math.sin(((i + 0.5) / 4) * Math.PI) * 0.34,
            z
          );
          group.add(pennant);
        }
      }
      // Tall gantries at both ends, braced and flagged, so the cable is anchored.
      for (const end of [-1, 1]) {
        const z = end * (len / 2 - 0.8);
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(boxGeo, M.wood);
          post.scale.set(0.42, 5.4, 0.42);
          post.position.set(side * (TRACK_HALF + 0.1), 2.7, z);
          post.castShadow = true;
          group.add(post);
          const cap = new THREE.Mesh(boxGeo, M.gold);
          cap.scale.set(0.52, 0.14, 0.52);
          cap.position.set(side * (TRACK_HALF + 0.1), 5.4, z);
          group.add(cap);
          const foot = new THREE.Mesh(boxGeo, M.metal);
          foot.scale.set(0.95, 0.24, 0.95);
          foot.position.set(side * (TRACK_HALF + 0.1), 0.12, z);
          group.add(foot);
        }
        const bar = new THREE.Mesh(boxGeo, M.wood);
        bar.scale.set(TRACK_HALF * 2 + 0.7, 0.3, 0.42);
        // High enough to clear the chase camera's sightline.
        bar.position.set(0, 6.4, z);
        bar.castShadow = true;
        group.add(bar);
        const brace = new THREE.Mesh(boxGeo, M.rope);
        brace.scale.set(0.12, 1.0, 0.12);
        brace.position.set(0, 4.65, z);
        group.add(brace);
        for (let f = 0; f < 3; f += 1) {
          const flag = new THREE.Mesh(boxGeo, M.rim);
          flag.scale.set(0.07, 0.52, 0.72);
          flag.position.set((f - 1) * (TRACK_HALF * 0.55), 5.9, z);
          group.add(flag);
        }
      }
      // A waiting trolley at the entry, then handles strung along the cable.
      const trolley = new THREE.Group();
      const wheel = new THREE.Mesh(cylGeo, M.metal);
      wheel.scale.set(0.22, 0.1, 0.22);
      wheel.rotation.z = Math.PI / 2;
      trolley.add(wheel);
      const grip = new THREE.Mesh(boxGeo, M.gold);
      grip.scale.set(0.85, 0.1, 0.1);
      grip.position.y = -0.6;
      trolley.add(grip);
      const strap = new THREE.Mesh(boxGeo, M.rope);
      strap.scale.set(0.06, 0.5, 0.06);
      strap.position.y = -0.3;
      trolley.add(strap);
      trolley.position.set(0, sagAt(0.03) + 0.06, -len / 2 + 1.6);
      group.add(trolley);
      // Pennants along the cable make the ride read as a zip line.
      const flagMats = [M.rim, M.lane, M.pathEdge];
      for (let z = -len / 2 + 7, i = 0; z < len / 2 - 5; z += 7, i += 1) {
        const t = (z + len / 2) / len;
        const flag = new THREE.Mesh(boxGeo, flagMats[i % flagMats.length]);
        flag.scale.set(0.04, 0.42, 0.5);
        flag.position.set(0, sagAt(t) - 0.24, z);
        group.add(flag);
      }
      for (let z = -len / 2 + 10; z < len / 2 - 8; z += 13) {
        const t = (z + len / 2) / len;
        const hanger = new THREE.Mesh(boxGeo, M.rope);
        hanger.scale.set(0.05, 0.4, 0.05);
        hanger.position.set(0, sagAt(t) - 0.35, z);
        group.add(hanger);
        const handle = new THREE.Mesh(boxGeo, M.gold);
        handle.scale.set(0.75, 0.08, 0.08);
        handle.position.set(0, sagAt(t) - 0.57, z);
        group.add(handle);
      }
    }

    if (mode === 'cart' || ride === 'cart') {
      // Wider gauge, so the rails read as a track you enter through a gate.
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(boxGeo, M.metal);
        rail.scale.set(0.14, 0.16, len);
        rail.position.set(side * 0.98, 0.16, 0);
        group.add(rail);
      }
      for (let z = -len / 2 + 0.8; z < len / 2 - 0.6; z += 1.4) {
        const sleeper = new THREE.Mesh(boxGeo, M.woodDark);
        sleeper.scale.set(2.65, 0.1, 0.24);
        sleeper.position.set(0, 0.07, z);
        group.add(sleeper);
      }
      for (const z of [-len / 2 + 0.4, len / 2 - 0.4]) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(boxGeo, M.woodDark);
          post.scale.set(0.32, 3.4, 0.32);
          post.position.set(side * (TRACK_HALF - 0.2), 1.7, z);
          group.add(post);
        }
        const beam = new THREE.Mesh(boxGeo, M.wood);
        beam.scale.set(TRACK_HALF * 2, 0.3, 0.36);
        beam.position.set(0, 3.5, z);
        group.add(beam);
      }
    }

    if (mode === 'water') {
      const water = new THREE.Mesh(boxGeo, M.water);
      water.scale.set(TRACK_HALF * 2 - 0.2, 0.14, len - 0.3);
      water.position.y = 0.06;
      group.add(water);
      for (let z = -len / 2 + 3; z < len / 2 - 3; z += 5.5) {
        for (const side of [-1, 1]) {
          const foam = new THREE.Mesh(boxGeo, M.foam);
          foam.scale.set(0.4, 0.02, 1.4);
          foam.position.set(side * rand(0.8, 2.7), 0.14, z + rand(-1.4, 1.4));
          group.add(foam);
        }
      }
      for (const side of [-1, 1]) {
        const bank = new THREE.Mesh(boxGeo, M.rock);
        bank.scale.set(0.8, 1.0, len);
        bank.position.set(side * (TRACK_HALF + 0.3), 0.5, 0);
        group.add(bank);
      }
    }

    const piece = {
      id: this.serial++,
      type: 'straight',
      s0,
      s1,
      len,
      mode,
      start,
      yaw0: yaw,
      turn: 0,
      group,
      deck,
      scenery: new THREE.Group(),
      biomeIndex: this.biomeIndex,
      floorMat,
      pathMat,
      skin: sectionSkin,
      skinName: sectionSkin?.name || '',
    };
    group.add(piece.scenery);
    this.pieces.push(piece);
    // The short opening piece carries no random hazards, but a written level
    // still wants its first hurdles and gems on it.
    if (safe && this.plan) this.spawnPlanItems(piece);
    if (mode === 'cliff') {
      this.buildCliffCourse(group, piece);
      this.addSurfaceGlow(group, piece);
    } else if (mode === 'cave') this.buildCaveCourse(group, piece);
    this.populateScenery(piece);

    this.total = s1;
    this.cursor = { x: start.x + f[0] * len, z: start.z + f[1] * len };
    this.yaw = yaw;

    // A cart run is entered through timber gates at both ends of the track.
    if (mode === 'cart') {
      this.addWoodArch(s0 + 2.2);
      this.addWoodArch(s1 - 2.2);
    }

    if (!safe) this.populateStraight(piece);
  }

  buildCliffCourse(group, piece) {
    const height = 1.55;
    const rampLength = 6;
    const upStart = piece.s0 + 5;
    const upEnd = upStart + rampLength;
    const downStart = piece.s1 - rampLength - 5;
    const downEnd = downStart + rampLength;
    const localZ = (s) => piece.len / 2 - (s - piece.s0);
    const ramp = (start, end, rising) => {
      const z0 = localZ(start);
      const z1 = localZ(end);
      const angle = Math.atan2(height, rampLength) * (rising ? 1 : -1);
      const depth = Math.hypot(rampLength, height);
      const centerZ = (z0 + z1) / 2;
      const centerY = height / 2 - 0.11 * Math.cos(angle);
      const mesh = new THREE.Mesh(boxGeo, M.rock);
      mesh.scale.set(TRACK_HALF * 2, 0.22, depth);
      mesh.position.set(0, centerY, centerZ);
      mesh.rotation.x = angle;
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      group.add(mesh);
      const path = new THREE.Mesh(boxGeo, M.path);
      path.scale.set(TRACK_HALF * 1.78, 0.06, depth - 0.12);
      path.position.set(0, centerY + 0.15, centerZ);
      path.rotation.x = angle;
      group.add(path);
    };
    ramp(upStart, upEnd, true);
    ramp(downStart, downEnd, false);

    const plateauStart = upEnd;
    const plateauEnd = downStart;
    const plateauLength = plateauEnd - plateauStart;
    const plateauZ = localZ((plateauStart + plateauEnd) / 2);
    const gapLength = Math.min(5.4, plateauLength * 0.24);
    const gapStart = plateauEnd - gapLength - 7.5;
    const gapEnd = gapStart + gapLength;
    const addPlatform = (start, end) => {
      if (end - start < 0.5) return;
      const length = end - start;
      const platform = new THREE.Mesh(boxGeo, M.rock);
      platform.scale.set(TRACK_HALF * 2, 0.55, length + 0.16);
      platform.position.set(0, height - 0.275, localZ((start + end) / 2));
      platform.receiveShadow = true;
      platform.castShadow = true;
      group.add(platform);
      // One quiet tile deck on the plateau, not a row of lane tiles.
      const deck = new THREE.Mesh(boxGeo, this.deckMaterial(null));
      deck.scale.set(TRACK_HALF * 2, 0.07, length - 0.4);
      deck.position.set(0, height + 0.045, localZ((start + end) / 2));
      deck.receiveShadow = true;
      group.add(deck);
    };
    addPlatform(plateauStart, gapStart);
    addPlatform(gapEnd, plateauEnd);

    const gap = new THREE.Mesh(boxGeo, M.pit);
    gap.scale.set(TRACK_HALF * 1.95, 0.12, gapLength);
    gap.position.set(0, 0.04, localZ((gapStart + gapEnd) / 2));
    group.add(gap);
    for (const side of [-1, 1]) {
      const cable = new THREE.Mesh(cylGeo, M.rope);
      cable.scale.set(0.075, gapLength + 2.8, 0.075);
      cable.rotation.x = Math.PI / 2;
      cable.position.set(side * (TRACK_HALF + 0.62), height + 0.82, localZ((gapStart + gapEnd) / 2));
      group.add(cable);
      for (const s of [gapStart - 1.3, gapEnd + 1.3]) {
        const post = new THREE.Mesh(boxGeo, M.woodDark);
        post.scale.set(0.18, 1.05, 0.2);
        post.position.set(side * (TRACK_HALF + 0.62), height + 0.45, localZ(s));
        group.add(post);
      }
    }
    for (const s of [gapStart - 2.7, gapEnd + 2.7]) {
      const deck = new THREE.Mesh(boxGeo, M.wood);
      deck.scale.set(TRACK_HALF * 1.9, 0.14, 2.6);
      deck.position.set(0, height + 0.08, localZ(s));
      deck.receiveShadow = true;
      group.add(deck);
      for (let plank = -2; plank <= 2; plank++) {
        const seam = new THREE.Mesh(boxGeo, M.woodDark);
        seam.scale.set(0.045, 0.02, 2.4);
        seam.position.set(plank * 1.28, height + 0.16, localZ(s));
        group.add(seam);
      }
    }

    // A bascule bridge closes the split in the trail: both leaves stand open
    // while the path ahead is empty, lower into a solid deck as the Puffle
    // approaches, and lift again once it is safely on the far side.
    const leafLength = Math.max(1.2, gapLength / 2 - 0.02);
    const leaves = [];
    const buildLeaf = (hingeS, dir) => {
      const pivot = new THREE.Group();
      pivot.position.set(0, height + 0.02, localZ(hingeS));
      group.add(pivot);

      const deck = new THREE.Mesh(boxGeo, M.wood);
      deck.scale.set(TRACK_HALF * 1.92, 0.16, leafLength);
      deck.position.set(0, 0, (dir * leafLength) / 2);
      deck.castShadow = true;
      deck.receiveShadow = true;
      pivot.add(deck);

      for (let plank = -2; plank <= 2; plank++) {
        const seam = new THREE.Mesh(boxGeo, M.woodDark);
        seam.scale.set(0.05, 0.17, leafLength * 0.96);
        seam.position.set(plank * 1.28, 0.002, (dir * leafLength) / 2);
        pivot.add(seam);
      }

      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(boxGeo, M.woodDark);
        rail.scale.set(0.1, 0.09, leafLength);
        rail.position.set(side * (TRACK_HALF * 0.9), 0.32, (dir * leafLength) / 2);
        pivot.add(rail);
        for (const at of [0.14, 0.86]) {
          const upright = new THREE.Mesh(boxGeo, M.woodDark);
          upright.scale.set(0.09, 0.36, 0.09);
          upright.position.set(side * (TRACK_HALF * 0.9), 0.16, dir * leafLength * at);
          pivot.add(upright);
        }
      }
      leaves.push({ pivot, dir });
    };
    buildLeaf(gapStart, -1);
    buildLeaf(gapEnd, 1);
    piece.bridge = { gapStart, gapEnd, drop: 0, raised: Math.PI * 0.47, leaves };

    for (const side of [-1, 1]) {
      const cliffFace = new THREE.Mesh(icoGeo, M.rockDark);
      cliffFace.scale.set(2.2, 2.1, plateauLength * 0.52);
      cliffFace.position.set(side * (TRACK_HALF + 1.3), -0.28, plateauZ);
      cliffFace.rotation.set(rand(-0.15, 0.15), rand(-0.18, 0.18), side * -0.1);
      cliffFace.receiveShadow = true;
      group.add(cliffFace);

      const ledge = new THREE.Mesh(boxGeo, M.rim);
      ledge.scale.set(0.18, 0.14, plateauLength);
      ledge.position.set(side * (TRACK_HALF - 0.08), height + 0.06, localZ((plateauStart + plateauEnd) / 2));
      group.add(ledge);
    }
    piece.cliffSurface = { upStart, upEnd, plateauStart, plateauEnd, downEnd, height, gaps: [{ start: gapStart, end: gapEnd }] };
  }

  buildCaveCourse(group, piece) {
    // A tunnel the Puffle actually runs through: continuous walls, a roof that
    // clears the chase camera (2.9 high), open arches at both mouths and lamps
    // and stalactites hung inside. The roof sits high enough that the camera
    // never ends up above or inside it.
    const roofBottom = 4.3;
    const wallX = TRACK_HALF + 0.9;
    const wallTop = roofBottom + 0.9;
    const len = piece.len;
    // Dark stone for the cave itself. The realm rock is pale, and pale walls
    // plus the glow turned the tunnel into a white blur.
    const caveRock = M.rock.clone();
    caveRock.color.multiplyScalar(0.4);
    caveRock.roughness = 1;
    caveRock.metalness = 0;
    const caveDark = M.rockDark.clone();
    caveDark.color.multiplyScalar(0.62);
    caveDark.roughness = 1;
    caveDark.metalness = 0;
    const tunnel = new THREE.Group();
    tunnel.name = 'tunnel';
    group.add(tunnel);

    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(boxGeo, caveRock);
      wall.scale.set(0.9, wallTop, len);
      wall.position.set(side * wallX, wallTop / 2 - 0.2, 0);
      wall.castShadow = true;
      wall.receiveShadow = true;
      tunnel.add(wall);

      const skirt = new THREE.Mesh(boxGeo, caveDark);
      skirt.scale.set(0.18, 0.62, len);
      skirt.position.set(side * (wallX - 0.54), 0.31, 0);
      tunnel.add(skirt);

      const lampRail = new THREE.Mesh(boxGeo, M.rim);
      lampRail.scale.set(0.12, 0.1, len);
      lampRail.position.set(side * (wallX - 0.5), 1.4, 0);
      tunnel.add(lampRail);
    }

    const roof = new THREE.Mesh(boxGeo, caveDark);
    roof.scale.set(wallX * 2 + 1.8, 0.9, len);
    roof.position.set(0, roofBottom + 0.45, 0);
    roof.castShadow = true;
    roof.receiveShadow = true;
    tunnel.add(roof);

    // Rough rock layered over the flat ceiling, so the roof reads as stone.
    for (let i = 0; i < 14; i++) {
      const ridge = new THREE.Mesh(icoGeo, caveRock);
      ridge.scale.set(rand(1.4, 3.4), rand(0.5, 1.1), rand(2.2, 4.6));
      ridge.position.set(rand(-wallX * 0.8, wallX * 0.8), roofBottom + rand(0.9, 1.3), rand(-len / 2 + 2, len / 2 - 2));
      ridge.rotation.set(rand(-0.2, 0.2), rand(0, Math.PI), rand(-0.2, 0.2));
      ridge.receiveShadow = true;
      tunnel.add(ridge);
    }

    // Mossy rock shelves along the wall feet tie the tunnel to the trail.
    for (let z = -len / 2 + 3; z < len / 2 - 2; z += 4.5) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.35) continue;
        const rock = new THREE.Mesh(icoGeo, caveDark);
        rock.scale.set(rand(0.6, 1.3), rand(0.3, 0.75), rand(0.7, 1.4));
        rock.position.set(side * (TRACK_HALF + 0.42), rand(0.08, 0.24), z + rand(-1.3, 1.3));
        rock.rotation.y = rand(0, Math.PI);
        rock.receiveShadow = true;
        tunnel.add(rock);
      }
    }

    for (const end of [-1, 1]) {
      const z = end * (len / 2 - 0.35);
      // A rock arch grows out of the deck at each mouth, so the cave reads as
      // part of the pathway instead of a box dropped over it.
      const archSegs = 13;
      for (let i = 0; i < archSegs; i += 1) {
        const a = Math.PI * (i / (archSegs - 1));
        const rock = new THREE.Mesh(icoGeo, i % 2 ? caveRock : caveDark);
        rock.scale.set(rand(0.9, 1.5), rand(0.8, 1.3), rand(0.8, 1.2));
        rock.position.set(
          Math.cos(a) * (wallX + 0.25),
          Math.sin(a) * (roofBottom + 0.05) + 0.2,
          z
        );
        rock.rotation.set(rand(-0.3, 0.3), a, rand(-0.3, 0.3));
        rock.castShadow = true;
        tunnel.add(rock);
      }
      // Flared shoulders that step down to the deck edge on both sides.
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k += 1) {
          const t = k / 2;
          const wing = new THREE.Mesh(icoGeo, k === 2 ? caveDark : caveRock);
          wing.scale.set(1.5 - t * 0.45, 1.5 - t * 0.6, 1.5 - t * 0.35);
          wing.position.set(
            side * (wallX + 0.1 + t * 0.35),
            0.55 + (1 - t) * 1.7,
            z + rand(-0.45, 0.45)
          );
          wing.rotation.set(rand(-0.2, 0.2), rand(0, Math.PI), rand(-0.2, 0.2));
          wing.castShadow = true;
          tunnel.add(wing);
        }
      }
      // A lit arch outlines the opening, and a sill ties it to the deck.
      const archGlow = new THREE.Mesh(new THREE.TorusGeometry(wallX + 0.12, 0.07, 6, 28, Math.PI), M.rim);
      archGlow.position.set(0, 0.12, z);
      archGlow.castShadow = false;
      tunnel.add(archGlow);
      const sill = new THREE.Mesh(boxGeo, M.rim);
      sill.scale.set(wallX * 2 + 0.8, 0.07, 0.55);
      sill.position.set(0, 0.04, z);
      tunnel.add(sill);
    }

    // Warm wall lamps instead of slabs on the flat ceiling.
    for (let z = -len / 2 + 5; z < len / 2 - 4; z += 6) {
      for (const side of [-1, 1]) {
        const lamp = new THREE.Mesh(boxGeo, M.fire);
        lamp.scale.set(0.1, 0.18, 1.4);
        lamp.position.set(side * (wallX - 0.48), 3.0, z);
        tunnel.add(lamp);
        const halo = new THREE.Mesh(lampGeo, M.flame);
        halo.scale.setScalar(0.85);
        halo.position.set(side * (wallX - 0.52), 3.0, z);
        tunnel.add(halo);
      }
    }

    // Keep stalactites over the shoulder lanes so a full-height jump cannot
    // pass through them.
    for (let z = -len / 2 + 4; z < len / 2 - 3; z += 6.5) {
      for (const side of [-1, 1]) {
        const stalactite = new THREE.Mesh(coneGeo, caveRock);
        stalactite.scale.set(0.34, rand(0.45, 0.85), 0.34);
        stalactite.position.set(side * rand(3.2, 3.7), roofBottom - 0.22, z + rand(-1.4, 1.4));
        stalactite.rotation.x = Math.PI;
        tunnel.add(stalactite);
      }
    }

    // Sometimes the tunnel is a working mine: rails, sleepers and ore carts.
    if (Math.random() < 0.45) {
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(boxGeo, M.metal);
        rail.scale.set(0.13, 0.15, len - 0.8);
        rail.position.set(side * 0.98, 0.16, 0);
        tunnel.add(rail);
      }
      for (let z = -len / 2 + 1; z < len / 2 - 1; z += 1.6) {
        const sleeper = new THREE.Mesh(boxGeo, M.woodDark);
        sleeper.scale.set(2.65, 0.1, 0.22);
        sleeper.position.set(0, 0.08, z);
        tunnel.add(sleeper);
      }
      for (let i = 0; i < 3; i++) {
        const cart = new THREE.Group();
        const body = new THREE.Mesh(boxGeo, M.wood);
        body.scale.set(1.7, 0.7, 2.4);
        body.position.y = 0.42;
        cart.add(body);
        const rim = new THREE.Mesh(boxGeo, M.woodDark);
        rim.scale.set(1.78, 0.12, 2.5);
        rim.position.y = 0.78;
        cart.add(rim);
        const load = new THREE.Mesh(icoGeo, M.crystal);
        load.scale.set(0.65, 0.45, 0.75);
        load.position.y = 0.96;
        cart.add(load);
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const wheel = new THREE.Mesh(cylGeo, M.metal);
            wheel.scale.set(0.24, 0.12, 0.24);
            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(sx * 0.8, 0.26, sz * 0.78);
            cart.add(wheel);
          }
        }
        cart.position.set(rand(-0.8, 0.8), 0, -len / 2 + 6 + i * ((len - 12) / 3) + rand(-2, 2));
        cart.rotation.y = rand(-0.12, 0.12);
        tunnel.add(cart);
      }
    }

    // 4.15 keeps the Puffle's crest below the ceiling lamps at the jump cap.
    piece.ceiling = { start: piece.s0 + 1, end: piece.s1 - 1, height: roofBottom - 0.15 };
  }

  /**
   * Height of the trail at s. On a banked piece the height depends on how far
   * across the track you are, so pass the lateral offset for the running line.
   */
  groundHeight(s, lateral = 0) {
    const piece = this.pieceAt(s);
    if (piece?.split) return this.splitSurface(piece, s, lateral);
    const cliff = piece?.cliffSurface;
    let base = 0;
    if (piece?.roller) {
      const u = THREE.MathUtils.clamp((s - piece.s0) / piece.len, 0, 1);
      base = piece.roller.height(u);
    } else if (!cliff) {
      base = 0;
    } else if (cliff.gaps?.some((gap) => s >= gap.start && s < gap.end)) {
      // The bridge deck is part of the trail once its leaves have lowered.
      base = piece.bridge && piece.bridge.drop > 0.5 ? cliff.height : -8;
    } else if (s >= cliff.upStart && s < cliff.upEnd) {
      base = cliff.height * ((s - cliff.upStart) / (cliff.upEnd - cliff.upStart));
    } else if (s >= cliff.upEnd && s <= cliff.plateauEnd) {
      base = cliff.height;
    } else if (s > cliff.plateauEnd && s <= cliff.downEnd) {
      base = cliff.height * (1 - (s - cliff.plateauEnd) / (cliff.downEnd - cliff.plateauEnd));
    }
    if (!piece?.bank) return base;
    return base + lateral * this.bankAt(piece, s);
  }

  /**
   * The highest point of the trail across its width at s. Rides and flights
   * fly over this, so a split seam or a dropped cliff never swallows them.
   */
  rideSurface(s) {
    let top = -Infinity;
    for (const lateral of [-TRACK_HALF, -TRACK_HALF / 2, 0, TRACK_HALF / 2, TRACK_HALF]) {
      top = Math.max(top, this.groundHeight(s, lateral));
    }
    return top;
  }

  /** How tilted the trail is across its width at s (slope per unit sideways). */
  bankAt(piece, s) {
    const bank = piece.bank;
    if (!bank) return 0;
    if (typeof bank === 'function') {
      const u = THREE.MathUtils.clamp((s - piece.s0) / piece.len, 0, 1);
      return bank(u);
    }
    return bank;
  }

  /**
   * Two side-by-side decks with a chasm between them: the trail splits, you
   * pick a side, and the two decks drift apart in height before rejoining.
   */
  addSplitPaths(len = rand(56, 70)) {
    const start = { ...this.cursor };
    const yaw = this.yaw;
    const s0 = this.total;
    const group = new THREE.Group();
    this.root.add(group);
    const piece = {
      id: this.serial++,
      type: 'roller',
      s0,
      s1: s0 + len,
      len,
      mode: 'run',
      start,
      yaw0: yaw,
      group,
      scenery: new THREE.Group(),
      biomeIndex: this.biomeIndex,
      roller: { height: () => 0, lateral: () => 0 },
      split: { gap: 1.15, drift: rand(0.5, 1.2), base: rand(0.3, 1.1) },
      floorGeos: [],
      routeMaterials: [],
    };
    group.add(piece.scenery);
    this.pieces.push(piece);
    this.buildSplitDecks(piece);
    this.buildSplitRotator(piece);
    this.total = piece.s1;
    const f = fwdOf(yaw);
    this.cursor = { x: start.x + f[0] * len, z: start.z + f[1] * len };
    this.yaw = yaw;
    // Both decks carry a safe coin trail, but one side hides a brighter
    // blossom route. The reward side changes every split, so players have a
    // reason to scout both branches instead of always steering the same way.
    const bonusSide = splitBonusSide(Math.random());
    piece.split.bonusSide = bonusSide;
    // Each split is authored as two readable route identities: a treasure
    // branch with a gem trail and chest, and a challenge branch with a
    // biome-signature obstacle and a safer coin line around it.
    const routePlan = biomeBranchRouteForBiome(this.biome.id, this.biomeRollEncounter);
    piece.split.routePlan = routePlan;
    piece.split.routeSides = { treasure: bonusSide, challenge: -bonusSide, theme: routePlan.theme };
    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const s = s0 + 6 + i * (len - 12) / 8;
        this.addPickup('coin', s, side, 0.9);
      }
    }
    const challengeBeats = biomeBranchChallengeSequence(this.biomeRollEncounter, routePlan.hazard);
    challengeBeats.forEach((hazard, index) => {
      const at = s0 + len * (0.34 + index * 0.16);
      if (hazard === 'bridge') this.addObstacle('bridge', at, null);
      else this.addObstacle(hazard, at, -bonusSide);
    });
    for (let i = 0; i < 3; i++) {
      const s = s0 + len * (0.3 + i * 0.18);
      this.addPickup('gem', s, bonusSide, 1.12 + (i === 1 ? 0.22 : 0));
    }
    // Follow the bonus blossoms to the hidden branch's final reward.
    this.addPickup('chest', s0 + len * 0.78, bonusSide, 1.02);
    return piece;
  }

  /**
   * Height of a split trail: two decks either side, joined by a sagging candy
   * net. The net is always walkable, so the split is a choice, never a trap.
   */
  splitSurface(piece, s, lateral) {
    const split = piece.split;
    const u = THREE.MathUtils.clamp((s - piece.s0) / piece.len, 0, 1);
    const swell = Math.sin(Math.PI * u);
    const side = lateral >= 0 ? 1 : -1;
    const deck = split.base * swell + split.drift * swell * side;
    const off = Math.abs(lateral);
    if (off >= split.gap) return deck;
    // Between the decks the net sags a touch but holds your weight. It meets
    // each deck exactly at the edge, so there is no ledge at the seam.
    const t = off / split.gap;
    const middle = split.base * swell;
    return THREE.MathUtils.lerp(middle, deck, t) - 0.45 * (1 - t * t);
  }

  /** Two candy decks either side of a chasm, with rails on both edges. */
  buildSplitDecks(piece) {
    if (!piece.floorMat) {
      const skin = this.rollSectionSkin(piece.s0);
      piece.floorMat = this.skinMaterial(skin, 'floor');
      piece.pathMat = this.skinMaterial(skin, 'path');
      piece.skinName = skin?.name || '';
    }
    const rows = Math.ceil(piece.len * 1.6);
    const surface = (s, lateral) => this.groundHeight(s, lateral);
    const strip = (a, b, material, yOff) => {
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      const positions = [];
      const uvs = [];
      const indices = [];
      for (let row = 0; row <= rows; row++) {
        const s = Math.min(piece.s0 + (piece.len * row) / rows, piece.s1 - 0.01);
        const frame = this.frameAt(s);
        for (const lateral of [lo, hi]) {
          positions.push(
            frame.x + frame.right[0] * lateral,
            surface(s, lateral) + yOff,
            frame.z + frame.right[1] * lateral
          );
          uvs.push(lateral === lo ? 0 : 1, (row / rows) * piece.len / 3.8);
        }
        if (row < rows) {
          const i = row * 2;
          indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      piece.floorGeos.push(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.receiveShadow = true;
      mesh.name = 'splitpath';
      piece.group.add(mesh);
    };
    const gap = piece.split.gap;
    for (const side of [-1, 1]) {
      strip(side * gap, side * TRACK_HALF, this.deckMaterial(piece), -0.08);
      const isTreasureRoute = side === piece.split.bonusSide;
      const routeMat = piece.pathMat.clone();
      piece.routeMaterials.push(routeMat);
      routeMat.color?.set(isTreasureRoute ? 0xffd76a : (piece.split.routePlan?.accent ?? 0x83c9ff));
      routeMat.emissive?.set(isTreasureRoute ? 0x5a3b08 : (piece.split.routePlan?.accent ?? 0x83c9ff));
      routeMat.emissiveIntensity = isTreasureRoute ? 0.22 : 0.12;
      strip(side * (gap + 0.06), side * (TRACK_HALF - 0.12), routeMat, 0.02);
      // Both decks wear the same glowing rim as the rest of the trail.
      strip(side * (TRACK_HALF - 0.2), side * (TRACK_HALF - 0.06), this.glowMat, 0.09);
      strip(side * (gap + 0.02), side * (gap + 0.16), routeMat, 0.09);
      // Only the outer edge is railed: the inner edge opens onto the net.
      for (let row = 0; row <= rows; row += 3) {
        const s = Math.min(piece.s0 + (piece.len * row) / rows, piece.s1 - 0.01);
        const frame = this.frameAt(s);
        const lateral = side * (TRACK_HALF + 0.1);
        const rail = new THREE.Mesh(boxGeo, M.rail);
        rail.scale.set(0.3, 0.55, 0.3);
        rail.position.set(
          frame.x + frame.right[0] * lateral,
          surface(s, lateral) + 0.3,
          frame.z + frame.right[1] * lateral
        );
        rail.name = 'splitpath';
        piece.group.add(rail);
      }
    }
    // The candy net strung between the decks, one quad each side of centre.
    strip(-gap, 0, M.pathEdge, 0);
    strip(0, gap, M.pathEdge, 0);
  }

  /**
   * The little rotator in the middle of a split: a spinning paddle wheel that
   * catches a drifting runner and lifts them back onto solid deck.
   */
  buildSplitRotator(piece) {
    const mid = piece.s0 + piece.len / 2;
    const frame = this.frameAt(Math.min(mid, piece.s1 - 0.01));
    const deck = this.groundHeight(mid, piece.split.gap + 0.2);
    const group = new THREE.Group();
    group.position.set(frame.x, deck + 0.5, frame.z);
    group.rotation.y = -frame.yaw;
    const spinner = new THREE.Group();
    group.add(spinner);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 10, 30), M.crystal);
    ring.rotation.x = Math.PI / 2;
    spinner.add(ring);
    for (let i = 0; i < 4; i++) {
      const paddle = new THREE.Mesh(boxGeo, M.candyCream);
      paddle.scale.set(1.9, 0.1, 0.34);
      paddle.position.y = 0.08;
      paddle.rotation.y = (i / 4) * Math.PI * 2;
      spinner.add(paddle);
    }
    const post = new THREE.Mesh(cylGeo, M.rail);
    post.scale.set(0.12, deck + 0.5, 0.12);
    post.position.y = -(deck + 0.5) / 2;
    group.add(post);
    group.name = 'rotator';
    piece.group.add(group);
    piece.rotator = spinner;
  }

  /**
   * A path that shifts plane under the runner: banked, tilted, sometimes
   * climbing or dropping, and the tilt can tilt can swing from one side to the other.
   */
  addTiltedPath(len = rand(42, 54)) {
    const start = { ...this.cursor };
    const yaw = this.yaw;
    const s0 = this.total;
    const flat = () => 0;
    const profiles = [
      { name: 'slope-up', height: (u) => 3.4 * u, lateral: flat },
      { name: 'slope-down', height: (u) => 3.4 * (1 - u), lateral: flat },
      { name: 'rise-over', height: (u) => 2.6 * Math.sin(Math.PI * u), lateral: flat },
      { name: 'dip-through', height: (u) => -1.5 * Math.sin(Math.PI * u), lateral: flat },
    ];
    const profile = profiles[Math.floor(Math.random() * profiles.length)];
    const dir = Math.random() < 0.5 ? -1 : 1;
    const bankFrom = dir * rand(0.14, 0.3);
    const bankTo = Math.random() < 0.5 ? -bankFrom : bankFrom * rand(0.4, 1.1);
    const group = new THREE.Group();
    this.root.add(group);
    const piece = {
      id: this.serial++,
      type: 'roller',
      s0,
      s1: s0 + len,
      len,
      mode: 'run',
      start,
      yaw0: yaw,
      group,
      scenery: new THREE.Group(),
      biomeIndex: this.biomeIndex,
      roller: profile,
      bank: (u) => bankFrom + (bankTo - bankFrom) * u,
      floorGeos: [],
    };
    group.add(piece.scenery);
    this.pieces.push(piece);
    this.buildRollerTrack(piece);
    this.total = piece.s1;
    const f = fwdOf(yaw);
    this.cursor = { x: start.x + f[0] * len, z: start.z + f[1] * len };
    this.yaw = yaw;
    this.populateStraight(piece);
    return piece;
  }

  ceilingHeight(s) {
    const piece = this.pieceAt(s);
    return piece?.ceiling && s >= piece.ceiling.start && s <= piece.ceiling.end
      ? piece.ceiling.height
      : null;
  }

  /** Daisies, blossom clumps and pale pebbles along the meadow trail. */
  buildMeadowFlowers(piece) {
    const scenery = piece.scenery;
    const flowers = Math.max(3, Math.round(piece.len / 12));
    for (let i = 0; i < flowers; i++) {
      const z = rand(-piece.len / 2 + 1.5, piece.len / 2 - 1.5);
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = side * rand(TRACK_HALF - 0.55, TRACK_HALF + 1.2);
      const size = rand(0.13, 0.24);
      const petals = new THREE.Mesh(foliageGeo, FLOWER_MATS[Math.floor(Math.random() * FLOWER_MATS.length)]);
      petals.scale.set(size, size * 0.42, size);
      petals.position.set(x, 0.05, z);
      petals.rotation.y = rand(0, Math.PI);
      scenery.add(petals);
      const heart = new THREE.Mesh(foliageGeo, FLOWER_CENTER_MAT);
      heart.scale.setScalar(size * 0.3);
      heart.position.set(x, 0.05 + size * 0.14, z);
      scenery.add(heart);
    }
    const clumps = Math.max(2, Math.round(piece.len / 9));
    for (let i = 0; i < clumps; i++) {
      const bush = new THREE.Mesh(foliageGeo, M.leaf);
      bush.scale.set(rand(0.35, 0.7), rand(0.2, 0.35), rand(0.35, 0.7));
      bush.position.set(
        (Math.random() < 0.5 ? -1 : 1) * rand(TRACK_HALF + 0.6, TRACK_HALF + 2.6),
        0.06,
        rand(-piece.len / 2 + 3, piece.len / 2 - 3)
      );
      scenery.add(bush);
    }
    const pebbles = Math.max(2, Math.round(piece.len / 12));
    for (let i = 0; i < pebbles; i++) {
      const stone = new THREE.Mesh(icoGeo, PEBBLE_MAT);
      stone.scale.set(rand(0.3, 0.55), rand(0.18, 0.3), rand(0.3, 0.55));
      stone.position.set(
        (Math.random() < 0.5 ? -1 : 1) * rand(TRACK_HALF - 0.4, TRACK_HALF + 1.6),
        0.04,
        rand(-piece.len / 2 + 2, piece.len / 2 - 2)
      );
      stone.rotation.set(rand(-0.1, 0.1), rand(0, 3), rand(-0.1, 0.1));
      stone.receiveShadow = true;
      scenery.add(stone);
    }
  }

  populateScenery(piece) {
    const scenery = piece.scenery;
    scenery.userData.townGeos = scenery.userData.townGeos || [];
    for (const geometry of scenery.userData.townGeos) geometry.dispose();
    scenery.userData.townGeos = [];
    scenery.clear();
    scenery.scale.setScalar(1);
    if (piece.roller) return;
    // Painted stages: the painting supplies all the roadside scenery.
    if (this.paintedLevel) {
      piece.waterSurfaces = [];
      piece.waterRipples = [];
      piece.waterfalls = [];
      scenery.userData.windMeshes = [];
      piece.biomeIndex = this.biomeIndex;
      return;
    }
    // Rolling levels wear the candy dream art: frosting platforms piled with
    // sweets, cotton-candy trees and icing hills beside the road.
    // Alien Candy levels always wear their own in-level scenery
    // (saucers, candy planets, crystals), even on the rolling course.
    const alienLevel = String(this.biome?.id || '').startsWith('alien-');
    if (!alienLevel && (this.courseMode === 'rolling' || this.dreamArt === 'metro' || this.dreamArt === 'critter' || this.dreamArt === 'sky')) {
      piece.waterSurfaces = [];
      piece.waterRipples = [];
      piece.waterfalls = [];
      scenery.userData.windMeshes = [];
      decorateDreamPiece(scenery, piece.len || 40, piece.id || 0, this.dreamArt || 'candy');
      piece.biomeIndex = this.biomeIndex;
      return;
    }
    // Each roadside prop is one draw call, and the wider deck shows more of
    // them. Everything here is see-through except the cottages, so only a
    // few are kept: the deck, the track and the team get the draw budget.
    // Every road gets the same dressing: rings over the deck, timber gates and
    // cottages at the roadside, so no realm ever feels like an empty strip.
    // The hoops over the trail are gone: at runner height they filled the
    // screen and hid the road. Gates, cottages and rings on the sides stay.
    const cavey = piece.mode === 'cave';
    if (!cavey && piece.type === 'straight' && piece.len > 26 && Math.random() < 0.12) {
      this.addWoodArch(piece.s0 + rand(9, piece.len - 9));
    }
    this.addPlanProps(piece);
    if (this.grassy && piece.mode !== 'cliff' && Math.random() < 0.18) this.buildMeadowFlowers(piece);
    piece.waterSurfaces = [];
    piece.waterRipples = [];
    piece.waterfalls = [];
    const layeredBiomes = [
      'candy', 'palmie', 'radioactive', 'crystal', 'frost', 'shadow',
      'neon', 'dream', 'spirit', 'sky', 'ocean', 'desert', 'volcano',
      'temple', 'galaxy', 'rift', 'creator', 'farland', 'donut', 'chocolate',
      'lollipop', 'gummy', 'spaghetti', 'berry', 'citrus', 'tropical', 'toybox',
      'pastelcloudway', 'berryswirl', 'starlightcrochet', 'sugarrush',
      'bubblegumbayou', 'neonnectar', 'opaltundra', 'cinnamonspire',
      'lagoonlace', 'peachparfait', 'mintmeridian', 'violetvortex',
      'rosereef', 'lemonlane', 'frostfern', 'amberautumn', 'pearlpier',
      'glitterswirl', 'iridescent', 'candymoon', 'candyfloss',
      'starglitter', 'gummystars', 'fruitparade', 'woolcosmos',
      'mallowswirl', 'creamrainbow', 'woolrainbow', 'cuddlecloud',
      'infernorush', 'crystalvolcano', 'blueflamecavern', 'toxicmagma',
      'shadowvolcano', 'frozenvolcano', 'rainbowmagma', 'thundervolcano',
      'ancientlavatemple', 'cosmicvolcano',
    ];
    scenery.userData.windMeshes = [];
    if (layeredBiomes.includes(this.biome.id)) {
      for (let z = -piece.len / 2 + 5; z < piece.len / 2 - 3; z += 22) {
        for (const side of [-1, 1]) {
          const centerX = side * (TRACK_HALF + 10.5);
          const width = rand(10, 14);
          const depth = rand(13, 18);
          const height = rand(6.5, 9.5);
          const candyWallMaterial = {
            candy: M.cotton,
            donut: M.caramel,
            chocolate: M.chocolate,
            lollipop: M.candy,
            gummy: M.gummy,
            spaghetti: M.spaghetti,
            infernorush: M.rockDark, crystalvolcano: M.rock, blueflamecavern: M.rockDark,
            toxicmagma: M.rock, shadowvolcano: M.pit, frozenvolcano: M.iceWater,
            rainbowmagma: M.gem, thundervolcano: M.metal, ancientlavatemple: M.statueDark,
            cosmicvolcano: M.cosmic,
          }[this.biome.id];
          const wall = new THREE.Mesh(icoGeo, candyWallMaterial || M.rockDark);
          wall.scale.set(width * 1.18, height * 1.36, depth * 1.12);
          wall.position.set(centerX, -2.05 + height * 0.45, z);
          wall.rotation.set(rand(-0.12, 0.12), rand(-0.2, 0.2), rand(-0.12, 0.12));
          wall.receiveShadow = true;
          scenery.add(wall);

          for (let layer = 0; layer < 3; layer++) {
            const ledgeMaterial = candyWallMaterial || (layer === 1 ? M.rockDark : M.rock);
            const ledge = new THREE.Mesh(icoGeo, ledgeMaterial);
            ledge.scale.set(width * rand(0.78, 1.05), rand(0.24, 0.42), depth * rand(0.76, 1.02));
            ledge.position.set(
              centerX + rand(-0.65, 0.65),
              -2.1 + height * (0.25 + layer * 0.22),
              z + rand(-0.6, 0.6)
            );
            ledge.rotation.set(rand(-0.08, 0.08), rand(-0.14, 0.14), rand(-0.06, 0.06));
            ledge.receiveShadow = true;
            scenery.add(ledge);
          }

          const capMaterial = {
            candy: M.cotton,
            donut: M.caramel,
            chocolate: M.chocolate,
            lollipop: M.candy,
            gummy: M.gummy,
            volcano: M.magma,
            radioactive: M.toxic,
            frost: M.snow,
            desert: M.sand,
            shadow: M.mushroom,
            galaxy: M.cosmic,
            creator: M.cloud,
            spaghetti: M.parmesan,
            infernorush: M.lava, crystalvolcano: M.gem, blueflamecavern: M.crystal,
            toxicmagma: M.toxic, shadowvolcano: M.pitRim, frozenvolcano: M.snow,
            rainbowmagma: M.neon, thundervolcano: M.crystal, ancientlavatemple: M.goldStone,
            cosmicvolcano: M.cosmic,
          }[this.biome.id] || M.leaf;
          const cap = new THREE.Mesh(foliageGeo, capMaterial);
          cap.scale.set(width * 0.72, 0.34, depth * 0.7);
          cap.position.set(centerX, -1.92 + height, z);
          cap.rotation.y = rand(-0.15, 0.15);
          cap.receiveShadow = true;
          scenery.add(cap);
          if (!['candy', 'donut', 'chocolate', 'lollipop', 'gummy', 'volcano', 'radioactive', 'frost', 'desert', 'galaxy', 'creator', 'infernorush', 'crystalvolcano', 'blueflamecavern', 'toxicmagma', 'shadowvolcano', 'frozenvolcano', 'rainbowmagma', 'thundervolcano', 'ancientlavatemple', 'cosmicvolcano'].includes(this.biome.id)) {
            for (let tuft = 0; tuft < 3; tuft++) {
              const shrub = new THREE.Mesh(foliageGeo, tuft % 2 ? M.leaf : M.leafDark);
              shrub.scale.set(rand(1.1, 1.9), rand(0.6, 1.05), rand(1.1, 1.7));
              shrub.position.set(
                centerX + rand(-width * 0.35, width * 0.35),
                -1.55 + height + shrub.scale.y * 0.3,
                z + rand(-depth * 0.3, depth * 0.3)
              );
              shrub.castShadow = true;
              scenery.add(shrub);
            }
          }
          const hasFalls = ['candy', 'donut', 'chocolate', 'gummy', 'palmie', 'spirit', 'sky', 'ocean'].includes(this.biome.id);
          if (hasFalls && Math.random() < 0.78) {
            const syrupFalls = ['candy', 'donut', 'chocolate'].includes(this.biome.id);
            const fallMaterial = syrupFalls ? M.chocolateWater : this.biome.id === 'gummy' ? M.gummyWater : M.water;
            const waterfall = new THREE.Mesh(boxGeo, fallMaterial);
            waterfall.scale.set(rand(1.3, 2.2), height * 0.67, 0.12);
            waterfall.position.set(side * (TRACK_HALF + 4.7), 0.1, z);
            scenery.add(waterfall);
            const foam = new THREE.Mesh(boxGeo, syrupFalls ? M.syrupRipple : this.biome.id === 'gummy' ? M.gummyRipple : M.foam);
            foam.scale.set(waterfall.scale.x * 0.68, 0.12, 0.18);
            foam.position.set(waterfall.position.x, -1.7, z);
            scenery.add(foam);
            piece.waterfalls.push({ mesh: waterfall, baseY: waterfall.position.y, phase: rand(0, Math.PI * 2) });
          }
        }
      }
    }
    if (this.biome.id === 'chocolatelava' || this.biome.id === 'chocolate') {
      this.addChocoDistrict(scenery, piece.len);
    } else if (String(this.biome.id).startsWith('alien-')) {
      this.addAlienTown(scenery, piece.len);
    } else if (this.biome.id === 'luckygalaxy') {
      this.addCharmCastle(scenery, piece.len);
    } else if (this.biome.id === 'pastelcloudway') {
      // From the pastel sky level file: knitted castles on cloud banks beside
      // the road, the moon, the sun, ringed planets and a wide rainbow.
      this.addPastelCloudTown(scenery, piece.len);
    } else if (this.isCandyBiome()) {
      this.addCandyTown(scenery, piece.len);
    } else {
      this.addRealmTown(scenery, piece.len);
    }
    if (this.biome.id === 'luckygalaxy') {
      // Spiral galaxies swirling beside the run, and rainbow charm arches.
      for (let i = 0; i < 2; i++) {
        const galaxy = new THREE.Group();
        const arm = new THREE.Mesh(galaxySpiralGeo, i % 2 ? GALAXY_PINK : GALAXY_BLUE);
        const counter = new THREE.Mesh(galaxySpiralGeo, i % 2 ? GALAXY_BLUE : GALAXY_PINK);
        arm.rotation.z = 0.4;
        counter.rotation.z = Math.PI + 0.4;
        const core = new THREE.Mesh(icoGeo, GALAXY_CORE);
        core.scale.setScalar(0.55);
        galaxy.add(arm, counter, core);
        galaxy.position.set(
          (Math.random() < 0.5 ? -1 : 1) * (TRACK_HALF + rand(4, 10)),
          rand(2.4, 6.2),
          rand(-piece.len / 2, piece.len / 2)
        );
        galaxy.rotation.set(rand(-0.6, 0.6), rand(0, Math.PI), rand(-0.6, 0.6));
        galaxy.scale.setScalar(rand(1.4, 2.8));
        scenery.add(galaxy);
      }
      if (Math.random() < 0.35) {
        const arch = new THREE.Group();
        for (let i = 0; i < RAINBOW.length; i++) {
          const band = new THREE.Mesh(rainbowArcGeo, RAINBOW[i]);
          band.scale.setScalar(3.1 + i * 0.12);
          arch.add(band);
        }
        arch.position.set(0, 0, rand(-piece.len / 2 + 6, piece.len / 2 - 6));
        scenery.add(arch);
      }
    }

    if (this.biome.id === 'sugarcloud' && Math.random() < 0.6) {
      // A wide pastel rainbow over the road, the way the castle art has one.
      const arch = new THREE.Group();
      for (let i = 0; i < RAINBOW.length; i++) {
        const band = new THREE.Mesh(rainbowArcGeo, RAINBOW[i]);
        band.scale.setScalar(7.4 + i * 0.22);
        arch.add(band);
      }
      arch.position.set(0, -2.6, rand(-piece.len / 2 + 6, piece.len / 2 - 6));
      scenery.add(arch);
    }

    if (this.biome.id === 'spaghetti') {
      for (let z = -piece.len / 2 + 8; z < piece.len / 2 - 3; z += 16) {
        const arch = new THREE.Mesh(spaghettiArchGeo, M.spaghetti);
        arch.position.z = z;
        arch.castShadow = true;
        scenery.add(arch);
        if (Math.random() < 0.65) {
          const sauce = new THREE.Mesh(spaghettiArchGeo, M.tomatoSauce);
          sauce.position.set(0, 0.18, z + 0.08);
          sauce.scale.set(0.72, 0.78, 0.78);
          scenery.add(sauce);
        }
      }
    }
    const waterBiomes = ['candy', 'donut', 'chocolate', 'gummy', 'palmie', 'radioactive', 'spirit', 'frost', 'ocean', 'coral', 'biolum', 'riceterrace', 'saltflat', 'mint'];
    if (waterBiomes.includes(this.biome.id)) {
      const candyRiver = ['candy', 'donut', 'chocolate', 'gummy'].includes(this.biome.id);
      const cocoaRiver = ['candy', 'donut', 'chocolate'].includes(this.biome.id);
      const waterMaterial = cocoaRiver
        ? M.chocolateWater
        : this.biome.id === 'gummy'
          ? M.gummyWater
          : this.biome.id === 'radioactive'
          ? M.toxicWater
          : this.biome.id === 'frost'
            ? M.iceWater
            : M.water;
      const rippleMaterial = cocoaRiver
        ? M.syrupRipple
        : this.biome.id === 'gummy'
          ? M.gummyRipple
          : this.biome.id === 'radioactive'
          ? M.toxic
          : this.biome.id === 'frost'
            ? M.snow
            : M.foam;
      for (const side of [-1, 1]) {
        const x = side * (TRACK_HALF + 1.7);
        const bank = new THREE.Mesh(boxGeo, candyRiver || this.biome.id === 'radioactive' ? M.woodDark : M.rock);
        bank.scale.set(3.2, 0.58, piece.len + 0.2);
        bank.position.set(x, -0.52, 0);
        scenery.add(bank);

        const surface = new THREE.Mesh(boxGeo, waterMaterial);
        surface.scale.set(2.7, 0.08, piece.len);
        surface.position.set(x, -0.2, 0);
        scenery.add(surface);
        piece.waterSurfaces.push({ mesh: surface, baseY: -0.2, phase: side * 0.8 });

        for (let z = -piece.len / 2 + 3; z < piece.len / 2 - 2; z += 6.5) {
          const ripple = new THREE.Mesh(boxGeo, rippleMaterial);
          ripple.scale.set(candyRiver ? 1.08 : 0.95, 0.015, candyRiver ? 0.18 : 0.1);
          ripple.position.set(x + rand(-0.65, 0.65), -0.145, z);
          scenery.add(ripple);
          piece.waterRipples.push({
            mesh: ripple,
            baseX: ripple.position.x,
            phase: rand(0, Math.PI * 2),
          });
        }
      }
    }
    for (
      let z = -piece.len / 2 + 3;
      z < piece.len / 2 - 2;
      z += this.courseMode === 'rolling' ? rand(6.5, 9) : rand(8, 12)
    ) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const waterBiome = waterBiomes.includes(this.biome.id);
      const x = side * (TRACK_HALF + rand(waterBiome ? 3.2 : this.courseMode === 'rolling' ? 2.1 : 1.4, this.courseMode === 'rolling' ? 5.6 : 4.6));
      const candyTerrain = ['candy', 'donut', 'chocolate', 'lollipop', 'gummy', 'caneforest'].includes(this.biome.id);
      const rock = new THREE.Mesh(
        icoGeo,
        candyTerrain ? [M.gumball, M.gumdrop, M.gummy][Math.floor(Math.random() * 3)] : M.rock
      );
      rock.scale.set(rand(candyTerrain ? 1.6 : 1.2, candyTerrain ? 2.7 : 2.2), rand(candyTerrain ? 1.3 : 0.8, candyTerrain ? 2.3 : 1.6), rand(candyTerrain ? 1.6 : 1.2, candyTerrain ? 2.7 : 2.2));
      rock.position.set(x, rand(-2.6, -1.4), z);
      rock.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
      scenery.add(rock);
      this.addFlourish(scenery, x, z, side);

      if (this.biome.id === 'chocolatelava') {
        // Pools of molten chocolate and little smoking cocoa vents.
        if (Math.random() < 0.5) {
          const pool = new THREE.Mesh(cylGeo, M.magma);
          pool.scale.set(rand(1.2, 2.2), 0.06, rand(1.2, 2.2));
          pool.position.set(x + side * rand(1.2, 3), -0.18, z + rand(-1.5, 1.5));
          scenery.add(pool);
        }
        if (Math.random() < 0.6) {
          const vent = new THREE.Mesh(coneGeo, M.chocolate);
          vent.scale.set(rand(0.5, 0.9), rand(0.8, 1.6), rand(0.5, 0.9));
          vent.position.set(x + side * rand(0.4, 2.4), 0.4, z + rand(-1.2, 1.2));
          scenery.add(vent);
          const glow = new THREE.Mesh(icoGeo, M.magma);
          glow.scale.setScalar(rand(0.18, 0.34));
          glow.position.set(vent.position.x, vent.scale.y * 0.9, vent.position.z);
          scenery.add(glow);
        }
      }

      if (this.biome.id === 'volcano') {
        const cone = new THREE.Mesh(coneGeo, M.magma);
        cone.scale.set(rand(0.65, 1.05), rand(1.2, 2.1), rand(0.65, 1.05));
        cone.position.set(x, cone.scale.y * 0.42, z);
        scenery.add(cone);
        const rim = new THREE.Mesh(ringGeo, M.pathEdge);
        rim.scale.set(1.6, 1.6, 0.4);
        rim.position.set(x, cone.scale.y * 0.82, z);
        scenery.add(rim);
      } else if (this.biome.id === 'spaghetti' && Math.random() < 0.85) {
        const noodle = new THREE.Mesh(spaghettiSpiralGeo, M.spaghetti);
        noodle.scale.setScalar(rand(0.8, 1.4));
        noodle.position.set(x, -0.75, z);
        noodle.rotation.y = rand(-0.4, 0.4);
        scenery.add(noodle);
        const meatball = new THREE.Mesh(eggGeo, M.meatball);
        meatball.scale.setScalar(rand(0.72, 1.08));
        meatball.position.set(x + side * 0.35, 0.55, z + 0.25);
        scenery.add(meatball);
      } else if (this.biome.id === 'farland' && Math.random() < 0.85) {
        const stem = new THREE.Mesh(cylGeo, M.mushroomStem);
        stem.scale.set(0.24, rand(1.5, 2.6), 0.24);
        stem.position.set(x, stem.scale.y * 0.5, z);
        scenery.add(stem);
        const cap = new THREE.Mesh(icoGeo, M.mushroom);
        cap.scale.set(rand(1.1, 1.7), 0.55, rand(1.1, 1.7));
        cap.position.set(x, stem.scale.y + 0.25, z);
        cap.castShadow = true;
        scenery.add(cap);
      } else if (this.biome.id === 'luckygalaxy' && Math.random() < 0.5) {
        // Charm trees: stars and crescent moons grown on violet stalks, spaced
        // out so the sky and the galaxy swirls stay readable.
        const starry = Math.random() < 0.62;
        const height = rand(2.6, 4.4);
        const trunk = new THREE.Mesh(cylGeo, CHARM_TRUNK);
        trunk.scale.set(0.2, height, 0.2);
        trunk.position.set(x, height * 0.5, z);
        trunk.castShadow = true;
        scenery.add(trunk);
        const charm = new THREE.Mesh(starry ? charmStarGeo : charmCrescentGeo, starry ? CHARM_STAR : CHARM_MOON);
        const size = rand(0.95, 1.6);
        charm.scale.setScalar(size);
        charm.position.set(x, height + size * 0.4, z);
        charm.rotation.y = rand(0, Math.PI * 2);
        charm.rotation.z = rand(-0.2, 0.2);
        charm.castShadow = true;
        scenery.add(charm);
        if (Math.random() < 0.5) {
          const mini = new THREE.Mesh(starry ? charmCrescentGeo : charmStarGeo, starry ? CHARM_MOON : CHARM_STAR);
          mini.scale.setScalar(rand(0.35, 0.6));
          mini.position.set(x + side * rand(0.8, 1.8), height * 0.62, z + rand(-1, 1));
          scenery.add(mini);
        }
      } else if (this.biome.id === 'chocolatelava') {
        // Lava cotton candy: a cocoa trunk under billowing molten puffs.
        const height = rand(3.0, 5.2);
        const trunk = new THREE.Mesh(cylGeo, M.chocolate);
        trunk.scale.set(0.28, height * 0.72, 0.28);
        trunk.position.set(x, height * 0.36, z);
        trunk.castShadow = true;
        scenery.add(trunk);
        const puffs = 4 + Math.floor(Math.random() * 3);
        for (let i = 0; i < puffs; i++) {
          const puff = new THREE.Mesh(foliageGeo, LAVA_CANDY[i % LAVA_CANDY.length]);
          const radius = rand(0.72, 1.15) * (1 - i * 0.07);
          puff.scale.set(radius, radius * rand(0.68, 0.92), radius);
          puff.position.set(
            x + rand(-0.72, 0.72),
            height * 0.6 + i * height * 0.16 + rand(-0.1, 0.1),
            z + rand(-0.72, 0.72)
          );
          puff.castShadow = true;
          scenery.add(puff);
        }
      } else if (this.biome.id === 'caneforest') {
        // Candy Cane Forest: thick groves of canes with peppermint pines between.
        const grove = 4 + Math.floor(Math.random() * 3);
        for (let i = 0; i < grove; i++) {
          this.addCandyCane(
            scenery,
            x + rand(-3.2, 3.2) + side * rand(0, 5.5),
            z + rand(-3.2, 3.2),
            rand(0.68, 1.45)
          );
        }
        // Peppermint pines: a cream cane trunk under mint and cotton tiers.
        const pines = 1 + Math.floor(Math.random() * 2);
        for (let i = 0; i < pines; i++) {
          const px = x + side * rand(0.4, 4.6) + rand(-3.2, 3.2);
          const pz = z + rand(-3.4, 3.4);
          const height = rand(3.4, 6.2);
          const trunk = new THREE.Mesh(cylGeo, M.candyCream);
          trunk.name = 'pine-trunk';
          trunk.scale.set(0.2, height * 0.5, 0.2);
          trunk.position.set(px, height * 0.24, pz);
          trunk.castShadow = true;
          scenery.add(trunk);
          for (let tier = 0; tier < 3; tier++) {
            const cone = new THREE.Mesh(coneGeo, tier === 1 ? M.cotton : tier === 0 ? M.leafDark : M.leaf);
            cone.name = 'pine-tier';
            const width = (1 - tier * 0.24) * rand(1.1, 1.5);
            cone.scale.set(width, height * 0.34, width);
            cone.position.set(px, height * (0.35 + tier * 0.22), pz);
            cone.castShadow = true;
            scenery.add(cone);
          }
        }
        // A deeper band of canes so the forest keeps going into the fog.
        if (Math.random() < 0.7) {
          const depth = 2 + Math.floor(Math.random() * 2);
          for (let i = 0; i < depth; i++) {
            this.addCandyCane(
              scenery,
              x + side * rand(6, 13) + rand(-2.5, 2.5),
              z + rand(-4, 4),
              rand(0.85, 1.5)
            );
          }
        }
        if (Math.random() < 0.6) {
          const puff = new THREE.Mesh(icoGeo, M.cotton);
          puff.scale.set(rand(0.7, 1.25), rand(0.32, 0.58), rand(0.7, 1.25));
          puff.position.set(x + rand(-2, 2), 0.14, z + rand(-2, 2));
          scenery.add(puff);
        }
        // Treehouses tucked among the canes so the forest has somewhere to
        // live - spaced out, not one on every cane.
        if (Math.random() < 0.24) {
          this.addCaneTreehouse(scenery, x + side * rand(0.4, 3.2), z + rand(-2.6, 2.6));
        }
        if (Math.random() < 0.06) {
          this.addCaneTreehouse(scenery, x + side * rand(3.5, 7.5), z + rand(-3.2, 3.2));
        }
      } else if (this.isCandyBiome() && Math.random() < 0.66) {
        this.addCandyCane(scenery, x, z);
        const puff = new THREE.Mesh(icoGeo, M.cotton);
        puff.scale.set(0.85, 0.5, 0.8);
        puff.position.set(x + rand(-0.5, 0.5), 0.16, z + rand(-0.5, 0.5));
        scenery.add(puff);
      } else if (this.biome.id === 'palmie' && Math.random() < 0.85) {
        const height = rand(2.4, 3.5);
        const trunk = new THREE.Mesh(cylGeo, M.trunk);
        trunk.scale.set(0.2, height, 0.2);
        trunk.position.set(x, height * 0.5, z);
        scenery.add(trunk);
        for (let leaf = 0; leaf < 5; leaf++) {
          const angle = (leaf / 5) * Math.PI * 2;
          const frond = new THREE.Mesh(coneGeo, leaf % 2 ? M.leaf : M.leafDark);
          frond.scale.set(0.18, 1.25, 0.18);
          frond.position.set(x + Math.cos(angle) * 0.55, height, z + Math.sin(angle) * 0.55);
          frond.rotation.z = Math.PI / 2;
          frond.rotation.y = -angle;
          scenery.add(frond);
        }
      } else if (this.biome.id === 'desert' && Math.random() < 0.85) {
        const height = rand(1.3, 2.2);
        const cactus = new THREE.Mesh(cylGeo, M.cactus);
        cactus.scale.set(0.28, height, 0.28);
        cactus.position.set(x, height * 0.5, z);
        scenery.add(cactus);
        for (const arm of [-1, 1]) {
          const branch = new THREE.Mesh(cylGeo, M.cactus);
          branch.scale.set(0.16, height * 0.38, 0.16);
          branch.position.set(x + arm * 0.34, height * 0.68, z);
          scenery.add(branch);
          const elbow = new THREE.Mesh(cylGeo, M.cactus);
          elbow.scale.set(0.16, 0.42, 0.16);
          elbow.position.set(x + arm * 0.34, height * 0.49, z);
          scenery.add(elbow);
        }
      } else if (
        !['radioactive', 'crystal', 'frost', 'shadow', 'neon', 'dream', 'spirit', 'sky', 'ocean', 'volcano', 'temple', 'galaxy', 'rift', 'creator', 'donut', 'chocolate', 'lollipop', 'gummy', 'spaghetti', 'caneforest', 'chocolatelava', 'luckygalaxy', 'savanna', 'bamboo', 'maple', 'sakura', 'tundra', 'saltflat', 'coral', 'geyser', 'cloudforest', 'riceterrace', 'biolum', 'obsidian', 'honeycomb', 'lavender', 'mangrove', 'stormpeak', 'glacier', 'mesa', 'starlit', 'mint', 'geode', 'sugarcloud', 'prismatica', 'spectrum', 'opalmoon', 'lullaby', 'silkveil', 'starwish', 'rainbowveil', 'sorbetcloud', 'toybox', 'pastelcloudway', 'berryswirl', 'starlightcrochet', 'sugarrush'].includes(this.biome.id) &&
        Math.random() < 0.7
      ) {
        const baseY = -2.0;
        const trunkHeight = rand(5.2, 6.4);
        const trunk = new THREE.Mesh(cylGeo, M.trunk);
        trunk.scale.set(0.28, trunkHeight, 0.28);
        trunk.position.set(x, baseY + trunkHeight * 0.5, z);
        trunk.castShadow = true;
        scenery.add(trunk);
        for (const side of [-1, 1]) {
          const branch = new THREE.Mesh(cylGeo, M.trunk);
          branch.scale.set(0.13, 1.65, 0.13);
          branch.position.set(x + side * 0.42, baseY + trunkHeight * 0.72, z);
          branch.rotation.z = side * 0.55;
          branch.castShadow = true;
          scenery.add(branch);
        }
        for (const [offset, scale] of [
          [0, [1.35, 1.25, 1.25]],
          [-0.88, [0.94, 0.9, 0.95]],
          [0.9, [1.02, 0.92, 0.98]],
          [0.2, [1.08, 0.96, 1.1]],
        ]) {
          const crown = new THREE.Mesh(foliageGeo, Math.random() < 0.42 ? M.leafDark : M.leaf);
          crown.scale.set(...scale);
          crown.position.set(x + offset, baseY + trunkHeight * (offset === 0 ? 0.82 : 0.7), z);
          crown.castShadow = true;
          scenery.add(crown);
        }
      }

      const archChance = this.biome.id === 'caneforest' ? 0.24 : 0.14;
      if (this.isCandyBiome() && Math.random() < archChance) this.addCaneArch(scenery, z);
      if (!this.isCandyBiome() && this.biome.id !== 'chocolatelava' && this.biome.id !== 'luckygalaxy' && Math.random() < 0.18) {
        this.addCandyCane(scenery, x + side * rand(1.2, 2.4), z + rand(-1.4, 1.4));
      }
      // The pastel level's lollipops, stars and hearts line every realm's road.
      if (Math.random() < 0.22) {
        this.addPastelDecor(scenery, x + side * rand(1.0, 2.2), z + rand(-1.2, 1.2));
      }

      const signatureBiomes = [
        'candy', 'palmie', 'radioactive', 'crystal', 'frost', 'shadow',
        'neon', 'dream', 'spirit', 'sky', 'ocean', 'desert', 'volcano',
        'temple', 'galaxy', 'rift', 'creator', 'farland', 'donut', 'chocolate',
        'lollipop', 'gummy', 'spaghetti', 'caneforest', 'chocolatelava', 'luckygalaxy',
        'sugarcloud', 'prismatica', 'spectrum', 'opalmoon', 'lullaby',
        'silkveil', 'starwish', 'rainbowveil', 'sorbetcloud', 'toybox',
        'pastelcloudway', 'berryswirl', 'starlightcrochet', 'sugarrush',
        'bubblegumbayou', 'neonnectar', 'opaltundra', 'cinnamonspire',
      'lagoonlace', 'peachparfait', 'mintmeridian', 'violetvortex',
      'rosereef', 'lemonlane', 'frostfern', 'amberautumn', 'pearlpier',
      'glitterswirl', 'iridescent', 'candymoon', 'candyfloss',
      'starglitter', 'gummystars', 'fruitparade', 'woolcosmos',
      'mallowswirl', 'creamrainbow', 'woolrainbow', 'cuddlecloud',
      ];
      const landmarkBand = Math.floor((z + piece.len / 2) / 14);
      if (this.courseMode !== 'rolling' && signatureBiomes.includes(this.biome.id) && landmarkBand % 2 === 0) {
        this.addBiomeLandmark(scenery, x, z, side);
        this.addBiomeLandmark(scenery, -x, z + rand(-1.6, 1.6), -side);
      }
    }
    if (this.courseMode === 'rolling') scenery.scale.setScalar(1.22);
    piece.biomeIndex = this.biomeIndex;
  }

  isCandyBiome() {
    return ['candy', 'donut', 'chocolate', 'lollipop', 'gummy', 'caneforest'].includes(this.biome.id);
  }

  /** Stripe + cream pair taken from the current realm so canes match the level. */
  caneColours() {
    const b = this.biome;
    const stripe = new THREE.Color(b.leafDark || b.crystal || '#d92a62');
    const base = new THREE.Color(b.grassAlt || '#fff2e8').lerp(CANE_WHITE, 0.62);
    // Perceived brightness from the display-space hex, so pale realms get a
    // deeper stripe and the spiral still reads against the cream.
    const luma = (c) => {
      const hex = c.getHex();
      return 0.2126 * ((hex >> 16) & 255) / 255 + 0.7152 * ((hex >> 8) & 255) / 255 + 0.0722 * (hex & 255) / 255;
    };
    for (let i = 0; i < 10 && Math.abs(luma(stripe) - luma(base)) < 0.26; i++) stripe.multiplyScalar(0.82);
    return [stripe.getHex(), base.getHex()];
  }

  /** A tall striped candy cane planted beside the track. */
  addCandyCane(scenery, x, z, scale = rand(0.92, 1.28), yaw = rand(-0.45, 0.45)) {
    const [stripe, base] = this.caneColours();
    const cane = new THREE.Mesh(candyCaneGeometry(stripe, base), candyCaneMaterial);
    cane.scale.setScalar(scale);
    cane.position.set(x, -0.35, z);
    cane.rotation.y = yaw;
    cane.castShadow = true;
    scenery.add(cane);
    return cane;
  }

  /** Candy-cloud roadside decor: a swirl lollipop, a kawaii star or a heart. */
  addPastelDecor(scenery, x, z) {
    const kind = pick(['lollipop', 'star', 'heart']);
    const yaw = rand(-0.5, 0.5);
    if (kind === 'lollipop') {
      const stick = new THREE.Mesh(cylGeo, M.candyCream);
      stick.scale.set(0.08, 1.6, 0.08);
      stick.position.set(x, 0.45, z);
      stick.castShadow = true;
      scenery.add(stick);
      const swirl = new THREE.Mesh(swirlRingGeo, M.candy);
      swirl.scale.setScalar(rand(0.9, 1.15));
      swirl.position.set(x, 1.55, z);
      swirl.rotation.y = yaw;
      swirl.rotation.x = 0.12;
      swirl.castShadow = true;
      scenery.add(swirl);
      const core = new THREE.Mesh(swirlRingGeo, M.candyCream);
      core.scale.setScalar(0.42);
      core.position.set(x, 1.55, z + 0.02);
      core.rotation.y = yaw;
      scenery.add(core);
      return;
    }
    if (kind === 'star') {
      const star = new THREE.Mesh(boxGeo, M.gold);
      star.scale.set(0.9, 0.2, 0.2);
      star.position.set(x, 1.5, z);
      star.rotation.y = yaw;
      star.castShadow = true;
      scenery.add(star);
      const star2 = star.clone();
      star2.rotation.z = Math.PI / 4;
      scenery.add(star2);
      const star3 = star.clone();
      star3.rotation.z = -Math.PI / 4;
      scenery.add(star3);
      return;
    }
    for (const side of [-1, 1]) {
      const lobe = new THREE.Mesh(icoGeo, M.candy);
      lobe.scale.setScalar(0.46);
      lobe.position.set(x + side * 0.2, 1.42, z);
      lobe.castShadow = true;
      scenery.add(lobe);
    }
    const point = new THREE.Mesh(coneGeo, M.candy);
    point.scale.set(0.44, 0.6, 0.44);
    point.position.set(x, 1.2, z);
    point.rotation.x = Math.PI;
    scenery.add(point);
  }

  /** Two giant canes leaning over the lane with their hooks meeting: a cane bridge. */
  addCaneArch(scenery, z) {
    const [stripe, base] = this.caneColours();
    const geo = candyCaneGeometry(stripe, base);
    const scale = rand(1.2, 1.42);
    for (const side of [-1, 1]) {
      const cane = new THREE.Mesh(geo, candyCaneMaterial);
      cane.scale.setScalar(scale);
      cane.position.set(side * (TRACK_HALF + 0.15), -0.5, z);
      cane.rotation.y = side === 1 ? Math.PI : 0;
      cane.rotation.z = -0.15; // tops lean in until the hooks meet over the lane
      cane.castShadow = true;
      scenery.add(cane);
    }
  }

  /**
   * Realm village: the buildings for the biome the run is currently in. Every
   * level has its own walls, banding, roof silhouette and window glow, and the
   * village runs the whole length of the level instead of one fixed town.
   */
  addRealmTown(scenery, len) {
    const recipe = REALM_ARCHITECTURE[this.biome.id];
    if (!recipe) return;
    // Every level's town band wears the level's skin, so the buildings match
    // the treehouse door on every level, not only the sweet ones.
    const townSky = this.treehouseSkin();
    const bandMat = townSky.door.clone();
    bandMat.emissive = new THREE.Color(townSky.door.color);
    bandMat.emissiveIntensity = 0.5;
    const buckets = new Map();
    const tmpMatrix = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3();
    const tmpEuler = new THREE.Euler();
    const add = (geometry, material, position, scale, rotY = 0) => {
      let bucket = buckets.get(material.uuid);
      if (!bucket) buckets.set(material.uuid, (bucket = { material, geos: [] }));
      let geo = geometry.clone();
      if (geo.index) {
        const flat = geo.toNonIndexed();
        geo.dispose();
        geo = flat;
      }
      tmpPos.set(position[0], position[1], position[2]);
      tmpQuat.setFromEuler(tmpEuler.set(0, rotY, 0));
      tmpScale.set(scale[0], scale[1], scale[2]);
      geo.applyMatrix4(tmpMatrix.compose(tmpPos, tmpQuat, tmpScale));
      bucket.geos.push(geo);
    };

    for (let z = -len / 2 + 7; z < len / 2 - 5; z += recipe.gap) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.16) continue;
        const floors = recipe.floors[0] + Math.floor(Math.random() * (recipe.floors[1] - recipe.floors[0] + 1));
        const w = rand(recipe.size[0], recipe.size[1]);
        const d = w * rand(0.76, 1.06);
        const x = side * (TRACK_HALF + rand(2.6, 4.2));
        const fh = rand(recipe.fh[0], recipe.fh[1]);
        const height = floors * fh;
        add(boxGeo, pick(recipe.walls), [x, height / 2 - 0.2, z], [w, height, d]);
        // banding between floors
        for (let f = 1; f <= floors; f++) {
          add(boxGeo, bandMat, [x, f * fh - 0.2, z], [w + 0.34, 0.32, d + 0.34]);
        }
        // windows facing the lane, door and stoop on the same face
        for (let f = 0; f < floors; f++) {
          for (const c of [-1, 1]) {
            add(boxGeo, f === 0 ? recipe.trim : recipe.glow,
              [x - side * (w / 2 + 0.05), f * fh + fh * 0.55, z + c * d * 0.26],
              [0.09, fh * 0.42, d * 0.28]);
          }
        }
        add(boxGeo, recipe.trim, [x - side * (w / 2 + 0.03), fh * 0.34, z], [0.1, fh * 0.64, d * 0.2]);
        add(boxGeo, recipe.trim, [x - side * (w / 2 + 0.3), -0.06, z], [0.62, 0.26, d * 0.44]);

        const roofH = rand(1.3, 2.1);
        if (recipe.roof === 'cone') {
          add(coneGeo, recipe.roofMat, [x, height - 0.18 + roofH / 2, z], [w * 1.22, roofH, d * 1.22]);
          add(lampGeo, recipe.trim, [x, height - 0.18 + roofH + 0.12, z], [0.18, 0.18, 0.18]);
        } else if (recipe.roof === 'dome') {
          add(lampGeo, recipe.roofMat, [x, height - 0.24, z], [w * 0.74, w * 0.64, d * 0.74]);
          add(ringGeo, recipe.trim, [x, height - 0.14, z], [w * 0.52, w * 0.52, 0.18]);
          add(lampGeo, recipe.trim, [x, height - 0.24 + w * 0.56, z], [0.16, 0.22, 0.16]);
        } else if (recipe.roof === 'flat') {
          add(boxGeo, recipe.roofMat, [x, height - 0.06, z], [w + 0.38, 0.26, d + 0.38]);
          add(boxGeo, recipe.glow, [x - side * (w / 2), height + 0.16, z], [0.1, 0.16, d * 0.72]);
          add(cylGeo, recipe.trim, [x + side * w * 0.22, height + rand(0.5, 1.2), z], [0.07, rand(1, 2.4), 0.07]);
        } else if (recipe.roof === 'gable') {
          add(boxGeo, recipe.roofMat, [x, height - 0.02, z], [w * 1.18, 0.34, d * 1.22]);
          add(boxGeo, recipe.roofMat, [x, height + 0.34, z], [w * 0.66, 0.32, d * 1.02]);
          add(boxGeo, recipe.trim, [x, height + 0.6, z], [w * 0.2, 0.18, d * 0.92]);
        } else if (recipe.roof === 'spire') {
          add(coneGeo, recipe.roofMat, [x, height - 0.2 + roofH / 2, z], [w * 0.82, roofH, d * 0.82]);
          add(gemGeo, recipe.glow, [x, height - 0.2 + roofH + 0.3, z], [0.5, 0.5, 0.5]);
        } else {
          // stepped pagoda roof, getting smaller as it climbs
          let topY = height - 0.1;
          let tw = w;
          let td = d;
          for (let t = 0; t < 3; t++) {
            tw *= 0.74;
            td *= 0.74;
            const th = rand(0.34, 0.48);
            add(boxGeo, recipe.roofMat, [x, topY + th / 2, z], [tw, th, td]);
            add(boxGeo, recipe.trim, [x, topY + th + 0.05, z], [tw * 0.92, 0.1, td * 0.92]);
            topY += th + 0.1;
          }
          add(lampGeo, recipe.glow, [x, topY + 0.18, z], [0.18, 0.24, 0.18]);
        }
      }
    }

    // Low street wall in the realm's own trim, between the lane and the houses.
    if (recipe.curb) {
      for (let z = -len / 2 + 6; z < len / 2 - 4; z += 6.4) {
        for (const side of [-1, 1]) {
          const x = side * (TRACK_HALF + 1.25);
          add(boxGeo, recipe.trim, [x, 0.34, z], [0.3, 0.66, 6.0]);
          add(boxGeo, recipe.bands, [x, 0.7, z], [0.36, 0.12, 6.1]);
        }
      }
    }

    for (const { material, geos } of buckets.values()) {
      const merged = mergeGeometries(geos, false);
      for (const geo of geos) geo.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.town = true;
      scenery.add(mesh);
      scenery.userData.townGeos.push(merged);
    }
    buckets.clear();
  }

  /**
   * Candy architecture: chocolate-bar buildings of different heights, striped
   * peppermint walls between them and chocolate-trunk trees with candy canopies.
   */
  /**
   * Pastel Cloudway town, from pastel_sky_level.json: a knitted castle on a
   * bank of cloud on each side, a knitted crescent moon and a petal sun high
   * over the road, and pastel rings and planets in the sky. Every prop is
   * baked into one merged mesh per material, so the cost is a few calls.
   */
  addPastelCloudTown(scenery, len) {
    const buckets = new Map();
    const tmpMatrix = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3();
    const add = (geometry, material, position, scale, rot = null) => {
      let bucket = buckets.get(material.uuid);
      if (!bucket) buckets.set(material.uuid, (bucket = { material, geos: [] }));
      let geo = geometry.clone();
      if (geo.index) {
        const flat = geo.toNonIndexed();
        geo.dispose();
        geo = flat;
      }
      tmpPos.set(position[0], position[1], position[2]);
      if (rot) tmpQuat.setFromEuler(rot);
      else tmpQuat.set(0, 0, 0, 1);
      tmpScale.set(scale[0], scale[1], scale[2]);
      geo.applyMatrix4(tmpMatrix.compose(tmpPos, tmpQuat, tmpScale));
      bucket.geos.push(geo);
    };
    // One castle on a cloud bank per stretch, left then right, so the road is
    // never crowded but a castle is always near.
    let flip = Math.random() < 0.5 ? 1 : -1;
    for (let z = -len / 2 + 20; z < len / 2 - 16; z += rand(52, 70)) {
      const side = flip;
      flip = -flip;
      const x = side * (TRACK_HALF + rand(9, 12));
      const y = rand(3.6, 5.4);
      const scale = rand(2.2, 2.8);
      // The bank of cloud it floats on.
      for (let i = 0; i < 5; i++) {
        add(foliageGeo, i % 2 ? M.cloud : M.candyCloud,
          [x + rand(-3.2, 3.2), y - 1.6 + rand(-0.3, 0.3), z + rand(-2.2, 2.2)],
          [rand(1.5, 2.3), rand(0.8, 1.1), rand(1.4, 2.0)]);
      }
      // Keep and four towers in mint, sky and pink, with dome roofs.
      add(boxGeo, M.candyCream, [x, y + scale * 0.55, z], [scale * 1.5, scale * 1.1, scale * 1.5]);
      add(boxGeo, M.candyCloud, [x, y + scale * 1.12, z], [scale * 1.6, scale * 0.12, scale * 1.6]);
      const towerMats = [M.candyCloud, M.crystal, M.candy, M.cotton];
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const tx = x + Math.cos(a) * scale * 0.72;
        const tz = z + Math.sin(a) * scale * 0.72;
        const th = scale * rand(1.1, 1.7);
        add(cylGeo, towerMats[i], [tx, y + th * 0.5, tz], [scale * 0.24, th, scale * 0.24]);
        add(coneGeo, i % 2 ? M.candy : M.gold, [tx, y + th + scale * 0.22, tz], [scale * 0.36, scale * 0.5, scale * 0.36]);
      }
      // A rainbow flag on the tallest tower.
      add(cylGeo, M.candyCream, [x, y + scale * 1.9, z], [0.04, scale * 0.6, 0.04]);
      add(boxGeo, M.candy, [x + scale * 0.16, y + scale * 2.12, z], [scale * 0.3, scale * 0.16, 0.05]);
    }
    // A short lollipop and a candy cane post on the road edge, at a few points.
    for (let z = -len / 2 + 12; z < len / 2 - 8; z += rand(26, 40)) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = side * (TRACK_HALF + rand(2.6, 4.2));
      if (Math.random() < 0.5) {
        add(cylGeo, M.candyCream, [x, 0.8, z], [0.07, 1.6, 0.07]);
        add(ringGeo, M.candy, [x, 1.85, z], [0.62, 0.62, 0.3], new THREE.Euler(0, 0, 0));
        add(ringGeo, M.candyCream, [x, 1.85, z], [0.3, 0.3, 0.32]);
      } else {
        add(cylGeo, M.candyCream, [x, 0.7, z], [0.12, 1.4, 0.12]);
        add(cylGeo, M.candy, [x, 0.95, z], [0.13, 0.2, 0.13]);
        add(cylGeo, M.candy, [x, 0.45, z], [0.13, 0.2, 0.13]);
      }
    }
    for (const { material, geos } of buckets.values()) {
      const merged = mergeGeometries(geos, false);
      for (const geo of geos) geo.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.userData.town = true;
      scenery.add(mesh);
      scenery.userData.townGeos.push(merged);
    }
  }

  addCandyTown(scenery, len) {
    // Everything is baked into one merged mesh per material, so a whole town
    // chunk costs a handful of draw calls instead of a hundred.
    const buckets = new Map();
    const tmpMatrix = new THREE.Matrix4();
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3();
    const tmpEuler = new THREE.Euler();
    const add = (geometry, material, position, scale, rotY = 0) => {
      let bucket = buckets.get(material.uuid);
      if (!bucket) buckets.set(material.uuid, (bucket = { material, geos: [] }));
      let geo = geometry.clone();
      if (geo.index) {
        const flat = geo.toNonIndexed();
        geo.dispose();
        geo = flat;
      }
      tmpPos.set(position[0], position[1], position[2]);
      tmpQuat.setFromEuler(tmpEuler.set(0, rotY, 0));
      tmpScale.set(scale[0], scale[1], scale[2]);
      geo.applyMatrix4(tmpMatrix.compose(tmpPos, tmpQuat, tmpScale));
      bucket.geos.push(geo);
    };
    const baseTone = CANDY_TOWN_TONES[this.biome.id] || CANDY_TOWN_TONES.candy;
    // The town wears the same sky skin as its treehouse door, so the bands,
    // roofs and lit windows of the buildings match the level's door. The band
    // has its own glowing copy, or it faded into the pale pastel walls.
    const sky = this.treehouseSkin();
    const bandMat = sky.door.clone();
    bandMat.emissive = new THREE.Color(sky.door.color);
    bandMat.emissiveIntensity = 0.5;
    const tone = { ...baseTone, band: bandMat, roof: sky.roof, awning: sky.trim, glow: sky.glow };
    const canopies = tone.canopies;

    // Arcade gates: buildings that bridge the street. Their ground floor is
    // open, so the run goes right through the building and carries on.
    for (let z = -len / 2 + 30; z < len / 2 - 26; z += rand(64, 92)) {
      const height = rand(3.9, 4.7);
      const span = TRACK_HALF * 2 + 4.4;
      add(boxGeo, tone.body[0], [0, height + 0.35, z], [span, 1.2, 2.6]);
      add(boxGeo, tone.roof, [0, height + 1.1, z], [span + 0.8, 0.36, 3.1]);
      for (const side of [-1, 1]) {
        add(boxGeo, tone.body[1], [side * (TRACK_HALF + 1.14), height / 2, z], [2.0, height, 2.6]);
        add(boxGeo, tone.band, [side * (TRACK_HALF + 1.14), height - 0.35, z], [2.2, 0.28, 2.8]);
        add(boxGeo, tone.awning, [side * (TRACK_HALF - 0.2), height - 1.05, z], [1.1, 0.16, 2.4]);
      }
      for (let w = -2; w <= 2; w++) {
        add(boxGeo, tone.glow, [w * (TRACK_HALF * 0.42), height + 0.32, z - 1.32], [0.7, 0.4, 0.06]);
      }
    }

    // Chocolate-bar buildings, one to four floors, so the skyline steps.
    for (let z = -len / 2 + 8; z < len / 2 - 6; z += 15) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.22) continue;
        const floors = 1 + Math.floor(Math.random() * 4);
        const w = rand(2.2, 3.2);
        const d = rand(2.4, 3.4);
        const x = side * (TRACK_HALF + rand(2.0, 3.4));
        const floorHeight = 1.55;
        const height = floors * floorHeight;
        const bodyMaterial = Math.random() < 0.5 ? tone.body[0] : tone.body[1];
        add(boxGeo, bodyMaterial, [x, height / 2 - 0.2, z], [w, height, d]);
        // cream banding between floors, like a stacked chocolate bar
        for (let f = 1; f <= floors; f++) {
          add(boxGeo, tone.band, [x, f * floorHeight - 0.2, z], [w + 0.34, 0.32, d + 0.34]);
        }
        // melt-coloured windows facing the track
        for (let f = 0; f < floors; f++) {
          for (const c of [-1, 1]) {
            add(boxGeo, Math.random() < 0.3 ? tone.glow : tone.band,
              [x - side * (w / 2 + 0.05), f * floorHeight + 0.6, z + c * d * 0.22],
              [0.1, 0.52, 0.5]);
          }
        }
        // wafer roof and a gumdrop finial
        add(boxGeo, tone.roof, [x, height - 0.02, z], [w + 0.55, 0.3, d + 0.55]);
        add(foliageGeo, tone.finial, [x, height + 0.42, z], [0.42, 0.5, 0.42]);
        // striped shop awning over the street
        add(boxGeo, tone.awning, [x - side * (w / 2 + 0.22), height - 0.6, z], [0.26, 0.5, d * 0.8]);
      }
    }

    // Peppermint street walls in front of the buildings.
    for (let z = -len / 2 + 8; z < len / 2 - 6; z += 15) {
      for (const side of [-1, 1]) {
        const x = side * (TRACK_HALF + 1.35);
        add(boxGeo, tone.curb, [x, 0.5, z], [0.3, 1.0, 11]);
        for (let stripe = 0; stripe < 5; stripe++) {
          add(boxGeo, tone.stripe, [x, 0.5, z - 4.4 + stripe * 2.2], [0.34, 1.02, 0.62]);
        }
        add(boxGeo, tone.cap, [x, 1.06, z], [0.42, 0.16, 11]);
      }
    }

    // Real trees grown out of chocolate and sugar, in the gaps between buildings.
    for (let z = -len / 2 + 15.5; z < len / 2 - 4; z += 15) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.3) continue;
        const x = side * (TRACK_HALF + rand(1.15, 1.85));
        const trunkHeight = rand(2.6, 4.2);
        add(cylGeo, tone.trunk, [x, trunkHeight * 0.42 - 0.4, z], [0.24, trunkHeight, 0.24]);
        const canopy = canopies[Math.floor(Math.random() * canopies.length)];
        add(foliageGeo, canopy, [x, trunkHeight * 0.78, z], [1.15, 0.95, 1.15]);
        add(foliageGeo, canopy, [x + side * 0.55, trunkHeight * 0.62, z + 0.45], [0.68, 0.6, 0.68]);
        add(ringGeo, tone.band, [x, trunkHeight * 0.78, z], [0.86, 0.86, 0.3]);
      }
    }

    for (const { material, geos } of buckets.values()) {
      const merged = mergeGeometries(geos, false);
      for (const geo of geos) geo.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.town = true;
      scenery.add(mesh);
      scenery.userData.townGeos.push(merged);
    }
    buckets.clear();
  }

  /** Chocolate Lava town: Kit Kat slabs, Snickers stacks and bar towers. */
  addChocoDistrict(scenery, len) {
    const add = (geometry, material, position, scale, rotation = null) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      if (rotation) mesh.rotation.set(...rotation);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scenery.add(mesh);
    };
    for (let z = -len / 2 + 7; z < len / 2 - 5; z += 11) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.12) continue;
        const x = side * (TRACK_HALF + rand(2.2, 4.6));
        const style = Math.random();
        if (style < 0.3) {
          // Kit Kat: a caramel slab faced with four chocolate wafer fingers.
          const height = rand(3.2, 6.4);
          const width = rand(2.0, 2.9);
          add(boxGeo, M.caramel, [x, height * 0.5, z], [width, height, 2.2]);
          for (let i = 0; i < 4; i++) {
            add(boxGeo, M.chocolate, [x + (i - 1.5) * (width / 4), height * 0.52, z + 1.18], [width / 4 - 0.08, height * 0.94, 0.3]);
          }
          add(boxGeo, M.chocolate, [x, height + 0.16, z], [width + 0.18, 0.32, 2.5]);
        } else if (style < 0.56) {
          // Snickers: chocolate base, nougat middle, caramel cap with peanuts.
          const height = rand(2.6, 4.4);
          const width = rand(2.2, 3.2);
          const depth = rand(2.2, 3.0);
          add(boxGeo, M.chocolate, [x, height * 0.36, z], [width, height * 0.72, depth]);
          add(boxGeo, M.chocolate, [x, height * 0.78, z], [width * 0.94, height * 0.16, depth * 0.94]);
          add(boxGeo, M.caramel, [x, height * 0.89, z], [width * 0.98, height * 0.1, depth * 0.98]);
          for (let i = 0; i < 3; i++) {
            add(icoGeo, M.caramel, [x + rand(-width * 0.35, width * 0.35), height * 0.95, z + rand(-depth * 0.35, depth * 0.35)], [0.22, 0.14, 0.22]);
          }
        } else if (style < 0.72) {
          // A wrapped chocolate bar tower with a caramel seam.
          const height = rand(3.0, 5.6);
          const width = rand(2.0, 2.8);
          add(boxGeo, M.chocolate, [x, height * 0.5, z], [width, height, 2.0]);
          add(boxGeo, M.caramel, [x, height * 0.5, z + 1.01], [width * 0.86, height * 0.72, 0.06]);
          for (let i = 0; i < 3; i++) {
            add(boxGeo, M.chocolate, [x + (i - 1) * width * 0.3, height + 0.18, z], [width * 0.26, 0.3, 2.0]);
          }
        } else if (style < 0.84) {
          // Layered cookie stack: dark wafer discs with cream between.
          const discs = 4 + Math.floor(Math.random() * 3);
          const radius = rand(1.1, 1.7);
          for (let i = 0; i < discs; i++) {
            const disc = i % 2 ? M.chocolate : M.caramel;
            add(cylGeo, disc, [x, 0.22 + i * 0.46, z], [radius, 0.22, radius]);
          }
          add(icoGeo, M.candyCream, [x, 0.4 + discs * 0.46, z], [radius * 0.34, 0.3, radius * 0.34]);
        } else if (style < 0.93) {
          // Cocoa silo: a tall drum with a cream lid and a tap.
          const height = rand(3.4, 5.8);
          const radius = rand(1.2, 1.8);
          add(cylGeo, M.chocolate, [x, height * 0.5, z], [radius, height, radius]);
          add(cylGeo, M.candyCream, [x, height + 0.16, z], [radius * 1.06, 0.32, radius * 1.06]);
          add(boxGeo, M.caramel, [x, 0.5, z + radius * 0.98], [0.28, 0.9, 0.28]);
        } else {
          // Chocolate fountain plaza: tiers in a caramel pool.
          const radius = rand(1.3, 1.9);
          add(cylGeo, M.caramel, [x, 0.16, z], [radius * 1.5, 0.3, radius * 1.5]);
          add(cylGeo, M.chocolate, [x, 0.85, z], [radius * 0.75, 1.4, radius * 0.75]);
          add(coneGeo, M.chocolate, [x, 1.9, z], [radius * 0.95, 0.9, radius * 0.95]);
          add(icoGeo, M.candyCream, [x, 2.35, z], [0.26, 0.26, 0.26]);
        }
      }
    }
  }

  /** A little candy treehouse perched in a cane: deck, cabin, lit windows, ladder. */
  addCaneTreehouse(scenery, x, z) {
    const deckY = rand(3.0, 4.2);
    const [stripe, base] = this.caneColours();
    const cream = M.candyCream;
    const pink = new THREE.MeshStandardMaterial({ color: 0xffa8da, roughness: 0.5, emissive: 0x5a2548, emissiveIntensity: 0.32 });
    const wafer = new THREE.MeshStandardMaterial({ color: 0xd79a5c, roughness: 0.72 });
    const lit = new THREE.MeshStandardMaterial({ color: 0xfff0bd, emissive: 0xffb347, emissiveIntensity: 1.35, roughness: 0.4 });
    const add = (geometry, material, lx, ly, lz, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x + lx, ly, z + lz);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.set(rx, ry, rz);
      mesh.castShadow = true;
      mesh.name = 'treehouse';
      scenery.add(mesh);
      return mesh;
    };
    // The candy cane it sits in.
    const cane = new THREE.Mesh(candyCaneGeometry(stripe, base), candyCaneMaterial);
    cane.scale.setScalar(Math.max(1.1, deckY / 5.4));
    cane.position.set(x, -0.35, z);
    cane.rotation.y = rand(-0.4, 0.4);
    cane.castShadow = true;
    cane.name = 'treehouse';
    scenery.add(cane);
    // Deck with icing edges and drips.
    add(boxGeo, cream, 0, deckY, 0, 2.7, 0.2, 2.5);
    for (const [rx, rz, rw, rd] of [[0, 1.3, 2.86, 0.18], [0, -1.3, 2.86, 0.18], [-1.39, 0, 0.18, 2.78], [1.39, 0, 0.18, 2.78]]) {
      add(boxGeo, pink, rx, deckY - 0.02, rz, rw, 0.3, rd);
    }
    for (let i = 0; i < 7; i += 1) {
      add(icoGeo, pink, -1.05 + i * 0.35, deckY - 0.3, 1.36, 0.11, 0.16 + (i % 3) * 0.04, 0.11);
    }
    // Cream railings with pink posts on three sides.
    for (const [rx, rz, rw, rd] of [[0, 1.2, 2.7, 0.1], [-1.3, 0, 0.1, 2.5], [1.3, 0, 0.1, 2.5]]) {
      add(boxGeo, cream, rx, deckY + 0.68, rz, rw, 0.1, rd);
      add(boxGeo, cream, rx, deckY + 0.36, rz, rw, 0.08, rd);
    }
    for (const [rx, rz] of [[-1.3, 1.2], [0, 1.2], [1.3, 1.2], [-1.3, -1.2], [1.3, -1.2]]) {
      add(cylGeo, pink, rx, deckY + 0.42, rz, 0.16, 0.84, 0.16);
      add(icoGeo, M.gold, rx, deckY + 0.9, rz, 0.13, 0.13, 0.13);
    }
    // Cabin: warm walls, a pink corner trim and a soft wafer roof.
    add(boxGeo, cream, 0, deckY + 0.82, 0, 1.9, 1.45, 1.75);
    add(boxGeo, cream, 0, deckY + 0.2, 0, 2.02, 0.16, 1.87);
    add(boxGeo, pink, 0, deckY + 1.44, 0, 2.04, 0.16, 1.89);
    add(coneGeo, M.candy, 0, deckY + 2.12, 0, 1.75, 1.2, 1.65, 0, Math.PI / 4, 0);
    add(coneGeo, pink, 0, deckY + 2.02, 0, 1.84, 0.4, 1.74, 0, Math.PI / 4, 0);
    add(icoGeo, M.gumdrop, 0, deckY + 2.78, 0, 0.26, 0.3, 0.26);
    // Warm framed windows facing the track, with a flower box.
    for (const wx of [-0.46, 0.46]) {
      add(boxGeo, cream, wx, deckY + 0.95, 0.88, 0.58, 0.62, 0.08);
      add(boxGeo, lit, wx, deckY + 0.95, 0.93, 0.42, 0.46, 0.06);
      add(boxGeo, wafer, wx, deckY + 0.95, 0.97, 0.05, 0.46, 0.04);
      add(boxGeo, wafer, wx, deckY + 0.95, 0.97, 0.42, 0.05, 0.04);
    }
    add(boxGeo, pink, 0, deckY + 0.53, 0.96, 1.34, 0.14, 0.22);
    for (let i = 0; i < 4; i += 1) {
      add(icoGeo, i % 2 ? M.gumdrop : cream, -0.45 + i * 0.3, deckY + 0.64, 0.97, 0.1, 0.1, 0.1);
    }
    // A little lantern hanging by the ladder.
    add(boxGeo, cream, 1.42, deckY + 0.58, 0.85, 0.55, 0.07, 0.07);
    add(cylGeo, M.gold, 1.66, deckY + 0.38, 0.85, 0.04, 0.34, 0.04);
    add(icoGeo, lit, 1.66, deckY + 0.14, 0.85, 0.2, 0.24, 0.2);
    // A ladder from the deck down to the forest floor.
    for (const side of [-1, 1]) {
      add(cylGeo, cream, 0.95 + side * 0.22, deckY * 0.5, -0.9, 0.07, deckY, 0.07);
    }
    for (let i = 0; i < 5; i += 1) {
      add(boxGeo, pink, 0.95, 0.55 + i * (deckY * 0.17), -0.9, 0.5, 0.07, 0.07);
    }
  }

  /** Lucky Galaxy skyline: crystal palace towers with cloud caps and gold finials. */
  addCharmCastle(scenery, len) {
    const add = (geometry, material, position, scale, rotation = null) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      if (rotation) mesh.rotation.set(...rotation);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scenery.add(mesh);
    };
    for (let z = -len / 2 + 8; z < len / 2 - 6; z += 16) {
      for (const side of [-1, 1]) {
        if (Math.random() < 0.2) continue;
        const x = side * (TRACK_HALF + rand(2.4, 4.6));
        const height = rand(3.0, 6.8);
        const width = rand(1.8, 2.6);
        const depth = rand(1.8, 2.4);
        add(boxGeo, M.crystal, [x, height * 0.5, z], [width, height, depth]);
        add(boxGeo, M.cloud, [x, height + 0.22, z], [width + 0.35, 0.5, depth + 0.35]);
        add(coneGeo, M.gold, [x, height + 1.0, z], [0.5, 1.5, 0.5]);
        if (Math.random() < 0.55) {
          add(coneGeo, M.crystal, [x + side * 0.9, height * 0.78, z + 0.6], [0.36, 1.2, 0.36]);
        }
      }
    }
  }

  /**
   * Alien Candy scenery, in the game's own cute puffle style: pastel
   * saucers bobbing beside the road, ringed candy planets, glowing
   * crystals, space-candy lollipops and round alien puffles (the same
   * puffle silhouette) waving from the sidelines. In-level dressing,
   * never banners over the road.
   */
  addAlienTown(scenery, len) {
    const add = (geometry, material, position, scale, rotation = null, parent = scenery) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      if (rotation) mesh.rotation.set(...rotation);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    // Own bright materials: the shared palette is re-tinted per biome
    // and washed these props out to grey silhouettes.
    const basic = (color, opacity = 1) => new THREE.MeshBasicMaterial({
      color, transparent: opacity < 1, opacity,
    });
    const alienMats = {
      silver: basic(0xd9e6ff), mint: basic(0x7dffb0), pink: basic(0xffb3e8),
      cyan: basic(0x8ff0ff), gold: basic(0xffe45e), green: basic(0x59e07a),
      white: basic(0xffffff), ink: basic(0x241436), beam: basic(0xbaffd9, 0.35),
      purple: basic(0xc4a6ff),
    };
    const saucerMats = [alienMats.silver, alienMats.mint, alienMats.pink, alienMats.cyan];
    for (let z = -len / 2 + 7; z < len / 2 - 5; z += 13) {
      for (const side of [-1, 1]) {
        const roll = Math.random();
        const x = side * rand(10.4, 12.6); // just outside the outer lanes, in view
        if (roll < 0.34) {
          // A cute saucer hovering over the sideline, lights around its rim.
          const saucer = new THREE.Group();
          add(cylGeo, saucerMats[(Math.random() * saucerMats.length) | 0], [0, 0, 0], [1.5, 0.32, 1.5], null, saucer);
          add(eggGeo, alienMats.cyan, [0, 0.34, 0], [1.5, 1.1, 1.5], null, saucer);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            add(gemGeo, i % 2 ? alienMats.mint : alienMats.gold, [Math.cos(a) * 1.42, -0.1, Math.sin(a) * 1.42], [0.5, 0.5, 0.5], null, saucer);
          }
          // A soft beam of light under the saucer.
          const beam = add(coneGeo, alienMats.beam, [0, -1.5, 0], [1.7, 2.8, 1.7], [Math.PI, 0, 0], saucer);
          beam.castShadow = false;
          saucer.scale.setScalar(1.9);
          saucer.position.set(x, rand(3.0, 4.2), z + rand(-2, 2));
          saucer.rotation.z = rand(-0.12, 0.12);
          scenery.add(saucer);
        } else if (roll < 0.58) {
          // A ringed candy planet on a lollipop stick.
          add(cylGeo, alienMats.white, [x, 1.1, z], [0.09, 2.2, 0.09]);
          add(eggGeo, Math.random() < 0.5 ? alienMats.pink : alienMats.purple, [x, 2.9, z], [2.2, 2.2, 2.2]);
          add(ringGeo, alienMats.gold, [x, 2.9, z], [3.4, 3.4, 3.4], [Math.PI / 2.6, 0, 0.3]);
        } else if (roll < 0.82) {
          // Glowing crystal cluster.
          for (let i = 0; i < 3; i++) {
            add(gemGeo, i % 2 ? alienMats.cyan : alienMats.purple,
              [x + rand(-0.7, 0.7), rand(0.5, 1.1), z + rand(-0.7, 0.7)],
              [rand(1.4, 2.4), rand(2.6, 4.4), rand(1.4, 2.4)],
              [rand(-0.2, 0.2), rand(0, 3), rand(-0.25, 0.25)]);
          }
        } else {
          // A round alien puffle statue: puffle body, eyes, antennae.
          const puff = new THREE.Group();
          add(eggGeo, alienMats.green, [0, 0.75, 0], [1.9, 1.9, 1.9], null, puff);
          add(eggGeo, alienMats.white, [-0.24, 0.95, 0.72], [0.42, 0.5, 0.3], null, puff);
          add(eggGeo, alienMats.white, [0.24, 0.95, 0.72], [0.42, 0.5, 0.3], null, puff);
          add(gemGeo, alienMats.ink, [-0.24, 0.95, 0.92], [0.34, 0.42, 0.2], null, puff);
          add(gemGeo, alienMats.ink, [0.24, 0.95, 0.92], [0.34, 0.42, 0.2], null, puff);
          for (const s2 of [-1, 1]) {
            add(cylGeo, alienMats.green, [s2 * 0.3, 1.75, 0], [0.05, 0.7, 0.05], [0, 0, s2 * 0.35], puff);
            add(gemGeo, alienMats.mint, [s2 * 0.44, 2.12, 0], [0.55, 0.55, 0.55], null, puff);
          }
          puff.scale.setScalar(1.5);
          puff.position.set(x, 0, z);
          puff.rotation.y = side < 0 ? 0.5 : -0.5;
          scenery.add(puff);
        }
      }
    }
  }

  /** A wide glow ring over the road, painted with the realm's crystal colour. */
  addRealmGlowRing(parent, z) {
    // Kept for old saves only. No piece calls it now: the rings stacked up
    // into a white dome over the road.
    return;
    const color = new THREE.Color(this.biome?.crystal || '#ffffff');
    const outer = new THREE.MeshBasicMaterial({
      color: color.clone().lerp(new THREE.Color(0xffffff), 0.45),
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const inner = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, inner);
    ring.scale.set(8.4, 5.6, 8.4);
    ring.position.set(0, 4.6, z);
    ring.rotation.x = -0.12;
    parent.add(ring);
    const halo = new THREE.Mesh(ringGeo, outer);
    halo.scale.set(11.2, 7.4, 11.2);
    halo.position.set(0, 4.6, z);
    halo.rotation.x = -0.12;
    parent.add(halo);
  }

  /** One small pastel prop for the side of the road. */
  addPastelProp(scenery, x, z, side) {
    const roll = Math.random();
    const g = new THREE.Group();
    if (roll < 0.3) {
      // A lollipop: a white stick and a swirl disc, like the page's candy trees.
      const stick = new THREE.Mesh(cylGeo, M.candyCream);
      stick.scale.set(0.08, 2.6, 0.08);
      stick.position.y = 1.3;
      const head = new THREE.Mesh(cylGeo, pastelSwirlMat);
      head.scale.set(0.95, 0.14, 0.95);
      head.rotation.x = Math.PI / 2;
      head.position.y = 2.7;
      g.add(stick, head);
    } else if (roll < 0.55) {
      // A candy cane: a striped post with a hooked top.
      const post = new THREE.Mesh(cylGeo, M.candyCream);
      post.scale.set(0.14, 2.4, 0.14);
      post.position.y = 1.2;
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 8, 16, Math.PI), M.candy);
      hook.position.set(0.42, 2.4, 0);
      g.add(post, hook);
    } else if (roll < 0.8) {
      // A smiling star, floating over the road.
      const star = new THREE.Mesh(pastelStarGeo, M.gold);
      star.scale.setScalar(0.9);
      star.position.y = 2.6;
      g.add(star);
    } else {
      // A cloud puff with a little face, like the page's smiling clouds.
      for (const [dx, dy, dz, r] of [[0, 0.2, 0, 0.7], [-0.6, 0, 0.05, 0.5], [0.6, 0, 0.05, 0.5]]) {
        const puff = new THREE.Mesh(foliageGeo, M.candyCloud || M.cloud);
        puff.scale.setScalar(r);
        puff.position.set(dx, 2.2 + dy, dz);
        g.add(puff);
      }
    }
    g.position.set(x, 0, z);
    g.rotation.y = rand(0, Math.PI * 2);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scenery.add(g);
  }

  /**
   * The pastel page sky, built in 3D over a rolling road: a wide rainbow arc,
   * a crocheted sun and moon, two ringed planets and shooting stars with
   * rainbow tails. The group follows the runner, so the sky never runs out.
   */
  buildPastelSky(scene) {
    const art = this.dreamArt || 'candy';
    if (this.pastelSkyGroup && this.dreamSkyArt && this.dreamSkyArt !== art) {
      scene.remove(this.pastelSkyGroup);
      this.pastelSkyGroup = null;
      this.dreamSkyUpdate = null;
    }
    if (this.pastelSkyGroup) return this.pastelSkyGroup;
    const sky = buildDreamSky(art);
    sky.group.visible = !isPaintedScenery();
    scene.add(sky.group);
    this.pastelSkyGroup = sky.group;
    this.dreamSkyUpdate = sky.update;
    this.dreamSkyArt = art;
    return sky.group;
  }

  buildPastelSkyLegacy(scene) {
    if (this.pastelSkyGroup) return this.pastelSkyGroup;
    const group = new THREE.Group();
    // A wide pastel rainbow, low on the horizon and straight ahead.
    const rainbow = new THREE.Group();
    PASTEL_RAINBOW.forEach((color, i) => {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(58 - i * 2.2, 1.2, 10, 64, Math.PI),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, fog: false })
      );
      rainbow.add(arc);
    });
    rainbow.position.set(0, 8, -104);
    group.add(rainbow);
    // Crocheted sun on the right, with a ring of petals.
    const sun = new THREE.Group();
    sun.add(new THREE.Mesh(new THREE.SphereGeometry(4.6, 24, 20), yarnSunMat));
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), yarnSunMat);
      petal.position.set(Math.cos(a) * 4.7, Math.sin(a) * 4.7, 0);
      sun.add(petal);
    }
    sun.position.set(19, 33, -92);
    group.add(sun);
    // A crocheted crescent moon with a pink bow, on the left.
    const moon = new THREE.Group();
    for (let i = 0; i <= 12; i += 1) {
      const frac = i / 12;
      const ang = (frac - 0.5) * Math.PI * 1.2;
      const seg = new THREE.Mesh(new THREE.SphereGeometry(2.1 * Math.sin(frac * Math.PI) + 0.5, 12, 10), yarnMoonMat);
      seg.position.set(-Math.cos(ang) * 3.8 + 2.2, Math.sin(ang) * 4.6, 0);
      moon.add(seg);
    }
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.4, 8), M.candy);
    bow.rotation.z = -Math.PI / 2;
    bow.position.set(-0.6, -2.2, 1.6);
    moon.add(bow);
    moon.position.set(-19, 33, -90);
    group.add(moon);
    // Two ringed pastel planets.
    for (const [px, py, ring] of [[-27, 21, 0xa6e1ff], [28, 22, 0xffc8e2]]) {
      const planet = new THREE.Mesh(new THREE.SphereGeometry(2.8, 20, 16), yarnPlanetMat);
      planet.position.set(px, py, -80);
      const band = new THREE.Mesh(
        new THREE.RingGeometry(3.7, 5.4, 32),
        new THREE.MeshBasicMaterial({ color: ring, side: THREE.DoubleSide, transparent: true, opacity: 0.8, fog: false })
      );
      band.position.copy(planet.position);
      band.rotation.set(Math.PI * 0.42, 0.22, 0);
      group.add(planet, band);
    }
    // Shooting stars with three rainbow tails.
    this.pastelStars = [];
    for (const [sx, sy, dir] of [[-11, 39, 1], [31, 17, -1]]) {
      const star = new THREE.Group();
      const head = new THREE.Mesh(pastelStarGeo, new THREE.MeshBasicMaterial({ color: 0xffe484, fog: false }));
      head.scale.setScalar(1.8);
      star.add(head);
      [0xff9ec7, 0xfff08a, 0x9ce2ff].forEach((color, idx) => {
        const tail = new THREE.Mesh(
          new THREE.BoxGeometry(5.4, 0.34, 0.18),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, fog: false })
        );
        tail.position.set(dir * 3.2, (idx - 1) * 0.4, -0.12);
        tail.rotation.z = dir * -0.18;
        star.add(tail);
      });
      star.position.set(sx, sy, -92);
      group.add(star);
      this.pastelStars.push({ mesh: star, baseX: sx, baseY: sy, phase: Math.random() * 6 });
    }
    group.userData.fog = false;
    scene.add(group);
    this.pastelSkyGroup = group;
    this.pastelSun = sun;
    this.pastelMoon = moon;
    return group;
  }

  /** Keep the pastel sky ahead of the runner, so it never slides out of view. */
  stepPastelSky(time, ahead) {
    const group = this.pastelSkyGroup;
    if (!group) return;
    group.position.set(ahead.x, 0, ahead.z);
    group.rotation.y = -ahead.yaw;
    if (this.dreamSkyUpdate) this.dreamSkyUpdate(time);
  }

  stepPastelSkyLegacy(time, ahead) {
    const group = this.pastelSkyGroup;
    if (!group) return;
    group.position.set(ahead.x, 0, ahead.z);
    group.rotation.y = -ahead.yaw;
    this.pastelMoon.position.y = 33 + Math.sin(time * 1.5) * 0.6;
    for (const s of this.pastelStars || []) {
      s.mesh.position.y = s.baseY + Math.sin(time * 1.8 + s.phase) * 0.7;
      s.mesh.position.x = s.baseX + Math.cos(time * 1.1 + s.phase) * 0.9;
    }
  }

  addBiomeLandmark(scenery, x, z, side) {
    const id = this.biome.id;
    const add = (geometry, material, position, scale, rotation = null) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...position);
      mesh.scale.set(...scale);
      if (rotation) mesh.rotation.set(...rotation);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scenery.add(mesh);
      if ([M.leaf, M.leafDark, M.cloud, M.cotton, M.candyCloud].includes(material)) {
        scenery.userData.windMeshes.push({
          mesh,
          rotation: mesh.rotation.z,
          phase: rand(0, Math.PI * 2),
          amount: material === M.cloud ? 0.025 : 0.055,
        });
      }
      return mesh;
    };

    if (id === 'cake') {
      // A cake you can walk around: tiers, sprinkles and one tall candle.
      add(cylGeo, M.candyCream, [x, 0.45, z], [2.0, 0.9, 2.0]);
      add(cylGeo, M.candy, [x, 1.2, z], [1.55, 0.7, 1.55]);
      add(cylGeo, M.candyCream, [x, 1.72, z], [1.1, 0.5, 1.1]);
      add(cylGeo, M.candy, [x, 2.1, z], [0.68, 0.4, 0.68]);
      add(cylGeo, M.candyCream, [x, 2.36, z], [0.12, 0.5, 0.12]);
      add(coneGeo, M.gold, [x, 2.78, z], [0.16, 0.34, 0.16]);
      for (let i = 0; i < 7; i++) {
        add(boxGeo, pick([M.candy, M.gold, M.crystal, M.cotton, M.gummy]),
          [x + rand(-1.2, 1.2), 1.62 + rand(-0.12, 0.2), z + rand(-1.2, 1.2)],
          [0.14, 0.05, 0.24], [0, rand(0, 3), 0]);
      }
    }

    if (['candy', 'donut', 'chocolate', 'lollipop', 'gummy'].includes(id)) {
      const sweetTreeCanopies = {
        candy: [M.candy, M.cotton],
        donut: [M.caramel, M.candy],
        chocolate: [M.chocolate, M.caramel],
        lollipop: [M.coral, M.crystal],
        gummy: [M.gummy, M.gumdrop],
      }[id];
      const canopy = pick(sweetTreeCanopies);
      add(cylGeo, id === 'chocolate' ? M.caramel : M.candyCream,
        [x, 0.55, z], [0.2, 2.4, 0.2]);
      if (id === 'lollipop') {
        add(foliageGeo, canopy, [x, 2.15, z], [1.05, 1.05, 0.56]);
        add(ringGeo, M.candyCream, [x, 2.15, z + 0.12], [0.8, 0.8, 0.28], [0, 0, side * 0.12]);
      } else if (id === 'donut') {
        add(ringGeo, canopy, [x, 2.0, z], [0.92, 0.92, 0.38], [0.12, 0, side * 0.1]);
        add(foliageGeo, M.candyCloud, [x + side * 0.62, 1.55, z + 0.18], [0.52, 0.35, 0.48]);
      } else if (id === 'chocolate') {
        add(boxGeo, M.chocolate, [x, 2.0, z], [1.45, 1.1, 1.1]);
        add(foliageGeo, M.caramel, [x, 2.72, z], [0.92, 0.38, 0.82]);
      } else {
        add(foliageGeo, canopy, [x, 2.0, z], [1.1, 0.78, 1.0]);
        add(foliageGeo, id === 'gummy' ? M.alienBlue : M.candyCloud,
          [x + side * 0.55, 1.7, z + 0.32], [0.56, 0.42, 0.52]);
      }
    }

    if (['candy', 'donut', 'chocolate', 'lollipop', 'gummy', 'spaghetti'].includes(id) && Math.random() < 0.42) {
      const cloudColors = id === 'chocolate'
        ? [M.candyCream, M.caramel]
        : id === 'gummy'
          ? [M.alienBlue, M.alienGreen, M.alienPurple]
          : id === 'spaghetti'
            ? [M.candyCream, M.parmesan]
          : [M.candyCloud, M.candyCream, M.cotton];
      const cloudY = rand(3.2, 5.2);
      for (const [dx, dy, dz, scale] of [
        [0, 0, 0, 1.0],
        [-0.62, -0.12, 0.04, 0.72],
        [0.62, -0.08, -0.03, 0.8],
      ]) {
        add(foliageGeo, pick(cloudColors),
          [x + dx, cloudY + dy, z + dz],
          [scale, scale * 0.55, scale * 0.72]);
      }
    }

    if (id === 'candy') {
      const cake = add(cylGeo, M.cotton, [x, 0.2, z], [1.35, 1.8, 1.35]);
      cake.rotation.z = rand(-0.08, 0.08);
      add(cylGeo, M.candy, [x, 1.0, z], [1.42, 0.22, 1.42]);
      add(cylGeo, M.candyCream, [x, 1.22, z], [0.62, 0.32, 0.62]);
      for (let sprinkle = 0; sprinkle < 5; sprinkle++) {
        const angle = (sprinkle / 5) * Math.PI * 2;
        add(icoGeo, sprinkle % 2 ? M.gold : M.crystal,
          [x + Math.cos(angle) * 0.85, 0.85, z + Math.sin(angle) * 0.85],
          [0.16, 0.12, 0.16]);
      }
      const [caneStripe, caneBase] = this.caneColours();
      add(candyCaneGeometry(caneStripe, caneBase), candyCaneMaterial,
        [x + side * 0.9, -0.5, z + 0.35], [0.9, 0.9, 0.9], [0, side * 0.12, 0]);
    } else if (id === 'donut') {
      add(ringGeo, M.caramel, [x, 1.65, z], [1.35, 1.35, 0.55], [0.12, 0, side * 0.08]);
      add(ringGeo, M.candy, [x, 1.82, z + 0.06], [1.28, 1.28, 0.58], [0.12, 0, side * 0.08]);
      for (let sprinkle = 0; sprinkle < 8; sprinkle++) {
        const angle = (sprinkle / 8) * Math.PI * 2;
        add(icoGeo, [M.gold, M.crystal, M.coral][sprinkle % 3],
          [x + Math.cos(angle) * 1.03, 1.82 + Math.sin(angle) * 1.03, z + 0.18],
          [0.13, 0.08, 0.16], [0, angle, 0]);
      }
      add(foliageGeo, M.cotton, [x + side * 1.5, 0.35, z + 0.3], [0.55, 0.42, 0.5]);
    } else if (id === 'chocolate') {
      add(ringGeo, M.chocolate, [x, 1.35, z], [1.25, 1.4, 0.55], [0.28, 0, side * 0.12]);
      add(ringGeo, M.caramel, [x, 1.55, z + 0.08], [0.92, 1.05, 0.5], [0.3, 0, side * 0.12]);
      add(foliageGeo, M.chocolateWater, [x - side * 0.9, 0.15, z + 0.3], [0.45, 0.38, 0.45]);
      add(foliageGeo, M.caramel, [x + side * 0.95, 0.45, z], [0.28, 0.32, 0.28]);
    } else if (id === 'lollipop') {
      const height = rand(2.7, 4.2);
      add(cylGeo, M.candyCream, [x, height * 0.34 - 1.1, z], [0.14, height, 0.14]);
      add(foliageGeo, [M.candy, M.coral, M.crystal, M.gold][Math.floor(rand(0, 4))],
        [x, height + 0.35, z], [1.0, 1.0, 0.55]);
      add(ringGeo, M.candyCream, [x, height + 0.35, z + 0.08], [0.76, 0.76, 0.28],
        [0, 0, side * 0.12]);
      add(ringGeo, M.caramel, [x, height + 0.35, z + 0.1], [0.48, 0.48, 0.3],
        [0, 0, side * 0.12]);
    } else if (id === 'gummy') {
      const height = rand(1.7, 2.8);
      add(coneGeo, M.gummy, [x, height * 0.38 - 0.7, z], [0.85, height, 0.85]);
      add(foliageGeo, M.candy, [x, height * 0.76, z], [0.56, 0.38, 0.56]);
      add(lampGeo, M.crystal, [x + side * 0.5, height * 0.72, z + 0.35], [0.13, 0.13, 0.13]);
    } else if (id === 'spaghetti') {
      for (let strand = 0; strand < 3; strand++) {
        const noodle = add(spaghettiSpiralGeo, strand === 1 ? M.tomatoSauce : M.spaghetti,
          [x + (strand - 1) * 0.55, -0.5 + strand * 0.12, z + (strand % 2) * 0.25],
          [0.92, rand(1.1, 1.65), 0.92], [0, strand * 0.72, side * 0.08]);
        noodle.castShadow = true;
      }
      add(foliageGeo, M.meatball, [x + side * 0.72, 0.4, z + 0.35], [0.55, 0.48, 0.55]);
      add(foliageGeo, M.parmesan, [x - side * 0.7, 1.2, z - 0.25], [0.4, 0.18, 0.34]);
    } else if (id === 'palmie') {
      const trunkHeight = rand(3.2, 4.8);
      add(cylGeo, M.trunk, [x, trunkHeight * 0.5 - 1.4, z], [0.28, trunkHeight, 0.28],
        [0, 0, side * 0.08]);
      for (let frond = 0; frond < 7; frond++) {
        const angle = (frond / 7) * Math.PI * 2;
        const leaf = add(coneGeo, frond % 2 ? M.leaf : M.leafDark,
          [x + Math.cos(angle) * 0.9, trunkHeight - 1.0, z + Math.sin(angle) * 0.9],
          [0.24, 1.9, 0.24], [0, -angle, Math.cos(angle) * 0.85]);
        leaf.userData.windPhase = frond * 0.7;
      }
      add(cylGeo, M.coral, [x + side * 0.6, -1.1, z + 0.4], [0.24, 0.7, 0.24]);
    } else if (id === 'desert') {
      add(icoGeo, M.sand, [x, -0.5, z], [3.8, 2.0, 4.6], [0, 0, side * 0.08]);
      add(icoGeo, M.goldStone, [x + side * 0.8, 0.2, z + 0.15], [1.25, 2.3, 0.9],
        [0, 0, side * -0.12]);
      for (let pebble = 0; pebble < 4; pebble++) {
        add(icoGeo, pebble % 2 ? M.rock : M.sand,
          [x + rand(-1.5, 1.5), -0.55, z + rand(-1.4, 1.4)],
          [rand(0.22, 0.45), rand(0.16, 0.3), rand(0.24, 0.5)]);
      }
    } else if (id === 'farland') {
      const stemHeight = rand(2.4, 3.8);
      add(cylGeo, M.alienBlue, [x, stemHeight * 0.42 - 1.1, z],
        [rand(0.3, 0.48), stemHeight, rand(0.3, 0.48)]);
      add(foliageGeo, M.alienPurple, [x, stemHeight * 0.6 + 0.1, z],
        [rand(1.6, 2.4), rand(0.65, 0.9), rand(1.4, 2.2)]);
      for (let spot = 0; spot < 5; spot++) {
        const angle = (spot / 5) * Math.PI * 2;
        add(lampGeo, M.alienGreen,
          [x + Math.cos(angle) * 0.7, stemHeight * 0.6 + 0.18, z + Math.sin(angle) * 0.7],
          [0.12, 0.12, 0.12]);
      }
    } else if (id === 'radioactive') {
      add(cylGeo, M.toxic, [x, -0.75, z], [0.42, 1.15, 0.42]);
      add(ringGeo, M.goldStone, [x, -0.4, z], [0.48, 0.48, 0.48], [Math.PI / 2, 0, 0]);
      add(foliageGeo, M.toxicWater, [x + side * 0.65, -0.38, z + 0.35], [0.32, 0.58, 0.32]);
    } else if (id === 'crystal') {
      for (let i = 0; i < 3; i++) {
        add(gemGeo, i === 1 ? M.crystal : M.mushroomStem,
          [x + (i - 1) * 0.55, -0.55 + (i === 1 ? 0.2 : 0), z],
          [0.75, i === 1 ? 2.8 : 1.9, 0.75],
          [0, i * 0.5, (i - 1) * 0.12]);
      }
    } else if (id === 'frost') {
      const trunkHeight = 2.2;
      add(cylGeo, M.trunk, [x, -0.9, z], [0.18, trunkHeight, 0.18]);
      for (let i = 0; i < 3; i++) {
        const tier = 1.75 - i * 0.52;
        add(coneGeo, i === 0 ? M.leafDark : M.snow,
          [x, -0.15 + i * 0.55, z], [0.9 - i * 0.15, tier, 0.9 - i * 0.15]);
      }
      add(coneGeo, M.snow, [x + side * 0.68, 0.25, z + 0.2], [0.3, 1.25, 0.3]);
    } else if (id === 'shadow') {
      const stemHeight = rand(1.5, 2.6);
      add(cylGeo, M.mushroomStem, [x, stemHeight * 0.48 - 1.5, z], [0.28, stemHeight, 0.28]);
      add(foliageGeo, M.mushroom, [x, stemHeight - 0.72, z], [1.35, 0.52, 1.2]);
      for (const dot of [-0.5, 0, 0.5]) {
        add(foliageGeo, M.crystal, [x + dot, stemHeight - 0.65, z + 0.42], [0.11, 0.11, 0.11]);
      }
    } else if (id === 'neon') {
      const height = rand(4.5, 7.5);
      add(boxGeo, M.rockDark, [x, height / 2 - 2, z], [2.4, height, 2.1]);
      for (let floor = 0; floor < 4; floor++) {
        add(boxGeo, floor % 2 ? M.coral : M.neon,
          [x + side * 0.55, -1.45 + floor * 1.35, z + 1.08], [0.42, 0.48, 0.08]);
      }
      add(boxGeo, M.neon, [x, height - 1.55, z], [2.7, 0.16, 2.35]);
    } else if (id === 'dream') {
      for (const [dx, dy, dz, size] of [
        [0, 0, 0, 1.15], [-0.62, -0.12, 0.08, 0.72], [0.65, -0.08, -0.08, 0.82],
      ]) {
        add(foliageGeo, M.cloud, [x + dx, 1.7 + dy, z + dz], [size, size * 0.62, size * 0.72]);
      }
      add(gemGeo, M.cosmic, [x + side * 0.85, 0.2, z], [0.35, 0.7, 0.35]);
    } else if (id === 'spirit') {
      add(cylGeo, M.trunk, [x, 0.25, z], [0.12, 3.2, 0.12]);
      add(foliageGeo, M.leafDark, [x, 2.05, z], [1.25, 1.0, 1.1]);
      add(lampGeo, M.goldStone, [x, 0.7, z + 0.34], [0.42, 0.56, 0.42]);
      add(ringGeo, M.goldStone, [x, 0.7, z + 0.34], [0.55, 0.55, 0.55], [Math.PI / 2, 0, 0]);
    } else if (id === 'sky') {
      add(icoGeo, M.rockDark, [x, -1.45, z], [2.6, 1.25, 2.4]);
      add(foliageGeo, M.cloud, [x, -0.7, z], [1.6, 0.48, 1.45]);
      add(foliageGeo, M.cloud, [x + side * 1.2, -0.62, z + 0.3], [0.85, 0.4, 0.8]);
      add(coneGeo, M.leaf, [x, -0.15, z], [0.55, 1.1, 0.55]);
    } else if (id === 'ocean') {
      for (let arm = -1; arm <= 1; arm++) {
        const branch = add(cylGeo, arm === 0 ? M.coral : M.pathEdge,
          [x + arm * 0.38, -0.7, z], [0.11, arm === 0 ? 2.0 : 1.1, 0.11]);
        branch.rotation.z = arm * -0.48;
      }
      add(foliageGeo, M.crystal, [x + side * 0.7, 1.0, z + 0.18], [0.2, 0.2, 0.2]);
      add(foliageGeo, M.foam, [x - side * 0.5, 1.8, z + 0.25], [0.12, 0.12, 0.12]);
    } else if (id === 'volcano') {
      add(coneGeo, M.rockDark, [x, 1.0, z], [2.2, 4.2, 2.0]);
      add(ringGeo, M.magma, [x, 3.0, z], [0.85, 0.85, 0.38], [Math.PI / 2, 0, 0]);
      add(foliageGeo, M.magma, [x, 3.35, z], [0.65, 0.8, 0.65]);
    } else if (id === 'temple') {
      for (const offset of [-0.72, 0.72]) {
        add(cylGeo, M.goldStone, [x + offset, 0.45, z], [0.28, 4.0, 0.28]);
        add(boxGeo, M.goldStone, [x + offset, 2.55, z], [0.78, 0.25, 0.78]);
      }
      add(boxGeo, M.goldStone, [x, 2.42, z], [1.9, 0.32, 0.35]);
      add(gemGeo, M.crystal, [x, 2.95, z], [0.55, 0.8, 0.55]);
    } else if (id === 'galaxy') {
      add(foliageGeo, M.cosmic, [x, 1.15, z], [1.2, 1.2, 1.2]);
      add(ringGeo, M.neon, [x, 1.15, z], [1.75, 1.75, 0.24], [0.65, 0.2, 0.3]);
      add(foliageGeo, M.goldStone, [x + side * 1.65, 2.15, z], [0.22, 0.22, 0.22]);
    } else if (id === 'rift') {
      add(ringGeo, M.cosmic, [x, 1.2, z], [1.55, 1.85, 0.25], [0.2, 0, side * 0.18]);
      add(gemGeo, M.neon, [x - side * 0.7, 0.15, z], [0.5, 2.0, 0.5], [0, 0.2, 0.12]);
      add(gemGeo, M.coral, [x + side * 0.65, 0.2, z + 0.2], [0.45, 1.5, 0.45], [0, 0.5, -0.1]);
    } else if (id === 'creator') {
      add(boxGeo, M.cloud, [x, 0.2, z], [1.3, 1.3, 1.3], [0.3, 0.4, 0.2]);
      add(gemGeo, M.coral, [x - side * 0.9, 1.5, z], [0.5, 0.8, 0.5]);
      add(gemGeo, M.neon, [x + side * 0.9, 2.1, z + 0.2], [0.42, 0.72, 0.42]);
      add(foliageGeo, M.goldStone, [x, 2.5, z], [0.2, 0.2, 0.2]);
    } else if (id === 'prismatica') {
      // A floating nebula orb with a neon ring, a crystal spire and star dust.
      add(foliageGeo, M.cosmic, [x, rand(2.0, 2.8), z], [rand(1.0, 1.5), rand(0.9, 1.3), rand(0.9, 1.3)]);
      add(ringGeo, M.neon, [x, rand(2.2, 2.7), z], [2.0, 2.0, 2.0], [rand(0.5, 1.1), rand(0, 3), rand(-0.4, 0.4)]);
      add(gemGeo, M.crystal, [x + side * 1.4, 1.1, z], [0.42, rand(1.4, 2.2), 0.42]);
      for (let i = 0; i < 4; i++) {
        add(lampGeo, i % 2 ? M.candyCloud : M.crystal,
          [x + rand(-2.2, 2.2), rand(2.4, 4.2), z + rand(-2, 2)], [0.12, 0.12, 0.12]);
      }
    } else if (id === 'spectrum') {
      // A pastel rainbow arch standing beside the road, over cloud steps.
      const arch = new THREE.Group();
      for (let i = 0; i < RAINBOW.length; i++) {
        const band = new THREE.Mesh(rainbowArcGeo, RAINBOW[i]);
        band.scale.setScalar(1.5 + i * 0.1);
        arch.add(band);
      }
      arch.position.set(x, 0.2, z);
      arch.rotation.y = side * 0.5;
      scenery.add(arch);
      for (let i = 0; i < 3; i++) {
        add(foliageGeo, i % 2 ? M.cloud : M.cotton,
          [x + rand(-1.4, 1.4), 0.3 + i * 0.55, z + rand(-1.2, 1.2)],
          [rand(0.9, 1.3), rand(0.28, 0.42), rand(0.8, 1.1)]);
      }
      add(lampGeo, M.gold, [x, rand(3.0, 3.6), z], [0.2, 0.3, 0.2]);
    } else if (id === 'opalmoon') {
      // A pearl moon on a soft cloud, with a ring of bubbles around it.
      add(foliageGeo, M.candyCloud, [x, 0.5, z], [1.7, 0.6, 1.5]);
      add(icoGeo, M.cloud, [x, rand(2.0, 2.5), z], [1.35, 1.35, 1.35]);
      add(ringGeo, M.crystal, [x, 2.2, z], [1.8, 1.8, 1.8], [rand(0.4, 1.0), rand(0, 3), 0]);
      for (let i = 0; i < 4; i++) {
        add(icoGeo, i % 2 ? M.candyCloud : M.crystal,
          [x + rand(-2.2, 2.2), rand(0.7, 2.6), z + rand(-2, 2)],
          [rand(0.14, 0.26), rand(0.14, 0.26), rand(0.14, 0.26)]);
      }
    } else if (id === 'lullaby') {
      // A sleepy cloud with a floating candy heart and a wide gold halo.
      add(foliageGeo, M.cloud, [x, 0.45, z], [1.8, 0.66, 1.5]);
      add(foliageGeo, M.candyCloud, [x - 0.9, 0.3, z + 0.25], [0.9, 0.42, 0.8]);
      add(foliageGeo, M.candyCloud, [x + 0.95, 0.34, z - 0.2], [0.98, 0.46, 0.86]);
      const hy = rand(2.2, 2.7);
      add(foliageGeo, M.candy, [x - 0.3, hy, z], [0.5, 0.5, 0.42]);
      add(foliageGeo, M.candy, [x + 0.3, hy, z], [0.5, 0.5, 0.42]);
      add(coneGeo, M.candy, [x, hy - 0.55, z], [0.82, 0.78, 0.6], [Math.PI, 0, 0]);
      add(ringGeo, M.gold, [x, hy, z], [1.55, 1.55, 1.55], [rand(0.6, 1.1), rand(0, 3), 0]);
      add(icoGeo, M.crystal, [x + side * 1.6, rand(1.6, 2.6), z], [0.16, 0.16, 0.16]);
      add(icoGeo, M.candyCloud, [x - side * 1.5, rand(2.0, 3.0), z], [0.12, 0.12, 0.12]);
    } else if (id === 'silkveil') {
      // Three silk ribbons coiled around a glowing nebula bead.
      add(foliageGeo, M.cosmic, [x, rand(1.9, 2.5), z], [rand(0.7, 1.0), rand(0.7, 1.0), rand(0.7, 1.0)]);
      for (let i = 0; i < 3; i++) {
        add(ringGeo, i % 2 ? M.crystal : M.neon,
          [x, rand(1.7, 2.6), z], [rand(1.5, 2.3), rand(1.5, 2.3), 0.1],
          [rand(-1.1, 1.1), rand(0, 3), rand(-0.8, 0.8)]);
      }
      add(gemGeo, M.crystal, [x + side * 1.5, 0.6, z], [0.4, rand(1.2, 2.0), 0.4]);
      for (let i = 0; i < 3; i++) {
        add(lampGeo, i % 2 ? M.candyCloud : M.crystal,
          [x + rand(-2.0, 2.0), rand(2.6, 4.0), z + rand(-1.8, 1.8)], [0.14, 0.14, 0.14]);
      }
    } else if (id === 'starwish') {
      // A wide wishing star on a cloud, with smaller stars around it.
      add(foliageGeo, M.cloud, [x, 0.5, z], [1.6, 0.6, 1.4]);
      add(boxGeo, M.gold, [x, 2.3, z], [0.16, 1.7, 0.16], [0, 0, side * 0.2]);
      add(boxGeo, M.gold, [x, 2.3, z], [1.5, 0.16, 0.16], [0, 0, side * 0.2]);
      add(icoGeo, M.crystal, [x, 2.3, z], [0.34, 0.34, 0.34]);
      for (let i = 0; i < 4; i++) {
        add(lampGeo, i % 2 ? M.candyCloud : M.candy,
          [x + rand(-2.1, 2.1), rand(1.0, 3.4), z + rand(-2, 2)], [0.16, 0.16, 0.16]);
      }
    } else if (id === 'rainbowveil') {
      // A leaning rainbow sash on a dark pedestal.
      add(cylGeo, M.rockDark, [x, -0.4, z], [1.5, 0.8, 1.5]);
      for (let i = 0; i < 5; i++) {
        add(ringGeo, i % 2 ? M.coral : M.crystal,
          [x, rand(1.9, 2.5), z], [rand(1.2, 2.0), rand(1.2, 2.0), 0.09],
          [rand(0.3, 0.9), rand(0, 3), rand(-1.4, -0.6)]);
      }
      add(gemGeo, M.neon, [x + side * 1.4, 0.9, z], [0.34, rand(1.4, 2.2), 0.34]);
    } else if (id === 'sorbetcloud') {
      // A cloud sundae: three pastel scoops and a candy cherry.
      add(cylGeo, M.candyCream, [x, 0.6, z], [0.8, 0.7, 0.8]);
      const scoops = [[0, 1.3, 1.05, M.cloud], [-0.55, 1.75, 0.8, M.candyCloud], [0.55, 1.8, 0.85, M.cotton]];
      for (const [dx, dy, size, mat] of scoops) {
        add(foliageGeo, mat, [x + dx, rand(dy, dy + 0.2), z], [size, size * 0.75, size]);
      }
      add(icoGeo, M.coral, [x, rand(2.7, 3.0), z], [0.18, 0.18, 0.18]);
      add(ringGeo, M.gold, [x, 2.6, z], [1.4, 1.4, 1.4], [rand(0.5, 1.0), rand(0, 3), 0]);
      for (let i = 0; i < 3; i++) {
        add(lampGeo, i % 2 ? M.crystal : M.candy,
          [x + rand(-2.2, 2.2), rand(1.4, 3.2), z + rand(-2, 2)], [0.14, 0.14, 0.14]);
      }
    } else if (id === 'pastelcloudway') {
      // A cloud castle on a bank of clouds, with a rainbow flag on the tower.
      for (let i = 0; i < 4; i++) {
        add(foliageGeo, i % 2 ? M.cloud : M.candyCloud,
          [x + rand(-1.6, 1.6), rand(-0.2, 0.4), z + rand(-1.2, 1.2)],
          [rand(1.2, 1.9), rand(0.6, 0.9), rand(1.0, 1.6)]);
      }
      add(cylGeo, M.candyCream, [x, 2.4, z], [0.9, 3.0, 0.9]);
      add(coneGeo, M.candy, [x, 4.3, z], [1.2, 1.4, 1.2]);
      add(ringGeo, M.gold, [x, 3.1, z], [0.72, 0.72, 0.72], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 5; i++) {
        add(boxGeo, [M.candy, M.crystal, M.gold, M.cotton, M.neon][i],
          [x + side * 1.6, 3.6 - i * 0.24, z], [0.9, 0.2, 0.05]);
      }
    } else if (id === 'starlightcrochet') {
      // A crochet moon hung on a tall hook, with wool stars around it.
      add(cylGeo, M.wood, [x, 1.7, z], [0.09, 3.4, 0.09]);
      add(boxGeo, M.wood, [x + side * 0.5, 3.3, z], [1.1, 0.09, 0.09]);
      add(ringGeo, M.gold, [x + side * 1.0, 2.7, z], [0.55, 0.55, 0.5], [0, 0, 0.4]);
      for (let i = 0; i < 4; i++) {
        add(ringGeo, i % 2 ? M.crystal : M.neon,
          [x + rand(-1.8, 1.8), rand(1.4, 3.2), z + rand(-1.5, 1.5)],
          [0.3, 0.3, 0.3], [rand(0, 3), rand(0, 3), 0]);
      }
    } else if (id === 'sugarrush') {
      // A race flag pole with a gold trophy at the foot.
      add(cylGeo, M.crystal, [x, 2.1, z], [0.1, 4.2, 0.1]);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          add(boxGeo, (r + c) % 2 ? M.cloud : M.candy,
            [x + side * (0.45 + c * 0.42), 3.6 - r * 0.42, z], [0.38, 0.38, 0.04]);
        }
      }
      add(cylGeo, M.gold, [x, 0.55, z], [0.42, 0.5, 0.42]);
      add(foliageGeo, M.gold, [x, 0.95, z], [0.45, 0.3, 0.45]);
      for (let i = 0; i < 4; i++) {
        add(lampGeo, i % 2 ? M.crystal : M.candy,
          [x + rand(-2, 2), rand(1, 3), z + rand(-2, 2)], [0.16, 0.16, 0.16]);
      }
    } else if (id === 'bubblegumbayou') {
      // A gumdrop reed cluster with a big floating bubble over it.
      add(cylGeo, M.leafDark, [x, 1.3, z], [0.12, 2.6, 0.12]);
      add(cylGeo, M.leafDark, [x + side * 0.7, 1.0, z + 0.4], [0.1, 2.0, 0.1]);
      add(icoGeo, M.leaf, [x, 2.7, z], [0.34, 0.44, 0.34]);
      add(icoGeo, M.leaf, [x + side * 0.7, 2.0, z + 0.4], [0.26, 0.34, 0.26]);
      add(foliageGeo, M.candyCream, [x - side * 1.1, 0.5, z], [0.9, 0.6, 0.9]);
      add(icoGeo, M.crystal, [x + side * 0.4, 4.0, z], [1.1, 1.1, 1.1]);
      add(ringGeo, M.crystal, [x + side * 0.4, 4.0, z], [1.25, 1.25, 1.25], [rand(0, 3), rand(0, 3), 0]);
      for (let i = 0; i < 3; i++) {
        add(icoGeo, M.candyCloud, [x + rand(-1.8, 1.8), rand(1.2, 2.8), z + rand(-1.5, 1.5)], [0.22, 0.22, 0.22]);
      }
    } else if (id === 'neonnectar') {
      // A glowing nectar flower on a tall stem, ringed with fireflies.
      add(cylGeo, M.leafDark, [x, 1.5, z], [0.09, 3.0, 0.09]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(foliageGeo, i % 2 ? M.candy : M.cotton,
          [x + Math.cos(a) * 0.62, 3.1, z + Math.sin(a) * 0.62], [0.44, 0.24, 0.44]);
      }
      add(icoGeo, M.gold, [x, 3.15, z], [0.34, 0.34, 0.34]);
      add(ringGeo, M.neon, [x, 3.15, z], [0.9, 0.9, 0.9], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 6; i++) {
        add(lampGeo, i % 2 ? M.crystal : M.neon,
          [x + rand(-2.4, 2.4), rand(1.0, 3.4), z + rand(-2, 2)], [0.16, 0.16, 0.16]);
      }
    } else if (id === 'opaltundra') {
      // An ice arch of three crystal shards, with snow puffs at the foot.
      add(gemGeo, M.crystal, [x, 1.5, z], [0.42, 2.8, 0.42], [0, 0, side * 0.22]);
      add(gemGeo, M.crystal, [x + side * 1.0, 1.9, z], [0.34, 3.4, 0.34], [0, 0, side * 0.1]);
      add(gemGeo, M.snow, [x - side * 1.0, 1.2, z], [0.3, 2.2, 0.3], [0, 0, -side * 0.2]);
      add(ringGeo, M.crystal, [x + side * 0.5, 3.2, z], [1.2, 1.2, 1.2], [rand(0, 1), rand(0, 3), 0]);
      for (let i = 0; i < 3; i++) {
        add(foliageGeo, M.snow, [x + rand(-1.8, 1.8), rand(0.1, 0.4), z + rand(-1.4, 1.4)], [rand(0.8, 1.4), rand(0.35, 0.6), rand(0.8, 1.4)]);
      }
    } else if (id === 'cinnamonspire') {
      // A cinnamon stick spire with a sugar swirl at the top.
      add(cylGeo, M.caramel, [x, 2.4, z], [0.5, 4.8, 0.5]);
      add(cylGeo, M.woodDark, [x, 2.4, z], [0.54, 0.5, 0.54]);
      add(cylGeo, M.woodDark, [x, 4.2, z], [0.54, 0.5, 0.54]);
      add(coneGeo, M.candyCream, [x, 5.2, z], [0.8, 1.1, 0.8]);
      add(ringGeo, M.gold, [x, 4.6, z], [0.95, 0.95, 0.95], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 4; i++) {
        add(foliageGeo, i % 2 ? M.candy : M.caramel,
          [x + rand(-2, 2), rand(0.3, 1.1), z + rand(-1.8, 1.8)], [rand(0.5, 0.9), rand(0.3, 0.6), rand(0.5, 0.9)]);
      }
    } else if (id === 'pastelcloudway') {
      // A wide rainbow arch on a cloud base, with a small castle behind it.
      const bands = [M.candy, M.caramel, M.gold, M.leaf, M.crystal, M.cotton];
      for (let i = 0; i < bands.length; i++) {
        add(ringGeo, bands[i], [x, 2.2 + i * 0.34, z], [3.4 - i * 0.12, 3.0 - i * 0.1, 3.4 - i * 0.12], [0, 0, 0]);
      }
      add(foliageGeo, M.cloud, [x, 0.5, z], [2.6, 0.8, 2.6]);
      add(cylGeo, M.candyCream, [x + side * 3.2, 1.6, z - 1], [0.7, 3.2, 0.7]);
      add(coneGeo, M.candy, [x + side * 3.2, 3.6, z - 1], [1.0, 1.2, 1.0]);
      for (let i = 0; i < 3; i++) {
        add(icoGeo, M.candyCloud, [x + rand(-3, 3), rand(4.6, 6.4), z + rand(-2, 2)], [0.4, 0.3, 0.4]);
      }
    } else if (id === 'berryswirl') {
      // A giant berry sundae: glass cup, swirl scoops and a cherry. It stands
      // tall over the road so it reads as the landmark of the realm.
      add(cylGeo, M.crystal, [x, 1.7, z], [1.85, 3.4, 1.85]);
      add(foliageGeo, M.candy, [x, 3.75, z], [2.0, 1.0, 2.0]);
      add(foliageGeo, M.cotton, [x, 4.7, z], [1.5, 0.85, 1.5]);
      add(foliageGeo, M.candyCloud, [x, 5.5, z], [1.05, 0.7, 1.05]);
      add(icoGeo, M.coral, [x, 6.3, z], [0.38, 0.38, 0.38]);
      add(cylGeo, M.leafDark, [x, 6.65, z], [0.08, 0.65, 0.08]);
      for (let i = 0; i < 4; i++) {
        add(lampGeo, i % 2 ? M.candy : M.gold,
          [x + rand(-4.2, 4.2), rand(1.6, 5.6), z + rand(-3, 3)], [0.26, 0.26, 0.26]);
      }
    } else if (id === 'starlightcrochet') {
      // A crochet moon crescent with wool stars on strings.
      add(ringGeo, M.candyCream, [x, 3.0, z], [2.4, 2.4, 2.4], [0, 0, 0.4]);
      add(foliageGeo, M.cosmic, [x + 1.0, 2.6, z + 0.2], [1.6, 1.6, 0.7]);
      add(cylGeo, M.woodDark, [x, 0.4, z], [0.5, 0.8, 0.5]);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        add(gemGeo, i % 2 ? M.gold : M.crystal,
          [x + Math.cos(a) * 1.9, 4.6 + Math.sin(a) * 0.5, z + Math.sin(a) * 0.6], [0.22, 0.22, 0.22]);
      }
    } else if (id === 'sugarrush') {
      // A race gate: two posts, a checked banner and a start flag.
      for (const s of [-1, 1]) {
        add(cylGeo, M.candyCream, [x + s * 2.2, 2.0, z], [0.22, 4.0, 0.22]);
        add(icoGeo, M.gold, [x + s * 2.2, 4.1, z], [0.24, 0.24, 0.24]);
      }
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 8; c++) {
          add(boxGeo, (r + c) % 2 ? M.snow : M.cosmic,
            [x - 2.2 + c * 0.55, 3.6 - r * 0.5, z], [0.55, 0.5, 0.1]);
        }
      }
      add(boxGeo, M.candy, [x + 2.9, 3.4, z], [0.05, 1.0, 1.1], [0, 0, 0.1]);
      for (let i = 0; i < 4; i++) {
        add(lampGeo, i % 2 ? M.crystal : M.gold,
          [x + rand(-3, 3), rand(0.6, 1.6), z + rand(-2, 2)], [0.16, 0.16, 0.16]);
      }
    } else if (['rosereef', 'lemonlane', 'frostfern', 'amberautumn', 'pearlpier',
      'glitterswirl', 'iridescent', 'candymoon', 'candyfloss',
      'starglitter', 'gummystars', 'fruitparade', 'woolcosmos',
      'mallowswirl', 'creamrainbow', 'woolrainbow', 'cuddlecloud'].includes(id)) {
      // The five newer levels share one landmark: an arch of shards over a
      // bright pod, with small lanterns drifting around it.
      for (const s of [-1, 1]) {
        add(gemGeo, s < 0 ? M.crystal : M.snow, [x + s * 1.15, 1.7, z], [0.36, 3.4, 0.36], [0, 0, s * 0.16]);
      }
      add(ringGeo, M.crystal, [x, 3.1, z], [1.35, 1.35, 1.35], [Math.PI / 2, 0, rand(0, 3)]);
      add(foliageGeo, M.candyCream, [x, 0.45, z], [1.1, 0.5, 1.1]);
      add(icoGeo, M.gold, [x, 3.1, z], [0.26, 0.26, 0.26]);
      for (let i = 0; i < 4; i++) {
        add(lampGeo, i % 2 ? M.crystal : M.candy,
          [x + rand(-2.2, 2.2), rand(1.0, 3.4), z + rand(-1.8, 1.8)], [0.16, 0.16, 0.16]);
      }

      // Each signature realm gets a second silhouette layered onto the shared
      // shard arch, so its landmark reads as more than a recoloured crystal.
      const profile = biomeLandmarkProfileForBiome(id);
      const accentMaterials = [M.candy, M.crystal, M.gold, M.coral, M.snow];
      if (profile.motif === 'bloom' || profile.motif === 'leaf' || profile.motif === 'fern') {
        for (let i = 0; i < profile.count; i++) {
          const angle = (i / profile.count) * Math.PI * 2;
          const material = profile.motif === 'bloom' ? M.candy : i % 2 ? M.leaf : M.leafDark;
          add(foliageGeo, material,
            [x + Math.cos(angle) * profile.radius, profile.height + Math.sin(angle) * 0.22, z + Math.sin(angle) * profile.radius],
            [0.28, 0.48, 0.16], [0, -angle, angle * 0.18]);
        }
        add(icoGeo, M.gold, [x, profile.height, z], [0.24, 0.24, 0.24]);
      } else if (profile.motif === 'fruit' || profile.motif === 'gummy') {
        for (let i = 0; i < profile.count; i++) {
          const angle = (i / profile.count) * Math.PI * 2;
          add(icoGeo, accentMaterials[i % accentMaterials.length],
            [x + Math.cos(angle) * profile.radius, profile.height + Math.sin(angle) * 0.28, z + Math.sin(angle) * profile.radius],
            profile.motif === 'gummy' ? [0.3, 0.3, 0.3] : [0.24, 0.34, 0.24]);
        }
        add(foliageGeo, M.leaf, [x, profile.height + 0.42, z], [0.32, 0.16, 0.22]);
      } else if (profile.motif === 'cloud') {
        for (let i = 0; i < profile.count; i++) {
          const angle = (i / profile.count) * Math.PI * 2;
          add(foliageGeo, i % 2 ? M.cloud : M.candyCloud,
            [x + Math.cos(angle) * profile.radius, profile.height + Math.sin(angle) * 0.18, z + Math.sin(angle) * profile.radius],
            [0.34, 0.24, 0.3]);
        }
      } else if (profile.motif === 'pearl') {
        // Pearl Pier uses luminous nacre beads nested in delicate shell rings,
        // rather than the generic faceted gems used by the other realms.
        for (let i = 0; i < profile.count; i++) {
          const angle = (i / profile.count) * Math.PI * 2;
          const pearlX = x + Math.cos(angle) * profile.radius;
          const pearlZ = z + Math.sin(angle) * profile.radius;
          add(eggGeo, M.snow,
            [pearlX, profile.height + Math.sin(angle * 2) * 0.18, pearlZ],
            [0.27, 0.27, 0.27]);
          add(ringGeo, M.crystal,
            [pearlX, profile.height + Math.sin(angle * 2) * 0.18, pearlZ],
            [0.36, 0.36, 0.36], [Math.PI / 2, angle, 0]);
        }
        add(icoGeo, M.candy, [x, profile.height, z], [0.2, 0.2, 0.2]);
      } else if (profile.motif === 'bubble') {
        // Bayou bubbles sit in thin luminous rings, like floating soap pearls.
        for (let i = 0; i < profile.count; i++) {
          const angle = (i / profile.count) * Math.PI * 2;
          const bx = x + Math.cos(angle) * profile.radius;
          const bz = z + Math.sin(angle) * profile.radius;
          const y = profile.height + Math.sin(angle * 2) * 0.3;
          add(eggGeo, i % 2 ? M.candyCloud : M.crystal, [bx, y, bz], [0.22, 0.3, 0.22]);
          add(ringGeo, M.snow, [bx, y, bz], [0.3, 0.3, 0.3], [Math.PI / 2, angle, 0]);
        }
      } else if (profile.motif === 'honeycomb') {
        // Nectar cells form a hexagonal crown instead of another crystal halo.
        for (let i = 0; i < profile.count; i++) {
          const angle = (i / profile.count) * Math.PI * 2;
          add(cylGeo, i % 2 ? M.gold : M.candy,
            [x + Math.cos(angle) * profile.radius, profile.height + Math.sin(angle) * 0.2, z + Math.sin(angle) * profile.radius],
            [0.28, 0.12, 0.28], [0, angle, 0]);
        }
        add(icoGeo, M.candyCloud, [x, profile.height, z], [0.3, 0.3, 0.3]);
      } else if (profile.motif === 'aurora') {
        // Opal Tundra's aurora ribbons cross in a soft, suspended halo.
        for (let i = 0; i < profile.count; i++) {
          const angle = (i / profile.count) * Math.PI * 2;
          add(ringGeo, i % 2 ? M.neon : M.crystal,
            [x + Math.cos(angle) * profile.radius * 0.35, profile.height + Math.sin(angle) * 0.32, z + Math.sin(angle) * profile.radius * 0.35],
            [0.48 + (i % 2) * 0.08, 0.48 + (i % 2) * 0.08, 0.48 + (i % 2) * 0.08],
            [Math.PI / 2 + angle * 0.18, angle, 0]);
        }
        add(icoGeo, M.snow, [x, profile.height, z], [0.26, 0.26, 0.26]);
      } else if (profile.motif === 'eruption') {
        // Inferno Rush: a broken basalt crown around an erupting central vent.
        add(cylGeo, M.rockDark, [x, 0.35, z], [1.05, 0.34, 1.05]);
        add(coneGeo, M.lava, [x, profile.height * 0.52, z], [0.58, 1.25, 0.58]);
        for (let i = 0; i < profile.count; i++) {
          const a = i / profile.count * Math.PI * 2;
          add(coneGeo, i % 2 ? M.fire : M.flame,
            [x + Math.cos(a) * profile.radius, profile.height * (0.62 + (i % 2) * 0.12), z + Math.sin(a) * profile.radius],
            [0.18, 0.58 + (i % 2) * 0.18, 0.18], [0, a, 0]);
        }
      } else if (profile.motif === 'crystalCrown') {
        // Crystal Volcano: a ring of tall amethyst-like shards.
        for (let i = 0; i < profile.count; i++) {
          const a = i / profile.count * Math.PI * 2;
          add(gemGeo, i % 2 ? M.crystal : M.gem,
            [x + Math.cos(a) * profile.radius, profile.height * 0.58 + (i % 3) * 0.24, z + Math.sin(a) * profile.radius],
            [0.22, 0.72 + (i % 3) * 0.16, 0.22], [0, a, Math.PI * 0.08]);
        }
        add(icoGeo, M.gem, [x, profile.height * 0.65, z], [0.42, 0.58, 0.42]);
      } else if (profile.motif === 'blueFlame') {
        // Blue Flame Cavern: electric flame tongues orbit a luminous ring.
        add(ringGeo, M.crystal, [x, profile.height * 0.62, z], [1.0, 1.0, 1.0], [Math.PI / 2, 0, 0]);
        for (let i = 0; i < profile.count; i++) {
          const a = i / profile.count * Math.PI * 2;
          add(coneGeo, i % 2 ? M.crystal : M.flame,
            [x + Math.cos(a) * profile.radius, profile.height * 0.6, z + Math.sin(a) * profile.radius],
            [0.16, 0.62 + (i % 2) * 0.16, 0.16], [0, a, Math.PI]);
        }
      } else if (profile.motif === 'toxicVent') {
        // Toxic Magma: vent stacks and suspended acid-glow globes.
        for (let i = 0; i < profile.count; i++) {
          const a = i / profile.count * Math.PI * 2;
          const px = x + Math.cos(a) * profile.radius;
          const pz = z + Math.sin(a) * profile.radius;
          add(cylGeo, M.rockDark, [px, 1.1, pz], [0.2, 0.8 + (i % 2) * 0.25, 0.2]);
          add(icoGeo, M.toxicWater, [px, profile.height * 0.78, pz], [0.24, 0.3, 0.24]);
        }
        add(ringGeo, M.spike, [x, profile.height * 0.62, z], [0.7, 0.7, 0.7], [Math.PI / 2, 0, 0]);
      } else if (profile.motif === 'riftArch') {
        // Shadow Volcano: a crimson-lit rift gate over a dark volcanic plinth.
        add(cylGeo, M.pit, [x, 0.3, z], [1.05, 0.26, 1.05]);
        add(ringGeo, M.pitRim, [x, profile.height * 0.7, z], [0.82, 0.82, 0.82], [Math.PI / 2, 0, 0]);
        add(ringGeo, M.fire, [x, profile.height * 0.7, z], [0.62, 0.62, 0.62], [Math.PI / 2, 0, 0]);
        for (let i = 0; i < 3; i++) add(gemGeo, M.gem, [x, 1.1 + i * 0.62, z], [0.12, 0.36, 0.12], [0, i, 0]);
      } else if (profile.motif === 'glacierCrown') {
        // Frozen Volcano: ice shards encircle a warm magma core.
        add(icoGeo, M.lava, [x, profile.height * 0.56, z], [0.42, 0.48, 0.42]);
        for (let i = 0; i < profile.count; i++) {
          const a = i / profile.count * Math.PI * 2;
          add(gemGeo, M.snow, [x + Math.cos(a) * profile.radius, profile.height * 0.58, z + Math.sin(a) * profile.radius],
            [0.18, 0.72 + (i % 2) * 0.12, 0.18], [0, a, Math.PI * 0.06]);
        }
        add(ringGeo, M.crystal, [x, profile.height * 0.58, z], [0.95, 0.95, 0.95], [Math.PI / 2, 0, 0]);
      } else if (profile.motif === 'prismArc') {
        // Rainbow Magma: layered colour-shifting crystal arcs.
        const arcMats = [M.gem, M.crystal, M.gold, M.candy, M.neon, M.snow, M.rune];
        for (let i = 0; i < profile.count; i++) {
          const a = i / profile.count * Math.PI * 2;
          add(ringGeo, arcMats[i % arcMats.length],
            [x + Math.cos(a) * profile.radius * 0.28, profile.height * 0.62 + Math.sin(a) * 0.24, z + Math.sin(a) * profile.radius * 0.28],
            [0.48 + (i % 2) * 0.08, 0.48 + (i % 2) * 0.08, 0.48 + (i % 2) * 0.08],
            [Math.PI / 2 + a * 0.18, a, 0]);
        }
      } else if (profile.motif === 'stormspire') {
        // Thunder Volcano: a charged central spire with orbiting lightning nodes.
        add(coneGeo, M.metal, [x, profile.height * 0.52, z], [0.32, 1.5, 0.32]);
        for (let i = 0; i < profile.count; i++) {
          const a = i / profile.count * Math.PI * 2;
          add(icoGeo, i % 2 ? M.crystal : M.gold,
            [x + Math.cos(a) * profile.radius, profile.height * 0.68, z + Math.sin(a) * profile.radius],
            [0.18, 0.3, 0.18]);
        }
        add(ringGeo, M.crystal, [x, profile.height * 0.72, z], [0.82, 0.82, 0.82], [Math.PI / 2, 0, 0]);
      } else if (profile.motif === 'templePillar') {
        // Ancient Lava Temple: four carved golden pillars around a guardian gem.
        for (let i = 0; i < 4; i++) {
          const a = i / 4 * Math.PI * 2;
          add(cylGeo, i % 2 ? M.gold : M.statue, [x + Math.cos(a) * profile.radius, profile.height * 0.46, z + Math.sin(a) * profile.radius],
            [0.22, 1.35, 0.22], [0, a, 0]);
          add(cylGeo, M.gold, [x + Math.cos(a) * profile.radius, profile.height * 0.88, z + Math.sin(a) * profile.radius],
            [0.34, 0.14, 0.34]);
        }
        add(icoGeo, M.lava, [x, profile.height * 0.7, z], [0.34, 0.42, 0.34]);
      } else if (profile.motif === 'orbitHalo') {
        // Cosmic Volcano: suspended orbital rings around a glowing magma star.
        add(icoGeo, M.lava, [x, profile.height * 0.62, z], [0.42, 0.42, 0.42]);
        for (let i = 0; i < 3; i++) {
          add(ringGeo, i % 2 ? M.gem : M.crystal, [x, profile.height * 0.62, z],
            [0.82 + i * 0.18, 0.82 + i * 0.18, 0.82 + i * 0.18],
            [Math.PI / 2 + i * 0.48, i * 0.64, i * 0.22]);
        }
        for (let i = 0; i < profile.count; i++) {
          const a = i / profile.count * Math.PI * 2;
          add(icoGeo, i % 2 ? M.gold : M.crystal, [x + Math.cos(a) * profile.radius, profile.height * 0.62, z + Math.sin(a) * profile.radius], [0.14, 0.14, 0.14]);
        }
      } else if (profile.motif === 'cinnamon') {
        // Warm rolled pastry spires with a little sugar-glaze cap.
        for (let i = 0; i < profile.count; i++) {
          const angle = (i / profile.count) * Math.PI * 2;
          add(coneGeo, M.caramel,
            [x + Math.cos(angle) * profile.radius, profile.height * 0.52, z + Math.sin(angle) * profile.radius],
            [0.2, 0.48, 0.2], [0, angle, 0]);
        }
        add(foliageGeo, M.candyCream, [x, profile.height, z], [0.52, 0.22, 0.52]);
      } else {
        for (let i = 0; i < profile.count; i++) {
          const angle = (i / profile.count) * Math.PI * 2;
          const material = profile.motif === 'star' || profile.motif === 'cosmos'
            ? (i % 2 ? M.gold : M.crystal)
            : accentMaterials[i % accentMaterials.length];
          add(profile.motif === 'moon' ? ringGeo : gemGeo, material,
            [x + Math.cos(angle) * profile.radius, profile.height + Math.sin(angle) * 0.24, z + Math.sin(angle) * profile.radius],
            profile.motif === 'moon' ? [0.22, 0.22, 0.22] : [0.2, 0.38, 0.2],
            [Math.PI / 2, angle, angle * 0.12]);
        }
        add(icoGeo, M.gold, [x, profile.height, z], [0.22, 0.22, 0.22]);
      }
    } else if (id === 'lagoonlace') {
      // A lily pad stack under a big glass bubble.
      add(foliageGeo, M.leaf, [x, 0.28, z], [1.5, 0.22, 1.5]);
      add(foliageGeo, M.leafDark, [x + side * 0.5, 0.6, z - 0.4], [1.0, 0.18, 1.0]);
      add(icoGeo, M.crystal, [x, 2.5, z], [1.1, 1.1, 1.1]);
      add(ringGeo, M.crystal, [x, 2.5, z], [1.3, 1.3, 1.3], [rand(0, 3), rand(0, 3), 0]);
      for (let i = 0; i < 4; i++) {
        add(lampGeo, i % 2 ? M.crystal : M.candyCloud,
          [x + rand(-2.2, 2.2), rand(0.8, 3.0), z + rand(-1.8, 1.8)], [0.16, 0.16, 0.16]);
      }
    } else if (id === 'peachparfait') {
      // A whipped cream swirl on a warm sugar cone.
      add(coneGeo, M.caramel, [x, 1.1, z], [0.9, 2.2, 0.9]);
      add(foliageGeo, M.candyCream, [x, 2.5, z], [1.0, 0.5, 1.0]);
      add(foliageGeo, M.candyCream, [x, 3.0, z], [0.72, 0.4, 0.72]);
      add(foliageGeo, M.candy, [x, 3.4, z], [0.44, 0.32, 0.44]);
      add(icoGeo, M.gold, [x, 3.8, z], [0.2, 0.2, 0.2]);
      for (let i = 0; i < 3; i++) {
        add(foliageGeo, i % 2 ? M.candy : M.caramel,
          [x + rand(-2, 2), rand(0.2, 0.8), z + rand(-1.6, 1.6)], [rand(0.5, 0.9), rand(0.3, 0.5), rand(0.5, 0.9)]);
      }
    } else if (id === 'mintmeridian') {
      // Two mint pillars with a floating silver ring between them.
      for (const s of [-1, 1]) {
        add(cylGeo, M.snow, [x + s * 1.1, 1.8, z], [0.34, 3.6, 0.34]);
        add(ringGeo, M.crystal, [x + s * 1.1, 3.4, z], [0.5, 0.5, 0.5], [Math.PI / 2, 0, 0]);
      }
      add(ringGeo, M.crystal, [x, 2.6, z], [1.5, 1.5, 1.5], [Math.PI / 2, 0, rand(0, 3)]);
      add(icoGeo, M.crystal, [x, 2.6, z], [0.4, 0.4, 0.4]);
      for (let i = 0; i < 3; i++) {
        add(foliageGeo, i % 2 ? M.leaf : M.leafDark,
          [x + rand(-2, 2), rand(0.2, 0.7), z + rand(-1.6, 1.6)], [rand(0.4, 0.8), rand(0.25, 0.4), rand(0.4, 0.8)]);
      }
    } else if (id === 'violetvortex') {
      // A rising spiral of glowing rings around a tall violet shard.
      add(gemGeo, M.cosmic, [x, 2.2, z], [0.44, 3.4, 0.44]);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.1;
        add(ringGeo, i % 2 ? M.neon : M.crystal,
          [x + Math.cos(a) * (1.2 - i * 0.15), 0.9 + i * 0.62, z + Math.sin(a) * (1.2 - i * 0.15)],
          [0.9 - i * 0.1, 0.9 - i * 0.1, 0.9 - i * 0.1], [rand(0, 3), rand(0, 3), 0]);
      }
      for (let i = 0; i < 4; i++) {
        add(lampGeo, i % 2 ? M.crystal : M.candy,
          [x + rand(-2.2, 2.2), rand(1.0, 3.8), z + rand(-1.8, 1.8)], [0.16, 0.16, 0.16]);
      }
    } else if (id === 'toybox') {
      // A tower of toy bricks with a balloon tied on top, and a pinwheel.
      const brickTints = [M.coral, M.crystal, M.gold, M.candy];
      for (let i = 0; i < 3; i++) {
        const mat = brickTints[(i + 1) % brickTints.length];
        const width = 1.5 - i * 0.28;
        const dx = i % 2 ? 0.22 : -0.18;
        add(boxGeo, mat, [x + dx, 0.55 + i * 0.92, z], [width, 0.72, width]);
        for (const [sx, sz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) {
          add(cylGeo, mat, [x + dx + sx * width, 0.98 + i * 0.92, z + sz * width], [0.17, 0.14, 0.17]);
        }
      }
      add(boxGeo, M.rope, [x, 3.5, z], [0.05, 1.0, 0.05]);
      add(foliageGeo, M.candy, [x, 4.2, z], [0.6, 0.76, 0.6]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(boxGeo, i % 2 ? M.crystal : M.candy,
          [x + side * 1.7 + Math.cos(a) * 0.5, 1.95 + Math.sin(a) * 0.5, z],
          [0.42, 0.16, 0.05], [0, 0, a + Math.PI / 2]);
      }
      add(boxGeo, M.wood, [x + side * 1.7, 0.95, z], [0.1, 1.9, 0.1]);
    } else if (id === 'sugarcloud') {
      // Cloud castle scenery: a castle on a cloud bank, a giant citrus wheel, a
      // smiling cloud or loose candy gems, with sugar clouds drifting above.
      const roll = Math.random();
      const ground = -0.55;
      if (roll < 0.5) {
        for (let i = 0; i < 5; i++) {
          add(foliageGeo, i % 2 ? M.candyCloud : M.cloud,
            [x + rand(-1.9, 1.9), ground + rand(-0.15, 0.2), z + rand(-1.5, 1.5)],
            [rand(1.3, 2.2), rand(0.6, 0.95), rand(1.1, 1.7)]);
        }
        const towers = [
          [0, rand(3.2, 4.0), 1.16, M.candy, M.crystal],
          [-1.55, rand(2.2, 2.9), 0.82, M.cotton, M.gold],
          [1.5, rand(2.4, 3.1), 0.88, M.crystal, M.candy],
        ];
        for (const [dx, height, width, roofMat, glow] of towers) {
          add(cylGeo, M.candyCream, [x + dx, ground + height / 2, z], [width, height, width]);
          add(ringGeo, M.gold, [x + dx, ground + height * 0.72, z],
            [width * 0.62, width * 0.62, width * 0.62], [Math.PI / 2, 0, 0]);
          add(coneGeo, roofMat, [x + dx, ground + height + 0.62, z],
            [width * 1.35, 1.3, width * 1.35]);
          add(lampGeo, glow, [x + dx, ground + height + 1.4, z], [0.2, 0.3, 0.2]);
        }
        add(boxGeo, M.cotton, [x, ground + 0.62, z], [0.86, 1.3, 0.22]);
      } else if (roll < 0.72) {
        // A giant citrus wheel: rind ring, pith ring and juicy segments.
        const rind = Math.random() < 0.5 ? M.coral : M.caramel;
        add(ringGeo, rind, [x, 1.7, z], [1.35, 1.35, 0.3], [0, side * 0.35, 0]);
        add(ringGeo, M.candyCream, [x, 1.7, z + 0.06], [1.18, 1.18, 0.3], [0, side * 0.35, 0]);
        for (let seg = 0; seg < 8; seg++) {
          const a = (seg / 8) * Math.PI * 2;
          add(boxGeo, rind,
            [x + Math.cos(a) * 0.56, 1.7 + Math.sin(a) * 0.56, z + 0.1],
            [0.94, 0.07, 0.08], [0, side * 0.35, a]);
        }
        add(cylGeo, M.candyCream, [x, 0.5, z], [0.16, 1.6, 0.16]);
      } else if (roll < 0.87) {
        // A smiling cloud, with eyes and blush on both sides.
        add(foliageGeo, M.cloud, [x, 2.3, z], [1.55, 0.92, 1.1]);
        add(foliageGeo, M.candyCloud, [x - 0.95, 2.05, z + 0.1], [0.82, 0.6, 0.78]);
        add(foliageGeo, M.candyCloud, [x + 0.92, 2.12, z - 0.05], [0.9, 0.66, 0.82]);
        for (const ez of [-1, 1]) {
          for (const ex of [-0.34, 0.34]) {
            add(icoGeo, M.rockDark, [x + ex, 2.36, z + ez * 0.95], [0.09, 0.13, 0.07]);
          }
          for (const ex of [-0.66, 0.66]) {
            add(icoGeo, M.candy, [x + ex, 2.18, z + ez * 0.94], [0.15, 0.07, 0.05]);
          }
        }
      } else {
        // Loose candy gems standing in the sugar grass.
        for (let i = 0; i < 3; i++) {
          add(gemGeo, [M.crystal, M.coral, M.gem][i % 3],
            [x + rand(-1.6, 1.6), rand(0.7, 1.1), z + rand(-1.4, 1.4)],
            [rand(0.4, 0.62), rand(0.9, 1.5), rand(0.4, 0.62)], [0, rand(0, 3), 0]);
        }
      }
      if (Math.random() < 0.6) {
        add(foliageGeo, M.cotton,
          [x + rand(-2.4, 2.4), rand(3.4, 4.8), z + rand(-2, 2)],
          [rand(0.5, 0.9), rand(0.22, 0.4), rand(0.4, 0.7)]);
      }
    } else if (FOOD_REALMS.has(id)) {
      // Every food realm gets the same signature prop — a three-tier dessert
      // with a cherry stem and sugar flecks — but tinted from its own palette,
      // so each of the 100 levels still reads as its own place.
      const FM = this.floraMats;
      const tiers = FM ? [FM.b, FM.c, FM.a] : [M.rockDark, M.candyCream, M.candy];
      add(cylGeo, tiers[0], [x, 0.42, z], [2.1, 0.84, 2.1]);
      add(ringGeo, tiers[1], [x, 1.22, z], [1.66, 1.66, 0.16], [Math.PI / 2, 0, 0]);
      add(cylGeo, tiers[1], [x, 1.2, z], [1.52, 0.62, 1.52]);
      add(cylGeo, tiers[2], [x, 1.74, z], [1.0, 0.44, 1.0]);
      add(foliageGeo, tiers[2], [x, 2.02, z], [0.36, 0.3, 0.36]);
      add(cylGeo, FM ? FM.a : M.leaf, [x, 2.3, z], [0.05, 0.44, 0.05]);
      for (let i = 0; i < 6; i++) {
        add(boxGeo, pick(tiers),
          [x + rand(-1.9, 1.9), 0.9 + rand(-0.3, 0.7), z + rand(-1.9, 1.9)],
          [0.17, 0.06, 0.28], [0, rand(0, 3), 0]);
      }
    }
  }

  /**
   * Six ring lights rebuilt each time a level starts. The rings run hot pink
   * to electric cyan, like a neon night sky, and never fade to white.
   */
  /**
   * Put one of the player's coat pictures on the floor, or take it off again
   * with an empty name. The next level entry then wears it.
   */
  setPlayerCoat(name) {
    const id = name ? `coat-${name}` : '';
    const skin = id ? this.groundSkins.find((s) => s.name === id) : null;
    this.playerCoatSkin = skin || null;
    if (skin) {
      this.grassMaterial.map = skin.tex;
      this.grassMaterial.color.set(0xffffff);
    } else if (this.biomeSkin) {
      this.grassMaterial.map = this.skinTexture(this.biomeSkin);
      this.grassMaterial.color.set(0xffffff);
    }
    this.grassMaterial.needsUpdate = true;
    return null;
  }

  makeRingPalette() {
    for (const mat of this.ringPalette || []) mat.dispose();
    this.ringPalette = [];
    const NEON = this.levelType?.rings || [0xff36c8, 0xff57e0, 0xff2fa0, 0x9d5cff, 0x2fe6ff, 0x24ccff];
    for (const hex of NEON) {
      const color = new THREE.Color(hex);
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.88,
        // Normal blending keeps the neon colour on a bright pastel sky. Light
        // summed additively with a pale sky clipped every ring to white.
        blending: THREE.NormalBlending,
        depthWrite: false,
      });
      mat.userData.hue = color.getHSL({ h: 0, s: 0, l: 0 }).h;
      this.ringPalette.push(mat);
    }
  }

  /** A ring standing over the trail: you pass through the hoop, never the floor. */
  addDecoRing(s, style = 'stone', small = false) {
    const piece = this.pieceAt(s);
    if (!piece) return;
    const frame = this.frameAt(s);
    const ground = this.groundHeight(s, 0);
    const radius = small ? rand(1.6, 1.9) : rand(2.7, 3.15);
    // Rings are bright candy hoops. Only a chocolate realm keeps the brown
    // hoop, because there it is a chocolate ring you hop over.
    const chocolateRealm = ['chocolate', 'chocolatelava'].includes(this.biome.id);
    const candyHoops = [M.candy, M.crystal, M.rune, M.gold, M.neon];
    const chocolateHoop = chocolateRealm && style === 'stone';
    const material = style === 'stone'
      ? (chocolateHoop ? M.chocolate : candyHoops[Math.floor(Math.abs(s)) % candyHoops.length])
      : ({
        rose: M.candy,
        violet: M.rune,
        gold: M.gold,
        crystal: M.crystal,
      }[style] || M.candy);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, style === 'stone' ? 0.34 : 0.18, 10, 34),
      material
    );
    // Resting fully above the deck: the hoop's foot clears the ground, tall
    // enough to run under the low rim or hop over it.
    ring.position.set(frame.x, ground + radius + 0.4, frame.z);
    ring.rotation.y = -frame.yaw;
    if (style !== 'stone') ring.rotation.z = rand(-0.16, 0.16);
    ring.castShadow = true;
    if (chocolateHoop) {
      // A chocolate ring sits low on the road: hop over it or run through it.
      ring.position.y = ground + radius * 0.45;
      for (let i = 0; i < 16; i += 1) {
        const a = (i / 16) * Math.PI * 2;
        const sprinkle = new THREE.Mesh(boxGeo, [M.candy, M.crystal, M.gold][i % 3]);
        sprinkle.scale.set(0.17, 0.29, 0.06);
        sprinkle.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0.3);
        sprinkle.rotation.z = a + Math.PI / 2;
        ring.add(sprinkle);
      }
    }
    ring.updateMatrixWorld(true);
    piece.group.updateMatrixWorld(true);
    piece.group.attach(ring);
    // Every ring carries its own colour, and it flares as the Puffle runs
    // through. The colours change again on every level entry.
    const glowMat = this.ringPalette.length
      ? this.ringPalette[this.decoRings.length % this.ringPalette.length]
      : this.ringGlowMat;
    // The hoop wears the same neon tone as its light, so every ring is hot
    // pink, violet or cyan instead of a pale candy band. Chocolate realms keep
    // the edible hoop they are built around.
    if (!chocolateHoop) {
      const hoopMat = material.clone();
      hoopMat.color.copy(glowMat.color);
      if (hoopMat.emissive) {
        hoopMat.emissive.copy(glowMat.color);
        hoopMat.emissiveIntensity = 0.6;
      }
      ring.material = hoopMat;
    }
    // A slim lit rim round the hoop, so the ring reads as a glowing hoop you
    // run through: bright enough to see from far off, thin enough to stay a
    // ring instead of a white disc.
    const glow = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.09, 8, 34), glowMat);
    glow.position.copy(ring.position);
    glow.rotation.copy(ring.rotation);
    piece.group.add(glow);
    if (style !== 'stone') {
      const inner = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.18, 0.06, 8, 30), glowMat);
      inner.position.copy(ring.position);
      inner.rotation.copy(ring.rotation);
      piece.group.add(inner);
    }
    // A wide, soft rim of light in the other neon tone: a pink ring wears a
    // cyan glow and a cyan ring wears a pink one, the way the sky picture
    // pairs the two colours. The hole of the hoop stays open, so the ring
    // glows as a ring and never as a filled disc.
    const haloMat = glowMat.clone();
    haloMat.opacity = 0.34;
    haloMat.color.setHSL((glowMat.userData.hue + 0.45) % 1, 1, 0.6);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.24, 8, 30), haloMat);
    halo.position.copy(ring.position);
    halo.rotation.copy(ring.rotation);
    piece.group.add(halo);
    this.decoRings.push({ s, glow, halo });
  }

  /** A tall timber bridge-gate: run under it, land on the plank deck on top. */
  addWoodArch(s) {
    const piece = this.pieceAt(s);
    if (!piece) return;
    const frame = this.frameAt(s);
    const ground = this.groundHeight(s, 0);
    const span = TRACK_HALF * 2 + 1.6;
    const arch = new THREE.Group();
    arch.position.set(frame.x, ground, frame.z);
    arch.rotation.y = -frame.yaw;
    for (const dir of [-1, 1]) {
      const post = new THREE.Mesh(boxGeo, M.woodDark);
      post.scale.set(0.5, 4.4, 0.5);
      post.position.set(dir * (TRACK_HALF + 0.6), 2.2, 0);
      arch.add(post);
    }
    const beam = new THREE.Mesh(boxGeo, M.wood);
    beam.scale.set(span, 0.36, 0.6);
    beam.position.y = 4.55;
    beam.castShadow = true;
    arch.add(beam);
    const deck = new THREE.Mesh(boxGeo, M.woodDark);
    deck.scale.set(span - 0.6, 0.22, 2.8);
    deck.position.y = 4.82;
    deck.castShadow = true;
    arch.add(deck);
    // One rail across the deck, not two rows of posts: fewer draw calls.
    const rail = new THREE.Mesh(boxGeo, M.wood);
    rail.scale.set(span - 0.6, 0.16, 0.16);
    rail.position.set(0, 5.2, 0);
    arch.add(rail);
    arch.updateMatrixWorld(true);
    piece.group.updateMatrixWorld(true);
    piece.group.attach(arch);
  }

  /** Little cottages either side of every road, so no map feels empty. */
  addRoadsideHomes(piece) {
    if (piece.type !== 'straight' || piece.mode === 'zip' || piece.mode === 'cart') return;
    const wallMats = [M.wood, M.candyCream, M.chocolate, M.statue, M.rock, M.cloud];
    const roofMats = [M.leaf, M.leafDark, M.crystal, M.candy, M.magma, M.snow, M.rockDark];
    for (const side of [-1, 1]) {
      let s = piece.s0 + rand(8, 15);
      while (s < piece.s1 - 8) {
        if (Math.random() > 0.55) {
          const frame = this.frameAt(s);
          const off = TRACK_HALF + rand(5.4, 9.5);
          const x = frame.x + frame.right[0] * off * side;
          const z = frame.z + frame.right[1] * off * side;
          const g = new THREE.Group();
          g.position.set(x, this.groundHeight(s, side * (TRACK_HALF + 3)) - 0.25, z);
          g.rotation.y = -frame.yaw + rand(-0.5, 0.5);
          const w = rand(2.0, 3.3);
          const d = rand(2.2, 3.6);
          const h = rand(2.1, 3.4);
          const body = new THREE.Mesh(boxGeo, pick(wallMats));
          body.scale.set(w, h, d);
          body.position.y = h / 2;
          body.castShadow = true;
          body.receiveShadow = true;
          g.add(body);
          const roof = new THREE.Mesh(coneGeo, pick(roofMats));
          roof.scale.set(w * 0.92, rand(1.1, 1.7), d * 0.92);
          roof.position.y = h + roof.scale.y * 0.42;
          roof.rotation.y = Math.PI / 4;
          roof.castShadow = true;
          g.add(roof);
          const door = new THREE.Mesh(boxGeo, M.woodDark);
          door.scale.set(w * 0.3, h * 0.5, 0.08);
          door.position.set(0, h * 0.25, d / 2 + 0.02);
          g.add(door);
          for (const sx of [-1, 1]) {
            const win = new THREE.Mesh(boxGeo, M.neon);
            win.scale.set(w * 0.2, h * 0.2, 0.06);
            win.position.set(sx * w * 0.28, h * 0.62, d / 2 + 0.03);
            g.add(win);
          }
          const chimney = new THREE.Mesh(boxGeo, M.rockDark);
          chimney.scale.set(0.32, 1.0, 0.32);
          chimney.position.set(w * 0.28, h + 0.7, -d * 0.2);
          g.add(chimney);
          g.updateMatrixWorld(true);
          piece.group.updateMatrixWorld(true);
          piece.group.attach(g);
        }
        s += rand(22, 34);
      }
    }
  }

  addCorner(dir, cave = false) {
    const R = CORNER_R;
    const s0 = this.total;
    const len = R * QUARTER;
    const r = rightOf(this.yaw);
    const center = {
      x: this.cursor.x + r[0] * R * dir,
      z: this.cursor.z + r[1] * R * dir,
    };
    const yaw1 = this.yaw + dir * QUARTER;
    // A bend keeps whatever ride the piece before it was on, so the cart rails
    // and zip cables carry through the turn instead of stopping dead at it.
    const routeMode = this.rideMode === 'cart' || this.rideMode === 'zip'
      ? this.rideMode
      : 'run';
    // A cable goes on around the bends, so one zip line carries you the whole
    // level instead of stopping dead at the first corner.
    this.rideMode = routeMode === 'zip' ? 'zip' : null;

    const group = new THREE.Group();
    this.root.add(group);

    // The bend plaza wears the same floor picture as the straights, at the
    // same 3.8 m tile size, so the road never turns into a flat colour patch.
    const plateGeo = new THREE.CircleGeometry(R + TRACK_HALF + 0.9, 64);
    plateGeo.rotateX(-Math.PI / 2);
    const platePos = plateGeo.attributes.position;
    const plateUv = plateGeo.attributes.uv;
    for (let i = 0; i < plateUv.count; i++) {
      plateUv.setXY(i, platePos.getX(i) / 3.8, platePos.getZ(i) / 3.8);
    }
    plateUv.needsUpdate = true;
    const plate = new THREE.Mesh(plateGeo, this.deckMaterial());
    plate.position.set(center.x, 0.01, center.z);
    plate.receiveShadow = true;
    group.add(plate);

    const base = new THREE.Mesh(cylGeo, M.base);
    base.scale.set(R + TRACK_HALF + 0.4, 5.2, R + TRACK_HALF + 0.4);
    base.position.set(center.x, -2.6, center.z);
    group.add(base);

    const ring = new THREE.Mesh(new THREE.RingGeometry(R + TRACK_HALF + 0.3, R + TRACK_HALF + 0.95, 48), M.rim);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(center.x, 0.005, center.z);
    group.add(ring);

    // The bend glows like the straights: a lit rim and halos round the plaza.
    const glowRing = new THREE.Mesh(
      new THREE.RingGeometry(R + TRACK_HALF - 0.26, R + TRACK_HALF + 0.02, 48),
      this.glowMat
    );
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.set(center.x, 0.03, center.z);
    group.add(glowRing);
    if (this.glowSpriteMat.map) {
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const halo = new THREE.Sprite(this.glowSpriteMat);
        halo.scale.set(2.6, 2.6, 1);
        halo.position.set(
          center.x + Math.cos(a) * (R + TRACK_HALF),
          0.4,
          center.z + Math.sin(a) * (R + TRACK_HALF)
        );
        group.add(halo);
      }
    }

    // Curved balustrades: the same rails as the straights, bent through the
    // bend, so a turn reads as one continuous road instead of a side plaza.
    for (const radius of [R + TRACK_HALF + 0.2, R - TRACK_HALF - 0.2]) {
      const segs = 8;
      const arc = QUARTER / segs;
      for (let i = 0; i < segs; i++) {
        const yawAt = this.yaw + dir * arc * (i + 0.5);
        const rr = rightOf(yawAt);
        const px = center.x - rr[0] * radius * dir;
        const pz = center.z - rr[1] * radius * dir;
        const rail = new THREE.Mesh(boxGeo, M.rail);
        rail.scale.set(0.34, 0.2, radius * arc + 0.7);
        rail.position.set(px, 1.02, pz);
        rail.rotation.y = -yawAt;
        group.add(rail);
        const trim = new THREE.Mesh(boxGeo, M.rim);
        trim.scale.set(0.3, 0.14, radius * arc + 0.7);
        trim.position.set(px, 0.06, pz);
        trim.rotation.y = -yawAt;
        group.add(trim);
        if (i % 2 === 0) {
          const post = new THREE.Mesh(boxGeo, M.rail);
          post.scale.set(0.5, 1.05, 0.5);
          post.position.set(px, 0.5, pz);
          post.rotation.y = -yawAt;
          post.castShadow = true;
          group.add(post);
        }
      }
    }

    // Lane guides run on through the bend, so the road never loses its lines.
    for (const lateral of [LANE_W / 2, -LANE_W / 2]) {
      const radius = R - lateral;
      const segs = 10;
      const arc = QUARTER / segs;
      for (let i = 0; i < segs; i++) {
        const yawAt = this.yaw + dir * arc * (i + 0.5);
        const rr = rightOf(yawAt);
        const px = center.x - rr[0] * radius * dir;
        const pz = center.z - rr[1] * radius * dir;
        // The bend keeps the same dark band as the straight, so the lane
        // line never gets faint just because the road turns.
        const under = new THREE.Mesh(boxGeo, laneUnderMat);
        // Overlap the chords, so the band never shows a gap between segments.
        under.scale.set(0.8, 0.03, radius * arc + 0.75);
        // The bend sits at the same height and weight as the straight, so a
        // lane line never drops into the road just because the road turns.
        under.position.set(px, 0.2, pz);
        under.rotation.y = -yawAt;
        group.add(under);
        const line = new THREE.Mesh(boxGeo, M.lane);
        line.scale.set(0.32, 0.04, radius * arc + 0.75);
        line.position.set(px, 0.24, pz);
        line.rotation.y = -yawAt;
        group.add(line);
      }
    }
    for (const lateral of [TRACK_HALF * 0.9, -TRACK_HALF * 0.9]) {
      const radius = R - lateral;
      const segs = 10;
      const arc = QUARTER / segs;
      for (let i = 0; i < segs; i++) {
        const yawAt = this.yaw + dir * arc * (i + 0.5);
        const rr = rightOf(yawAt);
        const px = center.x - rr[0] * radius * dir;
        const pz = center.z - rr[1] * radius * dir;
        const curb = new THREE.Mesh(boxGeo, M.pathEdge);
        curb.scale.set(0.18, 0.05, radius * arc + 0.3);
        curb.position.set(px, 0.05, pz);
        curb.rotation.y = -yawAt;
        group.add(curb);
      }
    }

    // pillars around the plaza edge
    for (let i = 0; i < 3; i++) {
      const a = this.yaw + dir * (0.35 + i * 0.75);
      const px = center.x + Math.cos(a) * (R + TRACK_HALF + 0.2);
      const pz = center.z - Math.sin(a) * (R + TRACK_HALF + 0.2);
      const post = new THREE.Mesh(boxGeo, M.rail);
      post.scale.set(0.75, 2.4, 0.75);
      post.position.set(px, 1.2, pz);
      post.castShadow = true;
      group.add(post);
      const cap = new THREE.Mesh(boxGeo, M.rim);
      cap.scale.set(0.95, 0.16, 0.95);
      cap.position.set(px, 2.45, pz);
      group.add(cap);
    }

    if (cave) {
      // A corner inside the tunnel: same plaza, roofed over like the straights.
      const roofBottom = 4.15;
      const roof = new THREE.Mesh(cylGeo, M.rockDark);
      roof.scale.set(R + TRACK_HALF + 1.0, 0.7, R + TRACK_HALF + 1.0);
      roof.position.set(center.x, roofBottom + 0.35, center.z);
      roof.castShadow = true;
      group.add(roof);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const lip = new THREE.Mesh(icoGeo, M.rock);
        lip.scale.set(2.0, 0.9, 2.0);
        lip.position.set(
          center.x + Math.cos(a) * (R + TRACK_HALF + 0.7),
          roofBottom + 0.1,
          center.z + Math.sin(a) * (R + TRACK_HALF + 0.7)
        );
        lip.rotation.y = a;
        lip.receiveShadow = true;
        group.add(lip);
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const drip = new THREE.Mesh(coneGeo, M.rockDark);
        drip.scale.set(0.7, 1.5, 0.7);
        drip.rotation.x = Math.PI;
        drip.position.set(
          center.x + Math.cos(a) * rand(2.6, R - 0.5),
          roofBottom - 0.55,
          center.z + Math.sin(a) * rand(2.6, R - 0.5)
        );
        group.add(drip);
      }
    }

    if (routeMode === 'cart') {
      // Curved rails and sleepers, matching the wider gauge of the cart runs.
      const segs = 10;
      const arc = QUARTER / segs;
      for (const radius of [R + 0.98, R - 0.98]) {
        for (let i = 0; i < segs; i++) {
          const yawAt = this.yaw + dir * arc * (i + 0.5);
          const rr = rightOf(yawAt);
          const px = center.x - rr[0] * radius * dir;
          const pz = center.z - rr[1] * radius * dir;
          const rail = new THREE.Mesh(boxGeo, M.metal);
          rail.scale.set(0.14, 0.16, radius * arc + 0.9);
          rail.position.set(px, 0.16, pz);
          rail.rotation.y = -yawAt;
          group.add(rail);
        }
      }
      for (let i = 0; i < 14; i++) {
        const yawAt = this.yaw + dir * QUARTER * ((i + 0.5) / 14);
        const rr = rightOf(yawAt);
        const px = center.x - rr[0] * R * dir;
        const pz = center.z - rr[1] * R * dir;
        const sleeper = new THREE.Mesh(boxGeo, M.woodDark);
        sleeper.scale.set(2.65, 0.1, 0.24);
        sleeper.position.set(px, 0.07, pz);
        sleeper.rotation.y = -yawAt;
        group.add(sleeper);
      }
    } else if (routeMode === 'zip') {
      // The cable bends with the path and keeps hanging over the lanes.
      const segs = 10;
      const arc = QUARTER / segs;
      for (let i = 0; i < segs; i++) {
        const yawAt = this.yaw + dir * arc * (i + 0.5);
        const rr = rightOf(yawAt);
        const px = center.x - rr[0] * R * dir;
        const pz = center.z - rr[1] * R * dir;
        const rope = new THREE.Mesh(boxGeo, M.rope);
        rope.scale.set(0.07, 0.07, R * arc + 0.7);
        rope.position.set(px, 3.85, pz);
        rope.rotation.y = -yawAt;
        group.add(rope);
      }
    }

    const piece = {
      id: this.serial++,
      type: 'corner',
      s0,
      s1: s0 + len,
      len,
      R,
      turn: dir,
      center,
      yaw0: this.yaw,
      mode: routeMode,
      cave,
      group,
    };
    this.pieces.push(piece);
    if (cave) piece.ceiling = { start: s0 + 0.4, end: s0 + len - 0.4, height: 4.15 };

    // floor chevrons pointing into the turn
    for (let i = 0; i < 2; i++) {
      const at = s0 + 0.9 + i * 1.8;
      const f = this.frameAt(at);
      const arrow = new THREE.Mesh(arrowGeo, M.arrow);
      arrow.position.set(f.x, 0.03, f.z);
      arrow.rotation.y = -yaw1;
      arrow.scale.setScalar(1.15);
      group.add(arrow);
    }

    this.total = s0 + len;
    this.yaw = yaw1;
    const endRight = rightOf(yaw1);
    this.cursor = {
      x: center.x - endRight[0] * R * dir,
      z: center.z - endRight[1] * R * dir,
    };

    if (Math.random() < 0.55) {
      for (let i = 0; i < 5; i++) {
        const at = s0 + (len * (i + 0.5)) / 5;
        this.addPickup('coin', at, 0, 0.8);
      }
    }
    // Blossoms round the bend, always on a random lane.
    if (Math.random() < 0.6) {
      const lane = pick(laneOffsets(this.laneCount));
      for (let i = 0; i < 3; i++) {
        this.addPickup('gem', s0 + (len * (i + 0.5)) / 3, lane, 0.95);
      }
    }
    // Bends stay clear of hoops too, so the view round a corner stays open.
  }

  /** Place the written items that fall on this piece of road. */
  spawnPlanItems(piece) {
    const plan = this.plan;
    if (!plan) return;
    while (this.planCursor < plan.length && plan[this.planCursor].s < piece.s0 - 0.5) this.planCursor += 1;
    // A clean course: the recent rows are remembered, so a hurdle never sits
    // close to the last one and the runner always has room to land and react.
    if (!this.cleanCursor || this.cleanPlan !== plan) {
      this.cleanPlan = plan;
      this.cleanCursor = 0;
      this.cleanLast = { s: -Infinity, lanes: new Set() };
    }
    for (let i = this.planCursor; i < plan.length; i += 1) {
      const item = plan[i];
      if (item.s > piece.s1 - 0.5) break;
      if (item.s < piece.s0 + 0.6) continue;
      const kind = PLAN_OBSTACLES[item.type];
      if (!kind) continue;
      const lane = laneIndexToOffset(item.lane, this.laneCount, LANE_W) / LANE_W;
      if (kind !== 'gem') {
        const near = item.s - this.cleanLast.s < 12;
        if (near && this.cleanLast.lanes.has(lane)) continue;
        if (!near) this.cleanLast.lanes = new Set();
        this.cleanLast.s = Math.max(this.cleanLast.s, item.s);
        this.cleanLast.lanes.add(lane);
      }
      if (item.type === 'g') this.addPickup('gem', item.s, lane, 1.0);
      else if (item.type === 'v') {
        // A full-width gem fan gives runners a choice across every course lane.
        for (const fanIndex of laneIndices(this.laneCount)) {
          const fanLane = laneIndexToOffset(fanIndex, this.laneCount, LANE_W) / LANE_W;
          this.addPickup('gem', item.s, fanLane, 1.12);
        }
      } else if (item.type === 'a') {
        // A little rainbow-shaped reward line: the middle gem sits highest,
        // giving the runner a clear jump target without blocking the road.
        const offsets = [-8, -4, 0, 4, 8];
        const heights = [1.08, 1.42, 1.72, 1.42, 1.08];
        for (let gem = 0; gem < offsets.length; gem += 1) {
          this.addPickup('gem', item.s + offsets[gem], lane, heights[gem]);
        }
      } else {
        const o = this.addObstacle(kind, item.s, lane);
        // The plan models read small on a phone. Make them wider and taller to
        // the eye, but keep the jump height the same so the hurdle stays fair.
        if (o?.mesh) {
          if (item.type === 'h') o.mesh.scale.set(1.3, 1.16, 1.3);
          else if (item.type === 'c') o.mesh.scale.set(1.3, 1.0, 1.3);
          else if (item.type === 'f') o.mesh.scale.setScalar(1.3);
          else o.mesh.scale.set(1.26, 1.2, 1.26);
        }
      }
    }
  
    // Biome-shaped aerial ribbons add optional high-value rewards above the
    // road without introducing another obstacle or closing a running lane.
    const sequenceCount = Math.ceil((PLAN_META[this.biome.id]?.length || 0) / 190);
    for (let sequenceIndex = 0; sequenceIndex < sequenceCount; sequenceIndex += 1) {
      const sequence = aerialSequenceForBiome(this.biome.id, sequenceIndex, this.laneCount);
      const baseS = 92 + sequenceIndex * 190;
      for (const gem of sequence) {
        const at = baseS + gem.distance;
        if (at < piece.s0 + 0.6 || at > piece.s1 - 0.5) continue;
        const lane = laneIndexToOffset(gem.lane, this.laneCount, LANE_W) / LANE_W;
        this.addPickup('gem', at, lane, gem.height);
      }
    }

    // Short biome-shaped gauntlets create a readable challenge between aerial
    // ribbons. Each wave blocks only two lanes and marks a collectible safe line.
    const challengeCount = Math.ceil((this.planMeta?.length || 0) / 220);
    for (let challengeIndex = 0; challengeIndex < challengeCount; challengeIndex += 1) {
      const waves = aerialChallengeForBiome(this.biome.id, challengeIndex, this.laneCount);
      const challengeStart = 148 + challengeIndex * 220;
      for (const wave of waves) {
        const at = challengeStart + wave.distance;
        if (at < piece.s0 + 0.6 || at > piece.s1 - 0.5) continue;
        for (const blockedLane of wave.blockedLanes) {
          const lane = laneIndexToOffset(blockedLane, this.laneCount, LANE_W) / LANE_W;
          this.addObstacle('caneHurdle', at, lane);
        }
        const safeLane = laneIndexToOffset(wave.safeLane, this.laneCount, LANE_W) / LANE_W;
        this.addPickup('gem', at + 2.2, safeLane, 1.05);
        this.addPickup('gem', at + 4.4, safeLane, 1.28);
      }
    }
  }

  populateStraight(p) {
    const difficulty = this.courseMode === 'rolling'
      ? 0.35 + Math.min(0.45, p.s0 / 2600)
      : Math.min(0.8, p.s0 / 2200);
    const usableStart = p.s0 + 13;
    const usableEnd = p.s1 - 11;
    if (usableEnd - usableStart < 5) return;

    // A written level places its own hurdles, candy slices, pads and gems.
    if (this.plan) this.spawnPlanItems(p);

    // A tall, pass-through landmark gives each world a memorable visual beat.
    const firstGateway = 210 + Math.ceil((p.s0 - 210) / 420) * 420;
    for (let at = firstGateway; at < p.s1; at += 420) {
      if (at < p.s0 - 0.01) continue;
      this.addObstacle('scenicGateway', at, null);
    }

    // Seasonal ornaments add a little motion and colour between gateways.
    const firstAccent = 330 + Math.ceil((p.s0 - 330) / 620) * 620;
    for (let at = firstAccent; at < p.s1; at += 620) {
      if (at < p.s0 - 0.01) continue;
      this.addObstacle('seasonalBreeze', at, null);
    }

    // Chime arches answer the runner's approach with a visible sway.
    const firstChime = 470 + Math.ceil((p.s0 - 470) / 760) * 760;
    for (let at = firstChime; at < p.s1; at += 760) {
      if (at < p.s0 - 0.01) continue;
      this.addObstacle('worldChime', at, null);
    }

    // Each biome gets a signature beacon that reacts as the runner approaches.
    const firstBeacon = 610 + Math.ceil((p.s0 - 610) / 920) * 920;
    for (let at = firstBeacon; at < p.s1; at += 920) {
      if (at < p.s0 - 0.01) continue;
      this.addObstacle('biomeBeacon', at, null);
    }

    // A realm treat now and then: a bottle of the level's own drink.
    if (this.nextTreat < p.s1) {
      const at = Math.max(usableStart, this.nextTreat);
      if (at < usableEnd) {
        this.addPickup('treat', at, pick(laneOffsets(this.laneCount)), 0.95);
        this.nextTreat = at + rand(130, 190);
      }
    }

    // A sweet trail: a short line of one fast-food or candy pickup in a lane.
    if (this.nextFood < p.s1) {
      const at = Math.max(usableStart, this.nextFood);
      if (at < usableEnd - 6) {
        const item = FOODS[Math.floor(Math.random() * FOODS.length)];
        const lane = pick(laneOffsets(this.laneCount));
        const count = 4 + Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i++) {
          this.addPickup(foodKind(item.id), at + i * 2.2, lane, 0.95);
        }
        this.nextFood = at + rand(95, 150);
      } else {
        this.nextFood = p.s1 + 10;
      }
    }

    // Taxi feed: a stream of taxis down one lane in the city realms, each one
    // with a star pack arched over its roof. The other two lanes stay open.
    if (METRO_REALMS.has(this.biome.id) && this.nextTaxiFeed < p.s1) {
      const at = Math.max(usableStart, this.nextTaxiFeed);
      if (at < usableEnd - 8) {
        this.spawnTaxiFeed(at, usableEnd, pick(laneOffsets(this.laneCount)));
        this.nextTaxiFeed = at + rand(170, 240);
      } else {
        this.nextTaxiFeed = p.s1 + 10;
      }
    }

    // One spare cap per level, somewhere along the trail.
    if (this.nextCap < p.s1) {
      const at = Math.max(usableStart, this.nextCap);
      if (at < usableEnd - 1) {
        this.addPickup('cap', at, pick(laneOffsets(this.laneCount)), 1.15);
        this.nextCap = Infinity;
      } else {
        // No room on this piece (a short cliff or gap run): try the next one.
        this.nextCap = p.s1 + 12;
      }
    }

    // Star boosters float above every level, a little rarer than the keys.
    if (this.nextBooster < p.s1) {
      const at = Math.max(usableStart, this.nextBooster);
      if (at < usableEnd) {
        this.addPickup('booster', at, pick(laneOffsets(this.laneCount)), 1.2);
        this.nextBooster = at + rand(170, 250);
      }
    }

    // Spirit keys turn up along every map, never in the same place twice.
    if (this.nextKey < p.s1) {
      const at = Math.max(usableStart, this.nextKey);
      if (at < usableEnd) {
        this.addPickup('key', at, pick(laneOffsets(this.laneCount)), 1.05);
        this.nextKey = at + rand(260, 380);
      }
    }

    // Cherry-blossom crystals: a scattered line on most straights, sometimes
    // arched through the air, in a random lane at a random point of the piece.
    if (p.mode === 'run' && Math.random() < 0.78) {
      const lane = pick(laneOffsets(this.laneCount));
      const count = 3 + Math.floor(Math.random() * 4);
      const gap = rand(1.7, 2.35);
      const startS = rand(usableStart, Math.max(usableStart, usableEnd - count * gap));
      const arc = Math.random() < 0.4;
      for (let i = 0; i < count; i++) {
        const y = arc ? 0.95 + Math.sin((i / (count - 1)) * Math.PI) * 1.05 : 0.95;
        this.addPickup('gem', startS + i * gap, lane, y);
      }
    }

    if (this.biome.id === 'spaghetti' && p.mode === 'run' && !this.plan && this.nextMeatball < p.s1) {
      // Meatball rain arrives in readable two-lane waves. The open lane gets
      // a short parmesan trail, turning each falling-hazard set into a route
      // choice instead of an unavoidable surprise.
      let at = Math.max(this.nextMeatball, p.s0 + 14);
      const lanes = laneOffsets(this.laneCount);
      while (at < p.s1 - 12) {
        const blocked = lanes.slice().sort(() => Math.random() - 0.5).slice(0, 2);
        const safe = lanes.find((lane) => !blocked.includes(lane));
        for (const lane of blocked) this.addObstacle('meatball', at, lane);
        for (let i = 0; i < 4; i++) this.addPickup('coin', at + 3 + i * 2.1, safe, 0.9);
        at += rand(72, 88);
      }
      this.nextMeatball = at;
    }

    if (p.mode === 'run' && !this.plan && this.nextBounce < p.s1) {
      const at = Math.max(this.nextBounce, p.s0 + 12);
      if (at < p.s1 - 8) {
        const lane = pick(laneOffsets(this.laneCount));
        const [kind, powerKind] = BIOME_BOUNCES[this.biome.id] || ['tree', 'pollenBurst'];
        this.addObstacle(kind, at, lane);
        this.addPickup('power', at - 7, lane, 1.15, powerKind);
        this.nextBounce = at + rand(105, 145);
      }
    }

    if (p.mode === 'run' && !this.plan && this.nextPetal < p.s1) {
      const at = Math.max(this.nextPetal, p.s0 + 16);
      if (at < p.s1 - 10) {
        this.addObstacle('petal', at, pick(laneOffsets(this.laneCount)));
        this.nextPetal = at + rand(95, 130);
      }
    }

    if (p.mode === 'cliff') {
      const surface = p.cliffSurface;
      const lane = pick(laneOffsets(this.laneCount));
      for (let i = 0; i < 7; i++) {
        this.addPickup('coin', surface.plateauStart + 1.2 + i * 2.1, lane, 0.9);
      }
      this.addPickup('gem', (surface.plateauStart + surface.plateauEnd) * 0.5, 0, 1.05);
      this.addPickup('power', surface.plateauEnd - 1.2, pick(laneOffsets(this.laneCount)), 1.0, this.pickPowerKind());
      return;
    }

    if (p.mode === 'cave') {
      const lane = pick(laneOffsets(this.laneCount));
      for (let i = 0; i < 9; i++) {
        this.addPickup('coin', p.s0 + 5 + i * 3.2, lane, 0.9);
      }
      this.addPickup('egg', p.s0 + p.len * 0.65, 0, 1.0, 'magnet', pick(['common', 'rare']));
      return;
    }

    if (p.mode === 'zip') {
      const count = Math.floor((p.len - 9) / 2.2);
      for (let i = 0; i < count; i++) this.addPickup('coin', p.s0 + 5 + i * 2.2, 0, 2.6);
      this.addPickup('realmcoin', p.s0 + p.len * 0.55, 0, 3.0, this.biome.crystal);
      return;
    }

    if (p.mode === 'cart') {
      this.addObstacle('pit', p.s0 + p.len * 0.42, null);
      if (Math.random() < 0.6) this.addObstacle('branch', p.s0 + p.len * 0.72, null);
      for (let i = 0; i < 5; i++) this.addPickup('coin', p.s0 + 9 + i * 2, 0, 0.8);
      this.addPickup('realmcoin', p.s0 + p.len * 0.62, 0, 0.95, this.biome.crystal);
      return;
    }

    if (p.roller?.name === 'liquid-slide') {
      // Coins down the slide, and one realm coin glowing in this level's colour.
      const lane = pick(laneOffsets(this.laneCount));
      for (let i = 0; i < 8; i++) this.addPickup('coin', p.s0 + 6 + i * 2.6, lane, 0.9);
      // Placed on the coin line so it is always within reach.
      this.addPickup('realmcoin', p.s0 + p.len * 0.5, lane, 1.05, this.biome.crystal);
      return;
    }

    if (p.mode === 'water') {
      const lanes = laneOffsets(this.laneCount).sort(() => Math.random() - 0.5).slice(0, 1);
      for (const lane of lanes) this.addObstacle('boulder', p.s0 + p.len * 0.55, lane);
      const lane = pick(laneOffsets(this.laneCount));
      for (let i = 0; i < 7; i++) this.addPickup('coin', p.s0 + 8 + i * 2.2, lane, 0.8);
      this.addPickup('realmcoin', p.s0 + p.len * 0.7, lane, 0.95, this.biome.crystal);
      return;
    }

    // A written level keeps its own course: no patterned rows on top of it.
    if (this.courseMode === 'rolling' && !this.plan) {
      // The pastel road: one candy-cloud hazard a row, a clear lane beside it,
      // and a line of coins down the open lane.
      this.populatePastelRows(p, usableStart, usableEnd);
    } else if (!this.plan) {
      // One hazard row per piece at most, and only on the longer pieces: the
      // map stays open so the runner sees a clear way through every stretch.
      if (!this.plan && p.s0 > 110 && usableEnd - usableStart > 24 && Math.random() < 0.22 + difficulty * 0.04) {
        const candyHazards = ['candy', 'donut', 'chocolate', 'lollipop', 'gummy', 'chocolatelava'].includes(this.biome.id);
        // Chocolate realms roll chocolate balls: they splat and slide you.
        const chocolateBalls = this.biome.id === 'chocolate' || this.biome.id === 'chocolatelava';
        const kind = Math.random() < 0.18
          ? pick(PASTEL_HAZARDS)
          : pick(this.biome.id === 'farland'
            ? ['alienGummy', 'bounceAlienGummy', 'bridge', 'bounceMushroom']
            : chocolateBalls
              ? ['chocoBall', 'chocoBall', 'chocoBall', 'gumdrop', 'bridge', 'bounceGumdrop']
              : candyHazards
                ? ['gumdrop', 'gumdrop', 'bridge', 'bridge', 'bounceGumdrop', 'bounceGumdrop', 'gumball', 'gummyBear']
                : ['hurdle', 'hurdle', 'branch', 'branch', 'block', 'block', 'fire', 'pit', 'boulder', 'spikes']);
        this.addObstacleGroup(kind, rand(usableStart + 2, usableEnd - 2));
      }

      if (!this.plan && p.s0 > 1200 && Math.random() < 0.06) {
        const at = rand(usableStart, usableEnd);
        const candyHazards = ['candy', 'donut', 'chocolate', 'lollipop', 'gummy', 'chocolatelava'].includes(this.biome.id);
        const chocolateBalls = this.biome.id === 'chocolate' || this.biome.id === 'chocolatelava';
        this.addObstacleGroup(Math.random() < 0.18
          ? pick(PASTEL_HAZARDS)
          : pick(this.biome.id === 'farland'
            ? ['alienGummy', 'bounceAlienGummy', 'bridge', 'bounceMushroom']
            : chocolateBalls
              ? ['chocoBall', 'chocoBall', 'gumdrop', 'bridge', 'bounceGumdrop']
              : candyHazards
                ? ['gumdrop', 'gumball', 'gummyBear', 'bridge', 'bounceGumdrop', 'bounceGumball', 'bounceLollipop']
                : ['hurdle', 'branch', 'block', 'fire']), at);
      }

      if (Math.random() < 0.8) {
        const lane = pick(laneOffsets(this.laneCount));
        const count = 5 + ((Math.random() * 4) | 0);
        const gap = 1.85;
        const startS = rand(usableStart, Math.max(usableStart, usableEnd - count * gap));
        const arc = Math.random() < 0.3;
        for (let i = 0; i < count; i++) {
          const y = arc ? 0.75 + Math.sin((i / (count - 1)) * Math.PI) * 1.55 : 0.8;
          this.addPickup('coin', startS + i * gap, lane, y);
        }
      }

      // Gems are the big prize. Many pieces carry a line of three, and some
      // pieces carry a floating arc of five more above the road.
      if (Math.random() < 0.55) {
        const gemLane = pick(laneOffsets(this.laneCount));
        const gemStart = rand(usableStart, Math.max(usableStart, usableEnd - 7));
        for (let i = 0; i < 3; i++) this.addPickup('gem', gemStart + i * 2.1, gemLane, 0.95);
      }
      if (usableEnd - usableStart > 26 && Math.random() < 0.25) {
        const arcLane = pick(laneOffsets(this.laneCount));
        const arcStart = rand(usableStart, usableEnd - 12);
        for (let i = 0; i < 5; i++) {
          const y = 0.95 + Math.sin((i / 4) * Math.PI) * 1.5;
          this.addPickup('gem', arcStart + i * 2.2, arcLane, y);
        }
      }
    }

    // Biome signature set pieces are playable launch moments, not just
    // scenery. Each world gets its own launcher identity and a stable course
    // cadence so players can learn the landmark and anticipate the launch.
    const setPieceAt = 520 + Math.ceil((p.s0 - 520) / 760) * 760;
    for (let at = setPieceAt; at < p.s1; at += 760) {
      if (at < usableStart + 6 || at > usableEnd - 8) continue;
      const setPiece = biomeSetPieceForBiome(this.biome.id);
      const launcher = biomeSetPieceLauncherForBiome(this.biome.id);
      const sequenceIndex = Math.round((at - 520) / 760);
      const setPieceLane = biomeSetPieceLaneForBiome(this.biome.id, sequenceIndex, this.laneCount);
      this.addLauncher(launcher, at, setPieceLane, setPiece);
      // A short, centred reward arc marks the intended approach line without
      // blocking either side lane or changing the launcher's flight physics.
      for (let i = 0; i < 3; i += 1) {
        this.addPickup('gem', at - 6 + i * 2.2, setPieceLane, 0.95 + (i === 1 ? 0.42 : 0));
      }
    }

    this.populatePowerups(p.s0, p.s1);

    if (this.nextGate < p.s1) {
      const at = Math.max(this.nextGate, p.s0 + 8);
      if (at < p.s1 - 6) {
        this.addGate(at);
        this.nextGate = at + (this.planMeta ? this.planMeta.length : 760);
      }
    }

    // Candy Cane Forest: a treehouse you can run into, loop through and slide
    // out of into a portal further up the trail. Painted stages leave it out.
    if (this.nextTreeSlide < usableEnd) {
      if (this.paintedLevel) {
        this.nextTreeSlide = usableEnd + rand(240, 300);
      } else {
        const at = Math.max(usableStart, this.nextTreeSlide);
        if (at < usableEnd - 8) {
          this.addTreehouseSlide(at);
          this.nextTreeSlide = at + rand(240, 300);
        }
      }
    }

    if (this.nextEgg < p.s1) {
      const at = Math.max(usableStart, this.nextEgg);
      if (at < usableEnd) {
        const roll = Math.random();
        const tier = roll < 0.62 ? 'common' : roll < 0.88 ? 'rare' : roll < 0.97 ? 'epic' : 'legendary';
        this.addPickup('egg', at, pick(laneOffsets(this.laneCount)), 1.05, 'magnet', tier);
        this.nextEgg = at + rand(150, 240);
      }
    }
  }

  populateRollingPatterns(piece, usableStart, usableEnd) {
    if (piece.s0 > 90 && usableEnd - usableStart >= 5) {
      const rows = [piece.s0 + 10];
      // One row of hazards a piece. Only the longest rolls get a second.
      if (piece.len >= 90) rows.push(piece.s1 - 10);
      const hazardsByBiome = {
        candy: ['gummyBear', 'gumball', 'gumdrop', 'bounceGumdrop', 'bounceLollipop', 'bridge'],
        donut: ['gummyBear', 'gumball', 'gumdrop', 'bounceGumball', 'bounceLollipop', 'bridge'],
        chocolate: ['chocolateBlock', 'chocoBall', 'bounceGumdrop', 'bridge'],
        caneforest: ['pit', 'spikes', 'gummyBear', 'gumball', 'hurdle', 'block', 'bounceGumdrop', 'bridge'],
        berry: ['pit', 'gumdrop', 'hurdle', 'block', 'bounceGumdrop', 'bridge'],
        citrus: ['hurdle', 'block', 'gumball', 'bounceGumdrop', 'bridge'],
        tropical: ['pit', 'boulder', 'hurdle', 'branch', 'bounceGumdrop', 'bridge'],
        chocolatelava: ['chocoBar', 'chocoBar', 'chocolateBlock', 'chocoBall', 'bounceGumdrop', 'spikes', 'fire', 'pit', 'bridge'],
        luckygalaxy: ['block', 'hurdle', 'boulder', 'bounceCloud', 'bridge', 'spikes'],
        lollipop: ['lollipopBlock', 'gumball', 'bounceLollipop', 'bounceGumdrop', 'bridge'],
        gummy: ['gummyBear', 'gumdrop', 'gumball', 'bounceGumdrop', 'bounceGumball', 'bridge'],
        palmie: ['boulder', 'hurdle', 'block', 'branch'],
        radioactive: ['fire', 'block', 'spikes', 'boulder'],
        crystal: ['boulder', 'spikes', 'block'],
        frost: ['boulder', 'spikes', 'hurdle'],
        shadow: ['block', 'boulder', 'fire'],
        neon: ['fire', 'spikes', 'block'],
        dream: ['hurdle', 'boulder', 'block'],
        spirit: ['block', 'hurdle', 'boulder'],
        sky: ['boulder', 'hurdle', 'spikes'],
        ocean: ['boulder', 'block', 'hurdle'],
        desert: ['boulder', 'spikes', 'hurdle'],
        volcano: ['fire', 'boulder', 'spikes'],
        temple: ['block', 'spikes', 'hurdle'],
        galaxy: ['boulder', 'fire', 'block'],
        rift: ['spikes', 'boulder', 'block'],
        creator: ['boulder', 'hurdle', 'fire'],
        farland: ['alienGummy', 'bounceAlienGummy', 'boulder', 'spikes'],
        critterkingdom: ['chocoTurtle', 'chocoTurtle', 'gummyBearGuard', 'cottonSheep', 'critterSign', 'critterSign', 'hurdle', 'bounceGumdrop', 'bridge'],
        skycity: ['jawbreaker', 'jawbreaker', 'caneBar', 'caneBar', 'caneHurdle', 'block', 'bounceGumdrop', 'bridge'],
        sugarmetro: ['candyTaxi', 'candyTaxi', 'block', 'hurdle', 'bounceGumdrop', 'bridge'],
        candyskyline: ['candyTaxi', 'block', 'hurdle', 'bounceGumdrop', 'bridge'],
        neonlollipop: ['candyTaxi', 'block', 'fire', 'bounceGumdrop'],
        donutdistrict: ['candyTaxi', 'candyTaxi', 'hurdle', 'bounceGumball', 'bridge'],
      };
      for (const [index, at] of rows.entries()) {
        const lanes = laneOffsets(this.laneCount).sort(() => Math.random() - 0.5);
        const safeLane = lanes[0];
        const hazards = hazardsByBiome[this.biome.id] || ['boulder', 'hurdle', 'block'];
        // Most rolling rows now borrow a signature hazard from the realm's
        // encounter profile, while the existing per-biome pool keeps courses varied.
        const signatureHazards = biomeRollChallengeHazards(this.biomeRollEncounter);
        const selectedHazard = Math.random() < 0.18
          ? pick(PASTEL_HAZARDS)
          : Math.random() < 0.62
            ? biomeRollChallengeHazardForRow(this.biomeRollEncounter, index)
            : pick(hazards);
        if (selectedHazard === 'bridge') {
          this.addObstacle('bridge', at, null);
        } else {
          // One blocked lane a row: the other two stay open.
          this.addObstacle(selectedHazard, at, lanes[1]);
          if (selectedHazard === 'candyTaxi') this.addTaxiStarPack(at, lanes[1]);
        }
        for (let i = 0; i < 4; i++) {
          this.addPickup('coin', at + 1.8 + i * 1.85, safeLane, 0.8);
        }
        if (index === 0 && Math.random() < 0.22) {
          this.addPickup('gem', at + 4.2, safeLane, 0.95);
        }
      }
    }

    this.populatePowerups(piece.s0, piece.s1);

    if (this.nextGate < piece.s1) {
      const at = Math.max(this.nextGate, piece.s0 + 8);
      if (at < piece.s1 - 6) {
        this.addGate(at);
        this.nextGate = at + (this.planMeta ? this.planMeta.length : 760);
      }
    }

    // Candy Cane Forest: a treehouse you can run into, loop through and slide
    // out of into a portal further up the trail. Painted stages leave it out.
    if (this.nextTreeSlide < usableEnd) {
      if (this.paintedLevel) {
        this.nextTreeSlide = usableEnd + rand(240, 300);
      } else {
        const at = Math.max(usableStart, this.nextTreeSlide);
        if (at < usableEnd - 8) {
          this.addTreehouseSlide(at);
          this.nextTreeSlide = at + rand(240, 300);
        }
      }
    }

    if (this.nextEgg < piece.s1) {
      const at = Math.max(usableStart, this.nextEgg);
      if (at < usableEnd) {
        const roll = Math.random();
        const tier = roll < 0.62 ? 'common' : roll < 0.88 ? 'rare' : roll < 0.97 ? 'epic' : 'legendary';
        this.addPickup('egg', at, pick(laneOffsets(this.laneCount)), 1.05, 'magnet', tier);
        this.nextEgg = at + rand(150, 240);
      }
    }
  }

  /**
   * The pastel road from the plan: a hurdle, a duck bar, a citrus slice or a
   * smiling cloud in one lane, the other two lanes open, and coins down the
   * open lane. No pits, no fire, no walls.
   */
  populatePastelRows(p, usableStart, usableEnd) {
    const first = Math.max(usableStart, 26);
    if (usableEnd - first < 12) return;
    const gap = 15;
    const hazards = this.biome.id === 'skycity'
      ? ['jawbreaker', 'jawbreaker', 'caneBar', 'caneBar', 'caneHurdle', 'block']
      : PASTEL_HAZARDS;
    for (let at = first + rand(0, 6); at < usableEnd - 4; at += gap) {
      const lanes = laneOffsets(this.laneCount).sort(() => Math.random() - 0.5);
      this.addObstacle(pick(hazards), at, lanes[1]);
      const safe = lanes[0];
      // A rainbow pad now and then in the open lane, else a line of coins.
      if (Math.random() < 0.22) {
        this.addObstacle('bounceRainbowPad', at, safe);
      } else {
        for (let i = 0; i < 4; i++) this.addPickup('coin', at + 1.6 + i * 1.85, safe, 0.8);
        if (Math.random() < 0.25) this.addPickup('gem', at + 4.2, safe, 0.95);
      }
    }
  }

  populatePowerups(start, end) {
    const sweetBiome = ['candy', 'donut', 'chocolate', 'lollipop', 'gummy', 'farland', 'spaghetti', 'caneforest', 'chocolatelava'].includes(this.biome.id);
    let at = Math.max(this.nextPower, start + 8);
    while (at < end - 5) {
      let kind = this.pickPowerKind();
      // The zip line shows up once a level, Sonic on random stretches of it.
      if (this.nextZipline <= at) {
        kind = 'zipline';
        this.nextZipline = at + rand(620, 1100);
      } else if (this.nextSonic <= at) {
        kind = 'sonic';
        this.nextSonic = at + rand(190, 360);
      }
      this.addPickup('power', at, pick(laneOffsets(this.laneCount)), 1.15, kind);
      at += rand(sweetBiome ? 95 : 220, sweetBiome ? 145 : 330);
    }
    this.nextPower = at;
  }

  addObstacleGroup(kind, at) {
    if (kind === 'branch' || kind === 'bridge') {
      this.addObstacle(kind, at, null);
      return;
    }
    if (kind === 'pit') {
      this.addObstacle('pit', at, null);
      return;
    }
    // A candy cane bar is a duck gate: one lane only, so a runner in the air
    // never meets it, and never over all three lanes.
    if (kind === 'caneBar' || kind === 'critterSign') {
      this.addObstacle(kind, at, pick(laneOffsets(this.laneCount)));
      return;
    }
    if (kind === 'hurdle' || kind === 'caneHurdle' || kind === 'fire' || kind === 'spikes') {
      // A low hurdle across the deck or one lane of it; never a wall of fire
      // or spikes over all three lanes, which reads as a dead end.
      if ((kind === 'hurdle' || kind === 'caneHurdle') && Math.random() < 0.4) this.addObstacle(kind, at, null);
      else this.addObstacle(kind, at, pick(laneOffsets(this.laneCount)));
      return;
    }
    // Tall blockers fill one lane only, so two lanes always stay open.
    this.addObstacle(kind, at, pick(laneOffsets(this.laneCount)));
  }

  /** Stars arched over a taxi's roof: hop up and collect them as you pass. */
  addTaxiStarPack(s, lane) {
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      this.addPickup('coin', s - 2.4 + t * 4.8, lane, 1.9 + Math.sin(t * Math.PI) * 1.3);
    }
  }

  /** A stream of taxis in one lane, each with its star pack. */
  spawnTaxiFeed(from, to, lane) {
    const count = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const at = from + i * 16;
      if (at > to - 4) break;
      this.addObstacle('candyTaxi', at, lane);
      this.addTaxiStarPack(at, lane);
    }
  }

  addObstacle(kind, s, lane) {
    const g = new THREE.Group();
    const full = lane === null;
    const width = full ? TRACK_HALF * 2 - 0.3 : LANE_W - 0.15;
    let height = 0.8;
    // Optional pass routes: clear `passOver` with a jump, or duck so the body
    // top stays under `passUnder`.
    let passOver = 0;
    let passUnder = 0;
    let pushable = false;
    let bounce = false;
    let rideable = false;
    let squishFlag = false;
    let pushRadius = 0.9;

    if (kind === 'seasonalBreeze') {
      // A floating, non-colliding cluster of petals/leaves/stars above the lane.
      height = 4.05;
      passUnder = 4.55;
      passOver = 4.2;
      const season = seasonalAccentForBiome(this.biome.id);
      const accent = season === 'autumn' ? M.gold
        : season === 'winter' ? M.iceWater
          : season === 'summer' ? M.candy : M.gem;
      const orbit = new THREE.Group();
      orbit.position.y = 3.05;
      for (let i = 0; i < 5; i += 1) {
        const charm = new THREE.Mesh(i % 2 ? icoGeo : BLOSSOM_GEO, i % 2 ? accent : M.neon);
        charm.scale.setScalar(i % 2 ? 0.22 : 0.32);
        const angle = (i / 5) * Math.PI * 2;
        charm.position.set(Math.cos(angle) * (1.1 + (i % 2) * 0.25), Math.sin(angle) * 0.34, Math.sin(angle) * 0.55);
        charm.rotation.z = angle;
        orbit.add(charm);
      }
      g.add(orbit);
      g.userData.seasonalOrbit = orbit;
    } else if (kind === 'worldChime') {
      // A pair of suspended bells and a centre star sit high above the course.
      height = 0.15;
      passUnder = 5.4;
      passOver = 5.5;
      const chime = new THREE.Group();
      chime.position.y = 4.55;
      const accent = /prism|crystal|galaxy|star/i.test(this.biome.id) ? M.crystal
        : /ocean|reef|lagoon/i.test(this.biome.id) ? M.water
          : /forest|wood|fern/i.test(this.biome.id) ? M.leaf
            : M.candy;
      for (const side of [-1, 1]) {
        const bell = new THREE.Group();
        bell.position.x = side * 2.8;
        const cup = new THREE.Mesh(cylGeo, accent);
        cup.scale.set(0.28, 0.3, 0.28);
        cup.rotation.x = Math.PI;
        bell.add(cup);
        const clapper = new THREE.Mesh(icoGeo, M.gold);
        clapper.scale.setScalar(0.13);
        clapper.position.y = -0.28;
        bell.add(clapper);
        const cord = new THREE.Mesh(boxGeo, M.gold);
        cord.scale.set(0.035, 0.5, 0.035);
        cord.position.y = 0.34;
        bell.add(cord);
        chime.add(bell);
      }
      const star = new THREE.Mesh(icoGeo, M.neon);
      star.scale.set(0.42, 0.52, 0.28);
      chime.add(star);
      g.add(chime);
      g.userData.chimeGroup = chime;
    } else if (kind === 'biomeBeacon') {
      // A floating world-heart changes shape and colour with its biome.
      height = 0.1;
      passUnder = 5.35;
      passOver = 5.45;
      const profile = biomeInteractionForBiome(this.biome.id);
      const beacon = new THREE.Group();
      beacon.position.y = 3.75;
      const orbit = new THREE.Group();
      const ring = new THREE.Mesh(ringGeo,
        profile.style === 'ocean' ? M.water
          : profile.style === 'forest' ? M.leaf
            : profile.style === 'crystal' ? M.crystal
              : profile.style === 'galaxy' ? M.neon
                : profile.style === 'cloud' ? M.cloud : M.candy);
      ring.scale.set(1.55, 1.55, 0.42);
      ring.rotation.x = Math.PI / 2;
      orbit.add(ring);
      const coreMaterial = profile.style === 'ocean' ? M.water
        : profile.style === 'forest' ? M.leaf
          : profile.style === 'crystal' ? M.crystal
            : profile.style === 'galaxy' ? M.cosmic
              : profile.style === 'cloud' ? M.cloud : M.gumball;
      const core = new THREE.Mesh(icoGeo, coreMaterial);
      core.scale.set(0.66, 0.82, 0.56);
      beacon.add(core);
      if (profile.style === 'ocean') {
        for (let i = 0; i < 5; i += 1) {
          const bubble = new THREE.Mesh(lampGeo, M.foam);
          bubble.scale.setScalar(0.16 + (i % 2) * 0.08);
          const angle = (i / 5) * Math.PI * 2;
          bubble.position.set(Math.cos(angle) * 1.05, Math.sin(angle) * 0.72, 0.12);
          orbit.add(bubble);
        }
      } else if (profile.style === 'forest') {
        for (let i = 0; i < 4; i += 1) {
          const leaf = new THREE.Mesh(foliageGeo, i % 2 ? M.leafDark : M.leaf);
          leaf.scale.set(0.3, 0.16, 0.12);
          const angle = (i / 4) * Math.PI * 2;
          leaf.position.set(Math.cos(angle) * 0.95, Math.sin(angle) * 0.95, 0);
          leaf.rotation.z = angle;
          orbit.add(leaf);
        }
      } else if (profile.style === 'crystal') {
        for (let i = 0; i < 4; i += 1) {
          const shard = new THREE.Mesh(gemGeo, i % 2 ? M.neon : M.crystal);
          shard.scale.set(0.28, 0.55, 0.24);
          const angle = (i / 4) * Math.PI * 2;
          shard.position.set(Math.cos(angle) * 1.0, Math.sin(angle) * 0.82, 0);
          shard.rotation.z = angle;
          orbit.add(shard);
        }
      } else {
        for (let i = 0; i < 4; i += 1) {
          const charm = new THREE.Mesh(i % 2 ? gemGeo : icoGeo, i % 2 ? M.gold : M.neon);
          charm.scale.setScalar(0.2);
          const angle = (i / 4) * Math.PI * 2;
          charm.position.set(Math.cos(angle) * 1.02, Math.sin(angle) * 0.9, 0);
          orbit.add(charm);
        }
      }
      beacon.add(orbit);
      g.add(beacon);
      g.userData.biomeBeacon = beacon;
      g.userData.biomeBeaconOrbit = orbit;
      g.userData.biomeBeaconCore = core;
      g.userData.biomeBeaconProfile = profile;
    } else if (kind === 'scenicGateway') {
      // Oversized world landmark: the runner passes freely underneath.
      height = 4.25;
      passUnder = 4.6;
      passOver = 4.3;
      const style = gatewayStyleForBiome(this.biome.id);
      const accent = style === 'crystal' || style === 'galaxy' ? M.crystal
        : style === 'ocean' ? M.water
          : style === 'forest' ? M.leaf
            : style === 'candy' ? M.candy : M.neon;
      const pillarX = width * 0.43;
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(cylGeo, accent);
        pillar.scale.set(0.32, 2.05, 0.32);
        pillar.position.set(side * pillarX, 2.05, 0);
        pillar.castShadow = true;
        g.add(pillar);
        const cap = new THREE.Mesh(icoGeo, M.gold);
        cap.scale.setScalar(0.42);
        cap.position.set(side * pillarX, 4.12, 0);
        g.add(cap);
      }
      const crown = new THREE.Mesh(boxGeo, accent);
      crown.scale.set(width * 0.47, 0.34, 0.42);
      crown.position.y = 4.12;
      crown.castShadow = true;
      g.add(crown);
      const crest = new THREE.Mesh(icoGeo, M.gold);
      crest.scale.set(0.58, 0.72, 0.32);
      crest.position.y = 4.62;
      g.add(crest);
    } else if (kind === 'candySpinner') {
      // A bright peppermint rotor sweeps through the lane. Its low arm is
      // deliberately jumpable, while the glowing hub makes the motion readable.
      height = 1.05;
      passOver = 1.12;
      const axle = new THREE.Mesh(cylGeo, M.gold);
      axle.scale.set(0.16, 1.08, 0.16);
      axle.position.y = 0.54;
      axle.castShadow = true;
      g.add(axle);
      const rotor = new THREE.Group();
      rotor.position.y = 0.92;
      for (let arm = 0; arm < 2; arm += 1) {
        const beam = new THREE.Mesh(boxGeo, arm ? M.candy : M.neon);
        beam.scale.set(2.18, 0.2, 0.24);
        beam.position.x = 0;
        beam.rotation.y = arm * Math.PI / 2;
        beam.castShadow = true;
        rotor.add(beam);
        for (const end of [-1, 1]) {
          const sweet = new THREE.Mesh(icoGeo, arm ? M.gem : M.gold);
          sweet.scale.setScalar(0.26);
          sweet.position.set(end * 1.02, 0, 0);
          rotor.add(sweet);
        }
      }
      const hub = new THREE.Mesh(icoGeo, M.candyCream);
      hub.scale.setScalar(0.34);
      rotor.add(hub);
      g.add(rotor);
      g.userData.spinnerRotor = rotor;
    } else if (kind === 'prismGate') {
      // A fractured crystal arch marks the route with a bright, open centre.
      height = 2.35;
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(icoGeo, M.crystal);
        pillar.scale.set(0.34, 1.05, 0.32);
        pillar.position.set(side * width * 0.38, 1.05, 0);
        pillar.castShadow = true;
        g.add(pillar);
        const shard = new THREE.Mesh(coneGeo, M.neon);
        shard.scale.set(0.28, 0.62, 0.28);
        shard.position.set(side * width * 0.38, 2.02, 0);
        shard.rotation.z = side * -0.18;
        g.add(shard);
      }
      const lintel = new THREE.Mesh(icoGeo, M.neon);
      lintel.scale.set(width * 0.42, 0.22, 0.24);
      lintel.position.y = 2.02;
      g.add(lintel);
    } else if (kind === 'shardCluster') {
      // Jagged amethyst splinters form a compact, readable ground hazard.
      height = 1.45;
      for (let i = 0; i < 5; i += 1) {
        const shard = new THREE.Mesh(coneGeo, i % 2 ? M.crystal : M.neon);
        shard.scale.set(0.22 + (i % 2) * 0.08, 0.72 + (i % 3) * 0.22, 0.22);
        shard.position.set((i - 2) * width * 0.16, shard.scale.y * 0.68, (i % 2) * 0.18 - 0.08);
        shard.rotation.z = (i - 2) * 0.12;
        shard.castShadow = true;
        g.add(shard);
      }
      const glow = new THREE.Mesh(cylGeo, M.neon);
      glow.scale.set(0.72, 0.035, 0.72);
      glow.position.y = 0.06;
      g.add(glow);
    } else if (kind === 'shiftingPlatform') {
      // A levitating crystal stepping tile gently rises and falls.
      height = 0.42;
      const slab = new THREE.Mesh(boxGeo, M.crystal);
      slab.scale.set(width * 0.94, 0.34, 2.35);
      slab.position.y = 0.38;
      slab.castShadow = true;
      slab.receiveShadow = true;
      g.add(slab);
      const inset = new THREE.Mesh(boxGeo, M.neon);
      inset.scale.set(width * 0.72, 0.045, 1.82);
      inset.position.y = 0.57;
      g.add(inset);
      for (const side of [-1, 1]) {
        const rune = new THREE.Mesh(gemGeo, M.gold);
        rune.scale.setScalar(0.16);
        rune.position.set(side * width * 0.32, 0.65, 0);
        g.add(rune);
      }
    } else if (kind === 'meatball') {
      height = 1.4;
      const ball = new THREE.Mesh(eggGeo, M.meatball);
      ball.scale.set(1.05, 0.94, 1.05);
      ball.castShadow = true;
      g.add(ball);
      for (let i = 0; i < 4; i++) {
        const crumb = new THREE.Mesh(gemGeo, M.parmesan);
        const angle = (i / 4) * Math.PI * 2;
        crumb.scale.setScalar(0.13);
        crumb.position.set(Math.cos(angle) * 0.28, 0.25 + (i % 2) * 0.16, Math.sin(angle) * 0.28);
        g.add(crumb);
      }
    } else if (kind === 'tree') {
      height = 2.8;
      const trunk = new THREE.Mesh(cylGeo, M.trunk);
      trunk.scale.set(0.52, 1.75, 0.52);
      trunk.position.y = 0.86;
      trunk.castShadow = true;
      g.add(trunk);
      for (let i = 0; i < 4; i++) {
        const crown = new THREE.Mesh(foliageGeo, i % 2 ? M.leaf : M.leafDark);
        crown.scale.set(0.9 + (i % 2) * 0.2, 0.82, 0.9 + (i % 2) * 0.2);
        crown.position.set((i % 2 ? -1 : 1) * 0.34, 1.75 + (i > 1 ? 0.42 : 0), (i % 3 - 1) * 0.18);
        crown.castShadow = true;
        g.add(crown);
      }
    } else if (
      ['bounceWater', 'bounceIce', 'bounceCrystal', 'bounceCloud', 'bounceMushroom', 'bounceGumdrop', 'bounceGumball', 'bounceLollipop', 'bounceAlienGummy',
        'bounceSand', 'bounceVent', 'bounceRune', 'bouncePortal', 'bounceRainbowPad'].includes(kind)
    ) {
      const icy = kind === 'bounceIce';
      height = 0.12;
      const padMaterial = {
        bounceWater: this.biome.id === 'candy'
          ? M.chocolateWater
          : this.biome.id === 'radioactive'
            ? M.toxicWater
            : M.water,
        bounceGumdrop: M.gumdrop,
        bounceRainbowPad: M.candyCloud,
        bounceGumball: M.gumball,
        bounceLollipop: M.candy,
        bounceAlienGummy: M.alienBlue,
        bounceIce: M.iceWater,
        bounceCrystal: M.crystal,
        bounceCloud: M.cloud,
        bounceMushroom: M.mushroom,
        bounceSand: M.sand,
        bounceVent: M.magma,
        bounceRune: M.goldStone,
        bouncePortal: M.cosmic,
      }[kind];
      const pad = new THREE.Mesh(boxGeo, padMaterial);
      pad.scale.set(width, 0.08, 2.8);
      pad.position.y = 0.05;
      g.add(pad);
      if (icy) {
        for (const side of [-1, 1]) {
          const shard = new THREE.Mesh(coneGeo, M.crystal);
          shard.scale.set(0.2, 0.6, 0.2);
          shard.position.set(side * (width * 0.35), 0.28, 0);
          shard.rotation.z = Math.PI;
          g.add(shard);
        }
      } else if (kind === 'bounceWater') {
        for (let i = 0; i < 3; i++) {
          const ripple = new THREE.Mesh(boxGeo, M.foam);
          ripple.scale.set(width * (0.36 + i * 0.12), 0.025, 0.12);
          ripple.position.set(0, 0.11 + i * 0.005, (i - 1) * 0.72);
          g.add(ripple);
        }
      } else if (kind === 'bounceCrystal') {
        for (let i = 0; i < 3; i++) {
          const shard = new THREE.Mesh(gemGeo, i === 1 ? M.crystal : M.neon);
          shard.scale.set(0.35, 0.72 + (i === 1 ? 0.45 : 0), 0.35);
          shard.position.set((i - 1) * width * 0.28, 0.38, 0);
          g.add(shard);
        }
      } else if (kind === 'bounceCloud') {
        for (let i = 0; i < 4; i++) {
          const puff = new THREE.Mesh(foliageGeo, M.cloud);
          puff.scale.set(0.5, 0.22, 0.45);
          puff.position.set((i - 1.5) * width * 0.23, 0.19, (i % 2) * 0.35 - 0.17);
          g.add(puff);
        }
      } else if (kind === 'bounceMushroom') {
        const stem = new THREE.Mesh(cylGeo, M.mushroomStem);
        stem.scale.set(0.48, 0.46, 0.48);
        stem.position.y = 0.3;
        g.add(stem);
        const cap = new THREE.Mesh(foliageGeo, M.mushroom);
        cap.scale.set(1.05, 0.28, 1.0);
        cap.position.y = 0.56;
        g.add(cap);
      } else if (kind === 'bounceGumdrop') {
        const gumdrop = new THREE.Mesh(coneGeo, M.gumdrop);
        gumdrop.scale.set(0.82, 0.92, 0.82);
        gumdrop.position.y = 0.48;
        g.add(gumdrop);
        for (let i = 0; i < 5; i++) {
          const bead = new THREE.Mesh(gemGeo, i % 2 ? M.gold : M.candyCream);
          const angle = (i / 5) * Math.PI * 2;
          bead.scale.setScalar(0.12);
          bead.position.set(Math.cos(angle) * 0.36, 0.6 + (i % 2) * 0.16, Math.sin(angle) * 0.36);
          g.add(bead);
        }
      } else if (kind === 'bounceRainbowPad') {
        // A flat rainbow pad: a soft disc with three glowing bands and beads.
        const disc = new THREE.Mesh(cylGeo, M.candyCream);
        disc.scale.set(0.95, 0.16, 0.95);
        disc.position.y = 0.14;
        disc.castShadow = true;
        g.add(disc);
        const bands = [M.candy, M.gold, M.crystal, M.cotton];
        for (let i = 0; i < bands.length; i += 1) {
          const ring = new THREE.Mesh(ringGeo, bands[i]);
          ring.scale.setScalar(0.86 - i * 0.17);
          ring.rotation.x = Math.PI / 2;
          ring.position.y = 0.24 + i * 0.012;
          g.add(ring);
        }
        const core = new THREE.Mesh(icoGeo, M.candyCloud);
        core.scale.set(0.2, 0.12, 0.2);
        core.position.y = 0.3;
        g.add(core);
        for (let i = 0; i < 6; i += 1) {
          const bead = new THREE.Mesh(gemGeo, i % 2 ? M.gold : M.crystal);
          const angle = (i / 6) * Math.PI * 2;
          bead.scale.setScalar(0.11);
          bead.position.set(Math.cos(angle) * 0.86, 0.28, Math.sin(angle) * 0.86);
          g.add(bead);
        }
      } else if (kind === 'bounceGumball') {
        for (let i = 0; i < 5; i++) {
          const ball = new THREE.Mesh(eggGeo, [M.gumball, M.gumdrop, M.candy, M.crystal, M.caramel][i]);
          const angle = (i / 5) * Math.PI * 2;
          ball.scale.set(0.34, 0.34, 0.34);
          ball.position.set(Math.cos(angle) * width * 0.32, 0.27, Math.sin(angle) * 0.25);
          g.add(ball);
        }
      } else if (kind === 'bounceLollipop') {
        const stick = new THREE.Mesh(cylGeo, M.candyCream);
        stick.scale.set(0.16, 0.85, 0.16);
        stick.position.set(0, 0.44, -0.28);
        stick.rotation.z = -0.3;
        g.add(stick);
        const candyHead = new THREE.Mesh(ringGeo, M.candy);
        candyHead.scale.set(0.62, 0.62, 0.36);
        candyHead.position.set(0, 0.78, 0.06);
        g.add(candyHead);
        const center = new THREE.Mesh(eggGeo, M.candyCream);
        center.scale.set(0.25, 0.25, 0.25);
        center.position.set(0, 0.78, 0.12);
        g.add(center);
      } else if (kind === 'bounceAlienGummy') {
        const body = new THREE.Mesh(eggGeo, M.alienGreen);
        body.scale.set(0.52, 0.7, 0.42);
        body.position.set(0, 0.75, 0);
        g.add(body);
        const head = new THREE.Mesh(eggGeo, M.alienBlue);
        head.scale.set(0.42, 0.4, 0.38);
        head.position.set(0, 1.38, 0);
        g.add(head);
        for (const side of [-1, 1]) {
          const eye = new THREE.Mesh(lampGeo, M.alienPurple);
          eye.scale.set(0.12, 0.17, 0.1);
          eye.position.set(side * 0.15, 1.42, 0.34);
          g.add(eye);
          const antenna = new THREE.Mesh(cylGeo, M.alienGreen);
          antenna.scale.set(0.045, 0.38, 0.045);
          antenna.position.set(side * 0.17, 1.78, 0);
          antenna.rotation.z = side * -0.22;
          g.add(antenna);
          const tip = new THREE.Mesh(lampGeo, M.alienPurple);
          tip.scale.setScalar(0.12);
          tip.position.set(side * 0.21, 1.98, 0);
          g.add(tip);
        }
      } else if (kind === 'bounceSand') {
        pad.rotation.x = -0.16;
        for (const side of [-1, 1]) {
          const stone = new THREE.Mesh(icoGeo, M.goldStone);
          stone.scale.set(0.34, 0.24, 0.32);
          stone.position.set(side * width * 0.34, 0.16, 0);
          g.add(stone);
        }
      } else if (kind === 'bounceVent') {
        const flame = new THREE.Mesh(coneGeo, M.flame);
        flame.scale.set(0.58, 0.9, 0.58);
        flame.position.y = 0.52;
        g.add(flame);
      } else if (kind === 'bounceRune') {
        const ring = new THREE.Mesh(ringGeo, M.rim);
        ring.rotation.x = Math.PI / 2;
        ring.scale.setScalar(1.15);
        ring.position.y = 0.15;
        g.add(ring);
      } else if (kind === 'bouncePortal') {
        const portal = new THREE.Mesh(ringGeo, M.neon);
        portal.scale.set(0.82, 1.08, 0.2);
        portal.position.set(0, 0.85, 0);
        g.add(portal);
      }
      // A gold landing rim and corner studs, so a bounce pad is easy to pick
      // out from the other track props at speed.
      if (kind !== 'bouncePortal') {
        const halo = new THREE.Mesh(ringGeo, M.gold);
        halo.rotation.x = Math.PI / 2;
        halo.scale.set(width * 0.86, 2.45, 0.8);
        halo.position.y = 0.14;
        g.add(halo);
        for (const side of [-1, 1]) {
          for (const front of [-1, 1]) {
            const stud = new THREE.Mesh(gemGeo, M.candyCream);
            stud.scale.set(0.26, 0.3, 0.26);
            stud.position.set(side * width * 0.4, 0.24, front * 1.22);
            g.add(stud);
          }
        }
      }
    } else if (kind === 'branch') {
      height = 0.4;
      const span = TRACK_HALF * 2 + 0.7;
      const log = new THREE.Mesh(cylGeo, M.trunk);
      log.scale.set(0.42, span, 0.42);
      log.rotation.z = Math.PI / 2;
      log.position.y = 1.32;
      log.castShadow = true;
      g.add(log);
      for (let i = 0; i < 7; i++) {
        const vine = new THREE.Mesh(coneGeo, i % 2 ? M.leaf : M.leafDark);
        vine.scale.set(0.22, rand(0.65, 1.15), 0.22);
        vine.position.set(-span * 0.42 + i * span * 0.14, 1.08, rand(-0.15, 0.15));
        vine.rotation.x = Math.PI;
        g.add(vine);
      }
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(cylGeo, M.woodDark);
        post.scale.set(0.23, 1.5, 0.23);
        post.position.set(side * (span / 2 - 0.18), 0.75, 0);
        g.add(post);
      }
    } else if (kind === 'bridge') {
      // A covered bridge you run through: open-sided timber walls, a roof over
      // the lane and arches at both mouths. It no longer blocks the track.
      height = 4.2;
      const candyBiome = ['candy', 'donut', 'chocolate', 'lollipop', 'gummy'].includes(this.biome.id);
      const beamMaterial = candyBiome
        ? this.biome.id === 'chocolate' ? M.chocolate : this.biome.id === 'gummy' ? M.gummy : M.caramel
        : M.trunk;
      const trimMaterial = candyBiome ? M.candy : M.woodDark;
      const postMaterial = candyBiome ? M.candyCream : M.woodDark;
      const wallX = TRACK_HALF + 0.14;
      const halfLen = 5.4;
      const roofBottom = 3.95;
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(boxGeo, trimMaterial);
        rail.scale.set(0.2, 0.95, halfLen * 2);
        rail.position.set(side * wallX, 0.475, 0);
        g.add(rail);
        const topBeam = new THREE.Mesh(boxGeo, beamMaterial);
        topBeam.scale.set(0.18, 0.18, halfLen * 2);
        topBeam.position.set(side * wallX, 2.6, 0);
        g.add(topBeam);
        for (const z of [-halfLen + 0.3, 0, halfLen - 0.3]) {
          if (candyBiome) {
            // Candy-cane columns: the hooks curl in over the roof so the whole
            // bridge frame reads as striped canes, not timber.
            const [stripe, base] = this.caneColours();
            const cane = new THREE.Mesh(candyCaneGeometry(stripe, base), candyCaneMaterial);
            cane.scale.setScalar((roofBottom + 1.6) / CANE_HEIGHT);
            cane.position.set(side * wallX, 0, z);
            cane.rotation.y = side === 1 ? Math.PI : 0;
            cane.castShadow = true;
            g.add(cane);
            continue;
          }
          const post = new THREE.Mesh(cylGeo, postMaterial);
          post.scale.set(0.24, roofBottom, 0.24);
          post.position.set(side * wallX, roofBottom / 2, z);
          post.castShadow = true;
          g.add(post);
        }
      }
      const roof = new THREE.Mesh(boxGeo, beamMaterial);
      roof.scale.set(wallX * 2 + 1.0, 0.26, halfLen * 2 + 0.8);
      roof.position.y = roofBottom;
      roof.castShadow = true;
      g.add(roof);
      for (let z = -halfLen + 1.2; z < halfLen; z += 2.4) {
        const brace = new THREE.Mesh(boxGeo, trimMaterial);
        brace.scale.set(wallX * 2, 0.12, 0.2);
        brace.position.set(0, roofBottom - 0.16, z);
        g.add(brace);
      }
      for (const z of [-halfLen, halfLen]) {
        const arch = new THREE.Mesh(boxGeo, trimMaterial);
        arch.scale.set(wallX * 2 + 0.9, 0.45, 0.32);
        arch.position.set(0, roofBottom - 0.1, z);
        g.add(arch);
      }
    } else if (kind === 'chocoBar') {
      // A chocolate bar laid across the lane: hop on and it carries you along.
      height = 0.66;
      const slab = new THREE.Mesh(boxGeo, M.chocolate);
      slab.scale.set(1.5, 0.5, 2.9);
      slab.position.y = 0.28;
      slab.castShadow = true;
      g.add(slab);
      for (let i = -1; i <= 1; i++) {
        const rib = new THREE.Mesh(boxGeo, M.chocolate);
        rib.scale.set(0.42, 0.16, 2.8);
        rib.position.set(i * 0.46, 0.58, 0);
        rib.castShadow = true;
        g.add(rib);
      }
      const seam = new THREE.Mesh(boxGeo, M.caramel);
      seam.scale.set(1.56, 0.06, 0.5);
      seam.position.set(0, 0.54, 0.9);
      g.add(seam);
      rideable = true;
      // It slides off the track when you hop off, like a bounced gumball.
      pushable = true;
      pushRadius = 1.15;
    } else if (kind === 'chocoBall') {
      // A big chocolate ball: it splats and slides you, it never hurts.
      height = 1.65;
      const ball = new THREE.Mesh(eggGeo, M.chocolate);
      ball.scale.set(1.42, 1.3, 1.25);
      ball.position.y = 1.02;
      ball.castShadow = true;
      g.add(ball);
      // Caramel drizzle and chocolate droplets clinging to the surface.
      for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2;
        const drip = new THREE.Mesh(icoGeo, M.caramel);
        drip.scale.set(0.17, 0.3, 0.17);
        drip.position.set(Math.cos(angle) * 0.62, 0.85 + (i % 3) * 0.3, Math.sin(angle) * 0.58);
        g.add(drip);
      }
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), M.candyCream);
      shine.position.set(-0.42, 1.55, 0.66);
      g.add(shine);
      pushable = true;
      pushRadius = 1.1;
    } else if (kind === 'gumball' || kind === 'gumdrop' || kind === 'gummyBear' || kind === 'alienGummy'
      || kind === 'chocolateBlock' || kind === 'lollipopBlock') {
      const roundCandy = kind === 'gumball' || kind === 'gumdrop' || kind === 'gummyBear' || kind === 'alienGummy';
      // Round candy is mostly loose balls sitting on the track: run into one
      // and it gets shoved aside. A few are raised on legs, to duck beneath.
      const raised = roundCandy && Math.random() < 0.3;
      height = kind === 'gumball' ? 2.35 : kind === 'gumdrop' ? 2.75 : 2.85;
      if (kind === 'gumball') {
        const ball = new THREE.Mesh(eggGeo, M.gumball);
        ball.scale.set(1.42, 1.35, 1.25);
        ball.position.y = 1.12;
        ball.castShadow = true;
        g.add(ball);
        const shine = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), M.candyCream);
        shine.position.set(-0.4, 1.7, 0.68);
        g.add(shine);
      } else if (kind === 'gumdrop') {
        const base = new THREE.Mesh(eggGeo, M.gumdrop);
        base.scale.set(1.25, 1.55, 1.15);
        base.position.y = 1.05;
        base.castShadow = true;
        g.add(base);
        for (let i = 0; i < 7; i++) {
          const sugar = new THREE.Mesh(gemGeo, M.candyCream);
          const angle = (i / 7) * Math.PI * 2;
          sugar.scale.setScalar(0.09);
          sugar.position.set(Math.cos(angle) * 0.65, 1.1 + (i % 3) * 0.32, Math.sin(angle) * 0.55);
          g.add(sugar);
        }
      } else if (kind === 'gummyBear' || kind === 'alienGummy') {
        const alien = kind === 'alienGummy';
        const material = alien
          ? M.alienGreen
          : this.biome.id === 'chocolate' ? M.caramel : M.gummyBear;
        // One moulded gummy cast in a single piece: chunky pear body, big round
        // head sunk into the shoulders, round ears, snout with bead eyes, paws
        // held out and stubby feet. Every part overlaps its neighbour so the
        // silhouette reads as one jelly shape instead of floating blobs.
        const body = new THREE.Group();
        const part = (geo, mat, sx, sy, sz, x, y, z) => {
          const mesh = new THREE.Mesh(geo, mat);
          mesh.scale.set(sx, sy, sz);
          mesh.position.set(x, y, z);
          body.add(mesh);
          return mesh;
        };
        const hips = part(eggGeo, material, 1.1, 0.7, 0.74, 0, 0.62, 0);
        hips.castShadow = true;
        part(eggGeo, material, 1.0, 0.64, 0.66, 0, 1.12, 0);
        const head = part(eggGeo, material, 0.92, 0.72, 0.72, 0, 1.58, 0.02);
        head.castShadow = true;
        for (const side of [-1, 1]) {
          part(lampGeo, material, 0.9, 0.9, 0.64, side * 0.38, 1.86, 0);
          part(eggGeo, material, 0.5, 0.42, 0.5, side * 0.27, 0.19, 0.06);
          const paw = part(eggGeo, material, 0.26, 0.46, 0.28, side * 0.5, 1.0, 0.08);
          paw.rotation.z = side * 0.95;
          part(lampGeo, M.statueDark, 0.22, 0.22, 0.2, side * 0.18, 1.66, 0.29);
        }
        part(eggGeo, material, 0.56, 0.38, 0.36, 0, 1.48, 0.26);
        part(lampGeo, M.statueDark, 0.32, 0.26, 0.28, 0, 1.53, 0.4);
        if (alien) {
          for (const side of [-1, 1]) {
            part(lampGeo, M.alienBlue, 0.4, 0.46, 0.18, side * 0.18, 1.66, 0.31);
            const antenna = part(cylGeo, M.alienPurple, 0.09, 0.5, 0.09, side * 0.26, 1.98, 0);
            antenna.rotation.z = side * -0.24;
            part(lampGeo, M.alienBlue, 0.14, 0.14, 0.14, side * 0.31, 2.18, 0);
          }
          part(eggGeo, M.alienPurple, 0.5, 0.44, 0.14, 0, 0.8, 0.26);
        } else {
          // glossy jelly highlight on the head
          part(lampGeo, M.candyCream, 0.2, 0.26, 0.1, -0.24, 1.7, 0.24);
        }
        body.scale.setScalar(2.85 / 2.02); // matches the declared obstacle height
        g.add(body);
      } else {
        const blockMaterial = kind === 'chocolateBlock' ? M.chocolate : M.candy;
        const block = new THREE.Mesh(boxGeo, blockMaterial);
        block.scale.set(Math.min(width, 2.4), 2.35, 1.15);
        block.position.y = 1.18;
        block.castShadow = true;
        g.add(block);
        for (let i = 0; i < 4; i++) {
          const tile = new THREE.Mesh(boxGeo, kind === 'chocolateBlock' ? M.caramel : M.candyCream);
          tile.scale.set(0.42, 0.16, 0.08);
          tile.position.set((i - 1.5) * 0.47, 1.4 + (i % 2) * 0.42, 0.62);
          tile.rotation.z = i % 2 ? 0.2 : -0.2;
          g.add(tile);
        }
      }

      if (roundCandy) {
        if (raised) {
          // Lifted on two legs: slide (or crouch) through the gap beneath.
          const gap = 0.98;
          for (const child of g.children) child.position.y += gap;
          for (const side of [-1, 1]) {
            const leg = new THREE.Mesh(cylGeo, M.candyCream);
            leg.scale.set(0.16, gap, 0.16);
            leg.position.set(side * 0.95, gap / 2, 0);
            g.add(leg);
          }
          passUnder = gap;
          passOver = gap + height;
        } else {
          // Small enough to hop clean over - and light enough to shove aside.
          const scale = 1.25 / height;
          g.scale.setScalar(scale);
          height *= scale;
          passOver = height + 0.02;
          g.updateMatrixWorld(true);
          const ballSize = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
          pushRadius = Math.max(0.45, Math.min(ballSize.x, ballSize.z) * 0.5);
          // Gummy bears are springs, not shoveable props: run into one and it
          // throws you back out the other way. Gumballs bounce and roll, and
          // you can hop on top of one to ride it down the level.
          pushable = kind !== 'gummyBear';
          bounce = kind === 'gummyBear' || kind === 'gumball';
          rideable = kind === 'gumball';
        }
      }
    } else if (kind === 'petal') {
      height = 0.5;
      g.add(this.buildPetalPad());
    } else if (kind === 'caneHurdle') {
      // Candy-cane gate: two striped posts and a bar you hop over.
      height = 1.0;
      const stripeMats = [M.candy, M.candyCream, M.crystal];
      for (const px of [-width / 2 + 0.18, width / 2 - 0.18]) {
        const post = new THREE.Mesh(cylGeo, M.candyCream);
        post.scale.set(0.19, 1.02, 0.19);
        post.position.set(px, 0.51, 0);
        post.castShadow = true;
        g.add(post);
        for (let i = 0; i < 4; i += 1) {
          const band = new THREE.Mesh(cylGeo, stripeMats[i % stripeMats.length]);
          band.scale.set(0.22, 0.11, 0.22);
          band.position.set(px, 0.16 + i * 0.24, 0);
          g.add(band);
        }
        // The crook of a candy cane on top of each post.
        const hook = new THREE.Mesh(caneHookGeo, stripeMats[0]);
        hook.position.set(px, 1.06, 0);
        hook.rotation.y = 0;
        g.add(hook);
      }
      // A round striped bar instead of flat boxes, so it catches the light.
      const bar = new THREE.Mesh(cylGeo, M.candyCream);
      bar.scale.set(0.17, width - 0.1, 0.17);
      bar.rotation.z = Math.PI / 2;
      bar.position.y = 0.7;
      bar.castShadow = true;
      g.add(bar);
      const bands = 8;
      for (let i = 0; i < bands; i += 1) {
        const band = new THREE.Mesh(cylGeo, stripeMats[i % stripeMats.length]);
        band.scale.set(0.2, (width / bands) * 0.62, 0.2);
        band.rotation.z = Math.PI / 2;
        band.position.set(-width / 2 + (i + 0.5) * (width / bands), 0.7, 0);
        g.add(band);
      }
      addDeckShadow(g, width * 0.78, 0.62);
      addCandyGlow(g, this.tex.sparkle, 0xff4f9b, width + 2.0, 2.6, 0.8, 0.85);
    } else if (kind === 'critterSign') {
      // Overhead neon critter highway sign: slide under it or change lane.
      height = 2.3;
      const gap = 1.0;
      const boardW = width - 0.18;
      const boardH = 1.14;
      const boardY = gap + boardH / 2;
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x2b0938, roughness: 0.35 });
      const neonPink = new THREE.MeshStandardMaterial({ color: 0xff2a6d, emissive: 0xff2a6d, emissiveIntensity: 1.05 });
      const neonBlue = new THREE.MeshStandardMaterial({ color: 0x4cc9f0, emissive: 0x4cc9f0, emissiveIntensity: 1.05 });
      for (const side of [-1, 1]) {
        const px = side * (width / 2 - 0.16);
        const post = new THREE.Mesh(cylGeo, M.candyCream);
        post.scale.set(0.15, height, 0.15);
        post.position.set(px, height / 2, 0);
        post.castShadow = true;
        g.add(post);
        for (let i = 0; i < 7; i += 1) {
          const band = new THREE.Mesh(cylGeo, i % 2 ? M.candy : M.candyCream);
          band.scale.set(0.18, height / 9, 0.18);
          band.position.set(px, (i + 0.5) * (height / 8), 0);
          g.add(band);
        }
      }
      const board = new THREE.Mesh(boxGeo, frameMat);
      board.scale.set(boardW, boardH, 0.34);
      board.position.y = boardY;
      board.castShadow = true;
      g.add(board);
      const faceTex = critterBillboardTexture(Math.floor(Math.random() * 4));
      const faceMat = new THREE.MeshStandardMaterial({
        map: faceTex, emissive: '#ffffff', emissiveMap: faceTex, emissiveIntensity: 0.5, roughness: 0.3,
      });
      for (const dir of [1, -1]) {
        const face = new THREE.Mesh(new THREE.PlaneGeometry(boardW - 0.26, boardH - 0.26), faceMat);
        face.position.set(0, boardY, dir * 0.175);
        if (dir < 0) face.rotation.y = Math.PI;
        g.add(face);
      }
      // Neon tubes around the board rim.
      for (const [yy, mat] of [[boardY + boardH / 2 - 0.03, neonPink], [boardY - boardH / 2 + 0.03, neonBlue]]) {
        const tube = new THREE.Mesh(boxGeo, mat);
        tube.scale.set(boardW + 0.06, 0.07, 0.4);
        tube.position.set(0, yy, 0);
        g.add(tube);
      }
      for (const side of [-1, 1]) {
        const tube = new THREE.Mesh(boxGeo, side < 0 ? neonPink : neonBlue);
        tube.scale.set(0.07, boardH, 0.4);
        tube.position.set(side * (boardW / 2 - 0.02), boardY, 0);
        g.add(tube);
      }
      addDeckShadow(g, width * 0.78, 0.6);
      passUnder = gap;
    } else if (kind === 'caneBar') {
      // Overhead candy cane: duck under it or change lane.
      height = 2.3;
      const gap = 1.0;
      const stripeMats = [M.candy, M.candyCream, M.crystal];
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(cylGeo, M.candyCream);
        post.scale.set(0.23, height, 0.23);
        post.position.set(side * (width / 2 - 0.2), height / 2, 0);
        post.castShadow = true;
        g.add(post);
        for (let i = 0; i < 9; i += 1) {
          const band = new THREE.Mesh(cylGeo, stripeMats[i % stripeMats.length]);
          band.scale.set(0.26, (height / 9) * 0.7, 0.26);
          band.position.set(side * (width / 2 - 0.2), (i + 0.5) * (height / 9), 0);
          g.add(band);
        }
        const hook = new THREE.Mesh(caneHookGeo, stripeMats[0]);
        hook.position.set(side * (width / 2 - 0.2), height, 0);
        hook.rotation.y = 0;
        g.add(hook);
      }
      // Round striped cross bar: the line a runner ducks under.
      const bar = new THREE.Mesh(cylGeo, M.candyCream);
      bar.scale.set(0.19, width - 0.1, 0.19);
      bar.rotation.z = Math.PI / 2;
      bar.position.y = gap + 0.22;
      bar.castShadow = true;
      g.add(bar);
      const bands = 8;
      for (let i = 0; i < bands; i += 1) {
        const band = new THREE.Mesh(cylGeo, stripeMats[i % stripeMats.length]);
        band.scale.set(0.22, (width / bands) * 0.62, 0.22);
        band.rotation.z = Math.PI / 2;
        band.position.set(-width / 2 + (i + 0.5) * (width / bands), gap + 0.22, 0);
        g.add(band);
      }
      // A second rail at the top so the gate reads as a frame.
      const topRail = new THREE.Mesh(cylGeo, M.candyCream);
      topRail.scale.set(0.15, width, 0.15);
      topRail.rotation.z = Math.PI / 2;
      topRail.position.y = height - 0.12;
      g.add(topRail);
      addDeckShadow(g, width * 0.78, 0.5);
      addCandyGlow(g, this.tex.sparkle, 0xff69c9, width + 2.2, 3.8, height * 0.55, 0.8);
      passUnder = gap;
      passOver = gap + height;
    } else if (kind === 'chocoTurtle') {
      // A chocolate turtle with a swirl-candy shell: hop over it.
      height = 0.85;
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(0.85, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x6b3a23, roughness: 0.25 })
      );
      shell.scale.set(1.25, 0.9, 1.15);
      shell.position.y = 0.22;
      shell.castShadow = true;
      g.add(shell);
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0x06d6a0, roughness: 0.3 })
      );
      head.position.set(0, 0.42, 0.98);
      g.add(head);
      for (const ex of [-0.12, 0.12]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshStandardMaterial({ color: 0x1f1118 }));
        eye.position.set(ex, 0.5, 1.2);
        g.add(eye);
      }
      for (const [fx, fz] of [[-0.75, 0.55], [0.75, 0.55], [-0.75, -0.55], [0.75, -0.55]]) {
        const foot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshStandardMaterial({ color: 0x06d6a0 }));
        foot.position.set(fx, 0.18, fz);
        g.add(foot);
      }
    } else if (kind === 'gummyBearGuard') {
      // A grumpy gummy bear that fills the lane: switch lanes to get past.
      height = 2.5;
      const bearMat = new THREE.MeshStandardMaterial({ color: ['#8338ec', '#ff9f1c', '#00bbf9'][Math.floor(Math.random() * 3)], roughness: 0.22 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 16), bearMat);
      body.position.y = 1.05;
      body.castShadow = true;
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.78, 16, 16), bearMat);
      head.position.y = 2.25;
      head.castShadow = true;
      g.add(head);
      for (const ez of [-0.6, 0.6]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), bearMat);
        ear.position.set(0, 2.9, ez);
        g.add(ear);
      }
    } else if (kind === 'cottonSheep') {
      // A fluffy cotton-candy sheep: jump over it or switch lanes.
      height = 1.3;
      const wool = new THREE.MeshStandardMaterial({ color: 0xfff0f6, roughness: 0.45 });
      const face = new THREE.MeshStandardMaterial({ color: 0x4a2312, roughness: 0.35 });
      for (const [wx, wy, wz, wr] of [[0, 0.65, 0, 0.62], [-0.45, 0.62, 0.25, 0.45], [0.45, 0.62, 0.25, 0.45], [-0.45, 0.62, -0.35, 0.45], [0.45, 0.62, -0.35, 0.45], [0, 0.92, -0.1, 0.48]]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(wr, 12, 12), wool);
        puff.position.set(wx, wy, wz);
        puff.castShadow = true;
        g.add(puff);
      }
      const sheepHead = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 12), face);
      sheepHead.position.set(0, 0.72, 0.75);
      g.add(sheepHead);
      for (const ex of [-0.36, 0.36]) {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), face);
        ear.position.set(ex, 0.78, 0.72);
        g.add(ear);
      }
      for (const ex of [-0.13, 0.13]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        eye.position.set(ex, 0.8, 0.98);
        g.add(eye);
      }
    } else if (kind === 'candyTaxi') {
      // A jellybean taxi with a glowing cabin: jump over it or switch lanes.
      height = 1.3;
      const body = new THREE.Mesh(
        boxGeo,
        new THREE.MeshStandardMaterial({ color: 0xffbe0b, roughness: 0.2 })
      );
      body.scale.set(1.75, 0.72, 2.9);
      body.position.y = 0.52;
      body.castShadow = true;
      g.add(body);
      const cabin = new THREE.Mesh(
        boxGeo,
        new THREE.MeshStandardMaterial({ color: 0xfff3b0, roughness: 0.15 })
      );
      cabin.scale.set(1.45, 0.48, 1.5);
      cabin.position.set(0, 1.05, -0.1);
      g.add(cabin);
      for (const hx of [-0.55, 0.55]) {
        const headlight = new THREE.Mesh(
          new THREE.SphereGeometry(0.15, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3b0, emissiveIntensity: 1.0 })
        );
        headlight.position.set(hx, 0.55, 1.46);
        g.add(headlight);
      }
      for (const [wx, wz] of [[-0.88, 0.95], [0.88, 0.95], [-0.88, -0.95], [0.88, -0.95]]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.26, 0.26, 0.2, 12),
          new THREE.MeshStandardMaterial({ color: 0x2b0938 })
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.26, wz);
        g.add(wheel);
      }
      // Hop onto the roof and the taxi carries you along the avenue.
      rideable = true;
      pushable = true;
    } else if (kind === 'cloudBlocker') {
      // A puffy cloud with a kawaii face, low enough to jump over.
      height = 1.35;
      const puffs = [
        [0, 0.72, 0, 0.6],
        [-0.48, 0.5, 0.02, 0.44],
        [0.48, 0.5, 0.02, 0.44],
        [-0.22, 1.02, 0, 0.44],
        [0.26, 1, 0, 0.42],
        [0, 0.42, 0.2, 0.5],
      ];
      for (const [px, py, pz, scale] of puffs) {
        const puff = new THREE.Mesh(icoGeo, M.cloud);
        puff.scale.setScalar(scale * 1.6);
        puff.position.set(px * width * 0.5, py, pz);
        puff.castShadow = true;
        g.add(puff);
      }
      // The face sits on the cloud's own surface, so nothing floats in front.
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(icoGeo, M.inkFace);
        eye.scale.set(0.085, 0.16, 0.08);
        eye.position.set(side * 0.17, 0.8, 0.47);
        g.add(eye);
        const cheek = new THREE.Mesh(icoGeo, M.candy);
        cheek.scale.set(0.13, 0.16, 0.06);
        cheek.position.set(side * 0.36, 0.66, 0.33);
        g.add(cheek);
      }
      const smile = new THREE.Mesh(smileGeo, M.inkFace);
      smile.position.set(0, 0.6, 0.55);
      smile.rotation.z = Math.PI;
      g.add(smile);
      addDeckShadow(g, 1.75, 1.1);
      passOver = height + 0.02;
    } else if (kind === 'citrusWheel') {
      // A fat citrus slice standing on its edge: jump it or change lane. The
      // rounded rind, white pith and glow keep it apart from the small coins.
      height = 1.85;
      const fruit = pick([
        { mat: M.citrusOrange, glow: 0xffb04a },
        { mat: M.citrusLime, glow: 0xa8ff86 },
        { mat: M.citrusGrapefruit, glow: 0xff8fa2 },
      ]);
      const shadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      shadow.scale.set(1, 1.4, 1);
      g.add(shadow);
      // The juicy body, thick enough to read from the side as well as the front.
      const body = new THREE.Mesh(cylGeo, fruit.mat);
      body.scale.set(0.9, 0.5, 0.9);
      body.rotation.x = Math.PI / 2;
      body.position.y = 0.95;
      body.castShadow = true;
      g.add(body);
      const rim = new THREE.Mesh(citrusRimGeo, fruit.mat);
      rim.position.set(0, 0.95, 0);
      rim.castShadow = true;
      g.add(rim);
      // White pith disc behind eight fat pie slices, so the fruit colour leads.
      const pith = new THREE.Mesh(cylGeo, M.candyCream);
      pith.scale.set(0.88, 0.44, 0.88);
      pith.rotation.x = Math.PI / 2;
      pith.position.set(0, 0.95, 0.04);
      g.add(pith);
      for (let i = 0; i < 8; i += 1) {
        const seg = new THREE.Mesh(citrusSegGeo, fruit.mat);
        seg.rotation.z = (i / 8) * Math.PI * 2;
        seg.position.set(0, 0.95, 0.26);
        seg.castShadow = true;
        g.add(seg);
      }
      const core = new THREE.Mesh(cylGeo, M.candyCream);
      core.scale.set(0.14, 0.56, 0.14);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, 0.95, 0.5);
      g.add(core);
      // A glossy dab of sugar on the top left.
      const gloss = new THREE.Mesh(icoGeo, M.candyCream);
      gloss.scale.set(0.2, 0.12, 0.06);
      gloss.position.set(-0.42, 1.36, 0.5);
      g.add(gloss);
      addCandyGlow(g, this.tex.sparkle, fruit.glow, 3.6, 3.6, 1.0, 0.8);
    } else if (kind === 'hurdle') {
      height = 0.98;
      for (const px of [-width / 2 + 0.16, width / 2 - 0.16]) {
        const post = new THREE.Mesh(boxGeo, M.woodDark);
        post.scale.set(0.14, 0.95, 0.16);
        post.position.set(px, 0.48, 0);
        g.add(post);
      }
      const bar = new THREE.Mesh(boxGeo, M.wood);
      bar.scale.set(width, 0.32, 0.2);
      bar.position.y = 0.66;
      bar.castShadow = true;
      g.add(bar);
      const stripe = new THREE.Mesh(boxGeo, M.rim);
      stripe.scale.set(width - 0.1, 0.09, 0.22);
      stripe.position.y = 0.66;
      g.add(stripe);
    } else if (kind === 'block' && (this.biome.id === 'candy' || this.biome.id === 'farland')) {
      height = 2.1;
      const capMaterial = this.biome.id === 'candy' ? M.cotton : M.mushroom;
      for (let i = 0; i < 4; i++) {
        const tuft = new THREE.Mesh(icoGeo, capMaterial);
        tuft.scale.set(0.75, 0.62, 0.65);
        tuft.position.set((i - 1.5) * 0.42, 0.82 + (i % 2) * 0.22, 0);
        tuft.castShadow = true;
        g.add(tuft);
      }
      if (this.biome.id === 'farland') {
        const stem = new THREE.Mesh(cylGeo, M.mushroomStem);
        stem.scale.set(0.3, 0.7, 0.3);
        stem.position.y = 0.35;
        g.add(stem);
      }
    } else if (kind === 'block' && this.biome.id === 'skycity') {
      // Sky City wafer block: a chocolate wafer cube with a pink icing cap.
      height = 2.05;
      const bodyW = Math.min(width, 1.85);
      const body = new THREE.Mesh(boxGeo, M.chocolate);
      body.scale.set(bodyW, 1.55, 0.95);
      body.position.y = 0.78;
      body.castShadow = true;
      g.add(body);
      for (const dir of [1, -1]) {
        for (let i = 0; i < 3; i += 1) {
          const hLine = new THREE.Mesh(boxGeo, M.caramel);
          hLine.scale.set(bodyW + 0.02, 0.05, 0.04);
          hLine.position.set(0, 0.35 + i * 0.42, dir * 0.49);
          g.add(hLine);
        }
        for (let i = 0; i < 4; i += 1) {
          const vLine = new THREE.Mesh(boxGeo, M.caramel);
          vLine.scale.set(0.05, 1.55, 0.04);
          vLine.position.set(-0.66 + i * 0.44, 0.78, dir * 0.49);
          g.add(vLine);
        }
      }
      const cap = new THREE.Mesh(boxGeo, M.candy);
      cap.scale.set(bodyW + 0.08, 0.34, 1.03);
      cap.position.y = 1.72;
      cap.castShadow = true;
      g.add(cap);
      for (let i = 0; i < 4; i += 1) {
        const drip = new THREE.Mesh(icoGeo, M.candy);
        drip.scale.set(0.16, 0.22 + (i % 2) * 0.12, 0.12);
        drip.position.set(-0.62 + i * 0.42, 1.5, 0.5);
        g.add(drip);
      }
      const cream = new THREE.Mesh(icoGeo, M.candyCream);
      cream.scale.set(0.36, 0.22, 0.36);
      cream.position.y = 1.96;
      g.add(cream);
      addDeckShadow(g, width * 0.78, 0.6);
    } else if (kind === 'jawbreaker') {
      // A rolling blue-swirl jawbreaker: jump over it or change lane.
      height = 1.2;
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 20, 16),
        new THREE.MeshStandardMaterial({ map: skySwirlTexture(), roughness: 0.18, metalness: 0.04 })
      );
      ball.position.y = 0.62;
      ball.castShadow = true;
      g.add(ball);
      addDeckShadow(g, width * 0.78, 0.55);
      addCandyGlow(g, this.tex.sparkle, 0x4cc9f0, 2.8, 2.4, 0.8, 0.8);
    } else if (kind === 'block') {
      height = 2.05;
      const body = new THREE.Mesh(boxGeo, M.statue);
      body.scale.set(Math.min(width, 1.85), 1.75, 0.85);
      body.position.y = 0.87;
      body.castShadow = true;
      g.add(body);
      const head = new THREE.Mesh(icoGeo, M.statue);
      head.scale.set(1.15, 1.05, 1.05);
      head.position.y = 1.95;
      g.add(head);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(boxGeo, M.rune);
        eye.scale.set(0.18, 0.1, 0.08);
        eye.position.set(side * 0.26, 2, 0.47);
        g.add(eye);
      }
      const plinth = new THREE.Mesh(boxGeo, M.statueDark);
      plinth.scale.set(Math.min(width, 1.95) + 0.15, 0.2, 1);
      plinth.position.y = 0.1;
      g.add(plinth);
    } else if (kind === 'donutArch') {
      // A glazed donut arch across the lane: hop over it or change lane.
      height = 1.25;
      const half = Math.min(width, 2.6) / 2;
      const arch = new THREE.Mesh(donutArchGeo, M.caramel);
      arch.scale.set(half, half, 0.9);
      arch.position.set(0, 0, 0);
      arch.castShadow = true;
      g.add(arch);
      // Pink icing along the top of the ring, with sprinkles.
      const icing = new THREE.Mesh(donutArchGeo, M.candy);
      icing.scale.set(half * 0.98, half * 0.98, 1.02);
      icing.position.set(0, 0, 0.05);
      g.add(icing);
      for (let i = 0; i < 9; i += 1) {
        const a = (i / 8) * Math.PI;
        const sprinkle = new THREE.Mesh(boxGeo, [M.gumball, M.candyCream, M.crystal][i % 3]);
        sprinkle.scale.set(0.12, 0.05, 0.05);
        sprinkle.position.set(Math.cos(a) * half * 0.98, Math.sin(a) * half * 0.98, 0.42);
        sprinkle.rotation.z = a + Math.PI / 2;
        g.add(sprinkle);
      }
      addDeckShadow(g, width * 0.7, 0.5);
    } else if (kind === 'peppermint') {
      // A peppermint disc on its edge: jump it or change lane.
      height = 1.85;
      const disc = new THREE.Mesh(peppermintGeo, M.candyCream);
      disc.scale.set(0.9, 1.0, 1.0);
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 0.95;
      disc.castShadow = true;
      g.add(disc);
      // Alternate red swirls on each face, so it reads as a striped mint.
      for (let i = 0; i < 8; i += 1) {
        const stripe = new THREE.Mesh(peppermintGeo, i % 2 ? M.candy : M.candyCream);
        stripe.scale.set(0.9, 0.9 / 8, 1.0);
        stripe.rotation.x = Math.PI / 2;
        stripe.rotation.z = (i / 8) * Math.PI;
        stripe.position.set(0, 0.95, 0.07);
        g.add(stripe);
      }
      addDeckShadow(g, 1.5, 0.5);
      addCandyGlow(g, this.tex.sparkle, 0xff6fb4, 3.2, 3.2, 1.0, 0.8);
    } else if (kind === 'pit') {
      height = 0;
      // The Candy Cane Forest's pits are molten lava, not empty holes.
      const molten = this.biome.id === 'caneforest';
      const hole = new THREE.Mesh(boxGeo, molten ? M.lava : M.pit);
      hole.scale.set(width, 0.16, 2.8);
      hole.position.y = -0.06;
      if (molten) hole.name = 'molten';
      g.add(hole);
      for (const side of [-1, 1]) {
        const rim = new THREE.Mesh(boxGeo, molten ? M.candyCream : M.pitRim);
        rim.scale.set(width, 0.2, 0.22);
        rim.position.set(0, 0.04, side * 1.4);
        g.add(rim);
      }
      for (let i = 0; i < 4; i++) {
        const spark = new THREE.Mesh(coneGeo, molten ? M.lava : M.crystal);
        spark.scale.set(0.16, 0.6, 0.16);
        spark.position.set(rand(-width / 2 + 0.4, width / 2 - 0.4), 0.3, rand(-1.1, 1.1));
        spark.rotation.x = Math.PI;
        if (molten) spark.name = 'molten';
        g.add(spark);
      }
    } else if (kind === 'fire') {
      height = 1.05;
      for (let i = 0; i < 3; i++) {
        const flame = new THREE.Mesh(coneGeo, M.fire);
        flame.scale.set(0.34, rand(0.9, 1.35), 0.34);
        flame.position.set((i - 1) * (width / 3), 0.55, 0);
        g.add(flame);
        const core = new THREE.Mesh(coneGeo, M.flame);
        core.scale.set(0.19, 0.75, 0.19);
        core.position.set((i - 1) * (width / 3), 0.5, 0);
        g.add(core);
      }
      const grate = new THREE.Mesh(boxGeo, M.statueDark);
      grate.scale.set(width, 0.18, 0.5);
      grate.position.y = 0.09;
      g.add(grate);
    } else if (kind === 'spikes') {
      height = 1.0;
      for (let i = 0; i < 4; i++) {
        const spike = new THREE.Mesh(coneGeo, M.spike);
        spike.scale.set(0.22, rand(0.85, 1.15), 0.22);
        spike.position.set(-width / 2 + 0.28 + (i * (width - 0.56)) / 3, 0.5, rand(-0.18, 0.18));
        g.add(spike);
      }
      const basePlate = new THREE.Mesh(boxGeo, M.statueDark);
      basePlate.scale.set(width, 0.14, 0.8);
      basePlate.position.y = 0.07;
      g.add(basePlate);
    } else {
      // A rolling ball, made of whatever this realm is made of: gumballs and
      // cocoa on the sweet maps, soggy water balls in the sea, mossy grass
      // balls, snowballs, magma rocks, star-orbs and plain stone elsewhere.
      height = 2.0;
      const ballMat = {
        candy: M.gumball,
        donut: M.gumdrop,
        gummy: M.alienBlue,
        lollipop: M.candy,
        cake: M.candyCream,
        chocolate: M.chocolate,
        chocolatelava: M.chocolateWater,
        frost: M.snow,
        glacier: M.iceWater,
        mint: M.candyCream,
        volcano: M.magma,
        obsidian: M.magma,
        galaxy: M.cosmic,
        celestial: M.cosmic,
        luckygalaxy: M.cosmic,
        starlit: M.cosmic,
        nebula: M.cosmic,
        ocean: M.water,
        coral: M.water,
        biolum: M.water,
        mangrove: M.water,
        geyser: M.water,
        desert: M.sand,
        palmie: M.leafDark,
        bamboo: M.leafDark,
        savanna: M.leafDark,
        tropical: M.leafDark,
      }[this.biome.id] || M.boulder;
      const ball = new THREE.Mesh(icoGeo, ballMat);
      ball.scale.setScalar(1.75);
      ball.position.y = 0.88;
      ball.castShadow = true;
      g.add(ball);
      const squishy = ballMat === M.water || ballMat === M.iceWater;
      if (squishy) {
        // A soft water ball, not a rock: a wet drip ring round its foot.
        const pool = new THREE.Mesh(cylGeo, M.foam);
        pool.scale.set(1.3, 0.03, 1.3);
        pool.position.y = 0.04;
        g.add(pool);
      } else if (ballMat === M.leafDark) {
        for (let i = 0; i < 5; i++) {
          const tuft = new THREE.Mesh(coneGeo, i % 2 ? M.leaf : M.leafDark);
          tuft.scale.set(0.16, rand(0.3, 0.55), 0.16);
          tuft.position.set(rand(-0.7, 0.7), 1.2 + rand(-0.2, 0.3), rand(-0.7, 0.7));
          tuft.rotation.z = rand(-0.4, 0.4);
          g.add(tuft);
        }
      } else {
        for (let i = 0; i < 3; i++) {
          const crack = new THREE.Mesh(boxGeo, M.seam);
          crack.scale.set(0.5, 0.06, 0.06);
          crack.position.set(rand(-0.4, 0.4), 0.9 + i * 0.32, 0.1);
          g.add(crack);
        }
      }
      squishFlag = squishy;
    }

    // Rocks are rounded enough to kick off, so every realm has something to
    // bounce from even where it has no dedicated bounce prop.
    if (kind === 'boulder') bounce = true;

    const pos = this.pointAt(s, lane ?? 0, 0);
    g.position.set(pos.x, this.groundHeight(s, (lane ?? 0) * LANE_W), pos.z);
    g.rotation.y = -this.frameAt(s).yaw;
    this.root.add(g);
    const obstacle = {
      kind, s, lane, width, height, passOver, passUnder, squish: squishFlag,
      pushable, bounce, rideable, pushRadius, pushLat: 0, pushVel: 0, pushCd: 0, roll: 0,
      baseX: pos.x, baseZ: pos.z,
      mesh: g, cleared: false, spin: 0, dropY: 8,
      rotor: g.userData.spinnerRotor || null,
    };
    this.obstacles.push(obstacle);
    return obstacle;
  }

  /**
   * A launcher on the deck: the candy cannon, the catapult or the bungee pole.
   * Run into it and it fires you into the air.
   */
  addLauncher(kind, s, lane = 0, setPiece = null) {
    const frame = this.frameAt(s);
    const group = new THREE.Group();
    // A rainbow brick wall skin on the launcher bodies. Each part gets its own
    // copy of the picture, repeated in proportion to that part, so the bricks
    // keep their shape instead of stretching along the barrel or post.
    const wallTex = this.tex && this.tex.launcherWall;
    const wall = (fallback, key, around, height) => {
      if (!wallTex) return fallback;
      if (!this._wallMats) this._wallMats = new Map();
      const hit = this._wallMats.get(key);
      if (hit) return hit;
      const tex = wallTex.clone();
      tex.needsUpdate = true;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      const img = tex.image;
      const aspect = img && img.height ? img.width / img.height : 0.68;
      // One tile of the picture is about TILE metres wide on every part; the
      // height then follows from the picture's own proportions.
      const TILE = 0.9;
      const u = Math.max(1, Math.round(around / (TILE * aspect)));
      const v = Math.max(0.1, (height * aspect * u) / around);
      tex.repeat.set(u, v);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.76,
        metalness: 0.04,
      });
      this._wallMats.set(key, mat);
      return mat;
    };
    if (kind === 'catapult') {
      // Candy-land catapult: wafer base with icing, striped candy-cane frame,
      // a waffle throwing arm and a big frosting basket.
      const base = new THREE.Mesh(boxGeo, M.wood);
      base.scale.set(3.5, 0.26, 2.1);
      base.position.y = 0.2;
      base.castShadow = true;
      group.add(base);
      const icing = new THREE.Mesh(boxGeo, M.candyCream);
      icing.scale.set(3.72, 0.16, 2.32);
      icing.position.y = 0.36;
      group.add(icing);
      for (const side of [-1, 1]) {
        // Candy-striped A-frame legs.
        for (let i = 0; i < 5; i += 1) {
          const seg = new THREE.Mesh(cylGeo, i % 2 ? M.candyCream : M.candy);
          seg.scale.set(0.36, 0.54, 0.36);
          seg.position.set(side * (1.0 + i * 0.07), 0.68 + i * 0.52, 0);
          seg.rotation.z = side * 0.18;
          seg.castShadow = i === 0;
          group.add(seg);
        }
        const cap = new THREE.Mesh(icoGeo, M.gold);
        cap.scale.set(0.34, 0.34, 0.34);
        cap.position.set(side * 1.3, 3.25, 0);
        group.add(cap);
        // Frosting drops on the base corners.
        const sweet = new THREE.Mesh(icoGeo, side > 0 ? M.gumdrop : M.candyCream);
        sweet.scale.set(0.3, 0.3, 0.3);
        sweet.position.set(side * 1.55, 0.55, 0.78);
        group.add(sweet);
      }
      // Waffle arm with a gold band and a star tip.
      const arm = new THREE.Mesh(boxGeo, M.woodDark);
      arm.scale.set(3.3, 0.32, 0.5);
      arm.position.set(0.55, 2.85, 0);
      arm.rotation.z = 0.34;
      arm.castShadow = true;
      group.add(arm);
      const armBand = new THREE.Mesh(ringGeo, M.gold);
      armBand.scale.set(0.8, 0.56, 0.55);
      armBand.position.set(1.5, 3.6, 0);
      armBand.rotation.z = 0.34;
      group.add(armBand);
      // Frosting basket with gumdrop sweets.
      const basket = new THREE.Mesh(icoGeo, M.candy);
      basket.scale.set(1.25, 0.86, 1.1);
      basket.position.set(1.95, 3.35, 0);
      basket.castShadow = true;
      group.add(basket);
      const rim = new THREE.Mesh(ringGeo, M.candyCream);
      rim.scale.set(1.55, 1.35, 0.9);
      rim.position.set(1.95, 3.62, 0.05);
      rim.rotation.x = Math.PI / 2;
      group.add(rim);
      for (const [dx, col] of [[-0.35, M.gumdrop], [0.05, M.gold], [0.42, M.crystal]]) {
        const sweet = new THREE.Mesh(icoGeo, col);
        sweet.scale.set(0.42, 0.42, 0.42);
        sweet.position.set(1.95 + dx, 3.9, 0.12);
        group.add(sweet);
      }
    } else if (kind === 'bungee') {
      // The tall one: a giant candy-cane pole with a lollipop swirl on top and
      // a fat pink spring loop hanging in front, so it reads from far back.
      const poleBase = new THREE.Mesh(cylGeo, M.candyCream);
      poleBase.scale.set(0.72, 0.5, 0.72);
      poleBase.position.set(0, 0.45, 0.75);
      group.add(poleBase);
      const pole = new THREE.Mesh(cylGeo, M.candy);
      pole.scale.set(0.28, 5.4, 0.28);
      pole.position.set(0, 2.9, 0.75);
      pole.castShadow = true;
      group.add(pole);
      // Candy stripes up the mast.
      for (let i = 0; i < 9; i += 1) {
        const hoop = new THREE.Mesh(ringGeo, i % 2 ? M.candyCream : M.gold);
        hoop.scale.set(0.68, 0.68, 0.34);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.set(0, 0.9 + i * 0.56, 0.75);
        group.add(hoop);
      }
      // Lollipop swirl at the top.
      const lolli = new THREE.Mesh(ringGeo, M.candyCream);
      lolli.scale.set(1.55, 1.55, 0.5);
      lolli.position.set(0, 6.1, 0.75);
      group.add(lolli);
      const swirl = new THREE.Mesh(ringGeo, M.gold);
      swirl.scale.set(0.92, 0.92, 0.42);
      swirl.position.set(0, 6.1, 0.82);
      group.add(swirl);
      // Fat pink spring loop with cream coils.
      const band = new THREE.Mesh(ringGeo, M.candy);
      band.scale.set(1.9, 2.6, 1.15);
      band.position.set(0, 2.55, 0.35);
      band.rotation.x = Math.PI / 2;
      group.add(band);
      for (const up of [1.55, 2.45, 3.35]) {
        const coil = new THREE.Mesh(ringGeo, M.candyCream);
        coil.scale.set(1.86, 2.54, 0.34);
        coil.position.set(0, up, 0.38);
        coil.rotation.x = Math.PI / 2;
        group.add(coil);
      }
      // Wafer launch pad with frosting rim, sprinkles and stars.
      const padBase = new THREE.Mesh(cylGeo, M.woodDark);
      padBase.scale.set(1.9, 0.2, 1.9);
      padBase.position.y = 0.12;
      padBase.castShadow = true;
      group.add(padBase);
      const pad = new THREE.Mesh(ringGeo, M.candyCream);
      pad.scale.set(3.4, 3.4, 0.95);
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.24;
      group.add(pad);
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const bead = new THREE.Mesh(gemGeo, i % 2 ? M.gold : M.candy);
        bead.scale.set(0.32, 0.32, 0.32);
        bead.position.set(Math.cos(a) * 1.28, 0.42, Math.sin(a) * 1.28);
        group.add(bead);
      }
    } else {
      // The fat one: a wide candy barrel with a gold mouth, low and stubby.
      const base = new THREE.Mesh(cylGeo, wall(M.candy, 'cannon-base', 7.85, 0.4));
      base.scale.set(1.25, 0.4, 1.25);
      base.position.y = 0.22;
      base.castShadow = true;
      group.add(base);
      const barrel = new THREE.Mesh(cylGeo, wall(M.candyCream, 'cannon-barrel', 5.97, 2.5));
      barrel.scale.set(0.95, 2.5, 0.95);
      barrel.rotation.x = -Math.PI / 2.55;
      barrel.position.set(0, 1.3, 0.26);
      barrel.castShadow = true;
      group.add(barrel);
      const rim = new THREE.Mesh(ringGeo, M.gold);
      rim.scale.set(1.08, 1.08, 0.34);
      rim.rotation.x = -Math.PI / 2.55;
      rim.position.set(0, 2.24, -0.7);
      group.add(rim);
      // A gold band at the barrel's waist, so the cannon reads from behind.
      const band2 = new THREE.Mesh(ringGeo, M.gold);
      band2.scale.set(1.22, 1.22, 0.34);
      band2.rotation.x = -Math.PI / 2.55;
      band2.position.set(0, 1.05, 0.05);
      group.add(band2);
      // Two gold candy wheels, so the cannon reads as a real launcher.
      for (const side of [-1, 1]) {
        const wheel = new THREE.Mesh(ringGeo, M.gold);
        wheel.scale.set(0.72, 0.72, 0.34);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(side * 1.1, 0.56, 0.2);
        group.add(wheel);
        const hub = new THREE.Mesh(icoGeo, M.candy);
        hub.scale.set(0.42, 0.42, 0.42);
        hub.position.set(side * 1.14, 0.56, 0.2);
        group.add(hub);
      }
      // A gold star on the muzzle, so the mouth is clear from the track.
      const star = new THREE.Mesh(gemGeo, M.gold);
      star.scale.set(0.32, 0.4, 0.32);
      star.position.set(0, 2.62, -0.86);
      group.add(star);
    }
    // A floating marker over each launcher: one shape per kind, so you can
    // tell them apart from far back before the shape of the prop reads.
    const marker = new THREE.Group();
    if (kind === 'cannon') {
      // A gold ball in a cream ring: the cannon's round shot.
      marker.position.y = 3.1;
      const ball = new THREE.Mesh(icoGeo, M.gold);
      ball.scale.setScalar(0.7);
      marker.add(ball);
      const halo = new THREE.Mesh(ringGeo, M.candyCream);
      halo.scale.set(1.8, 1.8, 0.4);
      marker.add(halo);
    } else if (kind === 'bungee') {
      // A pink coil, like the stretched spring.
      marker.position.y = 5.8;
      for (let i = 0; i < 3; i += 1) {
        const coil = new THREE.Mesh(ringGeo, M.candy);
        coil.scale.set(1.0, 1.0, 0.35);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = -0.45 + i * 0.45;
        marker.add(coil);
      }
    } else {
      // A wooden arrow: the thrower.
      marker.position.y = 4.3;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.2, 4), M.candyCream);
      tip.rotation.y = Math.PI / 4;
      tip.rotation.x = Math.PI;
      tip.position.y = 0.36;
      marker.add(tip);
      const shaft = new THREE.Mesh(boxGeo, M.gold);
      shaft.scale.set(0.21, 0.84, 0.21);
      shaft.position.y = -0.48;
      marker.add(shaft);
    }
    group.add(marker);

    // A low, glowing signature ring and orbiting accents make each biome's
    // launcher readable before contact without changing its collision shape.
    const feedbackStyle = biomeSetPieceFeedbackStyle(setPiece?.family);
    const feedbackRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: feedbackStyle.color, transparent: true, opacity: 0.72, depthWrite: false })
    );
    feedbackRing.rotation.x = -Math.PI / 2;
    feedbackRing.position.y = 0.34;
    feedbackRing.scale.set(2.35, 2.35, 0.72);
    group.add(feedbackRing);
    const feedbackBits = [];
    for (let i = 0; i < 6; i += 1) {
      const bit = new THREE.Mesh(
        gemGeo,
        new THREE.MeshBasicMaterial({ color: feedbackStyle.accent, transparent: true, opacity: 0.92 })
      );
      bit.userData.feedbackAngle = (i / 6) * Math.PI * 2;
      bit.scale.setScalar(0.72);
      feedbackBits.push(bit);
      group.add(bit);
    }

    const side = lane * LANE_W;
    group.position.set(
      frame.x + frame.right[0] * side,
      this.groundHeight(s, side),
      frame.z + frame.right[1] * side
    );
    group.rotation.y = -frame.yaw;
    this.root.add(group);
    this.obstacles.push({
      kind: 'launcher', launchKind: kind, setPiece, s, lane, width: 1.7, height: 2.2, cleared: false, mesh: group, marker, feedbackRing, feedbackBits,
    });
  }

  addPickup(kind, s, lane, y, powerKind = 'magnet', tier = 'common') {
    // Never bury a pickup inside a solid blocker: nudge it into the next gap.
    // (Keys and crystals hop the same gap as coins.)
    if (kind !== 'power' && this.obstacles?.length) {
      const blocked = (at) => this.obstacles.some((o) => !o.cleared
        && Math.abs(o.s - at) < 1.3
        && (o.lane === null || o.lane === lane)
        && (o.height || 0) > 1.2
        && !o.bounce
        && !o.passUnder);
      if (blocked(s)) s += 2.6;
    }
    let mesh;
    let baseY = y;
    if (foodOf(kind)) {
      mesh = buildFoodMesh(foodOf(kind), this.tex.sparkle);
    } else if (kind === 'coin') {
      mesh = new THREE.Sprite(this.coinMat);
      mesh.scale.set(1.15, 1.15, 1);
    } else if (kind === 'gem') {
      mesh = new THREE.Group();
      const bloom = new THREE.Mesh(BLOSSOM_GEO, M.gem);
      bloom.scale.setScalar(1.35);
      mesh.add(bloom);
      const core = new THREE.Mesh(BLOSSOM_CORE_GEO, M.gold);
      core.scale.setScalar(1.5);
      core.position.z = 0.1;
      mesh.add(core);
    } else if (kind === 'realmcoin') {
      // A realm coin: this level's own colour, worth far more than a candy coin.
      const color = new THREE.Color(powerKind || '#ffd36e');
      mesh = new THREE.Group();
      const core = new THREE.Mesh(
        icoGeo,
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.85,
          metalness: 0.45,
          roughness: 0.2,
        })
      );
      core.scale.setScalar(0.66);
      mesh.add(core);
      const rim = new THREE.Mesh(ringGeo, M.gold);
      rim.rotation.x = Math.PI / 2;
      rim.scale.setScalar(0.9);
      mesh.add(rim);
    } else if (kind === 'egg') {
      mesh = new THREE.Group();
      const shell = new THREE.Mesh(eggGeo, EGG_MATERIALS[tier] || EGG_MATERIALS.common);
      shell.scale.set(0.82, 1.14, 0.82);
      mesh.add(shell);
      const mark = new THREE.Mesh(eggMarkGeo, M.gold);
      mark.position.set(0, 0.08, 0.34);
      mesh.add(mark);
    } else if (kind === 'key') {
      // A spirit key: the token you spend to revive after a crash.
      mesh = new THREE.Group();
      const gold = new THREE.MeshStandardMaterial({ color: 0xffd34a, emissive: 0xffa31c, emissiveIntensity: 0.55, metalness: 0.5, roughness: 0.28 });
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 8, 20), gold);
      bow.position.y = 0.26;
      mesh.add(bow);
      const shaft = new THREE.Mesh(boxGeo, gold);
      shaft.scale.set(0.13, 0.72, 0.13);
      shaft.position.y = -0.28;
      mesh.add(shaft);
      for (const side of [-1, 1]) {
        const tooth = new THREE.Mesh(boxGeo, gold);
        tooth.scale.set(0.3, 0.12, 0.12);
        tooth.position.set(side * 0.16, -0.52, 0);
        mesh.add(tooth);
      }
      if (this.tex.sparkle) {
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.tex.sparkle,
            color: 0xffe27a,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        glow.scale.setScalar(2.0);
        mesh.add(glow);
      }
    } else if (kind === 'cap') {
      // A spare cap: a little hat bobbing in the air.
      mesh = new THREE.Group();
      const capMat = new THREE.MeshStandardMaterial({
        color: 0xfff2f8,
        emissive: 0xffb3d9,
        emissiveIntensity: 0.5,
        roughness: 0.42,
        metalness: 0.15,
      });
      const crown = new THREE.Mesh(coneGeo, capMat);
      crown.scale.set(0.72, 0.5, 0.72);
      crown.position.y = 0.16;
      mesh.add(crown);
      const brim = new THREE.Mesh(cylGeo, capMat);
      brim.scale.set(0.62, 0.05, 0.62);
      brim.position.set(0, -0.06, -0.02);
      brim.rotation.x = 0.18;
      mesh.add(brim);
      if (this.tex.sparkle) {
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.tex.sparkle,
            color: 0xffd6ee,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        glow.scale.setScalar(2.1);
        mesh.add(glow);
      }
    } else if (kind === 'booster') {
      // A star booster: a spinning gold star that opens a random new puffle
      // colourway from the Shop.
      mesh = new THREE.Group();
      const boostMat = new THREE.MeshStandardMaterial({
        color: 0xffe27a,
        emissive: 0xffb31c,
        emissiveIntensity: 0.85,
        metalness: 0.55,
        roughness: 0.24,
      });
      const star = new THREE.Mesh(charmStarGeo, boostMat);
      star.scale.setScalar(0.6);
      star.rotation.z = 0.18;
      mesh.add(star);
      const halo = new THREE.Mesh(ringGeo, boostMat);
      halo.scale.setScalar(1.05);
      halo.rotation.x = Math.PI / 2;
      mesh.add(halo);
      if (this.tex.sparkle) {
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.tex.sparkle,
            color: 0xffe9a8,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        glow.scale.setScalar(2.3);
        mesh.add(glow);
      }
    } else if (kind === 'treat') {
      // A bottle of this realm's own drink: pick it up and it patches you up.
      const liquid = this.liquidFor();
      mesh = new THREE.Group();
      const carton = new THREE.Mesh(
        boxGeo,
        new THREE.MeshStandardMaterial({ color: liquid.foam, roughness: 0.5, emissive: liquid.color, emissiveIntensity: 0.18 })
      );
      carton.scale.set(0.74, 0.92, 0.58);
      mesh.add(carton);
      const band = new THREE.Mesh(
        boxGeo,
        new THREE.MeshStandardMaterial({ color: liquid.color, emissive: liquid.color, emissiveIntensity: 0.55, roughness: 0.35 })
      );
      band.scale.set(0.78, 0.22, 0.62);
      mesh.add(band);
      const top = new THREE.Mesh(
        coneGeo,
        new THREE.MeshStandardMaterial({ color: liquid.foam, roughness: 0.55 })
      );
      top.scale.set(0.55, 0.5, 0.44);
      top.position.y = 0.63;
      mesh.add(top);
      const straw = new THREE.Mesh(
        boxGeo,
        new THREE.MeshStandardMaterial({ color: 0xff9ecf, roughness: 0.4, emissive: 0xff5f9e, emissiveIntensity: 0.35 })
      );
      straw.scale.set(0.07, 0.72, 0.07);
      straw.position.set(0.2, 0.98, 0.08);
      straw.rotation.z = 0.24;
      mesh.add(straw);
      if (this.tex.sparkle) {
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.tex.sparkle,
            color: liquid.color,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        glow.scale.setScalar(1.9);
        mesh.add(glow);
      }
    } else if (kind === 'chest') {
      // A hidden split-route treasure chest: candy-wood base, hinged gold lid,
      // and a bright lock that catches the light as it bobs above the deck.
      mesh = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0x9b5a3d, roughness: 0.48 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xffd45e, emissive: 0xb87518, emissiveIntensity: 0.48, metalness: 0.62, roughness: 0.24 });
      const base = new THREE.Mesh(boxGeo, wood);
      base.scale.set(1.05, 0.66, 0.78);
      base.position.y = -0.12;
      mesh.add(base);
      const band = new THREE.Mesh(boxGeo, gold);
      band.scale.set(0.16, 0.72, 0.84);
      band.position.y = -0.1;
      mesh.add(band);
      const hinge = new THREE.Group();
      hinge.position.set(0, 0.22, -0.37);
      const lid = new THREE.Mesh(boxGeo, wood);
      lid.scale.set(1.12, 0.22, 0.84);
      lid.position.set(0, 0.12, 0.37);
      hinge.add(lid);
      const trim = new THREE.Mesh(boxGeo, gold);
      trim.scale.set(0.2, 0.25, 0.88);
      trim.position.set(0, 0.12, 0.37);
      hinge.add(trim);
      mesh.add(hinge);
      mesh.userData.chestLid = hinge;
      const lock = new THREE.Mesh(icoGeo, gold);
      lock.scale.set(0.2, 0.24, 0.12);
      lock.position.set(0, 0.02, 0.42);
      mesh.add(lock);
      const glow = new THREE.Mesh(ringGeo, gold);
      glow.rotation.x = Math.PI / 2;
      glow.scale.setScalar(0.95);
      glow.position.y = -0.42;
      mesh.add(glow);
    } else if (kind === 'mystery') {
      // A mystery box: a gift box with a ribbon, slowly turning on the spot.
      mesh = new THREE.Group();
      const shell = new THREE.Mesh(
        boxGeo,
        new THREE.MeshStandardMaterial({ color: 0xb08bff, emissive: 0x5a3fc0, emissiveIntensity: 0.4, roughness: 0.45 })
      );
      shell.scale.setScalar(0.72);
      mesh.add(shell);
      const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xffd34a, emissive: 0xffa31c, emissiveIntensity: 0.7, metalness: 0.4, roughness: 0.3 });
      for (const [sx, sy, sz] of [[0.78, 0.16, 0.78], [0.16, 0.78, 0.78], [0.78, 0.78, 0.16]]) {
        const band = new THREE.Mesh(boxGeo, ribbonMat);
        band.scale.set(sx, sy, sz);
        mesh.add(band);
      }
      const lid = new THREE.Mesh(boxGeo, ribbonMat);
      lid.scale.set(0.86, 0.1, 0.86);
      lid.position.y = 0.4;
      mesh.add(lid);
      if (this.tex.sparkle) {
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.tex.sparkle,
            color: 0xd6c0ff,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        glow.scale.setScalar(2.2);
        mesh.add(glow);
      }
    } else {
      const color = POWER_COLORS[powerKind] || 0xffffff;
      mesh = new THREE.Group();
      if (powerKind === 'pollenBurst') {
        const flower = new THREE.Mesh(BLOSSOM_GEO, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.65 }));
        flower.scale.setScalar(1.05);
        mesh.add(flower);
      } else if (powerKind === 'tidalFloat') {
        const bubble = new THREE.Mesh(eggGeo, new THREE.MeshPhysicalMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.15,
          transparent: true,
          opacity: 0.62,
          roughness: 0.12,
          metalness: 0.05,
          clearcoat: 1,
        }));
        bubble.scale.setScalar(0.82);
        mesh.add(bubble);
      } else if (powerKind === 'candyBurst') {
        for (let i = 0; i < 3; i++) {
          const candy = new THREE.Mesh(eggGeo, new THREE.MeshStandardMaterial({
            color: [0xff79b8, 0x70dfff, 0xffd65c][i],
            emissive: [0xff79b8, 0x70dfff, 0xffd65c][i],
            emissiveIntensity: 0.5,
            roughness: 0.3,
          }));
          candy.scale.set(0.42, 0.56, 0.42);
          candy.position.set((i - 1) * 0.52, (i % 2) * 0.18, 0);
          mesh.add(candy);
        }
      } else if (powerKind === 'roll') {
        const core = new THREE.Mesh(
          icoGeo,
          new THREE.MeshStandardMaterial({
            color: 0x9b6aff,
            roughness: 0.38,
            metalness: 0.08,
          })
        );
        core.scale.setScalar(0.58);
        mesh.add(core);
        for (let i = 0; i < 4; i++) {
          const angle = (i / 4) * Math.PI * 2;
          const foot = new THREE.Mesh(
            eggGeo,
            new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffb3c9 : 0xffe1a8, roughness: 0.5 })
          );
          foot.scale.set(0.28, 0.18, 0.36);
          foot.position.set(Math.cos(angle) * 0.52, Math.sin(angle) * 0.52, 0);
          foot.rotation.z = angle;
          mesh.add(foot);
        }
      }
      const orb = new THREE.Mesh(
        icoGeo,
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.8,
          roughness: 0.25,
        })
      );
      orb.scale.setScalar(['pollenBurst', 'tidalFloat', 'candyBurst', 'roll'].includes(powerKind) ? 0.32 : 0.9);
      mesh.add(orb);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: color,
          emissiveIntensity: 1.2,
          roughness: 0.2,
        })
      );
      ring.rotation.x = Math.PI / 2;
      mesh.add(ring);
      if (this.tex.sparkle) {
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.tex.sparkle,
            color,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        glow.scale.setScalar(2.1);
        mesh.add(glow);
      }
    }

    // Always sit on the deck the runner is actually on: rollers, banks, split
    // decks and the tilted trail all lift or drop the surface under a pickup.
    const pickupY = this.groundHeight(s, (lane ?? 0) * LANE_W) + baseY;
    const pos = this.pointAt(s, lane, pickupY);
    mesh.position.copy(pos);
    this.root.add(mesh);
    this.pickups.push({
      kind,
      powerKind,
      tier,
      s,
      lane,
      y: baseY,
      baseY: pickupY,
      mesh,
      taken: false,
      phase: Math.random() * Math.PI * 2,
    });
  }

  /** Clouds, castles, lollipops, moons and suns floating beside a plan level. */
  addPlanProps(piece) {
    const props = this.planMeta?.props;
    if (!props || piece.type !== 'straight' || piece.len < 18) return;
    const count = Math.max(1, Math.round(piece.len / 40));
    for (let i = 0; i < count; i += 1) {
      const kind = props[(Math.random() * props.length) | 0];
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = side * rand(TRACK_HALF + 7, TRACK_HALF + 14);
      const y = rand(4.6, 8.6);
      const z = rand(-piece.len / 2 + 6, piece.len / 2 - 6);
      const prop = new THREE.Group();
      if (kind === 'cloud') {
        for (let p = 0; p < 3; p += 1) {
          const puff = new THREE.Mesh(foliageGeo, p % 2 ? M.cloud : M.candyCloud);
          puff.scale.set(rand(1.6, 2.4), rand(1.0, 1.4), rand(1.5, 2.2));
          puff.position.set(rand(-1.4, 1.4), rand(-0.4, 0.5), rand(-1, 1));
          prop.add(puff);
        }
      } else if (kind === 'castle') {
        const body = new THREE.Mesh(cylGeo, M.candyCream);
        body.scale.set(1.1, 2.4, 1.1);
        prop.add(body);
        const roof = new THREE.Mesh(coneGeo, M.candy);
        roof.scale.set(1.5, 1.6, 1.5);
        roof.position.y = 2.0;
        prop.add(roof);
        const band = new THREE.Mesh(ringGeo, M.gold);
        band.scale.set(0.9, 0.9, 0.9);
        band.rotation.x = Math.PI / 2;
        band.position.y = 0.9;
        prop.add(band);
      } else if (kind === 'lollipop') {
        const stick = new THREE.Mesh(cylGeo, M.candyCream);
        stick.scale.set(0.14, 3.2, 0.14);
        stick.position.y = -1.4;
        prop.add(stick);
        const disc = new THREE.Mesh(cylGeo, M.candy);
        disc.scale.set(1.5, 0.22, 1.5);
        disc.rotation.x = Math.PI / 2;
        prop.add(disc);
        const swirl = new THREE.Mesh(ringGeo, M.gold);
        swirl.scale.set(1.05, 1.05, 1.05);
        swirl.position.z = 0.2;
        prop.add(swirl);
      } else if (kind === 'cottage') {
        // A gingerbread cottage with a frosted roof, sprinkles and lit windows,
        // as in the Candy Rush art.
        const walls = new THREE.Mesh(boxGeo, M.candyCream);
        walls.scale.set(2.2, 1.6, 1.8);
        walls.position.y = 0.8;
        prop.add(walls);
        const roof = new THREE.Mesh(coneGeo, M.candy);
        roof.scale.set(2.6, 1.3, 2.3);
        roof.position.y = 2.2;
        roof.rotation.y = Math.PI / 4;
        prop.add(roof);
        for (const wx of [-0.6, 0.6]) {
          const win = new THREE.Mesh(boxGeo, M.gold);
          win.scale.set(0.5, 0.6, 0.06);
          win.position.set(wx, 0.9, 0.92);
          prop.add(win);
        }
        const door = new THREE.Mesh(boxGeo, M.caramel);
        door.scale.set(0.5, 0.9, 0.08);
        door.position.set(0, 0.45, 0.93);
        prop.add(door);
      } else if (kind === 'cottonTree') {
        // A cotton-candy tree with fluffy crowns and string lights.
        const trunk = new THREE.Mesh(cylGeo, M.caramel);
        trunk.scale.set(0.22, 2.2, 0.22);
        trunk.position.y = -0.2;
        prop.add(trunk);
        for (let p = 0; p < 4; p += 1) {
          const puff = new THREE.Mesh(foliageGeo, p % 2 ? M.cotton : M.candyCloud);
          puff.scale.set(rand(1.1, 1.5), rand(0.9, 1.2), rand(1.1, 1.4));
          puff.position.set(rand(-0.9, 0.9), rand(1.0, 1.8), rand(-0.6, 0.6));
          prop.add(puff);
        }
        for (let l = 0; l < 5; l += 1) {
          const bulb = new THREE.Mesh(icoGeo, l % 2 ? M.gold : M.crystal);
          bulb.scale.setScalar(0.14);
          bulb.position.set(rand(-1.1, 1.1), rand(0.2, 1.4), rand(-0.8, 0.8));
          prop.add(bulb);
        }
      } else if (kind === 'iceCone') {
        // An ice cream cone tower with a scoop of pink frosting on top.
        const cone = new THREE.Mesh(coneGeo, M.caramel);
        cone.scale.set(1.3, 3.2, 1.3);
        cone.rotation.x = Math.PI;
        cone.position.y = -0.6;
        prop.add(cone);
        const scoop = new THREE.Mesh(foliageGeo, M.candyCream);
        scoop.scale.set(1.1, 0.9, 1.1);
        scoop.position.y = 1.6;
        prop.add(scoop);
        const cherry = new THREE.Mesh(icoGeo, M.candy);
        cherry.scale.setScalar(0.22);
        cherry.position.y = 2.4;
        prop.add(cherry);
      } else if (kind === 'moon') {
        const moon = new THREE.Mesh(ringGeo, M.gold);
        moon.scale.set(1.6, 1.6, 1.6);
        prop.add(moon);
        const bite = new THREE.Mesh(icoGeo, M.cloud);
        bite.scale.set(1.2, 1.2, 0.6);
        bite.position.set(0.9, 0.5, 0.2);
        prop.add(bite);
      } else {
        const sun = new THREE.Mesh(icoGeo, M.gold);
        sun.scale.set(1.3, 1.3, 1.3);
        prop.add(sun);
        for (let r = 0; r < 12; r += 1) {
          const a = (r / 12) * Math.PI * 2;
          const ray = new THREE.Mesh(boxGeo, M.crystal);
          ray.scale.set(0.18, 0.9, 0.18);
          ray.position.set(Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0);
          ray.rotation.z = a - Math.PI / 2;
          prop.add(ray);
        }
      }
      prop.scale.setScalar(rand(1.1, 1.7));
      prop.position.set(x, y, z);
      prop.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      piece.scenery.add(prop);
    }
  }

  addGate(s) {
    const g = new THREE.Group();
    const span = TRACK_HALF * 2 + 1.2;
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(boxGeo, M.statue);
      post.scale.set(0.55, 4.4, 0.55);
      post.position.set(side * (TRACK_HALF + 0.1), 2.2, 0);
      post.castShadow = true;
      g.add(post);
      const rune = new THREE.Mesh(boxGeo, M.rune);
      rune.scale.set(0.12, 1.6, 0.08);
      rune.position.set(side * (TRACK_HALF - 0.12), 2.3, 0.3);
      g.add(rune);
    }
    const beam = new THREE.Mesh(boxGeo, M.statue);
    beam.scale.set(span, 0.7, 0.7);
    beam.position.y = 4.5;
    beam.castShadow = true;
    g.add(beam);
    const crest = new THREE.Mesh(icoGeo, M.crystal);
    crest.scale.setScalar(1.1);
    crest.position.y = 5.05;
    g.add(crest);

    // Door leaves that swing wide as the runner reaches the arch.
    const doors = [];
    const leafWidth = TRACK_HALF - 0.05;
    for (const side of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(side * (TRACK_HALF - 0.03), 0, 0);
      g.add(hinge);
      const leaf = new THREE.Mesh(boxGeo, M.statue);
      leaf.scale.set(leafWidth, 3.82, 0.16);
      leaf.position.set((-side * leafWidth) / 2, 2.02, 0);
      leaf.castShadow = true;
      hinge.add(leaf);
      const glyph = new THREE.Mesh(boxGeo, M.rune);
      glyph.scale.set(0.1, 2.5, 0.06);
      glyph.position.set((-side * leafWidth) / 2, 2.06, 0.1);
      hinge.add(glyph);
      doors.push({ hinge, side });
    }

    // The portal light itself only ignites for an open next level. It wears
    // the level's own skin, so the light, the tube and the door agree.
    const skin = this.treehouseSkin ? this.treehouseSkin() : null;
    const lightColor = this.gates.length % 2 || !skin
      ? (skin ? skin.shellGlow : 0x2fe6ff)
      : skin.doorHex;
    const veilMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(lightColor),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    // A portal needs a readable aperture, not a flat glowing curtain.
    // Keep the opening centred over the three-lane road and build a layered,
    // dimensional rim that remains legible against every realm palette.
    const portal = new THREE.Group();
    portal.position.set(0, 2.05, 0.18);
    g.add(portal);
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(4.35, 3.85), veilMat);
    veil.visible = false;
    portal.add(veil);

    const outerRimMat = new THREE.MeshBasicMaterial({
      color: lightColor, transparent: true, opacity: 0.96,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const innerRimMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.82,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.16, 14, 72), outerRimMat);
    outerRim.scale.set(1.12, 0.98, 1);
    portal.add(outerRim);
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.055, 10, 72), innerRimMat);
    innerRim.scale.set(1.12, 0.98, 1);
    innerRim.position.z = 0.035;
    portal.add(innerRim);

    // A pair of offset orbit rings gives the gateway a sense of depth and
    // motion even before its destination veil fully ignites.
    const orbitA = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.035, 8, 64), outerRimMat);
    orbitA.scale.set(1.12, 0.98, 1);
    orbitA.rotation.z = 0.42;
    orbitA.position.z = 0.07;
    portal.add(orbitA);
    const orbitB = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.025, 8, 64), innerRimMat);
    orbitB.scale.set(1.12, 0.98, 1);
    orbitB.rotation.z = -0.58;
    orbitB.position.z = 0.09;
    portal.add(orbitB);

    const pos = this.pointAt(s, 0, 0);
    g.position.set(pos.x, this.groundHeight(s), pos.z);
    g.rotation.y = -this.frameAt(s).yaw;
    this.root.add(g);
    this.gates.push({
      s, mesh: g, passed: false, doors, veil, veilMat, crest, open: 0,
      portal, outerRim, innerRim, orbitA, orbitB,
    });
  }

  /* ── animation ─────────────────────────────────────────────── */

  /** Lower both bridge leaves as the runner nears a split, lift them behind it. */
  animateBridges(dt) {
    for (const piece of this.pieces) {
      const bridge = piece.bridge;
      if (!bridge) continue;
      const ahead = bridge.gapStart - this.playerS;
      const wantDown = ahead < 62 && ahead > -18;
      if (wantDown) bridge.drop = Math.min(1, bridge.drop + 2.8 * dt);
      else bridge.drop = Math.max(0, bridge.drop - 0.85 * dt);
      const eased = bridge.drop * bridge.drop * (3 - 2 * bridge.drop);
      const theta = (1 - eased) * bridge.raised;
      for (const leaf of bridge.leaves) {
        leaf.pivot.rotation.x = theta * (leaf.dir < 0 ? 1 : -1);
      }
    }
  }

  /** Portals swing their doors open and light up as the runner closes in. */
  animateGates(dt, t) {
    const openLevel = this.gateOpen ? this.gateOpen() : true;
    for (const gate of this.gates) {
      const ahead = gate.s - this.playerS;
      const want = ahead < 55 && ahead > -8 ? 1 : 0;
      gate.open = THREE.MathUtils.damp(gate.open, want, 3.2, dt);
      const swing = gate.open * 1.5;
      for (const door of gate.doors) door.hinge.rotation.y = door.side * swing;
      const lit = openLevel ? gate.open : 0;
      gate.veil.visible = lit > 0.03;
      if (gate.veil.visible) {
        gate.veilMat.opacity = lit * (0.42 + 0.12 * Math.sin(t * 3.4 + gate.s));
        const scale = 0.88 + 0.12 * lit + Math.sin(t * 2.2 + gate.s) * 0.018;
        gate.veil.scale.set(scale, scale, 1);
      }
      // The portal's energy rotates independently in layers, making the
      // opening read as a destination rather than a static coloured panel.
      if (gate.portal) {
        gate.portal.visible = openLevel || gate.open > 0.02;
        gate.outerRim.material.opacity = 0.72 + 0.2 * Math.sin(t * 3.1 + gate.s);
        gate.innerRim.material.opacity = 0.58 + 0.3 * Math.sin(t * 4.4 + gate.s);
        gate.outerRim.rotation.z = t * 0.18;
        gate.innerRim.rotation.z = -t * 0.28;
        gate.orbitA.rotation.z = t * 0.72 + 0.42;
        gate.orbitB.rotation.z = -t * 0.95 - 0.58;
      }
      gate.crest.material = openLevel ? M.crystal : M.statueDark;
      gate.crest.rotation.y = t * (openLevel ? 1.8 : 0.35);
    }
  }

  animate(dt, t) {
    this.time = t;
    if (this.biomeTransition) {
      const transition = this.biomeTransition;
      transition.elapsed += Math.max(0, dt);
      const progress = biomeTransitionProgress(transition.elapsed, transition.duration);
      applyBiomePaletteTransition(transition, progress);
      if (progress >= 1) this.biomeTransition = null;
    }
    // The candy dream sky (moon, stars, glowing rainbows) shows on every level.
    if ((!this.pastelSkyGroup || this.dreamSkyArt !== (this.dreamArt || 'candy')) && this.scene) this.buildPastelSky(this.scene);
    if (this.pastelSkyGroup) {
      // The sky stays just ahead of the runner, facing the camera.
      const ahead = this.pointAt(Math.min(this.total - 4, this.playerS + 140), 0, 0);
      const frame = this.frameAt(Math.min(this.total - 4, this.playerS + 140));
      this.stepPastelSky(t, { x: ahead.x, z: ahead.z, yaw: frame.yaw });
    }
    const near = this.playerS;
    // Rings light up as the Puffle passes through them.
    let ringHit = 0;
    for (let i = this.decoRings.length - 1; i >= 0; i -= 1) {
      const ring = this.decoRings[i];
      if (!ring.glow.parent) {
        this.decoRings.splice(i, 1);
        continue;
      }
      const gap = Math.abs(ring.s - near);
      // Each hoop lights up and swells as the Puffle goes through it.
      const flare = Math.max(0, 1 - gap / 5.0);
      if (flare > 0) ringHit = Math.max(ringHit, flare);
      const swell = 1 + flare * 0.45;
      ring.glow.scale.setScalar(swell);
      if (ring.halo) ring.halo.material.opacity = 0.32 + flare * 0.45;
    }
    this.ringPulse = Math.max(ringHit, this.ringPulse - dt * 1.7);
    this.ringGlowMat.opacity = Math.min(1, (0.28 + this.ringPulse * 0.6) * (this.glowBoost || 1));
    this.ringGlowMat.color.copy(this.levelLight().lerp(new THREE.Color(0xffffff), 0.2 + this.ringPulse * 0.5));
    for (const mat of this.ringPalette) {
      mat.opacity = 0.86 + this.ringPulse * 0.14;
      mat.color.setHSL(mat.userData.hue, 1, 0.55 + this.ringPulse * 0.2);
    }
    // A soft flash of light runs over the whole floor as the level begins.
    if (this.entryGlow > 0) {
      this.entryGlow = Math.max(0, this.entryGlow - dt / 3.2);
      const flash = this.entryGlow * this.entryGlow;
      const hot = this.levelLight().lerp(new THREE.Color(0xffffff), 0.25 + 0.45 * flash);
      this.glowMat.color.copy(hot);
      this.glowSideMat.color.copy(hot);
      this.glowSpriteMat.color.copy(hot);
      this.ringGlowMat.color.copy(hot);
      M.rail.emissive.copy(hot);
      M.lane.emissive.copy(hot);
      M.rim.emissive.copy(hot);
      M.pathEdge.emissive.copy(hot);
      // The floor tiles themselves take the wash of light, so the whole road
      // shines as the level opens instead of just its rails.
      if (!this.entryFloorMats) this.entryFloorMats = new Set();
      for (const piece of this.pieces) if (piece.floorMat) this.entryFloorMats.add(piece.floorMat);
      for (const mat of this.entryFloorMats) {
        if (!mat.emissive) continue;
        mat.emissive.copy(hot);
        mat.emissiveIntensity = 0.5 + 0.8 * flash;
      }
      if (this.entryGlow === 0) {
        for (const mat of this.entryFloorMats) {
          if (!mat.emissive) continue;
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 1;
        }
        this.entryFloorMats.clear();
        this.refreshLevelGlow();
      }
    }
    this.animateBridges(dt);
    this.animateGates(dt, t);
    // Bounce pads squash on contact and spring back to shape.
    for (const o of this.obstacles) {
      if (!o.bounceAnim) continue;
      o.bounceAnim = Math.max(0, o.bounceAnim - dt);
      const k = 1 - o.bounceAnim / 0.5;
      const wob = Math.exp(-k * 4.2) * Math.cos(k * 15);
      o.mesh.scale.set(1 + wob * 0.16, 1 - wob * 0.48, 1 + wob * 0.16);
      if (o.bounceAnim === 0) o.mesh.scale.set(1, 1, 1);
    }
    if (this.melt) {
      const under = this.frameAt(this.playerS);
      this.melt.position.x = under.x;
      this.melt.position.z = under.z;
    }

    // The city's lollipop lights cycle, and its rooftop signs spin.
    updateMetro(t);
    for (const piece of this.pieces) {
      for (const sign of piece.scenery?.userData.spinners || []) {
        sign.rotation.y += dt * 1.6;
      }
      // Sidewalk critters hop along the pavement.
      for (const hopper of piece.scenery?.userData.hoppers || []) {
        hopper.position.y = Math.abs(Math.sin(t * 3.2 + hopper.userData.phase)) * 0.22;
      }
      for (const wind of piece.scenery?.userData.windMeshes || []) {
        wind.mesh.rotation.z = wind.rotation + Math.sin(t * 1.3 + wind.phase) * wind.amount;
      }
      for (const surface of piece.waterSurfaces || []) {
        surface.mesh.position.y = surface.baseY + Math.sin(t * 1.8 + surface.phase) * 0.018;
      }
      for (const ripple of piece.waterRipples || []) {
        ripple.mesh.position.x = ripple.baseX + Math.sin(t * 1.2 + ripple.phase) * 0.32;
      }
      for (const fall of piece.waterfalls || []) {
        fall.mesh.position.y = fall.baseY + Math.sin(t * 2.3 + fall.phase) * 0.04;
      }
    }

    for (const pk of this.pickups) {
      if (pk.taken) {
        if (pk.kind === 'chest' && pk.opening) {
          pk.openT = (pk.openT || 0) + dt;
          const lid = pk.mesh.userData.chestLid;
          if (lid) lid.rotation.x = -1.18 * Math.min(1, pk.openT / 0.34);
          if (pk.openT > 0.58) {
            pk.opening = false;
            pk.mesh.visible = false;
          }
        } else {
          pk.mesh.visible = false;
        }
        continue;
      }
      const visible = pk.s > near - 12 && pk.s < near + 150;
      pk.mesh.visible = visible;
      if (!visible) continue;
      const base = pk.mesh.position;
      if (pk.kind === 'coin') {
        const pulse = 0.78 + Math.abs(Math.cos(t * 2.6 + pk.phase)) * 0.28;
        pk.mesh.scale.set(0.95 * pulse, 0.95, 1);
        base.y = pk.baseY + Math.sin(t * 2.4 + pk.phase) * 0.1;
      } else if (pk.kind === 'gem') {
        pk.mesh.rotation.y += dt * 1.9;
        pk.mesh.rotation.z = Math.sin(t * 2 + pk.phase) * 0.2;
        base.y = pk.baseY + Math.sin(t * 2.2 + pk.phase) * 0.12;
      } else if (pk.kind === 'chest') {
        pk.mesh.rotation.y = Math.sin(t * 1.2 + pk.phase) * 0.08;
        pk.mesh.position.y = pk.baseY + Math.sin(t * 2.1 + pk.phase) * 0.1;
      } else {
        pk.mesh.rotation.y += dt * 1.6;
        pk.mesh.position.y = pk.baseY + Math.sin(t * 2.6 + pk.phase) * 0.14;
      }
    }

    for (const o of this.obstacles) {
      if (o.cleared && !o.rolling) {
        o.mesh.visible = false;
        continue;
      }
      const visible = o.s > near - 16 && o.s < near + 150;
      o.mesh.visible = visible;
      if (!visible) continue;
      if (o.kind === 'seasonalBreeze') {
        if (o.seasonalOrbit) {
          o.seasonalOrbit.rotation.y = t * 0.72 + o.s * 0.012;
          o.seasonalOrbit.rotation.z = Math.sin(t * 1.15 + o.s * 0.02) * 0.12;
        }
        o.mesh.position.y = this.groundHeight(o.s);
      } else if (o.kind === 'biomeBeacon') {
        const distance = o.s - near;
        const profile = o.mesh.userData.biomeBeaconProfile;
        const approachRadius = profile.approachRadius || 34;
        const responseStrength = profile.responseStrength || 0.2;
        const response = 1 - THREE.MathUtils.clamp(Math.abs(distance) / approachRadius, 0, 1);
        if (o.mesh.userData.biomeBeaconOrbit) {
          o.mesh.userData.biomeBeaconOrbit.rotation.z = t * profile.pulseRate + o.s * 0.006;
          o.mesh.userData.biomeBeaconOrbit.rotation.y = Math.sin(t * 0.8 + o.s * 0.02) * 0.16;
        }
        if (o.mesh.userData.biomeBeacon) {
          const pulse = 1 + response * responseStrength + Math.sin(t * profile.pulseRate + o.s * 0.025) * 0.045;
          o.mesh.userData.biomeBeacon.scale.setScalar(pulse);
          o.mesh.userData.biomeBeacon.rotation.z = Math.sin(t * 1.25 + o.s * 0.01) * (0.035 + response * responseStrength * 0.5);
        }
        if (o.mesh.userData.biomeBeaconCore) {
          o.mesh.userData.biomeBeaconCore.rotation.y = t * 0.65;
          const corePulse = response * responseStrength * 0.6;
          o.mesh.userData.biomeBeaconCore.scale.set(0.66 * (1 + corePulse), 0.82 * (1 + corePulse), 0.56 * (1 + corePulse));
        }
        o.mesh.position.y = this.groundHeight(o.s);
      } else if (o.kind === 'worldChime') {
        const distance = o.s - near;
        const response = 1 - THREE.MathUtils.clamp(Math.abs(distance) / 26, 0, 1);
        if (o.chimeGroup) {
          o.chimeGroup.rotation.y = Math.sin(t * 3.2 + o.s * 0.04) * (0.06 + response * 0.2);
          o.chimeGroup.rotation.z = Math.sin(t * 5.1 + o.s * 0.03) * (0.025 + response * 0.09);
          o.chimeGroup.scale.setScalar(1 + response * 0.12);
        }
        o.mesh.position.y = this.groundHeight(o.s);
      } else if (o.kind === 'candySpinner') {
        if (o.rotor) o.rotor.rotation.y = t * 2.45 + o.s * 0.035;
        o.mesh.position.y = this.groundHeight(o.s, (o.lane ?? 0) * LANE_W);
      } else if (o.kind === 'shiftingPlatform') {
        const bob = Math.sin(t * 2.4 + o.s * 0.13) * 0.16;
        o.mesh.position.y = this.groundHeight(o.s, (o.lane ?? 0) * LANE_W) + bob;
      } else if (o.kind === 'meatball') {
        const distance = o.s - near;
        o.dropY = Math.max(0.08, 8 * (1 - THREE.MathUtils.clamp((22 - distance) / 22, 0, 1)));
        o.mesh.position.y = this.groundHeight(o.s) + o.dropY;
        o.spin += dt * 2.4;
        o.mesh.rotation.set(o.spin * 0.6, o.spin, o.spin * 0.35);
      } else if (o.kind === 'jawbreaker') {
        o.spin += dt * 3.0;
        o.mesh.children[0].rotation.x = o.spin;
        o.mesh.children[0].rotation.z = o.spin * 0.35;
      } else if (o.kind === 'boulder') {
        o.spin += dt * 3.4;
        o.mesh.children[0].rotation.x = o.spin;
        o.mesh.children[0].rotation.z = o.spin * 0.7;
        if (o.squish) {
          // Soft water balls wobble as they roll instead of staying rigid.
          const wob = 1 + Math.sin(t * 7 + o.s) * 0.07;
          o.mesh.children[0].scale.set(1.75 * wob, 1.75 / wob, 1.75 * wob);
        }
      } else if (o.kind === 'fire') {
        const flick = 0.9 + Math.sin(t * 17 + o.s) * 0.12;
        o.mesh.children[0].scale.y = 1.1 * flick;
        o.mesh.children[2].scale.y = 1.05 * (2 - flick);
      }
      if (o.pushable) {
        if (o.pushCd > 0) o.pushCd -= dt;
        if (Math.abs(o.pushVel) > 0.01) {
          o.pushLat += o.pushVel * dt;
          // Keep the shove going until the prop is clear of the track, then the
          // edge test below hides it instead of letting it sit beside the lane.
          o.pushVel *= Math.max(0, 1 - dt * 1.2);
          o.roll += (o.pushVel * dt) / o.pushRadius;
          const right = this.frameAt(o.s).right;
          o.mesh.position.x = o.baseX + right[0] * o.pushLat;
          o.mesh.position.z = o.baseZ + right[1] * o.pushLat;
          // Round props roll; a bar slides away without tumbling.
          o.mesh.rotation.z = o.kind === 'chocoBar'
            ? -Math.sign(o.pushVel) * 0.12
            : -o.roll;
          if (Math.abs(o.pushLat) > TRACK_HALF + o.pushRadius * 1.4) {
            o.cleared = true;
            o.mesh.visible = false;
          }
        }
      }
    }

    for (const gate of this.gates) {
      gate.mesh.visible = gate.s > near - 40 && gate.s < near + 150;
    }
  }
}
