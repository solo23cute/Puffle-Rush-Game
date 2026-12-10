import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Geometry shared by the blossom gems, the Blossom puffle and the gate garlands. */
function buildBlossom() {
  const petals = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.SphereGeometry(0.17, 8, 6);
    g.scale(1, 0.42, 1.06);
    g.translate(0, 0, 0.15);
    g.rotateY((i / 5) * Math.PI * 2);
    petals.push(g);
  }
  return mergeGeometries(petals);
}

export const BLOSSOM_GEO = buildBlossom();
export const BLOSSOM_CORE_GEO = new THREE.SphereGeometry(0.1, 8, 6);
BLOSSOM_GEO.userData.shared = true;
BLOSSOM_CORE_GEO.userData.shared = true;
export const PETAL_GEO = (() => {
  const g = new THREE.SphereGeometry(0.09, 7, 5);
  g.scale(1, 0.32, 1.5);
  g.translate(0, 0, 0.09);
  g.userData.shared = true;
  return g;
})();

export function softCircleTexture(size = 128, hardness = 0.55) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.04, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(hardness, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
