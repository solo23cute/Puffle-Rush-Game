import './style.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/lilita-one/400.css';
import '@fontsource/titan-one/400.css';
import * as THREE from 'three';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { pauseForBackground } from './app-lifecycle.js';
import { resetPointerSession, isActivePointer } from './pointer-session.js';
import { installPointerEventFallback } from './pointer-event-fallback.js';

// Older Android WebViews do not expose PointerEvent; bridge touch/mouse input
// before UI controls and the game canvas register their pointer listeners.
installPointerEventFallback();
import { World, pastelLook } from './world.js';
import { levelTypeForIndex } from './level-types.js';
import { Particles } from './particles.js';
import { Game } from './game.js';
import { UI, avatarMarkup, applyUiLook, UI_THEMES, NEW_LEVEL_IDS } from './ui.js';
import { AudioEngine } from './audio.js';
import { Save, currentSeason, realmUnlockPrice } from './save.js';
import { softCircleTexture } from './shapes.js';
import { buildPuffle, setFastGraphics, setPuffleFile } from './puffle.js';
import { ModelView } from './model-view.js';
import { preloadModelSkins, skinPictureReady } from './model-skins.js';
import { skinWearer, BODY_COLORS } from './skin-wearer.js';
import { colorFromImage } from './color-from-image.js';
import { createCustomPuffle, loadCustomPuffles } from './custom-puffles.js';
import { mountHome } from './home3d.js';
import { getSpecies, getTrail, getBoard, getFloor, getVariant, FLOOR_SKIN_NAMES, BIOMES, ABILITIES, ABILITY_IDS, TYPES, RARITY_KEYS, SHINIES, SPECIALS, ORB_PACK } from './catalog.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { stageForRealm, isStageRealm, nextStage, STAGES as PLAN_STAGES } from './stages.js';
import { cosmosBiome, cosmosWorld } from './cosmos-catalog.js';
import { setPaintedScenery } from './dream-world.js';
import { graphicsPixelRatioCap, graphicsFrameIntervalMs, graphicsParticleBudget } from './graphics-budget.js';
import { DEFAULT_PUFFLE_MODEL, CHARACTER_MODEL_ASSETS } from './character-model-assets.js';
/** Random number in a range, used by the texture painters. */
const rnd = (a, b) => a + Math.random() * (b - a);

/* ── input mode ───────────────────────────────────────────────── */
const isMobile =
  window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
// Desktop browsers get keyboard controls; touch devices keep the mobile layout.
const desktopPreview =
  !isMobile || new URLSearchParams(window.location.search).get('desktop') === '1';

// Keep high-density rendering on capable devices, but reduce the GPU pixel
// workload on memory- or CPU-constrained phones.
const renderPixelRatioCap = graphicsPixelRatioCap({
  isMobile,
  deviceMemory: navigator.deviceMemory,
  hardwareConcurrency: navigator.hardwareConcurrency,
});

const renderFrameIntervalMs = graphicsFrameIntervalMs({
  isMobile,
  deviceMemory: navigator.deviceMemory,
  hardwareConcurrency: navigator.hardwareConcurrency,
});


const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: !isMobile,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
const characterFallback = document.getElementById('characterFallback');
let graphicsLost = false;
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  graphicsLost = true;
  characterFallback.classList.remove('hidden');
  console.error('[graphics] WebGL context lost; showing the Puffle fallback.');
});
canvas.addEventListener('webglcontextrestored', () => {
  graphicsLost = false;
  characterFallback.classList.add('hidden');
  console.info('[graphics] WebGL context restored.');
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, renderPixelRatioCap));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
// Neutral tone mapping rolls off hot highlights on bright pastel scenes
// without shifting hues, which keeps the look clean instead of blown-out.
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = !isMobile;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(BIOMES[0].fog, 62, 185);
scene.background = new THREE.Color(0x8bc8e8);

// Portrait is the only layout: the run lens stays close to 60 to 70 degrees so
// the Puffle reads big on screen, and a wider screen takes 70.
const lensFor = (aspect) => (aspect < 1 ? 66 : 70);
const camera = new THREE.PerspectiveCamera(
  lensFor(window.innerWidth / window.innerHeight),
  window.innerWidth / window.innerHeight,
  0.1,
  900
);

/* ── textures ─────────────────────────────────────────────────── */
const texLoader = new THREE.TextureLoader();
const canvasTexture = (draw, width = 512, height = 256) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};
// A painted sky waits as a tiny placeholder until a level first shows it. The
// whole gallery used to paint on boot, which stalled phones for many seconds.
const lazySkyTexture = (paint, width = 2048, height = 1024, { repeat = false, wash = 0.7 } = {}) => {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 2;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#cfe4ff';
    ctx.fillRect(0, 0, 2, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = THREE.RepeatWrapping;
  texture.userData.sky = { paint, width, height, wash, painted: false };
  return texture;
};
const paintSkyTexture = (texture) => {
  const sky = texture?.userData?.sky;
  if (!sky || sky.painted) return texture;
  sky.painted = true;
  const canvas = texture.image;
  canvas.width = sky.width;
  canvas.height = sky.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return texture;
  sky.paint(ctx, sky.width, sky.height);
  if (sky.wash) paintPastelWash(ctx, sky.width, sky.height, sky.wash);
  texture.needsUpdate = true;
  return texture;
};
const gradientFallback = () =>
  canvasTexture((ctx, width, height) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#398bd1');
    gradient.addColorStop(0.58, '#83c9df');
    gradient.addColorStop(1, '#f4d69a');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  });
const grassFallback = () =>
  canvasTexture((ctx, width, height) => {
    ctx.fillStyle = '#65bd43';
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 180; i++) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      ctx.fillStyle = i % 3 ? '#86d94b' : '#4a9e3b';
      ctx.beginPath();
      ctx.ellipse(x, y, 2 + Math.random() * 5, 1 + Math.random() * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
/**
 * A cherry-blossom coin: five notched petals around a stamen ring. Drawn white
 * so the realm's own colour can be multiplied through it per level.
 */
const blossomCoinTexture = () =>
  canvasTexture((ctx, width, height) => {
    const cx = width / 2;
    const cy = height / 2;
    const petal = width * 0.46;
    const glow = ctx.createRadialGradient(cx, cy, width * 0.16, cx, cy, width * 0.5);
    glow.addColorStop(0, 'rgba(255,255,255,0.2)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 5; i += 1) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i / 5) * Math.PI * 2);
      const fill = ctx.createLinearGradient(0, 0, 0, -petal);
      fill.addColorStop(0, '#ffffff');
      fill.addColorStop(1, '#ece2f4');
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-petal * 0.6, -petal * 0.2, -petal * 0.48, -petal * 0.96, 0, -petal);
      ctx.bezierCurveTo(petal * 0.48, -petal * 0.96, petal * 0.6, -petal * 0.2, 0, 0);
      ctx.fill();
      // A soft rim keeps the flower shape readable once it is a small sprite.
      ctx.strokeStyle = 'rgba(120,96,146,0.5)';
      ctx.lineWidth = width * 0.018;
      ctx.stroke();
      // The notch in each petal tip is what makes it read as a cherry blossom.
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.ellipse(0, -petal * 1.03, petal * 0.17, petal * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#dcc9ec';
    ctx.beginPath();
    ctx.arc(cx, cy, width * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b9a3cc';
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * width * 0.048, cy + Math.sin(a) * width * 0.048, width * 0.014, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 256, 256);

/**
 * Candy ground skins, painted from the reference photographs: a glossy gummy
 * pour and a coarse sugar crust. Both are near-white luminance maps so each
 * realm's own colour multiplies through them and no realm changes its palette.
 */
const gummyGroundTexture = () =>
  canvasTexture((ctx, width, height) => {
    const base = ctx.createLinearGradient(0, 0, width, height);
    base.addColorStop(0, '#ffe6f6');
    base.addColorStop(0.5, '#f0d8ff');
    base.addColorStop(1, '#d8e6ff');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 90; i += 1) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      const r = 18 + Math.random() * 46;
      const jelly = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
      jelly.addColorStop(0, 'rgba(255,255,255,0.95)');
      jelly.addColorStop(0.5, 'rgba(255,150,220,0.6)');
      jelly.addColorStop(1, 'rgba(120,70,170,0.42)');
      ctx.fillStyle = jelly;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.7 + Math.random() * 0.3), Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      // The bright top edge is what makes each one read as set jelly.
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(x - r * 0.08, y - r * 0.18, r * 0.55, r * 0.3, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
  }, 512, 512);

const sugarGroundTexture = () =>
  canvasTexture((ctx, width, height) => {
    const base = ctx.createLinearGradient(0, 0, width, height);
    base.addColorStop(0, '#fff2fb');
    base.addColorStop(0.5, '#ffe0f2');
    base.addColorStop(1, '#f0e0ff');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 2600; i += 1) {
      ctx.fillStyle = i % 5 ? 'rgba(255,255,255,0.95)' : 'rgba(196,120,190,0.75)';
      ctx.beginPath();
      ctx.arc(Math.random() * width, Math.random() * height, 0.6 + Math.random() * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // A few larger crystals catch the light like the sugar in the photo.
    for (let i = 0; i < 46; i += 1) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x + 6, y);
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x, y + 6);
      ctx.stroke();
      ctx.restore();
    }
  }, 512, 512);

/**
 * Cosmic ground skins from the neon and nebula references: a rainbow swirl
 * pour and a star-flecked nebula. These carry their own colour, so the realm
 * colour is left at white whenever one is worn.
 */
const rainbowGroundTexture = () =>
  canvasTexture((ctx, width, height) => {
    ctx.fillStyle = '#120a1e';
    ctx.fillRect(0, 0, width, height);
    const cx = width * 0.5;
    const cy = height * 0.5;
    for (let r = 0; r < width * 0.82; r += 3) {
      const start = r * 0.09 + Math.sin(r * 0.05) * 1.6;
      ctx.strokeStyle = `hsl(${(r * 3.1) % 360} 78% 46%)`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx + Math.sin(r * 0.04) * 34, cy + Math.cos(r * 0.03) * 28, r, start, start + Math.PI * 1.62);
      ctx.stroke();
    }
    // A dark veil keeps the swirl a ground treatment rather than a carpet of
    // colour, so the pale runway and coins still read on top of it.
    ctx.fillStyle = 'rgba(9, 5, 18, 0.46)';
    ctx.fillRect(0, 0, width, height);
  }, 512, 512);

const nebulaGroundTexture = () =>
  canvasTexture((ctx, width, height) => {
    ctx.fillStyle = '#0a0a24';
    ctx.fillRect(0, 0, width, height);
    const clouds = ['#ff4fa8', '#3fe0d0', '#7a5cff', '#ff7ac8', '#2f9bff'];
    for (let i = 0; i < 26; i += 1) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      const r = 40 + Math.random() * 130;
      const color = clouds[i % clouds.length];
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.filter = 'blur(14px)';
      ctx.globalAlpha = 0.2 + Math.random() * 0.28;
      ctx.fillStyle = g;
      for (const dx of [-width, 0, width]) {
        ctx.beginPath();
        ctx.arc(x + dx, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (let i = 0; i < 900; i += 1) {
      const s = Math.random();
      ctx.fillStyle = s > 0.93 ? '#fff6c8' : s > 0.7 ? '#dff4ff' : 'rgba(226,236,255,0.7)';
      ctx.beginPath();
      ctx.arc(Math.random() * width, Math.random() * height, 0.5 + s * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 512, 512);

/**
 * Neon tile and ember vein ground skins, painted from the glowing squares and
 * the fractal fire tree. They carry their own colour, like the cosmic ones.
 */
const neonTilePainter = (ctx, width, height, veil) => {
  ctx.fillStyle = '#03040a';
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 150; i += 1) {
    const size = 16 + Math.random() * 62;
    const x = Math.random() * width;
    const y = Math.random() * height;
    const tilt = (Math.random() - 0.5) * 0.22;
    const g = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
    g.addColorStop(0, 'rgba(90,240,255,0.92)');
    g.addColorStop(0.55, 'rgba(28,170,255,0.78)');
    g.addColorStop(1, 'rgba(8,70,150,0.55)');
    for (const dx of [-width, 0, width]) {
      ctx.save();
      ctx.translate(x + dx, y);
      ctx.rotate(tilt);
      ctx.shadowColor = 'rgba(60,220,255,0.85)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = g;
      ctx.fillRect(-size / 2, -size / 2, size, size);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(8,14,22,0.95)';
      ctx.lineWidth = 3;
      ctx.strokeRect(-size / 2 - 1.5, -size / 2 - 1.5, size + 3, size + 3);
      ctx.restore();
    }
  }
  if (veil) {
    ctx.fillStyle = `rgba(4, 6, 14, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};
const pixelGroundTexture = () => canvasTexture((ctx, width, height) => neonTilePainter(ctx, width, height, 0.34), 512, 512);

const emberVeinPainter = (ctx, width, height, veil) => {
  ctx.fillStyle = '#080306';
  ctx.fillRect(0, 0, width, height);
  const branch = (x, y, len, angle, lineWidth, depth) => {
    if (depth <= 0 || len < 3) return;
    const x2 = x + Math.cos(angle) * len;
    const y2 = y + Math.sin(angle) * len;
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = `hsla(${8 + Math.random() * 28} 100% ${52 + depth * 4}% / 0.85)`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const fork = 0.45 + Math.random() * 0.5;
    branch(x2, y2, len * 0.7, angle - fork * 0.8, lineWidth * 0.68, depth - 1);
    branch(x2, y2, len * 0.7, angle + fork * 0.8, lineWidth * 0.68, depth - 1);
  };
  for (let i = 0; i < 7; i += 1) {
    const rootX = (i + 0.5) * (width / 7);
    for (const dx of [-width, 0, width]) {
      ctx.save();
      ctx.shadowColor = 'rgba(255,90,20,0.9)';
      ctx.shadowBlur = 10;
      branch(rootX + dx, height + 6, 40 + Math.random() * 34, -Math.PI / 2 + (Math.random() - 0.5) * 0.4, 4, 6);
      ctx.restore();
    }
  }
  // The pale blue trunks along the bottom of the photo.
  ctx.save();
  ctx.strokeStyle = 'rgba(150,230,255,0.55)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i += 1) {
    const x = Math.random() * width;
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.quadraticCurveTo(x + 12, height * 0.6, x + 26, height * 0.34);
    ctx.stroke();
  }
  ctx.restore();
  if (veil) {
    ctx.fillStyle = `rgba(6, 2, 4, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};
const emberGroundTexture = () => canvasTexture((ctx, width, height) => emberVeinPainter(ctx, width, height, 0.28), 512, 512);

/**
 * Light-column art from the beam and bokeh references: bright shafts pouring
 * down through a dark sky, with sparks (or bokeh discs) caught in them.
 */
const beamPainter = (ctx, width, height, { base, columns, specks = 0, bokeh = false, veil = 0 }) => {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < columns.length * 9; i += 1) {
    const x = Math.random() * width;
    const beamWidth = 3 + Math.random() * 20;
    const color = columns[i % columns.length];
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, 'rgba(255,255,255,0.8)');
    g.addColorStop(0.3, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = 0.22 + Math.random() * 0.4;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = g;
    for (const dx of [-width, 0, width]) ctx.fillRect(x + dx - beamWidth / 2, 0, beamWidth, height);
    ctx.restore();
  }
  if (bokeh) {
    const discs = ['#ff2fa8', '#ff6fd0', '#ffd0ea', '#ff8fdc'];
    for (let i = 0; i < 150; i += 1) {
      const x = Math.random() * width;
      const y = Math.random() * height;
      const r = 3 + Math.random() * 18;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const color = discs[i % discs.length];
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = 0.3 + Math.random() * 0.5;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  for (let i = 0; i < specks; i += 1) {
    const color = columns[i % columns.length];
    ctx.globalAlpha = 0.3 + Math.random() * 0.6;
    ctx.fillStyle = Math.random() < 0.22 ? '#ffffff' : color;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 0.6 + Math.random() * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(2, 4, 8, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

const lightGroundTexture = () =>
  canvasTexture((ctx, width, height) => beamPainter(ctx, width, height, {
    base: '#02070c',
    columns: ['#2fe8ff', '#7ff7ff', '#1f9fff'],
    specks: 500,
    veil: 0.42,
  }), 512, 512);

const roseGroundTexture = () =>
  canvasTexture((ctx, width, height) => beamPainter(ctx, width, height, {
    base: '#0a0208',
    columns: ['#ff2f9f', '#ff7fc8', '#ffd0ea'],
    specks: 300,
    bokeh: true,
    veil: 0.46,
  }), 512, 512);

/**
 * Rainbow beam art: coloured shafts that shift hue across the sky, with square
 * glints falling through them. The green/gold variant uses a narrower ramp.
 */
const rainbowBeamPainter = (ctx, width, height, { hueStart = 0, hueSpan = 320, veil = 0 } = {}) => {
  ctx.fillStyle = '#050208';
  ctx.fillRect(0, 0, width, height);
  // The ramps run backwards (green to pink through gold), so wrap negatives.
  const hueAt = (x) => (((hueStart + (x / width) * hueSpan) % 360) + 360) % 360;
  for (let i = 0; i < 74; i += 1) {
    const x = Math.random() * width;
    const beamWidth = 3 + Math.random() * 22;
    const hue = hueAt(x);
    const color = `hsl(${hue} 95% 60%)`;
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, `hsla(${hue} 95% 80% / 0.9)`);
    g.addColorStop(0.45, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = 0.24 + Math.random() * 0.45;
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = g;
    for (const dx of [-width, 0, width]) ctx.fillRect(x + dx - beamWidth / 2, 0, beamWidth, height);
    ctx.restore();
  }
  // The references are full of tiny square glints rather than round dust.
  for (let i = 0; i < 900; i += 1) {
    const x = Math.random() * width;
    const hue = hueAt(x);
    const size = 1 + Math.random() * 2.6;
    ctx.globalAlpha = 0.3 + Math.random() * 0.6;
    ctx.fillStyle = Math.random() < 0.26 ? '#ffffff' : `hsl(${hue} 100% 72%)`;
    ctx.fillRect(x, Math.random() * height, size, size * (Math.random() < 0.5 ? 1 : 2.4));
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(4, 2, 8, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Dark wooden planks washed with a rainbow, like the panelled reference. */
const rainbowWoodPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#161014';
  ctx.fillRect(0, 0, width, height);
  const plank = width / 7;
  for (let p = 0; p < 7; p += 1) {
    const x0 = p * plank;
    const hue = (p / 7) * 320;
    const g = ctx.createLinearGradient(x0, 0, x0 + plank, 0);
    g.addColorStop(0, `hsl(${hue} 68% 30%)`);
    g.addColorStop(0.5, `hsl(${(hue + 14) % 360} 78% 48%)`);
    g.addColorStop(1, `hsl(${(hue + 28) % 360} 68% 32%)`);
    ctx.fillStyle = g;
    ctx.fillRect(x0, 0, plank, height);
    // Grain, drawn as wandering dark lines down each plank.
    for (let i = 0; i < 34; i += 1) {
      const gx = x0 + Math.random() * plank;
      ctx.strokeStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.13})`;
      ctx.lineWidth = 0.8 + Math.random() * 2;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      for (let y = 0; y <= height; y += 22) ctx.lineTo(gx + Math.sin(y * 0.035 + i) * 2.6, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x0, 0, 2, height);
  }
  if (veil) {
    ctx.fillStyle = `rgba(6, 3, 8, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

const rainbowWoodGroundTexture = () => canvasTexture((ctx, width, height) => rainbowWoodPainter(ctx, width, height, 0.24), 512, 512);

/** Ripple lines that wander horizontally, drawn at a given alpha. */
const drawRipples = (ctx, width, height, { count, color, alpha, from = 0, to = 1, thickness = 2, wobble = 6 }) => {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i += 1) {
    const y = height * (from + Math.random() * (to - from));
    ctx.globalAlpha = alpha * (0.4 + Math.random() * 0.6);
    ctx.lineWidth = thickness * (0.6 + Math.random() * 0.9);
    ctx.beginPath();
    const phase = Math.random() * Math.PI * 2;
    const freq = 0.01 + Math.random() * 0.02;
    for (let x = -12; x <= width + 12; x += 12) {
      const yy = y + Math.sin(x * freq + phase) * wobble;
      if (x === -12) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
};

/** Pale pink water rolling to pink sand, foam bright along the break. */
const blushSurfPainter = (ctx, width, height, veil = 0) => {
  const water = ctx.createLinearGradient(0, 0, 0, height);
  water.addColorStop(0, '#ffc9e6');
  water.addColorStop(0.42, '#e0b6f2');
  water.addColorStop(0.72, '#a9d8ff');
  water.addColorStop(1, '#d9e9ff');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, width, height);
  drawRipples(ctx, width, height, { count: 130, color: '#ffffff', alpha: 0.22, to: 0.86, thickness: 2, wobble: 5 });
  drawRipples(ctx, width, height, { count: 90, color: '#ff9ecf', alpha: 0.16, to: 0.7, thickness: 3, wobble: 7 });
  // The break: a ragged white foam band rolling across the lower third.
  const breakY = height * 0.66;
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.9)';
  ctx.shadowBlur = 18;
  for (let i = 0; i < 90; i += 1) {
    const x = Math.random() * width;
    const r = 6 + Math.random() * 26;
    ctx.globalAlpha = 0.25 + Math.random() * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, breakY + Math.sin(x * 0.02) * 16 + (Math.random() - 0.5) * 26, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Wet pink sand along the very bottom.
  const sand = ctx.createLinearGradient(0, height * 0.86, 0, height);
  sand.addColorStop(0, 'rgba(255, 214, 232, 0)');
  sand.addColorStop(1, '#ffd2e4');
  ctx.fillStyle = sand;
  ctx.fillRect(0, height * 0.82, width, height * 0.18);
  if (veil) {
    ctx.fillStyle = `rgba(10, 4, 12, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Shallow water with an oil-slick sheen and star glints. */
const iridescentPoolPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#2f8fa8';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 70 + Math.random() * 190;
    const hue = (i * 47 + 200) % 360;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `hsla(${hue} 95% 70% / 0.55)`);
    g.addColorStop(0.55, `hsla(${(hue + 55) % 360} 95% 62% / 0.22)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
  drawRipples(ctx, width, height, { count: 150, color: '#d8fbff', alpha: 0.3, thickness: 2.4, wobble: 9 });
  drawRipples(ctx, width, height, { count: 70, color: '#ffffff', alpha: 0.16, thickness: 1.6, wobble: 14 });
  // Bright four-point glints on the ripples.
  for (let i = 0; i < 90; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 3 + Math.random() * 8;
    ctx.save();
    ctx.globalAlpha = 0.35 + Math.random() * 0.5;
    ctx.strokeStyle = Math.random() < 0.4 ? '#ffffff' : '#b6f6ff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s);
    ctx.lineTo(x, y + s);
    ctx.stroke();
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(4, 10, 16, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Clear water over pale stone: full-spectrum caustic webs. */
const rainbowCausticsPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#cfe8ef';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 150; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 22 + Math.random() * 60;
    const hue = ((x / width) * 300 + 10) % 360;
    ctx.globalAlpha = 0.08 + Math.random() * 0.14;
    ctx.strokeStyle = `hsl(${hue} 90% 62%)`;
    ctx.lineWidth = 2 + Math.random() * 5;
    ctx.beginPath();
    ctx.arc(x, y, r, Math.random() * Math.PI * 2, Math.PI * (0.9 + Math.random()));
    ctx.stroke();
  }
  ctx.restore();
  // Bright caustic filaments that catch the light.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 130; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const len = 10 + Math.random() * 26;
    const a = Math.random() * Math.PI * 2;
    ctx.globalAlpha = 0.3 + Math.random() * 0.4;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2 + Math.random() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5 - 5, x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
  drawRipples(ctx, width, height, { count: 60, color: '#ffffff', alpha: 0.14, thickness: 2, wobble: 8 });
  if (veil) {
    ctx.fillStyle = `rgba(8, 14, 20, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Turquoise surf under a peach sunset sky, glitter across the water. */
const sunlitSeaPainter = (ctx, width, height, veil = 0) => {
  const skyH = height * 0.3;
  const sky = ctx.createLinearGradient(0, 0, 0, skyH);
  sky.addColorStop(0, '#ffe0c4');
  sky.addColorStop(0.6, '#ffc9d8');
  sky.addColorStop(1, '#bfe4ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, skyH);
  for (let i = 0; i < 26; i += 1) {
    ctx.save();
    ctx.globalAlpha = 0.35 + Math.random() * 0.3;
    ctx.fillStyle = '#fff4ea';
    const cx = Math.random() * width;
    const cy = skyH * (0.1 + Math.random() * 0.7);
    for (let j = 0; j < 5; j += 1) {
      ctx.beginPath();
      ctx.arc(cx + (Math.random() - 0.5) * 46, cy + (Math.random() - 0.5) * 14, 8 + Math.random() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  const sea = ctx.createLinearGradient(0, skyH, 0, height);
  sea.addColorStop(0, '#6fe0dc');
  sea.addColorStop(0.4, '#36c6c8');
  sea.addColorStop(1, '#1f8fa8');
  ctx.fillStyle = sea;
  ctx.fillRect(0, skyH, width, height - skyH);
  drawRipples(ctx, width, height, { count: 120, color: '#ffffff', alpha: 0.24, from: 0.3, thickness: 2.2, wobble: 7 });
  drawRipples(ctx, width, height, { count: 80, color: '#bff6ff', alpha: 0.2, from: 0.3, thickness: 3, wobble: 5 });
  for (let i = 0; i < 220; i += 1) {
    const x = Math.random() * width;
    const y = skyH + Math.random() * (height - skyH);
    ctx.globalAlpha = 0.25 + Math.random() * 0.6;
    ctx.fillStyle = Math.random() < 0.3 ? '#fff4d8' : '#ffffff';
    const s = 1 + Math.random() * 2.4;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(6, 12, 14, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

const blushSurfGroundTexture = () => canvasTexture((ctx, width, height) => blushSurfPainter(ctx, width, height, 0.34), 512, 512);
const iridescentGroundTexture = () => canvasTexture((ctx, width, height) => iridescentPoolPainter(ctx, width, height, 0.44), 512, 512);
const causticsGroundTexture = () => canvasTexture((ctx, width, height) => rainbowCausticsPainter(ctx, width, height, 0.44), 512, 512);
const sunlitSeaGroundTexture = () => canvasTexture((ctx, width, height) => sunlitSeaPainter(ctx, width, height, 0.38), 512, 512);

/* ── pattern floors: candy, motifs and printed textures ─────────── */

const roundRect = (ctx, x, y, w, h, r) => {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
};

const starPath = (ctx, cx, cy, r, points = 5, inner = 0.44) => {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 ? r * inner : r;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
};

const heartPath = (ctx, cx, cy, s) => {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.42);
  ctx.bezierCurveTo(cx - s * 1.25, cy - s * 0.3, cx - s * 0.42, cy - s * 1.05, cx, cy - s * 0.42);
  ctx.bezierCurveTo(cx + s * 0.42, cy - s * 1.05, cx + s * 1.25, cy - s * 0.3, cx, cy + s * 0.42);
  ctx.closePath();
};

const CANDY_COLORS = ['#ff8a3a', '#ffd54a', '#5fd85f', '#3a8dff', '#ff4f7a', '#c46bff'];

/** Sugar-frosted gumdrops packed edge to edge. */
const gumdropPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#3a1030';
  ctx.fillRect(0, 0, width, height);
  const step = 64;
  for (let gy = -step; gy < height + step; gy += step * 0.8) {
    for (let gx = -step; gx < width + step; gx += step) {
      const x = gx + (Math.random() - 0.5) * 18;
      const y = gy + (Math.random() - 0.5) * 18;
      const r = 16 + Math.random() * 10;
      const color = CANDY_COLORS[(Math.random() * CANDY_COLORS.length) | 0];
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 1, x, y, r * 1.3);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, color);
      g.addColorStop(1, 'rgba(60,10,40,0.85)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.86, Math.random() * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Crystal coating: thousands of white grains.
  for (let i = 0; i < 5200; i += 1) {
    ctx.globalAlpha = 0.15 + Math.random() * 0.65;
    ctx.fillStyle = '#ffffff';
    const s = Math.random() < 0.85 ? 1 : 2;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(12, 4, 14, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Translucent gummy bears glowing against a warm backdrop. */
const gummyBearPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#8e1d2a');
  bg.addColorStop(0.5, '#5c1220');
  bg.addColorStop(1, '#3d0d16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff4d5e', '#3fe36a', '#ffd24a', '#3a7dff', '#8f4bff', '#f0f0f0'];
  for (let i = 0; i < 120; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 12 + Math.random() * 16;
    const color = tints[(Math.random() * tints.length) | 0];
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.random() * 0.35;
    ctx.translate(x, y);
    ctx.scale(s / 20, s / 20);
    // Head, ears, body and paws.
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, -12, 7, 0, Math.PI * 2);
    ctx.arc(-6, -17, 3.2, 0, Math.PI * 2);
    ctx.arc(6, -17, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, 3, 8.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-8, 0, 3.4, 5, -0.5, 0, Math.PI * 2);
    ctx.ellipse(8, 0, 3.4, 5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Glossy highlight.
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-2, -1, 2.6, 4.4, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(10, 2, 6, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pastel candy slabs in a grid, with motifs like the tiled reference. */
const candyTilePainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#ffe6f4';
  ctx.fillRect(0, 0, width, height);
  const pastels = ['#ffd3e8', '#d9e4ff', '#e8d9ff', '#d6f2e6', '#fff0cf'];
  const motifs = ['heart', 'star', 'bow', 'flower'];
  const w = width / 4;
  const h = height / 6;
  for (let row = 0; row < 6; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      const x = col * w + 5;
      const y = row * h + 5;
      const color = pastels[(row + col) % pastels.length];
      roundRect(ctx, x, y, w - 10, h - 10, 18);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      const kind = motifs[(row * 3 + col) % motifs.length];
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = ['#ff7fb4', '#ffd76a', '#c6a8ff', '#ffffff'][(row + col) % 4];
      const cx = x + (w - 10) / 2;
      const cy = y + (h - 10) / 2;
      if (kind === 'heart') {
        heartPath(ctx, cx, cy, 11);
        ctx.fill();
      } else if (kind === 'star') {
        starPath(ctx, cx, cy, 12);
        ctx.fill();
      } else if (kind === 'flower') {
        for (let p = 0; p < 5; p += 1) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.ellipse(cx, cy, 14, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  if (veil) {
    ctx.fillStyle = `rgba(12, 4, 12, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pink gingham hearts, like the printed wrapping reference. */
const ginghamHeartPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffd8ec');
  bg.addColorStop(0.5, '#e0c8f0');
  bg.addColorStop(1, '#ffd8ec');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const cell = width / 16;
  ctx.save();
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 16; i += 1) {
    ctx.fillStyle = i % 2 ? '#ff6fa8' : '#b03a7a';
    ctx.fillRect(i * cell, 0, cell, height);
    ctx.fillRect(0, i * cell, width, cell);
  }
  ctx.restore();
  const colors = ['#ff2f6a', '#ff8fb8', '#3a1a2a', '#ffffff', '#c65bd6'];
  for (let i = 0; i < 90; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 16 + Math.random() * 18;
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.random() * 0.5;
    heartPath(ctx, x, y, s);
    if (Math.random() < 0.45) {
      // Gingham heart: clip and lay a checker inside.
      ctx.save();
      ctx.clip();
      ctx.fillStyle = colors[(Math.random() * 2) | 0];
      ctx.fillRect(x - s, y - s, s * 2, s * 2);
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#ffffff';
      for (let c = -4; c < 4; c += 1) {
        ctx.fillRect(x - s + c * 9, y - s, 4.5, s * 2);
        ctx.fillRect(x - s, y - s + c * 9, s * 2, 4.5);
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      heartPath(ctx, x, y, s);
      ctx.stroke();
    } else {
      ctx.fillStyle = colors[(Math.random() * colors.length) | 0];
      ctx.fill();
    }
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(14, 4, 12, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Gold foil stars scattered over dark chocolate paper. */
const goldStarPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createRadialGradient(width / 2, height / 2, 20, width / 2, height / 2, width);
  bg.addColorStop(0, '#5d3c17');
  bg.addColorStop(1, '#2a1808');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.strokeStyle = 'rgba(20,10,2,0.6)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 40; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    ctx.beginPath();
    for (let s = 0; s < 6; s += 1) {
      ctx.moveTo(x + s * 9, y);
      ctx.lineTo(x + s * 9 + 60, y + 60);
    }
    ctx.stroke();
  }
  ctx.restore();
  const gold = ['#ffe9a8', '#ffc93c', '#ffdf7a'];
  for (let i = 0; i < 46; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 12 + Math.random() * 40;
    const color = gold[(Math.random() * gold.length) | 0];
    ctx.save();
    ctx.shadowColor = 'rgba(255,210,90,0.9)';
    ctx.shadowBlur = 16;
    starPath(ctx, x, y, r);
    if (Math.random() < 0.5) {
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }
  for (let i = 0; i < 2200; i += 1) {
    ctx.globalAlpha = 0.1 + Math.random() * 0.5;
    ctx.fillStyle = Math.random() < 0.4 ? '#ffe9a8' : '#8a5a22';
    const s = 1 + Math.random() * 2;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(12, 6, 2, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Magenta bokeh discs crossed by glowing light curves. */
const bokehRibbonPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#2a0a3a');
  bg.addColorStop(0.5, '#4a0f52');
  bg.addColorStop(1, '#0a1a4a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const discs = ['#ff3fa0', '#ff8a4a', '#8a4bff', '#3fa8ff', '#ff6fd0'];
  for (let i = 0; i < 90; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 12 + Math.random() * 54;
    const color = discs[(Math.random() * discs.length) | 0];
    const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, `${color}aa`);
    g.addColorStop(0.75, `${color}55`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i += 1) {
    const y = height * (0.15 + Math.random() * 0.7);
    ctx.strokeStyle = ['#ff6fd0', '#8a6bff', '#5fd0ff'][i % 3];
    ctx.lineWidth = 2 + Math.random() * 3;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(-10, y + 60);
    ctx.bezierCurveTo(width * 0.3, y - 80, width * 0.7, y + 80, width + 10, y - 40);
    ctx.stroke();
  }
  ctx.restore();
  if (veil) {
    ctx.fillStyle = `rgba(6, 2, 10, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Crimson light ribbons and dots on black. */
const redStreakPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#0a0004';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i += 1) {
    ctx.strokeStyle = `rgba(255, ${20 + ((Math.random() * 60) | 0)}, 40, ${0.3 + Math.random() * 0.5})`;
    ctx.lineWidth = 1 + Math.random() * 4;
    ctx.shadowColor = '#ff1030';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    const x0 = Math.random() * width;
    const y0 = Math.random() * height;
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(
      x0 + (Math.random() - 0.5) * 300, y0 + (Math.random() - 0.5) * 300,
      x0 + (Math.random() - 0.5) * 380, y0 + (Math.random() - 0.5) * 380,
      x0 + (Math.random() - 0.5) * 420, y0 + (Math.random() - 0.5) * 420
    );
    ctx.stroke();
  }
  for (let i = 0; i < 140; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.3 ? '#ffb0b0' : '#ff2a4a';
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 1 + Math.random() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(4, 0, 2, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Leopard print: black rosettes on cream. */
const leopardPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#f6f1e6');
  bg.addColorStop(1, '#e6ddc9');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 120; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 8 + Math.random() * 12;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#1a1410';
    // Rosette: a broken ring with a dark core.
    for (let p = 0; p < 3; p += 1) {
      const a = Math.random() * Math.PI * 2;
      const rr = r * (0.75 + Math.random() * 0.4);
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * rr, y + Math.sin(a) * rr, r * 0.55, r * 0.4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.5, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(10, 8, 4, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Neon paisley butterflies over near-black. */
const butterflyPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#0d0714';
  ctx.fillRect(0, 0, width, height);
  const wings = ['#b6ff3a', '#ff8a2a', '#ff4f7a', '#3fd0ff', '#c46bff', '#ffd54a'];
  for (let i = 0; i < 22; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 26 + Math.random() * 34;
    const color = wings[(Math.random() * wings.length) | 0];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((Math.random() - 0.5) * 1.2);
    ctx.globalAlpha = 0.8;
    for (const mirror of [-1, 1]) {
      ctx.save();
      ctx.scale(mirror, 1);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(s * 0.5, -s * 0.18, s * 0.5, s * 0.34, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(s * 0.4, s * 0.3, s * 0.38, s * 0.26, 0.5, 0, Math.PI * 2);
      ctx.fill();
      // Painted eye spot and dotted outline.
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s * 0.55, -s * 0.2, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff2f9f';
      ctx.beginPath();
      ctx.arc(s * 0.55, -s * 0.2, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(s * 0.5, -s * 0.18, s * 0.5, s * 0.34, -0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#1a1020';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.09, s * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(6, 2, 10, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Big halftone dots on black, with star-shaped gaps. */
const halftonePainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#12021c';
  ctx.fillRect(0, 0, width, height);
  const step = 44;
  for (let y = 0; y < height + step; y += step) {
    for (let x = 0; x < width + step; x += step) {
      const g = ctx.createRadialGradient(x, y, 2, x, y, step * 0.62);
      g.addColorStop(0, 'rgba(150, 40, 220, 0.95)');
      g.addColorStop(1, 'rgba(70, 10, 120, 0.55)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, step * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (veil) {
    ctx.fillStyle = `rgba(8, 2, 14, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Red cloud curls with white outlines on black. */
const redCloudPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#08060a';
  ctx.fillRect(0, 0, width, height);
  const cloud = (cx, cy, s) => {
    ctx.beginPath();
    ctx.moveTo(cx - s, cy);
    ctx.bezierCurveTo(cx - s * 1.1, cy - s * 0.7, cx - s * 0.35, cy - s * 0.95, cx - s * 0.1, cy - s * 0.55);
    ctx.bezierCurveTo(cx + s * 0.15, cy - s * 1.1, cx + s * 0.85, cy - s * 0.75, cx + s * 0.8, cy - s * 0.15);
    ctx.bezierCurveTo(cx + s * 1.25, cy + s * 0.1, cx + s * 1.0, cy + s * 0.6, cx + s * 0.45, cy + s * 0.55);
    ctx.bezierCurveTo(cx + s * 0.2, cy + s * 0.95, cx - s * 0.4, cy + s * 0.8, cx - s * 0.45, cy + s * 0.45);
    ctx.bezierCurveTo(cx - s * 0.95, cy + s * 0.55, cx - s * 1.15, cy + s * 0.15, cx - s, cy);
    ctx.closePath();
    ctx.fillStyle = '#b3121c';
    ctx.fill();
    ctx.strokeStyle = '#fff6f2';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Inner curl.
    ctx.beginPath();
    ctx.arc(cx + s * 0.18, cy - s * 0.1, s * 0.32, -0.4, Math.PI * 1.1);
    ctx.strokeStyle = 'rgba(255, 240, 236, 0.75)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  };
  for (let i = 0; i < 16; i += 1) {
    cloud(Math.random() * width, Math.random() * height, 30 + Math.random() * 40);
  }
  if (veil) {
    ctx.fillStyle = `rgba(4, 2, 4, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow spectrum with glossy drips and diagonal sparkle. */
const rainbowDripPainter = (ctx, width, height, veil = 0) => {
  const g = ctx.createLinearGradient(0, height, 0, 0);
  g.addColorStop(0, '#7cff5f');
  g.addColorStop(0.32, '#ffe84a');
  g.addColorStop(0.6, '#ff8a2a');
  g.addColorStop(0.8, '#ff2f9f');
  g.addColorStop(1, '#3fd0ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  // Drips running down the surface.
  for (let i = 0; i < 34; i += 1) {
    const x = Math.random() * width;
    const w = 8 + Math.random() * 20;
    const len = 30 + Math.random() * 130;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.roundRect(x, 0, w, len, 20);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + w / 2, len, w * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 60; i += 1) {
    ctx.save();
    ctx.globalAlpha = 0.25 + Math.random() * 0.4;
    ctx.fillStyle = '#ffffff';
    ctx.translate(Math.random() * width, Math.random() * height);
    ctx.rotate(Math.PI / 4);
    const s = 3 + Math.random() * 6;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(6, 4, 8, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Soft pastel checkerboard. */
const pastelCheckerPainter = (ctx, width, height, veil = 0) => {
  const g = ctx.createLinearGradient(0, 0, width, height);
  g.addColorStop(0, '#d9f7ee');
  g.addColorStop(0.4, '#dfe8ff');
  g.addColorStop(0.7, '#ffe0f2');
  g.addColorStop(1, '#d6f2e6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  const cell = width / 8;
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      if ((x + y) % 2) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  if (veil) {
    ctx.fillStyle = `rgba(10, 8, 12, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Fat glossy pastel stars on a lilac-to-blue wash. */
const puffyStarPainter = (ctx, width, height, veil = 0) => {
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, '#ffd9f2');
  g.addColorStop(0.5, '#d9c8ff');
  g.addColorStop(1, '#bfe4ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ffb3d9', '#8fe0ff', '#fff0a8', '#c6a8ff', '#a8f0d0'];
  for (let i = 0; i < 60; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 16 + Math.random() * 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((Math.random() - 0.5) * 0.8);
    const color = tints[(Math.random() * tints.length) | 0];
    ctx.shadowColor = 'rgba(255,255,255,0.8)';
    ctx.shadowBlur = 12;
    starPath(ctx, 0, 0, r);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#ffffff';
    starPath(ctx, -r * 0.15, -r * 0.2, r * 0.42);
    ctx.fill();
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(12, 8, 14, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Sugar-crusted gummy hearts packed together. */
const gummyHeartPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff8a3a');
  bg.addColorStop(0.5, '#ff4f7a');
  bg.addColorStop(1, '#8a4bff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ffd54a', '#3fd0ff', '#ff4f7a', '#ff8a3a', '#5fd85f', '#c46bff'];
  for (let i = 0; i < 110; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 20 + Math.random() * 22;
    const color = tints[(Math.random() * tints.length) | 0];
    ctx.save();
    ctx.rotate((Math.random() - 0.5) * 0.7);
    heartPath(ctx, x, y, s);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 4200; i += 1) {
    ctx.globalAlpha = 0.15 + Math.random() * 0.6;
    ctx.fillStyle = '#ffffff';
    const s = Math.random() < 0.85 ? 1 : 2;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(12, 6, 12, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rounded cloud puffs heaped into pastel banks, with optional arch, hills and stars. */
const cloudPuffPainter = (ctx, width, height, { palette, sky, puffs = 30, size = 110, arch = false, hills = false, stars = false, soft = 1 }) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, sky[0]);
  bg.addColorStop(0.55, sky[1] || sky[0]);
  bg.addColorStop(1, sky[2] || sky[0]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // A wide, low sun glow behind the banks.
  const glow = ctx.createRadialGradient(width * 0.28, height * 0.4, 20, width * 0.28, height * 0.4, width * 0.9);
  glow.addColorStop(0, 'rgba(255, 250, 225, 0.85)');
  glow.addColorStop(1, 'rgba(255, 250, 225, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  // Solid puffs: white crowns fading into the colour, with a shaded base, so
  // the banks read as cauliflower cloud rather than soft bubbles.
  const puffCluster = (cx, cy, s, color, alpha) => {
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha + 0.3);
    for (let i = 0; i < 11; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = s * (0.05 + Math.random() * 0.44);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r * 0.55;
      const rad = s * (0.24 + Math.random() * 0.26);
      const g = ctx.createLinearGradient(px, py - rad, px, py + rad * 0.9);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, color);
      g.addColorStop(1, 'rgba(120, 112, 160, 0.85)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  if (arch) {
    const cx = width * 0.66;
    const cy = height * 0.52;
    const bands = ['#ff9ecb', '#ffd27a', '#fff0a8', '#a8f0c0', '#a8dcff', '#c6a8ff'];
    for (let i = 0; i < bands.length; i += 1) {
      ctx.beginPath();
      ctx.arc(cx, cy, width * (0.34 + i * 0.035), Math.PI, Math.PI * 2);
      ctx.strokeStyle = bands[i];
      ctx.lineWidth = width * 0.035;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }
  for (let i = 0; i < puffs; i += 1) {
    const y = height * Math.random();
    const s = size * (0.5 + Math.random() * 0.9);
    puffCluster(
      Math.random() * width,
      y,
      s,
      palette[(Math.random() * palette.length) | 0],
      (0.55 + Math.random() * 0.4) * soft
    );
  }
  if (hills) {
    const waves = ['#ffe6f2', '#d6e4ff', '#e4d6ff', '#d6f2e6'];
    for (let i = 0; i < waves.length; i += 1) {
      const base = height * (0.66 + i * 0.09);
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width; x += 16) {
        ctx.lineTo(x, base + Math.sin(x * 0.012 + i) * 18);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = waves[i];
      ctx.fill();
    }
  }
  if (stars) {
    const tints = ['#fff0a8', '#ffb3d9', '#a8dcff', '#ffffff'];
    for (let i = 0; i < 70; i += 1) {
      ctx.save();
      ctx.globalAlpha = 0.6 + Math.random() * 0.4;
      starPath(ctx, Math.random() * width, Math.random() * height * 0.85, 4 + Math.random() * 9);
      ctx.fillStyle = tints[(Math.random() * tints.length) | 0];
      ctx.fill();
      ctx.restore();
    }
  }
};

/** Pastel castle cloudscape: spires, candy hills and a glittering river. */
const castleCloudPainter = (ctx, width, height) => {
  cloudPuffPainter(ctx, width, height, {
    palette: ['#ffd6ea', '#cfe4ff', '#e4d6ff', '#fff0d0'],
    sky: ['#cfe4ff', '#ffd6ea', '#e8d6ff'],
    puffs: 40,
    size: 110,
  });
  const tower = (x, baseY, w, hgt, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, baseY - hgt, w, hgt);
    ctx.beginPath();
    ctx.moveTo(x - w * 0.72, baseY - hgt);
    ctx.lineTo(x, baseY - hgt - w * 1.5);
    ctx.lineTo(x + w * 0.72, baseY - hgt);
    ctx.closePath();
    ctx.fill();
    // Glowing windows.
    ctx.fillStyle = 'rgba(255, 228, 150, 0.95)';
    for (let i = 0; i < 3; i += 1) {
      ctx.fillRect(x - w * 0.12, baseY - hgt + 14 + i * (hgt * 0.24), w * 0.24, hgt * 0.14);
    }
  };
  const groups = [
    { x: 0.2, s: 0.8, color: '#f6d8ea' },
    { x: 0.45, s: 1, color: '#f2d0e6' },
    { x: 0.7, s: 0.85, color: '#e8c8e4' },
    { x: 0.88, s: 0.6, color: '#dcc0dc' },
  ];
  const baseY = height * 0.62;
  for (const g of groups) {
    const x = width * g.x;
    const w = width * 0.055 * g.s;
    tower(x - w * 1.9, baseY, w * 0.8, height * 0.2 * g.s, g.color);
    tower(x - w * 0.9, baseY, w * 0.9, height * 0.26 * g.s, g.color);
    tower(x, baseY, w * 1.1, height * 0.3 * g.s, g.color);
    tower(x + w * 1.2, baseY, w * 0.85, height * 0.22 * g.s, g.color);
  }
  // Candy hills and a sparkling river running toward the viewer.
  const hill = ctx.createLinearGradient(0, baseY, 0, height);
  hill.addColorStop(0, '#ffd6ea');
  hill.addColorStop(1, '#e8c0e0');
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 20) ctx.lineTo(x, baseY + Math.sin(x * 0.014) * 14);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  const river = ctx.createLinearGradient(width * 0.5, baseY, width * 0.5, height);
  river.addColorStop(0, 'rgba(226, 214, 255, 0.9)');
  river.addColorStop(1, 'rgba(255, 232, 248, 0.95)');
  ctx.fillStyle = river;
  ctx.beginPath();
  ctx.moveTo(width * 0.42, baseY);
  ctx.quadraticCurveTo(width * 0.3, height * 0.8, width * 0.12, height);
  ctx.lineTo(width * 0.62, height);
  ctx.quadraticCurveTo(width * 0.52, height * 0.82, width * 0.6, baseY);
  ctx.closePath();
  ctx.fill();
  // Lollipops along the banks.
  const lollies = ['#ff8fc8', '#8fd8ff', '#c6a8ff', '#ffd27a'];
  for (let i = 0; i < 18; i += 1) {
    const x = Math.random() * width;
    const y = baseY + Math.random() * (height - baseY) * 0.7;
    const r = 5 + Math.random() * 9;
    ctx.strokeStyle = '#fff2fa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + r * 3);
    ctx.lineTo(x, y + r * 6);
    ctx.stroke();
    ctx.fillStyle = lollies[i % lollies.length];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 200; i += 1) {
    ctx.globalAlpha = 0.35 + Math.random() * 0.6;
    ctx.fillStyle = Math.random() < 0.4 ? '#fff6c8' : '#ffffff';
    const s = 1 + Math.random() * 2.4;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.globalAlpha = 1;
};

/** Kawaii rainbow sky: smiling sun, cheery clouds, stars, hearts and daisies. */
const sunnyRainbowPainter = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#8f7ae0');
  bg.addColorStop(0.4, '#ffb3d9');
  bg.addColorStop(0.75, '#ffd8b0');
  bg.addColorStop(1, '#ffe9d0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Two rainbow arcs.
  const arcs = [
    { cx: width * 0.52, cy: height * 0.5, r: width * 0.72, lw: width * 0.055 },
    { cx: width * 0.56, cy: height * 0.82, r: width * 0.55, lw: width * 0.04 },
  ];
  const bands = ['#ff8fb8', '#ffd27a', '#fff6a8', '#a8f0b0', '#8fd8ff', '#c6a8ff'];
  for (const arc of arcs) {
    for (let i = 0; i < bands.length; i += 1) {
      ctx.beginPath();
      ctx.arc(arc.cx, arc.cy, arc.r - i * arc.lw, Math.PI, Math.PI * 2);
      ctx.strokeStyle = bands[i];
      ctx.lineWidth = arc.lw;
      ctx.stroke();
    }
  }
  // Smiling sun.
  const sx = width * 0.17;
  const sy = height * 0.13;
  const sr = width * 0.072;
  ctx.save();
  ctx.shadowColor = 'rgba(255, 230, 120, 0.9)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffe066';
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(sx + Math.cos(a) * sr * 1.5, sy + Math.sin(a) * sr * 1.5, sr * 0.34, sr * 0.16, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#8a5a20';
  ctx.beginPath();
  ctx.arc(sx - sr * 0.32, sy - sr * 0.1, sr * 0.1, 0, Math.PI * 2);
  ctx.arc(sx + sr * 0.32, sy - sr * 0.1, sr * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a20';
  ctx.lineWidth = sr * 0.1;
  ctx.beginPath();
  ctx.arc(sx, sy + sr * 0.12, sr * 0.34, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // Cheery clouds with faces.
  const cloudFace = (cx, cy, s, color) => {
    ctx.fillStyle = color;
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.arc(cx + (Math.random() - 0.5) * s * 1.2, cy + (Math.random() - 0.5) * s * 0.5, s * (0.4 + Math.random() * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#b06080';
    ctx.lineWidth = s * 0.08;
    ctx.beginPath();
    ctx.arc(cx - s * 0.24, cy, s * 0.1, Math.PI, Math.PI * 2);
    ctx.arc(cx + s * 0.24, cy, s * 0.1, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy + s * 0.1, s * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  };
  cloudFace(width * 0.72, height * 0.34, width * 0.13, '#ffd0e4');
  cloudFace(width * 0.3, height * 0.6, width * 0.08, '#fff0d0');
  cloudFace(width * 0.5, height * 0.78, width * 0.11, '#ffe0f0');
  // Stars, hearts, bubbles and daisies.
  const bits = ['#fff6a8', '#ffffff', '#ff8fb8', '#c6a8ff', '#8fd8ff'];
  for (let i = 0; i < 90; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const color = bits[(Math.random() * bits.length) | 0];
    ctx.save();
    ctx.globalAlpha = 0.7 + Math.random() * 0.3;
    ctx.fillStyle = color;
    if (Math.random() < 0.5) {
      starPath(ctx, x, y, 4 + Math.random() * 8);
      ctx.fill();
    } else {
      heartPath(ctx, x, y, 4 + Math.random() * 7);
      ctx.fill();
    }
    ctx.restore();
  }
  for (let i = 0; i < 14; i += 1) {
    const x = Math.random() * width;
    const y = height * (0.75 + Math.random() * 0.25);
    const r = 8 + Math.random() * 10;
    ctx.fillStyle = ['#ff8fb8', '#ffd27a', '#ffffff'][i % 3];
    for (let p = 0; p < 6; p += 1) {
      const a = (p / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.42, r * 0.24, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
};

/** Neon cloudbanks in magenta and cyan against a violet night. */
const neonCloudPainter = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#180638');
  bg.addColorStop(0.45, '#3a0a5a');
  bg.addColorStop(1, '#0a1a3a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const tints = ['#ff3fb0', '#ff6fd0', '#3fd8ff', '#8a4bff', '#ff9a4a'];
  for (let i = 0; i < 34; i += 1) {
    const cx = Math.random() * width;
    const cy = height * (0.35 + Math.random() * 0.65);
    const s = 40 + Math.random() * 90;
    const color = tints[(Math.random() * tints.length) | 0];
    for (let j = 0; j < 8; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.6;
      const py = cy + (Math.random() - 0.5) * s * 0.8;
      const rad = s * (0.2 + Math.random() * 0.3);
      const g = ctx.createRadialGradient(px, py - rad * 0.4, rad * 0.1, px, py, rad);
      g.addColorStop(0, 'rgba(255,255,255,0.32)');
      g.addColorStop(0.32, `${color}aa`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // Four-point star sparkles.
  for (let i = 0; i < 46; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height * 0.7;
    const s = 4 + Math.random() * 12;
    ctx.save();
    ctx.globalAlpha = 0.65 + Math.random() * 0.35;
    ctx.strokeStyle = Math.random() < 0.4 ? '#ffffff' : '#ffe6ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s);
    ctx.lineTo(x, y + s);
    ctx.stroke();
    ctx.restore();
  }
};

/** Lilac moon over purple nebula cloud, with shooting stars. */
const moonVeilPainter = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#2a0a4a');
  bg.addColorStop(0.5, '#5a2a8a');
  bg.addColorStop(1, '#2a0a3a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Nebula clouds, lit from inside.
  const tints = ['#b06bff', '#8f4bd8', '#e0a8ff', '#7a3ac0'];
  for (let i = 0; i < 46; i += 1) {
    const cx = Math.random() * width;
    const cy = height * (0.25 + Math.random() * 0.75);
    const s = 50 + Math.random() * 100;
    const color = tints[(Math.random() * tints.length) | 0];
    for (let j = 0; j < 7; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.5;
      const py = cy + (Math.random() - 0.5) * s * 0.8;
      const rad = s * (0.2 + Math.random() * 0.3);
      const g = ctx.createRadialGradient(px, py - rad * 0.5, rad * 0.1, px, py, rad);
      g.addColorStop(0, 'rgba(255, 220, 255, 0.85)');
      g.addColorStop(0.4, `${color}bb`);
      g.addColorStop(1, 'rgba(20,0,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The moon.
  const mx = width * 0.68;
  const my = height * 0.16;
  const mr = width * 0.13;
  ctx.save();
  ctx.shadowColor = 'rgba(220, 190, 255, 0.95)';
  ctx.shadowBlur = 40;
  const mg = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
  mg.addColorStop(0, '#ffffff');
  mg.addColorStop(0.6, '#f0dcff');
  mg.addColorStop(1, '#c6a8f0');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#8f6bc0';
  for (let i = 0; i < 9; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * mr * 0.7;
    ctx.beginPath();
    ctx.arc(mx + Math.cos(a) * r, my + Math.sin(a) * r, mr * (0.08 + Math.random() * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Shooting stars and starfield.
  for (let i = 0; i < 7; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height * 0.6;
    const len = 40 + Math.random() * 70;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 240, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + len * 0.5);
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 320; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.3 ? '#ffe6ff' : '#ffffff';
    const s = 1 + Math.random() * 2.2;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.globalAlpha = 1;
};

/** Sheer pastel silk: soft bezier ribbons in mint, pink and cream. */
const silkPainter = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#cfe8ff');
  bg.addColorStop(0.45, '#ffd6ea');
  bg.addColorStop(1, '#d6f2e6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const silks = ['#ffd6ea', '#a8f0e0', '#fff2d8', '#d6c6ff', '#bfe4ff', '#ffffff'];
  for (let i = 0; i < 44; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const len = height * (0.4 + Math.random() * 0.8);
    const width2 = 46 + Math.random() * 110;
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.random() * 0.4;
    ctx.fillStyle = silks[(Math.random() * silks.length) | 0];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + len * 0.4, y - width2, x - len * 0.3, y - width2 * 1.6, x + len * 0.6, y - width2 * 2.2);
    ctx.bezierCurveTo(x - len * 0.1, y - width2 * 1.5, x + len * 0.2, y - width2 * 0.8, x, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Fine white folds catching the light.
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < 30; i += 1) {
    ctx.lineWidth = 1 + Math.random() * 3;
    const x = Math.random() * width;
    const y = Math.random() * height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 60, y - 90, x - 40, y - 150, x + 30, y - 230);
    ctx.stroke();
  }
  ctx.restore();
};

/** Pop-art burst: pie wedges of colour, white rays and confetti squares. */
const popArtPainter = (ctx, width, height, veil = 0) => {
  const cx = width * 0.5;
  const cy = height * 0.52;
  ctx.fillStyle = '#ffe4f2';
  ctx.fillRect(0, 0, width, height);
  const wedges = ['#ff1f4f', '#ff7a1f', '#ffe01f', '#4fd81f', '#1fb8ff', '#8a3fff', '#ff1fbf'];
  const count = 22;
  for (let i = 0; i < count; i += 1) {
    const a0 = (i / count) * Math.PI * 2;
    const a1 = ((i + 1) / count) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, width * 1.4, a0, a1);
    ctx.closePath();
    ctx.fillStyle = wedges[i % wedges.length];
    ctx.fill();
  }
  // White speed lines radiating out from the centre.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + Math.PI / count;
    ctx.lineWidth = 3 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40);
    ctx.lineTo(cx + Math.cos(a) * width * 1.3, cy + Math.sin(a) * width * 1.3);
    ctx.stroke();
  }
  // Confetti: little tilted cards and dots.
  const confetti = ['#ffffff', '#ffe01f', '#1fb8ff', '#ff1f4f', '#4fd81f', '#8a3fff'];
  for (let i = 0; i < 190; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.random() * 0.45;
    ctx.translate(x, y);
    ctx.rotate(Math.random() * Math.PI);
    ctx.fillStyle = confetti[(Math.random() * confetti.length) | 0];
    if (Math.random() < 0.55) {
      ctx.fillRect(-4, -6, 8, 12);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-4, -6, 8, 12);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 2 + Math.random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(10, 4, 10, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** A pick-and-mix floor: swirl lollipops, watermelon slices, striped candies. */
const sweetShopPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#fff3e6');
  bg.addColorStop(0.5, '#ffe0ee');
  bg.addColorStop(1, '#fff6dc');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const sugar = (count) => {
    for (let i = 0; i < count; i += 1) {
      ctx.globalAlpha = 0.2 + Math.random() * 0.5;
      ctx.fillStyle = '#ffffff';
      const s = Math.random() < 0.85 ? 1 : 2;
      ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
    }
    ctx.globalAlpha = 1;
  };
  // Swirl lollipops on sticks.
  for (let i = 0; i < 13; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 26 + Math.random() * 34;
    ctx.save();
    ctx.strokeStyle = '#fffaf5';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.8);
    ctx.lineTo(x + (Math.random() - 0.5) * 30, y + r * 2.6);
    ctx.stroke();
    const hue = Math.random() * 360;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = `hsl(${hue} 90% 72%)`;
    ctx.fill();
    ctx.strokeStyle = `hsl(${(hue + 40) % 360} 95% 92%)`;
    ctx.lineWidth = r * 0.16;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 5; a += 0.2) {
      const rr = (a / (Math.PI * 5)) * r * 0.92;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }
  // Watermelon slices.
  for (let i = 0; i < 8; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 30 + Math.random() * 26;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.random() * Math.PI);
    ctx.beginPath();
    ctx.arc(0, 0, r, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#f2557a';
    ctx.fill();
    ctx.strokeStyle = '#a8e08a';
    ctx.lineWidth = r * 0.16;
    ctx.stroke();
    ctx.fillStyle = '#2a1a20';
    for (let s = 0; s < 4; s += 1) {
      ctx.beginPath();
      ctx.ellipse(-r * 0.45 + s * r * 0.3, -r * 0.3, 2.4, 3.6, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Striped hard candies.
  const stripes = ['#ff4f6a', '#5fd85f', '#ffd24a', '#3f8bff', '#c46bff'];
  for (let i = 0; i < 30; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const w = 22 + Math.random() * 18;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.random() * Math.PI);
    ctx.fillStyle = '#fff8f0';
    ctx.beginPath();
    ctx.ellipse(0, 0, w, w * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = stripes[i % stripes.length];
    ctx.lineWidth = w * 0.18;
    for (let s = -2; s <= 2; s += 1) {
      ctx.beginPath();
      ctx.moveTo(s * w * 0.32 - w * 0.1, -w * 0.6);
      ctx.lineTo(s * w * 0.32 + w * 0.12, w * 0.6);
      ctx.stroke();
    }
    ctx.restore();
  }
  sugar(2600);
  if (veil) {
    ctx.fillStyle = `rgba(14, 6, 10, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Glossy pastel fruit on lavender. */
const pastelFruitPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#cfc2e8';
  ctx.fillRect(0, 0, width, height);
  const gloss = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, color);
    g.addColorStop(1, 'rgba(120, 96, 150, 0.75)');
    ctx.fillStyle = g;
  };
  const leaf = (x, y, s) => {
    ctx.fillStyle = '#a8f0c0';
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.45, -0.6, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 26; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 16 + Math.random() * 16;
    const kind = i % 5;
    ctx.save();
    if (kind === 0) {
      // Strawberry.
      ctx.beginPath();
      ctx.moveTo(x, y + r * 1.2);
      ctx.bezierCurveTo(x - r * 1.4, y - r * 0.2, x - r * 0.6, y - r * 1.3, x, y - r * 0.7);
      ctx.bezierCurveTo(x + r * 0.6, y - r * 1.3, x + r * 1.4, y - r * 0.2, x, y + r * 1.2);
      gloss(x, y, r, '#ff9ec6');
      ctx.fill();
      leaf(x, y - r * 0.85, r * 0.5);
      ctx.fillStyle = '#ffd0e0';
      for (let s = 0; s < 6; s += 1) {
        ctx.beginPath();
        ctx.arc(x - r * 0.5 + Math.random() * r, y - r * 0.2 + Math.random() * r * 0.9, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 1) {
      // Cherries on stems.
      gloss(x - r * 0.6, y + r * 0.4, r * 0.7, '#ff8fb8');
      ctx.beginPath();
      ctx.arc(x - r * 0.6, y + r * 0.4, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
      gloss(x + r * 0.6, y + r * 0.7, r * 0.7, '#ff8fb8');
      ctx.beginPath();
      ctx.arc(x + r * 0.6, y + r * 0.7, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a8e0c0';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.6, y - r * 0.2);
      ctx.quadraticCurveTo(x, y - r * 1.5, x + r * 0.6, y);
      ctx.stroke();
    } else if (kind === 2) {
      // Grape cluster.
      for (let s = 0; s < 9; s += 1) {
        const gx = x + ((s % 3) - 1) * r * 0.7 + (Math.random() - 0.5) * 4;
        const gy = y + (Math.floor(s / 3) - 1) * r * 0.65;
        gloss(gx, gy, r * 0.4, '#b48fe0');
        ctx.beginPath();
        ctx.arc(gx, gy, r * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 3) {
      // Watermelon slice.
      ctx.beginPath();
      ctx.arc(x, y, r * 1.2, Math.PI, Math.PI * 2);
      ctx.closePath();
      gloss(x, y - r * 0.3, r * 1.2, '#ff9ec6');
      ctx.fill();
      ctx.strokeStyle = '#9fe0b0';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#a06a90';
      for (let s = 0; s < 4; s += 1) {
        ctx.beginPath();
        ctx.arc(x - r * 0.6 + s * r * 0.4, y - r * 0.45, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Pineapple / banana blob.
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.8, r * 1.1, (Math.random() - 0.5) * 0.6, 0, Math.PI * 2);
      gloss(x, y, r, '#ffe08a');
      ctx.fill();
      ctx.strokeStyle = 'rgba(180, 140, 60, 0.5)';
      ctx.lineWidth = 1.6;
      for (let s = -2; s <= 2; s += 1) {
        ctx.beginPath();
        ctx.moveTo(x - r * 0.7, y + s * r * 0.35);
        ctx.lineTo(x + r * 0.7, y + s * r * 0.35 - r * 0.3);
        ctx.stroke();
      }
      leaf(x, y - r * 1.15, r * 0.5);
    }
    ctx.restore();
  }
  for (let i = 0; i < 120; i += 1) {
    ctx.globalAlpha = 0.4 + Math.random() * 0.5;
    ctx.fillStyle = ['#ffe9a8', '#a8e0ff', '#ffffff'][i % 3];
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 1.4 + Math.random() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(12, 8, 18, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow galaxy watercolour: planets, ringed worlds, moons and gold swirls. */
const galaxySwirlPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#b48fe0';
  ctx.fillRect(0, 0, width, height);
  const wash = ['#ff8fc8', '#8fd8ff', '#a8f0d0', '#c6a8ff', '#ffe08a', '#ffb0e0'];
  for (let i = 0; i < 26; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 70 + Math.random() * 150;
    const color = wash[(Math.random() * wash.length) | 0];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `${color}dd`);
    g.addColorStop(1, `${color}00`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Gold glitter ribbons.
  ctx.save();
  ctx.globalAlpha = 0.75;
  for (let i = 0; i < 5; i += 1) {
    const y = height * (0.15 + Math.random() * 0.7);
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 4 + Math.random() * 5;
    ctx.beginPath();
    ctx.moveTo(-20, y);
    ctx.bezierCurveTo(width * 0.3, y - 90, width * 0.6, y + 90, width + 20, y - 30);
    ctx.stroke();
  }
  ctx.restore();
  // Ringed planets.
  for (let i = 0; i < 10; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 12 + Math.random() * 20;
    const hue = Math.random() * 360;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.4 + Math.random() * 0.8);
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.9, r * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    const pg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(0.4, `hsl(${hue} 90% 72%)`);
    pg.addColorStop(1, `hsl(${hue} 80% 46%)`);
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Moons and stars.
  for (let i = 0; i < 12; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 10 + Math.random() * 14;
    ctx.save();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x + r * 0.55, y - r * 0.35, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 130; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    ctx.save();
    ctx.globalAlpha = 0.7 + Math.random() * 0.3;
    ctx.fillStyle = Math.random() < 0.35 ? '#ffffff' : '#ffe9a8';
    starPath(ctx, x, y, 2.5 + Math.random() * 5);
    ctx.fill();
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(10, 6, 16, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Kawaii 3D stickers: smiling clouds, hearts, rainbows, flowers and stars. */
const kawaiiStickerPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#e6d4ff');
  bg.addColorStop(0.5, '#ffd6ea');
  bg.addColorStop(1, '#d6e4ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const shiny = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, color);
    g.addColorStop(1, 'rgba(150, 120, 180, 0.7)');
    return g;
  };
  const face = (x, y, s) => {
    ctx.fillStyle = '#5a4058';
    ctx.beginPath();
    ctx.arc(x - s * 0.3, y, s * 0.09, 0, Math.PI * 2);
    ctx.arc(x + s * 0.3, y, s * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a4058';
    ctx.lineWidth = s * 0.08;
    ctx.beginPath();
    ctx.arc(x, y + s * 0.08, s * 0.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 150, 190, 0.6)';
    ctx.beginPath();
    ctx.arc(x - s * 0.44, y + s * 0.18, s * 0.12, 0, Math.PI * 2);
    ctx.arc(x + s * 0.44, y + s * 0.18, s * 0.12, 0, Math.PI * 2);
    ctx.fill();
  };
  const cloud = (x, y, s) => {
    ctx.fillStyle = shiny(x, y, s, '#ffffff');
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * s * 0.42, y + Math.sin(a) * s * 0.3, s * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    face(x, y - s * 0.02, s * 0.7);
  };
  const rainbow = (x, y, r) => {
    const bands = ['#ff9ec8', '#ffd27a', '#fff0a8', '#9fe0a8', '#8fd8ff', '#c6a8ff'];
    for (let i = 0; i < bands.length; i += 1) {
      ctx.beginPath();
      ctx.arc(x, y, r - i * r * 0.14, Math.PI, Math.PI * 2);
      ctx.strokeStyle = bands[i];
      ctx.lineWidth = r * 0.14;
      ctx.stroke();
    }
  };
  const flower = (x, y, s, color) => {
    ctx.fillStyle = shiny(x, y, s, color);
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5, s * 0.4, s * 0.24, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(x, y, s * 0.26, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 40; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 22 + Math.random() * 26;
    const kind = i % 5;
    ctx.save();
    if (kind === 0) {
      cloud(x, y, s);
    } else if (kind === 1) {
      ctx.fillStyle = shiny(x, y, s * 1.1, ['#ff9ec8', '#8fd8ff', '#ffe08a'][i % 3]);
      heartPath(ctx, x, y, s * 1.2);
      ctx.fill();
    } else if (kind === 2) {
      rainbow(x, y, s * 1.5);
    } else if (kind === 3) {
      flower(x, y, s, ['#8fd8ff', '#ffb3d9', '#c6a8ff'][i % 3]);
    } else {
      ctx.fillStyle = shiny(x, y, s, ['#ffe08a', '#ff9ec8', '#9fe0c0'][i % 3]);
      starPath(ctx, x, y, s * 0.9);
      ctx.fill();
    }
    ctx.restore();
  }
  for (let i = 0; i < 260; i += 1) {
    ctx.globalAlpha = 0.4 + Math.random() * 0.5;
    ctx.fillStyle = ['#ffffff', '#ffe9a8', '#ffb3d9', '#a8e0ff'][i % 4];
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 1.4 + Math.random() * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(14, 8, 16, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Crochet celestial: wool sun, moon, ringed planets and rainbows. */
const crochetPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#ffd6ea');
  bg.addColorStop(0.45, '#d6d0ff');
  bg.addColorStop(1, '#cfe8ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Yarn texture: thousands of short pale stitches over everything.
  const stitches = (count) => {
    for (let i = 0; i < count; i += 1) {
      ctx.globalAlpha = 0.06 + Math.random() * 0.12;
      ctx.strokeStyle = Math.random() < 0.5 ? '#ffffff' : '#8a7ab0';
      ctx.lineWidth = 1.4;
      const x = Math.random() * width;
      const y = Math.random() * height;
      const a = Math.random() * Math.PI;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  const yarn = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, color);
    g.addColorStop(1, 'rgba(120, 100, 160, 0.8)');
    ctx.fillStyle = g;
  };
  const face = (x, y, s) => {
    ctx.fillStyle = '#5a4058';
    ctx.beginPath();
    ctx.arc(x - s * 0.3, y, s * 0.1, 0, Math.PI * 2);
    ctx.arc(x + s * 0.3, y, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a4058';
    ctx.lineWidth = s * 0.08;
    ctx.beginPath();
    ctx.arc(x, y + s * 0.1, s * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  };
  // Sun with a yarn fringe.
  const sx = width * 0.72;
  const sy = height * 0.18;
  const sr = width * 0.1;
  yarn(sx, sy, sr, '#ffe08a');
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(sx + Math.cos(a) * sr * 1.4, sy + Math.sin(a) * sr * 1.4, sr * 0.3, sr * 0.14, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();
  face(sx, sy, sr);
  // Crescent moon.
  const mx = width * 0.22;
  const my = height * 0.16;
  const mr = width * 0.11;
  yarn(mx, my, mr, '#fff0c0');
  ctx.save();
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(mx + mr * 0.5, my - mr * 0.35, mr * 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Ringed planets.
  const planetTints = ['#ffc6e0', '#c6d4ff', '#ffe9b0', '#a8e0d0'];
  for (let i = 0; i < 7; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 20 + Math.random() * 26;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5 + Math.random());
    ctx.strokeStyle = 'rgba(255, 240, 210, 0.95)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.85, r * 0.65, 0, 0, Math.PI * 2);
    ctx.stroke();
    yarn(0, 0, r, planetTints[i % planetTints.length]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // Knitted stripes.
    ctx.globalAlpha = 0.35;
    for (let s = -1; s <= 1; s += 1) {
      ctx.fillStyle = i % 2 ? '#ff9ec8' : '#8fd8ff';
      ctx.fillRect(-r, s * r * 0.42, r * 2, r * 0.18);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  // Crochet rainbows.
  const bands = ['#ffc6e0', '#ffe9b0', '#c6f0d0', '#c6d4ff', '#e0c6ff'];
  for (let i = 0; i < 4; i += 1) {
    const x = Math.random() * width;
    const y = height * (0.55 + Math.random() * 0.4);
    const r = 50 + Math.random() * 60;
    for (let b = 0; b < bands.length; b += 1) {
      ctx.beginPath();
      ctx.arc(x, y, r - b * r * 0.16, Math.PI, Math.PI * 2);
      ctx.strokeStyle = bands[b];
      ctx.lineWidth = r * 0.17;
      ctx.stroke();
    }
  }
  stitches(6000);
  if (veil) {
    ctx.fillStyle = `rgba(16, 10, 18, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Kawaii sticker sheet: glossy teddies, bows, lollipops and stars. */
const teddyStickerPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#f0d0f8');
  bg.addColorStop(0.5, '#ffd6ea');
  bg.addColorStop(1, '#d8d0ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff9ec8', '#8fd8ff', '#9fe0b0', '#ffe08a', '#c6a8ff', '#ffb3a0'];
  const bear = (x, y, s, color) => {
    const g = ctx.createRadialGradient(x - s * 0.3, y - s * 0.4, s * 0.1, x, y, s * 1.2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, color);
    g.addColorStop(1, 'rgba(140, 110, 170, 0.7)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - s * 0.55, s * 0.36, 0, Math.PI * 2);
    ctx.arc(x - s * 0.32, y - s * 0.85, s * 0.16, 0, Math.PI * 2);
    ctx.arc(x + s * 0.32, y - s * 0.85, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y + s * 0.1, s * 0.44, s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - s * 0.42, y + s * 0.05, s * 0.16, s * 0.24, -0.5, 0, Math.PI * 2);
    ctx.ellipse(x + s * 0.42, y + s * 0.05, s * 0.16, s * 0.24, 0.5, 0, Math.PI * 2);
    ctx.fill();
    // Face.
    ctx.fillStyle = '#4a3040';
    ctx.beginPath();
    ctx.arc(x - s * 0.13, y - s * 0.6, s * 0.05, 0, Math.PI * 2);
    ctx.arc(x + s * 0.13, y - s * 0.6, s * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y - s * 0.45, s * 0.07, s * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 30; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 20 + Math.random() * 22;
    const color = tints[(Math.random() * tints.length) | 0];
    const kind = i % 4;
    ctx.save();
    if (kind === 0) {
      bear(x, y, s, color);
    } else if (kind === 1) {
      // Bow.
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x - s * 0.4, y, s * 0.42, s * 0.28, -0.4, 0, Math.PI * 2);
      ctx.ellipse(x + s * 0.4, y, s * 0.42, s * 0.28, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, s * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 2) {
      // Lollipop.
      ctx.strokeStyle = '#fffaf5';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + s * 0.4, y + s * 1.6);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, s * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = s * 0.1;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4; a += 0.25) {
        const rr = (a / (Math.PI * 4)) * s * 0.55;
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      starPath(ctx, x, y, s * 0.8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      starPath(ctx, x - s * 0.1, y - s * 0.12, s * 0.34);
      ctx.fill();
    }
    ctx.restore();
  }
  for (let i = 0; i < 220; i += 1) {
    ctx.globalAlpha = 0.4 + Math.random() * 0.5;
    ctx.fillStyle = ['#ffffff', '#ffe9a8', '#ffb3d9'][i % 3];
    starPath(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 4);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(14, 8, 16, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/* ── glowing skies: butterflies, lilac hearts, aurora, bubbles ───── */
const glowButterfly = (ctx, x, y, s, hue, alpha = 1) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((Math.random() - 0.5) * 1.2);
  ctx.globalAlpha = alpha;
  ctx.shadowColor = `hsla(${hue}, 100%, 88%, 1)`;
  ctx.shadowBlur = s * 0.32;
  const g = ctx.createLinearGradient(-s, -s, s, s);
  g.addColorStop(0, `hsla(${hue}, 100%, 92%, 0.98)`);
  g.addColorStop(0.55, `hsla(${hue + 30}, 95%, 78%, 0.9)`);
  g.addColorStop(1, `hsla(${hue + 60}, 90%, 70%, 0.72)`);
  // Butterfly silhouette: one sweeping upper wing and one lower wing per side.
  ctx.shadowBlur = 0;
  for (const side of [-1, 1]) {
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(side * s * 0.06, -s * 0.18);
    ctx.bezierCurveTo(side * s * 0.95, -s * 0.95, side * s * 1.25, -s * 0.05, side * s * 0.42, s * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = Math.max(1, s * 0.04);
    ctx.stroke();
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(side * s * 0.06, 0);
    ctx.bezierCurveTo(side * s * 0.8, s * 0.2, side * s * 0.85, s * 0.8, side * s * 0.26, s * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Body and antennae.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.11, s * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = Math.max(1, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.4);
  ctx.quadraticCurveTo(-s * 0.3, -s * 0.9, -s * 0.5, -s * 0.8);
  ctx.moveTo(0, -s * 0.4);
  ctx.quadraticCurveTo(s * 0.3, -s * 0.9, s * 0.5, -s * 0.8);
  ctx.stroke();
  ctx.restore();
};
const sparkleStar = (ctx, x, y, s, alpha = 1) => {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 2.2);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 240, 255, 0.35)');
  g.addColorStop(1, 'rgba(255, 220, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, s * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  starPath(ctx, 0, 0, s, 4, 0.16);
  ctx.fill();
  ctx.restore();
};

/** Glowing butterflies drifting through lilac and pink light. */
const butterflyGlowPainter = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#9a86e8');
  bg.addColorStop(0.35, '#c79ae8');
  bg.addColorStop(0.7, '#f0b8dd');
  bg.addColorStop(1, '#ffd8e0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Soft bokeh light.
  for (let i = 0; i < 90; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 8 + Math.random() * 40;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 245, 255, 0.5)');
    g.addColorStop(1, 'rgba(255, 230, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Biased toward the upper sky so the wings sit above the horizon, and larger
  // so they still read when the dome bends them around the camera.
  for (let i = 0; i < 54; i += 1) {
    const s = 14 + Math.random() * 34;
    glowButterfly(
      ctx,
      Math.random() * width,
      Math.pow(Math.random(), 1.7) * height * 0.82,
      s,
      [280, 300, 320, 260, 200][i % 5],
      0.62 + Math.random() * 0.38
    );
  }
  for (let i = 0; i < 170; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 1.6 + Math.random() * 5, 0.35 + Math.random() * 0.6);
  }
};

/** Lilac to pink dream sky with a crescent moon, hearts and bows. */
const lilacHeartSkyPainter = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#8f7ae0');
  bg.addColorStop(0.4, '#c096e0');
  bg.addColorStop(0.72, '#f0aed6');
  bg.addColorStop(1, '#ffd2d8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Edge cloud banks.
  const puff = (x, y, r, tone) => {
    for (let i = 0; i < 6; i += 1) {
      const px = x + (Math.random() - 0.5) * r * 2.4;
      const py = y + (Math.random() - 0.5) * r * 1.1;
      const rad = r * (0.35 + Math.random() * 0.5);
      const g = ctx.createRadialGradient(px, py - rad * 0.4, rad * 0.1, px, py, rad);
      g.addColorStop(0, 'rgba(255, 250, 255, 0.9)');
      g.addColorStop(0.5, tone);
      g.addColorStop(1, 'rgba(210, 160, 220, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  for (let i = 0; i < 12; i += 1) {
    puff(Math.random() * width, height * (0.62 + Math.random() * 0.42), 30 + Math.random() * 50, 'rgba(255, 214, 238, 0.85)');
  }
  // Pink heart cloud.
  const hx = width * 0.45;
  const hy = height * 0.28;
  puff(hx - width * 0.05, hy - height * 0.01, width * 0.05, 'rgba(255, 190, 224, 0.95)');
  puff(hx + width * 0.05, hy - height * 0.01, width * 0.05, 'rgba(255, 190, 224, 0.95)');
  puff(hx, hy + height * 0.03, width * 0.06, 'rgba(255, 190, 224, 0.95)');
  // Crescent moon.
  const mx = width * 0.78;
  const my = height * 0.14;
  const mr = width * 0.1;
  ctx.save();
  ctx.shadowColor = 'rgba(255, 245, 255, 0.9)';
  ctx.shadowBlur = 26;
  const mg = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.4, mr * 0.1, mx, my, mr);
  mg.addColorStop(0, '#ffffff');
  mg.addColorStop(0.7, '#fff4ff');
  mg.addColorStop(1, '#e8d0ff');
  // Even-odd crescent: no transparent holes in the dome texture.
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.arc(mx + mr * 0.55, my - mr * 0.3, mr * 0.92, 0, Math.PI * 2);
  ctx.fill('evenodd');
  ctx.restore();
  // Outlined hearts, stars and bows.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 14; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 10 + Math.random() * 18;
    if (i % 3 === 0) {
      heartPath(ctx, x, y, s * 2);
      ctx.stroke();
    } else if (i % 3 === 1) {
      starPath(ctx, x, y, s * 0.9);
      ctx.stroke();
    } else {
      // Bow outline.
      ctx.beginPath();
      ctx.ellipse(x - s * 0.55, y, s * 0.55, s * 0.36, -0.45, 0, Math.PI * 2);
      ctx.ellipse(x + s * 0.55, y, s * 0.55, s * 0.36, 0.45, 0, Math.PI * 2);
      ctx.arc(x, y, s * 0.22, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
  for (let i = 0; i < 150; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height * 0.8, 1.4 + Math.random() * 3.6, 0.3 + Math.random() * 0.6);
  }
};

/** Broad diagonal rainbow aurora ribbons over violet glitter. */
const rainbowAuroraPainter = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#4a5ac8');
  bg.addColorStop(0.5, '#6a5ad0');
  bg.addColorStop(1, '#3a4aa8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const bands = ['#6cd2ff', '#5fe8b8', '#ffe96a', '#ff8ac8', '#b98aff', '#7fb0ff'];
  // Diagonal ribbons: rotate the whole canvas so a simple long rectangle
  // reads as a wide aurora band with the gradient running across it.
  ctx.save();
  ctx.translate(width * 0.5, height * 0.5);
  ctx.rotate(-0.72);
  for (let i = 0; i < 9; i += 1) {
    const bandW = 46 + Math.random() * 62;
    const y = -height * 0.85 + i * height * 0.18;
    const color = bands[i % bands.length];
    const color2 = bands[(i + 2) % bands.length];
    const g = ctx.createLinearGradient(0, y, 0, y + bandW);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.22, `${color}cc`);
    g.addColorStop(0.5, `${color2}dd`);
    g.addColorStop(0.78, `${color}bb`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-width * 1.4, y, width * 2.8, bandW);
    // Thin bright core down the middle of the ribbon.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(-width * 1.4, y + bandW * 0.44, width * 2.8, bandW * 0.1);
  }
  ctx.restore();
  // Glitter haze.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4200; i += 1) {
    ctx.globalAlpha = 0.1 + Math.random() * 0.35;
    ctx.fillStyle = Math.random() < 0.4 ? '#fff0ff' : '#ffffff';
    const s = 1 + Math.random() * 2;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.restore();
  for (let i = 0; i < 90; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 6, 0.4 + Math.random() * 0.6);
  }
};

/** Pastel iridescent wash with soap bubbles and glitter dust. */
const bubbleShinePainter = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffd2e4');
  bg.addColorStop(0.3, '#c8f0e4');
  bg.addColorStop(0.55, '#ffe4cf');
  bg.addColorStop(0.8, '#d6d0ff');
  bg.addColorStop(1, '#bfeaff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 26; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 60 + Math.random() * 150;
    const color = ['#ffb8d8', '#a8f0dc', '#ffe0b0', '#c6b8ff'][i % 4];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `${color}88`);
    g.addColorStop(1, `${color}00`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 22; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 8 + Math.random() * 30;
    ctx.save();
    // Iridescent interior.
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    g.addColorStop(0.45, 'rgba(190, 235, 255, 0.18)');
    g.addColorStop(0.8, 'rgba(255, 200, 235, 0.3)');
    g.addColorStop(1, 'rgba(220, 255, 240, 0.5)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.stroke();
    // Rainbow sheen inside the rim.
    ctx.strokeStyle = 'rgba(255, 200, 240, 0.55)';
    ctx.lineWidth = Math.max(1, r * 0.14);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.82, Math.PI * 0.9, Math.PI * 1.7);
    ctx.stroke();
    // Specular highlight.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, y - r * 0.4, r * 0.2, r * 0.12, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 2600; i += 1) {
    ctx.globalAlpha = 0.15 + Math.random() * 0.6;
    ctx.fillStyle = ['#ffffff', '#fff2c0', '#ffd0e8', '#d0f0ff'][i % 4];
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 0.8 + Math.random() * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

/** Ground version of the butterfly glow: big glowing wings underfoot. */
const butterflyGlowFloorPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#c9a6ee');
  bg.addColorStop(0.5, '#e8b6e4');
  bg.addColorStop(1, '#c2c4f4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 130; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 10 + Math.random() * 34;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 245, 255, 0.4)');
    g.addColorStop(1, 'rgba(255, 230, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 40; i += 1) {
    glowButterfly(ctx, Math.random() * width, Math.random() * height, 10 + Math.random() * 26, [280, 300, 320, 200][i % 4], 0.5 + Math.random() * 0.4);
  }
  for (let i = 0; i < 300; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.6;
    ctx.fillStyle = Math.random() < 0.4 ? '#fff2ff' : '#ffffff';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.6 + Math.random() * 1.6, 1.6 + Math.random() * 1.6);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(16, 8, 24, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Vivid watercolour nebula: magenta, orange, blue and green with stardust. */
const nebulaWashPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#2a1a6a';
  ctx.fillRect(0, 0, width, height);
  const washes = ['#ff3fae', '#ff9a3f', '#3f8fff', '#3fe0c0', '#d03fff', '#ffcf4a'];
  for (let i = 0; i < 70; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 40 + Math.random() * 130;
    const color = washes[(Math.random() * washes.length) | 0];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `${color}dd`);
    g.addColorStop(0.55, `${color}77`);
    g.addColorStop(1, `${color}00`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Neon arcs inside the clouds.
  for (let i = 0; i < 10; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 60 + Math.random() * 140;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = washes[i % washes.length];
    ctx.lineWidth = 6 + Math.random() * 12;
    ctx.beginPath();
    ctx.arc(x, y, r, Math.random() * Math.PI, Math.random() * Math.PI + 1.6);
    ctx.stroke();
    ctx.restore();
  }
  // Dense stardust.
  for (let i = 0; i < 5200; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.8;
    ctx.fillStyle = Math.random() < 0.25 ? '#fff6c0' : '#ffffff';
    const s = 0.9 + Math.random() * 2.4;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 60; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 5, 0.5 + Math.random() * 0.5);
  }
  if (veil) {
    ctx.fillStyle = `rgba(10, 6, 24, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Puff clouds with a colour wash on top so night and vapour skies stay moody. */
const cloudGlowPainter = (opts, top, bottom) => (ctx, width, height) => {
  cloudPuffPainter(ctx, width, height, opts);
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, top);
  g.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
};

/** Cloud bank floor: the puff painter with a matching dark veil. */
const cloudBankFloor = (opts) => (ctx, width, height, veil = 0) => {
  cloudPuffPainter(ctx, width, height, opts);
  if (veil) {
    ctx.fillStyle = `rgba(8, 4, 18, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Paint a layer on its own canvas, then draw it back with blur so it reads soft. */
const softLayer = (width, height, blur, paint) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  return (ctx) => {
    ctx.save();
    // Scale the blur with the canvas so a 512 floor tile reads like the 1024 sky.
    ctx.filter = `blur(${(blur * width) / 1024}px)`;
    ctx.drawImage(canvas, 0, 0);
    ctx.restore();
  };
};

/** Pastel tie-dye: soft overlapping starbursts in mint, pink, lilac and peach. */
const pastelBurstPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffd6f0');
  bg.addColorStop(0.35, '#cfe8ff');
  bg.addColorStop(0.68, '#d6ffe8');
  bg.addColorStop(1, '#ffe6cc');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const burst = (cx, cy, rays, blur) => {
    softLayer(width, height, blur, (layer) => {
      const colours = ['#ff9ad6', '#8fe8ff', '#a8f2c4', '#ffe08a', '#c9a8ff', '#ffb8a8'];
      const far = Math.max(width, height) * 1.3;
      for (let i = 0; i < rays; i += 1) {
        const a0 = (i / rays) * Math.PI * 2;
        const a1 = a0 + (Math.PI * 2 / rays) * (0.5 + Math.random() * 0.4);
        const col = colours[(Math.random() * colours.length) | 0];
        const g = layer.createRadialGradient(cx, cy, 0, cx, cy, far);
        g.addColorStop(0, `${col}00`);
        g.addColorStop(0.18, `${col}ff`);
        g.addColorStop(0.7, `${col}cc`);
        g.addColorStop(1, `${col}00`);
        layer.fillStyle = g;
        layer.beginPath();
        layer.moveTo(cx, cy);
        layer.arc(cx, cy, far, a0, a1);
        layer.closePath();
        layer.fill();
      }
    })(ctx);
  };
  burst(width * 0.5, height * 0.44, 26, 12);
  burst(width * 0.6, height * 0.62, 19, 24);
  // Pale bloom where the rays cross, like the light centre of a tie-dye.
  for (const [cx, cy, r] of [[width * 0.5, height * 0.44, 70], [width * 0.6, height * 0.62, 52]]) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  // Fine grain keeps the wash from turning into flat colour bands.
  for (let i = 0; i < 2600; i += 1) {
    ctx.globalAlpha = 0.05 + Math.random() * 0.14;
    ctx.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#ffd6f4';
    const s = 1 + Math.random() * 2;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(16, 8, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Glossy rainbow ribbons: bright bands, glitter trails and lens flares. */
const rainbowGlossPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff8ad0');
  bg.addColorStop(0.28, '#ffd08a');
  bg.addColorStop(0.5, '#8affc0');
  bg.addColorStop(0.72, '#8ae0ff');
  bg.addColorStop(1, '#c08aff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const bands = ['#ff5ac0', '#ffb43f', '#6cf06a', '#3fe0ff', '#7a8aff', '#d06cff'];
  ctx.save();
  ctx.translate(width * 0.5, height * 0.5);
  ctx.rotate(-0.38);
  for (let i = 0; i < 11; i += 1) {
    const y = -height * 0.95 + i * height * 0.19 + Math.random() * 10;
    const bw = 34 + Math.random() * 48;
    const c1 = bands[i % bands.length];
    const c2 = bands[(i + 2) % bands.length];
    const g = ctx.createLinearGradient(0, y, 0, y + bw);
    g.addColorStop(0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.2, `${c2}dd`);
    g.addColorStop(0.44, `${c1}ff`);
    g.addColorStop(0.56, 'rgba(255, 255, 255, 0.8)');
    g.addColorStop(0.72, `${c1}ff`);
    g.addColorStop(0.92, `${c2}bb`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-width * 1.2, y);
    ctx.bezierCurveTo(-width * 0.4, y - 44, width * 0.3, y + 50, width * 1.2, y - 24);
    ctx.lineTo(width * 1.2, y - 24 + bw);
    ctx.bezierCurveTo(width * 0.3, y + 50 + bw, -width * 0.4, y - 44 + bw, -width * 1.2, y + bw);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Glitter trails riding the ribbons.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5200; i += 1) {
    ctx.globalAlpha = 0.15 + Math.random() * 0.55;
    ctx.fillStyle = Math.random() < 0.4 ? '#fff2b0' : '#ffffff';
    const s = 1 + Math.random() * 2.4;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.restore();
  for (let i = 0; i < 7; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 40 + Math.random() * 50;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    g.addColorStop(1, 'rgba(255, 240, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 40; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 12, 0.5 + Math.random() * 0.5);
  }
  if (veil) {
    ctx.fillStyle = `rgba(16, 8, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow marble pour: wavy glossy stripes with gold glitter veins. */
const marbleSwirlPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff6ec8');
  bg.addColorStop(0.3, '#ffb43f');
  bg.addColorStop(0.55, '#7af0a8');
  bg.addColorStop(0.8, '#5ad0ff');
  bg.addColorStop(1, '#c06cff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const bands = ['#ff2fa8', '#ff7a2f', '#ffe03f', '#5cf06a', '#2fd8ff', '#7a6cff', '#d05cff'];
  const stripes = 11;
  const wave = (t, i) => Math.sin(t * Math.PI * 2.2 + i * 0.9) * 46 + Math.sin(t * Math.PI * 5.1 + i * 1.7) * 18;
  for (let i = 0; i < stripes; i += 1) {
    const x0 = (i / stripes) * width - width * 0.12;
    const w = (width / stripes) * (1.05 + Math.random() * 0.45);
    const c = bands[i % bands.length];
    const g = ctx.createLinearGradient(x0, 0, x0 + w, 0);
    g.addColorStop(0, `${c}00`);
    g.addColorStop(0.26, `${c}ff`);
          g.addColorStop(0.52, 'rgba(255, 255, 255, 0.9)');
    g.addColorStop(0.78, `${c}ff`);
    g.addColorStop(1, `${c}00`);
    ctx.fillStyle = g;
    ctx.beginPath();
    const pts = 28;
    for (let p = 0; p <= pts; p += 1) {
      const t = p / pts;
      const x = x0 + wave(t, i);
      if (p === 0) ctx.moveTo(x, t * height);
      else ctx.lineTo(x, t * height);
    }
    for (let p = pts; p >= 0; p -= 1) {
      const t = p / pts;
      ctx.lineTo(x0 + w + wave(t, i), t * height);
    }
    ctx.closePath();
    ctx.fill();
  }
  // Deep seams between the pours, so the marble reads as polished stone
  // instead of one flat rainbow.
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i <= stripes; i += 1) {
    const x0 = (i / stripes) * width;
    ctx.strokeStyle = 'rgba(96, 30, 120, 0.6)';
    ctx.lineWidth = 9 + Math.random() * 13;
    ctx.beginPath();
    for (let p = 0; p <= 28; p += 1) {
      const t = p / 28;
      const x = x0 + wave(t, i) + 10;
      if (p === 0) ctx.moveTo(x, 0);
      else ctx.lineTo(x, t * height);
    }
    ctx.stroke();
  }
  ctx.restore();
  // Gold glitter veins between the pours.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < stripes + 2; i += 1) {
    const x0 = (i / stripes) * width;
    for (let p = 0; p < 150; p += 1) {
      const t = p / 150;
      ctx.globalAlpha = 0.3 + Math.random() * 0.6;
      ctx.fillStyle = Math.random() < 0.5 ? '#ffe6a0' : '#fffbe0';
      const s = 1.2 + Math.random() * 2.6;
      ctx.fillRect(x0 + wave(t, i) + (Math.random() - 0.5) * 26, t * height, s, s);
    }
  }
  for (let i = 0; i < 3800; i += 1) {
    ctx.globalAlpha = 0.1 + Math.random() * 0.4;
    ctx.fillStyle = Math.random() < 0.45 ? '#fff0b8' : '#ffffff';
    const s = 1 + Math.random() * 2;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.restore();
  for (let i = 0; i < 34; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 3 + Math.random() * 9, 0.45 + Math.random() * 0.5);
  }
  if (veil) {
    ctx.fillStyle = `rgba(16, 8, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow spiral vortex: glittery arms turning into a bright centre. */
const rainbowSpiralPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffd0ee');
  bg.addColorStop(0.4, '#cfe4ff');
  bg.addColorStop(0.75, '#d6d0ff');
  bg.addColorStop(1, '#ffd6e8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxR = Math.hypot(width, height) * 0.5;
  const arms = 4;
  ctx.save();
  ctx.lineCap = 'round';
  for (let arm = 0; arm < arms; arm += 1) {
    const offset = (arm / arms) * Math.PI * 2;
    for (let s = 0; s < 110; s += 1) {
      const t = s / 110;
      const t2 = (s + 1) / 110;
      const a1 = offset + t * Math.PI * 1.9;
      const a2 = offset + t2 * Math.PI * 1.9;
      const r1 = 10 + t * maxR;
      const r2 = 10 + t2 * maxR;
      ctx.globalAlpha = 0.5 + 0.5 * t;
      ctx.strokeStyle = `hsl(${(t * 330 + arm * 44) % 360} 95% 70%)`;
      ctx.lineWidth = 14 + t * 26;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1 * 0.86);
      ctx.lineTo(cx + Math.cos(a2) * r2, cy + Math.sin(a2) * r2 * 0.86);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Bright core.
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.3);
  core.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  core.addColorStop(0.5, 'rgba(255, 250, 255, 0.3)');
  core.addColorStop(1, 'rgba(255, 240, 255, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(cx - maxR * 0.3, cy - maxR * 0.3, maxR * 0.6, maxR * 0.6);
  // Stardust over the whole swirl.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5200; i += 1) {
    ctx.globalAlpha = 0.12 + Math.random() * 0.6;
    ctx.fillStyle = Math.random() < 0.45 ? '#fff4c0' : '#ffffff';
    const s = 1 + Math.random() * 2.4;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.restore();
  for (let i = 0; i < 60; i += 1) {
    const ang = Math.random() * Math.PI * 2;
    const r = Math.random() * maxR * 0.95;
    sparkleStar(ctx, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.86, 2 + Math.random() * 6, 0.4 + Math.random() * 0.6);
  }
  if (veil) {
    ctx.fillStyle = `rgba(16, 8, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Glossy candy shading used by the candy floors. */
const candyGloss = (ctx, x, y, r, color) => {
  const g = ctx.createRadialGradient(x - r * 0.32, y - r * 0.4, r * 0.08, x, y, r * 1.12);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, color);
  g.addColorStop(1, 'rgba(158, 126, 190, 0.55)');
  return g;
};

const candyHeartShape = (ctx, x, y, s) => {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.75);
  ctx.bezierCurveTo(x - s * 1.3, y - s * 0.15, x - s * 0.55, y - s * 1.1, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.55, y - s * 1.1, x + s * 1.3, y - s * 0.15, x, y + s * 0.75);
  ctx.closePath();
};

/** Cheery glossy gummy bear with a little face. */
const candyBear = (ctx, x, y, s, color) => {
  ctx.save();
  ctx.fillStyle = candyGloss(ctx, x, y - s * 0.1, s * 1.3, color);
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.34, s * 0.44, s * 0.42, 0, 0, Math.PI * 2);
  ctx.arc(x, y - s * 0.3, s * 0.4, 0, Math.PI * 2);
  ctx.arc(x - s * 0.34, y - s * 0.6, s * 0.17, 0, Math.PI * 2);
  ctx.arc(x + s * 0.34, y - s * 0.6, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.44, y + s * 0.18, s * 0.14, s * 0.22, -0.5, 0, Math.PI * 2);
  ctx.ellipse(x + s * 0.44, y + s * 0.18, s * 0.14, s * 0.22, 0.5, 0, Math.PI * 2);
  ctx.ellipse(x - s * 0.2, y + s * 0.66, s * 0.16, s * 0.13, 0, 0, Math.PI * 2);
  ctx.ellipse(x + s * 0.2, y + s * 0.66, s * 0.16, s * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(74, 44, 66, 0.92)';
  ctx.beginPath();
  ctx.arc(x - s * 0.13, y - s * 0.34, s * 0.05, 0, Math.PI * 2);
  ctx.arc(x + s * 0.13, y - s * 0.34, s * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.18, s * 0.07, s * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 44, 66, 0.7)';
  ctx.lineWidth = Math.max(1, s * 0.035);
  ctx.beginPath();
  ctx.arc(x, y - s * 0.22, s * 0.11, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  ctx.restore();
};

const candyBow = (ctx, x, y, s, color) => {
  ctx.save();
  ctx.fillStyle = candyGloss(ctx, x, y, s, color);
  ctx.beginPath();
  ctx.ellipse(x - s * 0.42, y, s * 0.4, s * 0.26, -0.38, 0, Math.PI * 2);
  ctx.ellipse(x + s * 0.42, y, s * 0.4, s * 0.26, 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - s * 0.1, y + s * 0.05);
  ctx.lineTo(x - s * 0.5, y + s * 0.72);
  ctx.lineTo(x - s * 0.08, y + s * 0.44);
  ctx.lineTo(x + s * 0.08, y + s * 0.44);
  ctx.lineTo(x + s * 0.5, y + s * 0.72);
  ctx.lineTo(x + s * 0.1, y + s * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const candyLolli = (ctx, x, y, s, color) => {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 252, 250, 0.95)';
  ctx.lineWidth = Math.max(2, s * 0.14);
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.5);
  ctx.lineTo(x + s * 0.34, y + s * 1.6);
  ctx.stroke();
  ctx.fillStyle = candyGloss(ctx, x, y, s, color);
  ctx.beginPath();
  ctx.arc(x, y, s * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = Math.max(1.4, s * 0.09);
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 5; a += 0.2) {
    const rr = (a / (Math.PI * 5)) * s * 0.58;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (a === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
};

const candyFlower = (ctx, x, y, s, color) => {
  ctx.save();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * s * 0.42;
    const py = y + Math.sin(a) * s * 0.42;
    ctx.fillStyle = candyGloss(ctx, px, py, s * 0.5, color);
    ctx.beginPath();
    ctx.ellipse(px, py, s * 0.3, s * 0.24, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(x, y, s * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

/** Candy cuddle sheet: glossy bears, bows, lollipops, flowers and hearts. */
const candyCuddlePainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffd9ee');
  bg.addColorStop(0.45, '#efd8ff');
  bg.addColorStop(1, '#ffd9e6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 24; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 20 + Math.random() * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const tints = ['#ff6cb0', '#4fc4ff', '#8ae07a', '#ffc040', '#b07aff', '#ff9a80'];
  for (let i = 0; i < 64; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 18 + Math.random() * 24;
    const color = tints[(Math.random() * tints.length) | 0];
    const kind = i % 7;
    if (kind === 0 || kind === 1) {
      candyBear(ctx, x, y, s, color);
    } else if (kind === 2) {
      candyBow(ctx, x, y, s, color);
    } else if (kind === 3) {
      candyLolli(ctx, x, y, s * 0.9, color);
    } else if (kind === 4) {
      candyFlower(ctx, x, y, s * 0.9, color);
    } else if (kind === 5) {
      ctx.fillStyle = candyGloss(ctx, x, y, s, color);
      candyHeartShape(ctx, x, y, s * 0.85);
      ctx.fill();
    } else {
      ctx.fillStyle = candyGloss(ctx, x, y, s * 0.9, color);
      starPath(ctx, x, y, s * 0.8);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      starPath(ctx, x - s * 0.1, y - s * 0.12, s * 0.3);
      ctx.fill();
    }
  }
  // Tiny hearts and stars between the big sweets.
  for (let i = 0; i < 90; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 4 + Math.random() * 6;
    ctx.fillStyle = tints[(Math.random() * tints.length) | 0];
    if (i % 2) {
      candyHeartShape(ctx, x, y, s);
    } else {
      starPath(ctx, x, y, s);
    }
    ctx.fill();
  }
  for (let i = 0; i < 900; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 30; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 5, 0.35 + Math.random() * 0.5);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 8, 18, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Candy fruit sheet: glossy strawberries, cherries, grapes, melon, kiwi and banana. */
const candyFruitPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#e2d6f6');
  bg.addColorStop(0.55, '#dccbf4');
  bg.addColorStop(1, '#e6d2f8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const leaf = (x, y, s) => {
    ctx.fillStyle = '#a8f0c0';
    ctx.beginPath();
    ctx.ellipse(x, y, s, s * 0.45, -0.6, 0, Math.PI * 2);
    ctx.ellipse(x + s * 1.1, y, s, s * 0.45, 0.6, 0, Math.PI * 2);
    ctx.fill();
  };
  const cols = 5;
  const rows = 6;
  const tints = ['#ff9ec6', '#ff9ec6', '#c6a0ee', '#ffb0c0', '#c8f0a8', '#ffe08a'];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = (c + 0.5) * (width / cols) + (Math.random() - 0.5) * 18;
      const y = (r + 0.5) * (height / rows) + (Math.random() - 0.5) * 18;
      const s = 18 + Math.random() * 9;
      const kind = (r * cols + c) % 6;
      ctx.save();
      if (kind === 0) {
        // Strawberry.
        ctx.beginPath();
        ctx.moveTo(x, y + s * 1.2);
        ctx.bezierCurveTo(x - s * 1.35, y - s * 0.2, x - s * 0.6, y - s * 1.3, x, y - s * 0.7);
        ctx.bezierCurveTo(x + s * 0.6, y - s * 1.3, x + s * 1.35, y - s * 0.2, x, y + s * 1.2);
        ctx.fillStyle = candyGloss(ctx, x, y, s * 1.2, '#ff9ec6');
        ctx.fill();
        leaf(x, y - s * 0.85, s * 0.42);
        ctx.fillStyle = '#fff0f6';
        for (let d = 0; d < 7; d += 1) {
          ctx.beginPath();
          ctx.arc(x - s * 0.5 + Math.random() * s, y - s * 0.1 + Math.random() * s * 0.9, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 1) {
        // Cherry pair.
        ctx.strokeStyle = '#a8e0c0';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(x - s * 0.5, y - s * 0.2);
        ctx.quadraticCurveTo(x, y - s * 1.5, x + s * 0.5, y - s * 0.1);
        ctx.stroke();
        for (const [dx, dy] of [[-0.5, 0.45], [0.5, 0.6]]) {
          ctx.fillStyle = candyGloss(ctx, x + dx * s, y + dy * s, s * 0.8, '#ff8fb8');
          ctx.beginPath();
          ctx.arc(x + dx * s, y + dy * s, s * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 2) {
        // Grapes.
        for (let g = 0; g < 9; g += 1) {
          const gx = x + ((g % 3) - 1) * s * 0.62;
          const gy = y + (Math.floor(g / 3) - 1) * s * 0.58;
          ctx.fillStyle = candyGloss(ctx, gx, gy, s * 0.42, '#c6a0ee');
          ctx.beginPath();
          ctx.arc(gx, gy, s * 0.38, 0, Math.PI * 2);
          ctx.fill();
        }
        leaf(x, y - s * 1.1, s * 0.4);
      } else if (kind === 3) {
        // Watermelon slice.
        ctx.beginPath();
        ctx.arc(x, y, s * 1.15, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fillStyle = candyGloss(ctx, x, y - s * 0.3, s * 1.2, '#ff9ec6');
        ctx.fill();
        ctx.strokeStyle = '#9fe0b0';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#7a5a86';
        for (let d = 0; d < 4; d += 1) {
          ctx.beginPath();
          ctx.ellipse(x - s * 0.6 + d * s * 0.4, y - s * 0.5, 1.6, 2.6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 4) {
        // Kiwi slice.
        ctx.fillStyle = candyGloss(ctx, x, y, s, '#c8f0a8');
        ctx.beginPath();
        ctx.arc(x, y, s * 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#8fd8a0';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.fillStyle = '#f4fff0';
        ctx.beginPath();
        ctx.arc(x, y, s * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5a7a4a';
        for (let d = 0; d < 8; d += 1) {
          const a = (d / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, 1.4, 2.2, a, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Banana.
        ctx.beginPath();
        ctx.moveTo(x - s * 0.9, y - s * 0.7);
        ctx.quadraticCurveTo(x - s * 0.9, y + s * 0.9, x + s * 0.95, y + s * 0.55);
        ctx.quadraticCurveTo(x + s * 0.1, y + s * 0.2, x - s * 0.4, y - s * 0.75);
        ctx.closePath();
        ctx.fillStyle = candyGloss(ctx, x, y, s, '#ffe08a');
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  // Sugar pearls between the fruit.
  for (let i = 0; i < 60; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 3 + Math.random() * 4;
    ctx.fillStyle = candyGloss(ctx, x, y, r, tints[(Math.random() * tints.length) | 0]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 700; i += 1) {
    ctx.globalAlpha = 0.15 + Math.random() * 0.45;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.3, 1.3);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 24, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Candy star sheet: fat shiny pastel stars with sparkles. */
const candyStarPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffb0dd');
  bg.addColorStop(0.5, '#c8b4ff');
  bg.addColorStop(1, '#a8dcff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ffa8d0', '#8fe4ff', '#ffe08a', '#c9a8ff', '#a8f0d0'];
  for (let i = 0; i < 46; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 14 + Math.random() * 30;
    const color = tints[(Math.random() * tints.length) | 0];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((Math.random() - 0.5) * 1.1);
    ctx.lineJoin = 'round';
    ctx.fillStyle = candyGloss(ctx, 0, 0, r, color);
    starPath(ctx, 0, 0, r);
    ctx.fill();
    ctx.lineWidth = r * 0.24;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = '#ffffff';
    starPath(ctx, -r * 0.14, -r * 0.18, r * 0.34);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 800; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 46; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 3 + Math.random() * 7, 0.4 + Math.random() * 0.5);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 24, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow gummy sheet: see-through bears, soap bubbles and sprinkles. */
const rainbowGummyPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffb8e0');
  bg.addColorStop(0.3, '#c8f8d8');
  bg.addColorStop(0.55, '#a8e0ff');
  bg.addColorStop(0.8, '#d0b8ff');
  bg.addColorStop(1, '#ffc8d8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff7aa8', '#ffb347', '#7ae08a', '#5ac8ff', '#a87aff', '#ff8ad0'];
  // Soap bubbles behind the bears.
  for (let i = 0; i < 26; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 10 + Math.random() * 26;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fill();
  }
  for (let i = 0; i < 38; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 22 + Math.random() * 22;
    ctx.globalAlpha = 0.95;
    candyBear(ctx, x, y, s, tints[(Math.random() * tints.length) | 0]);
    ctx.globalAlpha = 1;
  }
  // Sprinkles.
  ctx.save();
  for (let i = 0; i < 110; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.random() * Math.PI);
    ctx.fillStyle = tints[(Math.random() * tints.length) | 0];
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-4, -1.4, 8, 2.8);
    ctx.restore();
  }
  ctx.restore();
  for (let i = 0; i < 800; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 54; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 5, 0.35 + Math.random() * 0.5);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 8, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Marshmallow swirl sheet: soft-serve curls, sugar grain and pink marshmallow cubes. */
const marshmallowSwirlPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffb4de');
  bg.addColorStop(0.38, '#d8bcff');
  bg.addColorStop(0.7, '#aed4ff');
  bg.addColorStop(1, '#ffbce4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const bands = ['#ff8ecb', '#ffc2e6', '#b493f0', '#7ec0ff', '#ffe0f2', '#c9a8ff'];
  // Soft-serve curls: fat spirals of shifting pastel cream.
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    const cx = ((i % 3) + 0.5) * (width / 3) + (Math.random() - 0.5) * 46;
    const cy = (Math.floor(i / 3) + 0.5) * (height / 2) + (Math.random() - 0.5) * 46;
    const turns = 3.2 + Math.random() * 0.9;
    const maxR = width * (0.18 + Math.random() * 0.06);
    // Shadowed base so the curl sits on the cream instead of floating.
    ctx.fillStyle = 'rgba(176, 140, 200, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx + 6, cy + 10, maxR * 1.02, maxR * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    let prev = null;
    for (let a = 0; a < Math.PI * 2 * turns; a += 0.07) {
      const t = a / (Math.PI * 2 * turns);
      const r = maxR * t;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.88;
      if (prev) {
        ctx.strokeStyle = bands[Math.floor(t * bands.length + i * 2) % bands.length];
        ctx.lineWidth = width * 0.1 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(prev[0], prev[1]);
        ctx.lineTo(x, y);
        ctx.stroke();
        // Shade under the ridge, then a bright crest line.
        ctx.strokeStyle = 'rgba(168, 120, 190, 0.22)';
        ctx.lineWidth = width * 0.022 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(prev[0], prev[1] + width * 0.036);
        ctx.lineTo(x, y + width * 0.036);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = Math.max(1.8, width * 0.016 * (1 - t * 0.45));
        ctx.beginPath();
        ctx.moveTo(prev[0], prev[1] - width * 0.026);
        ctx.lineTo(x, y - width * 0.026);
        ctx.stroke();
      }
      prev = [x, y];
    }
    // Wet sheen across the curl.
    const sheen = ctx.createRadialGradient(cx - maxR * 0.34, cy - maxR * 0.5, 2, cx, cy, maxR * 1.05);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.16)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 1.02, 0, Math.PI * 2);
    ctx.fill();
    // Soft cream lumps that catch the light.
    for (let k = 0; k < 12; k += 1) {
      const a = Math.random() * Math.PI * 2;
      const rr = maxR * (0.2 + Math.random() * 0.75);
      const lx = cx + Math.cos(a) * rr;
      const ly = cy + Math.sin(a) * rr * 0.88;
      const lr = 5 + Math.random() * 8;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.ellipse(lx, ly, lr, lr * 0.6, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Soft sugar grain over the cream.
  for (let i = 0; i < 3200; i += 1) {
    ctx.globalAlpha = 0.12 + Math.random() * 0.5;
    ctx.fillStyle = Math.random() < 0.72 ? '#ffffff' : '#c9a8ff';
    const s = 0.8 + Math.random() * 1.8;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.globalAlpha = 1;
  // Pink and blue marshmallow cubes.
  const marshmallow = (x, y, s, rot, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(150, 120, 180, 0.3)';
    ctx.beginPath();
    ctx.roundRect(-s * 0.5 + s * 0.12, -s * 0.5 + s * 0.16, s, s, s * 0.24);
    ctx.fill();
    ctx.fillStyle = candyGloss(ctx, 0, -s * 0.1, s * 0.85, color);
    ctx.beginPath();
    ctx.roundRect(-s * 0.5, -s * 0.5, s, s * 0.94, s * 0.24);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.roundRect(-s * 0.36, -s * 0.38, s * 0.5, s * 0.24, s * 0.12);
    ctx.fill();
    // Sugar dust on the top face.
    for (let i = 0; i < 12; i += 1) {
      ctx.globalAlpha = 0.3 + Math.random() * 0.4;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-s * 0.44 + Math.random() * s * 0.88, -s * 0.44 + Math.random() * s * 0.8, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  };
  for (let i = 0; i < 22; i += 1) {
    marshmallow(
      Math.random() * width,
      Math.random() * height,
      32 + Math.random() * 24,
      (Math.random() - 0.5) * 0.8,
      Math.random() < 0.5 ? '#bcdcff' : '#ffc4e4'
    );
  }
  // Little 3D stars tucked in the cream.
  for (let i = 0; i < 26; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 5 + Math.random() * 6;
    ctx.fillStyle = candyGloss(ctx, x, y, s, Math.random() < 0.5 ? '#ffb0dc' : '#d6c4ff');
    starPath(ctx, x, y, s);
    ctx.fill();
  }
  for (let i = 0; i < 26; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 5, 0.4 + Math.random() * 0.5);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Buttercream sheet: palette-knife frosting smears with fat sugar stars. */
const buttercreamPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#fff8ec');
  bg.addColorStop(0.5, '#ffe6f2');
  bg.addColorStop(1, '#ece6ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const creams = ['#fff2e0', '#ffc2dc', '#b8dcff', '#b8f0d0', '#d8c4ff', '#ffe0a8'];
  // Wide knife strokes: a fat smear with a ridge of light on top.
  ctx.lineCap = 'round';
  for (let i = 0; i < 56; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const len = 90 + Math.random() * 150;
    const ang = -0.8 + Math.random() * 1.6;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    const w = 46 + Math.random() * 34;
    const color = creams[(Math.random() * creams.length) | 0];
    ctx.strokeStyle = 'rgba(170, 140, 190, 0.2)';
    ctx.lineWidth = w + 6;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 7);
    ctx.quadraticCurveTo(x + dx * 0.5 - dy * 0.18 + 4, y + dy * 0.5 + dx * 0.18 + 7, x + dx + 4, y + dy + 7);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dx * 0.5 - dy * 0.18, y + dy * 0.5 + dx * 0.18, x + dx, y + dy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.46)';
    ctx.lineWidth = w * 0.26;
    ctx.beginPath();
    ctx.moveTo(x - dy * 0.12, y + dx * 0.12);
    ctx.quadraticCurveTo(
      x + dx * 0.5 - dy * 0.2,
      y + dy * 0.5 + dx * 0.2,
      x + dx - dy * 0.1,
      y + dy + dx * 0.1
    );
    ctx.stroke();
    // Tool ridge lines at the end of the stroke.
    ctx.strokeStyle = 'rgba(160, 130, 190, 0.18)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k += 1) {
      ctx.beginPath();
      ctx.moveTo(x + dx - dy * 0.04 * k, y + dy + dx * 0.04 * k);
      ctx.lineTo(x + dx - dy * 0.14 - dy * 0.04 * k, y + dy + dx * 0.14 + dx * 0.04 * k);
      ctx.stroke();
    }
  }
  // Chunky stars standing on the frosting.
  const starTints = ['#b0d8ff', '#ffb8da', '#ffeeb0', '#b8f0cc', '#d0b8ff'];
  for (let i = 0; i < 40; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 9 + Math.random() * 13;
    const color = starTints[(Math.random() * starTints.length) | 0];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((Math.random() - 0.5) * 1.2);
    ctx.lineJoin = 'round';
    ctx.fillStyle = 'rgba(150, 120, 180, 0.3)';
    starPath(ctx, r * 0.16, r * 0.2, r);
    ctx.fill();
    ctx.fillStyle = candyGloss(ctx, 0, 0, r, color);
    starPath(ctx, 0, 0, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = r * 0.12;
    starPath(ctx, 0, 0, r * 0.96);
    ctx.stroke();
    ctx.restore();
  }
  // Sugar pearls and sprinkles on the cream.
  for (let i = 0; i < 130; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 1.6 + Math.random() * 4.2;
    ctx.fillStyle = candyGloss(ctx, x, y, r, starTints[(Math.random() * starTints.length) | 0]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 200; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.4;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 20, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow road sheet: chunky candy rainbows that end in kawaii clouds. */
const rainbowRoadPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#e4d0ff');
  bg.addColorStop(0.5, '#ffd6ea');
  bg.addColorStop(1, '#d0e8ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const bands = ['#ff9ec8', '#ffcf8a', '#fff2a8', '#a8ecc0', '#9fd8ff', '#c4a8ff'];
  const face = (x, y, s) => {
    ctx.fillStyle = '#6a4c62';
    ctx.beginPath();
    ctx.arc(x - s * 0.28, y, s * 0.075, 0, Math.PI * 2);
    ctx.arc(x + s * 0.28, y, s * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6a4c62';
    ctx.lineWidth = Math.max(1, s * 0.07);
    ctx.beginPath();
    ctx.arc(x, y + s * 0.1, s * 0.17, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 150, 190, 0.55)';
    ctx.beginPath();
    ctx.arc(x - s * 0.44, y + s * 0.16, s * 0.11, 0, Math.PI * 2);
    ctx.arc(x + s * 0.44, y + s * 0.16, s * 0.11, 0, Math.PI * 2);
    ctx.fill();
  };
  const cloud = (x, y, s) => {
    ctx.fillStyle = candyGloss(ctx, x, y - s * 0.15, s * 1.2, '#fffaf8');
    ctx.beginPath();
    ctx.arc(x - s * 0.58, y + s * 0.1, s * 0.4, 0, Math.PI * 2);
    ctx.arc(x, y - s * 0.18, s * 0.55, 0, Math.PI * 2);
    ctx.arc(x + s * 0.58, y + s * 0.1, s * 0.4, 0, Math.PI * 2);
    ctx.arc(x, y + s * 0.3, s * 0.44, 0, Math.PI * 2);
    ctx.fill();
    face(x, y + s * 0.02, s * 0.8);
  };
  // Rainbow lanes, each with a cloud at both ends.
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const cx = (col + 0.5) * (width / 2) + (row % 2 ? 26 : -26);
      const cy = (row + 0.52) * (height / 3);
      const r = width * 0.19;
      for (let i = 0; i < bands.length; i += 1) {
        const rr = r - i * r * 0.13;
        ctx.strokeStyle = bands[i];
        ctx.lineWidth = r * 0.13;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, rr, Math.PI * 1.04, Math.PI * 1.96);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = r * 0.04;
        ctx.beginPath();
        ctx.arc(cx, cy, rr + r * 0.03, Math.PI * 1.08, Math.PI * 1.7);
        ctx.stroke();
      }
      cloud(cx - r * 1.02, cy + r * 0.04, 30 + Math.random() * 8);
      cloud(cx + r * 1.02, cy + r * 0.04, 30 + Math.random() * 8);
    }
  }
  // Hearts, bows, flowers and stars between the rainbows.
  for (let i = 0; i < 44; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 12 + Math.random() * 16;
    const color = bands[(Math.random() * bands.length) | 0];
    if (i % 4 === 0) {
      candyHeartShape(ctx, x, y, s * 0.85);
      ctx.fillStyle = candyGloss(ctx, x, y, s, color);
      ctx.fill();
    } else if (i % 4 === 1) {
      candyBow(ctx, x, y, s * 0.9, i % 8 === 1 ? '#ff9ec8' : '#a8c8ff');
    } else if (i % 4 === 2) {
      candyFlower(ctx, x, y, s * 0.75, i % 8 === 2 ? '#a8d8ff' : '#ffc8e4');
    } else {
      ctx.fillStyle = candyGloss(ctx, x, y, s, i % 8 === 3 ? '#ffe08a' : color);
      starPath(ctx, x, y, s * 0.8);
      ctx.fill();
    }
  }
  for (let i = 0; i < 180; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.55;
    ctx.fillStyle = ['#ffffff', '#ffe6f0', '#d8e8ff'][i % 3];
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 1.6 + Math.random() * 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 30; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 6, 0.4 + Math.random() * 0.5);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Crochet rainbow sheet: wool rainbows, yarn clouds and crochet stars. */
const crochetRainbowPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffd0ea');
  bg.addColorStop(0.35, '#e0ccff');
  bg.addColorStop(0.68, '#c8dcff');
  bg.addColorStop(1, '#d0f0e0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const yarn = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.32, r * 0.1, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, color);
    g.addColorStop(1, 'rgba(206, 194, 224, 0.6)');
    return g;
  };
  const bands = ['#ffb8d8', '#ffdc9a', '#fff4bc', '#b8ecc8', '#a8d8ff', '#c8b4ff'];
  // Crochet rainbows with stitch marks along each band.
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const cx = (col + 0.5) * (width / 2) + (row % 2 ? 30 : -30);
      const cy = (row + 0.5) * (height / 3);
      const r = width * 0.2;
      for (let i = 0; i < bands.length; i += 1) {
        const rr = r - i * r * 0.135;
        ctx.strokeStyle = bands[i];
        ctx.lineWidth = r * 0.135;
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.arc(cx, cy, rr, Math.PI, Math.PI * 2);
        ctx.stroke();
        // Stitches: short pale ticks across the band.
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = Math.max(1.4, r * 0.035);
        for (let a = Math.PI; a < Math.PI * 2; a += 0.16) {
          const x1 = cx + Math.cos(a) * (rr - r * 0.055);
          const y1 = cy + Math.sin(a) * (rr - r * 0.055);
          const x2 = cx + Math.cos(a) * (rr + r * 0.055);
          const y2 = cy + Math.sin(a) * (rr + r * 0.055);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
      // Yarn clouds at both ends.
      for (const side of [-1, 1]) {
        const px = cx + side * r * 1.05;
        const py = cy + r * 0.05;
        ctx.fillStyle = yarn(px, py - 8, 34, '#ffffff');
        ctx.beginPath();
        ctx.arc(px - 18, py + 4, 15, 0, Math.PI * 2);
        ctx.arc(px, py - 10, 19, 0, Math.PI * 2);
        ctx.arc(px + 18, py + 4, 15, 0, Math.PI * 2);
        ctx.arc(px, py + 12, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(170, 150, 200, 0.4)';
        ctx.lineWidth = 1.4;
        for (let k = 0; k < 14; k += 1) {
          const a = Math.random() * Math.PI * 2;
          const rad = Math.random() * 26;
          const sx = px + Math.cos(a) * rad;
          const sy = py + Math.sin(a) * rad;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 5, sy + 4);
          ctx.stroke();
        }
      }
    }
  }
  // Crochet stars, moons and planets.
  for (let i = 0; i < 18; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 9 + Math.random() * 13;
    ctx.fillStyle = yarn(x, y, r, i % 2 ? '#ffe6a8' : '#ffc8e4');
    starPath(ctx, x, y, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 1.6;
    starPath(ctx, x, y, r * 0.8);
    ctx.stroke();
  }
  for (let i = 0; i < 5; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 14 + Math.random() * 12;
    ctx.fillStyle = yarn(x, y, r, ['#c8b4ff', '#a8d8ff', '#ffb8d8'][i % 3]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 4; k += 1) {
      ctx.beginPath();
      ctx.arc(x, y, r * (0.35 + k * 0.18), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Wool dots and yarn strands over everything.
  for (let i = 0; i < 240; i += 1) {
    ctx.globalAlpha = 0.35 + Math.random() * 0.5;
    ctx.fillStyle = ['#ffffff', '#ffe9c0', '#ffd6ea', '#cfe6ff'][i % 4];
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 1.4 + Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 900; i += 1) {
    ctx.globalAlpha = 0.06 + Math.random() * 0.12;
    ctx.strokeStyle = Math.random() < 0.5 ? '#ffffff' : '#8a7ab0';
    ctx.lineWidth = 1.4;
    const x = Math.random() * width;
    const y = Math.random() * height;
    const a = Math.random() * Math.PI;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Star dust sheet: pastel sky wash, big sparkles and shooting stars. */
const starDustPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, 0);
  bg.addColorStop(0, '#8fa4ff');
  bg.addColorStop(0.35, '#b48cff');
  bg.addColorStop(0.65, '#e88af0');
  bg.addColorStop(1, '#ffa8d8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Soft coloured clouds behind the stars, kept faint so the sky stays crisp.
  const puffs = [
    'rgba(255, 150, 210, 0.34)',
    'rgba(140, 175, 255, 0.3)',
    'rgba(255, 210, 170, 0.28)',
    'rgba(190, 140, 255, 0.3)',
  ];
  for (let i = 0; i < 12; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 46 + Math.random() * 78;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, puffs[i % puffs.length]);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // A crisp four-point sparkle: white star on a warm halo.
  const sparkle = (x, y, r) => {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.12, y - r * 0.12, x + r, y);
    ctx.quadraticCurveTo(x + r * 0.12, y + r * 0.12, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.12, y + r * 0.12, x - r, y);
    ctx.quadraticCurveTo(x - r * 0.12, y - r * 0.12, x, y - r);
    ctx.fill();
  };
  // Fine star dust.
  for (let i = 0; i < 900; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.8 ? '#ffffff' : '#ffe6a8';
    const s = 1 + Math.random() * 1.8;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  ctx.globalAlpha = 1;
  // Fat four-point sparkles, some large and some small.
  for (let i = 0; i < 34; i += 1) {
    sparkle(Math.random() * width, Math.random() * height, 9 + Math.random() * 18);
  }
  for (let i = 0; i < 40; i += 1) {
    sparkle(Math.random() * width, Math.random() * height, 3 + Math.random() * 5);
  }
  // Pastel five-point stars and little hearts.
  for (let i = 0; i < 26; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 4 + Math.random() * 7;
    ctx.fillStyle = ['#fff0a8', '#ffd0f0', '#c8e8ff'][i % 3];
    starPath(ctx, x, y, s);
    ctx.fill();
  }
  for (let i = 0; i < 8; i += 1) {
    ctx.strokeStyle = 'rgba(255, 160, 210, 0.9)';
    ctx.lineWidth = 2.4;
    heartPath(ctx, Math.random() * width, Math.random() * height, 9 + Math.random() * 5);
    ctx.stroke();
  }
  // Shooting stars across the upper sky.
  for (let i = 0; i < 3; i += 1) {
    const x = Math.random() * width * 0.7;
    const y = Math.random() * height * 0.45;
    const len = 90 + Math.random() * 90;
    const grad = ctx.createLinearGradient(x, y, x + len, y + len * 0.45);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.85, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(1, '#ffffff');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + len * 0.45);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + len, y + len * 0.45, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (veil) {
    ctx.fillStyle = `rgba(20, 14, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow nebula sheet: vivid galaxy clouds and a dense star field. */
const rainbowNebulaPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff4fb8');
  bg.addColorStop(0.3, '#a03cff');
  bg.addColorStop(0.6, '#4a52ff');
  bg.addColorStop(1, '#ff7ad0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const clouds = [
    ['rgba(255, 120, 200, 0.55)', 'rgba(255, 120, 200, 0)'],
    ['rgba(120, 90, 255, 0.6)', 'rgba(120, 90, 255, 0)'],
    ['rgba(255, 150, 60, 0.45)', 'rgba(255, 150, 60, 0)'],
    ['rgba(90, 220, 255, 0.42)', 'rgba(90, 220, 255, 0)'],
    ['rgba(160, 255, 140, 0.3)', 'rgba(160, 255, 140, 0)'],
  ];
  for (let i = 0; i < 64; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 40 + Math.random() * 130;
    const [inner, outer] = clouds[i % clouds.length];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Dense star field.
  for (let i = 0; i < 2400; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.8;
    ctx.fillStyle = Math.random() < 0.88 ? '#ffffff' : '#d8f0ff';
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 0.6 + Math.random() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 18; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 9, 0.85);
  }
  if (veil) {
    ctx.fillStyle = `rgba(16, 8, 26, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Glitter wave sheet: flowing rainbow bands under gold glitter. */
const glitterWavePainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff5aa8');
  bg.addColorStop(0.25, '#a05aff');
  bg.addColorStop(0.45, '#3a8aff');
  bg.addColorStop(0.65, '#4ad8a0');
  bg.addColorStop(0.85, '#ffd23f');
  bg.addColorStop(1, '#ff4a6a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Rainbow ribbons: stacked curved strokes that flow downhill.
  const hues = [330, 295, 265, 215, 165, 95, 45];
  ctx.lineCap = 'round';
  for (let band = 0; band < 9; band += 1) {
    const yBase = (band / 8) * height;
    for (let line = 0; line < 5; line += 1) {
      const phase = band * 0.9 + line * 0.22;
      ctx.strokeStyle = `hsla(${hues[band % hues.length]}, 100%, ${60 + line * 6}%, 0.55)`;
      ctx.lineWidth = 10 + line * 3;
      ctx.beginPath();
      for (let x = -10; x <= width + 10; x += 12) {
        const y = yBase
          + Math.sin((x / width) * Math.PI * 2.2 + phase) * 38
          + Math.sin((x / width) * Math.PI * 5 + phase) * 10;
        if (x === -10) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // One bright crest line per band.
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = -10; x <= width + 10; x += 12) {
      const y = yBase + Math.sin((x / width) * Math.PI * 2.2 + band * 0.9) * 38 - 16;
      if (x === -10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Gold glitter and white sugar dust.
  for (let i = 0; i < 4200; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.72 ? '#ffd75e' : '#ffffff';
    const s = 1.2 + Math.random() * 2.6;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s);
  }
  // Gold veins: glitter gathered in drifts along the waves.
  for (let i = 0; i < 900; i += 1) {
    const x = Math.random() * width;
    const bandY = (Math.floor(Math.random() * 9) / 8) * height
      + Math.sin((x / width) * Math.PI * 2.2 + 1.2) * 38;
    ctx.globalAlpha = 0.35 + Math.random() * 0.6;
    ctx.fillStyle = Math.random() < 0.8 ? '#ffe08a' : '#fff6c8';
    ctx.fillRect(x, bandY + (Math.random() - 0.5) * 44, 1.6 + Math.random() * 2.4, 1.6 + Math.random() * 2.4);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 40; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 3 + Math.random() * 8, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 24, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Vapor cloud sheet: cyan and pink cloud banks under a small moon. */
const vaporCloudPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#ff6ad5');
  bg.addColorStop(0.3, '#c45aff');
  bg.addColorStop(0.55, '#4ad8ff');
  bg.addColorStop(0.8, '#7af0e0');
  bg.addColorStop(1, '#ff8ae0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Horizontal cloud banks in three tones.
  for (let i = 0; i < 110; i += 1) {
    const y = Math.random() * height;
    const x = Math.random() * width;
    const r = 20 + Math.random() * 50;
    const tone = y < height * 0.36 ? '#ffd6f6' : y < height * 0.62 ? '#ffffff' : '#c8fbff';
    const g = ctx.createRadialGradient(x, y - r * 0.2, 0, x, y, r);
    g.addColorStop(0, tone);
    g.addColorStop(0.55, 'rgba(255, 255, 255, 0.25)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  // A small crescent moon with a soft halo.
  const mx = width * 0.36;
  const my = height * 0.14;
  const mr = 24;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 2.8);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
  halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(mx, my, mr * 2.8, 0, Math.PI * 2);
  ctx.fill();
  // The crescent is one filled shape, so no cut-out hole is left behind.
  ctx.fillStyle = '#f4feff';
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2, false);
  ctx.arc(mx + mr * 0.45, my - mr * 0.28, mr * 0.92, 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  // A few sparkles and dots in the clear sky.
  for (let i = 0; i < 12; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height * 0.5, 3 + Math.random() * 6, 0.7);
  }
  for (let i = 0; i < 260; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 26, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pastel jigsaw sheet: soft interlocking pieces with a sugar sheen. */
const PUZZLE_TINTS = ['#ff9ec4', '#ffd15c', '#7ec8ff', '#b795ff', '#9fe0a8', '#ffb27a'];
const puzzlePainter = (ctx, width, height, veil = 0, sky = false) => {
  ctx.fillStyle = '#fff8ec';
  ctx.fillRect(0, 0, width, height);
  const cols = Math.max(3, Math.round(width / 64));
  const rows = Math.max(3, Math.round(height / 64));
  const cw = width / cols;
  const ch = height / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = col * cw;
      const y = row * ch;
      const color = PUZZLE_TINTS[(row * 3 + col * 5) % PUZZLE_TINTS.length];
      const tab = cw * 0.2;
      // Drop shadow under the piece.
      ctx.fillStyle = 'rgba(130, 100, 140, 0.22)';
      roundRect(ctx, x + 3, y + 6, cw - 6, ch - 6, 16);
      ctx.fill();
      // Body, with the interlocking tab on one edge.
      ctx.fillStyle = color;
      roundRect(ctx, x + 3, y + 3, cw - 6, ch - 6, 16);
      ctx.fill();
      ctx.beginPath();
      if ((col + row) % 2 === 0 && col < cols - 1) {
        ctx.arc(x + cw - 4, y + ch / 2, tab, -Math.PI / 2, Math.PI / 2);
      } else if (row < rows - 1) {
        ctx.arc(x + cw / 2, y + ch - 4, tab, 0, Math.PI);
      }
      ctx.fill();
      // A thin outline catches the interlocking shape.
      ctx.strokeStyle = 'rgba(120, 88, 120, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if ((col + row) % 2 === 0 && col < cols - 1) {
        ctx.arc(x + cw - 4, y + ch / 2, tab, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      } else if (row < rows - 1) {
        ctx.arc(x + cw / 2, y + ch - 4, tab, 0, Math.PI);
        ctx.stroke();
      }
      // Soft notch on the opposite side.
      ctx.fillStyle = 'rgba(130, 100, 130, 0.12)';
      ctx.beginPath();
      if ((col + row) % 2 === 0) {
        ctx.arc(x + cw / 2, y + 2, tab * 0.8, 0, Math.PI);
      } else {
        ctx.arc(x + 2, y + ch / 2, tab * 0.8, -Math.PI / 2, Math.PI / 2);
      }
      ctx.fill();
      // Gloss along the top edge.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      roundRect(ctx, x + 9, y + 8, cw * 0.5, ch * 0.16, 5);
      ctx.fill();
    }
  }
  // Sugar grain over the pieces.
  for (let i = 0; i < 1400; i += 1) {
    ctx.globalAlpha = 0.15 + Math.random() * 0.45;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
  if (sky) {
    // Airy light, so the jigsaw reads as a sky and not a wall.
    const glow = ctx.createRadialGradient(width * 0.3, height * 0.24, 0, width * 0.3, height * 0.24, width * 0.8);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 40; i += 1) {
      sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 5, 0.7);
    }
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 20, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Toy brick sheet: pastel plates with round studs, laid like a play mat. */
const toyBrickPainter = (ctx, width, height, veil = 0, sky = false) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffe8f4');
  bg.addColorStop(0.5, '#f0e8ff');
  bg.addColorStop(1, '#e2ecff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const cols = Math.max(3, Math.round(width / 64));
  const rows = Math.max(3, Math.round(height / 64));
  const cw = width / cols;
  const ch = height / rows;
  const tints = ['#bcd8ff', '#ffc6d8', '#c9b8ff', '#fff0a8', '#c8f0d0', '#ffd0a8'];
  for (let row = 0; row < rows; row += 1) {
    for (let col = -1; col <= cols; col += 1) {
      const x = col * cw + (row % 2 ? cw / 2 : 0);
      const y = row * ch;
      const color = tints[(row * 2 + col + 6) % tints.length];
      // Plate shadow, face, then four studs.
      ctx.fillStyle = 'rgba(140, 120, 160, 0.2)';
      roundRect(ctx, x + 2, y + 4, cw - 4, ch - 4, 8);
      ctx.fill();
      const face = ctx.createLinearGradient(x, y, x + cw, y + ch);
      face.addColorStop(0, '#ffffff');
      face.addColorStop(0.35, color);
      face.addColorStop(1, color);
      ctx.fillStyle = face;
      roundRect(ctx, x + 2, y + 2, cw - 4, ch - 4, 8);
      ctx.fill();
      for (let sx = 0; sx < 2; sx += 1) {
        for (let sy = 0; sy < 2; sy += 1) {
          const px = x + cw * (0.3 + sx * 0.4);
          const py = y + ch * (0.3 + sy * 0.4);
          const r = Math.min(cw, ch) * 0.13;
          const stud = ctx.createRadialGradient(px - r * 0.4, py - r * 0.4, r * 0.1, px, py, r);
          stud.addColorStop(0, '#ffffff');
          stud.addColorStop(0.5, color);
          stud.addColorStop(1, 'rgba(150, 130, 175, 0.65)');
          ctx.fillStyle = stud;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  for (let i = 0; i < 1200; i += 1) {
    ctx.globalAlpha = 0.12 + Math.random() * 0.35;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
  if (sky) {
    const glow = ctx.createRadialGradient(width * 0.7, height * 0.2, 0, width * 0.7, height * 0.2, width * 0.75);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 36; i += 1) {
      sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 5, 0.65);
    }
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow brick sheet: a soft rainbow wall, brick by brick. */
const rainbowBrickPainter = (ctx, width, height, veil = 0, sky = false) => {
  ctx.fillStyle = '#ffe9f0';
  ctx.fillRect(0, 0, width, height);
  const cols = Math.max(4, Math.round(width / 64));
  const rows = Math.max(6, Math.round(height / 40));
  const bw = width / cols;
  const bh = height / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let col = -1; col <= cols; col += 1) {
      const x = col * bw + (row % 2 ? bw / 2 : 0);
      const y = row * bh;
      const hue = (330 + (x / width) * 300 + (y / height) * 60) % 360;
      ctx.fillStyle = `hsl(${hue}, 82%, 78%)`;
      roundRect(ctx, x + 2, y + 2, bw - 4, bh - 4, 3);
      ctx.fill();
      // Soft top light and a little brick grit.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(x + 4, y + 3, bw - 8, 3);
      for (let i = 0; i < 8; i += 1) {
        ctx.globalAlpha = 0.1 + Math.random() * 0.3;
        ctx.fillStyle = Math.random() < 0.6 ? '#ffffff' : '#8a5a90';
        ctx.fillRect(x + 5 + Math.random() * (bw - 10), y + 5 + Math.random() * (bh - 10), 1.4, 1.4);
      }
      ctx.globalAlpha = 1;
    }
  }
  if (sky) {
    const glow = ctx.createLinearGradient(0, 0, 0, height);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
    glow.addColorStop(0.6, 'rgba(255, 255, 255, 0.08)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 46; i += 1) {
      sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 6, 0.8);
    }
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 24, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pastel glitter with iridescent soap bubbles, floating in soft colour. */
const bubbleGlitterPainter = (ctx, width, height, veil = 0, sky = false) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#bfe9f2');
  bg.addColorStop(0.24, '#ffd9ec');
  bg.addColorStop(0.5, '#e6dcff');
  bg.addColorStop(0.74, '#ffd8c6');
  bg.addColorStop(1, '#c9f0e6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['rgba(255,182,222,0.42)', 'rgba(168,232,255,0.42)', 'rgba(214,196,255,0.4)', 'rgba(255,224,182,0.34)'];
  for (let i = 0; i < 16; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.16 + Math.random() * 0.24);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, tints[i % tints.length]);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  for (let i = 0; i < 1100; i += 1) {
    ctx.fillStyle = Math.random() < 0.3
      ? `rgba(255,240,196,${0.25 + Math.random() * 0.55})`
      : `rgba(255,255,255,${0.25 + Math.random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.08 ? 3 : 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const count = sky ? 15 : 9;
  for (let i = 0; i < count; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (sky ? 0.035 + Math.random() * 0.05 : 0.03 + Math.random() * 0.035);
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.08, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.4, 'rgba(255,196,246,0.24)');
    g.addColorStop(0.68, 'rgba(170,232,255,0.28)');
    g.addColorStop(0.9, 'rgba(255,255,255,0.72)');
    g.addColorStop(1, 'rgba(255,255,255,0.06)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (sky) {
    for (let i = 0; i < 70; i += 1) {
      sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 4, 0.7);
    }
  }
  if (veil) {
    ctx.fillStyle = `rgba(20, 14, 26, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** A saturated rainbow nebula, bubbling with soap spheres and star dust. */
const rainbowMistPainter = (ctx, width, height, veil = 0, sky = false) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#8a1fd8');
  bg.addColorStop(0.45, '#3326d0');
  bg.addColorStop(1, '#d81fa8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const clouds = ['#ff3fa8', '#d04dff', '#2ad8ff', '#7a2aff', '#5cf07a', '#ff8a2a', '#2a6bff', '#ff5ad8'];
  for (let i = 0; i < 22; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.12 + Math.random() * 0.24);
    const color = clouds[i % clouds.length];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `${color}99`);
    g.addColorStop(0.5, `${color}55`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  // A few deep purple pockets keep the nebula from washing out.
  for (let i = 0; i < 7; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.1 + Math.random() * 0.16);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(40, 6, 80, 0.5)');
    g.addColorStop(1, 'rgba(40, 6, 80, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.7})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.1 ? 2.6 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const count = sky ? 10 : 7;
  for (let i = 0; i < count; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.04 + Math.random() * 0.05);
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.6, 'rgba(255,180,255,0.12)');
    g.addColorStop(0.9, 'rgba(190,240,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (sky) {
    for (let i = 0; i < 60; i += 1) {
      sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 5, 0.8);
    }
  }
  if (veil) {
    ctx.fillStyle = `rgba(16, 8, 26, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pink to cyan torn clouds under a thin crescent moon. */
const moonCloudPainter = (ctx, width, height, veil = 0, sky = false) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#ff6adf');
  bg.addColorStop(0.22, '#ffa3ef');
  bg.addColorStop(0.46, '#8ef0ff');
  bg.addColorStop(0.72, '#5ee6ff');
  bg.addColorStop(1, '#ffa8ef');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const puff = (x, y, rx, ry, color, alpha) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    g.addColorStop(0, `rgba(${color},${alpha})`);
    g.addColorStop(0.6, `rgba(${color},${alpha * 0.6})`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / Math.max(rx, ry));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  for (let band = 0; band < 9; band += 1) {
    const y = (band / 8) * height + (Math.random() - 0.5) * height * 0.05;
    const color = band % 3 === 0 ? '255,255,255' : band % 3 === 1 ? '255,150,225' : '150,240,255';
    for (let i = 0; i < 12; i += 1) {
      puff(
        Math.random() * width,
        y + (Math.random() - 0.5) * height * 0.06,
        width * (0.14 + Math.random() * 0.22),
        height * (0.028 + Math.random() * 0.05),
        color,
        0.75
      );
    }
  }
  // A thin crescent moon near the top, cut on its own canvas so the glow stays.
  const mx = width * 0.42;
  const my = height * (sky ? 0.16 : 0.2);
  const mr = width * 0.07;
  ctx.save();
  ctx.globalAlpha = 0.9;
  const halo = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 3.4);
  halo.addColorStop(0, 'rgba(255,255,255,0.55)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(mx, my, mr * 3.4, 0, Math.PI * 2);
  ctx.fill();
  const disc = document.createElement('canvas');
  disc.width = disc.height = Math.ceil(mr * 4);
  const dc = disc.getContext('2d');
  const dcx = disc.width / 2;
  dc.fillStyle = '#ffffff';
  dc.beginPath();
  dc.arc(dcx, dcx, mr, 0, Math.PI * 2);
  dc.fill();
  dc.globalCompositeOperation = 'destination-out';
  dc.beginPath();
  dc.arc(dcx + mr * 0.55, dcx - mr * 0.22, mr * 0.92, 0, Math.PI * 2);
  dc.fill();
  ctx.globalAlpha = 0.95;
  ctx.drawImage(disc, mx - dcx, my - dcx);
  ctx.restore();
  for (let i = 0; i < 120; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 1.5 + Math.random() * 3, 0.6);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 24, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Broad rainbow light ribbons with glitter trails and starbursts. */
const lightRibbonPainter = (ctx, width, height, veil = 0, sky = false) => {
  ctx.fillStyle = '#2a1fa8';
  ctx.fillRect(0, 0, width, height);
  const hues = ['#ff3f8e', '#ff9a2a', '#ffe83a', '#5cf07a', '#2ad8ff', '#7a5cff', '#ff5ce0', '#ffffff'];
  ctx.lineCap = 'round';
  for (let band = 0; band < 9; band += 1) {
    const y = (band / 8) * height * 1.1 - height * 0.05;
    const thick = height * (0.03 + Math.random() * 0.05);
    const g = ctx.createLinearGradient(0, 0, width, 0);
    for (let i = 0; i < hues.length; i += 1) {
      g.addColorStop(i / (hues.length - 1), hues[(i + band) % hues.length]);
    }
    ctx.save();
    ctx.translate(0, y);
    ctx.rotate(-0.22 + (band % 3) * 0.06);
    ctx.strokeStyle = g;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = thick * 1.8;
    ctx.beginPath();
    ctx.moveTo(-width * 0.4, 0);
    ctx.lineTo(width * 1.4, -height * 0.18);
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = thick * 0.5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.7})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.08 ? 3 : 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  const stars = sky ? 20 : 12;
  for (let i = 0; i < stars; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 9, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 28, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** One faceted gem, with a soft glow and white facet lines. */
const paintedGem = (ctx, x, y, s, hue, glowAlpha = 0.6) => {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, s * 1.5);
  glow.addColorStop(0, `hsla(${hue}, 95%, 92%, ${glowAlpha})`);
  glow.addColorStop(1, `hsla(${hue}, 95%, 80%, 0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, s * 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `hsl(${hue}, 95%, 62%)`;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.52, y - s * 0.34);
  ctx.lineTo(x + s * 0.52, y - s * 0.34);
  ctx.lineTo(x + s * 0.34, y + s * 0.08);
  ctx.lineTo(x, y + s * 0.58);
  ctx.lineTo(x - s * 0.34, y + s * 0.08);
  ctx.closePath();
  ctx.fill();
  // Bright crown and a deeper pavilion give the stone its facets.
  ctx.fillStyle = `hsl(${hue}, 100%, 86%)`;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.52, y - s * 0.34);
  ctx.lineTo(x + s * 0.52, y - s * 0.34);
  ctx.lineTo(x + s * 0.3, y - s * 0.06);
  ctx.lineTo(x - s * 0.3, y - s * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `hsl(${hue}, 90%, 46%)`;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.58);
  ctx.lineTo(x + s * 0.34, y + s * 0.08);
  ctx.lineTo(x + s * 0.1, y + s * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.52, y - s * 0.34);
  ctx.lineTo(x - s * 0.15, y + s * 0.06);
  ctx.lineTo(x, y + s * 0.58);
  ctx.moveTo(x + s * 0.52, y - s * 0.34);
  ctx.lineTo(x + s * 0.15, y + s * 0.06);
  ctx.lineTo(x, y + s * 0.58);
  ctx.moveTo(x - s * 0.34, y + s * 0.08);
  ctx.lineTo(x + s * 0.34, y + s * 0.08);
  ctx.moveTo(x - s * 0.52, y - s * 0.34);
  ctx.lineTo(x + s * 0.52, y - s * 0.34);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.18, y - s * 0.3);
  ctx.lineTo(x + s * 0.08, y - s * 0.3);
  ctx.lineTo(x - s * 0.02, y + s * 0.02);
  ctx.closePath();
  ctx.fill();
};

/** Rainbow light with faceted gems and star bursts. */
const gemSparklePainter = (ctx, width, height, veil = 0, sky = false) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff3b9e');
  bg.addColorStop(0.2, '#ff8a3b');
  bg.addColorStop(0.4, '#ffe94a');
  bg.addColorStop(0.58, '#5cf07a');
  bg.addColorStop(0.76, '#3ad8ff');
  bg.addColorStop(1, '#8a5cff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 0.09;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = width * 0.05;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-width * 0.3, height * (0.15 + i * 0.2));
    ctx.lineTo(width * 1.3, height * (i * 0.2 - 0.15));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 700; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.7})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.1 ? 2.6 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const gems = sky ? 8 : 6;
  for (let i = 0; i < gems; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = width * (sky ? 0.075 + Math.random() * 0.06 : 0.07 + Math.random() * 0.06);
    paintedGem(ctx, x, y, s, Math.round(Math.random() * 360), sky ? 0.3 : 0.5);
  }
  for (let i = 0; i < (sky ? 26 : 18); i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 3 + Math.random() * 9, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(20, 10, 26, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Broad rainbow swirl bands over soft cloud and glitter. */
const swirlBowPainter = (ctx, width, height, veil = 0, sky = false) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff5cc8');
  bg.addColorStop(0.5, '#a06cff');
  bg.addColorStop(1, '#63d8ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.lineCap = 'round';
  const bands = 9;
  for (let i = 0; i < bands; i += 1) {
    const hue = (i * 38 + 330) % 360;
    const r = width * (0.34 + i * 0.075);
    ctx.strokeStyle = `hsla(${hue}, 100%, 60%, 0.72)`;
    ctx.lineWidth = width * 0.1;
    ctx.beginPath();
    ctx.arc(width * 0.06, height * 0.94, r, -Math.PI * 0.75, -Math.PI * 0.06);
    ctx.stroke();
  }
  for (let i = 0; i < 7; i += 1) {
    const hue = (i * 45 + 20) % 360;
    ctx.strokeStyle = `hsla(${hue}, 100%, 66%, 0.6)`;
    ctx.lineWidth = width * 0.075;
    ctx.beginPath();
    ctx.arc(width * 0.98, height * 0.08, width * (0.2 + i * 0.07), Math.PI * 0.2, Math.PI * 0.85);
    ctx.stroke();
  }
  ctx.restore();
  const puff = (x, y, r) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.6, 'rgba(255,235,255,0.4)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 7; i += 1) {
    puff(Math.random() < 0.5 ? Math.random() * width * 0.34 : width * (0.66 + Math.random() * 0.34), Math.random() * height, width * (0.05 + Math.random() * 0.08));
  }
  for (let i = 0; i < 500; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.08 ? 2.4 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < (sky ? 44 : 20); i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 3 + Math.random() * 8, 0.85);
  }
  if (veil) {
    ctx.fillStyle = `rgba(22, 12, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** A violet and blue cosmic nebula, soft and deep. */
const violetNebulaPainter = (ctx, width, height, veil = 0, sky = false) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#9a52ff');
  bg.addColorStop(0.35, '#5230d8');
  bg.addColorStop(0.7, '#2a4ad0');
  bg.addColorStop(1, '#1a1a70');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const ribbon = (y, hue, alpha, thick) => {
    const g = ctx.createLinearGradient(0, 0, width, 0);
    g.addColorStop(0, `hsla(${hue}, 95%, 78%, 0)`);
    g.addColorStop(0.4, `hsla(${hue}, 95%, 82%, ${alpha})`);
    g.addColorStop(0.7, `hsla(${(hue + 40) % 360}, 95%, 86%, ${alpha * 0.8})`);
    g.addColorStop(1, `hsla(${hue}, 95%, 78%, 0)`);
    ctx.strokeStyle = g;
    ctx.lineWidth = thick;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-width * 0.1, y);
    ctx.bezierCurveTo(width * 0.3, y - height * 0.12, width * 0.6, y + height * 0.14, width * 1.1, y - height * 0.05);
    ctx.stroke();
  };
  ctx.save();
  for (let i = 0; i < 9; i += 1) {
    ribbon(height * (0.05 + i * 0.11), 250 + i * 12, 0.42, width * (0.08 + Math.random() * 0.1));
  }
  for (let i = 0; i < 8; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.12 + Math.random() * 0.16);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(210, 175, 255, 0.32)');
    g.addColorStop(1, 'rgba(180, 160, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.7})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.1 ? 2.6 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < (sky ? 26 : 16); i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 3 + Math.random() * 8, 0.8);
  }
  if (veil) {
    ctx.fillStyle = `rgba(16, 12, 34, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Lavender air full of glowing butterflies and light dust. */
const flutterDustPainter = (ctx, width, height, veil = 0, sky = false) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#b8b0ff');
  bg.addColorStop(0.45, '#d9b6ff');
  bg.addColorStop(0.75, '#ffc6e8');
  bg.addColorStop(1, '#ffe0d6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 26; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.03 + Math.random() * 0.07);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const butterfly = (x, y, size, hue, alpha) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35 + Math.random() * 0.7);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.1);
    glow.addColorStop(0, `hsla(${hue}, 100%, 90%, ${alpha * 0.6})`);
    glow.addColorStop(1, `hsla(${hue}, 100%, 82%, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.1, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [-1, 1]) {
      ctx.fillStyle = `hsla(${hue}, 78%, 66%, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(side * size * 0.5, -size * 0.26, size * 0.5, size * 0.38, side * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `hsla(${(hue + 18) % 360}, 90%, 84%, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(side * size * 0.34, size * 0.26, size * 0.34, size * 0.26, side * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `hsla(${hue}, 70%, 52%, ${alpha * 0.8})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(side * size * 0.5, -size * 0.26, size * 0.5, size * 0.38, side * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(110, 80, 160, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.1, size * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const count = sky ? 24 : 13;
  for (let i = 0; i < count; i += 1) {
    butterfly(
      Math.random() * width,
      Math.random() * height,
      width * (0.045 + Math.random() * 0.06),
      290 + Math.random() * 55,
      0.6 + Math.random() * 0.35
    );
  }
  for (let i = 0; i < 420; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.1 ? 2.2 : 1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < (sky ? 44 : 20); i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 2.5 + Math.random() * 7, 0.8);
  }
  if (veil) {
    ctx.fillStyle = `rgba(24, 16, 32, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Soft iridescent flower petals, with a glow at every heart. */
const petalFrostPainter = (ctx, width, height, veil = 0, sky = false) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#bff0e8');
  bg.addColorStop(0.35, '#ffe8cc');
  bg.addColorStop(0.68, '#ffd6ee');
  bg.addColorStop(1, '#cfd8ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 12; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.14 + Math.random() * 0.18);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  const blossom = (cx, cy, size) => {
    const hueBase = Math.random() * 360;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.random() * Math.PI * 2);
    for (let p = 0; p < 5; p += 1) {
      const a = (p / 5) * Math.PI * 2;
      const len = size * 0.74;
      const wid = size * 0.33;
      const hue = hueBase + p * 16 + Math.random() * 8;
      ctx.save();
      ctx.translate(Math.cos(a) * size * 0.12, Math.sin(a) * size * 0.12);
      ctx.rotate(a + Math.PI / 2);
      const g = ctx.createLinearGradient(0, 0, 0, -len);
      g.addColorStop(0, `hsla(${(hue + 20) % 360}, 100%, 88%, 0.6)`);
      g.addColorStop(0.5, `hsla(${(hue + 62) % 360}, 100%, 82%, 0.7)`);
      g.addColorStop(1, `hsla(${(hue + 96) % 360}, 100%, 86%, 0.68)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-wid, -len * 0.34, -wid * 0.86, -len, 0, -len);
      ctx.bezierCurveTo(wid * 0.86, -len, wid, -len * 0.34, 0, 0);
      ctx.fill();
      ctx.strokeStyle = `hsla(${hue}, 100%, 94%, 0.62)`;
      ctx.lineWidth = size * 0.028;
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    starPath(ctx, 0, 0, size * 0.1, 5, 0.42);
    ctx.fill();
    ctx.restore();
    sparkleStar(ctx, cx, cy, size * 0.2, 0.6);
  };
  const count = sky ? 12 : 8;
  for (let i = 0; i < count; i += 1) {
    blossom(
      Math.random() * width,
      Math.random() * height,
      width * (0.24 + Math.random() * 0.14)
    );
  }
  for (let i = 0; i < 360; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.55})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.1 ? 2.2 : 1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < (sky ? 40 : 22); i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 3 + Math.random() * 8, 0.75);
  }
  if (veil) {
    ctx.fillStyle = `rgba(26, 18, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Big glossy jelly stars floating on a lavender to blue sheet. */
const glossStarPainter = (ctx, width, height, veil = 0, sky = false) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffc2e8');
  bg.addColorStop(0.45, '#cfc0ff');
  bg.addColorStop(1, '#9ed4ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ffa8d8', '#8fe4ff', '#ffe08a', '#c9a8ff', '#a0f0d4'];
  const count = sky ? 26 : 18;
  for (let i = 0; i < count; i += 1) {
    const big = Math.random() < 0.62;
    const r = width * (big ? 0.08 + Math.random() * 0.045 : 0.04 + Math.random() * 0.028);
    const color = tints[(Math.random() * tints.length) | 0];
    ctx.save();
    ctx.translate(Math.random() * width, Math.random() * height);
    ctx.rotate((Math.random() - 0.5) * 1.5);
    ctx.lineJoin = 'round';
    // Soft shadow under the jelly so it sits on the sheet.
    ctx.fillStyle = 'rgba(104, 82, 168, 0.22)';
    starPath(ctx, r * 0.1, r * 0.14, r);
    ctx.fill();
    const gloss = ctx.createRadialGradient(-r * 0.24, -r * 0.3, 0, -r * 0.1, -r * 0.1, r * 1.05);
    gloss.addColorStop(0, '#ffffff');
    gloss.addColorStop(0.09, '#ffffff');
    gloss.addColorStop(0.42, color);
    gloss.addColorStop(1, color);
    ctx.fillStyle = gloss;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = r * 0.16;
    starPath(ctx, 0, 0, r);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.2, -r * 0.26, r * 0.14, r * 0.08, -0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 520; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.09 ? 2.4 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < (sky ? 40 : 24); i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 3 + Math.random() * 8, 0.8);
  }
  if (veil) {
    ctx.fillStyle = `rgba(24, 16, 36, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Wide diagonal rainbow light beams on a deep periwinkle sheet. */
const rainbowBeamFloorPainter = (ctx, width, height, veil = 0, sky = false) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#6a6ae4');
  bg.addColorStop(0.5, '#7d78ec');
  bg.addColorStop(1, '#5a56d8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width * 0.5, height * 0.5);
  ctx.rotate(-0.95);
  const span = Math.hypot(width, height) * 1.2;
  const band = width * 0.15;
  const gap = band * 1.45;
  const hues = ['#6ee8ff', '#8ff0b8', '#ffe68a', '#ff9ad8', '#b98aff'];
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = -5; i <= 5; i += 1) {
      const x = i * gap;
      const color = hues[((i % hues.length) + hues.length) % hues.length];
      const half = pass ? band * 0.5 : band;
      const g = ctx.createLinearGradient(x - half, 0, x + half, 0);
      g.addColorStop(0, `${color}00`);
      g.addColorStop(0.22, `${color}${pass ? '48' : '40'}`);
      g.addColorStop(0.5, `${color}${pass ? '70' : 'a0'}`);
      g.addColorStop(0.78, `${color}${pass ? '48' : '40'}`);
      g.addColorStop(1, `${color}00`);
      ctx.fillStyle = g;
      ctx.fillRect(x - half, -span, half * 2, span * 2);
    }
  }
  ctx.restore();
  for (let i = 0; i < 8; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.14 + Math.random() * 0.2);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(160, 150, 255, 0.28)');
    g.addColorStop(1, 'rgba(150, 140, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  // Fine glitter grain over the beams.
  for (let i = 0; i < 1500; i += 1) {
    const hue = Math.random() < 0.7 ? 0 : Math.random() * 360;
    ctx.fillStyle = hue ? `hsla(${hue}, 100%, 86%, ${0.25 + Math.random() * 0.5})` : `rgba(255,255,255,${0.3 + Math.random() * 0.6})`;
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.3, 1.3);
  }
  for (let i = 0; i < (sky ? 46 : 28); i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 9, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(20, 18, 40, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** A tight rainbow glitter spiral spinning in violet space. */
const glitterSpiralPainter = (ctx, width, height, veil = 0, sky = false) => {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxR = Math.hypot(width, height) * 0.52;
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
  bg.addColorStop(0, '#8f7cf0');
  bg.addColorStop(0.45, '#6a58dc');
  bg.addColorStop(1, '#4634a8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const arms = 16;
  const spin = Math.PI * 2.3;
  const point = (arm, t) => {
    const a = (arm / arms) * Math.PI * 2 + t * spin;
    const r = maxR * 0.06 + t * maxR;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.92];
  };
  ctx.save();
  ctx.lineCap = 'round';
  for (let arm = 0; arm < arms; arm += 1) {
    const hue = (arm / arms) * 340;
    for (let s = 0; s < 60; s += 1) {
      const t = s / 60;
      const t2 = (s + 1) / 60;
      const [x1, y1] = point(arm, t);
      const [x2, y2] = point(arm, t2);
      ctx.strokeStyle = `hsla(${hue}, 96%, 70%, ${0.42 + t * 0.34})`;
      ctx.lineWidth = width * (0.014 + t * 0.032);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = `hsla(${hue}, 100%, 92%, ${0.2 + t * 0.2})`;
      ctx.lineWidth = width * (0.004 + t * 0.008);
      ctx.stroke();
    }
  }
  // Dense glitter grains packed on the arms.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3200; i += 1) {
    const arm = (Math.random() * arms) | 0;
    const t = Math.pow(Math.random(), 0.7);
    const [bx, by] = point(arm, t);
    const a = (arm / arms) * Math.PI * 2 + t * spin + Math.PI / 2;
    const off = (Math.random() - 0.5) * (3 + t * 26);
    const hue = ((arm / arms) * 340 + Math.random() * 24) % 360;
    ctx.fillStyle = Math.random() < 0.6
      ? `hsla(${hue}, 100%, 88%, ${0.3 + Math.random() * 0.55})`
      : `rgba(255,255,255,${0.3 + Math.random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * off, by + Math.sin(a) * off, 0.7 + Math.random() * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.2);
  core.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  core.addColorStop(0.45, 'rgba(255, 245, 255, 0.34)');
  core.addColorStop(1, 'rgba(255, 240, 255, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * 0.2, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 700; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.1 ? 2.4 : 1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < (sky ? 40 : 24); i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 9, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(16, 10, 34, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pastel space: glitter waves, ringed planets, moons and gold stars. */
const cosmicJellyPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff9ad8');
  bg.addColorStop(0.4, '#b98aff');
  bg.addColorStop(0.72, '#7ac8ff');
  bg.addColorStop(1, '#ffb8e8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const wash = ['#ffd0f0', '#a8e8ff', '#d0b0ff', '#ffffff', '#ffb0e0'];
  for (let i = 0; i < 16; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.14 + Math.random() * 0.24);
    const color = wash[(Math.random() * wash.length) | 0];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `${color}b0`);
    g.addColorStop(1, `${color}00`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  // Gold glitter waves: dotted arcs that read as sugar trails.
  const wave = (cx, cy, radius, a0, a1, color, alpha) => {
    for (let a = a0; a < a1; a += 0.02) {
      const r = radius + Math.sin(a * 3) * radius * 0.1;
      ctx.fillStyle = `rgba(${color},${alpha * (0.5 + Math.random() * 0.5)})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7, 0.8 + Math.random() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  wave(width * 0.4, height * 0.1, width * 0.42, 0.2, 2.4, '255, 232, 160', 0.95);
  wave(width * 0.75, height * 0.65, width * 0.34, 2.6, 4.6, '255, 226, 150', 0.9);
  wave(width * 0.1, height * 0.8, width * 0.3, -1.2, 1.1, '255, 244, 200', 0.85);
  const moon = (x, y, r, gold) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5 + Math.random() * 1);
    const g = ctx.createLinearGradient(-r, -r, r, r);
    if (gold) {
      g.addColorStop(0, '#fff2c0');
      g.addColorStop(0.5, '#ffd98a');
      g.addColorStop(1, '#ffb45c');
    } else {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, '#ffe0f4');
      g.addColorStop(1, '#d8a8ff');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, -1.95, 1.95);
    ctx.arc(r * 0.62, -r * 0.16, r * 0.9, 1.62, -1.62, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  const planet = (x, y, r, hue, ringHue) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.3 + Math.random() * 0.6);
    ctx.strokeStyle = `hsla(${ringHue}, 95%, 76%, 0.9)`;
    ctx.lineWidth = r * 0.15;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.5, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    const g = ctx.createRadialGradient(-r * 0.32, -r * 0.34, 0, 0, 0, r * 1.1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, `hsl(${hue}, 95%, 84%)`);
    g.addColorStop(1, `hsl(${hue}, 88%, 64%)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `hsla(${ringHue}, 95%, 78%, 0.95)`;
    ctx.lineWidth = r * 0.15;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.5, r * 0.5, 0, 0, Math.PI);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.34, -r * 0.36, r * 0.26, r * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  for (let i = 0; i < 5; i += 1) {
    moon(Math.random() * width, Math.random() * height, width * (0.05 + Math.random() * 0.05), Math.random() < 0.6);
  }
  for (let i = 0; i < 8; i += 1) {
    planet(
      Math.random() * width,
      Math.random() * height,
      width * (0.035 + Math.random() * 0.04),
      [330, 300, 260, 210, 180, 40][(Math.random() * 6) | 0],
      [45, 320, 190, 280][(Math.random() * 4) | 0]
    );
  }
  for (let i = 0; i < 700; i += 1) {
    ctx.fillStyle = Math.random() < 0.55
      ? `rgba(255,255,255,${0.3 + Math.random() * 0.6})`
      : `rgba(255, 232, 170, ${0.3 + Math.random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.08 ? 2.4 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 26; i += 1) {
    const gold = i % 3 === 0;
    ctx.fillStyle = gold ? 'rgba(255, 222, 140, 0.95)' : 'rgba(255,255,255,0.95)';
    starPath(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 9);
    ctx.fill();
  }
  for (let i = 0; i < 22; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 10, 0.95);
  }
  if (veil) {
    ctx.fillStyle = `rgba(22, 12, 34, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pink and blue marshmallow twirl, with sugar and jelly cubes. */
const mallowGlitterPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffa8dc');
  bg.addColorStop(0.5, '#c9a8ff');
  bg.addColorStop(1, '#9edcff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxR = Math.hypot(width, height) * 0.55;
  const tints = ['#ff9ad4', '#ffb8e6', '#d8b0ff', '#b0c8ff', '#a8e0ff', '#ffd0ee'];
  ctx.lineCap = 'round';
  const arms = 10;
  for (let arm = 0; arm < arms; arm += 1) {
    const offset = (arm / arms) * Math.PI * 2;
    const color = tints[arm % tints.length];
    ctx.beginPath();
    for (let s = 0; s <= 48; s += 1) {
      const t = s / 48;
      const a = offset + t * Math.PI * 2.1;
      const r = maxR * 0.03 + t * maxR;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.92;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = width * 0.105;
    ctx.stroke();
    ctx.globalAlpha = 0.42;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = width * 0.022;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Sugar crust.
  for (let i = 0; i < 3400; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.6})`;
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.2, 1.2);
  }
  // Soft marshmallow cubes.
  for (let i = 0; i < 12; i += 1) {
    const s = width * (0.055 + Math.random() * 0.045);
    const color = ['#ffc0e4', '#c8d8ff', '#e0c0ff', '#ffe0f0'][(Math.random() * 4) | 0];
    ctx.save();
    ctx.translate(Math.random() * width, Math.random() * height);
    ctx.rotate((Math.random() - 0.5) * 0.9);
    ctx.fillStyle = 'rgba(120, 90, 160, 0.16)';
    ctx.beginPath();
    ctx.roundRect(-s * 0.5 + s * 0.08, -s * 0.5 + s * 0.1, s, s, s * 0.26);
    ctx.fill();
    const g = ctx.createLinearGradient(-s * 0.5, -s * 0.5, s * 0.4, s * 0.5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, color);
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-s * 0.5, -s * 0.5, s, s, s * 0.26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = s * 0.06;
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 26; i += 1) {
    const s = width * (0.016 + Math.random() * 0.018);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    starPath(ctx, Math.random() * width, Math.random() * height, s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 180, 230, 0.7)';
    ctx.lineWidth = s * 0.3;
    ctx.stroke();
  }
  for (let i = 0; i < 16; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 3 + Math.random() * 8, 0.85);
  }
  if (veil) {
    ctx.fillStyle = `rgba(26, 14, 34, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pastel glitter rain with pearly soap bubbles. */
const pearlBubblePainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#b8f4e8');
  bg.addColorStop(0.28, '#fff2cc');
  bg.addColorStop(0.55, '#ffc6e8');
  bg.addColorStop(0.8, '#d0c8ff');
  bg.addColorStop(1, '#a8e4ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 12; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.18 + Math.random() * 0.16);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }
  const bubble = (x, y, r) => {
    const shadow = ctx.createRadialGradient(x, y + r * 0.3, r * 0.2, x, y + r * 0.3, r * 1.2);
    shadow.addColorStop(0, 'rgba(120, 100, 170, 0.28)');
    shadow.addColorStop(1, 'rgba(120, 100, 170, 0)');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(x, y + r * 0.3, r * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    const rim = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    rim.addColorStop(0, 'rgba(255, 190, 240, 0.95)');
    rim.addColorStop(0.3, 'rgba(255, 250, 200, 0.9)');
    rim.addColorStop(0.6, 'rgba(150, 235, 255, 0.95)');
    rim.addColorStop(1, 'rgba(200, 170, 255, 0.9)');
    ctx.strokeStyle = rim;
    ctx.lineWidth = r * 0.1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = r * 0.12;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.84, Math.PI * 1.05, Math.PI * 1.5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.arc(x - r * 0.4, y - r * 0.42, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 13; i += 1) {
    bubble(Math.random() * width, Math.random() * height, width * (0.04 + Math.random() * 0.1));
  }
  for (let i = 0; i < 2600; i += 1) {
    const pastel = Math.random() < 0.3;
    ctx.fillStyle = pastel
      ? `hsla(${Math.random() * 360}, 100%, 88%, ${0.3 + Math.random() * 0.5})`
      : `rgba(255,255,255,${0.25 + Math.random() * 0.65})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 0.6 + Math.random() * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 18; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 3 + Math.random() * 7, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(24, 18, 32, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow silk waves with gold glitter veins. */
const glitterSilkPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#ff5ec8';
  ctx.fillRect(0, 0, width, height);
  const hues = [328, 300, 272, 232, 196, 158, 104, 56, 22];
  ctx.lineCap = 'round';
  for (let i = 0; i < hues.length; i += 1) {
    const base = width * (i / hues.length) - width * 0.06;
    const pts = [];
    for (let s = 0; s <= 20; s += 1) {
      const t = s / 20;
      pts.push([
        base + Math.sin(t * 2.6 + i * 0.8) * width * 0.11,
        t * height * 1.02 - height * 0.01,
      ]);
    }
    ctx.beginPath();
    pts.forEach(([x, y], idx) => (idx ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = `hsl(${hues[i]}, 92%, 62%)`;
    ctx.lineWidth = width * 0.19;
    ctx.stroke();
    ctx.strokeStyle = `hsl(${hues[i]}, 100%, 78%)`;
    ctx.lineWidth = width * 0.12;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = width * 0.028;
    ctx.stroke();
  }
  // Gold glitter veins that follow the same flow.
  for (let vein = 0; vein < 3; vein += 1) {
    const base = width * (0.2 + vein * 0.28);
    for (let s = 0; s < 210; s += 1) {
      const t = s / 210;
      const x = base + Math.sin(t * Math.PI * 2 + vein) * width * 0.16;
      const y = t * height;
      ctx.fillStyle = `rgba(255, 226, 150, ${0.35 + Math.random() * 0.55})`;
      ctx.beginPath();
      ctx.arc(x + (Math.random() - 0.5) * 14, y, 0.8 + Math.random() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = Math.random() < 0.4
      ? `rgba(255, 232, 168, ${0.3 + Math.random() * 0.5})`
      : `rgba(255,255,255,${0.25 + Math.random() * 0.55})`;
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.2, 1.2);
  }
  for (let i = 0; i < 26; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 10, 0.95);
  }
  if (veil) {
    ctx.fillStyle = `rgba(26, 10, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pastel leopard rosettes on a rainbow wash. */
const leopardPastelPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#c2f4ec');
  bg.addColorStop(0.35, '#d8c8ff');
  bg.addColorStop(0.62, '#ffc2ea');
  bg.addColorStop(0.82, '#fff2cc');
  bg.addColorStop(1, '#ffffff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 105; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.02 + Math.random() * 0.016);
    const hue = (170 + (x / width) * 170 + Math.random() * 12) % 360;
    const pale = x / width;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.random() * Math.PI);
    const white = Math.random() < 0.1 && pale > 0.6;
    const paint = white ? 'rgba(255, 255, 255, 0.95)' : `hsla(${hue}, 92%, ${79 - pale * 5}%, ${0.66 - pale * 0.24})`;
    if (Math.random() < 0.72) {
      // A broken ring reads as a leopard rosette.
      ctx.strokeStyle = paint;
      ctx.lineWidth = r * 0.56;
      ctx.lineCap = 'round';
      const start = Math.random() * Math.PI * 2;
      for (let k = 0; k < 3; k += 1) {
        const a0 = start + k * (Math.PI * 2 / 3) + 0.2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.66, a0, a0 + 1.32);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = paint;
      for (let p = 0; p < 3; p += 1) {
        const a = Math.random() * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, r * 0.55, r * 0.4, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(22, 16, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Soft pastel tie-dye: rainbow petals of colour around a bright heart. */
const tieDyePopPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#fff6ff';
  ctx.fillRect(0, 0, width, height);
  const cx = width * 0.5;
  const cy = height * 0.42;
  const maxR = Math.hypot(width, height) * 0.6;
  ctx.save();
  ctx.filter = 'blur(5px)';
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * Math.PI * 2 + Math.random() * 0.08;
    const hue = (i * 47) % 360;
    for (let s = 0; s < 8; s += 1) {
      const t = (s + 1) / 8;
      const r = maxR * t;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.95;
      const rad = width * (0.09 + t * 0.07);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `hsla(${(hue + s * 12) % 360}, 100%, 82%, 0.72)`);
      g.addColorStop(0.62, `hsla(${(hue + s * 12 + 28) % 360}, 100%, 86%, 0.42)`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    }
  }
  ctx.restore();
  const heart = ctx.createRadialGradient(cx, cy, 0, cx, cy, width * 0.12);
  heart.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  heart.addColorStop(0.5, 'rgba(255, 240, 255, 0.35)');
  heart.addColorStop(1, 'rgba(255, 240, 255, 0)');
  ctx.fillStyle = heart;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 450; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.5})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.08 ? 2.4 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 26; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 10, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(24, 16, 34, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Big glossy pastel checker with a rainbow wash. */
const checkerGlossPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#bff4ea');
  bg.addColorStop(0.4, '#cfe0ff');
  bg.addColorStop(0.7, '#ffd6ee');
  bg.addColorStop(1, '#fff0cc');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const cols = 4;
  const rows = 4;
  const cw = width / cols;
  const ch = height / rows;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const white = (x + y) % 2 === 0;
      const hue = 10 + ((x + y * 2) / (cols + rows)) * 320;
      const g = ctx.createLinearGradient(x * cw, y * ch, x * cw + cw, y * ch + ch);
      if (white) {
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.6, '#fff6ff');
        g.addColorStop(1, '#ffe8fa');
      } else {
        g.addColorStop(0, `hsla(${hue}, 100%, 92%, 0.95)`);
        g.addColorStop(0.55, `hsla(${(hue + 24) % 360}, 95%, 84%, 0.95)`);
        g.addColorStop(1, `hsla(${(hue + 48) % 360}, 95%, 88%, 0.95)`);
      }
      ctx.fillStyle = g;
      ctx.fillRect(x * cw + 1.5, y * ch + 1.5, cw - 3, ch - 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(x * cw + cw * 0.12, y * ch + ch * 0.1, cw * 0.3, ch * 0.08);
    }
  }
  const sheen = ctx.createLinearGradient(0, 0, width, height);
  sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 380; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.5})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.1 ? 2 : 1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 20; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 3 + Math.random() * 8, 0.85);
  }
  if (veil) {
    ctx.fillStyle = `rgba(20, 16, 28, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** A deep violet wish cloud, packed with gold stars and little moons. */
const wishCloudPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#c08aff');
  bg.addColorStop(0.45, '#8a7af0');
  bg.addColorStop(0.75, '#b88aff');
  bg.addColorStop(1, '#ff9ad8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const puff = (x, y, r, hue) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `hsla(${hue}, 100%, 96%, 0.9)`);
    g.addColorStop(0.5, `hsla(${hue}, 100%, 88%, 0.5)`);
    g.addColorStop(1, `hsla(${hue}, 100%, 86%, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 46; i += 1) {
    const hue = [300, 330, 260, 200][(Math.random() * 4) | 0];
    puff(Math.random() * width, Math.random() * height, width * (0.07 + Math.random() * 0.12), hue);
  }
  const star = (x, y, s) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 1.6);
    g.addColorStop(0, 'rgba(255, 250, 210, 0.85)');
    g.addColorStop(1, 'rgba(255, 240, 180, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, s * 1.6, 0, Math.PI * 2);
    ctx.fill();
    const fill = ctx.createLinearGradient(x - s, y - s, x + s, y + s);
    fill.addColorStop(0, '#fffdf0');
    fill.addColorStop(0.5, '#ffe89a');
    fill.addColorStop(1, '#ffc860');
    ctx.fillStyle = fill;
    starPath(ctx, x, y, s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 235, 0.9)';
    ctx.lineWidth = s * 0.14;
    ctx.stroke();
  };
  const moon = (x, y, r) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.6 + Math.random() * 1.2);
    ctx.fillStyle = '#fff3c8';
    ctx.beginPath();
    ctx.arc(0, 0, r, -1.9, 1.9);
    ctx.arc(r * 0.62, -r * 0.12, r * 0.9, 1.6, -1.6, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  for (let i = 0; i < 34; i += 1) {
    star(Math.random() * width, Math.random() * height, width * (0.014 + Math.random() * 0.022));
  }
  for (let i = 0; i < 3; i += 1) {
    moon(Math.random() * width, Math.random() * height, width * (0.04 + Math.random() * 0.03));
  }
  for (let i = 0; i < 600; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.1 ? 2.4 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 26; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 12, 0.95);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 32, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** A pastel dusk of blue, lilac and pink, full of white stars and soft hearts. */
const paintLullabySky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#b8c8ff');
  bg.addColorStop(0.3, '#c8b0f8');
  bg.addColorStop(0.58, '#eaa8ea');
  bg.addColorStop(0.82, '#ffb8dc');
  bg.addColorStop(1, '#ffd8e8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Warm cloud banks in the lower corners, like the reference.
  const tints = ['#ffcf9a', '#ffb0d0', '#c8a8ff', '#ffd8f0'];
  for (let i = 0; i < 34; i += 1) {
    const cx = Math.random() < 0.5 ? Math.random() * width * 0.4 : width * (0.6 + Math.random() * 0.4);
    const cy = height * (0.55 + Math.random() * 0.45);
    const s = 80 + Math.random() * 190;
    const color = tints[(Math.random() * tints.length) | 0];
    for (let j = 0; j < 6; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.5;
      const py = cy + (Math.random() - 0.5) * s * 0.5;
      const rad = s * (0.22 + Math.random() * 0.32);
      const g = ctx.createRadialGradient(px, py - rad * 0.25, rad * 0.1, px, py, rad);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.3 + Math.random() * 0.3;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Fine star dust, then the bright four-point stars on top.
  for (let i = 0; i < 900; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.3 ? '#fff6c8' : '#ffffff';
    const s = 0.7 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 90; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 5 + Math.random() * 16;
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.random() * 0.45;
    ctx.strokeStyle = Math.random() < 0.35 ? '#ffe6a8' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s);
    ctx.lineTo(x, y + s);
    ctx.stroke();
    ctx.restore();
  }
  // Little hearts and one shooting star, just like the picture.
  for (let i = 0; i < 8; i += 1) {
    ctx.save();
    ctx.globalAlpha = 0.35 + Math.random() * 0.3;
    ctx.fillStyle = '#ffd0ea';
    heartPath(ctx, Math.random() * width, Math.random() * height, 10 + Math.random() * 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 3; i += 1) {
    const x = Math.random() * width * 0.8 + width * 0.1;
    const y = Math.random() * height * 0.5;
    const len = width * (0.08 + Math.random() * 0.06);
    const streak = ctx.createLinearGradient(x, y, x + len, y + len * 0.3);
    streak.addColorStop(0, 'rgba(255,255,255,0.95)');
    streak.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = streak;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + len * 0.3);
    ctx.stroke();
  }
};

/** The white and pastel checker, lifted into the sky. */
const checkerSkyPainter = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#d9f7ee');
  bg.addColorStop(0.35, '#dfe8ff');
  bg.addColorStop(0.65, '#ffe0f2');
  bg.addColorStop(1, '#fff0d8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const cell = 64;
  for (let y = 0; y < height; y += cell) {
    for (let x = 0; x < width; x += cell) {
      if (((x / cell) + (y / cell)) % 2) continue;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
    }
  }
  const glow = ctx.createRadialGradient(width * 0.5, height * 0.2, 0, width * 0.5, height * 0.2, width * 0.9);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 40; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 2 + Math.random() * 5, 0.7);
  }
};

/** A tower of solid pastel puffs. Draw it under softLayer so the puffs melt
 *  into one soft cloud instead of a stack of discs. */
const softCloudTower = (ctx, cx, baseY, span, tall, palette, puffs = 24) => {
  ctx.globalAlpha = 1;
  for (let i = 0; i < puffs; i += 1) {
    const t = Math.random();
    const px = cx + (Math.random() - 0.5) * span * (0.9 - t * 0.6);
    const py = baseY - t * tall + (Math.random() - 0.5) * tall * 0.1;
    const rad = span * (0.11 + Math.random() * 0.16) * (1 - t * 0.35);
    ctx.fillStyle = palette[(Math.random() * palette.length) | 0];
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // A white crown, drawn solid so the blur keeps it bright.
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = '#ffffff';
    const rad = span * (0.07 + Math.random() * 0.07);
    ctx.beginPath();
    ctx.arc(
      cx + (Math.random() - 0.5) * span * 0.45,
      baseY - tall * (0.72 + Math.random() * 0.3),
      rad,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
};

/** One iridescent soap bubble with a rainbow rim and a white glint. */
const iridescentBubble = (ctx, x, y, r, alpha = 0.9) => {
  ctx.save();
  ctx.globalAlpha = alpha;
  const body = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
  body.addColorStop(0, 'rgba(255,255,255,0.16)');
  body.addColorStop(0.72, 'rgba(210,235,255,0.08)');
  body.addColorStop(1, 'rgba(255,255,255,0.5)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, r * 0.07);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.stroke();
  const rim = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  rim.addColorStop(0, 'rgba(255,170,240,0.95)');
  rim.addColorStop(0.35, 'rgba(160,240,255,0.95)');
  rim.addColorStop(0.7, 'rgba(190,255,200,0.9)');
  rim.addColorStop(1, 'rgba(255,240,170,0.9)');
  ctx.strokeStyle = rim;
  ctx.lineWidth = Math.max(1, r * 0.035);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.34, y - r * 0.44, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

/** Gold glitter specks, for the liquid marble floors and skies. */
const goldGlitter = (ctx, x, y, count, spread) => {
  for (let i = 0; i < count; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.3 ? '#fff6c0' : '#ffd86a';
    const s = 0.6 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(
      x + (Math.random() - 0.5) * spread,
      y + (Math.random() - 0.5) * spread * 0.6,
      s,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

/** Lullaby Stars floor: pastel dusk, white stars and tiny candy hearts. */
const lullabyStarPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#cfe0ff');
  bg.addColorStop(0.35, '#e0d0ff');
  bg.addColorStop(0.7, '#ffd6f0');
  bg.addColorStop(1, '#ffe4f6');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 30; i += 1) {
    const px = Math.random() * width;
    const py = Math.random() * height;
    const rad = width * (0.08 + Math.random() * 0.14);
    const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.5, 'rgba(255,220,246,0.45)');
    g.addColorStop(1, 'rgba(255,214,240,0)');
    ctx.globalAlpha = 0.5 + Math.random() * 0.3;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 900; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.28 ? '#fff6c8' : '#ffffff';
    const s = 0.8 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 60; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 6 + Math.random() * 16;
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.random() * 0.5;
    ctx.strokeStyle = Math.random() < 0.3 ? '#ffe6a8' : '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s);
    ctx.lineTo(x, y + s);
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 9; i += 1) {
    ctx.save();
    ctx.globalAlpha = 0.45 + Math.random() * 0.35;
    ctx.fillStyle = i % 2 ? '#ffc0e4' : '#ffe0f4';
    heartPath(ctx, Math.random() * width, Math.random() * height, 12 + Math.random() * 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(16, 10, 34, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Prism smoke: vivid rainbow nebula clouds over a deep violet wash. */
const prismSmokePainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#7a1ec0');
  bg.addColorStop(0.45, '#c030c8');
  bg.addColorStop(1, '#ff7ac8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff3fb0', '#ff9a3c', '#ffe23c', '#5cff8a', '#3fd8ff', '#8a4bff'];
  for (let i = 0; i < 62; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const s = 60 + Math.random() * 170;
    const color = tints[(Math.random() * tints.length) | 0];
    for (let j = 0; j < 6; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.5;
      const py = cy + (Math.random() - 0.5) * s * 0.8;
      const rad = s * (0.2 + Math.random() * 0.3);
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, color);
      g.addColorStop(0.5, `${color}99`);
      g.addColorStop(1, `${color}00`);
      ctx.globalAlpha = 0.4 + Math.random() * 0.3;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 1500; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.75;
    ctx.fillStyle = Math.random() < 0.2 ? '#fff8c8' : '#ffffff';
    const s = 0.8 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 40; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 12, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(14, 6, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Spectrum cloud floor: magenta and cyan cloud banks packed with stars. */
const spectrumCloudPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#5f2a9c');
  bg.addColorStop(0.45, '#c040a8');
  bg.addColorStop(0.75, '#7f5ae0');
  bg.addColorStop(1, '#3fc8e8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff4fb8', '#ff8ae0', '#3fe8ff', '#8a5aff', '#c6fff8'];
  for (let i = 0; i < 54; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const s = 70 + Math.random() * 150;
    const color = tints[(Math.random() * tints.length) | 0];
    for (let j = 0; j < 6; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.6;
      const py = cy + (Math.random() - 0.5) * s * 0.7;
      const rad = s * (0.22 + Math.random() * 0.3);
      const g = ctx.createRadialGradient(px, py - rad * 0.25, rad * 0.1, px, py, rad);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.36 + Math.random() * 0.32;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 700; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
    ctx.fillStyle = '#ffffff';
    const s = 0.9 + Math.random() * 2.6;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 46; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 5 + Math.random() * 13;
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.random() * 0.45;
    ctx.strokeStyle = Math.random() < 0.4 ? '#c6fff8' : '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s);
    ctx.lineTo(x, y + s);
    ctx.stroke();
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(12, 6, 26, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Opal glass floor: a rose mirror sea with soft waves and opal pearls. */
const opalGlassPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffd8f0');
  bg.addColorStop(0.4, '#ffc0e4');
  bg.addColorStop(0.75, '#f7a8dc');
  bg.addColorStop(1, '#e89ad8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Long soft waves across the glass.
  for (let i = 0; i < 34; i += 1) {
    const y = (i / 34) * height;
    ctx.beginPath();
    ctx.moveTo(-10, y);
    for (let x = -10; x <= width + 10; x += 24) {
      ctx.lineTo(x, y + Math.sin((x + i * 40) * 0.016) * height * 0.012);
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.4;
    ctx.stroke();
  }
  // Opal pearls with a soft halo.
  for (let i = 0; i < 22; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.02 + Math.random() * 0.04);
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
    halo.addColorStop(0, 'rgba(255,255,255,0.85)');
    halo.addColorStop(1, 'rgba(255,240,250,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    const pearl = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.15, x, y, r);
    pearl.addColorStop(0, '#ffffff');
    pearl.addColorStop(0.5, '#ffd6f0');
    pearl.addColorStop(1, '#b8d8ff');
    ctx.fillStyle = pearl;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 520; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
    ctx.fillStyle = '#ffffff';
    const s = 0.8 + Math.random() * 3;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 24; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 10, 0.85);
  }
  if (veil) {
    ctx.fillStyle = `rgba(24, 8, 26, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Silk marble floor: lilac and blue smoke ribbons packed with stars. */
const silkMarblePainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#5a2a9c');
  bg.addColorStop(0.4, '#8a6ae0');
  bg.addColorStop(0.7, '#6aa8f0');
  bg.addColorStop(1, '#3a5ac8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#c8a8ff', '#8ab8ff', '#6ae0ff', '#ffffff', '#e0c0ff'];
  for (let i = 0; i < 34; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const s = 50 + Math.random() * 130;
    const color = tints[(Math.random() * tints.length) | 0];
    for (let j = 0; j < 5; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.4;
      const py = cy + (Math.random() - 0.5) * s * 0.8;
      const rad = s * (0.2 + Math.random() * 0.3);
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.2 + Math.random() * 0.25;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let i = 0; i < 46; i += 1) {
    const x0 = Math.random() * width;
    const y0 = Math.random() * height;
    const len = width * (0.1 + Math.random() * 0.28);
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.random() * 0.45;
    ctx.strokeStyle = tints[(Math.random() * tints.length) | 0];
    ctx.lineWidth = 8 + Math.random() * 26;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 26;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + len * 0.4, y0 - len * 0.5, x0 + len * 0.7, y0 + len * 0.45, x0 + len, y0 - len * 0.15);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 700; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.75;
    ctx.fillStyle = Math.random() < 0.22 ? '#fff8d0' : '#ffffff';
    const s = 0.7 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 34; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 12, 0.95);
  }
  if (veil) {
    ctx.fillStyle = `rgba(12, 6, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Wish star floor: deep blue night with glowing candy star shapes. */
const wishStarTilePainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#121a62');
  bg.addColorStop(0.4, '#2638a8');
  bg.addColorStop(0.75, '#5a52c8');
  bg.addColorStop(1, '#9a7ae0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 90; i += 1) {
    const px = Math.random() * width;
    const py = Math.random() * height;
    const rad = 20 + Math.random() * 70;
    const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, 'rgba(200, 220, 255, 0.4)');
    g.addColorStop(1, 'rgba(200, 220, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 800; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.8;
    ctx.fillStyle = Math.random() < 0.2 ? '#ffe8b0' : '#ffffff';
    const s = 0.6 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const starTints = ['#c6f6ff', '#ffb8f0', '#b8ffd6', '#fff0a8', '#c8c0ff'];
  for (let i = 0; i < 12; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 14 + Math.random() * 24;
    const color = starTints[(Math.random() * starTints.length) | 0];
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 28;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    starPath(ctx, x, y, s);
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(8, 8, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow sash floor: near-black star field with one bright colour band. */
const sashStarPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#1a0b3a');
  bg.addColorStop(0.5, '#2a1460');
  bg.addColorStop(1, '#3a2a80');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 1100; i += 1) {
    ctx.globalAlpha = 0.18 + Math.random() * 0.82;
    ctx.fillStyle = Math.random() < 0.2 ? '#fff6d0' : '#ffffff';
    const s = 0.6 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.85;
  ctx.save();
  ctx.filter = `blur(${Math.round(width * 0.05)}px)`;
  ctx.translate(width * 0.5, height * 0.5);
  ctx.rotate(-0.62);
  const sash = ctx.createLinearGradient(-width * 0.7, 0, width * 0.7, 0);
  sash.addColorStop(0, 'rgba(255,30,170,0)');
  sash.addColorStop(0.16, 'rgba(255,30,170,0.9)');
  sash.addColorStop(0.36, 'rgba(255,120,100,0.85)');
  sash.addColorStop(0.52, 'rgba(255,235,110,0.8)');
  sash.addColorStop(0.68, 'rgba(90,255,150,0.86)');
  sash.addColorStop(0.84, 'rgba(70,200,255,0.9)');
  sash.addColorStop(1, 'rgba(110,110,255,0)');
  for (let pass = 0; pass < 2; pass += 1) {
    ctx.fillStyle = sash;
    ctx.fillRect(-width * 0.72, -height * 0.2, width * 1.44, height * 0.4);
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  for (let i = 0; i < 320; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
    ctx.fillStyle = '#ffffff';
    const s = 0.8 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 30; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 13, 0.95);
  }
  if (veil) {
    ctx.fillStyle = `rgba(8, 4, 24, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Sorbet floor: pastel rainbow clouds with sugar sparkle. */
const sorbetFluffPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#b8f0f8');
  bg.addColorStop(0.3, '#d0e0ff');
  bg.addColorStop(0.55, '#f0d0ff');
  bg.addColorStop(0.78, '#ffd6ec');
  bg.addColorStop(1, '#ffe8cc');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff9ed8', '#8ae8ff', '#ffe08a', '#b8a0ff', '#ffb890', '#9affd8'];
  softLayer(width, height, 26, (layer) => {
    for (let i = 0; i < 7; i += 1) {
      softCloudTower(
        layer,
        Math.random() * width,
        Math.random() * height * 1.2 + height * 0.2,
        width * (0.42 + Math.random() * 0.24),
        height * (0.5 + Math.random() * 0.5),
        tints,
        26,
      );
    }
  })(ctx);
  ctx.globalAlpha = 1;
  for (let i = 0; i < 500; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.25 ? '#fff8c0' : '#ffffff';
    const s = 0.8 + Math.random() * 2.6;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 26; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 12, 0.95);
  }
  if (veil) {
    ctx.fillStyle = `rgba(26, 12, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow swirl: one glitter spiral that turns through every colour. */
const rainbowSwirlGlowPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff8ad8');
  bg.addColorStop(0.25, '#ffd08a');
  bg.addColorStop(0.5, '#8affd0');
  bg.addColorStop(0.75, '#8ad0ff');
  bg.addColorStop(1, '#b08aff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const arms = 3;
  const dots = 4200;
  for (let i = 0; i < dots; i += 1) {
    const t = i / dots;
    const arm = i % arms;
    const ang = t * Math.PI * 7.2 + (arm / arms) * Math.PI * 2;
    const radius = width * 0.78 * Math.pow(1 - t, 0.82);
    const x = cx + Math.cos(ang) * radius;
    const y = cy + Math.sin(ang) * radius;
    const hue = ((t * 3.4 + arm * 0.36) % 1) * 360;
    ctx.globalAlpha = 0.6 + Math.random() * 0.35;
    ctx.fillStyle = `hsl(${hue} 95% 70%)`;
    ctx.beginPath();
    ctx.arc(x, y, 9 + Math.random() * 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 700; i += 1) {
    ctx.globalAlpha = 0.4 + Math.random() * 0.6;
    ctx.fillStyle = '#ffffff';
    const s = 0.8 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 40; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 12, 0.95);
  }
  if (veil) {
    ctx.fillStyle = `rgba(12, 6, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Moon star floor: blue night, a big crescent moon and chunky glowing stars. */
const moonStarGlowPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0a3a9a');
  bg.addColorStop(0.4, '#1a6ae0');
  bg.addColorStop(0.75, '#4ab8f0');
  bg.addColorStop(1, '#9ae8ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Soft mint and pink nebula washes.
  for (let i = 0; i < 40; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = width * (0.12 + Math.random() * 0.2);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, Math.random() < 0.5 ? 'rgba(120,255,200,0.35)' : 'rgba(255,150,230,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 900; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.8;
    ctx.fillStyle = '#ffffff';
    const s = 0.7 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The crescent moon, cut from a bright disc.
  const mx = width * 0.28;
  const my = height * 0.26;
  const mr = width * 0.15;
  ctx.save();
  ctx.shadowColor = 'rgba(255,240,255,0.9)';
  ctx.shadowBlur = 26;
  const moon = ctx.createLinearGradient(mx - mr, my - mr, mx + mr, my + mr);
  moon.addColorStop(0, '#ffffff');
  moon.addColorStop(0.5, '#e8f8ff');
  moon.addColorStop(1, '#b8d8ff');
  ctx.fillStyle = moon;
  // A lune drawn as one path: the outer arc, then back along an inner arc.
  // No cut-out, so the tile stays solid.
  ctx.beginPath();
  ctx.arc(mx, my, mr, Math.PI * 0.5, Math.PI * 1.5, false);
  ctx.arc(mx + mr * 0.52, my - mr * 0.08, mr * 0.88, Math.PI * 1.5, Math.PI * 0.5, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Chunky stars in cyan, mint and pink.
  const tints = ['#8ff0ff', '#b8ffd6', '#ffc6f0', '#ffffff'];
  for (let i = 0; i < 22; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 14 + Math.random() * 26;
    const color = tints[(Math.random() * tints.length) | 0];
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.fillStyle = color;
    starPath(ctx, x, y, s);
    ctx.fill();
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(8, 10, 32, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Planet puff floor: pastel space with ringed planets, moons and gold dust. */
const planetPuffPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#9ad8ff');
  bg.addColorStop(0.35, '#d0c0ff');
  bg.addColorStop(0.68, '#ffc6ee');
  bg.addColorStop(1, '#a8f0e0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff8ad8', '#8ad8ff', '#b8a0ff', '#8affd8', '#ffd88a'];
  for (let i = 0; i < 42; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const s = 40 + Math.random() * 150;
    const color = tints[(Math.random() * tints.length) | 0];
    for (let j = 0; j < 4; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.3;
      const py = cy + (Math.random() - 0.5) * s * 0.8;
      const rad = s * (0.2 + Math.random() * 0.3);
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.28 + Math.random() * 0.28;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Little ringed planets and moons.
  for (let i = 0; i < 9; i += 1) {
    const px = Math.random() * width;
    const py = Math.random() * height;
    const pr = width * (0.04 + Math.random() * 0.05);
    const color = tints[(Math.random() * tints.length) | 0];
    const ball = ctx.createRadialGradient(px - pr * 0.35, py - pr * 0.35, pr * 0.1, px, py, pr);
    ball.addColorStop(0, '#ffffff');
    ball.addColorStop(0.55, color);
    ball.addColorStop(1, 'rgba(255,255,255,0.9)');
    ctx.fillStyle = ball;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    if (i % 2 === 0) {
      ctx.save();
      ctx.strokeStyle = '#ffe8a8';
      ctx.lineWidth = pr * 0.28;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.7, pr * 0.55, -0.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Gold glitter swirls.
  for (let s = 0; s < 5; s += 1) {
    const x0 = Math.random() * width;
    const y0 = Math.random() * height;
    for (let i = 0; i < 120; i += 1) {
      const t = i / 120;
      const ang = t * Math.PI * 3.4;
      const rad = width * 0.06 + t * width * 0.3;
      ctx.globalAlpha = 0.35 + Math.random() * 0.55;
      ctx.fillStyle = Math.random() < 0.5 ? '#ffe8a8' : '#ffffff';
      const dot = 0.8 + Math.random() * 2.4;
      ctx.beginPath();
      ctx.arc(x0 + Math.cos(ang) * rad, y0 + Math.sin(ang) * rad * 0.6, dot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 34; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 12, 0.95);
  }
  if (veil) {
    ctx.fillStyle = `rgba(20, 8, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Orchid dream floor: deep violet cloud bank with a moon and soft hearts. */
const orchidDreamPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#7a4ac8');
  bg.addColorStop(0.4, '#b06ae0');
  bg.addColorStop(0.7, '#ff9ad8');
  bg.addColorStop(1, '#ffc0e8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#e0c0ff', '#ffb8e8', '#c0a0ff', '#ffd6f4'];
  softLayer(width, height, 22, (layer) => {
    for (let i = 0; i < 8; i += 1) {
      softCloudTower(
        layer,
        Math.random() * width,
        Math.random() * height * 1.15 + height * 0.25,
        width * (0.38 + Math.random() * 0.2),
        height * (0.45 + Math.random() * 0.4),
        tints,
        24,
      );
    }
  })(ctx);
  ctx.globalAlpha = 1;
  // The big moon.
  const mx = width * 0.72;
  const my = height * 0.2;
  const mr = width * 0.13;
  ctx.save();
  ctx.shadowColor = 'rgba(255,245,255,0.9)';
  ctx.shadowBlur = 30;
  const moon = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.35, mr * 0.1, mx, my, mr);
  moon.addColorStop(0, '#ffffff');
  moon.addColorStop(0.6, '#ffe6ff');
  moon.addColorStop(1, '#d8b8ff');
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Hearts and stars.
  for (let i = 0; i < 7; i += 1) {
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.random() * 0.4;
    ctx.fillStyle = '#ffc0e8';
    heartPath(ctx, Math.random() * width, Math.random() * height, 12 + Math.random() * 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 700; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.75;
    ctx.fillStyle = Math.random() < 0.2 ? '#fff6c8' : '#ffffff';
    const s = 0.7 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 30; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 13, 0.95);
  }
  if (veil) {
    ctx.fillStyle = `rgba(16, 6, 28, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Bubble glow floor: pastel rainbow wash with iridescent soap bubbles. */
const bubbleGlowPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#b8f0e8');
  bg.addColorStop(0.28, '#d8c8ff');
  bg.addColorStop(0.52, '#ffc6e4');
  bg.addColorStop(0.76, '#ffe0b8');
  bg.addColorStop(1, '#a8e8ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 46; i += 1) {
    const px = Math.random() * width;
    const py = Math.random() * height;
    const rad = width * (0.1 + Math.random() * 0.18);
    const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 14; i += 1) {
    iridescentBubble(ctx, Math.random() * width, Math.random() * height, width * (0.03 + Math.random() * 0.09), 0.85);
  }
  for (let i = 0; i < 600; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.25 ? '#fff6c8' : '#ffffff';
    const s = 0.7 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 26; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 11, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Star shine floor: deep blue night with chunky glowing stars. */
const starShinePainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#10208a');
  bg.addColorStop(0.35, '#2a3ad0');
  bg.addColorStop(0.65, '#7a6ae8');
  bg.addColorStop(1, '#ffa8e8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width * 0.5, height * 0.4);
  ctx.rotate(-0.5);
  const band = ctx.createLinearGradient(0, -height * 0.2, 0, height * 0.2);
  band.addColorStop(0, 'rgba(255,200,255,0)');
  band.addColorStop(0.5, 'rgba(200,180,255,0.4)');
  band.addColorStop(1, 'rgba(255,200,255,0)');
  ctx.fillStyle = band;
  ctx.fillRect(-width * 0.6, -height * 0.2, width * 1.2, height * 0.4);
  ctx.restore();
  for (let i = 0; i < 1100; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.8;
    ctx.fillStyle = Math.random() < 0.2 ? '#ffe8b0' : '#ffffff';
    const s = 0.7 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tints = ['#8ff0ff', '#c6b0ff', '#ffb8f0', '#b8ffd6', '#fff0a8'];
  for (let i = 0; i < 18; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 12 + Math.random() * 24;
    const color = tints[(Math.random() * tints.length) | 0];
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
    ctx.fillStyle = color;
    starPath(ctx, x, y, s);
    ctx.fill();
    ctx.restore();
  }
  if (veil) {
    ctx.fillStyle = `rgba(8, 8, 40, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Glitter marble floor: liquid rainbow ribbons crusted with gold dust. */
const glitterMarblePainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff5ad0');
  bg.addColorStop(0.3, '#b05aff');
  bg.addColorStop(0.55, '#5a8aff');
  bg.addColorStop(0.8, '#5ae0b0');
  bg.addColorStop(1, '#ffd05a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 70; i += 1) {
    const x0 = Math.random() * width;
    const y0 = Math.random() * height;
    const len = width * (0.2 + Math.random() * 0.5);
    ctx.save();
    ctx.globalAlpha = 0.6 + Math.random() * 0.35;
    ctx.strokeStyle = `hsl(${Math.random() * 360} 98% 62%)`;
    ctx.lineWidth = 10 + Math.random() * 40;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + len * 0.4, y0 - len * 0.4, x0 + len * 0.6, y0 + len * 0.5, x0 + len, y0 + len * 0.1);
    ctx.stroke();
    ctx.restore();
  }
  // Bright white veins cut through the rainbow, the way real marble splits.
  for (let i = 0; i < 26; i += 1) {
    const x0 = Math.random() * width;
    const y0 = Math.random() * height;
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.random() * 0.4;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2 + Math.random() * 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const j = (a) => (Math.random() - 0.5) * a;
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + j(180), y0 + j(180), x0 + j(240), y0 + j(180), x0 + j(180), y0 + j(240));
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 12; i += 1) {
    goldGlitter(ctx, Math.random() * width, Math.random() * height, 110, width * 0.34);
  }
  for (let i = 0; i < 40; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 12, 0.95);
  }
  if (veil) {
    ctx.fillStyle = `rgba(16, 6, 24, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pastel ray floor: a soft burst of rainbow light from the middle. */
const pastelRayPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#f0e8ff';
  ctx.fillRect(0, 0, width, height);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const tints = ['#ffb8e8', '#b8e8ff', '#b8ffd6', '#fff0b8', '#d8c0ff', '#ffc8b8'];
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 22; i += 1) {
    ctx.rotate((Math.PI * 2) / 22);
    const g = ctx.createLinearGradient(0, 0, width * 0.7, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, tints[i % tints.length]);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width * 0.8, -width * 0.09);
    ctx.lineTo(width * 0.8, width * 0.09);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, width * 0.42);
  glow.addColorStop(0, 'rgba(255,255,255,0.8)');
  glow.addColorStop(0.6, 'rgba(255,255,255,0.3)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 420; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.25 ? '#fff8c0' : '#ffffff';
    const s = 0.7 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 22; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 12, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(20, 10, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Soft pastel jigsaw floor: big pieces, flat colour, no gloss. */
const jigsawPastelPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#fff6e8';
  ctx.fillRect(0, 0, width, height);
  const cols = 4;
  const rows = 4;
  const cw = width / cols;
  const ch = height / rows;
  const tints = ['#ffd08a', '#ffb0c8', '#c8a8ff', '#a8e0ff', '#c8f0a8', '#fff0a0', '#ffc0d8', '#b8e8d8'];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = col * cw;
      const y = row * ch;
      const color = tints[(row * 3 + col * 5) % tints.length];
      const tab = cw * 0.23;
      ctx.fillStyle = color;
      roundRect(ctx, x + 1, y + 1, cw - 2, ch - 2, cw * 0.05);
      ctx.fill();
      ctx.beginPath();
      if ((row + col) % 2 === 0) {
        if (col < cols - 1) ctx.arc(x + cw - 1, y + ch / 2, tab, -Math.PI / 2, Math.PI / 2);
      } else if (row < rows - 1) {
        ctx.arc(x + cw / 2, y + ch - 1, tab, 0, Math.PI);
      }
      ctx.fill();
      // A second, smaller knob on the other edge so pieces interlock.
      ctx.beginPath();
      if ((row + col) % 2 === 0) {
        if (row > 0) ctx.arc(x + cw / 2, y + 1, tab * 0.8, Math.PI, Math.PI * 2);
      } else if (col > 0) {
        ctx.arc(x + 1, y + ch / 2, tab * 0.8, Math.PI / 2, Math.PI * 1.5);
      }
      ctx.fill();
    }
  }
  // Fine sugar grain.
  for (let i = 0; i < 1200; i += 1) {
    ctx.globalAlpha = 0.12 + Math.random() * 0.3;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.3, 1.3);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 20, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pastel stud brick floor: 2x2 round studs on soft coloured plates. */
const brickStudsPastelPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#e8f4ff');
  bg.addColorStop(0.5, '#ffe8f4');
  bg.addColorStop(1, '#e8fff0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const cols = 5;
  const rows = 6;
  const cw = width / cols;
  const ch = height / rows;
  const tints = ['#a8d8ff', '#ffc0d8', '#c8b0ff', '#fff0a0', '#c8f0b8', '#ffd0a0', '#b8e8e0'];
  for (let row = 0; row < rows; row += 1) {
    for (let col = -1; col <= cols; col += 1) {
      const x = col * cw + (row % 2 ? cw / 2 : 0);
      const y = row * ch;
      const color = tints[(row * 2 + col + 7) % tints.length];
      ctx.fillStyle = color;
      roundRect(ctx, x + 2, y + 2, cw - 4, ch - 4, 6);
      ctx.fill();
      // Four studs, each with a soft top light and a darker rim.
      for (let sx = 0; sx < 2; sx += 1) {
        for (let sy = 0; sy < 2; sy += 1) {
          const px = x + cw * (0.32 + sx * 0.36);
          const py = y + ch * (0.32 + sy * 0.36);
          const r = Math.min(cw, ch) * 0.11;
          ctx.fillStyle = 'rgba(120, 100, 150, 0.28)';
          ctx.beginPath();
          ctx.arc(px, py + r * 0.2, r, 0, Math.PI * 2);
          ctx.fill();
          const face = ctx.createRadialGradient(px - r * 0.4, py - r * 0.5, r * 0.1, px, py, r);
          face.addColorStop(0, '#ffffff');
          face.addColorStop(0.65, color);
          face.addColorStop(1, color);
          ctx.fillStyle = face;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Toy box bricks: big glossy play bricks in toy colours, seen from above. */
const toyBlockPopPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#fff4dc';
  ctx.fillRect(0, 0, width, height);
  const cols = 4;
  const rows = 5;
  const cw = width / cols;
  const ch = height / rows;
  const tints = ['#ff9b8a', '#8fd0ff', '#ffd45c', '#9ce8a8', '#c8a8ff', '#ffb0d8'];
  for (let row = 0; row < rows; row += 1) {
    for (let col = -1; col <= cols; col += 1) {
      const x = col * cw + (row % 2 ? cw * 0.5 : 0);
      const y = row * ch;
      const color = tints[(row * 3 + col + 9) % tints.length];
      ctx.fillStyle = 'rgba(96, 62, 110, 0.2)';
      roundRect(ctx, x + 6, y + 9, cw - 12, ch - 16, 12);
      ctx.fill();
      ctx.fillStyle = color;
      roundRect(ctx, x + 3, y + 3, cw - 10, ch - 14, 12);
      ctx.fill();
      // Two round studs on top of every brick.
      for (let s = 0; s < 2; s += 1) {
        const px = x + 3 + (cw - 10) * (0.3 + s * 0.4);
        const py = y + 3 + (ch - 14) * 0.44;
        const r = Math.min(cw, ch) * 0.13;
        ctx.fillStyle = 'rgba(96, 62, 110, 0.28)';
        ctx.beginPath();
        ctx.arc(px, py + r * 0.22, r, 0, Math.PI * 2);
        ctx.fill();
        const face = ctx.createRadialGradient(px - r * 0.4, py - r * 0.5, r * 0.12, px, py, r);
        face.addColorStop(0, '#ffffff');
        face.addColorStop(0.6, color);
        face.addColorStop(1, color);
        ctx.fillStyle = face;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Toy train floor: green felt with two wooden rails and soft clouds. */
const toyTrainPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#dcf8cc');
  bg.addColorStop(1, '#a8e4a0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Felt fibre.
  for (let i = 0; i < 2600; i += 1) {
    ctx.globalAlpha = 0.06 + Math.random() * 0.16;
    ctx.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#6fb86a';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;
  for (const cx of [width * 0.27, width * 0.73]) {
    // Sleepers, then two bright rails on top.
    for (let y = 0; y < height; y += height / 10) {
      ctx.fillStyle = '#c88a52';
      roundRect(ctx, cx - 46, y + 6, 92, 20, 5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 244, 210, 0.35)';
      roundRect(ctx, cx - 44, y + 8, 88, 5, 3);
      ctx.fill();
    }
    for (const dx of [-26, 26]) {
      ctx.fillStyle = '#8f98a8';
      roundRect(ctx, cx + dx - 6, 0, 12, height, 4);
      ctx.fill();
      ctx.fillStyle = '#e8eef8';
      roundRect(ctx, cx + dx - 3, 0, 4, height, 2);
      ctx.fill();
    }
  }
  // Puffs of steam and two little star stickers.
  for (let i = 0; i < 26; i += 1) {
    const px = Math.random() * width;
    const py = Math.random() * height;
    const r = 10 + Math.random() * 26;
    const g = ctx.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 16; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 6 + Math.random() * 9, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Toy balloon floor: pale blue felt with balloons and confetti. */
const toyBalloonPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#e8f6ff');
  bg.addColorStop(0.5, '#dceeff');
  bg.addColorStop(1, '#f2e8ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff8fb0', '#ffd45c', '#8fd0ff', '#a8e8b0', '#c8a8ff', '#ffb07a'];
  for (let i = 0; i < 14; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const rx = 26 + Math.random() * 22;
    const ry = rx * (1.16 + Math.random() * 0.12);
    const color = tints[i % tints.length];
    ctx.strokeStyle = 'rgba(120, 110, 160, 0.5)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy + ry);
    ctx.quadraticCurveTo(cx + 16, cy + ry + 34, cx - 4, cy + ry + 66);
    ctx.stroke();
    const face = ctx.createRadialGradient(cx - rx * 0.35, cy - ry * 0.4, rx * 0.1, cx, cy, ry);
    face.addColorStop(0, '#ffffff');
    face.addColorStop(0.45, color);
    face.addColorStop(1, color);
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.35, cy - ry * 0.38, rx * 0.2, ry * 0.16, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 220; i += 1) {
    ctx.globalAlpha = 0.5 + Math.random() * 0.5;
    ctx.fillStyle = tints[i % tints.length];
    const s = 3 + Math.random() * 6;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s * 0.6);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** A random number between a and b, for the painted floors. */
/** Toy dinosaur floor: mint felt with big dino footprints and leaves. */
const toyDinoPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#d8f7d0');
  bg.addColorStop(0.5, '#c2efc0');
  bg.addColorStop(1, '#a8e6c0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Footprints: one big pad and three toes.
  for (let i = 0; i < 26; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = 12 + Math.random() * 16;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((Math.random() - 0.5) * 1.2));
    ctx.fillStyle = i % 3 ? 'rgba(58, 148, 96, 0.45)' : 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let t = -1; t <= 1; t += 1) {
      ctx.beginPath();
      ctx.ellipse(t * r * 0.6, -r * 0.9, r * 0.24, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (let i = 0; i < 18; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    ctx.fillStyle = 'rgba(255, 240, 150, 0.8)';
    ctx.beginPath();
    ctx.ellipse(x, y, 10, 5, (Math.random() * 3), 0, Math.PI * 2);
    ctx.fill();
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Toy rocket floor: pale blue felt with rockets, rings and stars. */
const toyRocketPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#e0f0ff');
  bg.addColorStop(0.5, '#cfe4ff');
  bg.addColorStop(1, '#e8dcff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 14; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 16 + Math.random() * 16;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((Math.random() - 0.5) * 1.0));
    ctx.fillStyle = i % 2 ? '#ff8fc2' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.55, 0, 0, s);
    ctx.quadraticCurveTo(-s * 0.55, 0, 0, -s);
    ctx.fill();
    ctx.fillStyle = '#7fd8ff';
    ctx.beginPath();
    ctx.arc(0, -s * 0.2, s * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, s * 0.9);
    ctx.lineTo(0, s * 1.5);
    ctx.lineTo(s * 0.3, s * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 40; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 8, 0.85);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Toy crayon floor: cream paper covered in bright crayon scribbles. */
const toyCrayonPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff5f8f', '#ffb02f', '#ffe84a', '#5fdc7a', '#4aa8ff', '#a06bff'];
  for (let i = 0; i < 22; i += 1) {
    const x0 = Math.random() * width;
    const y0 = Math.random() * height;
    ctx.strokeStyle = tints[i % tints.length];
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 5 + Math.random() * 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    for (let p = 1; p <= 4; p += 1) {
      ctx.lineTo(x0 + ((Math.random() - 0.5) * 180) * p * 0.5, y0 + ((Math.random() - 0.5) * 140) * p * 0.5);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 30; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 8, 0.8);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Violet nebula drift: lilac and blue smoke curled in a slow spiral. */
const violetNebulaDriftPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#34106a');
  bg.addColorStop(0.32, '#57229c');
  bg.addColorStop(0.6, '#7140c0');
  bg.addColorStop(0.82, '#3a52b8');
  bg.addColorStop(1, '#1d2f80');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Curled smoke: soft blobs that climb the tile in an S-bend.
  const smoke = ['#a878ff', '#7f4ae0', '#c8a8ff', '#5f9aff', '#8f6ae8', '#d8b0ff'];
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 190; i += 1) {
    const t = i / 190;
    const cx = width * (0.5 + Math.sin(t * Math.PI * 3.2) * 0.32) + rnd(-60, 60);
    const cy = height * t + rnd(-40, 40);
    const r = 40 + Math.random() * 90;
    const color = smoke[i % smoke.length];
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(0.55, `${color}66`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.12 + Math.random() * 0.1;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  // The lower half deepens to blue, the way the picture does.
  const deep = ctx.createLinearGradient(0, height * 0.42, 0, height);
  deep.addColorStop(0, 'rgba(30, 40, 140, 0)');
  deep.addColorStop(1, 'rgba(20, 44, 150, 0.6)');
  ctx.fillStyle = deep;
  ctx.fillRect(0, 0, width, height);
  // Planet beads and a field of stars.
  for (let i = 0; i < 10; i += 1) {
    const px = Math.random() * width;
    const py = Math.random() * height;
    const r = 12 + Math.random() * 26;
    const g = ctx.createRadialGradient(px - r * 0.3, py - r * 0.3, r * 0.1, px, py, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, i % 2 ? '#ffb0ff' : '#a8c8ff');
    g.addColorStop(1, '#3a1a6a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 1400; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.3 ? '#ffe8ff' : '#ffffff';
    const s = Math.random() < 0.88 ? 1.4 : 2.8;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 50; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 13, 1);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Deep star field: a blue night with a milky way, star shapes and comets. */
const deepStarFieldPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0d1f7a');
  bg.addColorStop(0.4, '#1b3fc0');
  bg.addColorStop(0.72, '#6b5ad8');
  bg.addColorStop(0.9, '#c88ae8');
  bg.addColorStop(1, '#ffd0f0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Milky way: a soft pale band with a rainbow edge.
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 150; i += 1) {
    const t = i / 150;
    const cx = width * (0.2 + t * 0.7) + rnd(-70, 70);
    const cy = height * (0.2 + t * 0.72) + rnd(-70, 70);
    const r = 50 + Math.random() * 110;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, i % 3 ? '#ffe8ff' : '#a8f0ff');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.05 + Math.random() * 0.05;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  // Comet trails.
  for (let i = 0; i < 5; i += 1) {
    const x0 = rnd(0, width * 0.7);
    const y0 = rnd(0, height * 0.5);
    const len = 90 + Math.random() * 120;
    const trail = ctx.createLinearGradient(x0, y0, x0 + len, y0 - len * 0.45);
    trail.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    trail.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = trail;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + len, y0 - len * 0.45);
    ctx.stroke();
  }
  // Star cut-outs, each with a coloured rim.
  const starShape = (cx, cy, r, color) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.46;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fill();
  };
  const starTints = ['#8ff0ff', '#c8a8ff', '#ffb0e8', '#fff0a8', '#a8ffe0'];
  for (let i = 0; i < 14; i += 1) {
    starShape(Math.random() * width, Math.random() * height, 13 + Math.random() * 18, starTints[i % starTints.length]);
  }
  for (let i = 0; i < 1600; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.25 ? '#ffe8ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.9 ? 1.3 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 40; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 12, 1);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow galaxy band: a wide rainbow smear across a deep star field. */
const rainbowGalaxyBandPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#160d3a';
  ctx.fillRect(0, 0, width, height);
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#1a1050');
  bg.addColorStop(0.5, '#2a1a6a');
  bg.addColorStop(1, '#141040');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // The band: green, gold, orange, pink and blue, blurred into smoke.
  const band = ['#2ae8a8', '#ffe066', '#ff9a4a', '#ff5ea8', '#8f7aff', '#3ab8ff'];
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 260; i += 1) {
    const t = i / 260;
    const cx = width * (0.78 - t * 0.62) + rnd(-80, 80);
    const cy = height * (0.05 + t * 0.62) + rnd(-90, 90);
    const r = 60 + Math.random() * 120;
    const color = band[Math.floor(t * band.length) % band.length];
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.05 + Math.random() * 0.05;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  for (let i = 0; i < 1500; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.75;
    ctx.fillStyle = Math.random() < 0.2 ? '#d8fff0' : '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.9 ? 1.2 : 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 60; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 15, 1);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Marbled nebula cloud: white, pink and blue smoke with glass bubbles. */
const marbledNebulaCloudPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#f2ecff');
  bg.addColorStop(0.28, '#c8b4ff');
  bg.addColorStop(0.55, '#ffb0e8');
  bg.addColorStop(0.78, '#a8c8ff');
  bg.addColorStop(1, '#d8c8ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff8fd8', '#9f8aff', '#7fb8ff', '#ffd6f8', '#c8a8ff', '#a8e8ff'];
  for (let i = 0; i < 170; i += 1) {
    const cx = rnd(-60, width + 60);
    const cy = rnd(-60, height + 60);
    const r = 50 + Math.random() * 120;
    const color = tints[i % tints.length];
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(0.6, `${color}55`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.15 + Math.random() * 0.12;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // A soft pink and blue wash keeps the pastel colours clean.
  const wash = ctx.createLinearGradient(0, 0, width, height);
  wash.addColorStop(0, 'rgba(255, 150, 220, 0.22)');
  wash.addColorStop(0.5, 'rgba(198, 168, 255, 0.2)');
  wash.addColorStop(1, 'rgba(140, 190, 255, 0.26)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  // Marble veins: thin white curls that follow the smoke.
  for (let i = 0; i < 38; i += 1) {
    const x0 = rnd(0, width);
    const y0 = rnd(0, height);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + Math.random() * 0.4})`;
    ctx.lineWidth = 1.5 + Math.random() * 5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + rnd(-140, 140), y0 + rnd(-140, 140), x0 + rnd(-180, 180), y0 + rnd(-80, 180), x0 + rnd(-120, 120), y0 + rnd(-160, 160));
    ctx.stroke();
  }
  // Glass bubbles and a sprinkle of bright dust.
  for (let i = 0; i < 26; i += 1) {
    const bx = Math.random() * width;
    const by = Math.random() * height;
    const br = 8 + Math.random() * 26;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.arc(bx - br * 0.3, by - br * 0.35, br * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 900; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.9 ? 1.4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pastel Cloudway floor: soft cloud puffs under a wide rainbow ribbon. */
const pastelCloudwayPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#d8d4ff');
  bg.addColorStop(0.5, '#ffe0ee');
  bg.addColorStop(1, '#e8f4ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ffffff', '#ffe0f4', '#d8d0ff', '#cfe8ff']; 
  for (let i = 0; i < 120; i += 1) {
    const cx = rnd(-40, width + 40);
    const cy = rnd(-40, height + 40);
    const r = 40 + Math.random() * 90;
    const color = tints[i % tints.length];
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.2 + Math.random() * 0.2;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Rainbow ribbon across the tile.
  const bands = ['#ff9ecd', '#ffb08a', '#ffe08a', '#a8e8b0', '#8fd0ff', '#b8a8ff'];
  ctx.lineWidth = 14;
  for (let b = 0; b < bands.length; b += 1) {
    ctx.strokeStyle = bands[b];
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(-20, height * 0.25 + b * 14);
    ctx.bezierCurveTo(width * 0.3, height * 0.05 + b * 14, width * 0.7, height * 0.5 + b * 14, width + 20, height * 0.3 + b * 14);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 40; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 10, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Berry Swirl Sunset floor: peach and berry bands rolling over each other. */
const berrySwirlFloorPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffb7b2');
  bg.addColorStop(0.45, '#ffd0c4');
  bg.addColorStop(1, '#ffe8f0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff6b9d', '#ff9a9e', '#ffd166', '#ffb7e0', '#fff0f4'];
  for (let band = 0; band < 9; band += 1) {
    ctx.strokeStyle = tints[band % tints.length];
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 16 + band * 4;
    ctx.beginPath();
    const y0 = (band / 9) * height;
    ctx.moveTo(-30, y0);
    ctx.bezierCurveTo(width * 0.3, y0 + rnd(-70, 70), width * 0.7, y0 + rnd(-70, 70), width + 30, y0 + rnd(-40, 40));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 22; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const r = 10 + Math.random() * 20;
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, tints[i % tints.length]);
    g.addColorStop(1, tints[i % tints.length]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 500; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.4;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Starlight Crochet Cosmos floor: purple wool with stitched rings and stars. */
const crochetCosmosPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#3b2d71');
  bg.addColorStop(0.55, '#6a5acd');
  bg.addColorStop(1, '#a18cd1');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Wool rings, each a double stitch loop.
  for (let i = 0; i < 26; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const r = 12 + Math.random() * 34;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 234, 167, 0.8)' : 'rgba(220, 214, 255, 0.55)';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 260; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.3 ? '#ffeaa7' : '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.9 ? 1.4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 30; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 11, 0.95);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Sugar Rush Grand Prix floor: mint and gold speed stripes with a check band. */
const sugarRushFloorPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#d8fbff');
  bg.addColorStop(0.5, '#ffe6c8');
  bg.addColorStop(1, '#fff5fb');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Slanted speed stripes.
  const tints = ['#5efce8', '#ff5e8e', '#ffd166', '#a8f0ff'];
  for (let i = 0; i < 22; i += 1) {
    ctx.fillStyle = tints[i % tints.length];
    ctx.globalAlpha = 0.35;
    ctx.save();
    ctx.translate(rnd(-40, width), rnd(-40, height));
    ctx.rotate(-0.5);
    ctx.fillRect(0, 0, 18, 120);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  // A checker band across the tile.
  const size = 26;
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < Math.ceil(width / size) + 1; col += 1) {
      ctx.fillStyle = (row + col) % 2 ? '#ffffff' : '#2a2440';
      ctx.globalAlpha = 0.75;
      ctx.fillRect(col * size, height * 0.78 + row * size, size, size);
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 20; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height * 0.7, 5 + Math.random() * 9, 0.85);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Bubblegum Bayou floor: pink water, gum bubbles and reed shadows. */
const bubblegumBayouPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffd6ef');
  bg.addColorStop(0.5, '#ffe6f6');
  bg.addColorStop(1, '#e8fff8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff9ed8', '#ffb8e8', '#9ff0e0', '#ffffff'];
  // Slow water bands.
  for (let band = 0; band < 7; band += 1) {
    ctx.strokeStyle = tints[band % tints.length];
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 14 + band * 5;
    const y0 = (band / 7) * height;
    ctx.beginPath();
    ctx.moveTo(-30, y0);
    ctx.bezierCurveTo(width * 0.3, y0 + rnd(-40, 40), width * 0.7, y0 + rnd(-50, 50), width + 30, y0 + rnd(-30, 30));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Gum bubbles with a bright rim.
  for (let i = 0; i < 26; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const r = 8 + Math.random() * 22;
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, tints[i % tints.length]);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 14; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 9, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Neon Nectar floor: dark violet turf lit by glowing stems and fireflies. */
const neonNectarPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#3a2a6e');
  bg.addColorStop(0.5, '#5a4a9a');
  bg.addColorStop(1, '#8a6ac0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#7cffe8', '#ff6fd8', '#c6ff8a', '#fff6a8'];
  // Glowing nectar stems.
  for (let i = 0; i < 30; i += 1) {
    const x = Math.random() * width;
    const h = 40 + Math.random() * 110;
    ctx.strokeStyle = tints[i % tints.length];
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 3 + Math.random() * 3;
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.quadraticCurveTo(x + rnd(-20, 20), height - h * 0.6, x + rnd(-26, 26), height - h);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Fireflies.
  for (let i = 0; i < 60; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const r = 3 + Math.random() * 7;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 3);
    g.addColorStop(0, '#fff8c8');
    g.addColorStop(0.4, tints[i % tints.length]);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 20; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 10, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Opal Tundra floor: pale ice facets under a mint aurora. */
const opalTundraPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#e8f6ff');
  bg.addColorStop(0.5, '#effaff');
  bg.addColorStop(1, '#dff4ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Ice facets: light triangles with a cool edge.
  for (let i = 0; i < 40; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const r = 24 + Math.random() * 60;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.8, cy + r * 0.5);
    ctx.lineTo(cx - r * 0.8, cy + r * 0.5);
    ctx.closePath();
    ctx.fillStyle = i % 3 ? '#ffffff' : '#cfe8ff';
    ctx.globalAlpha = 0.5;
    ctx.fill();
    ctx.strokeStyle = '#a8f0ff';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Mint aurora ribbon.
  const bands = ['#a8f0ff', '#bfffc8', '#e0d8ff', '#ffffff'];
  for (let b = 0; b < bands.length; b += 1) {
    ctx.strokeStyle = bands[b];
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(-20, height * 0.2 + b * 26);
    ctx.bezierCurveTo(width * 0.3, height * 0.05 + b * 26, width * 0.7, height * 0.45 + b * 26, width + 20, height * 0.25 + b * 26);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 40; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 10, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Cinnamon Spire floor: warm strata of spice with a sugar swirl. */
const cinnamonSpirePainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffdca8');
  bg.addColorStop(0.5, '#ffe8c8');
  bg.addColorStop(1, '#fff4e0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#e8a868', '#d08050', '#ffb080', '#fff0d0'];
  // Rock strata.
  for (let band = 0; band < 9; band += 1) {
    ctx.strokeStyle = tints[band % tints.length];
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 10 + (band % 3) * 8;
    const y0 = (band / 9) * height;
    ctx.beginPath();
    ctx.moveTo(-30, y0);
    ctx.bezierCurveTo(width * 0.25, y0 + rnd(-30, 30), width * 0.6, y0 + rnd(-40, 40), width + 30, y0 + rnd(-25, 25));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Sugar swirls.
  for (let i = 0; i < 6; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 4; a += 0.2) {
      const r = 6 + a * 4;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 26; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 9, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 12, 22, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Rainbow brick floor: glossy bricks, one smooth rainbow across the wall. */
const rainbowBrickGlowPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#ffeef6';
  ctx.fillRect(0, 0, width, height);
  const cols = 6;
  const rows = 9;
  const bw = width / cols;
  const bh = height / rows;
  for (let row = 0; row < rows; row += 1) {
    for (let col = -1; col <= cols; col += 1) {
      const x = col * bw + (row % 2 ? bw / 2 : 0);
      const y = row * bh;
      const hue = (350 + (x / width) * 300 - (y / height) * 40 + 360) % 360;
      ctx.fillStyle = `hsl(${hue} 95% 76%)`;
      roundRect(ctx, x + 2, y + 2, bw - 4, bh - 4, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      roundRect(ctx, x + 5, y + 4, bw - 10, bh * 0.15, 2);
      ctx.fill();
      for (let i = 0; i < 10; i += 1) {
        ctx.globalAlpha = 0.1 + Math.random() * 0.3;
        ctx.fillStyle = Math.random() < 0.6 ? '#ffffff' : '#8a5a90';
        ctx.fillRect(x + 5 + Math.random() * (bw - 10), y + 5 + Math.random() * (bh - 10), 1.4, 1.4);
      }
      ctx.globalAlpha = 1;
    }
  }
  if (veil) {
    ctx.fillStyle = `rgba(18, 10, 24, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Soft pastel checker floor: white and colour squares under a rainbow wash. */
const checkerSoftPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ffe8f2');
  bg.addColorStop(0.35, '#e8e8ff');
  bg.addColorStop(0.7, '#e0fff2');
  bg.addColorStop(1, '#fff0e0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const cells = 9;
  const cell = width / cells;
  for (let y = 0; y < cells; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      if ((x + y) % 2) continue;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      roundRect(ctx, x * cell + 1, y * cell + 1, cell - 2, cell - 2, 4);
      ctx.fill();
    }
  }
  // Soft colour bleed across the whole tile.
  // Crisp colour squares with pure white between them, like the picture.
  for (let y = 0; y < cells; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      if ((x + y) % 2 === 0) continue;
      const hue = (330 + (x / cells) * 120 + (y / cells) * 160) % 360;
      ctx.fillStyle = `hsl(${hue} 92% 84%)`;
      roundRect(ctx, x * cell + 1, y * cell + 1, cell - 2, cell - 2, 4);
      ctx.fill();
    }
  }
  for (let i = 0; i < 400; i += 1) {
    ctx.globalAlpha = 0.15 + Math.random() * 0.3;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.random() * width, Math.random() * height, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;
  if (veil) {
    ctx.fillStyle = `rgba(16, 10, 20, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/** Pastel Sky Runner floor: a marbled rainbow runway with citrus slices,
 *  gems and sugar sprinkles, painted from the candy-cloud artwork. */
const pastelSkyRunPainter = (ctx, width, height, veil = 0) => {
  // A soft rainbow pour runs across the tile, like the candy runway art.
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff9ed2');
  bg.addColorStop(0.18, '#ffc98a');
  bg.addColorStop(0.36, '#fff0a0');
  bg.addColorStop(0.54, '#98eec0');
  bg.addColorStop(0.72, '#96ccff');
  bg.addColorStop(0.88, '#c0a0ff');
  bg.addColorStop(1, '#ff9ed2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Marbled wrappers on top of the rainbow, drawn in a full sine cycle so the
  // tile repeats without a seam.
  const ribbons = [
    'rgba(255, 255, 255, 0.75)',
    'rgba(255, 150, 210, 0.6)',
    'rgba(140, 210, 255, 0.55)',
    'rgba(255, 244, 190, 0.6)',
    'rgba(196, 168, 255, 0.55)',
  ];
  for (let i = 0; i < 9; i += 1) {
    ctx.save();
    ctx.strokeStyle = ribbons[i % ribbons.length];
    ctx.lineWidth = width * (0.025 + (i % 3) * 0.016);
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(255, 255, 255, 0.7)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    for (let y = 0; y <= height; y += 12) {
      const x = (i / 8) * width + Math.sin((y / height) * Math.PI * 4 + i) * width * 0.06;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
  // A light gloss down the middle of the tile.
  const gloss = ctx.createLinearGradient(0, 0, 0, height);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  gloss.addColorStop(0.5, 'rgba(255, 255, 255, 0.03)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0.18)');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, width, height);
  // Citrus slices, gems and sprinkles floating on the marble.
  const citrus = (cx, cy, r, rind, pulp, light) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = rind;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 10; i += 1) {
      const a1 = (i / 10) * Math.PI * 2 + 0.05;
      const a2 = ((i + 1) / 10) * Math.PI * 2 - 0.05;
      ctx.fillStyle = i % 2 ? pulp : light;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r * 0.78, a1, a2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const gem = (cx, cy, s, top, bottom) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(0.12);
    const g = ctx.createLinearGradient(0, -s, 0, s);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.1);
    ctx.lineTo(s * 0.85, -s * 0.2);
    ctx.lineTo(0, s * 1.1);
    ctx.lineTo(-s * 0.85, -s * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = Math.max(1.5, s * 0.09);
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.1);
    ctx.lineTo(0, s * 1.1);
    ctx.moveTo(-s * 0.85, -s * 0.2);
    ctx.lineTo(s * 0.85, -s * 0.2);
    ctx.stroke();
    ctx.restore();
  };
  citrus(width * 0.2, height * 0.24, 34, '#ffab5e', '#ffb347', '#ffd27a');
  citrus(width * 0.76, height * 0.62, 30, '#ff9ec2', '#ff7fa8', '#ffc2d6');
  citrus(width * 0.3, height * 0.82, 26, '#b6e86a', '#bfe86a', '#e2ffb0');
  gem(width * 0.68, height * 0.28, 24, '#ffffff', '#8fd8ff');
  gem(width * 0.18, height * 0.56, 20, '#ffffff', '#ffa8dc');
  gem(width * 0.5, height * 0.9, 22, '#ffffff', '#c8b0ff');
  // Sugar grain.
  for (let i = 0; i < 900; i += 1) {
    ctx.globalAlpha = 0.15 + Math.random() * 0.55;
    ctx.fillStyle = Math.random() < 0.3 ? '#fff6c8' : '#ffffff';
    const s = 0.8 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 18; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 9, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(20, 10, 30, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};

/**
 * The six coat pictures the player sent, drawn on every floor as well as on the
 * Puffles. They are loaded at once, so a floor can read them on its first draw.
 */
const COAT_FLOORS = ['moss', 'galaxy', 'candycane', 'chrome', 'steam', 'coins', 'cloud', 'biolum'];
const coatFloorTex = {};
const coatFloorImages = {};
for (const name of COAT_FLOORS) {
  coatFloorImages[name] = null;
  new THREE.TextureLoader().load(`/assets/coat-${name}.webp`, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    coatFloorTex[name] = tex;
    coatFloorImages[name] = tex.image || null;
  });
}

/** Repeat a floor picture across the track and keep it sharp at a low angle. */
const wrapTexture = (tex) => {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  return tex;
};
/* Candy stripes over every floor picture, so the whole game wears stripes, not
   only the slide. The bands run across the track at a slant and stay pale, so
   the level art and the lane lines still read. */
const FLOOR_STRIPE_BANDS = ['#ff9ec7', '#ffd08a', '#a8e8ff', '#c6a8ff', '#b8f0c8'];
const paintFloorStripes = (ctx, width, height) => {
  const step = Math.max(22, width / 11);
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.translate(width / 2, height / 2);
  ctx.rotate(Math.PI / 7);
  ctx.translate(-width, -height);
  let i = 0;
  for (let x = -width; x < width * 3; x += step * 2) {
    ctx.fillStyle = FLOOR_STRIPE_BANDS[i % FLOOR_STRIPE_BANDS.length];
    ctx.fillRect(x, -height, step, height * 5);
    i += 1;
  }
  ctx.restore();
};
// A floor picture is a function, not a texture. The painter runs the first time
// a level or the gallery asks for that floor, so boot paints none of them.
const floorTexture = (painter, veil, size = 512) => () =>
  wrapTexture(canvasTexture((ctx, width, height) => {
    painter(ctx, width, height, veil);
    paintFloorStripes(ctx, width, height);
  }, size, size));
/** The picture behind a floor entry: a painter function or a ready texture. */
const floorSource = (tex) => (typeof tex === 'function' ? tex() : tex);

/* ── one palette for the whole game ────────────────────────────────
   Every painted floor and realm sky takes the candy-cloud rainbow wash, so
   each realm keeps its own picture but they all read as one pastel design. */
const PASTEL_BANDS = ['#ff9ec7', '#ffcfa3', '#fff5a8', '#b5f5d1', '#a6e1ff', '#d3b5ff'];
// Night floors. Their art is dark on purpose, so they take a screen wash and
// keep their colours. This list is measured once, so boot needs no pixel read.
const DARK_FLOORS = new Set([
  'rainbow', 'nebula', 'pixel', 'ember', 'light', 'rose', 'wood', 'gumdrop',
  'gummyBear', 'goldStar', 'bokeh', 'redStreak', 'butterfly', 'halftone',
  'redCloud', 'rainbowMist', 'rainbowGalaxyBand',
]);
const paintPastelWash = (ctx, width, height, strength = 0.3, dark = false) => {
  if (!ctx || !width || !height) return;
  const bands = ctx.createLinearGradient(0, 0, width, height);
  PASTEL_BANDS.forEach((color, i) => bands.addColorStop(i / (PASTEL_BANDS.length - 1), color));
  if (dark) {
    // Screen the rainbow over a night picture instead of lifting it to grey.
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = strength * 0.45;
    ctx.fillStyle = bands;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }
  // A white lift first, so the rainbow reads as a tint and not a vivid cover.
  // The lift follows the strength, or a full wash flattens the pattern.
  ctx.save();
  ctx.globalAlpha = (0.34 * strength) / 0.62;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = strength;
  ctx.fillStyle = bands;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
};

/** A pastel copy of a picture, ready to use as a texture. */
const washedTexture = (image, filter = null, strength = 0.38, dark = false) => {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  if (filter) ctx.filter = filter;
  ctx.drawImage(image, 0, 0);
  ctx.filter = 'none';
  paintPastelWash(ctx, canvas.width, canvas.height, strength, dark);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
};

/**
 * The pastel version of a floor. It is painted the first time a level uses the
 * floor, so boot only pays for the floors that level can reach.
 */
const paintFloorSkin = (skin) => {
  if (skin.painted) return skin.painted;
  const source = floorSource(skin.tex);
  skin.painted = source;
  const image = source && source.image;
  if (image && image.width && image.height) {
    // A floor tile under the level light reads darker than its own picture, so
    // lift it once here. The colours then match the art they came from.
    const lit = washedTexture(image, 'brightness(1.26) saturate(1.16)', 0.38, DARK_FLOORS.has(skin.name));
    lit.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    skin.painted = lit;
  }
  return skin.painted;
};
// A board that wears a floor's picture asks for it by name.
const floorTextureByName = (name) => {
  const skin = world.allGroundSkins.find((s) => s.name === name);
  return skin ? paintFloorSkin(skin) : null;
};
const gummyGroundTex = () => wrapTexture(gummyGroundTexture());
const sugarGroundTex = () => wrapTexture(sugarGroundTexture());
const rainbowGroundTex = () => wrapTexture(rainbowGroundTexture());
const nebulaGroundTex = () => wrapTexture(nebulaGroundTexture());
const pixelGroundTex = () => wrapTexture(pixelGroundTexture());
const emberGroundTex = () => wrapTexture(emberGroundTexture());
const lightGroundTex = () => wrapTexture(lightGroundTexture());
const roseGroundTex = () => wrapTexture(roseGroundTexture());
const woodGroundTex = () => wrapTexture(rainbowWoodGroundTexture());
const blushGroundTex = () => wrapTexture(blushSurfGroundTexture());
const iridescentGroundTex = () => wrapTexture(iridescentGroundTexture());
const causticsGroundTex = () => wrapTexture(causticsGroundTexture());
const sunlitSeaGroundTex = () => wrapTexture(sunlitSeaGroundTexture());
const gumdropGroundTex = floorTexture(gumdropPainter, 0.34);
const gummyBearGroundTex = floorTexture(gummyBearPainter, 0.3);
const candyTileGroundTex = floorTexture(candyTilePainter, 0.4);
const ginghamGroundTex = floorTexture(ginghamHeartPainter, 0.38);
const goldStarGroundTex = floorTexture(goldStarPainter, 0.34);
const bokehGroundTex = floorTexture(bokehRibbonPainter, 0.32);
const redStreakGroundTex = floorTexture(redStreakPainter, 0.3);
const leopardGroundTex = floorTexture(leopardPainter, 0.36);
const butterflyGroundTex = floorTexture(butterflyPainter, 0.3);
const halftoneGroundTex = floorTexture(halftonePainter, 0.32);
const redCloudGroundTex = floorTexture(redCloudPainter, 0.28);
const rainbowDripGroundTex = floorTexture(rainbowDripPainter, 0.34);
const pastelCheckerGroundTex = floorTexture(pastelCheckerPainter, 0.12);
const puffyStarGroundTex = floorTexture(puffyStarPainter, 0.32);
const gummyHeartGroundTex = floorTexture(gummyHeartPainter, 0.34);
const sweetShopGroundTex = floorTexture(sweetShopPainter, 0.34);
const pastelFruitGroundTex = floorTexture(pastelFruitPainter, 0.32);
const galaxySwirlGroundTex = floorTexture(galaxySwirlPainter, 0.4);
const kawaiiGroundTex = floorTexture(kawaiiStickerPainter, 0.34);
const crochetGroundTex = floorTexture(crochetPainter, 0.4);
const teddyGroundTex = floorTexture(teddyStickerPainter, 0.34);
const butterflyGlowGroundTex = floorTexture(butterflyGlowFloorPainter, 0.34);
const bubbleGroundTex = floorTexture(bubbleShinePainter, 0.3);
const nebulaWashGroundTex = floorTexture(nebulaWashPainter, 0.3);
const pastelBurstGroundTex = floorTexture(pastelBurstPainter, 0.3);
const rainbowSpiralGroundTex = floorTexture(rainbowSpiralPainter, 0.26);
const candyCuddleGroundTex = floorTexture(candyCuddlePainter, 0.18);
const candyFruitGroundTex = floorTexture(candyFruitPainter, 0.16);
const candyStarGroundTex = floorTexture(candyStarPainter, 0.16);
const rainbowGummyGroundTex = floorTexture(rainbowGummyPainter, 0.18);
const marshmallowSwirlGroundTex = floorTexture(marshmallowSwirlPainter, 0.12);
const buttercreamGroundTex = floorTexture(buttercreamPainter, 0.12);
const rainbowRoadGroundTex = floorTexture(rainbowRoadPainter, 0.14);
const crochetRainbowGroundTex = floorTexture(crochetRainbowPainter, 0.12);
const starDustGroundTex = floorTexture(starDustPainter, 0.14);
const rainbowNebulaGroundTex = floorTexture(rainbowNebulaPainter, 0.14);
const glitterWaveGroundTex = floorTexture(glitterWavePainter, 0.2);
const vaporCloudGroundTex = floorTexture(vaporCloudPainter, 0.16);
const puzzleGroundTex = floorTexture(puzzlePainter, 0.12);
const toyBrickGroundTex = floorTexture(toyBrickPainter, 0.18);
const rainbowBrickGroundTex = floorTexture(rainbowBrickPainter, 0.2);
const bubbleGlitterGroundTex = floorTexture(bubbleGlitterPainter, 0.06);
const rainbowMistGroundTex = floorTexture(rainbowMistPainter, 0.14);
const moonCloudGroundTex = floorTexture(moonCloudPainter, 0.1);
const lightRibbonGroundTex = floorTexture(lightRibbonPainter, 0.18);
const gemSparkleGroundTex = floorTexture(gemSparklePainter, 0.04);
const swirlBowGroundTex = floorTexture(swirlBowPainter, 0.04);
const violetNebulaGroundTex = floorTexture(violetNebulaPainter, 0.1);
const flutterDustGroundTex = floorTexture(flutterDustPainter, 0.04);
const petalFrostGroundTex = floorTexture(petalFrostPainter, 0.04);
const glossStarGroundTex = floorTexture(glossStarPainter, 0.06);
const rainbowBeamGroundTex = floorTexture(rainbowBeamFloorPainter, 0.1);
const glitterSpiralGroundTex = floorTexture(glitterSpiralPainter, 0.08);
const cosmicJellyGroundTex = floorTexture(cosmicJellyPainter, 0.06);
const mallowGlitterGroundTex = floorTexture(mallowGlitterPainter, 0.06);
const pearlBubbleGroundTex = floorTexture(pearlBubblePainter, 0.04);
const glitterSilkGroundTex = floorTexture(glitterSilkPainter, 0.06);
const leopardPastelGroundTex = floorTexture(leopardPastelPainter, 0.06);
const tieDyePopGroundTex = floorTexture(tieDyePopPainter, 0.06);
const checkerGlossGroundTex = floorTexture(checkerGlossPainter, 0.04);
const wishCloudGroundTex = floorTexture(wishCloudPainter, 0.05);
const lullabyStarGroundTex = floorTexture(lullabyStarPainter, 0.05);
const prismSmokeGroundTex = floorTexture(prismSmokePainter, 0.06);
const spectrumCloudGroundTex = floorTexture(spectrumCloudPainter, 0.06);
const opalGlassGroundTex = floorTexture(opalGlassPainter, 0.04);
const silkMarbleGroundTex = floorTexture(silkMarblePainter, 0.05);
const wishStarTileGroundTex = floorTexture(wishStarTilePainter, 0.05);
const sashStarGroundTex = floorTexture(sashStarPainter, 0.04);
const sorbetFluffGroundTex = floorTexture(sorbetFluffPainter, 0.04);
const rainbowSwirlGlowGroundTex = floorTexture(rainbowSwirlGlowPainter, 0.04);
const bubbleGlowGroundTex = floorTexture(bubbleGlowPainter, 0.04);
const starShineGroundTex = floorTexture(starShinePainter, 0.04);
const glitterMarbleGroundTex = floorTexture(glitterMarblePainter, 0.04);
const pastelRayGroundTex = floorTexture(pastelRayPainter, 0.04);
const jigsawPastelGroundTex = floorTexture(jigsawPastelPainter, 0.03);
const brickStudsPastelGroundTex = floorTexture(brickStudsPastelPainter, 0.03);
const toyBlockPopGroundTex = floorTexture(toyBlockPopPainter, 0.03);
const toyTrainGroundTex = floorTexture(toyTrainPainter, 0.03);
const toyBalloonGroundTex = floorTexture(toyBalloonPainter, 0.03);
const toyDinoGroundTex = floorTexture(toyDinoPainter, 0.03);
const toyRocketGroundTex = floorTexture(toyRocketPainter, 0.03);
/** Toy robot floor: pale steel with gears, rivets and bright bolts. */
const toyRobotPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#dfe9f7');
  bg.addColorStop(0.5, '#eef4ff');
  bg.addColorStop(1, '#d8e6f5');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#8fb8ff', '#ffd166', '#ff9ec8', '#8ff0d8'];
  for (let i = 0; i < 14; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const r = 16 + Math.random() * 26;
    ctx.strokeStyle = tints[i % tints.length];
    ctx.lineWidth = 6;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    for (let t = 0; t < 8; t += 1) {
      const a = (t / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
      ctx.lineTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6));
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 60; i += 1) {
    ctx.fillStyle = i % 3 ? '#ffffff' : '#a8c0e0';
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 2 + Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (veil) { ctx.fillStyle = `rgba(255, 255, 255, ${veil})`; ctx.fillRect(0, 0, width, height); }
};

/** Toy kite floor: open blue sky with paper kites and long tails. */
const toyKitePainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#cfe8ff');
  bg.addColorStop(0.55, '#e8f6ff');
  bg.addColorStop(1, '#fff4e0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff7fb0', '#ffd166', '#7ac8ff', '#8ff0c0', '#c8a0ff'];
  for (let i = 0; i < 9; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const s = 24 + Math.random() * 26;
    ctx.fillStyle = tints[i % tints.length];
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s * 0.7, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s * 0.7, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = tints[i % tints.length];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + s);
    for (let t = 1; t < 6; t += 1) ctx.lineTo(x + Math.sin(t * 1.6 + i) * 14, y + s + t * 12);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 16; i += 1) {
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.ellipse(Math.random() * width, Math.random() * height, 26 + Math.random() * 30, 12 + Math.random() * 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (veil) { ctx.fillStyle = `rgba(255, 255, 255, ${veil})`; ctx.fillRect(0, 0, width, height); }
};

/** Toy ball floor: cream felt with beach ball stripes. */
const toyBallPainter = (ctx, width, height, veil = 0) => {
  ctx.fillStyle = '#fff6e8';
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff6f9a', '#ffd166', '#5fc8ff', '#8ff0b0', '#c8a0ff', '#ffab6e'];
  for (let i = 0; i < 12; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const r = 26 + Math.random() * 34;
    for (let s = 0; s < 6; s += 1) {
      ctx.fillStyle = tints[s];
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, (s / 6) * Math.PI * 2, ((s + 1) / 6) * Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 26; i += 1) {
    ctx.fillStyle = tints[i % tints.length];
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 4 + Math.random() * 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (veil) { ctx.fillStyle = `rgba(255, 255, 255, ${veil})`; ctx.fillRect(0, 0, width, height); }
};

/** Toy bubble floor: mint soap film packed with round bubbles. */
const toyBubblesPainter = (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#dffcf4');
  bg.addColorStop(0.5, '#e8fbff');
  bg.addColorStop(1, '#fff0fb');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 40; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const r = 10 + Math.random() * 30;
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.55, 'rgba(180, 245, 255, 0.5)');
    g.addColorStop(1, 'rgba(255, 200, 245, 0)');
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 14; i += 1) sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 9, 0.9);
  if (veil) { ctx.fillStyle = `rgba(255, 255, 255, ${veil})`; ctx.fillRect(0, 0, width, height); }
};

const toyCrayonGroundTex = floorTexture(toyCrayonPainter, 0.03);
const toyRobotGroundTex = floorTexture(toyRobotPainter, 0.03);
const toyKiteGroundTex = floorTexture(toyKitePainter, 0.03);
const toyBallGroundTex = floorTexture(toyBallPainter, 0.03);
const toyBubblesGroundTex = floorTexture(toyBubblesPainter, 0.03);
const violetNebulaDriftGroundTex = floorTexture(violetNebulaDriftPainter, 0.03);
const deepStarFieldGroundTex = floorTexture(deepStarFieldPainter, 0.03);
const rainbowGalaxyBandGroundTex = floorTexture(rainbowGalaxyBandPainter, 0.03);
const marbledNebulaCloudGroundTex = floorTexture(marbledNebulaCloudPainter, 0.03);
const pastelCloudwayGroundTex = floorTexture(pastelCloudwayPainter, 0.03);
const berrySwirlFloorGroundTex = floorTexture(berrySwirlFloorPainter, 0.03);
const crochetCosmosGroundTex = floorTexture(crochetCosmosPainter, 0.03);
const sugarRushGroundTex = floorTexture(sugarRushFloorPainter, 0.03);
/** A soft candy floor: colour bands, pearl bubbles and sparkle stars. */
const softCandyFloorPainter = (a, b, c, tints) => (ctx, width, height, veil = 0) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, a);
  bg.addColorStop(0.5, b);
  bg.addColorStop(1, c);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 8; i += 1) {
    ctx.strokeStyle = tints[i % tints.length];
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 10 + i * 4;
    const y0 = (i / 8) * height;
    ctx.beginPath();
    ctx.moveTo(-30, y0);
    ctx.bezierCurveTo(width * 0.32, y0 + Math.random() * 50 - 25, width * 0.68, y0 + Math.random() * 50 - 25, width + 30, y0 + Math.random() * 40 - 20);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 30; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const r = 7 + Math.random() * 20;
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, tints[i % tints.length]);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.62;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 16; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 9, 0.9);
  }
  if (veil) {
    ctx.fillStyle = `rgba(255, 250, 255, ${veil})`;
    ctx.fillRect(0, 0, width, height);
  }
};
const lagoonLacePainter = softCandyFloorPainter('#d8fff6', '#e8f8ff', '#d0e8ff', ['#8fe8e0', '#a8f0e8', '#c8f6ff', '#ffffff']);
const peachParfaitPainter = softCandyFloorPainter('#ffe4d0', '#fff0e0', '#ffe8f0', ['#ffb08a', '#ffd0a8', '#ffc6d8', '#ffffff']);
const mintMeridianPainter = softCandyFloorPainter('#d8ffe8', '#e8fff4', '#d0f6ff', ['#8fe8c0', '#a8f6d8', '#c6fff0', '#ffffff']);
const violetVortexPainter = softCandyFloorPainter('#e0d0ff', '#f0e0ff', '#ffe0f8', ['#b08aff', '#d0a8ff', '#ff9ee8', '#ffffff']);
const roseReefPainter = softCandyFloorPainter('#ffd8e4', '#fff0f6', '#ffe0ea', ['#ff9eb8', '#ffb0c8', '#ffd0e0', '#ffffff']);
const lemonLanePainter = softCandyFloorPainter('#fff6c0', '#fffbe0', '#fff0b8', ['#ffe27a', '#fff2a8', '#c6f070', '#ffffff']);
const frostFernPainter = softCandyFloorPainter('#d8f0ff', '#e8f8ff', '#e4f6ff', ['#8ff0d0', '#bff6ff', '#c0e8ff', '#ffffff']);
const amberAutumnPainter = softCandyFloorPainter('#ffe0b0', '#fff0d0', '#ffe8c0', ['#ff9a4a', '#ffc070', '#ffd166', '#ffffff']);
const pearlPierPainter = softCandyFloorPainter('#e8f8ff', '#f6fdff', '#f0fcff', ['#bff0ff', '#d8f0fa', '#e8ffff', '#ffffff']);
const glitterSwirlPainter = softCandyFloorPainter('#ffd0f0', '#ffe0f8', '#ffc0e8', ['#ff8fd0', '#ffd166', '#8ff0ff', '#ffffff']);
const iridescentRibbonPainter = softCandyFloorPainter('#d8e8ff', '#e8f0ff', '#f0e0ff', ['#8ff0ff', '#ffd0f0', '#ffe8a0', '#ffffff']);
const candyMoonDriftPainter = softCandyFloorPainter('#ffc0e8', '#ffd8f4', '#e0f8ff', ['#bff6ff', '#ff9ad8', '#ffffff', '#d8e0ff']);
const candyflossNebulaPainter = softCandyFloorPainter('#e0d0ff', '#f0e0ff', '#ffe0f0', ['#b8a8ff', '#ffd0c0', '#ffe0a0', '#ffffff']);
const starglitterGalaxyPainter = softCandyFloorPainter('#ffc8ec', '#e0d0ff', '#c0e8ff', ['#ff9ad8', '#b8a8ff', '#8ff0ff', '#ffd166']);
const gummyStarSkyPainter = softCandyFloorPainter('#d8c8ff', '#ffd8f0', '#c8e8ff', ['#a8e8ff', '#ffe0a0', '#ffb0d8', '#ffffff']);
const fruitParadeGlossPainter = softCandyFloorPainter('#e8dcff', '#f8e8ff', '#ffe8f0', ['#a8e8b0', '#ffb0c8', '#ffe08a', '#ffffff']);
const woolCosmosPainter = softCandyFloorPainter('#ffd0e8', '#e0d8ff', '#c8e8ff', ['#ffe0a0', '#ffb0d0', '#a8e0ff', '#ffffff']);
const mallowSwirlPainter = softCandyFloorPainter('#ffc0e8', '#e0d0ff', '#c0e8ff', ['#ff9ad8', '#c8b0ff', '#a8e0ff', '#ffffff']);
const creamRainbowPainter = softCandyFloorPainter('#ffe0f0', '#fff0e0', '#e0fff0', ['#ffb0d0', '#c8f0c0', '#ffe8a0', '#ffffff']);
const woolRainbowPainter = softCandyFloorPainter('#ffe0d0', '#d8e0ff', '#fff0c8', ['#ffb0c0', '#a8d8ff', '#ffe8a0', '#ffffff']);
const cuddleCloudPainter = softCandyFloorPainter('#ffd8f0', '#e8d0ff', '#d0f0ff', ['#ffb0e0', '#c8e8ff', '#ffe8a0', '#ffffff']);

/* The Finishing Touches: one themed floor for each new stage. */
const finishingFloorPainter = (kind) => (ctx, width, height) => {
  const n = 4, s = width / n;
  if (kind === 'crystal') {
    ctx.fillStyle = '#241448'; ctx.fillRect(0, 0, width, height);
    const cols = ['#7a52e8', '#44c8f4', '#b07cff', '#5ad8f0'];
    for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
      ctx.fillStyle = cols[(r * 2 + c) % cols.length];
      ctx.fillRect(c * s + 5, r * s + 5, s - 10, s - 10);
      const g = ctx.createLinearGradient(c * s, r * s, c * s + s, r * s + s);
      g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(20,6,60,0.28)');
      ctx.fillStyle = g; ctx.fillRect(c * s + 5, r * s + 5, s - 10, s - 10);
      ctx.strokeStyle = 'rgba(240,248,255,0.8)'; ctx.lineWidth = 4; ctx.strokeRect(c * s + 5, r * s + 5, s - 10, s - 10);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(c * s + s * 0.7, r * s + s * 0.3, 5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'volcano') {
    ctx.fillStyle = '#ff8fc0'; ctx.fillRect(0, 0, width, height);
    const cols = ['#e6c38b', '#7a4527', '#f0d29a', '#68381f'];
    for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
      ctx.fillStyle = cols[(r * 2 + c) % cols.length];
      ctx.fillRect(c * s + 8, r * s + 8, s - 16, s - 16);
      ctx.fillStyle = 'rgba(255,225,190,0.25)'; ctx.fillRect(c * s + 14, r * s + 14, s - 28, 14);
      ctx.fillStyle = 'rgba(60,25,10,0.32)';
      for (let i = 0; i < 5; i += 1) { ctx.beginPath(); ctx.arc(c * s + 24 + ((i * 47 + r * 23 + c * 17) % (s - 48)), r * s + 32 + ((i * 31 + c * 19) % (s - 58)), 5, 0, Math.PI * 2); ctx.fill(); }
    }
    for (let i = 0; i < 22; i += 1) { ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.8)' : '#ffe6f4'; ctx.beginPath(); ctx.arc((i * 139) % width, (i * 271) % height, 4 + (i % 4), 0, Math.PI * 2); ctx.fill(); }
  } else if (kind === 'boba') {
    ctx.fillStyle = '#f2ddbd'; ctx.fillRect(0, 0, width, height);
    const pair = ['#c98552', '#f7e6c8'];
    for (let r = 0; r < 2; r += 1) for (let c = 0; c < 2; c += 1) {
      const cx = c * (width / 2) + width / 4, cy = r * (width / 2) + width / 4;
      for (let i = 7; i > 0; i -= 1) {
        ctx.fillStyle = pair[i % 2]; ctx.beginPath();
        ctx.arc(cx, cy, (width * 0.26) * (i / 7), i * 0.9, i * 0.9 + Math.PI * 1.55); ctx.lineTo(cx, cy); ctx.closePath(); ctx.fill();
      }
    }
    for (let i = 0; i < 24; i += 1) {
      const px = (i * 173 + 37) % width, py = (i * 97 + 51) % height, rr = 9 + (i % 5);
      const g = ctx.createRadialGradient(px - 3, py - 4, 1, px, py, rr);
      g.addColorStop(0, '#6a4a3a'); g.addColorStop(0.5, '#24130d'); g.addColorStop(1, '#0d0705');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, rr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,240,220,0.55)'; ctx.beginPath(); ctx.arc(px - rr * 0.3, py - rr * 0.35, rr * 0.22, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'waffle') {
    ctx.fillStyle = '#e8b472'; ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#bd8044'; ctx.lineWidth = 9;
    for (let i = -width; i < width * 2; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + width, width); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, width); ctx.lineTo(i + width, 0); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,229,178,0.65)'; ctx.lineWidth = 3;
    for (let i = -width; i < width * 2; i += 64) {
      ctx.beginPath(); ctx.moveTo(i + 4, 6); ctx.lineTo(i + width + 4, width + 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + 4, width - 6); ctx.lineTo(i + width + 4, -6); ctx.stroke();
    }
    const cols = ['#ff7fae', '#5fd0ff', '#ffe066', '#8ff08a', '#ffffff'];
    for (let i = 0; i < 38; i += 1) { ctx.save(); ctx.translate((i * 137 + 23) % width, (i * 211 + 47) % height); ctx.rotate((i * 0.7) % 3); ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(-8, -3, 16, 6); ctx.restore(); }
  } else if (kind === 'neon') {
    ctx.fillStyle = '#120a2e'; ctx.fillRect(0, 0, width, height);
    for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
      ctx.fillStyle = (r + c) % 2 ? '#1e1252' : '#24165c'; ctx.fillRect(c * s, r * s, s, s);
      ctx.strokeStyle = (r + c) % 2 ? '#39e8ff' : '#ff4fd8'; ctx.lineWidth = 5; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 12;
      ctx.strokeRect(c * s + 5, r * s + 5, s - 10, s - 10); ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(c * s + 18, r * s + s * 0.42, s - 36, 5);
    }
    ctx.fillStyle = '#ffe066'; for (let i = 0; i < 22; i += 1) { ctx.beginPath(); ctx.arc((i * 151 + 11) % width, (i * 89 + 29) % height, 2.5, 0, Math.PI * 2); ctx.fill(); }
  } else if (kind === 'winter') {
    ctx.fillStyle = '#f4fbff'; ctx.fillRect(0, 0, width, height);
    const cols = ['#bfeaff', '#d9f4ff', '#a9e0ff', '#e8f9ff'];
    for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
      ctx.fillStyle = cols[(r + c * 2) % cols.length]; ctx.fillRect(c * s + 7, r * s + 7, s - 14, s - 14);
      const g = ctx.createLinearGradient(c * s, r * s, c * s + s, r * s + s);
      g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(90,150,200,0.25)');
      ctx.fillStyle = g; ctx.fillRect(c * s + 7, r * s + 7, s - 14, s - 14);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7; ctx.strokeRect(c * s + 4, r * s + 4, s - 8, s - 8);
    }
    for (let i = 0; i < 16; i += 1) {
      ctx.save(); ctx.translate((i * 149 + 31) % width, (i * 197 + 17) % height); ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 3; k += 1) { ctx.rotate(Math.PI / 3); ctx.fillRect(-12, -2.5, 24, 5); }
      ctx.restore();
    }
    ctx.fillStyle = '#ff7f9a'; for (let i = 0; i < 10; i += 1) { ctx.beginPath(); ctx.arc((i * 211 + 80) % width, (i * 157 + 90) % height, 6, 0, Math.PI * 2); ctx.fill(); }
  }
};
const crystalCavernGlazePainter = finishingFloorPainter('crystal');
const bubblegumSodaVolcanoPainter = finishingFloorPainter('volcano');
const midnightBobaBazaarPainter = finishingFloorPainter('boba');
const waffleConeSkywayPainter = finishingFloorPainter('waffle');
const neonArcadeTaffyPainter = finishingFloorPainter('neon');
const winterFestivalFrostingPainter = finishingFloorPainter('winter');

const bubblegumBayouGroundTex = floorTexture(bubblegumBayouPainter, 0.03);
const lagoonLaceGroundTex = floorTexture(lagoonLacePainter, 0.03);
const peachParfaitGroundTex = floorTexture(peachParfaitPainter, 0.03);
const mintMeridianGroundTex = floorTexture(mintMeridianPainter, 0.03);
const violetVortexGroundTex = floorTexture(violetVortexPainter, 0.03);
const roseReefGroundTex = floorTexture(roseReefPainter, 0.03);
const lemonLaneGroundTex = floorTexture(lemonLanePainter, 0.03);
const frostFernGroundTex = floorTexture(frostFernPainter, 0.03);
const amberAutumnGroundTex = floorTexture(amberAutumnPainter, 0.03);
const pearlPierGroundTex = floorTexture(pearlPierPainter, 0.03);
const glitterSwirlGroundTex = floorTexture(glitterSwirlPainter, 0.03);
const iridescentRibbonGroundTex = floorTexture(iridescentRibbonPainter, 0.03);
const candyMoonDriftGroundTex = floorTexture(candyMoonDriftPainter, 0.03);
const candyflossNebulaGroundTex = floorTexture(candyflossNebulaPainter, 0.03);
const starglitterGalaxyGroundTex = floorTexture(starglitterGalaxyPainter, 0.03);
const gummyStarSkyGroundTex = floorTexture(gummyStarSkyPainter, 0.03);
const fruitParadeGlossGroundTex = floorTexture(fruitParadeGlossPainter, 0.03);
const woolCosmosGroundTex = floorTexture(woolCosmosPainter, 0.03);
const mallowSwirlGroundTex = floorTexture(mallowSwirlPainter, 0.03);
const creamRainbowGroundTex = floorTexture(creamRainbowPainter, 0.03);
const woolRainbowGroundTex = floorTexture(woolRainbowPainter, 0.03);
const cuddleCloudGroundTex = floorTexture(cuddleCloudPainter, 0.03);
const crystalCavernGlazeGroundTex = floorTexture(crystalCavernGlazePainter, 0.03);
const bubblegumSodaVolcanoGroundTex = floorTexture(bubblegumSodaVolcanoPainter, 0.03);
const midnightBobaBazaarGroundTex = floorTexture(midnightBobaBazaarPainter, 0.03);
const waffleConeSkywayGroundTex = floorTexture(waffleConeSkywayPainter, 0.03);
const neonArcadeTaffyGroundTex = floorTexture(neonArcadeTaffyPainter, 0.03);
const winterFestivalFrostingGroundTex = floorTexture(winterFestivalFrostingPainter, 0.03);
const neonNectarGroundTex = floorTexture(neonNectarPainter, 0.03);
const opalTundraGroundTex = floorTexture(opalTundraPainter, 0.03);
const cinnamonSpireGroundTex = floorTexture(cinnamonSpirePainter, 0.03);
const rainbowBrickGlowGroundTex = floorTexture(rainbowBrickGlowPainter, 0.03);
const checkerSoftGroundTex = floorTexture(checkerSoftPainter, 0.03);
const pastelSkyGroundTex = floorTexture(pastelSkyRunPainter, 0.03);
const moonStarGlowGroundTex = floorTexture(moonStarGlowPainter, 0.04);
const planetPuffGroundTex = floorTexture(planetPuffPainter, 0.04);
const orchidDreamGroundTex = floorTexture(orchidDreamPainter, 0.04);
const starCloudGroundTex = wrapTexture(floorTexture(cloudBankFloor({
  palette: ['#ffffff', '#e8d8ff', '#cfe4ff', '#ffd6ea'],
  sky: ['#b8a0ff', '#ffcdf4', '#a8d0ff'],
  puffs: 40,
  size: 110,
  stars: true,
}), 0.34));
const loadTexture = async (name, fallback) => {
  try {
    const texture = await texLoader.loadAsync(`/assets/${name}`);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  } catch (error) {
    console.error(`[assets] Could not load ${name}; using a fallback texture.`, error);
    return fallback();
  }
};
// The new character files are meshopt- or draco-compressed, so the loader needs
// the decoders. They are asked for first, so they arrive beside the files.
const meshoptReady = import('three/addons/libs/meshopt_decoder.module.js').then((m) => m.MeshoptDecoder);
const dracoReady = import('three/addons/loaders/DRACOLoader.js').then(({ DRACOLoader }) => {
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  return draco;
});
const loadPuffleModel = async (name = 'puffle-confetti.glb') => {
  try {
    const loader = new GLTFLoader();
    const [decoder, draco] = await Promise.all([meshoptReady, dracoReady]);
    await decoder.ready;
    loader.setMeshoptDecoder(decoder);
    loader.setDRACOLoader(draco);
    const gltf = await loader.loadAsync(`/assets/${name}`);
    return gltf.scene;
  } catch (error) {
    console.error(`[assets] Could not load ${name}; using the built-in Puffle model.`, error);
    return null;
  }
};
// Start the character model and all boot textures together, so the model file
// never waits behind them.
const whiteModelRequest = loadPuffleModel(DEFAULT_PUFFLE_MODEL.file);
const [skyTex, sparkleTex, grassTex, fieldTex, launcherWallTex] = await Promise.all([
  loadTexture('sky-islands.webp', gradientFallback),
  loadTexture('sparkle.webp', () => softCircleTexture(128, 0.5)),
  loadTexture('island-grass.webp', grassFallback),
  loadTexture('field-grass.webp', grassFallback),
  // The rainbow brick wall skin for the cannon and the other launchers.
  loadTexture('launcher-wall.jpg', () => null),
]);
if (launcherWallTex) {
  launcherWallTex.wrapS = THREE.RepeatWrapping;
  launcherWallTex.wrapT = THREE.RepeatWrapping;
  launcherWallTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
}
// Cherry-blossom coins replace the old star coins; the realm tints them.
const coinTex = blossomCoinTexture();
grassTex.wrapS = THREE.RepeatWrapping;
grassTex.wrapT = THREE.RepeatWrapping;
grassTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
fieldTex.wrapS = THREE.RepeatWrapping;
fieldTex.wrapT = THREE.RepeatWrapping;
fieldTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
// New character files only. The old sprite-puffle.glb is not used at all.
// The white character file is the model every Puffle wears. It replaces the
// old Confetti model; the Confetti and Glitter files are not loaded at all.
// Do not hold the title screen for the model file. The built-in Puffle shows
// at once and the model swaps in when it arrives.
let whiteModel = await Promise.race([
  whiteModelRequest,
  new Promise((resolve) => setTimeout(() => resolve(null), 600)),
]);
// The result screen draws the player with the old Confetti name, so that name
// now points at the white model too.
const puffleModels = { confetti: whiteModel, white: whiteModel };
let playerModel = whiteModel;
setPuffleFile(whiteModel);
// The Candy Rush characters from the GitHub repo load in the background, one
// at a time and after the title is up, so they never slow the start or a run.
const characterModels = {};
const CHARACTER_FILES = CHARACTER_MODEL_ASSETS;
let refreshCandyCharacter = null;
const loadCharacterModels = async () => {
  for (const asset of CHARACTER_FILES) {
    const model = await loadPuffleModel(asset.file);
    if (model) {
      characterModels[asset.name] = model;
      refreshCandyCharacter?.(asset.name);
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
};
setTimeout(loadCharacterModels, 3000);
let applyLateWhiteModel = null;
whiteModelRequest.then((model) => {
  if (!model || model === whiteModel) return;
  whiteModel = model;
  playerModel = model;
  puffleModels.confetti = model;
  puffleModels.white = model;
  setPuffleFile(model);
  applyLateWhiteModel?.(model);
});

/**
 * The shared island sky. It is painted at 2048 wide on first use, with a white
 * overlay that lifts the shadows. No pixel read-back happens at boot.
 */
const paintIslandSky = (ctx, width, height) => {
  const image = skyTex?.image;
  if (!image?.width) return;
  ctx.drawImage(image, 0, 0, width, height);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, 0, width, height);
};
const skyBase = lazySkyTexture(paintIslandSky, 2048, 1024, { wash: 0 });
// The washed copy is used by the realms that have no painted sky of their own.
let skyFallbackTex = skyBase;
// Set once the sky mesh exists, for the late images below.
let skyMesh = null;
// Lucky Galaxy keeps its own painted sky. The picture loads in the background
// and is painted only if that realm is shown, so boot pays nothing for it.
const luckySkyArt = { image: null };
const luckySkyBase = lazySkyTexture((ctx, width, height) => {
  const image = luckySkyArt.image;
  if (image?.width) {
    ctx.drawImage(image, 0, 0, width, height);
    return;
  }
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#3a2a78');
  bg.addColorStop(0.55, '#b86ad0');
  bg.addColorStop(1, '#ffd0ee');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
}, 2048, 1024, { wash: 0.7 });
luckySkyBase.wrapS = THREE.RepeatWrapping;
luckySkyBase.wrapT = THREE.RepeatWrapping;
loadTexture('sky-lucky.webp', gradientFallback).then((tex) => {
  luckySkyArt.image = tex.image || null;
  const art = luckySkyBase.userData.sky;
  if (art?.painted && luckySkyArt.image) {
    art.painted = false;
    if (skyMesh?.material.map === luckySkyBase) {
      paintSkyTexture(luckySkyBase);
      skyMesh.material.needsUpdate = true;
    }
  }
});
// Sugarcloud Castle's own sky: a lavender to pink dusk, a wide pastel rainbow,
// cloud banks, a crocheted sun, a crescent moon and candy stars.
const paintSugarcloudSky = (ctx, width, height) => {
  cloudPuffPainter(ctx, width, height, {
    palette: ['#fff6fd', '#ffd6ee', '#e8d8ff', '#ffffff', '#d6ecff'],
    sky: ['#a99ae6', '#f0bcee', '#ffe6f4'],
    puffs: 40,
    size: 96,
    stars: true,
  });
  // Six soft bands, low and wide, so the rainbow sits behind the castles.
  const bands = ['#ff9ecb', '#ffc27a', '#fff2a8', '#a8f0c0', '#a8dcff', '#c6a8ff'];
  const cx = width * 0.5;
  const cy = height * 0.92;
  for (let i = 0; i < bands.length; i += 1) {
    ctx.beginPath();
    ctx.arc(cx, cy, width * (0.1 + i * 0.012), Math.PI * 1.04, Math.PI * 1.96);
    ctx.strokeStyle = bands[i];
    ctx.lineWidth = width * 0.012;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // A crocheted sun with soft rays.
  const sx = width * 0.8;
  const sy = height * 0.17;
  const sr = width * 0.042;
  ctx.save();
  ctx.fillStyle = '#ffe6a8';
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(sx + Math.cos(a) * sr * 1.42, sy + Math.sin(a) * sr * 1.42, sr * 0.3, sr * 0.15, a, 0, Math.PI * 2);
    ctx.fill();
  }
  const sun = ctx.createRadialGradient(sx - sr * 0.3, sy - sr * 0.3, sr * 0.2, sx, sy, sr);
  sun.addColorStop(0, '#fffbe0');
  sun.addColorStop(1, '#ffd98a');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // A crescent moon, cut with two arcs so no pixels are erased.
  const mx = width * 0.16;
  const my = height * 0.2;
  const mr = width * 0.038;
  ctx.save();
  ctx.fillStyle = '#fff2fb';
  ctx.beginPath();
  ctx.arc(mx, my, mr, Math.PI * 0.4, Math.PI * 1.6, false);
  ctx.arc(mx + mr * 0.45, my - mr * 0.12, mr * 0.86, Math.PI * 1.55, Math.PI * 0.45, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Candy stars.
  for (let i = 0; i < 90; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height * 0.8;
    const s = 3 + Math.random() * 8;
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.random() * 0.5;
    ctx.strokeStyle = Math.random() < 0.5 ? '#ffffff' : '#fff6c0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s);
    ctx.lineTo(x, y + s);
    ctx.stroke();
    ctx.restore();
  }
};
const sugarcloudSkyBase = lazySkyTexture(paintSugarcloudSky, 2048, 1024);

/** Rainbow smoke in front of a violet night, thick with white star dust. */
const paintNebulaRainbowSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#5f22a8');
  bg.addColorStop(0.45, '#b02ac8');
  bg.addColorStop(1, '#ff8ac8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff3fb0', '#ff9a3c', '#ffe23c', '#5cff8a', '#3fd8ff', '#8a4bff'];
  ctx.save();
  for (let i = 0; i < 76; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const s = 80 + Math.random() * 220;
    const color = tints[(Math.random() * tints.length) | 0];
    for (let j = 0; j < 7; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.6;
      const py = cy + (Math.random() - 0.5) * s * 0.9;
      const rad = s * (0.2 + Math.random() * 0.3);
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, color);
      g.addColorStop(0.55, `${color}88`);
      g.addColorStop(1, `${color}00`);
      ctx.globalAlpha = 0.34 + Math.random() * 0.26;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  for (let i = 0; i < 320; i += 1) {
    ctx.globalAlpha = 0.35 + Math.random() * 0.65;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, 0.8 + Math.random() * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

/** Pink star clouds under a wide rainbow, with a cratered moon. */
const paintSpectrumSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#2a1260');
  bg.addColorStop(0.4, '#6a2aa0');
  bg.addColorStop(0.75, '#d04aa8');
  bg.addColorStop(1, '#ff9ad0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Nebula clouds hugging both sides of the sky.
  const tints = ['#ff4fb8', '#c02ad0', '#ff8ab0', '#8a3bff'];
  for (let i = 0; i < 40; i += 1) {
    const left = Math.random() < 0.5;
    const cx = left ? Math.random() * width * 0.32 : width * (0.68 + Math.random() * 0.32);
    const cy = height * (0.3 + Math.random() * 0.7);
    const s = 60 + Math.random() * 140;
    const color = tints[(Math.random() * tints.length) | 0];
    for (let j = 0; j < 7; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.6;
      const py = cy + (Math.random() - 0.5) * s * 0.7;
      const rad = s * (0.2 + Math.random() * 0.3);
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.18 + Math.random() * 0.2;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // The rainbow, thick and low, like the reference.
  const bands = ['#ff5fa8', '#ffb04a', '#fff07a', '#8ff0a8', '#5fd0ff', '#a88aff'];
  const cx = width * 0.5;
  const cy = height * 0.95;
  for (let i = 0; i < bands.length; i += 1) {
    ctx.beginPath();
    ctx.arc(cx, cy, width * (0.1 + i * 0.013), Math.PI * 1.03, Math.PI * 1.97);
    ctx.strokeStyle = bands[i];
    ctx.lineWidth = width * 0.013;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // A pale moon with soft craters.
  const mx = width * 0.22;
  const my = height * 0.24;
  const mr = width * 0.055;
  const moon = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.35, mr * 0.2, mx, my, mr);
  moon.addColorStop(0, '#fff2ff');
  moon.addColorStop(0.65, '#f0c0ea');
  moon.addColorStop(1, '#c98ac8');
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 120, 200, 0.35)';
  for (let i = 0; i < 6; i += 1) {
    ctx.beginPath();
    ctx.arc(mx + (Math.random() - 0.5) * mr * 1.2, my + (Math.random() - 0.5) * mr * 1.2, mr * (0.08 + Math.random() * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }
  // Big four-point stars.
  for (let i = 0; i < 70; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height * 0.8;
    const s = 4 + Math.random() * 12;
    ctx.save();
    ctx.globalAlpha = 0.6 + Math.random() * 0.4;
    ctx.strokeStyle = Math.random() < 0.4 ? '#ffe6ff' : '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s);
    ctx.lineTo(x, y + s);
    ctx.stroke();
    ctx.restore();
  }
};

/** A rose glass sea under a huge opal moon and soft pink clouds. */
const paintOpalMoonSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#d8a8f0');
  bg.addColorStop(0.45, '#ffc6ea');
  bg.addColorStop(0.64, '#ffd6ee');
  bg.addColorStop(1, '#ffb8e0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // A faint rainbow on the left.
  const bands = ['#ffe0f0', '#ffe8c0', '#fff6d8', '#d8fff0', '#d8ecff'];
  for (let i = 0; i < bands.length; i += 1) {
    ctx.beginPath();
    ctx.arc(width * 0.34, height * 0.36, width * (0.16 + i * 0.02), Math.PI * 1.02, Math.PI * 1.7);
    ctx.strokeStyle = bands[i];
    ctx.lineWidth = width * 0.02;
    ctx.stroke();
  }
  // Fluffy clouds across the middle of the sky.
  for (let i = 0; i < 18; i += 1) {
    const cx = Math.random() * width;
    const cy = height * (0.24 + Math.random() * 0.32);
    const s = 70 + Math.random() * 110;
    for (let j = 0; j < 7; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.5;
      const py = cy + (Math.random() - 0.5) * s * 0.5;
      const rad = s * (0.3 + Math.random() * 0.3);
      const g = ctx.createRadialGradient(px, py - rad * 0.3, rad * 0.1, px, py, rad);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.6, '#ffe8f6');
      g.addColorStop(1, 'rgba(255,214,238,0.3)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The opal moon.
  const mx = width * 0.6;
  const my = height * 0.3;
  const mr = width * 0.095;
  const moon = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.35, mr * 0.15, mx, my, mr);
  moon.addColorStop(0, '#ffffff');
  moon.addColorStop(0.4, '#ffd6f0');
  moon.addColorStop(0.7, '#d8b0ff');
  moon.addColorStop(1, '#a88aff');
  ctx.save();
  ctx.shadowColor = 'rgba(255, 220, 250, 0.85)';
  ctx.shadowBlur = 40;
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Opal swirls inside the moon.
  for (let i = 0; i < 14; i += 1) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = ['#7fd8ff', '#ff9ad8', '#c6b0ff', '#ffffff'][i % 4];
    ctx.lineWidth = mr * 0.09;
    ctx.beginPath();
    ctx.arc(mx + (Math.random() - 0.5) * mr * 0.8, my + (Math.random() - 0.5) * mr * 0.8, mr * (0.2 + Math.random() * 0.5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // The rose glass sea along the bottom, with a sun glint and sparkles.
  const sea = ctx.createLinearGradient(0, height * 0.62, 0, height);
  sea.addColorStop(0, 'rgba(255, 214, 240, 0.35)');
  sea.addColorStop(0.5, '#ffc0e4');
  sea.addColorStop(1, '#f79ed6');
  ctx.fillStyle = sea;
  ctx.fillRect(0, height * 0.64, width, height * 0.36);
  for (let i = 0; i < 26; i += 1) {
    ctx.beginPath();
    const y = height * (0.66 + i * 0.013);
    ctx.moveTo(0, y);
    for (let x = 0; x <= width; x += 22) ctx.lineTo(x, y + Math.sin(x * 0.01 + i) * 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  for (let i = 0; i < 260; i += 1) {
    const x = Math.random() * width;
    const y = height * (0.66 + Math.random() * 0.34);
    const s = 1 + Math.random() * 4;
    ctx.globalAlpha = 0.35 + Math.random() * 0.65;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
};

/** Marbled lilac and blue smoke, thick with white stars. */
const paintSilkVeilSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#4a1f88');
  bg.addColorStop(0.32, '#7a4bd0');
  bg.addColorStop(0.58, '#9a7ae8');
  bg.addColorStop(0.8, '#6aa8f0');
  bg.addColorStop(1, '#2f4fc0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#c8a8ff', '#8ab8ff', '#6ae0ff', '#e0b8ff', '#ffffff', '#a8f0ff'];
  for (let i = 0; i < 70; i += 1) {
    const cx = Math.random() * width;
    const cy = Math.random() * height;
    const s = 90 + Math.random() * 240;
    const color = tints[(Math.random() * tints.length) | 0];
    for (let j = 0; j < 5; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.4;
      const py = cy + (Math.random() - 0.5) * s * 0.8;
      const rad = s * (0.2 + Math.random() * 0.3);
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.14 + Math.random() * 0.18;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Long silk ribbons that fold across the sky.
  for (let i = 0; i < 60; i += 1) {
    const x0 = Math.random() * width;
    const y0 = Math.random() * height;
    const len = width * (0.1 + Math.random() * 0.22);
    ctx.save();
    ctx.globalAlpha = 0.1 + Math.random() * 0.22;
    ctx.strokeStyle = tints[(Math.random() * tints.length) | 0];
    ctx.lineWidth = 6 + Math.random() * 34;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(
      x0 + len * 0.4, y0 - len * 0.5,
      x0 + len * 0.7, y0 + len * 0.45,
      x0 + len, y0 - len * 0.15,
    );
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 1400; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.75;
    ctx.fillStyle = Math.random() < 0.25 ? '#fff8d0' : '#ffffff';
    const s = 0.7 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 70; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 14, 0.95);
  }
};

/** A deep blue wish night: glowing star shapes, shooting stars and soft clouds. */
const paintStarWishSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0b1050');
  bg.addColorStop(0.3, '#1b2a9a');
  bg.addColorStop(0.6, '#4a4ad0');
  bg.addColorStop(0.85, '#b07ae8');
  bg.addColorStop(1, '#ffb8e0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // A soft milky band of starlight, built from feathered blobs so it has no
  // hard edge where it meets the night.
  for (let i = 0; i < 90; i += 1) {
    const t = i / 90;
    const bx = width * (0.12 + t * 1.0);
    const by = height * (0.55 - t * 0.42) + (Math.random() - 0.5) * height * 0.09;
    const rad = width * (0.05 + Math.random() * 0.07);
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
    g.addColorStop(0, `rgba(220, 215, 255, ${0.1 + Math.random() * 0.1})`);
    g.addColorStop(0.5, 'rgba(200, 190, 255, 0.05)');
    g.addColorStop(1, 'rgba(200, 190, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pink and mint clouds along the bottom edge.
  const tints = ['#ffb0e0', '#9af0ff', '#c8b8ff', '#ffd6f0'];
  for (let i = 0; i < 26; i += 1) {
    const cx = Math.random() * width;
    const cy = height * (0.72 + Math.random() * 0.3);
    const s = 70 + Math.random() * 150;
    const color = tints[(Math.random() * tints.length) | 0];
    for (let j = 0; j < 6; j += 1) {
      const px = cx + (Math.random() - 0.5) * s * 1.5;
      const py = cy + (Math.random() - 0.5) * s * 0.5;
      const rad = s * (0.22 + Math.random() * 0.3);
      const g = ctx.createRadialGradient(px, py - rad * 0.25, rad * 0.1, px, py, rad);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.3 + Math.random() * 0.3;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 1600; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.8;
    ctx.fillStyle = Math.random() < 0.2 ? '#ffe8b0' : '#ffffff';
    const s = 0.6 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The glowing star shapes, in candy colours.
  const starTints = ['#c6f6ff', '#ffb8f0', '#b8ffd6', '#fff0a8', '#c8c0ff'];
  for (let i = 0; i < 16; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height * 0.82;
    const s = 16 + Math.random() * 26;
    const color = starTints[(Math.random() * starTints.length) | 0];
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 34;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    starPath(ctx, x, y, s);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 5; i += 1) {
    const x = Math.random() * width * 0.8;
    const y = Math.random() * height * 0.5;
    const len = width * (0.1 + Math.random() * 0.1);
    const streak = ctx.createLinearGradient(x, y, x + len, y + len * 0.35);
    streak.addColorStop(0, 'rgba(255,255,255,0.95)');
    streak.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = streak;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + len * 0.35);
    ctx.stroke();
  }
};

/** A deep star field cut by one wide rainbow sash. */
const paintRainbowVeilSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#1a0b3a');
  bg.addColorStop(0.4, '#2a1460');
  bg.addColorStop(0.75, '#3a2a80');
  bg.addColorStop(1, '#241a58');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 2200; i += 1) {
    ctx.globalAlpha = 0.18 + Math.random() * 0.82;
    ctx.fillStyle = Math.random() < 0.2 ? '#fff6d0' : '#ffffff';
    const s = 0.6 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 0.9;
  // One wide sash: magenta at one end, green and blue at the other. The blur
  // feathers every edge so the band sits inside the star dust.
  ctx.save();
  ctx.filter = `blur(${Math.round(width * 0.022)}px)`;
  ctx.translate(width * 0.5, height * 0.5);
  ctx.rotate(-0.62);
  const sash = ctx.createLinearGradient(-width * 0.7, 0, width * 0.7, 0);
  sash.addColorStop(0, 'rgba(255,30,170,0)');
  sash.addColorStop(0.12, 'rgba(255,30,170,0.95)');
  sash.addColorStop(0.28, 'rgba(255,80,140,0.9)');
  sash.addColorStop(0.44, 'rgba(255,170,80,0.85)');
  sash.addColorStop(0.58, 'rgba(255,235,110,0.82)');
  sash.addColorStop(0.72, 'rgba(90,255,150,0.88)');
  sash.addColorStop(0.86, 'rgba(70,200,255,0.92)');
  sash.addColorStop(1, 'rgba(110,110,255,0)');
  for (let pass = 0; pass < 2; pass += 1) {
    ctx.fillStyle = sash;
    ctx.beginPath();
    ctx.moveTo(-width * 0.7, -height * 0.04);
    ctx.quadraticCurveTo(0, -height * 0.26, width * 0.7, 0);
    ctx.lineTo(width * 0.7, height * 0.12);
    ctx.quadraticCurveTo(0, -height * 0.1, -width * 0.7, height * 0.08);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // Soft glow puffs along the sash so the colours light up.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i += 1) {
    const t = i / 26;
    const bx = width * (0.05 + t * 0.9);
    const by = height * (0.86 - t * 0.62);
    const rad = width * (0.05 + Math.random() * 0.06);
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
    g.addColorStop(0, 'rgba(255, 235, 255, 0.3)');
    g.addColorStop(1, 'rgba(255, 235, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  // Stardust laid back over the sash so it never looks flat.
  for (let i = 0; i < 900; i += 1) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
    ctx.fillStyle = '#ffffff';
    const s = 0.8 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 80; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 15, 0.95);
  }
};

/** Pastel rainbow cloud towers, soft as sorbet. */
/* ── Toybox Terrace: a pastel playroom sky of bricks and balloons ── */
const paintToyboxSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#bfe6ff');
  bg.addColorStop(0.35, '#dcf2ff');
  bg.addColorStop(0.62, '#fff0d8');
  bg.addColorStop(0.82, '#ffdcec');
  bg.addColorStop(1, '#ffe8d0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ff9b8a', '#8fd0ff', '#ffd45c', '#9ce8a8', '#c8a8ff', '#ffb0d8'];
  // Soft cloud puffs along the playroom floor.
  softLayer(width, height, 26, (layer) => {
    for (let i = 0; i < 10; i += 1) {
      softCloudTower(
        layer,
        Math.random() * width,
        height * (0.58 + Math.random() * 0.42),
        width * (0.12 + Math.random() * 0.08),
        height * (0.16 + Math.random() * 0.26),
        ['#ffffff', '#fff4ff', '#e8f4ff']
      );
    }
  })(ctx);
  // Giant toy bricks with their studs up.
  for (let i = 0; i < 9; i += 1) {
    const x = (i + 0.5) * (width / 9) + Math.random() * 40 - 20;
    const y = height * (0.68 + Math.random() * 0.18);
    const w = 70 + Math.random() * 90;
    const h = 54 + Math.random() * 50;
    const color = tints[i % tints.length];
    ctx.fillStyle = color;
    roundRect(ctx, x - w / 2, y - h / 2, w, h, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    roundRect(ctx, x - w / 2 + 7, y - h / 2 + 7, w - 14, h * 0.2, 6);
    ctx.fill();
    for (const dx of [-w * 0.2, w * 0.2]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x + dx, y - h / 2 - 6, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Balloons on long white strings.
  for (let i = 0; i < 7; i += 1) {
    const cx = width * (0.1 + Math.random() * 0.8);
    const cy = height * (0.16 + Math.random() * 0.34);
    const rx = 26 + Math.random() * 26;
    const color = tints[(i + 2) % tints.length];
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy + rx);
    ctx.quadraticCurveTo(cx + 26, cy + rx + 70, cx - 8, cy + rx + 140);
    ctx.stroke();
    const face = ctx.createRadialGradient(cx - rx * 0.35, cy - rx * 0.4, rx * 0.1, cx, cy, rx * 1.2);
    face.addColorStop(0, '#ffffff');
    face.addColorStop(0.45, color);
    face.addColorStop(1, color);
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, rx * 1.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Paper confetti and a few glossy stars.
  for (let i = 0; i < 700; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.6;
    ctx.fillStyle = tints[i % tints.length];
    const s = 4 + Math.random() * 10;
    ctx.fillRect(Math.random() * width, Math.random() * height, s, s * 0.55);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 40; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height * 0.7, 5 + Math.random() * 12, 0.9);
  }
};

const paintSorbetSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#7fe4ea');
  bg.addColorStop(0.26, '#9ecbff');
  bg.addColorStop(0.5, '#c6a8ff');
  bg.addColorStop(0.72, '#ff9ed8');
  bg.addColorStop(0.9, '#ffb88a');
  bg.addColorStop(1, '#ffe08a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const tints = ['#ffa8e0', '#8ae8ff', '#ffe08a', '#b8a0ff', '#ffb890', '#9affd8'];
  // Tall fluffy towers, blurred as one layer so they read as cloud.
  softLayer(width, height, 30, (layer) => {
    for (let t = 0; t < 14; t += 1) {
      const cx = Math.random() * width * 1.1 - width * 0.05;
      const baseY = height * (0.62 + Math.random() * 0.45);
      const tall = height * (0.22 + Math.random() * 0.42);
      softCloudTower(layer, cx, baseY, width * (0.13 + Math.random() * 0.1), tall, tints);
    }
  })(ctx);
  ctx.globalAlpha = 1;
  for (let i = 0; i < 900; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.8;
    ctx.fillStyle = Math.random() < 0.2 ? '#fff8c0' : '#ffffff';
    const s = 0.7 + Math.random() * 2.6;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 60; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 16, 0.95);
  }
};

/** A pastel rainbow wash full of iridescent bubbles and glitter. */
const paintBubbleGlowSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#a8f0e8');
  bg.addColorStop(0.26, '#c8d0ff');
  bg.addColorStop(0.5, '#ffc0e8');
  bg.addColorStop(0.74, '#ffdca8');
  bg.addColorStop(1, '#a8e0ff');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 40; i += 1) {
    const px = Math.random() * width;
    const py = Math.random() * height;
    const rad = width * (0.08 + Math.random() * 0.16);
    const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 26; i += 1) {
    iridescentBubble(ctx, Math.random() * width, Math.random() * height, width * (0.012 + Math.random() * 0.05), 0.9);
  }
  for (let i = 0; i < 1400; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.25 ? '#fff8c8' : '#ffffff';
    const s = 0.7 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 70; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 14, 0.95);
  }
};

/** A deep blue wish night with chunky candy stars and falling stars. */
const paintStarShineSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0c1870');
  bg.addColorStop(0.3, '#2436b8');
  bg.addColorStop(0.6, '#6a5ae0');
  bg.addColorStop(0.85, '#c088f0');
  bg.addColorStop(1, '#ffb0e8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 110; i += 1) {
    const t = i / 110;
    const bx = width * (0.15 + t * 0.95);
    const by = height * (0.5 - t * 0.34) + (Math.random() - 0.5) * height * 0.1;
    const rad = width * (0.05 + Math.random() * 0.08);
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, rad);
    g.addColorStop(0, `rgba(225, 215, 255, ${0.045 + Math.random() * 0.055})`);
    g.addColorStop(1, 'rgba(225, 215, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 1800; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.8;
    ctx.fillStyle = Math.random() < 0.18 ? '#ffe8b0' : '#ffffff';
    const s = 0.7 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tints = ['#8ff0ff', '#c6b0ff', '#ffb8f0', '#b8ffd6', '#fff0a8'];
  for (let i = 0; i < 26; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height * 0.85;
    const s = 14 + Math.random() * 26;
    const color = tints[(Math.random() * tints.length) | 0];
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 28;
    ctx.fillStyle = color;
    starPath(ctx, x, y, s);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 6; i += 1) {
    const x = Math.random() * width * 0.85;
    const y = Math.random() * height * 0.5;
    const len = width * (0.09 + Math.random() * 0.1);
    const streak = ctx.createLinearGradient(x, y, x + len, y + len * 0.3);
    streak.addColorStop(0, 'rgba(255,255,255,0.95)');
    streak.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = streak;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + len * 0.3);
    ctx.stroke();
  }
  // A low haze of pink cloud, kept light so the stars stay the star of the sky.
  const haze = ctx.createLinearGradient(0, height * 0.72, 0, height);
  haze.addColorStop(0, 'rgba(255,170,230,0)');
  haze.addColorStop(1, 'rgba(255,170,230,0.55)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, height * 0.72, width, height * 0.28);
};

/** Liquid rainbow ribbons crusted with gold glitter. */
const paintGlitterMarbleSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#ff4ad0');
  bg.addColorStop(0.28, '#b04aff');
  bg.addColorStop(0.52, '#4a8aff');
  bg.addColorStop(0.76, '#4ae0a8');
  bg.addColorStop(1, '#ffd04a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 90; i += 1) {
    const x0 = Math.random() * width;
    const y0 = Math.random() * height;
    const len = width * (0.2 + Math.random() * 0.45);
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.random() * 0.35;
    ctx.strokeStyle = `hsl(${Math.random() * 360} 98% 64%)`;
    ctx.lineWidth = 12 + Math.random() * 48;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(x0 + len * 0.35, y0 - len * 0.45, x0 + len * 0.65, y0 + len * 0.5, x0 + len, y0 + len * 0.06);
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 22; i += 1) {
    goldGlitter(ctx, Math.random() * width, Math.random() * height, 140, width * 0.22);
  }
  for (let i = 0; i < 110; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 5 + Math.random() * 16, 0.98);
  }
};

/** A soft pastel burst: rays of rainbow light from one bright centre. */
const paintPastelRaySky = (ctx, width, height) => {
  ctx.fillStyle = '#f2ecff';
  ctx.fillRect(0, 0, width, height);
  const cx = width * 0.5;
  const cy = height * 0.46;
  const tints = ['#ffb0e8', '#a8e0ff', '#a8ffd0', '#fff0a8', '#d0b8ff', '#ffc8a8'];
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 30; i += 1) {
    ctx.rotate((Math.PI * 2) / 30);
    const g = ctx.createLinearGradient(0, 0, width * 0.75, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.22, tints[i % tints.length]);
    g.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(width * 0.85, -width * 0.08);
    ctx.lineTo(width * 0.85, width * 0.08);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, width * 0.42);
  glow.addColorStop(0, 'rgba(255,255,255,0.85)');
  glow.addColorStop(0.4, 'rgba(255,255,255,0.35)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 1100; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.22 ? '#fff8c0' : '#ffffff';
    const s = 0.7 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 60; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height, 4 + Math.random() * 15, 0.95);
  }
};

/* ── pastel sky runner: the candy-cloud picture ────────────────────
   A giant pastel rainbow over two cloud castles, a knitted sun, a sleepy
   crescent moon, ringed planets and floating fruit and gems. */
const paintPastelSkyRunSky = (ctx, width, height) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#8f7bd6');
  bg.addColorStop(0.24, '#b9a0e2');
  bg.addColorStop(0.46, '#e3b0dc');
  bg.addColorStop(0.64, '#ffd2d8');
  bg.addColorStop(0.82, '#ffe4d2');
  bg.addColorStop(1, '#fff3ec');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  const horizon = ctx.createRadialGradient(
    width * 0.5, height * 0.72, 10, width * 0.5, height * 0.72, width * 0.5,
  );
  horizon.addColorStop(0, 'rgba(255, 246, 229, 0.9)');
  horizon.addColorStop(1, 'rgba(255, 246, 229, 0)');
  ctx.fillStyle = horizon;
  ctx.fillRect(0, 0, width, height);

  // Small helpers for the props.
  const puffBank = (cx, cy, span, tints, count = 16, radScale = 0.02) => {
    // Small solid puffs with a white crown and a lilac base read as cloud,
    // where wide soft circles would read as bubbles.
    for (let i = 0; i < count; i += 1) {
      const px = cx + (Math.random() - 0.5) * span;
      const py = cy + (Math.random() - 0.5) * span * 0.2;
      const rad = span * radScale * (0.6 + Math.random() * 0.8);
      const tint = tints[i % tints.length];
      const g = ctx.createLinearGradient(px, py - rad, px, py + rad);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.55, tint);
      g.addColorStop(1, 'rgba(188, 172, 216, 0.92)');
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  const heart = (x, y, s, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s / 10, s / 10);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-12, -2, -6, -10, 0, -4);
    ctx.bezierCurveTo(6, -10, 12, -2, 0, 8);
    ctx.fill();
    ctx.restore();
  };
  const face = (x, y, r, blush = 'rgba(255, 150, 190, 0.85)') => {
    ctx.fillStyle = '#4a3550';
    for (const dx of [-0.3, 0.3]) {
      ctx.beginPath();
      ctx.arc(x + dx * r, y - r * 0.06, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    for (const dx of [-0.32, 0.28]) {
      ctx.beginPath();
      ctx.arc(x + dx * r, y - r * 0.1, r * 0.036, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = blush;
    for (const dx of [-0.46, 0.46]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * r, y + r * 0.14, r * 0.13, r * 0.075, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#4a3550';
    ctx.lineWidth = Math.max(2, r * 0.05);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y + r * 0.03, r * 0.16, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  };
  const planet = (x, y, r, body, ring) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.32);
    ctx.strokeStyle = ring;
    ctx.lineWidth = Math.max(3, r * 0.15);
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.5, r * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, body);
    g.addColorStop(1, '#b9a8d8');
    ctx.globalAlpha = 1;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const citrus = (x, y, r, rind, pulp, light) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = rind;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 10; i += 1) {
      const a1 = (i / 10) * Math.PI * 2 + 0.05;
      const a2 = ((i + 1) / 10) * Math.PI * 2 - 0.05;
      ctx.fillStyle = i % 2 ? pulp : light;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r * 0.78, a1, a2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#fffdf7';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const gem = (x, y, s, top, bottom) => {
    ctx.save();
    ctx.translate(x, y);
    const g = ctx.createLinearGradient(0, -s, 0, s);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.1);
    ctx.lineTo(s * 0.85, -s * 0.2);
    ctx.lineTo(0, s * 1.1);
    ctx.lineTo(-s * 0.85, -s * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = Math.max(1.5, s * 0.09);
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.1);
    ctx.lineTo(0, s * 1.1);
    ctx.moveTo(-s * 0.85, -s * 0.2);
    ctx.lineTo(s * 0.85, -s * 0.2);
    ctx.stroke();
    ctx.restore();
  };
  const castle = (x, baseY, s) => {
    puffBank(x, baseY + s * 0.24, s * 3.0, ['#ffffff', '#ffe6f2', '#e8e0ff'], 34, 0.16);
    const towers = [
      [-0.72, 0.34, 1.5],
      [-0.2, 0.46, 2.05],
      [0.34, 0.4, 1.7],
      [0.8, 0.28, 1.2],
    ];
    // The keep behind the towers.
    ctx.fillStyle = '#ffe4f2';
    ctx.strokeStyle = 'rgba(166, 124, 196, 0.5)';
    ctx.lineWidth = Math.max(2, s * 0.012);
    ctx.fillRect(x - s * 0.62, baseY - s * 0.62, s * 1.24, s * 0.62);
    ctx.strokeRect(x - s * 0.62, baseY - s * 0.62, s * 1.24, s * 0.62);
    for (const [dx, half, tall] of towers) {
      const tx = x + dx * s;
      const w = s * half * 0.62;
      // A shaded right side and a darker rim keep the towers clear of the sky.
      const wall = ctx.createLinearGradient(tx - w / 2, 0, tx + w / 2, 0);
      wall.addColorStop(0, '#fff2fa');
      wall.addColorStop(1, '#e8c2e4');
      ctx.fillStyle = wall;
      ctx.fillRect(tx - w / 2, baseY - s * tall, w, s * tall);
      ctx.strokeStyle = 'rgba(150, 108, 180, 0.55)';
      ctx.lineWidth = Math.max(2, s * 0.012);
      ctx.strokeRect(tx - w / 2, baseY - s * tall, w, s * tall);
      ctx.fillStyle = dx < 0 ? '#c49cf0' : '#ff8fc2';
      ctx.beginPath();
      ctx.moveTo(tx - w * 0.78, baseY - s * tall);
      ctx.lineTo(tx, baseY - s * (tall + 0.42));
      ctx.lineTo(tx + w * 0.78, baseY - s * tall);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(140, 96, 170, 0.5)';
      ctx.stroke();
      // A tiny flag on the tallest spire.
      if (tall > 2) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.5, s * 0.02);
        ctx.beginPath();
        ctx.moveTo(tx, baseY - s * (tall + 0.42));
        ctx.lineTo(tx, baseY - s * (tall + 0.72));
        ctx.stroke();
        ctx.fillStyle = '#ffb8dc';
        ctx.beginPath();
        ctx.moveTo(tx, baseY - s * (tall + 0.72));
        ctx.lineTo(tx + s * 0.12, baseY - s * (tall + 0.66));
        ctx.lineTo(tx, baseY - s * (tall + 0.6));
        ctx.closePath();
        ctx.fill();
      }
      // Candy windows.
      ctx.fillStyle = 'rgba(255, 236, 190, 0.95)';
      for (let i = 0; i < 3; i += 1) {
        ctx.fillRect(tx - w * 0.13, baseY - s * (tall - 0.16 - i * 0.28), w * 0.26, s * 0.11);
      }
    }
    // A bridge between the towers.
    ctx.fillStyle = '#ffd8ea';
    ctx.fillRect(x - s * 0.5, baseY - s * 0.52, s * 1.0, s * 0.09);
    // Lollipops at the foot of the castle.
    for (const side of [-1, 1]) {
      const lx = x + side * s * 0.92;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, s * 0.028);
      ctx.beginPath();
      ctx.moveTo(lx, baseY + s * 0.14);
      ctx.lineTo(lx, baseY - s * 0.28);
      ctx.stroke();
      const swirl = ctx.createRadialGradient(lx - 4, baseY - s * 0.34, 2, lx, baseY - s * 0.3, s * 0.14);
      swirl.addColorStop(0, '#ffffff');
      swirl.addColorStop(0.5, side < 0 ? '#ffb0d8' : '#a8e0ff');
      swirl.addColorStop(1, '#c8a8f0');
      ctx.fillStyle = swirl;
      ctx.beginPath();
      ctx.arc(lx, baseY - s * 0.3, s * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  // The pastel rainbow: a broad arch whose ends sink to the cloud line.
  ctx.save();
  ctx.lineCap = 'round';
  const bands = ['#ff9ec7', '#ffcfa3', '#fff5a8', '#b5f5d1', '#a6e1ff', '#d3b5ff'];
  const cx = width * 0.5;
  const cy = height * 0.64;
  const outer = width * 0.16;
  const step = width * 0.008;
  bands.forEach((color, i) => {
    ctx.beginPath();
    ctx.arc(cx, cy, outer - i * step, Math.PI * 1.03, Math.PI * 1.97);
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.62;
    ctx.lineWidth = step * 1.1;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.stroke();
  });
  ctx.restore();
  ctx.globalAlpha = 1;

  // Ringed planets, one each side.
  planet(width * 0.06, height * 0.36, height * 0.018, '#e0c8ff', '#a8e0ff');
  planet(width * 0.95, height * 0.38, height * 0.02, '#ffc0e0', '#fff0a6');

  // Knitted sun, top right: petals first, then the warm body and its face.
  const sunX = width * 0.86;
  const sunY = height * 0.3;
  const sunR = height * 0.05;
  ctx.fillStyle = 'rgba(255, 226, 150, 0.9)';
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(sunX + Math.cos(a) * sunR * 1.16, sunY + Math.sin(a) * sunR * 1.16, sunR * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  const sunBody = ctx.createRadialGradient(sunX - sunR * 0.3, sunY - sunR * 0.35, sunR * 0.1, sunX, sunY, sunR);
  sunBody.addColorStop(0, '#fffbe8');
  sunBody.addColorStop(0.6, '#ffe6a8');
  sunBody.addColorStop(1, '#f6cf8a');
  ctx.fillStyle = sunBody;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1.6;
  for (let y = -sunR; y < sunR; y += sunR * 0.2) {
    const half = Math.sqrt(Math.max(0, sunR * sunR - y * y));
    ctx.beginPath();
    ctx.arc(sunX, sunY + y, half, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  face(sunX, sunY, sunR * 0.72);

  // Sleepy crescent moon, top left.
  const moonX = width * 0.14;
  const moonY = height * 0.28;
  const moonR = height * 0.055;
  ctx.save();
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, Math.PI * 0.3, Math.PI * 1.7);
  ctx.arc(moonX + moonR * 0.42, moonY - moonR * 0.16, moonR * 0.84, Math.PI * 1.7, Math.PI * 0.3, true);
  ctx.closePath();
  const moonBody = ctx.createLinearGradient(moonX - moonR, moonY - moonR, moonX + moonR * 0.4, moonY + moonR);
  moonBody.addColorStop(0, '#fff8dc');
  moonBody.addColorStop(1, '#f6dcae');
  ctx.fillStyle = moonBody;
  ctx.fill();
  ctx.restore();
  face(moonX - moonR * 0.36, moonY + moonR * 0.02, moonR * 0.46);

  // Two cloud castles sitting on the horizon cloud line.
  castle(width * 0.18, height * 0.52, height * 0.055);
  castle(width * 0.8, height * 0.525, height * 0.06);

  // Small kawaii clouds between the castles.
  puffBank(width * 0.36, height * 0.46, height * 0.1, ['#ffffff', '#ffeaf6', '#eef0ff'], 18, 0.16);
  face(width * 0.36, height * 0.46, height * 0.013);
  puffBank(width * 0.63, height * 0.43, height * 0.085, ['#ffffff', '#e8f6ff', '#ffeaf6'], 16, 0.16);
  face(width * 0.63, height * 0.43, height * 0.011);

  // Floating fruit and gems over the horizon.
  citrus(width * 0.28, height * 0.56, height * 0.022, '#ffab5e', '#ffb347', '#ffd27a');
  citrus(width * 0.72, height * 0.55, height * 0.02, '#ff9ec2', '#ff7fa8', '#ffc2d6');
  citrus(width * 0.61, height * 0.58, height * 0.016, '#b6e86a', '#bfe86a', '#e2ffb0');
  gem(width * 0.42, height * 0.57, height * 0.014, '#ffffff', '#8fd8ff');
  gem(width * 0.88, height * 0.55, height * 0.012, '#ffffff', '#ffa8dc');
  gem(width * 0.36, height * 0.53, height * 0.01, '#ffffff', '#fff0a0');
  gem(width * 0.52, height * 0.55, height * 0.009, '#ffffff', '#c8b0ff');
  heart(width * 0.24, height * 0.53, height * 0.011, 'rgba(255, 140, 195, 0.9)');
  heart(width * 0.68, height * 0.52, height * 0.009, 'rgba(255, 160, 205, 0.85)');
  heart(width * 0.47, height * 0.51, height * 0.008, 'rgba(255, 190, 220, 0.8)');

  // No wide cloud banks along the bottom of the picture: on the dome they
  // wrap into a flat pale band straight across the horizon. The cloud towers
  // above give the sky its shape instead.

  // Stars and sparkles over the whole picture.
  for (let i = 0; i < 1700; i += 1) {
    ctx.globalAlpha = 0.25 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.25 ? '#fff8d0' : '#ffffff';
    const s = 0.7 + Math.random() * 2.2;
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height * 0.86, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const starTints = ['#fff0a8', '#ffb8e8', '#a8e0ff', '#ffffff', '#c8b0ff'];
  for (let i = 0; i < 30; i += 1) {
    const x = Math.random() * width;
    const y = Math.random() * height * 0.66;
    const s = 7 + Math.random() * 14;
    ctx.save();
    ctx.shadowColor = starTints[(Math.random() * starTints.length) | 0];
    ctx.shadowBlur = 22;
    ctx.fillStyle = starTints[(Math.random() * starTints.length) | 0];
    starPath(ctx, x, y, s);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 46; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height * 0.8, 4 + Math.random() * 12, 0.95);
  }
};

const lullabySkyBase = lazySkyTexture(paintLullabySky, 2048, 1024);
const bubbleGlowSkyBase = lazySkyTexture(paintBubbleGlowSky, 2048, 1024);
const starShineSkyBase = lazySkyTexture(paintStarShineSky, 2048, 1024);
const glitterMarbleSkyBase = lazySkyTexture(paintGlitterMarbleSky, 2048, 1024);
const pastelRaySkyBase = lazySkyTexture(paintPastelRaySky, 2048, 1024);
const silkVeilSkyBase = lazySkyTexture(paintSilkVeilSky, 2048, 1024);
const starWishSkyBase = lazySkyTexture(paintStarWishSky, 2048, 1024);
const rainbowVeilSkyBase = lazySkyTexture(paintRainbowVeilSky, 2048, 1024);
/* ── four skies from the level plan: cloudway, berry, crochet and grand prix ── */
const paintPlanSky = (ctx, width, height, look) => {
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, look.top);
  bg.addColorStop(0.55, look.mid);
  bg.addColorStop(1, look.bottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  // Rainbow arc, when this sky has one.
  if (look.rainbow) {
    const bands = ['#ff9ecd', '#ffb08a', '#ffe08a', '#a8e8b0', '#8fd0ff', '#b8a8ff'];
    ctx.lineWidth = 46;
    ctx.globalAlpha = 0.66;
    for (let b = 0; b < bands.length; b += 1) {
      ctx.strokeStyle = bands[b];
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.95, width * (0.62 - b * 0.022), Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // Soft cloud towers low in the frame.
  softLayer(width, height, 24, (layer) => {
    for (let i = 0; i < 6; i += 1) {
      softCloudTower(
        layer,
        Math.random() * width,
        height * (0.76 + Math.random() * 0.3),
        width * (0.07 + Math.random() * 0.05),
        height * (0.09 + Math.random() * 0.12),
        look.cloud
      );
    }
  })(ctx);
  // A crochet sun and moon, or a big swirl lollipop.
  if (look.moon) {
    ctx.strokeStyle = '#ffeaa7';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(width * 0.18, height * 0.22, 84, 0.5, Math.PI * 1.7);
    ctx.stroke();
  }
  if (look.sun) {
    const cx = width * 0.8;
    const cy = height * 0.2;
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 96);
    g.addColorStop(0, '#fff8e0');
    g.addColorStop(1, '#ffe08a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 234, 167, 0.75)';
    ctx.lineWidth = 6;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 80, cy + Math.sin(a) * 80);
      ctx.lineTo(cx + Math.cos(a) * 108, cy + Math.sin(a) * 108);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 900; i += 1) {
    ctx.globalAlpha = 0.2 + Math.random() * 0.7;
    ctx.fillStyle = Math.random() < 0.25 ? look.star : '#ffffff';
    ctx.beginPath();
    ctx.arc(Math.random() * width, Math.random() * height, Math.random() < 0.9 ? 1.4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 50; i += 1) {
    sparkleStar(ctx, Math.random() * width, Math.random() * height * 0.85, 5 + Math.random() * 12, 0.9);
  }
};
const paintPastelCloudwaySky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#b8b5ff', mid: '#e8d8ff', bottom: '#ffd6e7',
  cloud: ['#ffffff', '#ffe8f6', '#e8e0ff'],
  rainbow: true, sun: true, star: '#ffe8ff',
});
const paintBerrySwirlSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ff9a9e', mid: '#fbc2eb', bottom: '#fad0c4',
  cloud: ['#fff0f4', '#ffe0ee', '#ffd0e0'],
  rainbow: true, star: '#fff0c8',
});
const paintCrochetCosmosSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#241a4e', mid: '#4f3ea6', bottom: '#8f7ec8',
  cloud: ['#dcd6ff', '#c8b8f8', '#e8e0ff'],
  moon: true, sun: true, star: '#ffeaa7',
});
const paintSugarRushSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#70e1f5', mid: '#bfeee8', bottom: '#ffd194',
  cloud: ['#ffffff', '#e8fbff', '#fff0d8'],
  rainbow: true, sun: true, star: '#ffffff',
});

const paintBubblegumBayouSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ffc8e8', mid: '#ffe0f4', bottom: '#e8fff8',
  cloud: ['#ffffff', '#ffe8f6', '#d8fff4'],
  sun: true, star: '#ffffff',
});
const paintNeonNectarSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#2a1d52', mid: '#4a3a8a', bottom: '#8a6ac0',
  cloud: ['#c6a8f0', '#a88ae0', '#e0d0ff'],
  moon: true, star: '#fff6a8',
});
const paintOpalTundraSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#bfe6ff', mid: '#e0f6ff', bottom: '#ffffff',
  cloud: ['#ffffff', '#e8f8ff', '#dff4ff'],
  sun: true, star: '#ffffff',
});
const paintCinnamonSpireSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ff9a6a', mid: '#ffc08a', bottom: '#ffe8c8',
  cloud: ['#fff0d8', '#ffd8b0', '#ffe8d0'],
  rainbow: true, sun: true, star: '#fff0d0',
});
const paintLagoonLaceSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#bff2ff', mid: '#dff8ff', bottom: '#e8fff8',
  cloud: ['#ffffff', '#e0fff8', '#d0f6ff'],
  moon: true, sun: true, star: '#ffffff',
});
const paintPeachParfaitSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ffd0b0', mid: '#ffe8d8', bottom: '#fff4ec',
  cloud: ['#fff4e8', '#ffd8c0', '#ffe8d8'],
  rainbow: true, sun: true, star: '#fff0d8',
});
const paintMintMeridianSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#c0f6ff', mid: '#e0fff8', bottom: '#f0fffb',
  cloud: ['#ffffff', '#e0fff0', '#d8f6ff'],
  sun: true, star: '#ffffff',
});
const paintCritterMeadowSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#9ccfff', mid: '#bde0fe', bottom: '#f7c6e0',
  cloud: ['#ffffff', '#ffe0f0', '#fff5fa'],
  rainbow: true, sun: true, star: '#ffffff',
});
const paintSkyCitySky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ffb3d9', mid: '#ffd6ea', bottom: '#ffe9f4',
  cloud: ['#ffffff', '#ffe0f0', '#fff5fa'],
  sun: true, star: '#ffffff',
});
const paintVioletVortexSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#6a4ab0', mid: '#b88aff', bottom: '#e0c8ff',
  cloud: ['#d8c0ff', '#c0a0ff', '#f0e0ff'],
  moon: true, sun: true, star: '#ffe8ff',
});
const paintRoseReefSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ffc6d8', mid: '#ffe0ea', bottom: '#fff4f8',
  cloud: ['#ffffff', '#ffe0ea', '#ffd0e0'],
  sun: true, star: '#ffffff',
});
const paintLemonLaneSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#fff0b8', mid: '#fff8d8', bottom: '#fffdf0',
  cloud: ['#ffffff', '#fff6c0', '#fffbe0'],
  sun: true, star: '#fff0a0',
});
const paintFrostFernSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#c6e8ff', mid: '#e4f6ff', bottom: '#f4fcff',
  cloud: ['#ffffff', '#e8f8ff', '#d8f0ff'],
  moon: true, sun: true, star: '#ffffff',
});
const paintAmberAutumnSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ffc890', mid: '#ffe0c0', bottom: '#fff4e0',
  cloud: ['#fff0d0', '#ffd8a8', '#ffe8c8'],
  rainbow: true, sun: true, star: '#fff0c8',
});
const paintPearlPierSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#d8f4ff', mid: '#f0fcff', bottom: '#ffffff',
  cloud: ['#ffffff', '#e8f8ff', '#d8f4ff'],
  sun: true, star: '#ffffff',
});
// The four picture skies: a gold-shot rainbow swirl, bright rainbow ribbons,
// a pink and mint sky with a thin moon, and a pastel rainbow nebula.
const paintGlitterSwirlSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ff5fb0', mid: '#ffb0e0', bottom: '#fff0d8',
  cloud: ['#ffd0f0', '#ff9ad8', '#fff0c0'],
  rainbow: true, sun: true, star: '#ffd166',
});
const paintIridescentRibbonSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#4ab8ff', mid: '#b8e8ff', bottom: '#ffe0f8',
  cloud: ['#ffffff', '#d0f0ff', '#ffd8f4'],
  rainbow: true, star: '#ffffff',
});
const paintCandyMoonSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ff5fc8', mid: '#ffb0e8', bottom: '#8ff0ff',
  cloud: ['#ffffff', '#ffd8f4', '#bff6ff'],
  moon: true, star: '#ffffff',
});
const paintCandyflossNebulaSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#8a7ae0', mid: '#ffc0e0', bottom: '#fff0d8',
  cloud: ['#ffffff', '#e0d0ff', '#ffd8c0'],
  rainbow: true, star: '#fff0d8',
});
// The four newest picture skies: a gold-shot sparkle galaxy, a gummy star
// drift, a lilac candy fruit garden and a wool crochet cosmos.
const paintStarglitterSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ff8fd8', mid: '#c8a0ff', bottom: '#8fd8ff',
  cloud: ['#ffffff', '#ffd0f4', '#c0d8ff'],
  moon: true, sun: true, star: '#fff0d8',
});
const paintGummyStarSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#c8b0ff', mid: '#ffd0f0', bottom: '#a8e0ff',
  cloud: ['#ffffff', '#e0d8ff', '#c8f0ff'],
  star: '#fff6c0',
});
const paintFruitParadeSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#e0d0ff', mid: '#f0e0ff', bottom: '#ffe8f0',
  cloud: ['#ffffff', '#e8d8ff', '#ffd0e8'],
  sun: true, star: '#ffffff',
});
const paintWoolCosmosSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ffb0d8', mid: '#a8c8ff', bottom: '#fff0c0',
  cloud: ['#ffffff', '#ffd8ec', '#d8f0ff'],
  rainbow: true, moon: true, sun: true, star: '#fff6d8',
});
// The four newest picture skies: a marshmallow swirl, a buttercream rainbow,
// a wool rainbow cloud and a cuddle cloud garden.
const paintMallowSwirlSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ff9ad8', mid: '#c8b0ff', bottom: '#a8e0ff',
  cloud: ['#ffffff', '#ffd0f0', '#c8e8ff'],
  star: '#fff6ff',
});
const paintCreamRainbowSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ffe0b0', mid: '#ffc0e0', bottom: '#b8e8ff',
  cloud: ['#fffaf0', '#ffd0e8', '#d8f0ff'],
  rainbow: true, sun: true, star: '#ffffff',
});
const paintWoolRainbowSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#ffc8b8', mid: '#b8d0ff', bottom: '#fff0c0',
  cloud: ['#ffffff', '#ffe0d0', '#d8e8ff'],
  rainbow: true, moon: true, sun: true, star: '#fff6d8',
});
const paintCuddleCloudSky = (ctx, width, height) => paintPlanSky(ctx, width, height, {
  top: '#e8b0ff', mid: '#ffc8ec', bottom: '#c8e8ff',
  cloud: ['#ffffff', '#ffd8f4', '#d8f0ff'],
  rainbow: true, sun: true, star: '#fff6c8',
});

const sorbetSkyBase = lazySkyTexture(paintSorbetSky, 2048, 1024);
const pastelCloudwaySkyBase = lazySkyTexture(paintPastelCloudwaySky, 2048, 1024);
const berrySwirlSkyBase = lazySkyTexture(paintBerrySwirlSky, 2048, 1024);
const critterMeadowSkyBase = lazySkyTexture(paintCritterMeadowSky, 2048, 1024, { wash: 0.25 });
const skyCitySkyBase = lazySkyTexture(paintSkyCitySky, 2048, 1024, { wash: 0.15 });
const crochetCosmosSkyBase = lazySkyTexture(paintCrochetCosmosSky, 2048, 1024);
const sugarRushSkyBase = lazySkyTexture(paintSugarRushSky, 2048, 1024);
const bubblegumBayouSkyBase = lazySkyTexture(paintBubblegumBayouSky, 2048, 1024);
const neonNectarSkyBase = lazySkyTexture(paintNeonNectarSky, 2048, 1024);
const opalTundraSkyBase = lazySkyTexture(paintOpalTundraSky, 2048, 1024);
const cinnamonSpireSkyBase = lazySkyTexture(paintCinnamonSpireSky, 2048, 1024);
const lagoonLaceSkyBase = lazySkyTexture(paintLagoonLaceSky, 2048, 1024);
const peachParfaitSkyBase = lazySkyTexture(paintPeachParfaitSky, 2048, 1024);
const mintMeridianSkyBase = lazySkyTexture(paintMintMeridianSky, 2048, 1024);
const violetVortexSkyBase = lazySkyTexture(paintVioletVortexSky, 2048, 1024);
const roseReefSkyBase = lazySkyTexture(paintRoseReefSky, 2048, 1024);
const lemonLaneSkyBase = lazySkyTexture(paintLemonLaneSky, 2048, 1024);
const frostFernSkyBase = lazySkyTexture(paintFrostFernSky, 2048, 1024);
const amberAutumnSkyBase = lazySkyTexture(paintAmberAutumnSky, 2048, 1024);
const pearlPierSkyBase = lazySkyTexture(paintPearlPierSky, 2048, 1024);
const glitterSwirlSkyBase = lazySkyTexture(paintGlitterSwirlSky, 2048, 1024);
const iridescentRibbonSkyBase = lazySkyTexture(paintIridescentRibbonSky, 2048, 1024);
const candyMoonSkyBase = lazySkyTexture(paintCandyMoonSky, 2048, 1024);
const candyflossNebulaSkyBase = lazySkyTexture(paintCandyflossNebulaSky, 2048, 1024);
const starglitterSkyBase = lazySkyTexture(paintStarglitterSky, 2048, 1024);
const gummyStarSkyBase = lazySkyTexture(paintGummyStarSky, 2048, 1024);
const fruitParadeSkyBase = lazySkyTexture(paintFruitParadeSky, 2048, 1024);
const woolCosmosSkyBase = lazySkyTexture(paintWoolCosmosSky, 2048, 1024);
const mallowSwirlSkyBase = lazySkyTexture(paintMallowSwirlSky, 2048, 1024);
const creamRainbowSkyBase = lazySkyTexture(paintCreamRainbowSky, 2048, 1024);
const woolRainbowSkyBase = lazySkyTexture(paintWoolRainbowSky, 2048, 1024);
const cuddleCloudSkyBase = lazySkyTexture(paintCuddleCloudSky, 2048, 1024);
const toyboxSkyBase = lazySkyTexture(paintToyboxSky, 2048, 1024);
const nebulaRainbowSkyBase = lazySkyTexture(paintNebulaRainbowSky, 2048, 1024);
const spectrumSkyBase = lazySkyTexture(paintSpectrumSky, 2048, 1024);
const opalMoonSkyBase = lazySkyTexture(paintOpalMoonSky, 2048, 1024);
const pastelSkyRunSkyBase = lazySkyTexture(paintPastelSkyRunSky, 2048, 1024, { wash: 0 });

/* ── neon event skies ──────────────────────────────────────────────
   Four painted-once skies that can replace a realm's clouds for a run:
   a blue/orange laser web, a field of neon shards, a web crossed by glowing
   frames, and an iridescent marble pour. The realm skies stay the default. */
const altSkyTexture = (paint) => lazySkyTexture(paint, 1024, 512, { repeat: true });

const neonStroke = (ctx, x1, y1, x2, y2, color, width) => {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
};

const paintLaserWeb = (ctx, w, h, lines = 80) => {
  ctx.fillStyle = '#05030a';
  ctx.fillRect(0, 0, w, h);
  const palette = ['#23c9ff', '#ff7a1a', '#3f7bff', '#ff2fd0', '#fff6b0'];
  for (let i = 0; i < lines; i += 1) {
    const x1 = Math.random() * w;
    const y1 = Math.random() * h;
    const x2 = Math.random() * w;
    const y2 = Math.random() * h;
    const color = palette[i % palette.length];
    const width = 1 + Math.random() * 2.2;
    // Drawn three times so the seam at the sphere's join stays unbroken.
    for (const dx of [-w, 0, w]) neonStroke(ctx, x1 + dx, y1, x2 + dx, y2, color, width);
  }
};

const ALT_SKY_DEFS = [
  {
    id: 'laserweb',
    fog: '#080418',
    sun: '#cfdcff',
    paint: (ctx, w, h) => paintLaserWeb(ctx, w, h, 80),
  },
  {
    id: 'shardfield',
    fog: '#080a16',
    sun: '#cfd8ff',
    paint: (ctx, w, h) => {
      ctx.fillStyle = '#05060c';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i += 1) {
        const cx = Math.random() * w;
        const cy = Math.random() * h;
        const color = `hsl(${(cx / w) * 320} 95% 62%)`;
        const sides = 3 + ((Math.random() * 4) | 0);
        const radius = 14 + Math.random() * 38;
        for (const dx of [-w, 0, w]) {
          ctx.save();
          ctx.strokeStyle = color;
          ctx.shadowColor = color;
          ctx.shadowBlur = 9;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          for (let s = 0; s <= sides; s += 1) {
            const a = (s / sides) * Math.PI * 2 + i;
            const px = cx + dx + Math.cos(a) * radius;
            const py = cy + Math.sin(a) * radius * 0.8;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    },
  },
  {
    id: 'frameweb',
    fog: '#070318',
    sun: '#d6e2ff',
    paint: (ctx, w, h) => {
      paintLaserWeb(ctx, w, h, 52);
      for (let i = 0; i < 14; i += 1) {
        const x = Math.random() * (w - 190);
        const y = Math.random() * (h - 130);
        const color = i % 2 ? '#5fd0ff' : '#ffb36a';
        ctx.save();
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 24;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, y, 140 + Math.random() * 60, 84 + Math.random() * 40, 22);
        ctx.stroke();
        ctx.restore();
      }
    },
  },
  {
    id: 'marble',
    fog: '#0b0620',
    sun: '#f0dcff',
    paint: (ctx, w, h) => {
      ctx.fillStyle = '#08060f';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 52; i += 1) {
        const y0 = Math.random() * h;
        const grad = ctx.createLinearGradient(0, y0, w, y0 + (Math.random() - 0.5) * 220);
        grad.addColorStop(0, `hsl(${Math.random() * 360} 95% 60%)`);
        grad.addColorStop(1, `hsl(${Math.random() * 360} 95% 55%)`);
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 8 + Math.random() * 22;
        ctx.beginPath();
        ctx.moveTo(-24, y0);
        for (let x = -24; x <= w + 24; x += 48) {
          ctx.lineTo(x, y0 + Math.sin(x * 0.012 + i) * 34 + Math.cos(x * 0.005 + i) * 20);
        }
        ctx.stroke();
        ctx.restore();
      }
    },
  },
  {
    // Rainbow electric filaments pouring out of a black sky.
    id: 'filament',
    fog: '#07030f',
    sun: '#e8e0ff',
    paint: (ctx, w, h) => {
      ctx.fillStyle = '#04020a';
      ctx.fillRect(0, 0, w, h);
      const palette = ['#2f7bff', '#3fe0ff', '#5fffc0', '#b6ff4a', '#ffe14a', '#ff9a2a', '#ff4a2a', '#ff2f8f'];
      for (let i = 0; i < 200; i += 1) {
        const x0 = Math.random() * w;
        // The photograph runs cool on the left and hot on the right, so the
        // colour follows the strand's place across the sky.
        const color = palette[Math.min(palette.length - 1, Math.floor((x0 / w) * palette.length))];
        const y0 = Math.random() * h * 0.7 - h * 0.1;
        const len = 70 + Math.random() * h * 0.8;
        const drift = (Math.random() - 0.5) * 90;
        for (const dx of [-w, 0, w]) {
          ctx.save();
          ctx.globalAlpha = 0.35 + Math.random() * 0.45;
          ctx.strokeStyle = color;
          ctx.shadowColor = color;
          ctx.shadowBlur = 10 + Math.random() * 10;
          ctx.lineWidth = 0.8 + Math.random() * 1.5;
          ctx.beginPath();
          let x = x0 + dx;
          let y = y0;
          ctx.moveTo(x, y);
          const end = y0 + len;
          while (y < end) {
            x += (Math.random() - 0.5) * 11 + drift * 0.05;
            y += 9 + Math.random() * 16;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
    },
  },
  {
    // A magenta sunset over water: plum clouds, a low warm sun and gulls.
    id: 'rosewake',
    fog: '#a8608a',
    sun: '#ffd0e6',
    // This sky is painted as one finished picture, so it is barely tinted.
    wash: 0.34,
    paint: (ctx, w, h) => {
      const dusk = ctx.createLinearGradient(0, 0, 0, h);
      dusk.addColorStop(0, '#2a0b3a');
      dusk.addColorStop(0.33, '#6b1a63');
      dusk.addColorStop(0.6, '#c72e79');
      dusk.addColorStop(0.8, '#ff6aa6');
      dusk.addColorStop(1, '#ffc2cf');
      ctx.fillStyle = dusk;
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.46;
      const cy = h * 0.66;
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, h * 0.46);
      glow.addColorStop(0, 'rgba(255,240,244,0.95)');
      glow.addColorStop(0.16, 'rgba(255,152,192,0.8)');
      glow.addColorStop(1, 'rgba(170,20,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,246,242,0.92)';
      ctx.beginPath();
      ctx.arc(cx, cy, h * 0.095, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 26; i += 1) {
        const x = Math.random() * w;
        const y = Math.random() * h * 0.56;
        const rx = 40 + Math.random() * 130;
        const ry = 12 + Math.random() * 26;
        ctx.save();
        // A blur turns the ellipses into soft cloud banks rather than discs.
        ctx.filter = 'blur(9px)';
        ctx.globalAlpha = 0.16 + Math.random() * 0.22;
        ctx.fillStyle = y < h * 0.3 ? '#24072c' : '#5a1147';
        for (const dx of [-w, 0, w]) {
          ctx.beginPath();
          ctx.ellipse(x + dx, y, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(32,5,26,0.8)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i += 1) {
        const x = Math.random() * w;
        const y = h * (0.3 + Math.random() * 0.3);
        const span = 7 + Math.random() * 9;
        ctx.beginPath();
        ctx.moveTo(x - span, y);
        ctx.quadraticCurveTo(x - span * 0.5, y - span * 0.62, x, y);
        ctx.quadraticCurveTo(x + span * 0.5, y - span * 0.62, x + span, y);
        ctx.stroke();
      }
    },
  },
  {
    // Magenta and cyan light wire, kinked into loose loops over black.
    id: 'neonwire',
    fog: '#0a0418',
    sun: '#d8c8ff',
    paint: (ctx, w, h) => {
      ctx.fillStyle = '#05020c';
      ctx.fillRect(0, 0, w, h);
      const palette = ['#ff2fd0', '#ff5ae6', '#2fe8ff', '#3f7bff', '#9a3bff'];
      for (let i = 0; i < 56; i += 1) {
        const color = palette[i % palette.length];
        const cx = Math.random() * w;
        const cy = Math.random() * h;
        const rx = 60 + Math.random() * 210;
        const ry = 40 + Math.random() * 150;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 22 + Math.random() * 18;
        ctx.lineWidth = 1.3 + Math.random() * 2.4;
        ctx.globalAlpha = 0.5 + Math.random() * 0.42;
        for (const dx of [-w, 0, w]) {
          ctx.beginPath();
          // Wobbling the radius turns the loop into tangled wire, like the photo.
          for (let t = 0; t <= 1.0001; t += 0.02) {
            const a = t * Math.PI * 2;
            const wob = 1 + Math.sin(a * 3 + i) * 0.22 + Math.cos(a * 5 - i) * 0.12;
            const px = cx + dx + Math.cos(a) * rx * wob;
            const py = cy + Math.sin(a) * ry * wob;
            if (t === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      // Glowing motes caught on the wire.
      for (let i = 0; i < 240; i += 1) {
        const color = palette[(Math.random() * palette.length) | 0];
        ctx.save();
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 0.8 + Math.random() * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
  },
  {
    // A deep nebula: teal, pink and violet gas with a scatter of stars.
    id: 'nebula',
    fog: '#0a0b26',
    sun: '#e6dcff',
    paint: (ctx, w, h) => {
      ctx.fillStyle = '#050418';
      ctx.fillRect(0, 0, w, h);
      const clouds = ['#ff4fa8', '#3fe0d0', '#7a5cff', '#ff7ac8', '#2f9bff', '#c94bff'];
      for (let i = 0; i < 34; i += 1) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = 70 + Math.random() * 220;
        const color = clouds[i % clouds.length];
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.filter = 'blur(20px)';
        // Lighter layer plus a screen blend is what gives it the luminous gas
        // look of the reference instead of flat haze.
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.3 + Math.random() * 0.4;
        ctx.fillStyle = g;
        for (const dx of [-w, 0, w]) {
          ctx.beginPath();
          ctx.arc(x + dx, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      for (let i = 0; i < 1300; i += 1) {
        const s = Math.random();
        ctx.fillStyle = s > 0.94 ? '#fff6c8' : s > 0.7 ? '#dff4ff' : 'rgba(230,240,255,0.75)';
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, s > 0.96 ? 1.9 : 0.6 + s, 0, Math.PI * 2);
        ctx.fill();
      }
      // A handful of bright suns with a soft halo.
      for (let i = 0; i < 9; i += 1) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.4, 'rgba(160,220,255,0.5)');
        g.addColorStop(1, 'rgba(120,160,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 26, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  },
  {
    // A wall of glowing cyan tiles tumbling over black.
    id: 'pixelglow',
    fog: '#03060f',
    sun: '#cfeeff',
    paint: (ctx, w, h) => neonTilePainter(ctx, w, h, 0),
  },
  {
    // Cold light rain: cyan shafts with sparks drifting down them.
    id: 'lightfall',
    fog: '#030a14',
    sun: '#d6f6ff',
    paint: (ctx, w, h) => beamPainter(ctx, w, h, { base: '#02070c', columns: ['#2fe8ff', '#7ff7ff', '#1f9fff'], specks: 640 }),
  },
  {
    // The same rain in rose: magenta shafts and bokeh discs.
    id: 'rosebeam',
    fog: '#14020e',
    sun: '#ffd6ec',
    paint: (ctx, w, h) => beamPainter(ctx, w, h, { base: '#0a0208', columns: ['#ff2f9f', '#ff7fc8', '#ffd0ea'], specks: 280, bokeh: true }),
  },
  {
    // Full spectrum light rain: green through amber, red and pink.
    id: 'rainbowfall',
    fog: '#060208',
    sun: '#fff2e2',
    paint: (ctx, w, h) => rainbowBeamPainter(ctx, w, h, { hueStart: 122, hueSpan: -158 }),
  },
  {
    // The green and gold cut of the same rain.
    id: 'sunfall',
    fog: '#060402',
    sun: '#fff6d0',
    paint: (ctx, w, h) => rainbowBeamPainter(ctx, w, h, { hueStart: 142, hueSpan: -118 }),
  },
  {
    // A sky heaped with sugar-frosted gumdrops.
    id: 'sugardrop',
    fog: '#2e0d26',
    sun: '#ffe0f2',
    paint: (ctx, w, h) => gumdropPainter(ctx, w, h, 0.1),
  },
  {
    // Translucent gummy bears glowing against a red haze.
    id: 'gummyglow',
    fog: '#2a0810',
    sun: '#ffd0c0',
    paint: (ctx, w, h) => gummyBearPainter(ctx, w, h, 0.06),
  },
  {
    // Paisley butterflies scattered over night.
    id: 'flutter',
    fog: '#0a0410',
    sun: '#e0d0ff',
    paint: (ctx, w, h) => butterflyPainter(ctx, w, h, 0),
  },
  {
    // Pop-art burst: wedges of colour, white rays and confetti.
    id: 'popart',
    fog: '#2a0a1e',
    sun: '#fff6e6',
    paint: (ctx, w, h) => popArtPainter(ctx, w, h),
  },
  {
    // Heaped pastel cumulus, gold and pink over blue and lavender.
    id: 'pastelfield',
    fog: '#e8d8f0',
    sun: '#fff0d0',
    paint: (ctx, w, h) => cloudPuffPainter(ctx, w, h, {
      palette: ['#ffe9a8', '#ffc6dc', '#a8dcff', '#d6c6ff', '#ffd6b0', '#e8e0ff'],
      sky: ['#cfe4ff', '#e8d8ff', '#ffe6d8'],
      puffs: 60,
      size: 96,
    }),
  },
  {
    // Sunset behind a pastel rainbow arch, stars drifting over candy hills.
    id: 'rainbowarch',
    fog: '#f2d0dd',
    sun: '#fff2d0',
    paint: (ctx, w, h) => cloudPuffPainter(ctx, w, h, {
      palette: ['#ffffff', '#ffe6f2', '#e0d6ff', '#cfe8ff', '#fff4d8'],
      sky: ['#bfe0ff', '#ffd8c8', '#ffe9d0'],
      puffs: 44,
      size: 92,
      arch: true,
      hills: true,
      stars: true,
    }),
  },
  {
    // Sheer pastel silk ribbons folding over each other.
    id: 'silkveil',
    fog: '#e6d8ea',
    sun: '#fff6f0',
    paint: (ctx, w, h) => silkPainter(ctx, w, h),
  },
  {
    // Pastel castle spires rising out of candy cloud, with a sparkling river.
    id: 'castleclouds',
    fog: '#f0d6e8',
    sun: '#fff2dc',
    paint: (ctx, w, h) => castleCloudPainter(ctx, w, h),
  },
  {
    // Kawaii rainbow: smiling sun, cheery clouds, stars and daisies.
    id: 'sunnyrainbow',
    fog: '#ffd8e8',
    sun: '#fff4c0',
    paint: (ctx, w, h) => sunnyRainbowPainter(ctx, w, h),
  },
  {
    // Neon magenta and cyan cloudbanks under a violet night.
    id: 'neoncloud',
    fog: '#1a0838',
    sun: '#ff8ae0',
    paint: (ctx, w, h) => neonCloudPainter(ctx, w, h),
  },
  {
    // A huge lilac moon over purple nebula cloud and shooting stars.
    id: 'moonveil',
    fog: '#1e0a3a',
    sun: '#e8d6ff',
    paint: (ctx, w, h) => moonVeilPainter(ctx, w, h),
  },
  {
    // Watercolour nebula in neon magenta, orange and blue with stardust.
    id: 'nebulawash',
    fog: '#4a2a8a',
    sun: '#ff8ae0',
    paint: (ctx, w, h) => nebulaWashPainter(ctx, w, h),
  },
  {
    // Hot pink and cyan vapourwave cloud layers under a small moon.
    id: 'vaporcloud',
    fog: '#ff5ac8',
    sun: '#7af0ff',
    paint: cloudGlowPainter({
      palette: ['#ffd0f0', '#a8f0ff', '#ffffff', '#c6a8ff'],
      sky: ['#ff6ad5', '#8ef0ff', '#ff8ae0'],
      puffs: 50,
      size: 118,
      stars: true,
    }, 'rgba(255, 62, 186, 0.5)', 'rgba(46, 220, 255, 0.4)'),
  },
  {
    // Neon cloud towers: magenta crowns fading to cyan over a violet night.
    id: 'supercloud',
    fog: '#2a1a6a',
    sun: '#ff7ae0',
    paint: cloudGlowPainter({
      palette: ['#ff5ad0', '#a86bff', '#3fd8f0', '#ffb0f0'],
      sky: ['#2a1a5a', '#b830b0', '#20c8e0'],
      puffs: 66,
      size: 126,
      stars: true,
    }, 'rgba(26, 8, 62, 0.66)', 'rgba(24, 200, 224, 0.42)'),
  },
  {
    // Lavender star clouds: gold stars, sparkle flares and little crescents.
    id: 'starcloud',
    fog: '#c8a8ff',
    sun: '#fff2c8',
    paint: cloudGlowPainter({
      palette: ['#ffffff', '#e8d8ff', '#cfe4ff', '#ffd6ea'],
      sky: ['#b8a0ff', '#ffcdf4', '#a8d0ff'],
      puffs: 52,
      size: 112,
      stars: true,
    }, 'rgba(146, 116, 255, 0.45)', 'rgba(255, 196, 240, 0.3)'),
  },
  {
    // Pastel tie-dye starbursts in mint, pink, lilac and peach.
    id: 'pastelburst',
    fog: '#ffd6ee',
    sun: '#fff4ff',
    paint: (ctx, w, h) => pastelBurstPainter(ctx, w, h),
  },
  {
    // Glossy rainbow ribbons with glitter trails and lens flares.
    id: 'rainbowgloss',
    fog: '#ff9ad8',
    sun: '#fff0a8',
    paint: (ctx, w, h) => rainbowGlossPainter(ctx, w, h),
  },
  {
    // Rainbow marble pour: wavy stripes, gold glitter veins.
    id: 'marbleswirl',
    fog: '#ff8ad0',
    sun: '#fff0b0',
    paint: (ctx, w, h) => marbleSwirlPainter(ctx, w, h),
  },
  {
    // Glittering rainbow spiral vortex.
    id: 'rainbowspiral',
    fog: '#d0a8ff',
    sun: '#fff6ff',
    paint: (ctx, w, h) => rainbowSpiralPainter(ctx, w, h),
  },
  {
    // Glowing butterflies drifting through lilac and pink light.
    id: 'butterflyglow',
    fog: '#c99ae0',
    sun: '#fff0ff',
    paint: (ctx, w, h) => butterflyGlowPainter(ctx, w, h),
  },
  {
    // Lilac dream: crescent moon, pink heart cloud, bows and stars.
    id: 'lilacdream',
    fog: '#d0a8dd',
    sun: '#fff2ff',
    paint: (ctx, w, h) => lilacHeartSkyPainter(ctx, w, h),
  },
  {
    // Diagonal rainbow aurora ribbons over violet glitter.
    id: 'rainbowaurora',
    fog: '#5a5ad0',
    sun: '#ffe6ff',
    paint: (ctx, w, h) => rainbowAuroraPainter(ctx, w, h),
  },
  {
    // Pastel iridescence with floating soap bubbles.
    id: 'bubbleshine',
    fog: '#e8d4ee',
    sun: '#fff6f0',
    paint: (ctx, w, h) => bubbleShinePainter(ctx, w, h),
  },
  {
    // A giant pastel jigsaw laid over the cloud line.
    id: 'puzzlepop',
    fog: '#f6dcea',
    sun: '#fff2f8',
    paint: (ctx, w, h) => puzzlePainter(ctx, w, h, 0, true),
  },
  {
    // Pastel toy plates and their round studs, hanging in a soft sky.
    id: 'brickpop',
    fog: '#f2e2f2',
    sun: '#fff4fa',
    paint: (ctx, w, h) => toyBrickPainter(ctx, w, h, 0, true),
  },
  {
    // A rainbow brick wall fading up into daylight.
    id: 'rainbowwall',
    fog: '#ffd8ea',
    sun: '#fff2e6',
    paint: (ctx, w, h) => rainbowBrickPainter(ctx, w, h, 0, true),
  },
  {
    // The white checker dream, wide enough to fill the dome.
    id: 'checkerhaze',
    fog: '#e8e0f4',
    sun: '#fffaf4',
    paint: (ctx, w, h) => checkerSkyPainter(ctx, w, h),
  },
  {
    // Pastel glitter and floating soap bubbles.
    id: 'bubblesugar',
    fog: '#e8d8f4',
    sun: '#fff6f2',
    paint: (ctx, w, h) => bubbleGlitterPainter(ctx, w, h, 0, true),
  },
  {
    // Saturated rainbow nebula with bubbles and star dust.
    id: 'rainbowmist',
    fog: '#8a4fd0',
    sun: '#ffe8ff',
    paint: (ctx, w, h) => rainbowMistPainter(ctx, w, h, 0, true),
  },
  {
    // Pink to cyan torn clouds with a thin crescent moon.
    id: 'mooncloud',
    fog: '#8ee8ff',
    sun: '#fff2ff',
    paint: (ctx, w, h) => moonCloudPainter(ctx, w, h, 0, true),
  },
  {
    // Broad rainbow light ribbons with glitter trails.
    id: 'lightribbon',
    fog: '#6a5ad0',
    sun: '#ffffff',
    paint: (ctx, w, h) => lightRibbonPainter(ctx, w, h, 0, true),
  },
  {
    // Rainbow light full of faceted gems.
    id: 'gemshine',
    fog: '#ffc4ea',
    sun: '#fff6d8',
    paint: (ctx, w, h) => gemSparklePainter(ctx, w, h, 0, true),
  },
  {
    // Broad rainbow swirl bands and soft cloud.
    id: 'swirlbow',
    fog: '#c8a8ff',
    sun: '#fff2ff',
    paint: (ctx, w, h) => swirlBowPainter(ctx, w, h, 0, true),
  },
  {
    // A violet and blue cosmic nebula.
    id: 'violetmist',
    fog: '#8a6cff',
    sun: '#e8e0ff',
    paint: (ctx, w, h) => violetNebulaPainter(ctx, w, h, 0, true),
  },
  {
    // Lavender air full of glowing butterflies.
    id: 'flutterglow',
    fog: '#e0c0ff',
    sun: '#fff0f6',
    paint: (ctx, w, h) => flutterDustPainter(ctx, w, h, 0, true),
  },
  {
    // Soft rainbow flower petals with bright hearts.
    id: 'petalfrost',
    fog: '#f0dcf0',
    sun: '#fff6f4',
    paint: (ctx, w, h) => petalFrostPainter(ctx, w, h, 0, true),
  },
  {
    // Big glossy jelly stars over lavender and blue.
    id: 'glossstar',
    fog: '#c8b0f0',
    sun: '#fff4ec',
    paint: (ctx, w, h) => glossStarPainter(ctx, w, h, 0, true),
  },
  {
    // Wide diagonal rainbow beams over periwinkle glitter.
    id: 'rainbowbeam',
    fog: '#5a5ad0',
    sun: '#ffffff',
    paint: (ctx, w, h) => rainbowBeamFloorPainter(ctx, w, h, 0, true),
  },
  {
    // A tight rainbow glitter spiral in violet space.
    id: 'glitterspiral',
    fog: '#6a54c8',
    sun: '#fff4ff',
    paint: (ctx, w, h) => glitterSpiralPainter(ctx, w, h, 0, true),
  },
  {
    // Soft pastel cloud haze, peach through lilac and mint.
    id: 'dreamhaze',
    fog: '#f0dcf0',
    sun: '#fff6e8',
    paint: (ctx, w, h) => cloudPuffPainter(ctx, w, h, {
      palette: ['#fff0d8', '#ffd6e8', '#d6e4ff', '#e4d6ff', '#d6f2e6', '#ffffff'],
      sky: ['#ffe6f0', '#e6e0ff', '#dff0ff'],
      puffs: 54,
      size: 112,
      soft: 0.7,
    }),
  },
];
const altSkies = ALT_SKY_DEFS.map((def) => {
  const tex = altSkyTexture(def.paint);
  // Wrapped twice around the dome so the neon detail stays fine overhead
  // instead of stretching into a handful of giant bars.
  tex.repeat.set(2, 1);
  return { ...def, tex };
});
// The three new painted skies also join the random gallery, so any level can
// roll them as well as the realms they belong to.
altSkies.push(
  { id: 'nebularainbow', fog: '#e69af0', sun: '#ffe0ff', wash: 0.9, tex: nebulaRainbowSkyBase },
  { id: 'spectrumsky', fog: '#f0a8e0', sun: '#ffe6ff', wash: 0.9, tex: spectrumSkyBase },
  { id: 'opalmoon', fog: '#ffd0ea', sun: '#fff0fa', wash: 0.9, tex: opalMoonSkyBase },
  { id: 'lullabystars', fog: '#e6c8f8', sun: '#fff0ff', wash: 0.9, tex: lullabySkyBase },
  { id: 'bubbleglow', fog: '#ffd8ea', sun: '#fff4fb', wash: 0.9, tex: bubbleGlowSkyBase },
  { id: 'starshine', fog: '#b8a8f0', sun: '#e8e0ff', wash: 0.9, tex: starShineSkyBase },
  { id: 'glittermarble', fog: '#f0a8e8', sun: '#fff0ff', wash: 0.9, tex: glitterMarbleSkyBase },
  { id: 'pastelray', fog: '#ffd8f0', sun: '#fff6ff', wash: 0.9, tex: pastelRaySkyBase },
  { id: 'silkveil', fog: '#c8a8f0', sun: '#f0e0ff', wash: 0.9, tex: silkVeilSkyBase },
  { id: 'starwish', fog: '#b0a8f0', sun: '#e8e0ff', wash: 0.9, tex: starWishSkyBase },
  { id: 'rainbowveil', fog: '#b8a0e8', sun: '#f0e0ff', wash: 0.9, tex: rainbowVeilSkyBase },
  { id: 'sorbetsky', fog: '#ffd8ee', sun: '#fff4fa', wash: 0.9, tex: sorbetSkyBase },
  { id: 'pastelCloudway', fog: '#f7d9ec', sun: '#fff4fb', wash: 0.9, tex: pastelCloudwaySkyBase },
  { id: 'berrySwirlSunset', fog: '#fbc2eb', sun: '#ffd6c4', wash: 0.9, tex: berrySwirlSkyBase },
  { id: 'starlightCrochet', fog: '#6a5acd', sun: '#ffeaa7', wash: 0.9, tex: crochetCosmosSkyBase },
  { id: 'sugarRushGrandPrix', fog: '#fceabb', sun: '#fff0c8', wash: 0.9, tex: sugarRushSkyBase },
  { id: 'bubblegumBayou', fog: '#ffd8f0', sun: '#fff6fb', wash: 0.9, tex: bubblegumBayouSkyBase },
  { id: 'neonNectar', fog: '#5a4a9a', sun: '#fff6a8', wash: 0.9, tex: neonNectarSkyBase },
  { id: 'opalTundra', fog: '#dcf2ff', sun: '#ffffff', wash: 0.9, tex: opalTundraSkyBase },
  { id: 'cinnamonSpire', fog: '#ffd0a8', sun: '#fff0d0', wash: 0.9, tex: cinnamonSpireSkyBase },
  { id: 'lagoonLace', fog: '#dff8ff', sun: '#ffffff', wash: 0.9, tex: lagoonLaceSkyBase },
  { id: 'peachParfait', fog: '#ffe8d8', sun: '#fff8f0', wash: 0.9, tex: peachParfaitSkyBase },
  { id: 'mintMeridian', fog: '#e0fff8', sun: '#ffffff', wash: 0.9, tex: mintMeridianSkyBase },
  { id: 'violetVortex', fog: '#dcc0ff', sun: '#ffe8ff', wash: 0.9, tex: violetVortexSkyBase },
  { id: 'roseReef', fog: '#ffe0ea', sun: '#fff6fa', wash: 0.9, tex: roseReefSkyBase },
  { id: 'lemonLane', fog: '#fff8d8', sun: '#fffdf0', wash: 0.9, tex: lemonLaneSkyBase },
  { id: 'frostFern', fog: '#e4f6ff', sun: '#ffffff', wash: 0.9, tex: frostFernSkyBase },
  { id: 'amberAutumn', fog: '#ffe0c0', sun: '#fff8ec', wash: 0.9, tex: amberAutumnSkyBase },
  { id: 'pearlPier', fog: '#f0fcff', sun: '#ffffff', wash: 0.9, tex: pearlPierSkyBase },
  { id: 'glitterSwirl', fog: '#ffd0f0', sun: '#fff6d8', wash: 0.9, tex: glitterSwirlSkyBase },
  { id: 'iridescentRibbon', fog: '#e8e0ff', sun: '#ffffff', wash: 0.9, tex: iridescentRibbonSkyBase },
  { id: 'candyMoonDrift', fog: '#ffd0f8', sun: '#ffffff', wash: 0.9, tex: candyMoonSkyBase },
  { id: 'candyflossNebula', fog: '#ded0ff', sun: '#fff0d8', wash: 0.9, tex: candyflossNebulaSkyBase },
  { id: 'starglitter', fog: '#ffd0f8', sun: '#fff0d8', wash: 0.9, tex: starglitterSkyBase },
  { id: 'gummyStarSky', fog: '#e8d8ff', sun: '#fff6e0', wash: 0.9, tex: gummyStarSkyBase },
  { id: 'fruitParade', fog: '#f4e8ff', sun: '#ffffff', wash: 0.9, tex: fruitParadeSkyBase },
  { id: 'woolCosmos', fog: '#ffe0f0', sun: '#fff6d8', wash: 0.9, tex: woolCosmosSkyBase },
  { id: 'mallowSwirl', fog: '#ffd0f4', sun: '#fff6ff', wash: 0.9, tex: mallowSwirlSkyBase },
  { id: 'creamRainbow', fog: '#fff0f8', sun: '#ffffff', wash: 0.9, tex: creamRainbowSkyBase },
  { id: 'woolRainbow', fog: '#ffe8e0', sun: '#fff6e0', wash: 0.9, tex: woolRainbowSkyBase },
  { id: 'cuddleCloud', fog: '#ffe4f4', sun: '#fff6e0', wash: 0.9, tex: cuddleCloudSkyBase },
  { id: 'pastelSky', fog: '#f3cbe8', sun: '#fff6fd', wash: 0.92, tex: pastelSkyRunSkyBase }
);
/* ── sky dome ─────────────────────────────────────────────────── */
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(420, 48, 32),
  // the sky is painted art: keep it out of tone mapping so it stays true to the texture
  new THREE.MeshBasicMaterial({ map: skyBase, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })
);
scene.add(sky);
skyMesh = sky;

/* ── pastel sky art ─────────────────────────────────────────────
   From pastel_sky_level.json: a knitted crescent moon, a sun with petals,
   ringed pastel planets and a wide rainbow arc, hung high over the road.
   The group sits in the sky shell and follows the camera, so the props stay
   in the same place on screen for the whole run. They show only on Pastel
   Cloudway. Each prop is a merged mesh, so the whole sky art is five calls. */
const mergeGeos = (geos) => {
  const list = geos.map((g) => {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    return flat;
  });
  const total = list.reduce((n, g) => n + g.attributes.position.count, 0);
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  let at = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, at * 3);
    nor.set(g.attributes.normal.array, at * 3);
    at += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
};
const skyArt = (() => {
  const group = new THREE.Group();
  group.visible = false;
  const place = (geo, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0) => {
    geo.scale(sx, sy, sz);
    if (rz) geo.rotateZ(rz);
    geo.translate(x, y, z);
    return geo;
  };
  const yarnMat = (hex) => new THREE.MeshBasicMaterial({ color: hex, fog: false, toneMapped: false });
  // A knitted crescent moon, high on the left: a fat sphere with a disc cut
  // from its face, so it reads as the moon of the level art.
  const moon = new THREE.Mesh(mergeGeos([place(new THREE.SphereGeometry(3.4, 20, 14), 0, 0, 0)]), yarnMat(0xfff1b8));
  moon.position.set(-150, 130, -262);
  group.add(moon);
  const moonCut = place(new THREE.CircleGeometry(2.7, 20), 1.5, 0.8, 2.2);
  const bite = new THREE.Mesh(moonCut, new THREE.MeshBasicMaterial({ color: 0xe9dcff, fog: false, toneMapped: false }));
  bite.position.copy(moon.position);
  group.add(bite);
  // A sun with petals, high on the right.
  const sunGeos = [place(new THREE.SphereGeometry(3.2, 20, 14), 0, 0, 0)];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const petal = new THREE.SphereGeometry(1.3, 10, 8);
    petal.scale(1, 0.55, 0.45);
    petal.rotateZ(a);
    petal.translate(Math.cos(a) * 4.4, Math.sin(a) * 4.4, 0);
    sunGeos.push(petal);
  }
  const sunArt = new THREE.Mesh(mergeGeos(sunGeos), yarnMat(0xffd066));
  sunArt.position.set(165, 108, -262);
  group.add(sunArt);
  // Ringed pastel planets, one each side, lower than the moon and sun.
  for (const [px, py, colors] of [[-78, 72, [0xc7ceea, 0xffdac1]], [82, 78, [0xffb7b2, 0xe2f0cb]]]) {
    const planet = new THREE.Mesh(place(new THREE.SphereGeometry(6, 20, 14), 0, 0, 0), yarnMat(colors[0]));
    planet.position.set(px, py, -245);
    group.add(planet);
    const ring = new THREE.Mesh(place(new THREE.TorusGeometry(9, 0.6, 8, 40), 0, 0, 0, 1, 1, 1, 0.32), yarnMat(colors[1]));
    ring.position.copy(planet.position);
    ring.rotation.x = 0.9;
    group.add(ring);
  }
  // A wide rainbow arc over the horizon.
  const bands = [0xff9aa2, 0xffb7b2, 0xffdac1, 0xe2f0cb, 0xb5ead7, 0xc7ceea];
  bands.forEach((hex, i) => {
    const arc = new THREE.Mesh(
      place(new THREE.TorusGeometry(205 + i * 3.6, 3.4, 6, 64, Math.PI), 0, 0, 0),
      yarnMat(hex)
    );
    arc.position.set(0, 20, -312);
    group.add(arc);
  });
  group.renderOrder = -1;
  sky.add(group);
  return group;
})();
/* ── lights ───────────────────────────────────────────────────── */
const hemisphere = new THREE.HemisphereLight(0xffffff, 0xa9b0d8, 1.9);
scene.add(hemisphere);
const ambient = new THREE.AmbientLight(0xffffff, 0.24);
scene.add(ambient);

const sun = new THREE.DirectionalLight(0xfff6e8, 2.15);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -16;
sun.shadow.camera.right = 16;
sun.shadow.camera.top = 16;
sun.shadow.camera.bottom = -16;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 60;
sun.shadow.bias = -0.0009;
sun.shadow.normalBias = 0.03;
scene.add(sun);
scene.add(sun.target);
/* ── systems ──────────────────────────────────────────────────── */
const save = new Save();
const customPuffles = loadCustomPuffles();
save.d.customPuffles = customPuffles.map(({ id, name }) => ({ id, name }));
for (const puffle of customPuffles) {
  if (!save.d.species.includes(puffle.id)) save.d.species.push(puffle.id);
}
if (save.d.customPuffles.length) save.persist();
save.recordOpen();
const ui = new UI();
ui.setSave(save);
const dotTex = softCircleTexture(128, 0.82);
const world = new World(scene, {
  // The six coat pictures, drawn on a floor copy inside the game.
  coatFloors: coatFloorImages,
  coatFloorTex,
  sky: skyTex,
  coin: coinTex,
  sparkle: sparkleTex,
  grass: grassTex,
  field: fieldTex,
  launcherWall: launcherWallTex,
  gummyGround: gummyGroundTex,
  sugarGround: sugarGroundTex,
  rainbowGround: rainbowGroundTex,
  nebulaGround: nebulaGroundTex,
  pixelGround: pixelGroundTex,
  emberGround: emberGroundTex,
  lightGround: lightGroundTex,
  roseGround: roseGroundTex,
  woodGround: woodGroundTex,
  blushGround: blushGroundTex,
  iridescentGround: iridescentGroundTex,
  causticsGround: causticsGroundTex,
  sunlitSeaGround: sunlitSeaGroundTex,
  gumdropGround: gumdropGroundTex,
  gummyBearGround: gummyBearGroundTex,
  candyTileGround: candyTileGroundTex,
  ginghamGround: ginghamGroundTex,
  goldStarGround: goldStarGroundTex,
  bokehGround: bokehGroundTex,
  redStreakGround: redStreakGroundTex,
  leopardGround: leopardGroundTex,
  butterflyGround: butterflyGroundTex,
  halftoneGround: halftoneGroundTex,
  redCloudGround: redCloudGroundTex,
  rainbowDripGround: rainbowDripGroundTex,
  pastelCheckerGround: pastelCheckerGroundTex,
  puffyStarGround: puffyStarGroundTex,
  gummyHeartGround: gummyHeartGroundTex,
  sweetShopGround: sweetShopGroundTex,
  pastelFruitGround: pastelFruitGroundTex,
  galaxySwirlGround: galaxySwirlGroundTex,
  kawaiiGround: kawaiiGroundTex,
  crochetGround: crochetGroundTex,
  teddyGround: teddyGroundTex,
  butterflyGlowGround: butterflyGlowGroundTex,
  bubbleGround: bubbleGroundTex,
  nebulaWashGround: nebulaWashGroundTex,
  pastelBurstGround: pastelBurstGroundTex,
  rainbowSpiralGround: rainbowSpiralGroundTex,
  candyCuddleGround: candyCuddleGroundTex,
  candyFruitGround: candyFruitGroundTex,
  candyStarGround: candyStarGroundTex,
  rainbowGummyGround: rainbowGummyGroundTex,
  marshmallowSwirlGround: marshmallowSwirlGroundTex,
  buttercreamGround: buttercreamGroundTex,
  rainbowRoadGround: rainbowRoadGroundTex,
  crochetRainbowGround: crochetRainbowGroundTex,
  starDustGround: starDustGroundTex,
  rainbowNebulaGround: rainbowNebulaGroundTex,
  glitterWaveGround: glitterWaveGroundTex,
  vaporCloudGround: vaporCloudGroundTex,
  puzzleGround: puzzleGroundTex,
  toyBrickGround: toyBrickGroundTex,
  rainbowBrickGround: rainbowBrickGroundTex,
  bubbleGlitterGround: bubbleGlitterGroundTex,
  rainbowMistGround: rainbowMistGroundTex,
  moonCloudGround: moonCloudGroundTex,
  lightRibbonGround: lightRibbonGroundTex,
  gemSparkleGround: gemSparkleGroundTex,
  swirlBowGround: swirlBowGroundTex,
  violetNebulaGround: violetNebulaGroundTex,
  flutterDustGround: flutterDustGroundTex,
  petalFrostGround: petalFrostGroundTex,
  glossStarGround: glossStarGroundTex,
  rainbowBeamGround: rainbowBeamGroundTex,
  glitterSpiralGround: glitterSpiralGroundTex,
  cosmicJellyGround: cosmicJellyGroundTex,
  mallowGlitterGround: mallowGlitterGroundTex,
  pearlBubbleGround: pearlBubbleGroundTex,
  glitterSilkGround: glitterSilkGroundTex,
  leopardPastelGround: leopardPastelGroundTex,
  tieDyePopGround: tieDyePopGroundTex,
  checkerGlossGround: checkerGlossGroundTex,
  wishCloudGround: wishCloudGroundTex,
  lullabyStarGround: lullabyStarGroundTex,
  prismSmokeGround: prismSmokeGroundTex,
  spectrumCloudGround: spectrumCloudGroundTex,
  opalGlassGround: opalGlassGroundTex,
  silkMarbleGround: silkMarbleGroundTex,
  wishStarTileGround: wishStarTileGroundTex,
  sashStarGround: sashStarGroundTex,
  sorbetFluffGround: sorbetFluffGroundTex,
  rainbowSwirlGlowGround: rainbowSwirlGlowGroundTex,
  bubbleGlowGround: bubbleGlowGroundTex,
  starShineGround: starShineGroundTex,
  glitterMarbleGround: glitterMarbleGroundTex,
  pastelRayGround: pastelRayGroundTex,
  jigsawPastelGround: jigsawPastelGroundTex,
  brickStudsPastelGround: brickStudsPastelGroundTex,
  toyBlockPopGround: toyBlockPopGroundTex,
  toyTrainGround: toyTrainGroundTex,
  toyBalloonGround: toyBalloonGroundTex,
  toyDinoGround: toyDinoGroundTex,
  toyRocketGround: toyRocketGroundTex,
  toyCrayonGround: toyCrayonGroundTex,
  toyRobotGround: toyRobotGroundTex,
  toyKiteGround: toyKiteGroundTex,
  toyBallGround: toyBallGroundTex,
  toyBubblesGround: toyBubblesGroundTex,
  violetNebulaDriftGround: violetNebulaDriftGroundTex,
  deepStarFieldGround: deepStarFieldGroundTex,
  rainbowGalaxyBandGround: rainbowGalaxyBandGroundTex,
  marbledNebulaCloudGround: marbledNebulaCloudGroundTex,
  pastelCloudwayGround: pastelCloudwayGroundTex,
  berrySwirlFloorGround: berrySwirlFloorGroundTex,
  crochetCosmosGround: crochetCosmosGroundTex,
  sugarRushGround: sugarRushGroundTex,
  bubblegumBayouGround: bubblegumBayouGroundTex,
  lagoonLaceGround: lagoonLaceGroundTex,
  peachParfaitGround: peachParfaitGroundTex,
  mintMeridianGround: mintMeridianGroundTex,
  violetVortexGround: violetVortexGroundTex,
  roseReefGround: roseReefGroundTex,
  lemonLaneGround: lemonLaneGroundTex,
  frostFernGround: frostFernGroundTex,
  amberAutumnGround: amberAutumnGroundTex,
  pearlPierGround: pearlPierGroundTex,
  glitterSwirlGround: glitterSwirlGroundTex,
  iridescentRibbonGround: iridescentRibbonGroundTex,
  candyMoonDriftGround: candyMoonDriftGroundTex,
  candyflossNebulaGround: candyflossNebulaGroundTex,
  starglitterGalaxyGround: starglitterGalaxyGroundTex,
  gummyStarSkyGround: gummyStarSkyGroundTex,
  fruitParadeGlossGround: fruitParadeGlossGroundTex,
  woolCosmosGround: woolCosmosGroundTex,
  mallowSwirlGround: mallowSwirlGroundTex,
  creamRainbowGround: creamRainbowGroundTex,
  woolRainbowGround: woolRainbowGroundTex,
  cuddleCloudGround: cuddleCloudGroundTex,
  crystalCavernGlazeGround: crystalCavernGlazeGroundTex,
  bubblegumSodaVolcanoGround: bubblegumSodaVolcanoGroundTex,
  midnightBobaBazaarGround: midnightBobaBazaarGroundTex,
  waffleConeSkywayGround: waffleConeSkywayGroundTex,
  neonArcadeTaffyGround: neonArcadeTaffyGroundTex,
  winterFestivalFrostingGround: winterFestivalFrostingGroundTex,
  neonNectarGround: neonNectarGroundTex,
  opalTundraGround: opalTundraGroundTex,
  cinnamonSpireGround: cinnamonSpireGroundTex,
  rainbowBrickGlowGround: rainbowBrickGlowGroundTex,
  checkerSoftGround: checkerSoftGroundTex,
  pastelSkyGround: pastelSkyGroundTex,
  moonStarGlowGround: moonStarGlowGroundTex,
  planetPuffGround: planetPuffGroundTex,
  orchidDreamGround: orchidDreamGroundTex,
  starCloudGround: starCloudGroundTex,
  dot: dotTex,
  camera,
});
// Floors get their pastel wash on first use, not all at boot.
world.paintSkin = paintFloorSkin;
// Locked floors stay out of the random pool until they are bought in the shop.
world.setFloorFilter((name) => save.floorOwned(name));
// Small previews of the locked floors for the shop cards. Each picture is made
// the first time the shop shows it, not on boot.
ui.floorArt = {};
const lockedPreview = {
  cosmicJelly: cosmicJellyGroundTex,
  mallowGlitter: mallowGlitterGroundTex,
  pearlBubble: pearlBubbleGroundTex,
  glitterSilk: glitterSilkGroundTex,
  leopardPastel: leopardPastelGroundTex,
  tieDyePop: tieDyePopGroundTex,
  checkerGloss: checkerGlossGroundTex,
  wishCloud: wishCloudGroundTex,
};
for (const [id, texture] of Object.entries(lockedPreview)) {
  let url = null;
  Object.defineProperty(ui.floorArt, id, {
    enumerable: true,
    configurable: true,
    get: () => (url ||= floorSource(texture).image.toDataURL('image/jpeg', 0.82)),
  });
}
// A floor board card shows the floor's own picture. It is painted the first
// time the boards tab shows it, not on boot.
for (const name of FLOOR_SKIN_NAMES) {
  let url = null;
  Object.defineProperty(ui.floorArt, name, {
    enumerable: true,
    configurable: true,
    get: () => {
      if (!url) {
        const skin = world.allGroundSkins.find((s) => s.name === name);
        const image = skin && paintFloorSkin(skin).image;
        url = image ? artThumb(image, 128, 128) : '';
      }
      return url;
    },
  });
}
/** A small picture of a painted texture, for the gallery cards. */
const artThumb = (image, w, h) => {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(image, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.72);
};
const prettyName = (id) => String(id)
  .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
  .replace(/^./, (c) => c.toUpperCase());

// Every floor in the random pool, with its own picture for the gallery.
// The four door and building skins, and the skin the player picked.
ui.doorSkins = world.doorSkinChoices();
world.setDoorSkin(save.d.doorSkin);

ui.floorGallery = world.allGroundSkins.map((skin) => {
  const item = {
    id: skin.name,
    label: prettyName(skin.name),
    locked: !!skin.locked,
    when: skin.when || null,
  };
  // The thumbnail is made when the gallery opens, not on boot.
  let url = null;
  Object.defineProperty(item, 'art', {
    enumerable: true,
    configurable: true,
    get: () => (url ||= artThumb(paintFloorSkin(skin).image, 128, 128)),
  });
  return item;
});

const particleBudget = graphicsParticleBudget({
  isMobile,
  deviceMemory: navigator.deviceMemory,
  hardwareConcurrency: navigator.hardwareConcurrency,
});
const particles = new Particles(scene, dotTex, particleBudget);
const audio = new AudioEngine();

let activeBiome = BIOMES[0];
// Painted level backdrops: these stages show their painted art behind the 3D track.
const PAINTED_BACKDROPS = {
  crystalcavernglaze: '/assets/levels/crystal-caverns.jpg',
  bubblegumsodavolcano: '/assets/levels/soda-volcano.jpg',
  midnightbobabazaar: '/assets/levels/boba-bazaar.jpg',
  waffleconeskyway: '/assets/levels/waffle-skyway.jpg',
  chocolatefactory: '/assets/levels/chocolate-factory.png',
  lavavolcano: '/assets/levels/lava-volcano.png',
  underwateratlantis: '/assets/levels/underwater-atlantis.png',
  gingerbreadcosmos: '/assets/levels/gingerbread-cosmos.png',
  goldendragonpalace: '/assets/levels/golden-dragon-palace.png',
  candyrainbowroad: '/assets/levels/candy-rainbow-road.png',
  crystalpalacecloud: '/assets/levels/crystal-palace-clouds.png',
  neonstarlane: '/assets/levels/neon-star-lane.png',
  icecreamcherrysky: '/assets/levels/ice-cream-cherry-sky.png',
  boardwalkpopcorn: '/assets/levels/boardwalk-popcorn.png',
  rainbowskycastle: '/assets/levels/rainbow-sky-castle.jpg',
  midnightcakeroad: '/assets/levels/midnight-cake-road.jpg',
  gummybearwaffleroad: '/assets/levels/gummy-bear-waffle-road.jpg',
  starrygummynight: '/assets/levels/starry-gummy-night.jpg',
  starrycloudcastle: '/assets/levels/starry-cloud-castle.jpg',
  mushroomsodanight: '/assets/levels/mushroom-soda-night.jpg',
  neonarcadetaffy: '/assets/levels/neon-arcade-taffy.jpg',
  winterfestivalfrosting: '/assets/levels/winter-festival-frosting.jpg',
  // The six painted picture realms also need their own matching in-run art.
  pearlpier: '/assets/levels/sea-shell-shores.jpg',
  donut: '/assets/levels/donut-factory.jpg',
  macaron: '/assets/levels/macaron-city.jpg',
  gummy: '/assets/levels/gummy-bear-forest.jpg',
  churro: '/assets/levels/churro-desert.jpg',
  pancake: '/assets/levels/breakfast-forest.jpg',
};
const levelBackdrop = document.getElementById('levelBackdrop');
let hiddenSceneBackground = null;
const paintedDummyBg = new THREE.Color();
// While a painting shows, the sky colour is still tuned, just not drawn.
const sceneBg = () => scene.background || paintedDummyBg;
let activeStage = null;
let activeLookId = null;
let stageSkyTex = null;
let seasonalTheme = null;
// Set on every level entry: null means the realm's own painted sky.
let altSkyLook = null;
// The sky that was just used, so two levels in a row never share one.
let lastSkyId = null;
// Every level gets its own random pastel cloud tint, so the sky never looks
// the same twice even inside one realm.
let cloudTint = new THREE.Color(0xffd6ea);
let lastWeather = null;
// The painted sky each realm shows as its own, before any random sky roll.
const REALM_SKY = {
  // Sugar Shores is the pastel candy-cloud realm: its rainbow, castles and
  // floating fruit are the sky there by default. The other cloud realms keep
  // their own painted skies.
  candy: pastelSkyRunSkyBase,
  luckygalaxy: luckySkyBase,
  sugarcloud: sugarcloudSkyBase,
  prismatica: nebulaRainbowSkyBase,
  spectrum: spectrumSkyBase,
  opalmoon: opalMoonSkyBase,
  lullaby: lullabySkyBase,
  silkveil: silkVeilSkyBase,
  starwish: starWishSkyBase,
  rainbowveil: rainbowVeilSkyBase,
  sorbetcloud: sorbetSkyBase,
  toybox: toyboxSkyBase,
  pastelcloudway: pastelCloudwaySkyBase,
  berryswirl: berrySwirlSkyBase,
  starlightcrochet: crochetCosmosSkyBase,
  sugarrush: sugarRushSkyBase,
  bubblegumbayou: bubblegumBayouSkyBase,
  neonnectar: neonNectarSkyBase,
  opaltundra: opalTundraSkyBase,
  cinnamonspire: cinnamonSpireSkyBase,
  lagoonlace: lagoonLaceSkyBase,
  peachparfait: peachParfaitSkyBase,
  mintmeridian: mintMeridianSkyBase,
  critterkingdom: critterMeadowSkyBase,
  skycity: skyCitySkyBase,
  violetvortex: violetVortexSkyBase,
  rosereef: roseReefSkyBase,
  lemonlane: lemonLaneSkyBase,
  frostfern: frostFernSkyBase,
  amberautumn: amberAutumnSkyBase,
  pearlpier: pearlPierSkyBase,
  glitterswirl: glitterSwirlSkyBase,
  iridescent: iridescentRibbonSkyBase,
  candymoon: candyMoonSkyBase,
  candyfloss: candyflossNebulaSkyBase,
  starglitter: starglitterSkyBase,
  gummystars: gummyStarSkyBase,
  fruitparade: fruitParadeSkyBase,
  woolcosmos: woolCosmosSkyBase,
  mallowswirl: mallowSwirlSkyBase,
  creamrainbow: creamRainbowSkyBase,
  woolrainbow: woolRainbowSkyBase,
  cuddlecloud: cuddleCloudSkyBase,
};
// Every painted realm sky takes the same candy-cloud wash, so the realms stay
// different pictures but share the pastel rainbow colours. The wash now
// happens when the sky is first painted, not for every sky on boot.
// Realms with no painted sky of their own use the shared island sky.
skyFallbackTex = lazySkyTexture(paintIslandSky, 2048, 1024, { wash: 0.7 });
skyFallbackTex.wrapS = THREE.RepeatWrapping;
skyFallbackTex.wrapT = THREE.RepeatWrapping;
if (sky.material.map === skyBase) {
  sky.material.map = skyFallbackTex;
  sky.material.needsUpdate = true;
}

// Every sky in the game: the realm skies first, then the random gallery.
// A gallery card draws its small picture only when the Skies tab asks for it.
const skyGalleryArt = (tex) => {
  const sky = tex?.userData?.sky;
  let url = null;
  if (sky) {
    return () => {
      if (url === null) {
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 80;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return (url = '');
        ctx.save();
        ctx.scale(canvas.width / sky.width, canvas.height / sky.height);
        sky.paint(ctx, sky.width, sky.height);
        if (sky.wash) paintPastelWash(ctx, sky.width, sky.height, sky.wash);
        ctx.restore();
        url = canvas.toDataURL('image/jpeg', 0.72);
      }
      return url;
    };
  }
  return () => (url ??= tex?.image ? artThumb(tex.image, 160, 80) : '');
};
const skyCard = (id, name, realm, tex) => {
  const art = skyGalleryArt(tex);
  return {
    id,
    name,
    realm,
    get art() {
      return art();
    },
  };
};
ui.skyGallery = [
  ...Object.entries(REALM_SKY).map(([id, tex]) =>
    skyCard(id, BIOMES.find((b) => b.id === id)?.name || prettyName(id), true, tex)
  ),
  ...altSkies.map((s) => skyCard(s.id, prettyName(s.id), false, s.tex)),
];
/** The stage and look the sky must show, for the run as it is now. */
const runTheme = () => {
  // Boot sets the sky before the game object exists, so read it with a guard.
  let stage = null;
  try { stage = game?.stage || null; } catch { stage = null; }
  const look = stage ? null : pastelLookFor(activeBiome);
  return { stage, look };
};
const applyRunTheme = () => {
  const { stage, look } = runTheme();
  if (stage !== activeStage || (look ? look.id : null) !== activeLookId) {
    activeStage = stage;
    activeLookId = look ? look.id : null;
    applyStageLook(stage, look);
  }
};

const setBiomeTheme = (biome) => {
  activeBiome = biome;
  cloudTint = new THREE.Color().setHSL(Math.random(), 0.52, 0.86);
  // A plan stage paints its own sky: its three colours, its fog and its sun.
  // Every other level wears the pastel look the player picked.
  const realmIndex = BIOMES.indexOf(biome);
  activeStage = realmIndex >= 0 && isStageRealm(realmIndex) ? stageForRealm(realmIndex) : null;
  lastWeather = null;
  // Every level entry rolls a fresh sky from the whole gallery. The realm's own
  // painted sky stays in the pool with a small weight, so it still turns up on
  // its own levels, but no level is stuck with the same clouds twice running.
  // A realm with its own painted sky always shows it. Random skies only fill
  // in for realms that have none of their own.
  const realmSkyChance = REALM_SKY[biome.id] ? 1 : 0;
  let rolled = Math.random() < realmSkyChance || !altSkies.length
    ? null
    : altSkies[(Math.random() * altSkies.length) | 0];
  if (rolled && lastSkyId && rolled.id === lastSkyId && altSkies.length > 1) {
    // Step to the next sky instead of showing the same one again.
    rolled = altSkies[(altSkies.indexOf(rolled) + 1) % altSkies.length];
  }
  altSkyLook = rolled;
  lastSkyId = rolled ? rolled.id : null;
  // The Lucky Galaxy keeps its own pastel galaxy sky.
  const nextSkyMap = altSkyLook
    ? altSkyLook.tex
    : REALM_SKY[biome.id] || skyFallbackTex;
  if (!activeStage && !pastelLookFor(biome) && sky.material.map !== nextSkyMap) {
    paintSkyTexture(nextSkyMap);
    sky.material.map = nextSkyMap;
    sky.material.needsUpdate = true;
  }
  // A stage or a pastel look paints its own sky after the art is chosen.
  applyStageLook(activeStage, pastelLookFor(biome));
  applyRunTheme();
  // The pastel sky art shows on Pastel Cloudway only, and only in the day.
  skyArt.visible = false;
  const lightColor = altSkyLook ? altSkyLook.sun : biome.sky;
  hemisphere.color.set(lightColor);
  hemisphere.groundColor.set(biome.rockDark);
  ambient.color.set(lightColor).lerp(new THREE.Color(0xffffff), 0.62);
  applyTimeOfDay(save.d.timeOfDay || 'day');
  // Match Level: the panels take on this realm's colours on entry.
  applyUiLook(save.d.uiTheme, save.d.uiFont, biome);
  // Painted levels: the painting sits behind a transparent 3D canvas.
  const painted = PAINTED_BACKDROPS[biome.id];
  if (hiddenSceneBackground) {
    scene.background = hiddenSceneBackground;
    hiddenSceneBackground = null;
  }
  setPaintedScenery(!!painted);
  if (painted && levelBackdrop) {
    if (levelBackdrop.dataset.src !== painted) {
      levelBackdrop.style.backgroundImage = `url("${painted}")`;
      levelBackdrop.dataset.src = painted;
    }
    levelBackdrop.classList.add('on');
    hiddenSceneBackground = scene.background;
    scene.background = null;
    sky.visible = false;
    renderer.setClearAlpha(0);
  } else {
    if (levelBackdrop) levelBackdrop.classList.remove('on');
    sky.visible = true;
    renderer.setClearAlpha(1);
  }
};

/** Apply time-of-day lighting. */
/** The pastel look a level wears: its own stage look, or the picked one. */
const pastelLookFor = (biome) => {
  const realm = BIOMES.indexOf(biome);
  if (realm < 0 || isStageRealm(realm)) return null;
  // Candy Critter Kingdom keeps its own sunny meadow sky instead of the
  // shared dark pastel sky.
  if (biome.id === 'critterkingdom' || biome.id === 'skycity') return null;
  const id = save.d.pastelLook || 'auto';
  // On auto the level type paints the sky; a picked look still wins.
  if (id === 'auto') {
    const type = levelTypeForIndex(BIOMES.indexOf(biome));
    if (type?.look) return type.look;
    return pastelLook('pastel');
  }
  return pastelLook(id) || pastelLook('pastel');
};

/** Put a stage's own colours on the sky, the fog and the light. */
const applyStageLook = (stage, look = null) => {
  if (!stage && !look) {
    if (skyArt) skyArt.visible = false;
    return;
  }
  // A stage uses its own sky; a level with a picked look uses that look's sky.
  const top = new THREE.Color(stage ? stage.skyTop : look.skyTop);
  const mid = new THREE.Color(stage ? stage.skyMid : look.skyMid);
  const bot = new THREE.Color(stage ? stage.skyBot : look.skyBot);
  const fogHex = stage ? stage.fogColor : look.fog;
  const accent = stage ? stage.accentColor : look.accent;
  // The stage sky is painted on its own small canvas and shown by the sky dome.
  if (!stageSkyTex) {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 256;
    stageSkyTex = new THREE.CanvasTexture(canvas);
    stageSkyTex.colorSpace = THREE.SRGBColorSpace;
  }
  const ctx = stageSkyTex.image.getContext('2d');
  // A fresh paint each time: the canvas keeps its old pixels under a new
  // gradient otherwise, and the sky would never change.
  ctx.globalCompositeOperation = 'copy';
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, `#${top.getHexString()}`);
  grad.addColorStop(0.48, `#${mid.getHexString()}`);
  grad.addColorStop(1, `#${bot.getHexString()}`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 256);
  ctx.globalCompositeOperation = 'source-over';
  stageSkyTex.needsUpdate = true;
  sky.material.map = stageSkyTex;
  sky.material.color.set(0xffffff);
  sky.material.needsUpdate = true;
  skyArt.visible = false;
  sceneBg().copy(bot);
  scene.fog.color.set(fogHex);
  // The stage fog is thick, so the pull-in matches it instead of the realm's.
  const graphicsFast = document.body.dataset.graphics === 'fast';
  const density = stage ? stage.fogDensity : 0.0068;
  const near = THREE.MathUtils.clamp(1 / (density * 4), 18, 60);
  scene.fog.near = graphicsFast ? near * 0.7 : near;
  scene.fog.far = graphicsFast ? near * 2.2 : near * 3.1;
  hemisphere.color.set(0xffe6ff);
  ambient.color.set(0xfff0fb);
  sun.color.set(accent).lerp(new THREE.Color(0xfff8ff), 0.92);
};

const applyTimeOfDay = (tod) => {
  // Day, sunset and night each open a different time floor.
  world.setFloorMood(tod);
  // The realm owns the sky colour; the season only washes over it.
  // A neon event sky is shown as painted, so its tint is left near white and
  // its own fog and light colours take over from the realm's.
  const skyColor = new THREE.Color(altSkyLook ? 0xffffff : activeBiome.sky);
  const fogColor = new THREE.Color(altSkyLook ? altSkyLook.fog : activeBiome.fog);
  if (seasonalTheme) {
    skyColor.lerp(new THREE.Color(seasonalTheme.sky), 0.08);
    fogColor.lerp(new THREE.Color(seasonalTheme.fog), 0.12);
  }
  if (tod === 'sunset') {
    sun.color.set(0xffa060);
    sun.intensity = 1.6;
    scene.fog.color.copy(fogColor.lerp(new THREE.Color(0xffd0a0), 0.48));
    // A light wash only: the painted clouds keep their own pinks and blues.
    sky.material.color.copy(skyColor.clone().lerp(new THREE.Color(0xffc49a), 0.24));
    sceneBg().copy(sky.material.color);
  } else if (tod === 'night') {
    sun.color.set(0x8090ff);
    sun.intensity = 0.6;
    scene.fog.color.set(0x1a1a3a);
    sky.material.color.set(0x3a3a68);
    sceneBg().set(0x0a0a2a);
  } else {
    sun.color.set(altSkyLook ? altSkyLook.sun : activeBiome.sky).lerp(new THREE.Color(0xfff6e8), 0.72);
    sun.intensity = 2.15;
    scene.fog.color.copy(fogColor);
    // The realm colour sits on top of the art as a soft pastel tint, so each
    // level's clouds are tinted rather than painted over. The Lucky Galaxy art
    // and the neon skies already carry their own palette, so they are tinted
    // almost pure white.
    const ownSky = !altSkyLook && !!REALM_SKY[activeBiome.id];
    const whiteMix = altSkyLook ? (altSkyLook.wash ?? 0.95) : ownSky ? 1 : 0.62;
    // A realm with its own painted sky shows that art at full colour; every
    // other level's sky is washed with its random cloud colour.
    if (ownSky) {
      sky.material.color.set(0xffffff);
    } else {
      sky.material.color.copy(
        skyColor.clone().lerp(cloudTint, 0.16).lerp(new THREE.Color(0xffffff), whiteMix * 0.22)
      );
    }
    sceneBg().copy(skyColor.clone().lerp(cloudTint, 0.10));
  }
  // A stage keeps its painted sky through the day, sunset and night. Every
  // other level keeps the pastel look the player picked.
  const stageLook = activeStage ? null : pastelLookFor(activeBiome);
  if (activeStage || stageLook) applyStageLook(activeStage, stageLook);
  // A run in progress owns the sky: the start of a run resets the theme.
  applyRunTheme();
  // The pastel sky is painted art: show it as painted, with no time tint.
  if (activeStage || stageLook) {
    sky.material.color.set(0xffffff);
    sceneBg().set(stageLook ? stageLook.skyBot : activeStage.skyBot);
    scene.fog.color.set(stageLook ? stageLook.fog : activeStage.fogColor);
  }
  skyArt.visible = !activeStage && !stageLook && activeBiome.id === 'pastelcloudway' && tod !== 'night';
  if (skyArt.visible) document.body.dataset.skyArt = 'on';
};

/** Weather is visible on the sky itself: every change washes the clouds and
 *  fog with that weather's colour, and the build-up fades in over a second. */
const applyWeatherLook = () => {
  const key = game.weather || null;
  if (key === lastWeather) return;
  lastWeather = key;
  applyTimeOfDay(save.d.timeOfDay || 'day');
  if (!key) return;
  const def = game.weatherDef();
  const wc = new THREE.Color(def.color);
  sky.material.color.lerp(wc, 0.45);
  sceneBg().lerp(wc, 0.4);
  scene.fog.color.lerp(wc, 0.34);
};

// apply seasonal theme to the sky on boot
seasonalTheme = currentSeason();

// apply time of day
applyTimeOfDay(save.d.timeOfDay || 'day');

/* ── control style ────────────────────────────────────────────── */
let tiltListener = null;
let tiltSign = 0;
const stopTilt = () => {
  if (tiltListener) window.removeEventListener('deviceorientation', tiltListener);
  tiltListener = null;
  tiltSign = 0;
};

// Tilt is discrete like a swipe: crossing the dead zone shifts one lane.
const startTilt = () => {
  stopTilt();
  const onTilt = (e) => {
    if (game.state !== 'playing') {
      tiltSign = 0;
      return;
    }
    const gamma = e.gamma || 0;
    const sign = Math.abs(gamma) < 11 ? 0 : gamma < 0 ? -1 : 1;
    if (sign === tiltSign) return;
    tiltSign = sign;
    if (sign) game.changeLane(sign);
  };
  tiltListener = onTilt;
  window.addEventListener('deviceorientation', onTilt);
};

const applyControlMode = (mode = save.d.controlMode || 'drag') => {
  ui.el.hud.dataset.control = mode;
  ui.el.hud.dataset.buttons = save.d.showButtons === false ? 'off' : 'on';
  if (mode !== 'drag') game.releaseFollow();
  if (mode === 'tilt') {
    startTilt();
  } else {
    stopTilt();
    game.setSteer('left', false);
    game.setSteer('right', false);
  }
};

/**
 * Graphics mode. Normal is the full look. Fast draws less fur, keeps a
 * weaker sky light instead of the full three-light rig, and pulls the view
 * distance in. Changing it rebuilds the Puffle at the new detail.
 */
const applyGraphicsMode = (mode = save.d.graphicsMode || 'normal') => {
  const fast = mode === 'fast';
  setFastGraphics(fast);
  // Fast keeps two lights: a weaker sky light and the sun. The pastel ambient
  // wash is left out.
  hemisphere.intensity = fast ? 1.1 : 1.9;
  ambient.intensity = fast ? 0 : 0.34;
  sun.intensity = fast ? 1.75 : 2.15;
  // A shorter draw distance only helps if the camera stops drawing past it.
  // Fog alone still draws every object, so the camera far plane comes in too.
  scene.fog.near = fast ? 40 : 62;
  scene.fog.far = fast ? 120 : 185;
  camera.far = fast ? 190 : 900;
  camera.updateProjectionMatrix();
  document.body.dataset.graphics = fast ? 'fast' : 'normal';
  return fast;
};
applyGraphicsMode(save.d.graphicsMode || 'normal');

/**
 * Draw distance for the run. A fast camera sees about 150 m of trail, so the
 * rows behind it and far ahead are left out. Every frame moves a few rows, so
 * the whole XZ grid is run each frame to spot what came back into view; the
 * Y test is done only on the few rows near the edge, and it walks out of the
 * list at once.
 */
const trimWorldFrustum = () => {
  const objs = world.group?.children;
  const p = game.player;
  if (!objs || !p || game.state !== 'playing') return;
  const isNormal = document.body.dataset.graphics !== 'fast';
  const behind = p.z + 40;
  const ahead = p.z - (isNormal ? 330 : 155);
  const seen = (z) => z > ahead && z < behind;
  for (let i = 0; i < objs.length; i += 1) {
    const o = objs[i];
    if (o.visible === false) continue;
    const z = o.position.z;
    if (seen(z)) {
      if (isNormal) continue;
      const y = o.position.y - p.y;
      if (y > 26 || y < -22) o.visible = false;
      continue;
    }
    o.visible = false;
  }
};

// Load the skin pictures after the title is up, so boot stays light.
setTimeout(preloadModelSkins, 2500);
// Shop cards for the model skins show the real character wearing the skin.
ui.handlers.modelFor = (key) => {
  // Every Puffle is the new 3D model file, dressed in the coat of its skin.
  if (key && typeof key === 'object') {
    // A Candy Crew character shows its own GLB model once it has loaded.
    // Other Puffles wear the shared model, dressed in the species' coat.
    const source = key.model && characterModels[key.model];
    if (source) {
      const character = buildPuffle(key, source)?.pivot || null;
      if (character) character.userData.keepLook = true;
      return character || playerModel;
    }
    const dressed = buildPuffle(key, playerModel)?.pivot || null;
    return dressed || playerModel;
  }

  return puffleModels[key] || null;
};
const modelViews = new Map();
ui.handlers.modelView = (model) => {
  let view = modelViews.get(model);
  if (!view) {
    view = new ModelView(renderer, model);
    modelViews.set(model, view);
  }
  return view;
};
// Every title screen shows the plate again, since a Puffle change redraws it.
const showTitlePlate = ui.showTitle.bind(ui);
ui.showTitle = (state) => {
  showTitlePlate(state);
  // The first title screen is drawn while the game object is still being
  // built, so read it with a guard and fall back to the state it passed in.
  let s = null;
  try { s = game ? game.titleState().species : null; } catch { s = state?.species || null; }
  if (!s) return;
  const model = ui.handlers.modelFor?.(s);
  if (!model) return;
  ui.drawModelPreviews(ui.el.titleAvatar, { key: s.puffleModel || 'own', species: s.id, skin: s.modelSkin || '', wearer: s });
};
// The collection card of the equipped Puffle shows its current colour and skin.
ui.handlers.wearer = (id) => skinWearer(id, save);

const game = new Game({
  scene,
  camera,
  renderer,
  world,
  particles,
  audio,
  ui,
  save,
  onBiome: setBiomeTheme,
  // A floor board paints its deck with the floor's own picture.
  floorTexture: floorTextureByName,
  // The run lens, in degrees.
  lensFov: lensFor(window.innerWidth / window.innerHeight),
  // The theme paints the sky from the mode and stage of the run.
  themeSettle: applyRunTheme,
  keyboard: desktopPreview,
  playerModel,
  puffleModels,
  characterModels,
  // The title card shows the Puffle with any selected model skin on it.
  wearer: (id) => skinWearer(id, save),
});
applyLateWhiteModel = () => {
  game.playerModel = whiteModel;
  game.setSpecies(save.d.selectedSpecies);
  if (game.state === 'title') ui.showTitle(game.titleState());
};
// The first title draw can run before the new character file has arrived, so
// the plate is drawn again once the file has had time to load.
setTimeout(() => {
  if (game.state === 'title') ui.showTitle(game.titleState());
}, 4000);
// A Candy Rush character GLB arrived after boot: refresh the look if it is worn.
refreshCandyCharacter = (name) => {
  const current = getSpecies(save.d.selectedSpecies);
  if (current?.model === name) {
    game.setSpecies(current.id, skinWearer(current.id, save), true);
    if (game.state === 'title') ui.showTitle(game.titleState());
  }
  ui.drawModelPreviewsOnce();
};

applyControlMode(save.d.controlMode || 'drag');
game.setFollowSpeed(save.d.followSpeed);
audio.setMusicStyle(save.d.musicStyle || 'rock');
audio.setMusicVolume(save.d.musicVolume ?? 0.65);
audio.setSfxVolume(save.d.sfxVolume ?? 0.75);
audio.setMusicMuted(save.d.musicMuted === true);
audio.setSfxMuted(save.d.sfxMuted === true);
/* ── wiring ───────────────────────────────────────────────────── */
// Start the procedural, biome-specific soundtrack only after a user gesture
// has unlocked WebAudio. AudioEngine queues the selected biome while it boots.
const startRunWithMusic = () => {
  audio.init().then(() => {
    if (game.state === 'playing') {
      audio.playBiomeMusic(activeBiome, activeStage?.index || 0);
    }
  });
  game.start();
};
const togglePauseWithMusic = () => {
  game.togglePause();
  if (game.state === 'paused') audio.pauseMusic();
  else if (game.state === 'playing') audio.resumeMusic();
};

// Android may suspend the WebView when the player switches apps or locks the
// screen. Pause once on backgrounding and require an intentional resume.
const pauseForAppBackground = () => {
  resetPointerSession(pointerSession, game);
  return pauseForBackground({ game, audio });
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseForAppBackground();
});
App.addListener('appStateChange', ({ isActive }) => {
  if (!isActive) pauseForAppBackground();
}).catch((error) => console.warn('[app] background listener unavailable', error));
ui.handlers.play = startRunWithMusic;
ui.handlers.again = startRunWithMusic;
ui.handlers.home = () => {
  audio.stopMusic();
  game.home();
};
ui.handlers.revive = () => {
  audio.init().then(() => audio.resumeMusic());
  game.revive();
};
ui.handlers.resume = togglePauseWithMusic;
ui.handlers.restart = () => {
  // Drop the current run and start a fresh one on the same stage.
  ui.hidePause();
  audio.stopMusic();
  game.home();
  startRunWithMusic();
};
ui.handlers.pause = togglePauseWithMusic;
ui.handlers.quit = () => {
  if (game.state === 'playing') game.togglePause();
  ui.showQuitConfirm();
};
ui.handlers.keepRunning = () => {
  ui.hideQuitConfirm();
  if (game.state === 'paused') ui.showPause();
};
ui.handlers.quitYes = () => {
  ui.hideQuitConfirm();
  game.quitRun();
};
ui.handlers.jump = () => {
  audio.init();
  game.requestJump();
};
ui.handlers.jumpHold = (on) => game.setJumpHeld(on);
ui.handlers.slide = () => {
  audio.init();
  game.requestSlide();
};
ui.handlers.dive = () => {
  audio.init();
  game.requestSlide();
};
ui.handlers.board = () => {
  audio.init();
  game.deployBoard();
};
ui.handlers.ability = () => {
  audio.init();
  game.useAbility();
};
// The ability chip names the Puffle's move and shows its recharge.
ui.handlers.abilityState = (ability, cd) => {
  const def = ABILITIES[ability];
  if (!def) return;
  ui.el.abilityIcon.textContent = def.icon;
  ui.el.abilityName.textContent = def.name;
  const ready = Math.max(0, 1 - (cd || 0) / 6);
  ui.el.abilityFill.style.transform = `scaleX(${ready})`;
  ui.el.btnAbility?.classList.toggle('cooling', ready <= 0);
};
ui.handlers.left = (on) => game.setSteer('left', on);
ui.handlers.right = (on) => game.setSteer('right', on);
ui.handlers.weatherToggle = () => {
  const enabled = save.setWeatherEnabled(save.d.weatherEnabled === false);
  game.weather = null;
  game.weatherT = 0;
  ui.toast(`BIOME WEATHER ${enabled ? 'ON' : 'OFF'}`, 'good');
};
ui.handlers.buttonsToggle = () => {
  const on = save.setShowButtons(save.d.showButtons === false);
  ui.el.hud.dataset.buttons = on ? 'on' : 'off';
  ui.toast(on ? 'BUTTONS ON' : 'BUTTONS OFF · SWIPE UP / DOWN', 'good');
};
ui.handlers.musicToggle = () => {
  const next = save.setMusicStyle((save.d.musicStyle || 'rock') === 'rock' ? 'calm' : 'rock');
  audio.init();
  audio.setMusicStyle(next);
  ui.toast(next === 'rock' ? 'ROCK MUSIC ON' : 'CALM MUSIC ON', 'good');
};
ui.handlers.audioVolume = (kind, value) => {
  const key = kind === 'music' ? 'musicVolume' : 'sfxVolume';
  save.setAudioSetting(key, value);
  if (kind === 'music') audio.setMusicVolume(value);
  else audio.setSfxVolume(value);
};
ui.handlers.language = (language) => {
  const selected = save.setLanguage(language);
  ui.toast(selected === 'pl' ? 'JĘZYK: POLSKI' : 'LANGUAGE: ENGLISH', 'good');
};
ui.handlers.audioMute = (kind) => {
  const key = kind === 'music' ? 'musicMuted' : 'sfxMuted';
  const muted = save.setAudioSetting(key, !save.d[key]);
  if (kind === 'music') audio.setMusicMuted(muted);
  else audio.setSfxMuted(muted);
  ui.toast(`${kind === 'music' ? 'MUSIC' : 'SOUND EFFECTS'} ${muted ? 'MUTED' : 'ON'}`, 'good');
};

ui.handlers.graphicsToggle = () => {
  const mode = save.cycleGraphicsMode();
  applyGraphicsMode(mode);
  // The Puffle is built again, so the coat follows the new strand count.
  game.setSpecies(save.d.selectedSpecies);
  ui.toast(mode === 'fast' ? 'FAST GRAPHICS ON' : 'NORMAL GRAPHICS ON', 'good');
};

ui.handlers.openPanel = (tab = 'characters') => {
  audio.init();
  ui.detail = null;
  ui.openPanel(tab);
};
ui.handlers.closePanel = () => {
  ui.closePanel();
  ui.showTitle(game.titleState());
};
// A panel can be opened over a paused run; closing it brings the pause menu
// back, so the run never sits paused with no way to resume it.
ui.handlers.panelClosed = () => {
  if (game.state === 'paused') ui.showPause();
};

ui.handlers.team = (id) => {
  const ok = save.toggleTeam(id);
  if (ok) game.buildPets();
  return ok;
};

ui.handlers.cosmosWorldSelect = (id) => {
  save.d.cosmosWorldId = Math.max(1, Math.min(10000, Math.floor(Number(id) || 1)));
  save.persist();
};
ui.handlers.cosmosWorldStep = (delta) => {
  const current = Math.max(1, Math.min(10000, Number(save.d.cosmosWorldId) || 1));
  save.d.cosmosWorldId = Math.max(1, Math.min(10000, current + delta));
  save.persist();
};
ui.handlers.startCosmosWorld = (id) => {
  const worldId = Math.max(1, Math.min(10000, Math.floor(Number(id) || 1)));
  save.d.cosmosWorldId = worldId;
  save.d.startRealm = 0;
  save.persist();
  const info = cosmosWorld(worldId);
  setBiomeTheme(cosmosBiome(worldId));
  ui.toast('GALAXY ' + info.galaxyId + ' · WORLD ' + worldId + ' READY', 'good');
  ui.showTitle(game.titleState());
};

ui.handlers.hatchEgg = (tier) => {
  const result = save.hatchEgg(tier);
  if (!result) {
    ui.toast('NO EGG OF THAT RARITY', 'bad');
    return;
  }
  ui.refreshWallet(save.d);
  ui.toast(
    result.isNew ? `${result.name.toUpperCase()} HATCHED!` : `DUPLICATE HATCH · +${result.duplicateCoins} COINS`,
    'good'
  );
};

ui.handlers.upgradeHabitat = () => {
  if (!save.upgradeHabitat()) {
    ui.toast('NOT ENOUGH COINS OR CRYSTALS', 'bad');
    return;
  }
  ui.refreshWallet(save.d);
  ui.showTitle(game.titleState());
  ui.toast('PUFFLE HOME UPGRADED', 'good');
};

// Every plan stage maps directly to its realm number. A stage-card tap starts
// the next run at that stage and opens that realm for the player.
const PLAN_STAGE_REALMS = PLAN_STAGES.map((s) => s.realm);

ui.handlers.pickPlanStage = (n) => {
  const realm = PLAN_STAGE_REALMS[n - 1] ?? 0;
  // Every stage in the plan is open from the start, so mark the realm as
  // unlocked before choosing it. Otherwise the load pass resets it to 0.
  // Only the early realms and the picked one are added, so picking stage 6
  // does not open every level in the game.
  const list = save.d.unlockedRealms || (save.d.unlockedRealms = []);
  for (const i of [0, 1, 2, 3, realm]) if (!list.includes(i)) list.push(i);
  list.sort((a, b) => a - b);
  save.d.cosmosWorldId = 0;
  save.d.startRealm = realm;
  save.persist();
  setBiomeTheme(BIOMES[realm]);
  ui.toast(`STAGE ${n} READY`, 'good');
  ui.showTitle(game.titleState());
};

ui.handlers.startRealm = (i) => {
  save.d.cosmosWorldId = 0;
  const newest = BIOMES[i] ? NEW_LEVEL_IDS.includes(BIOMES[i].id) : false;
  // The four newest picture levels open from the level list on any save, so
  // the newest content can be played before the long unlock trail reaches it.
  if (!save.isRealmUnlocked(i) && !newest) {
    const open = save.d.unlockedRealms || [0];
    const next = (open[open.length - 1] || 0) + 1;
    const price = realmUnlockPrice(Math.min(i, next));
    ui.toast(i > next ? 'UNLOCK THE LEVELS BEFORE IT FIRST' : `OPEN LEVEL ${next + 1} WITH ${price.amount} GEMS`, 'bad');
    return;
  }
  save.d.startRealm = i;
  save.persist();
  // The whole title takes the level's colours the moment you pick it: sky,
  // panels, menu and the PLAY button all match the realm you chose.
  setBiomeTheme(BIOMES[i]);
  ui.toast('PORTAL ALIGNED', 'good');
  ui.showTitle(game.titleState());
};

ui.handlers.shopBuy = (id) => {
  if (id === 'booster') {
    const res = save.openBooster();
    if (!res) {
      ui.toast('NO STAR BOOSTERS · FIND SOME IN A RUN', 'bad');
      return;
    }
    audio.init();
    audio.play('coin', { rate: 1.3, gain: 1 });
    ui.toast(`BOOSTER · ${res.name.toUpperCase()}`, 'good');
    ui.refreshWallet(save.d);
    ui.showTitle(game.titleState());
    return;
  }
  const table = {
    key: ['keys', 1, 450, 'coins', 'REVIVE KEY'],
    key5: ['keys', 5, 1900, 'coins', '5 REVIVE KEYS'],
    keygems: ['keys', 1, 20, 'blossoms', 'REVIVE KEY'],
    gems: ['blossoms', 10, 2500, 'coins', '10 SPIRIT GEMS'],
    crystals: ['crystals', 3, 1800, 'coins', '3 COSMIC CRYSTALS'],
    shards: ['shards', 5, 1200, 'coins', '5 HOLLOW SHARDS'],
  };
  const entry = table[id];
  if (!entry) return;
  const [gain, amount, cost, currency, label] = entry;
  if (!save.exchange(gain, amount, cost, currency)) {
    ui.toast(currency === 'blossoms' ? 'NEED MORE GEMS' : 'NEED MORE STARS', 'bad');
    return;
  }
  audio.init();
  audio.play('coin', { rate: 1.2, gain: 1 });
  ui.toast(`${label} · BOUGHT`, 'good');
  ui.refreshWallet(save.d);
  ui.showTitle(game.titleState());
};

ui.handlers.unlockRealm = (i) => {
  if (save.isRealmUnlocked(i)) return;
  if (!save.unlockRealm(i)) {
    const furthestUnlocked = save.d.unlockedRealms[save.d.unlockedRealms.length - 1] || 0;
    const price = realmUnlockPrice(i);
    const currency = price.currency === 'blossoms' ? 'GEMS' : 'STARS';
    ui.toast(
      i > furthestUnlocked + 1
        ? 'UNLOCK THE PREVIOUS LEVEL FIRST'
        : `NEED ${price.amount} ${currency}`,
      'bad'
    );
    return;
  }
  ui.refreshWallet(save.d);
  ui.toast('LEVEL UNLOCKED · ' + BIOMES[i].name.toUpperCase(), 'good');
};

ui.handlers.memoryAnswer = (result) => {
  if (result.correct) {
    save.grant({ coins: 150 });
    ui.refreshWallet(save.d);
    ui.toast('REMEMBERED · +150 STARS', 'good');
  } else {
    ui.toast('WRONG PUFFLE · TRY AGAIN', 'bad');
  }
  if (!result.done) return;
  if (result.score >= 2) {
    const unlocked = save.unlockNextFree();
    ui.refreshWallet(save.d);
    if (unlocked !== null) {
      ui.toast('MEMORY GAME WON · LEVEL ' + (unlocked + 1) + ' OPENED', 'good');
    } else {
      save.grant({ coins: 1000, blossoms: 10 });
      ui.refreshWallet(save.d);
      ui.toast('EVERY LEVEL IS OPEN · +1000 STARS +10 GEMS', 'good');
    }
    ui.showTitle(game.titleState());
  } else {
    ui.toast('MEMORY MISSED · NEED 2 OF 3', 'bad');
  }
};

// The pastel look every level can wear. 'auto' keeps the four plan stages on
// their own look and gives the rest the Pastel Cloudway look.
ui.handlers.pastelLook = (id) => {
  if (!['auto', 'pastel', 'berry', 'cosmos', 'sugar'].includes(id)) return;
  // A picked look is the same on every level, so no level is a plan stage
  // while it is on. 'auto' gives the plan stages their own look back.
  activeStage = null;
  save.d.pastelLook = id;
  save.persist();
  world.setPastelLook(id);
  setBiomeTheme(BIOMES[Math.min(save.d.startRealm || 0, BIOMES.length - 1)]);
  game.resetRun();
  ui.showTitle(game.titleState());
  ui.toast(id === 'auto' ? 'STAGE LOOKS ON' : `PASTEL LOOK · ${pastelLook(id)?.name.toUpperCase()}`, 'good');
};

ui.handlers.courseMode = (mode) => {
  if (!['biomes', 'rolling'].includes(mode)) return;
  save.d.courseMode = mode;
  save.d.courseModeVersion = 1;
  save.persist();
  game.resetRun();
  ui.showTitle(game.titleState());
  ui.toast(mode === 'rolling' ? 'ROLLING RUSH COURSE SELECTED' : 'BIOME RUN SELECTED', 'good');
};

ui.handlers.rushMode = () => {
  const on = save.setRushMode(!save.d.rushMode);
  audio.init();
  ui.toast(on ? '⚡ SPEED RUSH ON · FASTER RUN, 1.5X SCORE' : 'SPEED RUSH OFF', 'good');
};

ui.handlers.luckyDrop = async () => {
  audio.init();
  const result = save.claimLuckyDrop();
  if (!result || result.kind === 'cooldown') {
    ui.toast('🍀 LUCKY DROP DONE · BACK TOMORROW', 'bad');
    ui.openPlinko();
    return;
  }
  audio.play('coin', 1.3, 1);
  if (result.kind === 'variant') {
    ui.toast(result.isNew ? `🍀 LUCKY DROP · NEW VARIANT · ${result.name.toUpperCase()}!` : `🍀 LUCKY DROP · ${result.name.toUpperCase()} AGAIN · +250 STARS`, 'good');
  } else if (result.kind === 'trail') {
    const trail = getTrail(result.id);
    ui.toast(result.isNew ? `🍀 LUCKY DROP · NEW TRAIL · ${trail.name.toUpperCase()}!` : `🍀 LUCKY DROP · ${trail.name.toUpperCase()} AGAIN · +200 STARS`, 'good');
  } else if (result.kind === 'keys') {
    ui.toast('🍀 LUCKY DROP · REVIVE KEY', 'good');
  } else if (result.kind === 'crystals') {
    ui.toast(`🍀 LUCKY DROP · +${result.amount} COSMIC CRYSTALS`, 'good');
  } else if (result.kind === 'blossoms') {
    ui.toast(`🍀 LUCKY DROP · +${result.amount} GEMS`, 'good');
  } else {
    ui.toast(`🍀 LUCKY DROP · +${result.amount} STARS`, 'good');
  }
  ui.refreshWallet(save.d);
  const prizeText = result.kind === 'variant'
    ? (result.isNew ? `New Puffle variant: ${result.name}!` : `${result.name} again · +250 stars`)
    : result.kind === 'trail'
      ? (result.isNew ? `New trail: ${getTrail(result.id).name}!` : `${getTrail(result.id).name} again · +200 stars`)
      : result.kind === 'keys' ? 'A revive key!'
      : result.kind === 'crystals' ? `+${result.amount} cosmic crystals!`
      : result.kind === 'blossoms' ? `+${result.amount} gems!`
      : `+${result.amount} stars!`;
  await ui.rideLuckyElevator(`🍀 ${prizeText}${result.streak > 1 ? ` · ${result.streak}-day streak` : ''}`);
  ui.openPlinko();
};

ui.handlers.featured = (id) => {
  const item = getSpecies(id);
  if (save.owns('species', id)) {
    save.select('species', id);
  } else if (save.buy('species', item)) {
    audio.init();
    audio.play('coin', 1.15, 1);
    ui.toast(`${item.name.toUpperCase()} EQUIPPED`, 'good');
  } else {
    ui.detail = id;
    ui.openPanel('characters');
    return;
  }
  ui.featuredSpecies = item;
  // A selected model skin is worn by every Puffle.
  game.setSpecies(id, skinWearer(id, save));
  game.buildPets();
  ui.refreshWallet(save.d);
  ui.showTitle(game.titleState());
};

// Save a skin or body colour for one custom 3D character and show it right away.
ui.handlers.customize = (id, patch = {}) => {
  const item = getSpecies(id);
  if (!item?.model) return;
  const looks = { ...(save.d.looks || {}) };
  const look = { ...(looks[id] || {}) };
  if (patch && Object.prototype.hasOwnProperty.call(patch, 'skin')) {
    const skinId = String(patch.skin || '');
    look.skin = skinId && getSpecies(skinId) ? skinId : '';
  }
  if (patch && Object.prototype.hasOwnProperty.call(patch, 'color')) {
    const value = String(patch.color || '').toLowerCase();
    look.color = /^#[0-9a-f]{6}$/i.test(value) ? value : '';
  }
  looks[id] = look;
  save.d.looks = looks;
  save.persist();
  ui.featuredSpecies = item;
  if (save.owns('species', id)) {
    save.select('species', id);
    game.setSpecies(id, skinWearer(id, save), true);
    game.buildPets();
    ui.showTitle(game.titleState());
  }
  ui.toast(`${item.name.toUpperCase()} LOOK SAVED`, 'good');
};

ui.handlers.customPuffleEquip = (id) => {
  const item = getSpecies(id);
  if (!item?.custom || !save.owns('species', id)) return;
  save.select('species', id);
  ui.featuredSpecies = item;
  game.setSpecies(id, skinWearer(id, save));
  game.buildPets();
  ui.showTitle(game.titleState());
  ui.toast(`${item.name.toUpperCase()} EQUIPPED`, 'good');
};

ui.handlers.customPuffleImage = async (file, name) => {
  const status = ui.el.panelBody.querySelector('[data-custom-status]');
  if (!file) return;
  try {
    const item = await createCustomPuffle(file, name);
    if (!save.d.species.includes(item.id)) save.d.species.push(item.id);
    save.d.customPuffles = [...(save.d.customPuffles || []).filter((p) => p.id !== item.id), { id: item.id, name: item.name }];
    save.select('species', item.id);
    ui.featuredSpecies = item;
    game.setSpecies(item.id, skinWearer(item.id, save));
    game.buildPets();
    ui.refreshWallet(save.d);
    ui.renderPanel();
    ui.showTitle(game.titleState());
    ui.toast(`${item.name.toUpperCase()} READY TO PLAY`, 'good');
  } catch (error) {
    if (status) status.textContent = error.message || 'Could not create this Puffle.';
    ui.toast(error.message || 'COULD NOT CREATE PUFFLE', 'bad');
  }
};

// Look settings, reachable from STYLE on the title bar.
applyUiLook(save.d.uiTheme, save.d.uiFont, activeBiome);

ui.handlers.uiTheme = (id) => {
  save.d.uiTheme = id;
  save.persist();
  applyUiLook(save.d.uiTheme, save.d.uiFont, activeBiome);
  const name = UI_THEMES.find((t) => t.id === id)?.name;
  ui.toast('NEW COLOURS · ' + (name ? name.toUpperCase() : String(id).toUpperCase()), 'good');
};

// A body colour from the Style panel. An empty value goes back to each Puffle's own colours.
// With keep set, the colour is also saved as a colour skin that shows in the panel.
ui.handlers.bodyColor = (color, { keep = false, name = '' } = {}) => {
  const valid = typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color);
  const hex = valid ? color.toLowerCase() : '';
  save.d.bodyColor = hex;
  if (valid && keep && !BODY_COLORS.some((c) => c.id === hex)) {
    const kept = (save.d.colorSkins || []).filter((c) => c.color !== hex);
    kept.push({ color: hex, name: String(name || 'My colour').slice(0, 20) });
    save.d.colorSkins = kept;
  }
  save.persist();
  game.setSpecies(save.d.selectedSpecies, skinWearer(save.d.selectedSpecies, save));
  game.buildPets();
  ui.showTitle(game.titleState());
  const label = BODY_COLORS.find((c) => c.id === hex)?.name || (save.d.colorSkins || []).find((c) => c.color === hex)?.name;
  ui.toast(valid ? 'BODY COLOUR · ' + (label || 'CUSTOM').toUpperCase() : 'OWN COLOURS BACK', 'good');
};

// A colour skin taken from a picture the player chose.
ui.handlers.colorFromImage = async (file) => {
  try {
    const hex = await colorFromImage(file);
    ui.handlers.bodyColor(hex, { keep: true, name: 'From picture' });
    ui.renderPanel();
  } catch (error) {
    ui.toast(error.message || 'COULD NOT READ A COLOUR', 'bad');
  }
};

// The couple and their 3D home, shown in the Habitat panel.
ui.handlers.setCouple = (a, b) => {
  const paired = save.setCouple(a, b);
  if (paired) ui.toast('COUPLE PAIRED · THEY MOVE IN', 'good');
  return paired;
};
ui.handlers.clearCouple = () => {
  save.clearCouple();
  ui.toast('COUPLE PARTED');
};
ui.handlers.buyFurniture = (id) => {
  if (save.buyFurniture(id)) ui.toast('FURNITURE BOUGHT · PLACE IT IN THE ROOM', 'good');
  else ui.toast('NOT ENOUGH COINS');
};
ui.handlers.placeFurniture = (id, slot) => {
  if (save.placeFurniture(id, slot)) ui.toast('FURNITURE PLACED', 'good');
};
ui.handlers.clearFurniture = (slot) => {
  save.clearFurniture(slot);
};
ui.handlers.mountHome = (container, { puffles, villagers, level, view, furniture }) => {
  mountHome(container, { puffles, villagers, level, view, furniture, modelFor: (species) => ui.handlers.modelFor?.(species) });
};

ui.handlers.uiFont = (id) => {
  save.d.uiFont = id;
  save.persist();
  applyUiLook(save.d.uiTheme, save.d.uiFont, activeBiome);
  ui.toast('NEW FONT · ' + String(id).toUpperCase(), 'good');
};

ui.handlers.gift = () => {
  const reward = save.claimGift();
  if (!reward) return;
  audio.init();
  audio.play('coin', 1.15, 1);
  const joined = reward.puffleName ? ` + ${reward.puffleName.toUpperCase()} JOINED` : '';
  ui.toast(
    `DAY ${reward.streak} STREAK · ${reward.coins} COINS + ${reward.blossoms} GEMS + ${reward.crystals} CRYSTALS + ${reward.keys} KEY + ${reward.egg.toUpperCase()} EGG${joined}`,
    'good'
  );
  ui.refreshWallet(save.d);
  ui.showTitle(game.titleState());
};

ui.handlers.season = () => {
  const season = save.claimSeason();
  if (!season) return;
  audio.init();
  audio.play('coin', 1.15, 1);
  ui.toast(`${season.emoji} ${season.name.toUpperCase()} · ${season.reward.coins} COINS + ${season.reward.blossoms} BLOSSOMS + ${season.reward.keys} KEY`, 'good');
  ui.refreshWallet(save.d);
  ui.showTitle(game.titleState());
};

ui.handlers.tod = () => {
  const tod = save.cycleTimeOfDay();
  applyTimeOfDay(tod);
  audio.init();
  ui.toast(`TIME OF DAY · ${tod.toUpperCase()}`, 'good');
  ui.showTitle(game.titleState());
};

ui.handlers.control = (mode) => {
  const DOE = window.DeviceOrientationEvent;
  if (mode === 'tilt') {
    if (!DOE) {
      ui.toast('TILT NOT SUPPORTED HERE — USE DRAG', 'bad');
      return;
    }
    if (typeof DOE.requestPermission === 'function') {
      DOE.requestPermission()
        .then((res) => {
          if (res !== 'granted') {
            ui.toast('TILT BLOCKED — USE DRAG', 'bad');
            return;
          }
          save.setControl('tilt');
          applyControlMode('tilt');
          ui.renderPanel();
        })
        .catch(() => ui.toast('TILT BLOCKED — USE DRAG', 'bad'));
      return;
    }
  }
  save.setControl(mode);
  applyControlMode(mode);
  audio.init();
  ui.toast(`CONTROLS · ${mode.toUpperCase()}`, 'good');
};

ui.handlers.followSpeed = (value) => {
  game.setFollowSpeed(save.setFollowSpeed(value));
};

ui.handlers.plinko = async () => {
  audio.init();
  const result = save.freePlinkoDrop();
  if (!result || result.kind === 'cooldown') {
    ui.failPlinko();
    ui.toast(`FREE DROP IN ${result?.days ?? 1} DAY${result?.days === 1 ? '' : 'S'}`, 'bad');
    ui.openPlinko();
    return;
  }
  try {
    await ui.animatePlinko(result);
  } catch (error) {
    console.error('[plinko] Could not finish the reward animation.', error);
    ui.failPlinko();
    ui.toast('PLINKO ANIMATION FAILED', 'bad');
    return;
  }
  if (result.kind === 'realm') {
    ui.toast(`PLINKO · NEW LEVEL · ${result.name.toUpperCase()}`, 'good');
  } else if (result.kind === 'puffle') {
    const name = getSpecies(result.id)?.name || result.id;
    ui.toast(result.isNew ? `PLINKO · NEW! ${name.toUpperCase()}` : `PLINKO · +${result.duplicateCoins} STARS`, 'good');
  } else if (result.kind === 'egg') {
    ui.toast(`PLINKO · ${result.tier.toUpperCase()} EGG`, 'good');
  } else if (result.kind === 'keys') {
    ui.toast('PLINKO · REVIVE KEY', 'good');
  } else if (result.kind === 'crystals') {
    ui.toast(`PLINKO · +${result.amount} COSMIC CRYSTALS`, 'good');
  } else if (result.kind === 'blossoms') {
    ui.toast(`PLINKO · +${result.amount} GEMS`, 'good');
  } else {
    ui.toast(`PLINKO · +${result.amount} STARS`, 'good');
  }
  ui.refreshWallet(save.d);
};

ui.handlers.buy = (kind, id) => {
  if (kind === 'variant') {
    const variant = getVariant(id);
    if (!variant) return;
    if (!save.ownsVariant(id)) {
      if (!save.buyVariant(id)) {
        ui.toast(variant.currency === 'blossoms' ? 'NOT ENOUGH GEMS' : 'NOT ENOUGH STARS', 'bad');
        return;
      }
      audio.init();
      audio.play('coin', 1.25, 1);
      ui.toast(`${variant.name.toUpperCase()} VARIANT UNLOCKED`, 'good');
    }
    save.selectVariant(id);
    game.setSpecies(save.d.selectedSpecies, skinWearer(save.d.selectedSpecies, save), true);
    game.buildPets();
    ui.refreshWallet(save.d);
    ui.showTitle(game.titleState());
    ui.renderPanel();
    return;
  }
  if (kind === 'doorSkin') {
    if (id !== 'auto') {
      const skin = (ui.doorSkins || []).find((s) => s.id === id);
      if (skin && !save.ownsDoorSkin(id)) {
        if (!save.buyDoorSkin(skin)) {
          ui.toast('NOT ENOUGH GEMS', 'bad');
          return;
        }
        audio.init();
        audio.play('coin', 1.25, 1);
        ui.refreshWallet(save.d);
        ui.toast(`${skin.name.toUpperCase()} SKIN UNLOCKED`, 'good');
      }
    }
    save.setDoorSkin(id);
    world.setDoorSkin(id);
    ui.toast(id === 'auto' ? 'ONE SKIN PER LEVEL' : 'SKIN SET ON EVERY LEVEL', 'good');
    ui.renderPanel();
    return;
  }
  if (kind === 'floor') {
    const floor = getFloor(id);
    if (!save.owns('floor', id)) {
      if (!save.buy('floor', floor)) {
        ui.toast('NEED MORE BLOSSOMS', 'bad');
        return;
      }
      world.setFloorFilter((name) => save.floorOwned(name));
      audio.init();
      audio.play('coin', 1.25, 1);
      ui.toast(`${floor.name.toUpperCase()} FLOOR UNLOCKED`, 'good');
      ui.refreshWallet(save.d);
      ui.showTitle(game.titleState());
      ui.renderPanel();
    }
    return;
  }
  const item = kind === 'species' ? getSpecies(id) : kind === 'trail' ? getTrail(id) : getBoard(id);
  const owned = save.owns(kind, id);

  if (!owned) {
    if (!save.buy(kind, item)) {
      // Fur skins cost gems, so say which purse is short.
      ui.toast(kind === 'species' && item?.currency === 'blossoms' ? 'NOT ENOUGH GEMS' : 'NOT ENOUGH PETALS', 'bad');
      return;
    }
    audio.init();
    audio.play('coin', 1.25, 1);
    ui.toast(`${item.name.toUpperCase()} UNLOCKED`, 'good');
    // A bought Puffle, trail or board is worn at once, like the pickers show.
    save.select(kind, id);
  } else {
    save.select(kind, id);
  }

  if (kind === 'species') {
    game.setSpecies(id, skinWearer(id, save));
    game.buildPets();
    ui.featuredSpecies = item;
  }
  if (kind === 'board') game.mountBoard();

  ui.refreshWallet(save.d);
  ui.showTitle(game.titleState());
  ui.renderPanel();
};

/* Runner controls: the Puffle follows your finger (or the mouse), while swipes
   still jump (up), slide (down) and nudge a lane (left / right). */
const pointerNx = (clientX) => {
  const rect = canvas.getBoundingClientRect();
  return rect.width ? ((clientX - rect.left) / rect.width) * 2 - 1 : 0;
};
const dragMode = () => (save.d.controlMode || 'drag') === 'drag';

const pointerSession = { touchStart: null, activePointer: null, lastTapT: 0 };
// A second tap within this window is a dash.
const DOUBLE_TAP_MS = 320;

const spawnRipple = (clientX, clientY) => {
  const ripple = document.createElement('div');
  ripple.className = 'touch-ripple';
  ripple.style.left = `${clientX}px`;
  ripple.style.top = `${clientY}px`;
  document.body.appendChild(ripple);
  window.setTimeout(() => ripple.remove(), 640);
};

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (game.state !== 'playing') return;
  audio.init();
  // One steering finger at a time; extra fingers never break the controls.
  if (pointerSession.activePointer !== null) return;
  pointerSession.activePointer = e.pointerId;
  pointerSession.touchStart = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    t: performance.now(),
    moved: false,
    flicked: false,
    travel: 0,
  };
  if (dragMode()) game.followTo(pointerNx(e.clientX));
  spawnRipple(e.clientX, e.clientY);
  game.setJumpHeld(true);
  try {
    canvas.setPointerCapture?.(e.pointerId);
  } catch {
    /* the pointer may already be gone; following still works */
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (game.state !== 'playing' || !dragMode()) return;
  if (e.pointerType === 'mouse') {
    game.followTo(pointerNx(e.clientX));
    return;
  }
  if (!pointerSession.touchStart || e.pointerId !== pointerSession.touchStart.id) return;
  const dx = e.clientX - pointerSession.touchStart.x;
  const dy = e.clientY - pointerSession.touchStart.y;
  pointerSession.touchStart.travel = Math.max(pointerSession.touchStart.travel, Math.hypot(dx, dy));
  // A quick sideways flick still snaps a whole lane, like a classic swipe.
  if (
    !pointerSession.touchStart.flicked &&
    Math.abs(dx) > 34 &&
    Math.abs(dx) > Math.abs(dy) * 1.4 &&
    Math.abs(dx) / Math.max(1, performance.now() - pointerSession.touchStart.t) > 0.55
  ) {
    pointerSession.touchStart.flicked = true;
    game.changeLane(Math.sign(dx));
    game.followTo(game.player.lane);
    return;
  }
  game.followTo(pointerNx(e.clientX));
  if (pointerSession.touchStart.moved) return;
  // Vertical flick jumps or slides; sideways steering is the finger itself.
  if (Math.abs(dy) > 30 && Math.abs(dy) > Math.abs(dx)) {
    pointerSession.touchStart.moved = true;
    game.swipe(0, dy > 0 ? 1 : -1);
  }
});
const finishPointer = (e) => {
  if (!pointerSession.touchStart || !isActivePointer(pointerSession, e.pointerId)) return;
  game.setJumpHeld(false);
  const dx = e.clientX - pointerSession.touchStart.x;
  const dy = e.clientY - pointerSession.touchStart.y;
  const travel = Math.max(pointerSession.touchStart.travel || 0, Math.hypot(dx, dy));
  const tap = !pointerSession.touchStart.moved && travel < 12 && performance.now() - pointerSession.touchStart.t < 280;
  const already = pointerSession.touchStart.moved;
  const id = pointerSession.touchStart.id;
  pointerSession.touchStart = null;
  if (pointerSession.activePointer === id) pointerSession.activePointer = null;
  game.releaseFollow();
  if (game.state !== 'playing' || already) return;
  if (tap) {
    const now = performance.now();
    if (now - pointerSession.lastTapT < DOUBLE_TAP_MS) {
      pointerSession.lastTapT = 0;
      game.startMove('dash');
    } else {
      pointerSession.lastTapT = now;
      game.tapAction();
    }
  }
  // The swipe already fired on pointermove; firing it again on release would
  // jump or roll a second time, so a moved finger never repeats here.
};
canvas.addEventListener('pointerup', finishPointer);
canvas.addEventListener('pointercancel', (e) => {
  if (pointerSession.activePointer !== null && e.pointerId !== pointerSession.activePointer) return;
  game.setJumpHeld(false);
  game.releaseFollow();
  pointerSession.touchStart = null;
  pointerSession.activePointer = null;
});

window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.fov = lensFor(aspect);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, renderPixelRatioCap));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// The course is portrait-only. The Android activity locks itself upright; this
// is the web-side belt-and-braces attempt for WebViews that allow it.
function lockPortrait() {
  const orientation = window.screen?.orientation;
  if (!orientation || typeof orientation.lock !== 'function') return;
  if (window.matchMedia('(orientation: portrait)').matches) return;
  orientation.lock('portrait').catch(() => {});
}
lockPortrait();
window.addEventListener('orientationchange', lockPortrait);
canvas.addEventListener('pointerdown', lockPortrait, { once: true });

/* ── loop ─────────────────────────────────────────────────────── */

function frame(timestamp) {
  requestAnimationFrame(frame);
  // A test picture can freeze the game view (`overlay.freeze`), e.g. for a
  // sheet of every Puffle. Nothing in the game sets it.
  if (document.hidden) {
    frame.last = 0;
    return;
  }
  if (overlay.freeze) return;
  // Own clock: events run between animation frames in most browsers, so a
  // THREE.Timer would read a zero delta and leave the game standing still.
  const now = (timestamp || performance.now()) / 1000;
  const last = frame.last || now;
  frame.last = now;
  let remaining = Math.min(Math.max(0, now - last), 0.25);
  while (remaining > 0) {
    const step = Math.min(remaining, 1 / 60);
    game.update(step);
    remaining -= step;
  }

  // Keep simulation updates above at 60 Hz, but skip expensive scene/render
  // preparation on constrained phones to reduce GPU work and battery use.
  if (renderFrameIntervalMs > 0 && timestamp - (frame.lastRender || 0) < renderFrameIntervalMs) return;
  frame.lastRender = timestamp;

  applyWeatherLook();
  trimWorldFrustum();
  // Screenshot hook for tests only: `window.__prShot()` copies the next frame.
  if (window.__prArmed) {
    window.__prArmed = false;
    const shot = document.createElement('canvas');
    shot.width = canvas.width;
    shot.height = canvas.height;
    shot.getContext('2d').drawImage(canvas, 0, 0);
    window.__prShotUrl = shot.toDataURL('image/png');
  }
  sky.position.copy(camera.position);
  if (skyArt.visible) skyArt.rotation.y = camera.rotation.y;

  const p = game.player;
  sun.position.set(p.x + 8, p.y + 16, p.z + 10);
  sun.target.position.set(p.x, p.y, p.z - 6);
  sun.target.updateMatrixWorld();

  if (graphicsLost && game.puffle) {
    const species = skinWearer(game.save.d.selectedSpecies, game.save);
    if (characterFallback.dataset.species !== species.id) {
      characterFallback.querySelector('.pf-slot').innerHTML = avatarMarkup(species);
      characterFallback.dataset.species = species.id;
    }
    camera.updateMatrixWorld();
    const characterScreen = game.puffle.pivot
      .getWorldPosition(new THREE.Vector3())
      .add(new THREE.Vector3(0, 0.55, 0))
      .project(camera);
    const x = THREE.MathUtils.clamp((characterScreen.x + 1) * 50, 8, 92);
    const y = THREE.MathUtils.clamp((1 - characterScreen.y) * 50, 18, 82);
    characterFallback.style.setProperty('--character-x', `${x}%`);
    characterFallback.style.setProperty('--character-y', `${y}%`);
  }

  renderer.render(scene, camera);
}

// A test picture can replace the game view (`overlay.view`), e.g. for a sheet of
// every Puffle. Nothing in the game sets it, and `overlay` must exist before the
// loop first runs.
const overlay = { view: null, camera: null, freeze: false };

// handy for poking at a run from the console
window.__sprite = {
  showOverlay: (view, cam) => {
    overlay.view = view;
    overlay.camera = cam;
    overlay.freeze = !!view;
    if (view) renderer.render(view, cam);
  },
  game, world, save, ui, camera, sky, scene, hemisphere, ambient, sun, THREE,
  getSpecies: (id) => getSpecies(id),
  buildPuffle: (species) => buildPuffle(species),
  // Test pictures: switch the graphics mode without touching the save.
  setGraphicsMode: (mode) => applyGraphicsMode(mode),
  // The full lists, for tools and test pictures.
  universe: { TYPES, RARITY_KEYS, SHINIES, SPECIALS, ORB_PACK },
  // Which sky this level rolled ('realm' for the realm's own painted sky).
  skyId: () => (altSkyLook ? altSkyLook.id : 'realm'),
  // Preview one of the neon event skies (-1 or null for the realm sky).
  forceSky: (index) => {
    const look = index == null || index < 0 ? null : altSkies[index];
    if (!look) {
      setBiomeTheme(activeBiome);
      return null;
    }
    altSkyLook = look;
    paintSkyTexture(look.tex);
    sky.material.map = look.tex;
    sky.material.needsUpdate = true;
    hemisphere.color.set(look.sun);
    ambient.color.set(look.sun).lerp(new THREE.Color(0xffffff), 0.62);
    applyTimeOfDay(save.d.timeOfDay || 'day');
    return look.id;
  },
};

requestAnimationFrame(frame);
// Build the hidden team pets after the title shows, not during boot.
setTimeout(() => {
  if (!game.pets) game.buildPets();
}, 1200);

// Title menu shortcuts: Plinko from the menu row, and the Quit confirm.
document.querySelector('[data-plinko-open]')?.addEventListener('click', () => {
  document.getElementById('btnPlinko')?.click();
});
const titleQuit = document.getElementById('titleQuit');
document.getElementById('btnTitleQuit')?.addEventListener('click', () => titleQuit?.classList.remove('hidden'));
document.getElementById('btnTitleQuitNo')?.addEventListener('click', () => titleQuit?.classList.add('hidden'));
document.getElementById('btnTitleQuitYes')?.addEventListener('click', async () => {
  titleQuit?.classList.add('hidden');
  // In the Android app this exits the activity; in a browser tab only the browser can close it.
  if (Capacitor.isNativePlatform()) {
    try {
      await App.exitApp();
      return;
    } catch (err) {
      console.warn('exitApp failed', err);
    }
  }
  window.close();
});
