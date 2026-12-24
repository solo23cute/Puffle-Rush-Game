/**
 * Pet spin-dash: teamed pets curl into a fast rolling ball beside the player,
 * the way a certain speedy hedgehog rolls — original animation only, no
 * copied art, names or assets. Pure math so it can be unit-tested.
 *
 * Cosmetic only: never changes speed, collision, rewards or abilities.
 */

const TAU = Math.PI * 2;

/**
 * Pose for one pet this frame.
 * speed: player speed (m/s-ish game units). boost: player is rolling,
 * dashing, sliding or spinning. index: pet slot, staggers the spin phase.
 */
export function petSpinPose({ speed = 0, boost = false, airborne = false, index = 0 } = {}) {
  const pace = Math.max(0, speed);
  // Pets start curling once the run is properly moving, and always curl
  // while the player rolls/dashes so the whole team spins together.
  const spinning = boost || pace > 4;
  if (!spinning) {
    return { spinning: false, spinRate: 0, curl: 1, drop: 0, trailEvery: 0, phase: index * 1.35 };
  }
  // Roll rate grows with pace so the ball grips the ground instead of
  // sliding; a boost kicks it into a proper spin-dash blur.
  const spinRate = Math.min(46, 10 + pace * 1.6) * (boost ? 1.45 : 1);
  return {
    spinning: true,
    spinRate,
    // Slight squash into a round ball, tighter the faster it spins.
    curl: Math.max(0.86, 0.96 - pace * 0.004 - (boost ? 0.04 : 0)),
    // 1 = drop from the hover orbit down to rolling beside the player;
    // airborne pets stay up with the player but keep spinning.
    drop: airborne ? 0.35 : 1,
    // Seconds between speed-line/trail puffs; faster spin, denser trail.
    trailEvery: boost ? 0.05 : 0.09,
    phase: index * 1.35,
  };
}

/** Advance a pet's roll angle, wrapped to one turn. */
export function advancePetSpin(angle = 0, dt = 0, spinRate = 0) {
  return (angle + Math.max(0, dt) * spinRate) % TAU;
}

/**
 * When the spin ends, ease the angle back to upright (nearest whole turn)
 * instead of snapping, so the pet never lands upside down.
 */
export function unwindPetSpin(angle = 0, dt = 0) {
  const rest = Math.round(angle / TAU) * TAU;
  const next = angle + (rest - angle) * Math.min(1, Math.max(0, dt) * 9);
  return Math.abs(next - rest) < 0.01 ? 0 : next;
}
