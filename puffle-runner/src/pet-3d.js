/**
 * 3D Pet Puffles: original dimensional companions built from real
 * Three.js geometry — every archetype gets its own silhouette (ears,
 * horns, wings, tails, fins, shells, antennae), shaded materials with
 * highlights, a soft ground shadow and an aura, so no two read as a
 * flat recolour of the same ball. Original designs only; generic
 * animal/myth archetypes, no copied art, names or assets.
 *
 * The handle matches buildPuffle's contract ({ pivot, root, inner,
 * rig: { eyes, paws, feet, crest }, spinAura, anim, ... }) so teamed
 * pets follow, blink, hop and spin-dash (src/pet-spin.js) exactly
 * like every other pet, and collection/title previews that go
 * through buildPuffle show the same 3D model.
 */

import * as THREE from 'three';

const BODY_Y = 0.52;

/* Soft radial sprite texture built from raw pixels, so it needs no
   canvas/document and works in tests as well as the browser. */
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
  color, roughness: 0.55, metalness: 0.02, ...opts,
});
const glowMat = (color, intensity = 0.7) => new THREE.MeshStandardMaterial({
  color, emissive: new THREE.Color(color).multiplyScalar(0.8),
  emissiveIntensity: intensity, roughness: 0.3,
});

/** Add one shaded mesh; returns it. s = scale, r = rotation (radians). */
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
const cone = (p, material, x, y, z, r, h, s = [1, 1, 1], rot = [0, 0, 0], seg = 14) =>
  part(p, new THREE.ConeGeometry(r, h, seg), material, x, y, z, s, rot);
const box = (p, material, x, y, z, w, h, d, rot = [0, 0, 0]) =>
  part(p, new THREE.BoxGeometry(w, h, d), material, x, y, z, [1, 1, 1], rot);
const cyl = (p, material, x, y, z, rTop, rBot, h, s = [1, 1, 1], rot = [0, 0, 0], seg = 16) =>
  part(p, new THREE.CylinderGeometry(rTop, rBot, h, seg), material, x, y, z, s, rot);
const torus = (p, material, x, y, z, r, tube, s = [1, 1, 1], rot = [0, 0, 0], arc = Math.PI * 2) =>
  part(p, new THREE.TorusGeometry(r, tube, 10, 28, arc), material, x, y, z, s, rot);
const shard = (p, material, x, y, z, r, s = [1, 1, 1], rot = [0, 0, 0]) =>
  part(p, new THREE.OctahedronGeometry(r, 0), material, x, y, z, s, rot);

/* ── shared feature builders (each records its name for tests) ─── */

function earsPointy(c, innerCol, h = 0.34, spread = 0.3, tilt = 0.28) {
  c.features.push('pointy-ears');
  for (const side of [-1, 1]) {
    cone(c.inner, c.mats.main, side * spread, 1.02, 0, 0.13, h, [1, 1, 0.55], [0, 0, side * -tilt]);
    cone(c.inner, mat(innerCol), side * spread, 1.0, 0.045, 0.07, h * 0.62, [1, 1, 0.4], [0, 0, side * -tilt]);
  }
}
function earsRound(c, col, r = 0.15, spread = 0.34, y = 0.98) {
  c.features.push('round-ears');
  for (const side of [-1, 1]) {
    ball(c.inner, mat(col), side * spread, y, -0.02, r, [1, 1, 0.5]);
    ball(c.inner, mat(c.pal.cheek), side * spread, y, 0.045, r * 0.55, [1, 1, 0.4]);
  }
}
function earsLong(c, col, h = 0.62, flop = 0) {
  c.features.push(flop ? 'floppy-ears' : 'long-ears');
  for (const side of [-1, 1]) {
    const ear = ball(c.inner, mat(col), side * (0.24 + flop * 0.22), 1.16 - flop * 0.34, -0.02,
      0.13, [0.75, h / 0.26, 0.42], [0, 0, side * (flop ? -0.85 : -0.16)]);
    ball(c.inner, mat(c.pal.cheek), ear.position.x, ear.position.y, 0.04, 0.075,
      [0.7, (h * 0.72) / 0.15, 0.35], [0, 0, side * (flop ? -0.85 : -0.16)]);
  }
}
function horns(c, col, h = 0.3, spread = 0.26, back = 0.5) {
  c.features.push('horns');
  for (const side of [-1, 1]) {
    cone(c.inner, mat(col, { roughness: 0.35 }), side * spread, 1.04, -0.04, 0.075, h,
      [1, 1, 1], [-back, 0, side * -0.35]);
  }
}
function wingsFeather(c, col, accent, span = 0.52, y = 0.72) {
  c.features.push('feather-wings');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      ball(c.inner, mat(i === 2 ? accent : col), side * (0.42 + i * 0.1), y + 0.14 - i * 0.13, -0.2 - i * 0.03,
        0.2, [span / 0.2 * (1 - i * 0.16), 0.42, 0.16], [0, side * 0.5, side * (0.75 - i * 0.3)]);
    }
  }
}
function wingsBat(c, col, membrane) {
  c.features.push('bat-wings');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      cone(c.inner, mat(membrane, { roughness: 0.7 }), side * (0.5 + i * 0.13), 0.86 - i * 0.17, -0.22,
        0.2, 0.55 - i * 0.09, [1, 1, 0.14], [0, side * 0.45, side * (1.9 - i * 0.42)], 6);
    }
    ball(c.inner, mat(col), side * 0.42, 0.82, -0.18, 0.09, [1, 1.4, 0.7]);
  }
}
function wingsRound(c, col, accent, big = 0.3) {
  c.features.push('round-wings');
  for (const side of [-1, 1]) {
    const w = ball(c.inner, mat(col, { transparent: true, opacity: 0.72, roughness: 0.15, side: THREE.DoubleSide }),
      side * 0.48, 0.92, -0.24, big, [1.15, 0.72, 0.1], [0.2, side * 0.65, side * 0.55]);
    ball(c.inner, mat(accent, { transparent: true, opacity: 0.6, roughness: 0.15, side: THREE.DoubleSide }),
      side * 0.44, 0.58, -0.26, big * 0.68, [1.05, 0.7, 0.1], [0.2, side * 0.65, side * -0.4]);
    ball(c.inner, glowMat(accent, 0.5), side * 0.52, 0.96, -0.2, 0.045);
    w.castShadow = false;
  }
}
function tailFluffy(c, col, tip, count = 1, len = 0.55) {
  c.features.push(count > 1 ? 'multi-tail' : 'fluffy-tail');
  for (let i = 0; i < count; i += 1) {
    const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.55;
    const g = new THREE.Group();
    g.position.set(0, 0.34, -0.42);
    g.rotation.set(-0.7, spread, 0);
    c.inner.add(g);
    ball(g, mat(col), 0, len * 0.42, 0, 0.17, [0.95, len / 0.34, 0.95]);
    ball(g, mat(tip), 0, len * 0.88, 0, 0.13, [0.9, 1.25, 0.9]);
  }
}
function tailCurl(c, col, tip) {
  c.features.push('curl-tail');
  torus(c.inner, mat(col), 0.3, 0.42, -0.44, 0.2, 0.055, [1, 1, 1], [0.3, 0.7, 0.4], Math.PI * 1.55);
  ball(c.inner, mat(tip), 0.47, 0.58, -0.4, 0.075);
}
function tailFin(c, col, accent) {
  c.features.push('fin-tail');
  cone(c.inner, mat(col), 0, 0.4, -0.62, 0.24, 0.5, [0.16, 1, 1], [Math.PI / 2.25, 0, 0], 8);
  cone(c.inner, mat(accent), 0, 0.52, -0.58, 0.16, 0.36, [0.14, 1, 1], [Math.PI / 2.6, 0, 0], 8);
}
function antennae(c, col, tipCol, curl = false) {
  c.features.push('antennae');
  for (const side of [-1, 1]) {
    cyl(c.inner, mat(col), side * 0.17, 1.14, 0.02, 0.022, 0.028, 0.34, [1, 1, 1], [0, 0, side * -0.42]);
    ball(c.inner, glowMat(tipCol, 0.85), side * 0.24, 1.31, 0.02, 0.06);
    if (curl) torus(c.inner, mat(col), side * 0.26, 1.24, 0.02, 0.07, 0.02, [1, 1, 1], [0, 0, side * 0.5], Math.PI * 1.4);
  }
}
function stripes(c, col, count = 3, y0 = 0.78) {
  c.features.push('stripes');
  for (let i = 0; i < count; i += 1) {
    const y = y0 - i * 0.2;
    const r = 0.5 * Math.sqrt(Math.max(0.15, 1 - ((y - BODY_Y) / 0.55) ** 2));
    torus(c.inner, mat(col), 0, y, 0, r, 0.045, [1, 1, 0.92], [Math.PI / 2, 0, 0]);
  }
}
function spots(c, col, count = 9, seed = 1) {
  c.features.push('spots');
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + seed;
    const y = 0.34 + ((i * 37 + seed * 11) % 55) / 100;
    const r = 0.49 * Math.sqrt(Math.max(0.1, 1 - ((y - BODY_Y) / 0.56) ** 2));
    ball(c.inner, mat(col), Math.cos(a) * r, y, Math.sin(a) * r, 0.055 + (i % 3) * 0.018, [1, 1, 0.45])
      .lookAt(Math.cos(a) * 2, y, Math.sin(a) * 2);
  }
}
function snout(c, col, noseCol, w = 0.3) {
  c.features.push('snout');
  ball(c.inner, mat(col), 0, 0.42, 0.44, w / 2, [1.15, 0.72, 0.8]);
  ball(c.inner, mat(noseCol, { roughness: 0.3 }), 0, 0.48, 0.56, 0.055, [1.25, 0.8, 0.7]);
}
function beak(c, col, big = 1) {
  c.features.push('beak');
  cone(c.inner, mat(col, { roughness: 0.4 }), 0, 0.5, 0.52, 0.11 * big, 0.26 * big,
    [1.15, 1, 0.75], [Math.PI / 2.15, 0, 0], 10);
  cone(c.inner, mat(col, { roughness: 0.4 }), 0, 0.42, 0.48, 0.08 * big, 0.18 * big,
    [1.1, 1, 0.7], [Math.PI / 1.85, 0, 0], 10);
}
function crestFeathers(c, cols, h = 0.4) {
  c.features.push('crest');
  cols.forEach((col, i) => {
    const off = i - (cols.length - 1) / 2;
    ball(c.inner, mat(col), off * 0.11, 1.08 + h * 0.32, -0.04, 0.11,
      [0.55, h / 0.22, 0.3], [-0.35, 0, -off * 0.42]);
  });
}
function gills(c, col) {
  c.features.push('gills');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      cone(c.inner, mat(col, { roughness: 0.65 }), side * 0.52, 0.72 - i * 0.13, 0.05 - i * 0.04,
        0.07, 0.3 - i * 0.04, [0.55, 1, 0.9], [0, 0, side * (1.25 + i * 0.22)], 8);
    }
  }
}
function fins(c, col) {
  c.features.push('side-fins');
  for (const side of [-1, 1]) {
    cone(c.inner, mat(col, { transparent: true, opacity: 0.85, roughness: 0.35 }),
      side * 0.52, 0.5, 0.02, 0.16, 0.42, [0.18, 1, 0.85], [0, 0, side * 1.85], 8);
  }
}
function shellBack(c, col, accent, dome = true) {
  c.features.push('shell');
  ball(c.inner, mat(col, { roughness: 0.4 }), 0, 0.56, -0.16, 0.5, [1.02, dome ? 0.92 : 0.7, 0.88]);
  torus(c.inner, mat(accent), 0, 0.56, -0.52, 0.3, 0.045, [1, 1, 1], [0, 0, 0]);
  torus(c.inner, mat(accent), 0, 0.56, -0.54, 0.17, 0.04, [1, 1, 1], [0, 0, 0]);
  ball(c.inner, mat(accent), 0, 0.56, -0.55, 0.09, [1, 1, 0.5]);
}
function spikesBack(c, col, count = 5) {
  c.features.push('back-spikes');
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    cone(c.inner, mat(col, { roughness: 0.4 }), 0, 1.02 - t * 0.52, -0.18 - t * 0.3,
      0.09 - t * 0.02, 0.26 - t * 0.06, [0.5, 1, 1], [-0.5 - t * 0.5, 0, 0], 6);
  }
}
function claws(c, col) {
  c.features.push('claws');
  for (const side of [-1, 1]) {
    ball(c.inner, mat(col, { roughness: 0.4 }), side * 0.56, 0.62, 0.22, 0.17, [0.75, 1.15, 0.75], [0, 0, side * -0.5]);
    cone(c.inner, mat(col, { roughness: 0.4 }), side * 0.66, 0.82, 0.26, 0.1, 0.3, [0.7, 1, 0.7], [0, 0, side * -0.9], 8);
  }
}
function tentacles(c, col, count = 6, len = 0.34) {
  c.features.push('tentacles');
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    const x = Math.cos(a) * 0.34;
    const z = Math.sin(a) * 0.34;
    cyl(c.inner, mat(col, { roughness: 0.65 }), x, 0.2, z, 0.045, 0.075, len,
      [1, 1, 1], [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35]);
    ball(c.inner, mat(col), x * 1.12, 0.2 - len / 2, z * 1.12, 0.06);
  }
}
function eyePatches(c, col) {
  c.features.push('eye-patches');
  for (const side of [-1, 1]) {
    ball(c.inner, mat(col), side * 0.21, 0.66, 0.42, 0.14, [0.95, 1.25, 0.4], [0, side * 0.25, side * 0.2]);
  }
}
function bellyPatch(c, col = c.pal.belly, y = 0.4, r = 0.3) {
  c.features.push('belly');
  ball(c.inner, mat(col, { roughness: 0.7 }), 0, y, 0.36, r, [0.92, 1.12, 0.5]);
}

/* ── archetype builders ──────────────────────────────────────────
   Each receives the context and dresses the shared body. Body shape
   tweaks happen through c.bodyScale / c.bodyKind set before build. */

/* Crystal puffle pets: a round fluffy puffle whose fluff is faceted
   translucent crystal — soft fur spikes with gem shards grown through
   them and a warm inner glow. Deliberately unlike the Geode Golem
   (a rock body with a crystal crown): this is all fluff and sparkle.
   Original designs only. */
function crystalPuff(c, variant) {
  c.features.push('crystal-fluff', 'gem-shards-in-fur', 'inner-glow');
  const gem = (col, op = 0.85) => mat(col, {
    transparent: true, opacity: op, roughness: 0.12, metalness: 0.15,
    flatShading: true, emissive: new THREE.Color(col).multiplyScalar(0.4),
    emissiveIntensity: 0.55,
  });
  // Inner glow core showing through the translucent body.
  const core = ball(c.inner, glowMat(c.pal.crystal, 0.95), 0, BODY_Y - 0.03, 0.04, 0.3, [1, 1.05, 0.9]);
  core.castShadow = false;
  // Fluffy crystal fur: soft spikes all over, face kept clear, with
  // faceted gem shards poking through the fluff.
  for (let i = 0; i < 42; i += 1) {
    const a = (i / 42) * Math.PI * 2 + (i % 5) * 0.13;
    const y = 0.2 + ((i * 37) % 72) / 100;
    if (Math.sin(a) > 0.5 && y > 0.36 && y < 0.88) continue;
    const r = 0.48 * Math.sqrt(Math.max(0.12, 1 - ((y - BODY_Y) / 0.54) ** 2));
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (i % 3 === 0) {
      shard(c.inner, gem(i % 2 ? c.pal.crystal : c.pal.a),
        x, y, z, 0.075, [0.8, 1.9, 0.8], [Math.sin(a) * 0.9, a, -Math.cos(a) * 0.9]);
    } else {
      cone(c.inner, mat(i % 2 ? c.pal.fluff : c.pal.a, { roughness: 0.75 }),
        x, y, z, 0.085, 0.3, [1, 1, 0.8], [Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05], 7);
    }
  }
  // Sparkle stars hovering in the fluff.
  c.features.push('sparkle-stars');
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const sp = shard(c.inner, glowMat(c.pal.crystal, 1),
      Math.cos(a) * 0.62, 0.62 + Math.sin(i * 2.1) * 0.26, Math.sin(a) * 0.62,
      0.04, [0.55, 1.9, 0.55], [0, a, 0.35]);
    sp.castShadow = false;
  }
  if (variant === 'amethyst') {
    c.features.push('tall-shard-crest');
    shard(c.inner, gem(c.pal.crystal, 0.92), 0, 1.16, 0, 0.13, [0.8, 2.1, 0.8]);
    for (const side of [-1, 1]) {
      shard(c.inner, gem(c.pal.a, 0.88), side * 0.17, 1.05, 0, 0.095,
        [0.75, 1.7, 0.75], [0, 0, side * -0.4]);
    }
  } else if (variant === 'rose') {
    c.features.push('petal-gem-ears');
    for (const side of [-1, 1]) {
      shard(c.inner, gem(c.pal.crystal, 0.9), side * 0.3, 0.98, 0, 0.12,
        [0.7, 1.6, 0.45], [0, 0, side * -0.5]);
      ball(c.inner, mat(c.pal.cheek), side * 0.3, 0.95, 0.07, 0.055, [1, 1, 0.5]);
    }
    shard(c.inner, gem(c.pal.a, 0.9), 0, 1.08, 0.04, 0.085, [0.8, 1.6, 0.8]);
  } else {
    c.features.push('droplet-fin-crest');
    shard(c.inner, gem(c.pal.crystal, 0.9), 0, 1.12, -0.03, 0.12,
      [0.55, 2.0, 0.95], [-0.3, 0, 0]);
    for (const side of [-1, 1]) {
      shard(c.inner, gem(c.pal.a, 0.85), side * 0.34, 0.72, -0.14, 0.09,
        [0.5, 1.5, 0.9], [0.3, side * 0.5, side * -0.8]);
    }
  }
  bellyPatch(c, c.pal.belly, 0.4, 0.27);
}

const BUILDERS = {
  dragon(c) {
    horns(c, c.pal.crystal, 0.34);
    wingsBat(c, c.pal.b, c.pal.a);
    spikesBack(c, c.pal.crystal);
    tailFluffy(c, c.pal.b, c.pal.crystal, 1, 0.62);
    snout(c, c.pal.belly, c.pal.b, 0.34);
    bellyPatch(c, c.pal.belly, 0.36, 0.27);
    stripes(c, c.pal.crystal, 2, 0.34);
  },
  unicorn(c) {
    c.features.push('spiral-horn');
    cone(c.inner, glowMat(c.pal.crystal, 0.55), 0, 1.22, 0.14, 0.075, 0.5, [1, 1, 1], [0.32, 0, 0], 10);
    torus(c.inner, mat(c.pal.aura), 0, 1.14, 0.11, 0.07, 0.02, [1, 1, 1], [Math.PI / 2.4, 0, 0]);
    torus(c.inner, mat(c.pal.aura), 0, 1.28, 0.16, 0.05, 0.018, [1, 1, 1], [Math.PI / 2.4, 0, 0]);
    earsPointy(c, c.pal.cheek, 0.3, 0.32);
    crestFeathers(c, [c.pal.aura, c.pal.crystal, c.pal.cheek, c.pal.a], 0.52);
    tailFluffy(c, c.pal.aura, c.pal.crystal, 1, 0.6);
    snout(c, c.pal.belly, c.pal.cheek, 0.3);
    spots(c, c.pal.crystal, 7, 3);
  },
  phoenix(c) {
    crestFeathers(c, [c.pal.crystal, c.pal.aura, c.pal.b, c.pal.aura, c.pal.crystal], 0.58);
    wingsFeather(c, c.pal.b, c.pal.crystal, 0.62, 0.78);
    tailFluffy(c, c.pal.aura, c.pal.crystal, 3, 0.72);
    beak(c, c.pal.crystal, 0.95);
    bellyPatch(c, c.pal.belly, 0.4, 0.28);
  },
  kitsune(c) {
    earsPointy(c, c.pal.belly, 0.44, 0.3, 0.2);
    tailFluffy(c, c.pal.fluff, c.pal.belly, 3, 0.68);
    snout(c, c.pal.belly, c.pal.b, 0.3);
    c.features.push('forehead-gem');
    shard(c.inner, glowMat(c.pal.crystal, 0.9), 0, 0.9, 0.44, 0.07, [0.8, 1.3, 0.6]);
    eyePatches(c, c.pal.a);
  },
  axolotl(c) {
    gills(c, c.pal.cheek);
    tailFin(c, c.pal.a, c.pal.cheek);
    fins(c, c.pal.a);
    bellyPatch(c, c.pal.belly, 0.4, 0.3);
    spots(c, c.pal.a, 6, 5);
  },
  capybara(c) {
    earsRound(c, c.pal.b, 0.11, 0.3, 0.96);
    snout(c, c.pal.a, c.pal.b, 0.42);
    c.features.push('orange-hat');
    ball(c.inner, mat('#ff9a2a', { roughness: 0.45 }), 0, 1.06, 0.02, 0.14);
    cone(c.inner, mat('#3a9a4a'), 0.05, 1.22, 0.02, 0.05, 0.14, [1, 1, 0.35], [0, 0, -0.7], 6);
    bellyPatch(c, c.pal.belly, 0.36, 0.3);
  },
  redpanda(c) {
    earsPointy(c, c.pal.belly, 0.3, 0.34, 0.42);
    eyePatches(c, c.pal.belly);
    tailFluffy(c, c.pal.b, c.pal.a, 1, 0.66);
    stripes(c, c.pal.b, 2, 0.42);
    snout(c, c.pal.belly, c.pal.b, 0.28);
  },
  penguin(c) {
    bellyPatch(c, '#ffffff', 0.46, 0.34);
    beak(c, c.pal.crystal, 0.85);
    fins(c, c.pal.b);
    c.features.push('scarf');
    torus(c.inner, mat(c.pal.cheek, { roughness: 0.8 }), 0, 0.8, 0.05, 0.36, 0.075, [1, 1, 0.95], [Math.PI / 2.15, 0, 0]);
    box(c.inner, mat(c.pal.cheek, { roughness: 0.8 }), 0.3, 0.58, 0.3, 0.14, 0.3, 0.05, [0.15, 0.2, 0.1]);
    crestFeathers(c, [c.pal.crystal], 0.22);
  },
  owl(c) {
    earsPointy(c, c.pal.a, 0.3, 0.36, 0.5);
    eyePatches(c, c.pal.belly);
    beak(c, c.pal.crystal, 0.8);
    wingsFeather(c, c.pal.b, c.pal.a, 0.44, 0.62);
    bellyPatch(c, c.pal.belly, 0.36, 0.27);
    spots(c, c.pal.b, 8, 2);
  },
  jellyfish(c) {
    c.features.push('translucent-dome');
    tentacles(c, c.pal.aura, 7, 0.42);
    c.features.push('inner-glow');
    ball(c.inner, glowMat(c.pal.crystal, 0.9), 0, 0.62, 0, 0.2, [1, 0.85, 1]);
    spots(c, c.pal.crystal, 8, 4);
    antennae(c, c.pal.a, c.pal.crystal);
  },
  robot(c) {
    c.features.push('antenna-dish');
    cyl(c.inner, mat(c.pal.b, { metalness: 0.55, roughness: 0.3 }), 0, 1.12, 0, 0.025, 0.025, 0.26);
    ball(c.inner, glowMat(c.pal.crystal, 1), 0, 1.3, 0, 0.07);
    c.features.push('ear-dials');
    for (const side of [-1, 1]) {
      cyl(c.inner, mat(c.pal.crystal, { metalness: 0.5, roughness: 0.3 }), side * 0.52, 0.62, 0,
        0.11, 0.11, 0.09, [1, 1, 1], [0, 0, Math.PI / 2]);
    }
    c.features.push('chest-panel');
    box(c.inner, mat(c.pal.b, { metalness: 0.4, roughness: 0.35 }), 0, 0.42, 0.44, 0.34, 0.26, 0.07);
    shard(c.inner, glowMat(c.pal.aura, 1), 0, 0.44, 0.5, 0.08, [0.9, 1.25, 0.5]);
    ball(c.inner, glowMat('#ff6a6a', 0.9), -0.11, 0.33, 0.49, 0.032);
    ball(c.inner, glowMat('#6aff8a', 0.9), 0.11, 0.33, 0.49, 0.032);
    stripes(c, c.pal.b, 2, 0.86);
  },
  alien(c) {
    antennae(c, c.pal.b, c.pal.crystal, true);
    c.features.push('third-eye');
    ball(c.inner, mat('#ffffff', { roughness: 0.25 }), 0, 0.88, 0.42, 0.085, [1, 1.2, 0.55]);
    ball(c.inner, glowMat(c.pal.iris, 0.6), 0, 0.88, 0.49, 0.045, [1, 1.25, 0.5]);
    fins(c, c.pal.a);
    spots(c, c.pal.crystal, 10, 6);
    bellyPatch(c, c.pal.belly, 0.38, 0.27);
  },
  dinosaur(c) {
    spikesBack(c, c.pal.crystal, 6);
    horns(c, c.pal.belly, 0.22, 0.2, 0.15);
    tailFluffy(c, c.pal.fluff, c.pal.crystal, 1, 0.5);
    snout(c, c.pal.belly, c.pal.b, 0.38);
    bellyPatch(c, c.pal.belly, 0.38, 0.29);
    spots(c, c.pal.b, 8, 7);
  },
  seahorse(c) {
    c.features.push('snout-tube');
    cyl(c.inner, mat(c.pal.a), 0, 0.52, 0.52, 0.055, 0.085, 0.3, [1, 1, 1], [Math.PI / 2.2, 0, 0]);
    ball(c.inner, mat(c.pal.cheek), 0, 0.5, 0.68, 0.06, [1, 1, 0.7]);
    crestFeathers(c, [c.pal.crystal, c.pal.aura, c.pal.crystal], 0.34);
    fins(c, c.pal.aura);
    tailCurl(c, c.pal.fluff, c.pal.crystal);
    stripes(c, c.pal.aura, 4, 0.86);
    bellyPatch(c, c.pal.belly, 0.38, 0.26);
  },
  golem(c) {
    c.features.push('crystal-crown');
    for (const [x, h, tilt] of [[0, 0.52, 0], [-0.24, 0.36, 0.4], [0.24, 0.4, -0.4], [-0.12, 0.3, 0.2], [0.13, 0.28, -0.2]]) {
      shard(c.inner, glowMat(c.pal.crystal, 0.65), x, 1.02 + h * 0.32, -0.04, 0.13, [0.75, h / 0.26, 0.75], [0, 0, tilt]);
    }
    c.features.push('shoulder-crystals');
    for (const side of [-1, 1]) {
      shard(c.inner, glowMat(c.pal.aura, 0.55), side * 0.5, 0.82, -0.08, 0.15, [0.8, 1.7, 0.8], [0, 0, side * -0.45]);
    }
    c.features.push('core-gem');
    shard(c.inner, glowMat(c.pal.crystal, 1), 0, 0.44, 0.46, 0.11, [0.9, 1.35, 0.55]);
    spots(c, c.pal.b, 7, 8);
  },
  mushroom(c) {
    c.features.push('mushroom-cap');
    ball(c.inner, mat(c.pal.b, { roughness: 0.45 }), 0, 0.92, 0, 0.52, [1.12, 0.55, 1.12]);
    for (const [x, z, r] of [[0, 0.18, 0.11], [-0.3, -0.05, 0.085], [0.32, -0.1, 0.095], [-0.14, 0.34, 0.07], [0.18, 0.3, 0.06], [0, -0.34, 0.08]]) {
      ball(c.inner, mat('#ffffff', { roughness: 0.5 }), x, 1.13 - Math.abs(x) * 0.22, z, r, [1, 0.45, 1]);
    }
    bellyPatch(c, c.pal.belly, 0.42, 0.31);
    c.features.push('leaf-scarf');
    torus(c.inner, mat('#4ac85a', { roughness: 0.7 }), 0, 0.72, 0.04, 0.34, 0.06, [1, 1, 0.95], [Math.PI / 2.1, 0, 0]);
  },
  bee(c) {
    stripes(c, c.pal.b, 3, 0.74);
    wingsRound(c, '#dff4ff', c.pal.crystal, 0.27);
    antennae(c, c.pal.b, c.pal.crystal);
    c.features.push('stinger');
    cone(c.inner, mat(c.pal.b), 0, 0.36, -0.56, 0.09, 0.26, [1, 1, 1], [-Math.PI / 2.2, 0, 0], 10);
    bellyPatch(c, c.pal.belly, 0.36, 0.24);
  },
  butterfly(c) {
    wingsRound(c, c.pal.aura, c.pal.crystal, 0.38);
    antennae(c, c.pal.b, c.pal.crystal, true);
    stripes(c, c.pal.b, 2, 0.6);
    spots(c, c.pal.crystal, 6, 9);
    crestFeathers(c, [c.pal.cheek, c.pal.aura, c.pal.cheek], 0.3);
  },
  turtle(c) {
    shellBack(c, c.pal.b, c.pal.a);
    bellyPatch(c, c.pal.belly, 0.4, 0.3);
    c.features.push('head-sprout');
    cyl(c.inner, mat('#3a9a4a'), 0, 1.04, 0.08, 0.02, 0.026, 0.16);
    ball(c.inner, mat('#4ac85a'), -0.07, 1.14, 0.08, 0.07, [1.25, 0.45, 0.7], [0, 0, 0.5]);
    ball(c.inner, mat('#6ae87a'), 0.07, 1.16, 0.08, 0.07, [1.25, 0.45, 0.7], [0, 0, -0.5]);
    fins(c, c.pal.a);
  },
  frog(c) {
    c.features.push('eye-stalks');
    for (const side of [-1, 1]) {
      cyl(c.inner, mat(c.pal.fluff), side * 0.22, 0.98, 0.14, 0.07, 0.09, 0.2);
    }
    bellyPatch(c, c.pal.belly, 0.38, 0.32);
    spots(c, c.pal.b, 8, 10);
    c.features.push('lily-pad');
    cyl(c.inner, mat('#3a9a4a', { roughness: 0.6 }), 0.26, 1.02, -0.1, 0.2, 0.2, 0.035, [1, 1, 1], [0.15, 0, -0.2], 18);
    ball(c.inner, mat(c.pal.cheek), 0.26, 1.08, -0.1, 0.06, [1, 0.75, 1]);
  },
  cat(c) {
    earsPointy(c, c.pal.cheek, 0.36, 0.31, 0.24);
    tailCurl(c, c.pal.fluff, c.pal.belly);
    c.features.push('whiskers');
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i += 1) {
        cyl(c.inner, mat('#ffffff', { roughness: 0.4 }), side * 0.42, 0.48 - i * 0.05, 0.42,
          0.008, 0.008, 0.3, [1, 1, 1], [0, side * 0.5, Math.PI / 2 + side * (i - 1) * 0.16]);
      }
    }
    c.features.push('bell-collar');
    torus(c.inner, mat(c.pal.b), 0, 0.74, 0.06, 0.35, 0.045, [1, 1, 0.95], [Math.PI / 2.12, 0, 0]);
    ball(c.inner, glowMat(c.pal.crystal, 0.7), 0, 0.62, 0.42, 0.065);
    stripes(c, c.pal.b, 2, 0.9);
  },
  dog(c) {
    earsLong(c, c.pal.b, 0.5, 1);
    snout(c, c.pal.belly, c.pal.b, 0.36);
    tailCurl(c, c.pal.fluff, c.pal.belly);
    spots(c, c.pal.b, 5, 11);
    c.features.push('bandana');
    torus(c.inner, mat(c.pal.cheek, { roughness: 0.8 }), 0, 0.72, 0.06, 0.36, 0.06, [1, 1, 0.95], [Math.PI / 2.12, 0, 0]);
    cone(c.inner, mat(c.pal.cheek, { roughness: 0.8 }), 0, 0.52, 0.42, 0.13, 0.26, [1.15, 1, 0.3], [Math.PI, 0, 0], 4);
  },
  bunny(c) {
    earsLong(c, c.pal.fluff, 0.66, 0);
    c.features.push('cotton-tail');
    ball(c.inner, mat('#ffffff', { roughness: 0.85 }), 0, 0.36, -0.5, 0.16);
    snout(c, c.pal.belly, c.pal.cheek, 0.26);
    c.features.push('carrot');
    cone(c.inner, mat('#ff8a2a'), 0.34, 0.3, 0.38, 0.07, 0.3, [1, 1, 1], [0.6, 0, 2.6], 10);
    cone(c.inner, mat('#3a9a4a'), 0.46, 0.42, 0.34, 0.05, 0.16, [1, 1, 0.4], [0, 0, -0.9], 6);
    bellyPatch(c, c.pal.belly, 0.38, 0.28);
  },
  bear(c) {
    earsRound(c, c.pal.fluff, 0.16, 0.33, 0.97);
    snout(c, c.pal.belly, c.pal.b, 0.38);
    bellyPatch(c, c.pal.belly, 0.38, 0.32);
    c.features.push('honey-pot');
    cyl(c.inner, mat('#a06a42', { roughness: 0.6 }), 0.36, 0.24, 0.34, 0.13, 0.16, 0.24);
    ball(c.inner, glowMat('#ffb02a', 0.35), 0.36, 0.37, 0.34, 0.12, [1, 0.4, 1]);
    c.features.push('round-tail');
    ball(c.inner, mat(c.pal.fluff), 0, 0.34, -0.5, 0.14);
  },
  otter(c) {
    earsRound(c, c.pal.b, 0.1, 0.32, 0.95);
    snout(c, c.pal.belly, c.pal.b, 0.34);
    tailFluffy(c, c.pal.b, c.pal.b, 1, 0.7);
    bellyPatch(c, c.pal.belly, 0.4, 0.3);
    c.features.push('held-shell');
    ball(c.inner, mat(c.pal.crystal, { roughness: 0.35 }), 0, 0.34, 0.48, 0.13, [1.1, 0.8, 0.55]);
    torus(c.inner, mat(c.pal.aura), 0, 0.34, 0.54, 0.07, 0.022, [1, 1, 1], [0, 0, 0], Math.PI * 1.5);
  },
  crab(c) {
    claws(c, c.pal.b);
    c.features.push('eye-stalks');
    for (const side of [-1, 1]) {
      cyl(c.inner, mat(c.pal.b), side * 0.2, 0.98, 0.16, 0.035, 0.045, 0.22, [1, 1, 1], [0, 0, side * -0.2]);
    }
    bellyPatch(c, c.pal.belly, 0.38, 0.3);
    spots(c, c.pal.a, 7, 12);
    c.features.push('starfish-hat');
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      cone(c.inner, mat(c.pal.crystal), Math.cos(a) * 0.11, 1.04, -0.08 + Math.sin(a) * 0.11,
        0.05, 0.2, [1, 1, 0.55], [Math.sin(a) * 1.35, 0, -Math.cos(a) * 1.35], 6);
    }
  },
  bat(c) {
    earsPointy(c, c.pal.cheek, 0.42, 0.29, 0.18);
    wingsBat(c, c.pal.b, c.pal.aura);
    c.features.push('fangs');
    for (const side of [-1, 1]) {
      cone(c.inner, mat('#ffffff', { roughness: 0.3 }), side * 0.09, 0.4, 0.5, 0.032, 0.13, [1, 1, 0.7], [Math.PI, 0, 0], 8);
    }
    bellyPatch(c, c.pal.belly, 0.38, 0.27);
    crestFeathers(c, [c.pal.aura], 0.26);
  },
  panda(c) {
    earsRound(c, c.pal.b, 0.16, 0.34, 0.98);
    eyePatches(c, c.pal.b);
    snout(c, c.pal.belly, c.pal.b, 0.3);
    c.features.push('bamboo');
    cyl(c.inner, mat('#4a9a3a'), 0.4, 0.42, 0.36, 0.045, 0.045, 0.62, [1, 1, 1], [0.2, 0, 0.35]);
    ball(c.inner, mat('#6ac85a'), 0.52, 0.68, 0.32, 0.09, [1.5, 0.4, 0.7], [0, 0, -0.7]);
    ball(c.inner, mat('#4ac85a'), 0.46, 0.56, 0.38, 0.08, [1.4, 0.4, 0.7], [0, 0, 0.6]);
    bellyPatch(c, c.pal.belly, 0.36, 0.29);
  },
  koala(c) {
    earsRound(c, c.pal.fluff, 0.21, 0.42, 0.9);
    c.features.push('big-nose');
    ball(c.inner, mat(c.pal.b, { roughness: 0.35 }), 0, 0.56, 0.48, 0.11, [0.85, 1.25, 0.65]);
    bellyPatch(c, c.pal.belly, 0.38, 0.3);
    c.features.push('eucalyptus');
    cyl(c.inner, mat('#5a8a5a'), -0.4, 0.44, 0.34, 0.03, 0.03, 0.5, [1, 1, 1], [0.15, 0, -0.4]);
    for (let i = 0; i < 3; i += 1) {
      ball(c.inner, mat('#8ac8a8'), -0.48 - i * 0.03, 0.58 + i * 0.13, 0.32, 0.075, [1, 1.25, 0.4], [0, 0, 0.5 - i * 0.4]);
    }
  },
  deer(c) {
    c.features.push('antlers');
    for (const side of [-1, 1]) {
      cyl(c.inner, mat(c.pal.belly, { roughness: 0.5 }), side * 0.3, 1.16, -0.04, 0.028, 0.04, 0.44,
        [1, 1, 1], [0, 0, side * -0.5]);
      cyl(c.inner, mat(c.pal.belly, { roughness: 0.5 }), side * 0.42, 1.3, -0.04, 0.02, 0.03, 0.26,
        [1, 1, 1], [0, 0, side * -1.05]);
      cyl(c.inner, mat(c.pal.belly, { roughness: 0.5 }), side * 0.36, 1.42, -0.04, 0.018, 0.026, 0.22,
        [1, 1, 1], [0, 0, side * 0.25]);
    }
    earsPointy(c, c.pal.belly, 0.3, 0.38, 0.75);
    snout(c, c.pal.belly, c.pal.b, 0.3);
    spots(c, '#ffffff', 9, 13);
    c.features.push('flower-crown');
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ball(c.inner, mat(i % 2 ? c.pal.cheek : c.pal.crystal), Math.cos(a) * 0.2, 1.02, 0.08 + Math.sin(a) * 0.16, 0.055);
    }
  },
  octopus(c) {
    tentacles(c, c.pal.fluff, 8, 0.3);
    spots(c, c.pal.a, 9, 14);
    c.features.push('sailor-hat');
    cyl(c.inner, mat('#ffffff', { roughness: 0.6 }), 0, 1.04, 0, 0.24, 0.28, 0.13, [1, 1, 1], [0.08, 0, 0.06], 20);
    torus(c.inner, mat(c.pal.b), 0, 0.99, 0, 0.27, 0.035, [1, 1, 1], [Math.PI / 2, 0, 0]);
    bellyPatch(c, c.pal.belly, 0.42, 0.26);
  },
  snail(c) {
    shellBack(c, c.pal.aura, c.pal.crystal);
    c.features.push('eye-stalks');
    for (const side of [-1, 1]) {
      cyl(c.inner, mat(c.pal.fluff), side * 0.17, 1.08, 0.16, 0.032, 0.042, 0.34, [1, 1, 1], [-0.25, 0, side * -0.28]);
    }
    bellyPatch(c, c.pal.belly, 0.38, 0.28);
    spots(c, c.pal.a, 6, 15);
  },
  hedgehog(c) {
    c.features.push('quills');
    for (let i = 0; i < 26; i += 1) {
      const a = (i / 26) * Math.PI * 2;
      const y = 0.42 + ((i * 29) % 50) / 100;
      if (Math.sin(a) > 0.55 && y < 0.8) continue; // keep the face clear
      const r = 0.47 * Math.sqrt(Math.max(0.12, 1 - ((y - BODY_Y) / 0.56) ** 2));
      cone(c.inner, mat(i % 2 ? c.pal.b : c.pal.a, { roughness: 0.65 }),
        Math.cos(a) * r, y, Math.sin(a) * r, 0.055, 0.24, [1, 1, 1],
        [Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15], 7);
    }
    earsRound(c, c.pal.fluff, 0.1, 0.3, 0.94);
    snout(c, c.pal.belly, c.pal.cheek, 0.3);
    bellyPatch(c, c.pal.belly, 0.38, 0.28);
  },
  peacock(c) {
    c.features.push('tail-fan');
    for (let i = -3; i <= 3; i += 1) {
      const a = i * 0.34;
      ball(c.inner, mat(i % 2 ? c.pal.aura : c.pal.b), Math.sin(a) * 0.62, 0.78 + Math.cos(a) * 0.34, -0.42,
        0.17, [0.62, 1.9, 0.22], [0.25, 0, -a]);
      ball(c.inner, glowMat(c.pal.crystal, 0.55), Math.sin(a) * 0.68, 1.02 + Math.cos(a) * 0.36, -0.36, 0.07, [1, 1.35, 0.4]);
    }
    crestFeathers(c, [c.pal.crystal, c.pal.aura, c.pal.crystal], 0.36);
    beak(c, c.pal.crystal, 0.8);
    wingsFeather(c, c.pal.b, c.pal.aura, 0.4, 0.6);
    bellyPatch(c, c.pal.belly, 0.4, 0.27);
  },
  'crystalpuff-amethyst'(c) { crystalPuff(c, 'amethyst'); },
  'crystalpuff-rose'(c) { crystalPuff(c, 'rose'); },
  'crystalpuff-aqua'(c) { crystalPuff(c, 'aqua'); },
};

export const PET3D_ARCHETYPES = Object.keys(BUILDERS);

/* Body silhouette per archetype: [x, y, z] scale of the round body,
   plus a kind for non-sphere bodies. */
const BODY_SHAPE = {
  penguin: { s: [0.88, 1.14, 0.92] },
  owl: { s: [0.96, 1.08, 0.94] },
  jellyfish: { s: [1.06, 0.92, 1.06], kind: 'translucent' },
  robot: { s: [0.94, 1.0, 0.9], kind: 'box' },
  golem: { s: [1.04, 1.02, 0.96], kind: 'rock' },
  capybara: { s: [1.12, 0.9, 1.0] },
  crab: { s: [1.18, 0.82, 0.98] },
  turtle: { s: [1.02, 0.88, 1.0] },
  frog: { s: [1.12, 0.84, 1.0] },
  octopus: { s: [1.0, 1.06, 1.0] },
  snail: { s: [0.94, 0.96, 1.04] },
  seahorse: { s: [0.86, 1.12, 0.9] },
  mushroom: { s: [0.84, 1.0, 0.84] },
  alien: { s: [0.92, 1.1, 0.94] },
  peacock: { s: [0.9, 1.06, 0.94] },
  'crystalpuff-amethyst': { s: [1, 1, 0.96], kind: 'crystalfluff' },
  'crystalpuff-rose': { s: [1.04, 0.96, 0.98], kind: 'crystalfluff' },
  'crystalpuff-aqua': { s: [0.96, 1.05, 0.96], kind: 'crystalfluff' },
};

/**
 * Build one 3D pet from its species record. Palette comes from the
 * species (body/fluff/belly/cheek/iris/crystal/aura) so rarity and
 * shiny tints from hollow.js still show through.
 */
export function buildPet3D(species) {
  const pal = {
    a: species.body?.[0] || '#ffd6ec',
    b: species.body?.[1] || '#a86ae8',
    fluff: species.fluff || species.body?.[0] || '#ffd6ec',
    belly: species.belly || '#fff6fb',
    cheek: species.cheek || '#ff9ac8',
    iris: species.iris || '#4a2a6a',
    crystal: species.crystal || '#ffe27a',
    aura: species.aura || '#ffb3d9',
  };
  const archetype = BUILDERS[species.pet3d] ? species.pet3d : 'cat';

  const pivot = new THREE.Group();
  const root = new THREE.Group();
  const inner = new THREE.Group();
  pivot.add(root);
  root.add(inner);
  inner.position.y = 0.02;
  pivot.scale.setScalar(1.3);
  // A 3D pet is a finished character: collection cards draw it as-is
  // instead of painting a skin picture over it.
  pivot.userData.keepLook = true;
  pivot.userData.pet3d = archetype;

  const shape = BODY_SHAPE[archetype] || { s: [1, 1, 1] };
  const mats = {
    main: mat(pal.fluff, { roughness: 0.6 }),
    dark: mat(pal.b, { roughness: 0.6 }),
    light: mat(pal.a, { roughness: 0.6 }),
  };
  const c = { inner, pal, mats, features: [] };

  // Body with a darker cartoon outline shell + a glossy top highlight,
  // so the form reads dimensional from every camera angle.
  let body;
  if (shape.kind === 'box') {
    body = box(inner, mat(pal.fluff, { metalness: 0.35, roughness: 0.35 }), 0, BODY_Y, 0, 0.88, 0.92, 0.82);
    box(inner, mat(pal.b, { metalness: 0.4, roughness: 0.35 }), 0, BODY_Y + 0.48, 0, 0.7, 0.1, 0.64);
    c.features.push('box-body');
  } else if (shape.kind === 'crystalfluff') {
    body = part(inner, new THREE.IcosahedronGeometry(0.5, 1),
      mat(pal.fluff, {
        transparent: true, opacity: 0.8, roughness: 0.14, metalness: 0.12,
        flatShading: true, emissive: new THREE.Color(pal.crystal).multiplyScalar(0.35),
        emissiveIntensity: 0.5,
      }), 0, BODY_Y, 0, shape.s);
    const outline = part(inner, new THREE.IcosahedronGeometry(0.5, 1),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(pal.b).multiplyScalar(0.72), side: THREE.BackSide,
      }), 0, BODY_Y, 0, [shape.s[0] * 1.045, shape.s[1] * 1.045, shape.s[2] * 1.045]);
    outline.castShadow = false;
    outline.receiveShadow = false;
    c.features.push('faceted-body', 'outline');
  } else if (shape.kind === 'rock') {
    body = part(inner, new THREE.DodecahedronGeometry(0.54, 0),
      mat(pal.fluff, { roughness: 0.85, flatShading: true }), 0, BODY_Y, 0, shape.s);
    c.features.push('rock-body');
  } else {
    const bodyMat = shape.kind === 'translucent'
      ? mat(pal.fluff, { transparent: true, opacity: 0.78, roughness: 0.18 })
      : mats.main;
    body = ball(inner, bodyMat, 0, BODY_Y, 0, 0.5, shape.s);
    const outline = ball(inner, new THREE.MeshBasicMaterial({
      color: new THREE.Color(pal.b).multiplyScalar(0.72), side: THREE.BackSide,
    }), 0, BODY_Y, 0, 0.5, [shape.s[0] * 1.045, shape.s[1] * 1.045, shape.s[2] * 1.045]);
    outline.castShadow = false;
    outline.receiveShadow = false;
    c.features.push('outline');
  }
  body.name = 'pet3d-body';
  // Specular highlight blob high on the front-left of the body.
  const highlight = ball(inner, new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false,
  }), -0.2, BODY_Y + 0.3, 0.4, 0.13, [1, 1.5, 0.4], [0, 0, 0.5]);
  highlight.castShadow = false;
  highlight.receiveShadow = false;
  c.features.push('highlight');

  // Archetype silhouette: ears/horns/wings/tails/markings/accessories.
  BUILDERS[archetype](c);

  // Face: big shiny eyes (rigged for blinking), cheeks, smile.
  // Stalk-eyed pets carry their eyes up on the stalks instead.
  const stalkEyes = ['frog', 'crab', 'snail'].includes(archetype);
  const eyeY = stalkEyes ? (archetype === 'snail' ? 1.28 : 1.12) : 0.66;
  const eyeX = archetype === 'alien' ? 0.23 : 0.21;
  const eyeR = archetype === 'alien' ? 0.145 : 0.115;
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.set(side * eyeX, eyeY, stalkEyes ? 0.2 : 0.44);
    eye.userData.eyeRig = true;
    ball(eye, mat('#ffffff', { roughness: 0.22 }), 0, 0, 0, eyeR, [0.92, 1.18, 0.55]);
    ball(eye, mat(pal.iris, { roughness: 0.25 }), 0, -0.01, eyeR * 0.42, eyeR * 0.58, [0.9, 1.15, 0.5]);
    ball(eye, mat('#1a0c22', { roughness: 0.2 }), 0, -0.01, eyeR * 0.62, eyeR * 0.32, [0.9, 1.15, 0.5]);
    const sparkle = ball(eye, new THREE.MeshBasicMaterial({ color: 0xffffff }),
      -eyeR * 0.28, eyeR * 0.34, eyeR * 0.78, eyeR * 0.2);
    sparkle.castShadow = false;
    inner.add(eye);
    eyes.push(eye);
    if (!stalkEyes) {
      ball(inner, mat(pal.cheek, { roughness: 0.8 }), side * 0.36, 0.5, 0.4, 0.085, [1, 0.65, 0.4]);
    }
  }
  if (!['penguin', 'owl', 'phoenix', 'peacock', 'seahorse', 'koala'].includes(archetype)) {
    torus(inner, mat('#5a2a3a', { roughness: 0.5 }), 0, 0.47, 0.47, 0.085, 0.018,
      [1, 0.8, 0.6], [0.25, 0, Math.PI], Math.PI);
  }

  // Paws + feet rigged for animatePuffle (tuck in while spin-dashing).
  const paws = [];
  const feet = [];
  const flipper = ['penguin', 'axolotl', 'seahorse', 'turtle'].includes(archetype);
  for (const side of [-1, 1]) {
    const paw = ball(inner, flipper ? mats.dark : mats.main, side * 0.48, 0.42, 0.14, 0.11,
      flipper ? [0.45, 1.25, 0.8] : [0.85, 1.05, 0.85], [0, 0, side * (flipper ? 0.5 : 0.25)]);
    paw.userData.rest = paw.position.clone();
    paws.push(paw);
    const foot = ball(inner, mats.dark, side * 0.21, 0.07, 0.26, 0.13, [1, 0.62, 1.3]);
    foot.userData.rest = foot.position.clone();
    feet.push(foot);
  }
  // Crest group the hop animation nods; holds a soft tuft when the
  // archetype has no crown feature of its own.
  const crest = new THREE.Group();
  crest.position.set(0, 0.98, 0.04);
  if (!c.features.some((f) => ['crest', 'spiral-horn', 'antennae', 'mushroom-cap', 'crystal-crown', 'antlers', 'tail-fan', 'tall-shard-crest', 'petal-gem-ears', 'droplet-fin-crest'].includes(f))) {
    for (let i = -1; i <= 1; i += 1) {
      cone(crest, mats.light, i * 0.09, 0.1 - Math.abs(i) * 0.035, 0, 0.07, 0.24 - Math.abs(i) * 0.05,
        [1, 1, 0.65], [-0.3, 0, -i * 0.55], 8);
    }
    c.features.push('tuft');
  }
  inner.add(crest);

  // Spin-dash aura: glow shell + speed rings, shown only while rolling
  // (animatePuffle toggles it), tinted with the pet's own aura colour.
  const spinAura = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), new THREE.MeshBasicMaterial({
    color: pal.aura, transparent: true, opacity: 0.13,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  const ringMat = new THREE.MeshBasicMaterial({
    color: pal.crystal, transparent: true, opacity: 0.4,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.02, 8, 32), ringMat);
  ring1.rotation.y = Math.PI / 2;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.016, 8, 32), ringMat);
  ring2.rotation.set(Math.PI / 3, Math.PI / 2, 0);
  spinAura.add(shell, ring1, ring2);
  spinAura.position.y = BODY_Y;
  spinAura.visible = false;
  inner.add(spinAura);
  c.features.push('spin-aura');

  // Aura glow + soft ground shadow (dimensional grounding).
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softTexture(), color: pal.aura, transparent: true, opacity: 0.32,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  aura.scale.setScalar(2.0);
  aura.position.set(0, BODY_Y + 0.06, -0.12);
  inner.add(aura);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softTexture(), color: pal.crystal, transparent: true, opacity: 0.2,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glow.scale.setScalar(0.85);
  glow.position.set(0, BODY_Y + 0.42, 0.3);
  inner.add(glow);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({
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
    orbit: new THREE.Group(),
    crystal,
    glow,
    shadow,
    speciesId: species.id,
    genome: species.genome || null,
    // Own ears/horns/crown: no realm hat on top.
    headMark: true,
    pet3d: archetype,
    features: c.features,
    rig: { eyes, paws, feet, crest },
    spinAura,
    anim: { blinkT: 0, nextBlink: 1.5 + Math.random() * 2.5 },
  };
}
