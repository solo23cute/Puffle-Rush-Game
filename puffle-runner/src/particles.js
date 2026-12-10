import * as THREE from 'three';

const VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (330.0 / max(0.001, -mv.z));
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  uniform sampler2D uMap;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float a = tex.a * vAlpha;
    if (a < 0.01) discard;
    vec3 c = pow(vColor * tex.rgb, vec3(0.4545));
    gl_FragColor = vec4(c, a);
  }
`;

/** One pooled additive particle cloud for the trail, pickups and impacts. */
export class Particles {
  constructor(scene, map, max = 900) {
    this.max = max;
    this.cursor = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.siz = new Float32Array(max);
    this.alp = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.span = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.size0 = new Float32Array(max);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.siz, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alp, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
    this.tmpColor = new THREE.Color();
  }

  spawn(x, y, z, vx, vy, vz, color, size, life, gravity = -3, drag = 1.8) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    const i3 = i * 3;
    this.pos[i3] = x;
    this.pos[i3 + 1] = y;
    this.pos[i3 + 2] = z;
    this.vel[i3] = vx;
    this.vel[i3 + 1] = vy;
    this.vel[i3 + 2] = vz;
    const c = this.tmpColor.set(color);
    this.col[i3] = c.r;
    this.col[i3 + 1] = c.g;
    this.col[i3 + 2] = c.b;
    this.size0[i] = size;
    this.siz[i] = size;
    this.life[i] = life;
    this.span[i] = life;
    this.alp[i] = 1;
    this.grav[i] = gravity;
    this.drag[i] = drag;
  }

  burst(x, y, z, count, { colors = [0xffffff], speed = 3, size = 0.7, life = 0.7, gravity = -4 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const up = Math.random() * 0.9 + 0.15;
      const r = Math.random() * speed;
      this.spawn(
        x,
        y,
        z,
        Math.cos(a) * r,
        up * speed * 0.85,
        Math.sin(a) * r,
        colors[(Math.random() * colors.length) | 0],
        size * 0.5 * (0.6 + Math.random() * 0.8),
        life * (0.7 + Math.random() * 0.6),
        gravity,
        2.1
      );
    }
  }

  clear() {
    this.life.fill(0);
    this.alp.fill(0);
    this.geo.attributes.aAlpha.needsUpdate = true;
  }

  update(dt) {
    const { pos, vel, life, span, alp, siz, size0, grav, drag } = this;
    for (let i = 0; i < this.max; i++) {
      if (life[i] <= 0) {
        if (alp[i] !== 0) alp[i] = 0;
        continue;
      }
      life[i] -= dt;
      const i3 = i * 3;
      const d = Math.max(0, 1 - drag[i] * dt);
      vel[i3] *= d;
      vel[i3 + 1] = vel[i3 + 1] * d + grav[i] * dt;
      vel[i3 + 2] *= d;
      pos[i3] += vel[i3] * dt;
      pos[i3 + 1] += vel[i3 + 1] * dt;
      pos[i3 + 2] += vel[i3 + 2] * dt;
      const t = Math.max(0, life[i] / span[i]);
      alp[i] = Math.min(1, t * 2.4);
      siz[i] = size0[i] * (0.55 + t * 0.55);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aColor.needsUpdate = true;
  }
}
