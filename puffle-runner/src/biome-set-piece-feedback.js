/**
 * Presentation-only motion profiles for the six biome signature launchers.
 * Values are intentionally bounded and never feed runner physics.
 */
const FEEDBACK_STYLES = Object.freeze({
  forest: Object.freeze({ color: 0x83e6a4, accent: 0xc9ff91, rate: 0.82, amplitude: 0.12, spin: 0.52 }),
  ocean: Object.freeze({ color: 0x62dff2, accent: 0xa4f5ff, rate: 0.58, amplitude: 0.2, spin: 0.34 }),
  crystal: Object.freeze({ color: 0xa98cff, accent: 0xe4d7ff, rate: 1.18, amplitude: 0.1, spin: 0.88 }),
  galaxy: Object.freeze({ color: 0x8c9dff, accent: 0xffa9ed, rate: 0.74, amplitude: 0.16, spin: 1.08 }),
  candy: Object.freeze({ color: 0xff8fc9, accent: 0xffe6a6, rate: 1.36, amplitude: 0.24, spin: 0.46 }),
  cloud: Object.freeze({ color: 0xb8e8ff, accent: 0xffffff, rate: 0.48, amplitude: 0.18, spin: 0.22 }),
});
const FALLBACK = FEEDBACK_STYLES.cloud;

export function biomeSetPieceFeedbackStyle(family = 'cloud') {
  const style = FEEDBACK_STYLES[String(family).toLowerCase()] || FALLBACK;
  return { ...style };
}

/** Deterministic idle pose; bounded so long runs cannot accumulate transforms. */
export function biomeSetPieceFeedbackPose(family = 'cloud', time = 0) {
  const style = FEEDBACK_STYLES[String(family).toLowerCase()] || FALLBACK;
  const t = Number.isFinite(time) ? time : 0;
  const wave = Math.sin(t * style.rate);
  return {
    pulse: 1 + wave * style.amplitude,
    bob: wave * style.amplitude * 0.55,
    spin: ((t * style.spin) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2),
    sparkle: 0.5 + 0.5 * Math.sin(t * style.rate * 2.1 + 0.8),
  };
}
