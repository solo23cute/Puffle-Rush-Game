import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FURNITURE_SLOTS } from './furniture.js';

/**
 * The Puffle home, drawn in 3D inside the Habitat panel. There is a cosy inside
 * (a wood-floored room with a stone fireplace, a pink sofa where the couple
 * sit, string lights and a flower rug) and an outside (a cottage with a pink
 * roof, flowers, a path, a fence and a blossom tree). The room can be turned
 * with a drag. Only one home is live at a time.
 */

const WALLS = ['#f6e3c8', '#e4f2ff', '#e6f7e2', '#fff1d6', '#efe4ff', '#ffe2d8'];
const LIGHTS = ['#ffd27a', '#ff9fc4', '#9fe3ff', '#c8ffb0'];
const FLOWER_COLOURS = ['#ffb3cf', '#ff8fb8', '#ffd6e8', '#ffe27a', '#c9e8ff'];

let current = null;
const materials = new Map();

function mat(color, extra = {}) {
  const keyOf = (value) => (value && value.isTexture ? value.uuid : JSON.stringify(value));
  const key = color + Object.entries(extra).map(([k, v]) => k + keyOf(v)).join('|');
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...extra }));
  }
  return materials.get(key);
}

const put = (scene, geometry, color, x, y, z, extra = {}) => {
  const mesh = new THREE.Mesh(geometry, mat(color, extra));
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
};
const boxAt = (scene, w, h, d, color, x, y, z, extra) => put(scene, new THREE.BoxGeometry(w, h, d), color, x, y, z, extra);
const ballAt = (scene, r, color, x, y, z, extra) => put(scene, new THREE.SphereGeometry(r, 14, 10), color, x, y, z, extra);
const cylAt = (scene, rt, rb, h, color, x, y, z, extra, open = false) =>
  put(scene, new THREE.CylinderGeometry(rt, rb, h, 28, 1, open), color, x, y, z, extra);
const planeAt = (scene, w, h, color, x, y, z, ry = 0, extra) => {
  const mesh = put(scene, new THREE.PlaneGeometry(w, h), color, x, y, z, { side: THREE.DoubleSide, ...extra });
  mesh.rotation.y = ry;
  return mesh;
};

function woodTexture(ctx) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  for (let y = 0; y < 256; y += 32) {
    g.fillStyle = (y / 32) % 2 ? '#c98a52' : '#d39a5f';
    g.fillRect(0, y, 256, 32);
    g.fillStyle = '#8a5a34';
    g.fillRect(0, y, 256, 2);
    g.fillRect((y * 37) % 256, y, 2, 32);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  ctx.textures.push(texture);
  return texture;
}

/** A seeded random number source, so every home looks the same each time. */
function seeded(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

/** Make a repeating texture from a drawing function on a small canvas. */
function paintTexture(ctx, draw, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  ctx.textures.push(texture);
  return texture;
}

/** Cream plaster with soft blotches and speckles, like the painted walls. */
function plasterTexture(ctx, repeatX = 1, repeatY = 1) {
  return paintTexture(ctx, (g) => {
    const rnd = seeded(11);
    g.fillStyle = '#f7f1e6';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) {
      const x = rnd() * 256;
      const y = rnd() * 256;
      const r = 20 + rnd() * 40;
      const blotch = g.createRadialGradient(x, y, 0, x, y, r);
      blotch.addColorStop(0, 'rgba(206,170,128,0.16)');
      blotch.addColorStop(1, 'rgba(206,170,128,0)');
      g.fillStyle = blotch;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(120,92,64,0.16)' : 'rgba(255,255,255,0.5)';
      g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
    }
  }, repeatX, repeatY);
}

/** Grey stone blocks in courses, for the fireplace. */
function stoneTexture(ctx) {
  return paintTexture(ctx, (g) => {
    const rnd = seeded(29);
    const shades = ['#a79f96', '#bdb5aa', '#988f85', '#c7bfb3', '#b0a79b'];
    g.fillStyle = '#7d766d';
    g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) {
      let x = -rnd() * 40;
      while (x < 256) {
        const width = 42 + rnd() * 26;
        g.fillStyle = shades[Math.floor(rnd() * shades.length)];
        g.beginPath();
        g.roundRect(x + 2, row * 32 + 2, width - 4, 28, 6);
        g.fill();
        x += width;
      }
    }
  }, 1.5, 1.2);
}

/** Vertical wood panelling for the lower walls. */
function panellingTexture(ctx) {
  return paintTexture(ctx, (g) => {
    const rnd = seeded(5);
    g.fillStyle = '#e6c9a2';
    g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 32) {
      g.fillStyle = (x / 32) % 2 ? '#c99a66' : '#d8ad7c';
      g.fillRect(x, 0, 32, 256);
      g.fillStyle = '#9a6d43';
      g.fillRect(x, 0, 2, 256);
      for (let k = 0; k < 6; k++) {
        g.fillStyle = 'rgba(120,80,45,0.25)';
        g.fillRect(x + 4 + rnd() * 24, 0, 1, 256);
      }
    }
  }, 2, 1);
}

/** Rough bark ridges, for the hollow tree. */
function barkTexture(ctx, repeatX = 1, repeatY = 1) {
  return paintTexture(ctx, (g) => {
    const rnd = seeded(41);
    g.fillStyle = '#9b6b43';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 26; i++) {
      const x = rnd() * 256;
      g.strokeStyle = rnd() > 0.5 ? 'rgba(82,50,26,0.55)' : 'rgba(196,146,96,0.5)';
      g.lineWidth = 2 + rnd() * 5;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= 256; y += 32) g.lineTo(x + (rnd() - 0.5) * 16, y);
      g.stroke();
    }
    for (let i = 0; i < 60; i++) {
      g.fillStyle = 'rgba(70,42,22,0.25)';
      g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 3, 8 + rnd() * 18);
    }
  }, repeatX, repeatY);
}

/** A small storybook cottage for the hollow village. */
function villageCottage(scene, { x, z, ry = 0, wall = '#fff3e6', roof = '#ff9fc4', scale = 1 }) {
  const g = new THREE.Group();
  boxAt(g, 1.5, 1.0, 1.25, wall, 0, 0.5, 0);
  const roofMesh = put(g, new THREE.ConeGeometry(1.25, 0.95, 4), roof, 0, 1.45, 0);
  roofMesh.rotation.y = Math.PI / 4;
  boxAt(g, 0.42, 0.68, 0.06, '#8a5a34', 0, 0.34, 0.64);
  for (const wx of [-0.45, 0.45]) {
    boxAt(g, 0.3, 0.3, 0.06, '#ffd27a', wx, 0.62, 0.64, { emissive: '#ffcf6e', emissiveIntensity: 0.45 });
    boxAt(g, 0.38, 0.05, 0.1, '#8a5a34', wx, 0.44, 0.68);
  }
  boxAt(g, 0.22, 0.55, 0.22, '#a39c93', 0.42, 1.45, -0.25);
  ballAt(g, 0.1, '#ffb3cf', 0.42, 1.8, -0.25);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.scale.setScalar(scale);
  scene.add(g);
}

/** Stand a model on the floor and scale it to a fixed height. */
function fitOnFloor(model, height) {
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  const longest = Math.max(size.x, size.y, size.z) || 1;
  model.scale.multiplyScalar(height / longest);
  const box = new THREE.Box3().setFromObject(model);
  const centre = box.getCenter(new THREE.Vector3());
  model.position.x -= centre.x;
  model.position.z -= centre.z;
  model.position.y -= box.min.y;
  return model;
}

/** Put the two Puffles of the couple at the given spots, bobbing gently. */
function placeCouple(ctx, { puffles, modelFor, spots }) {
  puffles.slice(0, spots.length).forEach((species, index) => {
    const model = modelFor(species);
    if (!model) return;
    const spot = spots[index];
    const group = new THREE.Group();
    group.add(fitOnFloor(model.clone(true), spot.height));
    group.position.set(spot.x, spot.y, spot.z);
    group.rotation.y = spot.ry;
    ctx.scene.add(group);
    ctx.animators.push((t) => {
      group.position.y = spot.y + Math.sin(t * 2 + index * 1.7) * 0.03;
    });
  });
}

/** One piece of furniture, built around the origin and then moved to its spot. */
function buildFurniture(scene, id) {
  switch (id) {
    case 'armchair':
      boxAt(scene, 0.8, 0.35, 0.8, '#ffb3d1', 0, 0.3, 0);
      boxAt(scene, 0.8, 0.6, 0.2, '#ffb3d1', 0, 0.6, -0.3);
      boxAt(scene, 0.16, 0.5, 0.8, '#ff9fc4', -0.36, 0.45, 0);
      boxAt(scene, 0.16, 0.5, 0.8, '#ff9fc4', 0.36, 0.45, 0);
      break;
    case 'bookcase':
      boxAt(scene, 0.9, 1.8, 0.35, '#a96f3e', 0, 0.9, 0);
      for (let k = 0; k < 4; k++) {
        boxAt(scene, 0.8, 0.05, 0.3, '#c98a52', 0, 0.25 + k * 0.45, 0.02);
        for (let j = 0; j < 4; j++) boxAt(scene, 0.09, 0.3, 0.16, LIGHTS[(j + k) % LIGHTS.length], -0.3 + j * 0.2, 0.42 + k * 0.45, 0.1);
      }
      break;
    case 'bed':
      boxAt(scene, 1.2, 0.3, 1.8, '#c98a52', 0, 0.15, 0);
      boxAt(scene, 1.1, 0.2, 1.7, '#ffd6e8', 0, 0.4, 0);
      boxAt(scene, 1.12, 0.1, 1.0, '#ffb3cf', 0, 0.5, 0.3);
      boxAt(scene, 0.5, 0.15, 0.3, '#ffffff', -0.25, 0.55, -0.6);
      boxAt(scene, 0.5, 0.15, 0.3, '#ffffff', 0.25, 0.55, -0.6);
      break;
    case 'tea_table':
      cylAt(scene, 0.5, 0.5, 0.08, '#9a6a3f', 0, 0.75, 0);
      cylAt(scene, 0.06, 0.06, 0.7, '#7a4f2e', 0, 0.35, 0);
      for (let k = 0; k < 3; k++) ballAt(scene, 0.07, '#ffffff', Math.cos(k * 2.1) * 0.28, 0.82, Math.sin(k * 2.1) * 0.28);
      break;
    case 'plant':
      cylAt(scene, 0.25, 0.2, 0.4, '#d98a5a', 0, 0.2, 0);
      for (let k = 0; k < 3; k++) ballAt(scene, 0.3, '#6fbf6a', Math.cos(k * 2.1) * 0.15, 0.7 + (k % 2) * 0.1, Math.sin(k * 2.1) * 0.15);
      break;
    case 'lantern':
      cylAt(scene, 0.03, 0.03, 1.6, '#8a5a34', 0, 0.8, 0);
      ballAt(scene, 0.25, '#ffd98a', 0, 1.7, 0, { emissive: '#ffd98a', emissiveIntensity: 0.9 });
      break;
    case 'rug':
      cylAt(scene, 0.9, 0.9, 0.02, '#ffd6ea', 0, 0.01, 0);
      cylAt(scene, 0.4, 0.4, 0.02, '#fff3d9', 0, 0.02, 0);
      break;
    default:
      break;
  }
}

function buildInside(ctx, { puffles, modelFor, level, furniture = [] }) {
  const { scene } = ctx;
  // The level colour is only a light tint on the plaster, so the walls stay cream.
  const wall = new THREE.Color(WALLS[Math.min(level, WALLS.length - 1)]).lerp(new THREE.Color('#ffffff'), 0.55).getHexString();
  scene.background = new THREE.Color('#f7e4d0');

  // Floor, walls and ceiling beams.
  const floorTexture = woodTexture(ctx);
  floorTexture.repeat.set(3, 2.6);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 5.4), new THREE.MeshStandardMaterial({ map: floorTexture, roughness: 0.8 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -0.2);
  scene.add(floor);
  planeAt(scene, 6.2, 3.4, wall, 0, 1.7, -2.5, 0, { map: plasterTexture(ctx, 2.5, 1.3) });
  planeAt(scene, 5.4, 3.4, wall, -3.1, 1.7, -0.2, Math.PI / 2, { map: plasterTexture(ctx, 2, 1.3) });
  planeAt(scene, 5.4, 3.4, wall, 3.1, 1.7, -0.2, -Math.PI / 2, { map: plasterTexture(ctx, 2, 1.3) });
  const panels = panellingTexture(ctx);
  put(scene, new THREE.BoxGeometry(6.2, 0.9, 0.05), '#ffffff', 0, 0.45, -2.46, { map: panels });
  put(scene, new THREE.BoxGeometry(0.05, 0.9, 5.4), '#ffffff', -3.07, 0.45, -0.2, { map: panels });
  put(scene, new THREE.BoxGeometry(0.05, 0.9, 5.4), '#ffffff', 3.07, 0.45, -0.2, { map: panels });
  boxAt(scene, 6.2, 0.12, 0.06, '#c9986a', 0, 0.96, -2.44);
  for (let i = -2; i <= 2; i++) boxAt(scene, 0.18, 0.22, 5.4, '#8a5a34', i * 1.2, 3.2, -0.2);
  boxAt(scene, 6.2, 0.22, 0.18, '#8a5a34', 0, 3.2, -2.4);

  // The room sits inside a giant hollow tree: a thick bark rim at the open front
  // and gnarled roots at both sides.
  const bark = barkTexture(ctx, 2, 2);
  put(scene, new THREE.TorusGeometry(3.55, 0.42, 12, 48, Math.PI), '#ffffff', 0, 0.12, 2.55, { map: bark });
  for (const side of [-1, 1]) {
    const root = cylAt(scene, 0.42, 0.62, 3.4, '#ffffff', side * 3.35, 1.7, 2.5, { map: bark });
    root.rotation.z = side * 0.05;
    ballAt(scene, 0.5, '#7cc46a', side * 3.35, 3.5, 2.5);
    ballAt(scene, 0.3, '#ffb3cf', side * 3.1, 3.72, 2.42);
  }

  // Stone fireplace with a fire that flickers.
  put(scene, new THREE.BoxGeometry(1.9, 2.2, 0.6), '#ffffff', -1.0, 1.1, -2.2, { map: stoneTexture(ctx) });
  boxAt(scene, 2.2, 0.18, 0.8, '#8a5a34', -1.0, 2.3, -2.1);
  boxAt(scene, 0.95, 0.7, 0.1, '#2a1d18', -1.0, 0.55, -1.88);
  const flames = [-0.2, 0, 0.2].map((dx, i) => {
    const flame = put(scene, new THREE.ConeGeometry(0.14, 0.45, 12), '#ffb347', -1.0 + dx, 0.38, -1.85, {
      emissive: '#ff7a1a',
      emissiveIntensity: 1.2,
    });
    return { flame, phase: i };
  });
  ctx.animators.push((t) => {
    for (const { flame, phase } of flames) flame.scale.y = 0.8 + 0.35 * Math.sin(t * 12 + phase * 2);
  });
  const fireLight = new THREE.PointLight('#ffa552', 1.2, 4);
  fireLight.position.set(-1.0, 0.7, -1.4);
  scene.add(fireLight);
  const clockFace = cylAt(scene, 0.26, 0.26, 0.06, '#ffd1e6', -1.0, 2.85, -2.2, {}, false);
  clockFace.rotation.x = Math.PI / 2;
  boxAt(scene, 0.32, 0.32, 0.03, '#ffc2dd', -1.5, 2.45, -2.18);
  boxAt(scene, 0.32, 0.32, 0.03, '#ffc2dd', -0.5, 2.45, -2.18);

  // Window with curtains.
  boxAt(scene, 1.2, 1.5, 0.1, '#fbe9d8', 1.35, 1.8, -2.44);
  planeAt(scene, 0.95, 1.25, '#bfe9ff', 1.35, 1.8, -2.38, 0, { emissive: '#9fdcff', emissiveIntensity: 0.7 });
  boxAt(scene, 0.16, 1.5, 0.06, '#ffc2dd', 0.85, 1.8, -2.3);
  boxAt(scene, 0.16, 1.5, 0.06, '#ffc2dd', 1.85, 1.8, -2.3);

  // Kitchen cabinets with jars, and a bookcase.
  boxAt(scene, 1.0, 0.9, 0.6, '#b7d49a', -2.55, 0.45, -2.2);
  boxAt(scene, 1.1, 0.08, 0.66, '#f5efe6', -2.55, 0.94, -2.2);
  [-2.9, -2.7, -2.5, -2.3].forEach((x, i) => ballAt(scene, 0.07, FLOWER_COLOURS[i % 3], x, 1.04, -2.2));
  boxAt(scene, 0.9, 2.1, 0.42, '#a96f3e', 2.5, 1.05, -2.25);
  for (let k = 0; k < 4; k++) {
    boxAt(scene, 0.8, 0.06, 0.38, '#c98a52', 2.5, 0.25 + k * 0.5, -2.25);
    for (let j = 0; j < 3; j++) ballAt(scene, 0.08, LIGHTS[(k + j) % 4], 2.35 + j * 0.15, 0.4 + k * 0.5, -2.25);
  }

  // Pink sofa, cushions and a patchwork blanket.
  boxAt(scene, 2.0, 0.42, 0.85, '#f2a3c4', 0.3, 0.31, 0.7);
  boxAt(scene, 2.0, 0.75, 0.26, '#f2a3c4', 0.3, 0.8, 0.3);
  boxAt(scene, 0.26, 0.6, 0.85, '#f2a3c4', -0.7, 0.6, 0.7);
  boxAt(scene, 0.26, 0.6, 0.85, '#f2a3c4', 1.3, 0.6, 0.7);
  boxAt(scene, 0.8, 0.14, 0.7, '#ffd6e8', -0.2, 0.6, 0.78);
  boxAt(scene, 0.8, 0.14, 0.7, '#ffd6e8', 0.8, 0.6, 0.78);
  boxAt(scene, 0.5, 0.05, 0.8, '#c9e8ff', 1.3, 0.93, 0.7);

  // Flower rug, coffee table with tea things, and a knitted pouf.
  cylAt(scene, 0.9, 0.9, 0.02, '#fff3d9', 0.3, 0.012, 1.2);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    cylAt(scene, 0.4, 0.4, 0.02, '#ffc2dd', 0.3 + Math.cos(a) * 0.85, 0.014, 1.2 + Math.sin(a) * 0.85);
  }
  cylAt(scene, 0.5, 0.5, 0.12, '#9a6a3f', 0.3, 0.36, 1.75);
  cylAt(scene, 0.12, 0.12, 0.34, '#7a4f2e', 0.3, 0.17, 1.75);
  ballAt(scene, 0.12, '#fff8f0', 0.12, 0.5, 1.75);
  ballAt(scene, 0.06, '#ffffff', 0.45, 0.46, 1.83);
  ballAt(scene, 0.06, '#ffffff', 0.5, 0.46, 1.67);
  const pouf = ballAt(scene, 0.36, '#f5a9c8', -1.4, 0.26, 1.4);
  pouf.scale.y = 0.7;
  const beanbag = ballAt(scene, 0.5, '#ffe1b0', 1.8, 0.4, 1.5);
  beanbag.scale.y = 0.8;

  // Plants, a floor lamp and string lights.
  for (const [x, z] of [[-2.6, 1.3], [2.7, 1.2]]) {
    cylAt(scene, 0.18, 0.14, 0.32, '#d98a5a', x, 0.16, z);
    ballAt(scene, 0.36, '#6fbf6a', x, 0.65, z);
  }
  cylAt(scene, 0.03, 0.03, 1.6, '#8a5a34', -2.6, 0.8, 0.6);
  cylAt(scene, 0.22, 0.34, 0.4, '#fff0c8', -2.6, 1.7, 0.6, { emissive: '#ffd98a', emissiveIntensity: 0.5 }, true);
  const lampLight = new THREE.PointLight('#ffd98a', 0.6, 4);
  lampLight.position.set(-2.6, 1.6, 0.6);
  scene.add(lampLight);
  // Each bulb has its own material, so it can twinkle on its own.
  const bulbs = [];
  for (let i = 0; i < 24; i++) {
    const s = i / 23;
    const colour = LIGHTS[i % LIGHTS.length];
    const bulbMaterial = new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 1.2 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), bulbMaterial);
    bulb.position.set(-2.9 + 5.8 * s, 2.95 - 0.35 * Math.sin(Math.PI * s), -2.4);
    scene.add(bulb);
    bulbs.push({ material: bulbMaterial, phase: i });
  }
  ctx.animators.push((t) => {
    for (const { material, phase } of bulbs) material.emissiveIntensity = 0.9 + 0.4 * Math.sin(t * 3 + phase);
  });

  // The furniture the player placed, each in its own spot.
  furniture.forEach((id, slot) => {
    const spot = FURNITURE_SLOTS[slot];
    if (!id || !spot) return;
    const piece = new THREE.Group();
    buildFurniture(piece, id);
    piece.position.set(spot.x, 0, spot.z);
    scene.add(piece);
  });

  // Lights.
  scene.add(new THREE.AmbientLight('#fff1e0', 1.3));
  const sun = new THREE.DirectionalLight('#ffe6c4', 1.0);
  sun.position.set(2, 5, 4);
  scene.add(sun);

  placeCouple(ctx, {
    puffles,
    modelFor,
    spots: [
      { x: -0.2, y: 0.68, z: 0.8, height: 0.85, ry: 0.2 },
      { x: 0.8, y: 0.68, z: 0.8, height: 0.85, ry: -0.2 },
    ],
  });
}

function buildOutside(ctx, { puffles, modelFor }) {
  const { scene } = ctx;
  scene.background = new THREE.Color('#fde6ee');

  // Lawn, dirt edge and a stone path to the door.
  boxAt(scene, 9, 0.3, 7, '#a6d77a', 0, -0.15, 0);
  boxAt(scene, 9.2, 0.6, 7.2, '#9a6b43', 0, -0.45, 0);
  for (let i = 0; i < 5; i++) cylAt(scene, 0.28, 0.28, 0.03, '#e4ddd2', 0, 0.01, 2.1 + i * 0.55);

  // Cottage: cream walls, timber strips, pink roof and a stone chimney.
  put(scene, new THREE.BoxGeometry(3.4, 2.2, 2.8), '#ffffff', 0, 1.1, 0, { map: plasterTexture(ctx, 2, 1) });
  for (const x of [-1.5, -0.5, 0.5, 1.5]) boxAt(scene, 0.12, 2.2, 0.08, '#8a5a34', x, 1.1, 1.42);
  boxAt(scene, 3.4, 0.12, 0.08, '#8a5a34', 0, 2.0, 1.42);
  const roofFront = boxAt(scene, 3.8, 0.16, 2.1, '#f08aa9', 0, 2.7, 0.92);
  roofFront.rotation.x = 0.5;
  const roofBack = boxAt(scene, 3.8, 0.16, 2.1, '#f08aa9', 0, 2.7, -0.92);
  roofBack.rotation.x = -0.5;
  const gable = new THREE.Shape();
  gable.moveTo(-1.7, 0);
  gable.lineTo(1.7, 0);
  gable.lineTo(0, 1.0);
  gable.lineTo(-1.7, 0);
  const gableGeometry = new THREE.ExtrudeGeometry(gable, { depth: 0.06, bevelEnabled: false });
  put(scene, gableGeometry, '#ffffff', 0, 2.2, 1.41, { map: plasterTexture(ctx, 1, 1) });
  put(scene, gableGeometry, '#ffffff', 0, 2.2, -1.47, { map: plasterTexture(ctx, 1, 1) });
  boxAt(scene, 0.5, 1.3, 0.5, '#a39c93', 1.2, 3.3, -0.5);

  // The cottage is tucked into the hollow of a giant tree: a broad trunk behind
  // it, a bark arch framing the front, spreading roots and a leafy crown.
  const bark = barkTexture(ctx, 2, 3);
  put(scene, new THREE.CylinderGeometry(2.6, 3.2, 5.8, 24), '#ffffff', 0, 2.2, -4.6, { map: bark });
  put(scene, new THREE.TorusGeometry(2.9, 0.5, 12, 44, Math.PI), '#ffffff', 0, -0.15, -1.5, { map: bark });
  for (const side of [-1, 1]) {
    for (const [z, tilt] of [[-0.5, 1.15], [0.5, 1.35]]) {
      const root = cylAt(scene, 0.16, 0.38, 2.1, '#ffffff', side * 2.6, 0.22, z, { map: bark });
      root.rotation.z = -side * tilt;
      root.rotation.y = side * 0.25;
    }
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const leaf = ballAt(scene, 1.05 + (i % 3) * 0.2, i % 4 === 3 ? '#8fd47a' : i % 2 ? '#7cc46a' : '#69b85c',
      Math.cos(a) * 2.7, 5.2 + (i % 3) * 0.4, -4.6 + Math.sin(a) * 2.1);
    leaf.scale.y = 0.8;
  }
  for (let i = 0; i < 5; i++) ballAt(scene, 0.3, '#ffb3cf', -2.1 + i * 1.05, 5.3 + (i % 2) * 0.45, -2.6);

  // Smoke from the chimney.
  const smoke = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));
    scene.add(puff);
    smoke.push({ puff, offset: i / 6 });
  }
  ctx.animators.push((t) => {
    for (const { puff, offset } of smoke) {
      const p = (t * 0.25 + offset) % 1;
      puff.position.set(1.2 + p * 0.3, 4.0 + p * 1.8, -0.5);
      puff.scale.setScalar(0.3 + p * 0.5);
      puff.material.opacity = 0.8 * (1 - p);
    }
  });

  // Flowers along the ridge of the roof.
  for (let i = 0; i < 7; i++) {
    const x = -1.5 + i * 0.5;
    ballAt(scene, 0.18, '#ff8fb8', x, 3.3, 0);
    ballAt(scene, 0.05, '#ffe27a', x, 3.4, 0);
  }

  // Door, lit windows with pink shutters and flower boxes.
  boxAt(scene, 0.6, 1.1, 0.1, '#8a5a34', 0, 0.55, 1.46);
  for (const x of [-1.05, 1.05]) {
    boxAt(scene, 0.7, 0.7, 0.08, '#ffd27a', x, 1.4, 1.46, { emissive: '#ffcf6e', emissiveIntensity: 0.5 });
    boxAt(scene, 0.16, 0.7, 0.06, '#f08aa9', x - 0.45, 1.4, 1.47);
    boxAt(scene, 0.16, 0.7, 0.06, '#f08aa9', x + 0.45, 1.4, 1.47);
    boxAt(scene, 0.8, 0.16, 0.2, '#8a5a34', x, 0.98, 1.52);
    for (let k = 0; k < 4; k++) ballAt(scene, 0.07, FLOWER_COLOURS[k], x - 0.3 + k * 0.2, 1.1, 1.6);
  }

  // Fence along the front, a blossom tree, and a pond with lilies.
  for (let x = -3; x <= 3.01; x += 0.6) boxAt(scene, 0.08, 0.5, 0.08, '#fff7ee', x, 0.25, 3.3);
  boxAt(scene, 6.1, 0.06, 0.05, '#fff7ee', 0, 0.22, 3.3);
  boxAt(scene, 6.1, 0.06, 0.05, '#fff7ee', 0, 0.42, 3.3);
  cylAt(scene, 0.14, 0.2, 1.6, '#8a5a34', -3.0, 0.8, 1.2);
  for (let k = 0; k < 7; k++) ballAt(scene, 0.55, '#ffb3cf', -3.0 + Math.cos(k) * 0.45, 2.0 + (k % 2) * 0.2, 1.2 + Math.sin(k) * 0.45);
  cylAt(scene, 0.85, 0.85, 0.04, '#7fd0f0', 2.8, 0.03, 2.0);
  for (let k = 0; k < 3; k++) cylAt(scene, 0.12, 0.12, 0.02, '#ff9fc4', 2.45 + k * 0.35, 0.07, 1.95 + (k % 2) * 0.25);

  // Scattered flowers on the lawn, kept off the house.
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 40; i++) {
    const x = -4 + random() * 8;
    const z = -3 + random() * 6;
    if (Math.abs(x) < 2.2 && z > -1.6 && z < 1.8) continue;
    ballAt(scene, 0.07, FLOWER_COLOURS[i % FLOWER_COLOURS.length], x, 0.07, z);
  }

  scene.add(new THREE.AmbientLight('#fff4ea', 1.4));
  const sun = new THREE.DirectionalLight('#fff0dc', 1.1);
  sun.position.set(4, 8, 5);
  scene.add(sun);

  placeCouple(ctx, {
    puffles,
    modelFor,
    spots: [
      { x: -0.9, y: 0, z: 2.3, height: 1.0, ry: 0.35 },
      { x: 0.9, y: 0, z: 2.3, height: 1.0, ry: -0.35 },
    ],
  });
}

function buildVillage(ctx, { puffles = [], modelFor }) {
  const { scene } = ctx;
  scene.background = new THREE.Color('#dff3ff');

  // Round grassy island with a stepping-stone path up the middle.
  cylAt(scene, 7.2, 7.6, 0.35, '#a6d77a', 0, -0.18, 0);
  cylAt(scene, 7.4, 7.9, 0.4, '#8a5a34', 0, -0.5, 0);
  for (let i = 0; i < 7; i++) {
    cylAt(scene, 0.34, 0.34, 0.03, '#e9e1d4', Math.sin(i * 0.8) * 0.55, 0.02, 4.5 - i * 0.9);
  }

  // The big hollow tree with the couple's door.
  const bark = barkTexture(ctx, 2, 2);
  put(scene, new THREE.CylinderGeometry(2.0, 2.6, 4.8, 22), '#ffffff', 0, 2.4, -3.4, { map: bark });
  boxAt(scene, 1.05, 1.7, 0.2, '#6d4526', 0, 0.85, -0.8);
  ballAt(scene, 0.1, '#ffd27a', 0.34, 0.9, -0.68);
  planeAt(scene, 0.55, 0.55, '#ffd27a', -1.05, 2.45, -1.32, 0, { emissive: '#ffcf6e', emissiveIntensity: 0.45 });
  planeAt(scene, 0.55, 0.55, '#ffd27a', 1.05, 2.45, -1.32, 0, { emissive: '#ffcf6e', emissiveIntensity: 0.45 });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const leaf = ballAt(scene, 1.0 + (i % 3) * 0.18, i % 4 === 3 ? '#8fd47a' : i % 2 ? '#7cc46a' : '#69b85c',
      Math.cos(a) * 2.4, 5.4 + (i % 3) * 0.4, -3.4 + Math.sin(a) * 1.9);
    leaf.scale.y = 0.8;
  }

  // The Puffles' cottages around the clearing.
  villageCottage(scene, { x: -5.0, z: -1.4, ry: 0.55, wall: '#fff3e6', roof: '#ff9fc4' });
  villageCottage(scene, { x: 5.0, z: -1.4, ry: -0.55, wall: '#fff3e6', roof: '#9fd8ff' });
  villageCottage(scene, { x: -3.6, z: 2.2, ry: 0.8, wall: '#ffe9d2', roof: '#ffd27a' });
  villageCottage(scene, { x: 3.6, z: 2.2, ry: -0.8, wall: '#f2e9ff', roof: '#c8b0ff' });

  // Blossom trees and a low fence at the front.
  for (const [tx, tz] of [[-5.6, 4.0], [6.2, -2.8]]) {
    cylAt(scene, 0.16, 0.24, 1.8, '#8a5a34', tx, 0.9, tz);
    for (let k = 0; k < 6; k++) {
      ballAt(scene, 0.55, '#ffb3cf', tx + Math.cos(k + 1) * 0.42, 2.2 + (k % 2) * 0.2, tz + Math.sin(k + 1) * 0.42);
    }
  }
  for (let x = -3.6; x <= 3.61; x += 0.6) boxAt(scene, 0.07, 0.45, 0.07, '#fff7ee', x, 0.22, 5.2);
  boxAt(scene, 7.2, 0.06, 0.05, '#fff7ee', 0, 0.36, 5.2);

  // Flowers across the lawn.
  const rnd = seeded(23);
  for (let i = 0; i < 44; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 2.2 + rnd() * 4.6;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r * 0.8 + 0.4;
    if (Math.abs(fx) < 1.0 && fz > 0.4) continue;
    ballAt(scene, 0.08, FLOWER_COLOURS[i % FLOWER_COLOURS.length], fx, 0.08, fz);
  }

  scene.add(new THREE.AmbientLight('#fff4ea', 1.4));
  const sun = new THREE.DirectionalLight('#fff0dc', 1.1);
  sun.position.set(4, 8, 5);
  scene.add(sun);

  placeCouple(ctx, {
    puffles,
    modelFor,
    spots: [
      { x: -1.3, y: 0, z: 3.0, height: 1.05, ry: 0.4 },
      { x: 1.3, y: 0, z: 3.0, height: 1.05, ry: -0.4 },
      { x: -2.4, y: 0, z: 4.1, height: 1.0, ry: 0.7 },
      { x: 2.4, y: 0, z: 4.1, height: 1.0, ry: -0.7 },
      { x: 0, y: 0, z: 4.2, height: 1.0, ry: 0 },
    ],
  });
}

export function unmountHome() {
  if (!current) return;
  cancelAnimationFrame(current.frame);
  current.controls.dispose();
  current.scene.traverse((object) => {
    if (object.geometry) object.geometry.dispose();
  });
  current.textures.forEach((texture) => texture.dispose());
  current.renderer.dispose();
  current.renderer.forceContextLoss?.();
  current.canvas.remove();
  current = null;
}

export function mountHome(container, { puffles = [], villagers = [], modelFor, level = 0, view = 'inside', furniture = [] } = {}) {
  unmountHome();
  if (!container || !modelFor) return;

  const width = Math.max(260, Math.min(container.clientWidth || 360, 520));
  const height = 300;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = 'home-canvas';
  container.replaceChildren(canvas);

  const scene = new THREE.Scene();
  const ctx = { scene, animators: [], textures: [] };
  const outside = view === 'outside';
  const village = view === 'village';
  if (village) {
    const residents = villagers.length ? villagers.slice(0, 5) : puffles;
    buildVillage(ctx, { puffles: residents, modelFor });
  } else if (outside) {
    buildOutside(ctx, { puffles, modelFor });
  } else {
    buildInside(ctx, { puffles, modelFor, level, furniture });
  }

  const camera = new THREE.PerspectiveCamera(village ? 40 : outside ? 38 : 42, width / height, 0.1, 80);
  if (village) camera.position.set(7.8, 5.4, 10.6);
  else if (outside) camera.position.set(7.0, 6.2, 9.8);
  else camera.position.set(0, 2.6, 6.3);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, village ? 1.5 : outside ? 1.8 : 1.25, village ? 0.2 : outside ? 0.3 : -0.4);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 3;
  controls.maxDistance = village ? 18 : 13;
  controls.maxPolarAngle = Math.PI * 0.55;
  controls.update();

  const state = { renderer, canvas, controls, scene, textures: ctx.textures, frame: 0 };
  current = state;
  const clock = new THREE.Clock();

  const tick = () => {
    // Take the home down when its panel has been left.
    if (!canvas.isConnected) {
      unmountHome();
      return;
    }
    const t = clock.getElapsedTime();
    for (const animate of ctx.animators) animate(t);
    controls.update();
    renderer.render(scene, camera);
    state.frame = requestAnimationFrame(tick);
  };
  tick();
}
