/**
 * Crystal toon characters: original playable crystal puffles drawn in
 * the spirit of 1930s rubber-hose cartoons — big expressive eyes,
 * white gloves, oversized shoes, bendy hose arms and legs, cream and
 * ink accents, and a bouncy squash-and-stretch life from the shared
 * animatePuffle rig. Every mesh here is original code-drawn geometry;
 * no character, art, name or music from any existing cartoon or game
 * is copied or traced.
 *
 * The handle matches buildPuffle's contract ({ pivot, root, inner,
 * rig: { eyes, paws, feet, crest }, spinAura, anim, ... }) so the
 * character runs, jumps, slides, spins and previews exactly like
 * every other playable puffle.
 */

import * as THREE from 'three';

const BODY_Y = 0.56;
const INK = '#2b1d16';
const CREAM = '#fff6e3';

let glowTexture = null;
function softTexture() {
  if (glowTexture) return glowTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (x / (size - 1)) * 2 - 1;
      const dy = (y / (size - 1)) * 2 - 1;
      const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
      const a = Math.max(0, 1 - d);
      const i = (y * size + x) * 4;
      data[i] = 255; data[i + 1] = 255; data[i + 2] = 255;
      data[i + 3] = Math.round(a * a * 255);
    }
  }
  glowTexture = new THREE.DataTexture(data, size, size);
  glowTexture.needsUpdate = true;
  return glowTexture;
}

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({
  color, roughness: 0.5, metalness: 0.02, ...opts,
});
const gemMat = (color, opacity = 0.85) => new THREE.MeshStandardMaterial({
  color,
  emissive: new THREE.Color(color).multiplyScalar(0.45),
  emissiveIntensity: 0.55,
  transparent: true,
  opacity,
  roughness: 0.12,
  metalness: 0.15,
  flatShading: true,
});

function part(parent, geo, material, x = 0, y = 0, z = 0, s = [1, 1, 1], r = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.scale.set(s[0], s[1], s[2]);
  m.rotation.set(r[0], r[1], r[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const ball = (p, material, x, y, z, r, s = [1, 1, 1], rot = [0, 0, 0]) =>
  part(p, new THREE.SphereGeometry(r, 24, 18), material, x, y, z, s, rot);
const shard = (p, material, x, y, z, r, s = [1, 1, 1], rot = [0, 0, 0]) =>
  part(p, new THREE.OctahedronGeometry(r, 0), material, x, y, z, s, rot);
const cone = (p, material, x, y, z, r, h, s = [1, 1, 1], rot = [0, 0, 0], seg = 10) =>
  part(p, new THREE.ConeGeometry(r, h, seg), material, x, y, z, s, rot);
const torus = (p, material, x, y, z, r, tube, s = [1, 1, 1], rot = [0, 0, 0], arc = Math.PI * 2) =>
  part(p, new THREE.TorusGeometry(r, tube, 10, 28, arc), material, x, y, z, s, rot);

/** A bendy rubber-hose limb: a tube along a gentle S-curve. */
function hose(parent, material, points, radius = 0.045) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, radius, 8), material);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/* Variant dressing: crest shape, shoe colour and sparkle tint differ
   so the three crystal toons read as siblings, not recolours. */
const VARIANTS = {
  pip: { crest: 'crown-shards', shoe: '#c93a4a', sparkle: '#c6a8ff' },
  lulu: { crest: 'petal-gems', shoe: '#e85a9a', sparkle: '#ffb3d9' },
  bixby: { crest: 'droplet-fin', shoe: '#2a8ab8', sparkle: '#8ff0ff' },
};
export const CRYSTAL_TOON_VARIANTS = Object.keys(VARIANTS);

export function buildCrystalToon(species) {
  const variant = VARIANTS[species?.crystalToon] ? species.crystalToon : 'pip';
  const dress = VARIANTS[variant];
  const pal = {
    a: species.body?.[0] || '#eaf6ff',
    b: species.body?.[1] || '#8a6ae8',
    fluff: species.fluff || '#c6ecff',
    belly: species.belly || CREAM,
    cheek: species.cheek || '#ff9fb8',
    iris: species.iris || '#3a2a4a',
    crystal: species.crystal || '#c6a8ff',
    aura: species.aura || '#b6e8ff',
  };
  const features = ['faceted-crystal-body', 'inner-glow-core', 'gem-shard-crest',
    'vintage-eyes', 'white-gloves', 'oversized-shoes', 'rubber-hose-limbs',
    'ink-outline', 'sparkle-trail', dress.crest];

  const pivot = new THREE.Group();
  const root = new THREE.Group();
  const inner = new THREE.Group();
  pivot.add(root);
  root.add(inner);
  inner.position.y = 0.02;
  pivot.scale.setScalar(1.3);
  pivot.userData.keepLook = true;
  pivot.userData.crystalToon = variant;

  // Faceted translucent crystal-gummy body over a warm inner glow,
  // with a hand-inked outline shell in sepia-black.
  const body = part(inner, new THREE.IcosahedronGeometry(0.5, 1),
    gemMat(pal.fluff, 0.82), 0, BODY_Y, 0, [1, 1.04, 0.96]);
  body.name = 'crystal-toon-body';
  const outline = part(inner, new THREE.IcosahedronGeometry(0.5, 1),
    new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }),
    0, BODY_Y, 0, [1.05, 1.09, 1.01]);
  outline.castShadow = false;
  outline.receiveShadow = false;
  const core = ball(inner, new THREE.MeshStandardMaterial({
    color: pal.crystal, emissive: new THREE.Color(pal.crystal),
    emissiveIntensity: 0.9, transparent: true, opacity: 0.55, roughness: 0.3,
  }), 0, BODY_Y - 0.04, 0.05, 0.3, [1, 1.1, 0.9]);
  core.castShadow = false;
  // Cream belly patch, like the pale muzzle/belly of vintage toons.
  ball(inner, mat(pal.belly, { roughness: 0.7 }), 0, 0.34, 0.4, 0.2, [1.05, 0.85, 0.42]);
  // Cut-gem facets scattered over the body, kept clear of the face.
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2 + 0.35;
    const y = BODY_Y + Math.sin(i * 2.7) * 0.3;
    if (Math.sin(a) > 0.55 && y > 0.42 && y < 0.86) continue;
    const r = 0.47 * Math.sqrt(Math.max(0.15, 1 - ((y - BODY_Y) / 0.52) ** 2));
    shard(inner, gemMat(i % 2 ? pal.crystal : pal.a, 0.75),
      Math.cos(a) * r, y, Math.sin(a) * r, 0.055 + (i % 3) * 0.018,
      [1, 1.5, 0.6], [Math.sin(a) * 0.7, a, -Math.cos(a) * 0.7]);
  }

  // Gem-shard crest (the hop rig nods it).
  const crest = new THREE.Group();
  crest.position.set(0, 1.0, 0.02);
  if (variant === 'lulu') {
    for (let i = -2; i <= 2; i += 1) {
      shard(crest, gemMat(i % 2 ? pal.a : pal.crystal, 0.9),
        i * 0.11, 0.1 - Math.abs(i) * 0.035, 0, 0.085,
        [0.75, 1.7 - Math.abs(i) * 0.22, 0.5], [0, 0, -i * 0.42]);
    }
    ball(crest, mat(CREAM), 0.3, 0.02, 0.1, 0.07, [1, 1, 0.6]);
  } else if (variant === 'bixby') {
    shard(crest, gemMat(pal.crystal, 0.9), 0, 0.22, -0.02, 0.13, [0.62, 2.1, 0.9], [-0.25, 0, 0]);
    for (const side of [-1, 1]) {
      shard(crest, gemMat(pal.a, 0.85), side * 0.16, 0.08, -0.02, 0.085,
        [0.6, 1.5, 0.7], [0, 0, side * -0.55]);
    }
  } else {
    shard(crest, gemMat(pal.crystal, 0.92), 0, 0.24, 0, 0.14, [0.8, 2.0, 0.8]);
    for (const side of [-1, 1]) {
      shard(crest, gemMat(pal.a, 0.88), side * 0.17, 0.13, 0, 0.1,
        [0.75, 1.7, 0.75], [0, 0, side * -0.38]);
      shard(crest, gemMat(pal.crystal, 0.85), side * 0.3, 0.04, -0.02, 0.07,
        [0.7, 1.4, 0.7], [0, 0, side * -0.7]);
    }
  }
  crest.scale.setScalar(1.18);
  inner.add(crest);

  // Big vintage-cartoon eyes: tall cream ovals, ink pupils riding
  // high, a sparkle, and three little lash strokes.
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * 0.17, 0.72, 0.42);
    eye.userData.eyeRig = true;
    ball(eye, mat(CREAM, { roughness: 0.25 }), 0, 0, 0, 0.13, [0.82, 1.35, 0.5]);
    ball(eye, mat(pal.iris, { roughness: 0.2 }), side * -0.012, 0.045, 0.055, 0.062, [0.85, 1.25, 0.5]);
    ball(eye, mat(INK, { roughness: 0.2 }), side * -0.012, 0.05, 0.085, 0.04, [0.85, 1.3, 0.5]);
    const sparkle = ball(eye, new THREE.MeshBasicMaterial({ color: 0xffffff }),
      -0.03, 0.1, 0.115, 0.02);
    sparkle.castShadow = false;
    for (let i = 0; i < 3; i += 1) {
      cone(eye, mat(INK), side * (0.07 + i * 0.035), 0.16 - i * 0.045, 0.03,
        0.012, 0.09, [1, 1, 0.6], [0, 0, side * (-0.7 - i * 0.35)], 6);
    }
    inner.add(eye);
    eyes.push(eye);
    // Rosy cheek and a cream brow arc.
    ball(inner, mat(pal.cheek, { roughness: 0.8 }), side * 0.34, 0.52, 0.38, 0.085, [1, 0.65, 0.4]);
    torus(inner, mat(INK), side * 0.17, 0.93, 0.4, 0.09, 0.014,
      [1, 0.55, 0.5], [0.2, 0, side * 0.15], Math.PI);
  }
  // Button nose and a wide toon smile.
  ball(inner, mat(pal.cheek, { roughness: 0.4 }), 0, 0.58, 0.5, 0.045, [1.15, 0.8, 0.7]);
  torus(inner, mat(INK), 0, 0.52, 0.47, 0.11, 0.018, [1, 0.75, 0.6], [0.25, 0, Math.PI], Math.PI);

  // Rubber-hose arms ending in white gloves; hose legs ending in
  // oversized shoes. Paw/foot groups carry userData.rest so the
  // shared run/jump/slide/spin rig drives them.
  const paws = [];
  const feet = [];
  const inkMat = mat(INK, { roughness: 0.6 });
  const gloveMat = mat('#ffffff', { roughness: 0.45 });
  for (const side of [-1, 1]) {
    const paw = new THREE.Group();
    paw.position.set(side * 0.46, 0.52, 0.1);
    hose(paw, inkMat, [[0, 0, 0], [side * 0.14, -0.1, 0.04], [side * 0.2, -0.26, 0.1]], 0.042);
    torus(paw, gloveMat, side * 0.21, -0.3, 0.11, 0.075, 0.03, [1, 1, 1], [0.4, 0, side * 0.3]);
    ball(paw, gloveMat, side * 0.24, -0.4, 0.14, 0.11, [0.95, 1.1, 0.8]);
    for (let i = 0; i < 3; i += 1) {
      ball(paw, gloveMat, side * (0.19 + i * 0.055), -0.52, 0.16, 0.04, [0.8, 1.5, 0.8],
        [0, 0, side * (i - 1) * 0.3]);
    }
    ball(paw, gloveMat, side * 0.13, -0.42, 0.18, 0.042, [0.8, 1.4, 0.8], [0, 0, side * 0.9]);
    paw.userData.rest = paw.position.clone();
    inner.add(paw);
    paws.push(paw);

    const foot = new THREE.Group();
    foot.position.set(side * 0.2, 0.16, 0.12);
    hose(foot, inkMat, [[0, 0.08, -0.04], [side * 0.03, -0.02, 0.02], [0, -0.1, 0.06]], 0.045);
    const shoe = ball(foot, mat(dress.shoe, { roughness: 0.35 }), 0, -0.13, 0.14, 0.15,
      [1.05, 0.62, 1.65]);
    shoe.name = 'oversized-shoe';
    ball(foot, mat(CREAM, { roughness: 0.4 }), 0, -0.1, 0.34, 0.1, [1.15, 0.6, 0.8]);
    part(foot, new THREE.BoxGeometry(0.26, 0.04, 0.46), inkMat, 0, -0.21, 0.15);
    foot.userData.rest = foot.position.clone();
    inner.add(foot);
    feet.push(foot);
  }

  // Sparkle trail: little gem stars orbiting the body (the game
  // turns handle.orbit every frame).
  const orbit = new THREE.Group();
  orbit.position.y = BODY_Y;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const s = shard(orbit, new THREE.MeshStandardMaterial({
      color: dress.sparkle, emissive: new THREE.Color(dress.sparkle),
      emissiveIntensity: 0.9, roughness: 0.25, flatShading: true,
    }), Math.cos(a) * 0.68, Math.sin(i * 2.3) * 0.22, Math.sin(a) * 0.68,
    0.045, [0.6, 1.8, 0.6], [0, a, 0.4]);
    s.castShadow = false;
  }
  inner.add(orbit);

  // Spin aura, tinted with the character's own crystal colour.
  const spinAura = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.64, 20, 14), new THREE.MeshBasicMaterial({
    color: pal.aura, transparent: true, opacity: 0.13,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  const ringMat = new THREE.MeshBasicMaterial({
    color: pal.crystal, transparent: true, opacity: 0.42,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.02, 8, 32), ringMat);
  ring1.rotation.y = Math.PI / 2;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.016, 8, 32), ringMat);
  ring2.rotation.set(Math.PI / 3, Math.PI / 2, 0);
  spinAura.add(shell, ring1, ring2);
  spinAura.position.y = BODY_Y;
  spinAura.visible = false;
  inner.add(spinAura);

  const aura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softTexture(), color: pal.aura, transparent: true, opacity: 0.32,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  aura.scale.setScalar(2.0);
  aura.position.set(0, BODY_Y + 0.06, -0.12);
  inner.add(aura);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softTexture(), color: pal.crystal, transparent: true, opacity: 0.22,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glow.scale.setScalar(0.9);
  glow.position.set(0, BODY_Y + 0.42, 0.3);
  inner.add(glow);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({
    map: softTexture(), color: 0x4a2b52, transparent: true, opacity: 0.3, depthWrite: false,
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  shadow.userData.noSkin = true;
  pivot.add(shadow);

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0),
    new THREE.MeshBasicMaterial({ visible: false }));
  crystal.visible = false;
  crystal.userData.noSkin = true;
  inner.add(crystal);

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
    genome: species.genome || null,
    headMark: true,
    crystalToon: variant,
    features,
    rig: { eyes, paws, feet, crest },
    spinAura,
    anim: { blinkT: 0, nextBlink: 1.5 + Math.random() * 2.5 },
  };
}
