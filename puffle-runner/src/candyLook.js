/**
 * The look of each Candy Rush character, ported from the Android app's
 * GameViewModel: a painted texture where the model has UV coordinates, an
 * accent colour where it has none, and two eye balls on the face for the
 * models that have no painted eyes.
 */
import * as THREE from 'three';

export const CANDY_LOOKS = {
  bunny: { tex: 'bunny_base.png', accent: 0xffe0c0 },
  blue_puffle: { accent: 0x5aa9ff, eyes: { height: 0 } },
  crystal_creature: { accent: 0x7fd8ff, eyes: { height: -0.07 } },
  donut_sphere: { accent: 0xff7ab8 },
  fluffy_creature: { accent: 0xffd36b, eyes: { height: -0.22 } },
  galaxy_ram: { accent: 0x7a4bff, eyes: { height: -0.07 } },
  penguin: { accent: 0x2a2e44, eyes: { height: -0.22 } },
  pink_fluffy: { accent: 0xff8fc8, eyes: { height: -0.15 } },
  puffle: {},
  puffle2: {},
  puffle_copy: {},
  puffle_new: { tex: 'puffle_new_atlas.png', accent: 0x5aa9ff },
};

const EYE_SPREAD = 0.3;
const hasUV = (mesh) => !!mesh.geometry?.attributes?.uv;

/** Every vertex of the model, in the model's own space, with its normal. */
function collectVertices(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const out = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const pos = o.geometry.attributes.position;
    const nor = o.geometry.attributes.normal;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < pos.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m);
      const n = nor
        ? new THREE.Vector3().fromBufferAttribute(nor, i).applyMatrix3(nm).normalize()
        : new THREE.Vector3(0, 0, 1);
      out.push({ p, n });
    }
  });
  return out;
}

/** Two eyes on the front of the face: one found on the fur, the other its mirror image. */
function faceEyes(verts, heightFrac) {
  if (!verts.length) return [];
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (const { p } of verts) { min.min(p); max.max(p); }
  const size = max.clone().sub(min);
  const c = min.clone().add(max).multiplyScalar(0.5);
  const r = Math.max(size.x, size.y, size.z) * 0.5;
  if (r <= 1e-4) return [];
  const targetX = c.x + EYE_SPREAD * r;
  const targetY = c.y + heightFrac * r;
  let best = null;
  let bestScore = Infinity;
  for (const { p, n } of verts) {
    if (n.z < 0.5) continue;
    // An eye sits off the middle line, so its mirror image is not the same spot.
    if (Math.abs(p.x - c.x) < 0.12 * r) continue;
    const dx = p.x - targetX;
    const dy = p.y - targetY;
    const score = (dx * dx + dy * dy) * 4 - 0.35 * p.z - 0.05 * n.z;
    if (score < bestScore) { bestScore = score; best = { p, n }; }
  }
  if (!best) return [];
  const mirror = new THREE.Vector3(2 * c.x - best.p.x, best.p.y, best.p.z);
  const mirrorN = new THREE.Vector3(-best.n.x, best.n.y, best.n.z);
  return [
    { p: best.p, n: best.n, radius: r * 0.1 },
    { p: mirror, n: mirrorN, radius: r * 0.1 },
  ];
}

function addEyes(root, eyes) {
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1030, roughness: 0.3 });
  const shine = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, emissive: 0x333333 });
  const group = new THREE.Group();
  group.name = 'candy-eyes';
  for (const { p, n, radius } of eyes) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 14), white);
    ball.position.copy(p).addScaledVector(n, radius * 0.2);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.55, 16, 12), dark);
    pupil.position.copy(p).addScaledVector(n, radius * 0.75);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.18, 8, 6), shine);
    glint.position.copy(p).addScaledVector(n, radius * 0.95).add(new THREE.Vector3(radius * 0.2, radius * 0.2, 0));
    group.add(ball, pupil, glint);
  }
  root.add(group);
}

/**
 * Give a loaded character model its Candy Rush look. `textures` maps a texture
 * file name to a loaded THREE.Texture.
 */
export function applyCandyLook(scene, name, textures = {}) {
  const look = CANDY_LOOKS[name] || {};
  const tex = look.tex ? textures[look.tex] : null;
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const orig = o.material;
    const mats = Array.isArray(orig) ? orig : [orig];
    const next = mats.map((m) => {
      const mat = m.clone();
      if (tex && hasUV(o)) {
        mat.map = tex;
        mat.color.set(0xffffff);
      } else if (!mat.map && look.accent) {
        mat.color.set(look.accent);
      }
      return mat;
    });
    o.material = Array.isArray(orig) ? next : next[0];
  });
  if (look.eyes) addEyes(scene, faceEyes(collectVertices(scene), look.eyes.height));
  return scene;
}
