/**
 * Simulates predictable thermal expansion (orange, multiplier > 1) and
 * contraction (blue, multiplier < 1) cycles inside the cyclotron.
 */
export class ThermalSystem {
  constructor() {
    this.enabled = false;
    this.period = 16;
    this.amplitude = 0.12;
    this.time = 0;
    this.phase = 'stable';
    this.lastPhase = 'stable';
    this.multiplier = 1.0;
    this.intensity = 0;
    this.cycleProgress = 0;
    this.nextPhaseSeconds = 0;
  }

  /**
   * @param {Object} cfg
   * @param {boolean} cfg.enabled
   * @param {number} [cfg.period=16]
   * @param {number} [cfg.amplitude=0.12]
   * @param {number} [cfg.startPhaseOffset=0]
   */
  configure(cfg) {
    this.enabled = Boolean(cfg?.enabled);
    this.period = cfg?.period || 16;
    this.amplitude = cfg?.amplitude ?? 0.12;
    this.time = (cfg?.startPhaseOffset || 0) * this.period;
    this.lastPhase = 'stable';
    this.#recompute();
    this.lastPhase = this.phase;
  }

  enableAfterTutorial() {
    if (!this.enabled) {
      this.enabled = true;
      this.time = 0;
      this.#recompute();
      this.lastPhase = this.phase;
    }
  }

  /**
   * @param {number} dt
   * @returns {boolean} True if thermal phase flipped between expansion and contraction.
   */
  update(dt) {
    if (!this.enabled) {
      this.phase = 'stable';
      this.multiplier = 1.0;
      this.intensity = 0;
      this.cycleProgress = 0;
      this.nextPhaseSeconds = 0;
      return false;
    }

    this.time = (this.time + dt) % this.period;
    this.#recompute();
    const changed = this.phase !== this.lastPhase;
    this.lastPhase = this.phase;
    return changed;
  }

  #recompute() {
    if (!this.enabled) {
      this.phase = 'stable';
      this.multiplier = 1.0;
      this.intensity = 0;
      this.cycleProgress = 0;
      this.nextPhaseSeconds = 0;
      return;
    }

    this.cycleProgress = this.time / this.period;
    // Hold each thermal extreme long enough for a human-operated synchronization.
    const wave = Math.max(-1, Math.min(1, 3 * Math.sin(this.cycleProgress * Math.PI * 2)));
    this.multiplier = 1 + this.amplitude * wave;
    this.intensity = Math.abs(wave);

    const halfPeriod = this.period / 2;
    if (wave >= 0) {
      this.phase = 'expansion';
      this.nextPhaseSeconds = Math.max(0, halfPeriod - this.time);
    } else {
      this.phase = 'contraction';
      this.nextPhaseSeconds = Math.max(0, this.period - this.time);
    }
  }

  getState() {
    return {
      enabled: this.enabled,
      phase: this.phase,
      multiplier: this.multiplier,
      intensity: this.intensity,
      cycleProgress: this.cycleProgress,
      nextPhaseSeconds: this.nextPhaseSeconds,
    };
  }
}
