/**
 * Procedural Web Audio API sound synthesizer for G1600 - Isotope Anemometer.
 * Generates all sound effects without external audio assets.
 */
export class SoundEngine {
  constructor(settings = { volume: 0.7, muted: false }) {
    this.ctx = null;
    this.masterGain = null;
    this.volume = settings.volume ?? 0.7;
    this.muted = Boolean(settings.muted);
    this.lastRotorSoundTime = 0;
  }

  applySettings(settings) {
    this.volume = typeof settings.volume === 'number' ? settings.volume : this.volume;
    this.muted = Boolean(settings.muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  #canPlay() {
    return Boolean(this.ctx && this.masterGain && !this.muted && this.volume > 0.01 && this.ctx.state === 'running');
  }

  #tone({ freq, endFreq = null, duration = 0.12, type = 'sine', gain = 0.2, delay = 0 }) {
    if (!this.#canPlay()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playUiClick() {
    this.unlock();
    this.#tone({ freq: 720, endFreq: 960, duration: 0.06, type: 'triangle', gain: 0.14 });
  }

  playEngage(engaged) {
    this.unlock();
    if (engaged) {
      this.#tone({ freq: 440, endFreq: 660, duration: 0.09, type: 'sine', gain: 0.16 });
    } else {
      this.#tone({ freq: 520, endFreq: 340, duration: 0.08, type: 'sine', gain: 0.12 });
    }
  }

  playRotorStep(fine = false) {
    if (!this.#canPlay()) return;
    const now = performance.now();
    if (now - this.lastRotorSoundTime < 65) return;
    this.lastRotorSoundTime = now;
    this.#tone({
      freq: fine ? 520 : 410,
      endFreq: fine ? 580 : 460,
      duration: 0.035,
      type: 'triangle',
      gain: 0.07,
    });
  }

  playSyncLock() {
    this.#tone({ freq: 523.25, duration: 0.12, type: 'sine', gain: 0.16, delay: 0 });
    this.#tone({ freq: 659.25, duration: 0.14, type: 'sine', gain: 0.16, delay: 0.07 });
    this.#tone({ freq: 783.99, duration: 0.2, type: 'triangle', gain: 0.16, delay: 0.14 });
  }

  playThermalShift(phase) {
    if (phase === 'expansion') {
      this.#tone({ freq: 190, endFreq: 310, duration: 0.32, type: 'sawtooth', gain: 0.09 });
    } else if (phase === 'contraction') {
      this.#tone({ freq: 310, endFreq: 180, duration: 0.32, type: 'sine', gain: 0.1 });
    }
  }

  playHazardWarning() {
    this.#tone({ freq: 640, duration: 0.07, type: 'square', gain: 0.08, delay: 0 });
    this.#tone({ freq: 640, duration: 0.07, type: 'square', gain: 0.08, delay: 0.1 });
  }

  playCollision() {
    this.#tone({ freq: 170, endFreq: 55, duration: 0.24, type: 'sawtooth', gain: 0.24 });
    this.#tone({ freq: 110, endFreq: 45, duration: 0.28, type: 'square', gain: 0.16, delay: 0.03 });
  }

  playStageComplete() {
    this.#tone({ freq: 587.33, duration: 0.12, type: 'triangle', gain: 0.18, delay: 0 });
    this.#tone({ freq: 783.99, duration: 0.16, type: 'triangle', gain: 0.18, delay: 0.09 });
    this.#tone({ freq: 1046.5, duration: 0.24, type: 'sine', gain: 0.18, delay: 0.18 });
  }

  playLevelComplete() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.#tone({ freq: n, duration: 0.18, type: 'triangle', gain: 0.18, delay: idx * 0.08 });
    });
  }

  playGameOver() {
    this.#tone({ freq: 340, endFreq: 190, duration: 0.24, type: 'sawtooth', gain: 0.18, delay: 0 });
    this.#tone({ freq: 210, endFreq: 95, duration: 0.36, type: 'sawtooth', gain: 0.18, delay: 0.2 });
  }

  playVictory() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((n, idx) => {
      this.#tone({ freq: n, duration: 0.34, type: 'sine', gain: 0.16, delay: idx * 0.09 });
    });
  }
}
