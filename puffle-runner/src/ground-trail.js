/**
 * The painted ground trail: a bright ribbon laid flat on the track surface
 * behind the runner, following the exact path they took (lane changes and
 * turns included), tapering and fading out at the tail.
 *
 * One GroundTrail per runner (the player and each teamed pet). Points are
 * recorded by distance travelled, with the track height at that spot, so the
 * ribbon hugs slopes instead of floating or clipping through the ground.
 */
import * as THREE from 'three';
import { groundTrailStrip } from './rush-features.js';

export class GroundTrail {
  constructor(scene, { maxPoints = 90, width = 0.62, spacing = 0.32 } = {}) {
    this.maxPoints = maxPoints;
    this.width = width;
    this.spacing = spacing;
    this.points = [];
    this.carry = 0;
    this.last = null;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPoints * 2 * 3), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(maxPoints * 2 * 4), 4));
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array((maxPoints - 1) * 6), 1));
    geometry.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  clear() {
    this.points = [];
    this.last = null;
    this.carry = 0;
    this.mesh.visible = false;
    this.mesh.geometry.setDrawRange(0, 0);
  }

  /**
   * Record the runner at (x, groundY, z). A jump in position (teleport,
   * level reset, portal) restarts the ribbon instead of streaking across
   * the track. While airborne the ribbon pauses: paint only lands where
   * the runner actually touches the ground.
   */
  push(x, groundY, z, grounded = true) {
    if (!grounded) {
      this.last = null;
      return;
    }
    if (this.last) {
      const moved = Math.hypot(x - this.last.x, z - this.last.z);
      if (moved > 4) {
        this.clear();
      } else {
        this.carry += moved;
        if (this.carry < this.spacing) return;
        this.carry = 0;
      }
    }
    this.last = { x, z };
    this.points.push({ x, y: groundY, z });
    if (this.points.length > this.maxPoints) this.points.shift();
  }

  /** Rebuild the ribbon for this frame in the trail's colours and style. */
  update(trail, time = 0) {
    if (this.points.length < 2) {
      this.mesh.visible = false;
      return;
    }
    const strip = groundTrailStrip(this.points, {
      colors: trail?.colors?.length ? trail.colors : [0xffffff],
      width: this.width,
      effect: trail?.effect || 'ribbon',
      time,
    });
    const geometry = this.mesh.geometry;
    geometry.attributes.position.array.set(strip.positions);
    geometry.attributes.color.array.set(strip.colors);
    geometry.index.array.set(strip.indices);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
    geometry.index.needsUpdate = true;
    geometry.setDrawRange(0, strip.indices.length);
    this.mesh.visible = true;
  }

  dispose(scene) {
    scene?.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
