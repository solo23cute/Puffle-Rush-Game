import * as THREE from 'three';

/**
 * The fur patterns of the 100 Puffle styles. They are shared by the round
 * Puffle (painted into its vertex colours) and by the white character model
 * (painted into its coat picture).
 */
/**
 * Fur pattern mask for the 100 Puffle styles. Returns 0..1 across the body
 * surface, so the pattern is painted into the same vertex colours as the
 * gradient instead of needing a texture per style.
 */
export function patternMask(kind, x, y, z, scale) {
  const a = Math.atan2(z, x);
  // The densities climb from soft to fine. Compressing the top of the range
  // keeps the finest styles from shrinking below the fur mesh's resolution,
  // where they read as dirt instead of a pattern.
  const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
  switch (kind) {
    case 'stripes': return 0.5 + 0.5 * Math.sin(y * 15 * s + a * 0.3);
    case 'spots': return Math.max(0, Math.sin(x * 6 * s) * Math.sin(y * 7 * s) * Math.sin(z * 6 * s));
    case 'swirl': return 0.5 + 0.5 * Math.sin(a * 3.2 + y * 5.5 * s);
    case 'checker': return (Math.floor((a / (Math.PI * 2) + 0.5) * 4 * s) + Math.floor((y + 1) * 3.2 * s)) % 2 ? 1 : 0;
    case 'speckle': return Math.pow(Math.max(0, Math.sin(x * 7.5 * s) * Math.cos(z * 7 * s) * Math.sin(y * 6.5 * s)), 0.6);
    case 'waves': return 0.5 + 0.5 * Math.sin(y * 12 * s + Math.sin(a * 2.2) * 1.5);
    case 'rings': return 0.5 + 0.5 * Math.sin(y * 13 * s);
    case 'patches': return Math.sin(x * 3 * s) * Math.cos(z * 2.6 * s) + Math.sin(y * 3.4 * s) > 0.25 ? 1 : 0;
    case 'sparkle': return Math.pow(Math.max(0, Math.sin(x * 6.5 * s) * Math.sin(z * 7.5 * s) * Math.sin(y * 6 * s)), 3);
    // Plinko skins: soft bokeh discs, rainbow light streaks, dark doodle
    // blobs and gold star flecks.
    case 'bokeh': {
      const gx = x * 4.2 * s;
      const gy = y * 4.8 * s;
      const gz = z * 4.2 * s;
      const d = Math.hypot(gx - Math.round(gx), gy - Math.round(gy), gz - Math.round(gz));
      return d < 0.46 ? Math.pow(1 - d / 0.46, 0.8) : 0;
    }
    case 'streaks': return 0.5 + 0.5 * Math.sin(a * 22 * s);
    case 'doodle': return Math.sin(x * 5.5 * s) * Math.cos(z * 4.5 * s) + Math.sin(y * 5 * s) > 0.2 ? 1 : 0;
    case 'goldstars': return Math.pow(Math.max(0, Math.sin(x * 8 * s) * Math.sin(z * 9 * s) * Math.sin(y * 7 * s)), 2);
    // Candy skins: packed glossy jelly blobs and a fine sugar crust.
    case 'gummy': {
      const gx = x * 3.2 * s;
      const gy = y * 3.6 * s;
      const gz = z * 3.2 * s;
      const d = Math.hypot(gx - Math.round(gx), gy - Math.round(gy), gz - Math.round(gz));
      return d < 0.62 ? Math.pow(1 - d / 0.62, 0.55) : 0;
    }
    case 'sugared': return Math.pow(Math.max(0, Math.sin(x * 21 * s) * Math.sin(z * 23 * s) * Math.sin(y * 22 * s)), 5);
    // Cosmic skins: concentric rainbow bands that swirl around the body, and
    // dark oil-slick marble.
    case 'prismswirl': {
      const r = Math.hypot(x, y * 1.1, z);
      return 0.5 + 0.5 * Math.sin(r * 16 * s + a * 2.2);
    }
    case 'oilslick': return 0.5 + 0.5 * Math.sin(y * 7 * s + Math.sin(a * 2.6) * 2.4 + x * 3 * s);
    // Op-art wedges and molten veins.
    case 'sunburst': {
      const t = (a / (Math.PI * 2) + 0.5) * 22 * s;
      return t - Math.floor(t) < 0.5 ? 1 : 0;
    }
    case 'embervein': return Math.pow(Math.max(0, Math.sin(y * 8 * s + Math.sin(a * 3.2) * 3.1 + Math.sin(x * 2.4) * 1.6)), 10);
    // Light rain: soft vertical shafts, and the same in rose with bokeh dots.
    case 'lightfall': return Math.pow(0.5 + 0.5 * Math.sin(a * 14 * s), 2);
    case 'rosebeam': {
      const beams = Math.pow(0.5 + 0.5 * Math.sin(a * 12 * s), 3);
      const dots = Math.pow(Math.max(0, Math.sin(x * 9 * s) * Math.sin(y * 9 * s) * Math.sin(z * 9 * s)), 6);
      return Math.max(beams, dots);
    }
    // Long rainbow fur, soft pastel marble, a comet band with stars, and
    // layered translucent petals.
    case 'rainbowfleece': return Math.pow(0.5 + 0.5 * Math.sin(y * 20 * s + Math.sin(x * 4.2) * 2.6 + Math.sin(z * 3.1) * 1.4), 3);
    case 'pastelwisp': return Math.pow(0.5 + 0.5 * Math.sin(x * 3.6 * s + Math.sin(y * 3.2) * 2.2 + Math.sin(z * 2.4) * 1.6), 2);
    // A dense pelt of long rainbow fur: fine strands in soft S-curls.
    case 'prismpelt': return Math.pow(0.5 + 0.5 * Math.sin(y * 24 * s + Math.sin(a * 3.4 + y * 2.2) * 3.2), 0.65);
    // Three more long-fur coats: aurora curtains, sunset bands and candy floss.
    case 'aurorafur': return Math.pow(0.5 + 0.5 * Math.sin(a * 5.2 + y * 3.4 * s), 1.1);
    case 'sunsetfur': return Math.pow(0.5 + 0.5 * Math.sin((x + y * 0.8) * 7 * s), 0.9);
    case 'candyfur': return Math.pow(0.5 + 0.5 * Math.sin(a * 2.6 + y * 6 * s + Math.sin(x * 3) * 1.2), 0.8);
    case 'comettail': {
      const band = Math.exp(-Math.pow((x + y * 0.7 + 0.2) * 3.4 * s, 2));
      const stars = Math.pow(Math.max(0, Math.sin(x * 20 * s) * Math.sin(y * 21 * s) * Math.sin(z * 20 * s)), 5);
      return Math.max(band, stars);
    }
    case 'petalglow': {
      const petals = Math.sin(x * 8.5 * s) * Math.sin(y * 8.5 * s) + Math.sin(z * 8.5 * s) * Math.cos(x * 8.5 * s);
      return Math.pow(Math.max(0, petals), 1.6);
    }
    // Material coats: a night sky, soft mist and thin neon lines.
    case 'starfield': {
      const stars = Math.pow(Math.max(0, Math.sin(x * 17 * s) * Math.sin(y * 19 * s) * Math.sin(z * 18 * s)), 7);
      const nebula = Math.pow(0.5 + 0.5 * Math.sin(x * 2.6 * s + y * 3.1 * s + Math.sin(z * 2.2) * 1.8), 2);
      return Math.max(stars, nebula * 0.6);
    }
    case 'mist': return Math.pow(0.5 + 0.5 * Math.sin(y * 5 * s + Math.sin(a * 2.4 + y * 3) * 2.2), 1.4);
    case 'neonline': {
      const line = Math.abs(Math.sin(a * 9 * s + y * 4 * s));
      return line > 0.93 ? 1 : 0;
    }
    default: return 0;
  }
}

/** Picks the colour a multi-colour skin paints with, from its own palette. */
export function patternTint(kind, x, y, z, scale, palette) {
  if (kind === 'streaks') {
    const t = Math.atan2(z, x) / (Math.PI * 2) + 0.5;
    return palette[Math.min(palette.length - 1, Math.floor(t * palette.length))];
  }
  if (kind === 'prismswirl') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const r = Math.hypot(x, y * 1.1, z);
    const idx = Math.abs(Math.floor((r * 16 * s + Math.atan2(z, x) * 2.2) / Math.PI)) % palette.length;
    return palette[idx];
  }
  if (kind === 'oilslick') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const v = Math.sin(y * 7 * s + Math.sin(Math.atan2(z, x) * 2.6) * 2.4 + x * 3 * s);
    const idx = Math.abs(Math.floor((v + 1) * 0.5 * palette.length)) % palette.length;
    return palette[idx];
  }
  if (kind === 'sunburst') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const idx = Math.abs(Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 0.5) * 8 * s)) % palette.length;
    return palette[idx];
  }
  if (kind === 'embervein') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const v = Math.sin(y * 8 * s + Math.sin(Math.atan2(z, x) * 3.2) * 3.1 + Math.sin(x * 2.4) * 1.6);
    return palette[Math.abs(Math.floor((v + 1) * 0.5 * palette.length)) % palette.length];
  }
  if (kind === 'rainbowfleece') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const idx = Math.abs(Math.floor((y * 20 * s + Math.sin(x * 4.2) * 2.6) / (Math.PI * 0.9))) % palette.length;
    return palette[idx];
  }
  if (kind === 'aurorafur' || kind === 'sunsetfur' || kind === 'candyfur') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const a = Math.atan2(z, x);
    const v = kind === 'aurorafur'
      ? (a / (Math.PI * 2) + 0.5) * 5 + y * 1.6 * s
      : kind === 'sunsetfur'
        ? (x + y * 0.8) * 3.4 * s
        : (a / (Math.PI * 2) + 0.5) * 4 + y * 2.2 * s;
    return palette[Math.abs(Math.floor(v)) % palette.length];
  }
  if (kind === 'prismpelt') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const a = Math.atan2(z, x);
    const v = (a / (Math.PI * 2) + 0.5) * 7 + Math.sin(y * 5.5 * s) * 1.4;
    return palette[Math.abs(Math.floor(v * s)) % palette.length];
  }
  if (kind === 'pastelwisp' || kind === 'comettail' || kind === 'petalglow') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const v = Math.sin(x * 5.2 * s + y * 4.1 * s) + Math.cos(z * 4.6 * s + y * 2.3 * s);
    const idx = Math.abs(Math.floor((v + 2) * 0.5 * palette.length)) % palette.length;
    return palette[idx];
  }
  if (kind === 'lightfall') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const idx = Math.abs(Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 0.5) * 5 * s)) % palette.length;
    return palette[idx];
  }
  if (kind === 'starfield') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const v = Math.sin(x * 2.6 * s + y * 3.1 * s + Math.sin(z * 2.2) * 1.8);
    return palette[Math.abs(Math.floor((v + 1) * 0.5 * palette.length)) % palette.length];
  }
  if (kind === 'mist') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const v = Math.sin(y * 5 * s + Math.sin(Math.atan2(z, x) * 2.4 + y * 3) * 2.2);
    return palette[Math.abs(Math.floor((v + 1) * 0.5 * palette.length)) % palette.length];
  }
  if (kind === 'neonline') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const idx = Math.abs(Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 0.5) * 6 * s + y * 2)) % palette.length;
    return palette[idx];
  }
  if (kind === 'bokeh' || kind === 'goldstars' || kind === 'gummy' || kind === 'sugared') {
    const s = 0.7 + (Math.max(0.8, scale) - 0.8) * 0.45;
    const [fx, fy, fz] = kind === 'gummy' ? [3.2, 3.6, 3.2] : kind === 'sugared' ? [21, 22, 23] : [4.2, 4.8, 4.2];
    const h = Math.sin(Math.floor(x * fx * s) * 127.1 + Math.floor(y * fy * s) * 311.7 + Math.floor(z * fz * s) * 74.7) * 43758.5453;
    return palette[Math.abs(Math.floor(h)) % palette.length];
  }
  return palette[0];
}

/** The same pattern mask, faded out over the face of the Puffle. */
export function faceMask(x, y, z, k) {
  const front = THREE.MathUtils.clamp((z - 0.42) / 0.4, 0, 1);
  const around = THREE.MathUtils.smoothstep(y, -0.5, -0.05)
    * (1 - THREE.MathUtils.smoothstep(y, 0.5, 0.85));
  return k * (1 - front * around * 0.95);
}
