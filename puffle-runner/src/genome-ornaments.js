import * as THREE from 'three';

/**
 * Build a lightweight, cosmetic 3D mutation ornament set for a hatched Puffle.
 * All pieces live under the character's inner rig, so they follow rolling,
 * squash, bounce and spin poses without touching gameplay stats.
 */
export function addGenomeOrnaments(parent, species) {
  const mutation = species?.genome?.genes?.mutation;
  if (!mutation || !parent) return null;
  const accent = species.geneticAccent || species.fluff || species.aura || '#b8a2ff';
  const group = new THREE.Group();
  group.name = 'puffleGenomeMutation';
  group.userData.noSkin = true;
  const solid = new THREE.MeshStandardMaterial({
    color: accent, roughness: 0.28, metalness: mutation === 'crystal-crest' ? 0.18 : 0.02,
    emissive: new THREE.Color(accent), emissiveIntensity: mutation === 'glow-freckles' ? 0.42 : 0.12,
  });
  const soft = new THREE.MeshStandardMaterial({
    color: accent, roughness: 0.48, metalness: 0, side: THREE.DoubleSide,
    emissive: new THREE.Color(accent), emissiveIntensity: 0.2,
  });
  const add = (geometry, material, position, scale, rotation = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    mesh.userData.noSkin = true;
    group.add(mesh);
    return mesh;
  };

  if (mutation === 'crystal-crest') {
    for (let i = 0; i < 3; i += 1) {
      add(new THREE.OctahedronGeometry(0.105, 0), solid,
        [(i - 1) * 0.13, 0.91 + (i === 1 ? 0.08 : 0), 0.015],
        [0.72, i === 1 ? 1.5 : 1.12, 0.72], [0, 0, (i - 1) * -0.22]);
    }
  } else if (mutation === 'glow-freckles') {
    for (const [x, y, z, s] of [
      [-0.23, 0.57, 0.43, 0.75], [-0.16, 0.49, 0.48, 0.55],
      [0.23, 0.57, 0.43, 0.75], [0.16, 0.49, 0.48, 0.55],
      [-0.32, 0.68, 0.32, 0.48], [0.32, 0.68, 0.32, 0.48],
    ]) add(new THREE.SphereGeometry(0.035, 10, 8), solid, [x, y, z], [s, s, s]);
  } else if (mutation === 'fin-frills') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i += 1) {
        add(new THREE.ConeGeometry(0.09, 0.3, 6), soft,
          [side * (0.39 + i * 0.025), 0.48 + i * 0.13, -0.02],
          [0.52, 1, 0.28], [0, 0, side * (0.75 + i * 0.12)]);
      }
    }
  } else if (mutation === 'star-markings') {
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i += 1) {
      const radius = i % 2 ? 0.035 : 0.078;
      const a = Math.PI / 2 + i * Math.PI / 5;
      const x = Math.cos(a) * radius, y = Math.sin(a) * radius;
      if (!i) star.moveTo(x, y); else star.lineTo(x, y);
    }
    star.closePath();
    for (const [x, y, z, s] of [[-0.3, 0.72, 0.36, 1], [0.3, 0.72, 0.36, 1], [0, 0.91, 0.25, 0.7]]) {
      add(new THREE.ShapeGeometry(star), soft, [x, y, z], [s, s, s], [0, 0, 0]);
    }
  } else if (mutation === 'soft-horns') {
    for (const side of [-1, 1]) {
      add(new THREE.ConeGeometry(0.085, 0.28, 10), soft,
        [side * 0.29, 0.91, 0.02], [0.8, 1, 0.8], [0, 0, side * -0.42]);
    }
  } else if (mutation === 'petal-tuft') {
    for (let i = 0; i < 5; i += 1) {
      const angle = i * Math.PI * 2 / 5;
      add(new THREE.SphereGeometry(0.12, 12, 8), soft,
        [Math.cos(angle) * 0.1, 0.93 + Math.sin(angle) * 0.045, 0.02],
        [0.55, 1.35, 0.34], [0, 0, -angle]);
    }
    add(new THREE.SphereGeometry(0.065, 12, 10), solid, [0, 0.94, 0.08], [1, 1, 0.6]);
  } else {
    return null;
  }
  parent.add(group);
  return group;
}
