/**
 * Holo Fever: a charge that fills as the Puffle collects and clears gates.
 * At full charge the run gets a short speed burst, wide magnet, gold coins
 * and doubled points. Kept in its own small object so the game stays easy
 * to read.
 */
export const FEVER = {
  chargePerCoin: 1.2,
  chargePerGem: 5,
  chargePerGate: 34,
  duration: 6.5,
  speed: 1.38,
  coinWide: 2,
  scoreWide: 2,
  magnet: 6,
  spinStep: 0.9,
};

export class Fever {
  constructor() {
    this.charge = 0;
    this.t = 0;
  }

  get active() {
    return this.t > 0;
  }

  reset() {
    this.charge = 0;
    this.t = 0;
  }

  /** Add charge. Returns true on the frame the fever starts. */
  add(points) {
    if (this.t > 0) return false;
    this.charge = Math.min(100, this.charge + points);
    if (this.charge < 100) return false;
    this.t = FEVER.duration;
    return true;
  }

  update(dt) {
    if (this.t <= 0) return;
    this.t = Math.max(0, this.t - dt);
    this.charge = (this.t / FEVER.duration) * 100;
  }

  /** The fever's own spin speed for the Puffle, in radians per second. */
  get spin() {
    return Math.min(1, Math.max(0, FEVER.spinStep * (this.charge / 100)));
  }

  /** 0..1 for the bar. */
  get level() {
    return Math.max(0, Math.min(1, this.charge / 100));
  }
}
