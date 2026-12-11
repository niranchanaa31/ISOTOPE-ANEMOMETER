/**
 * Fixed-cap requestAnimationFrame loop with tab-visibility protection.
 */
export class GameLoop {
  /**
   * @param {(dt: number, elapsed: number) => void} onUpdate
   * @param {(elapsed: number) => void} onRender
   */
  constructor(onUpdate, onRender) {
    this.onUpdate = onUpdate;
    this.onRender = onRender;
    this.rafId = null;
    this.running = false;
    this.lastTime = 0;
    this.elapsed = 0;
    this.fps = 60;
    this.#boundTick = (ts) => this.#tick(ts);
    this.#boundVisibility = () => this.#handleVisibilityChange();
  }

  #boundTick;
  #boundVisibility;

  /**
   * Starts the animation loop safely (prevents duplicate loops).
   */
  start() {
    if (this.running) {
      return;
    }
    this.running = true;
    this.lastTime = performance.now();
    document.addEventListener('visibilitychange', this.#boundVisibility);
    this.rafId = requestAnimationFrame(this.#boundTick);
  }

  /**
   * Stops the animation loop.
   */
  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    document.removeEventListener('visibilitychange', this.#boundVisibility);
  }

  #handleVisibilityChange() {
    if (!document.hidden) {
      this.lastTime = performance.now();
    }
  }

  /**
   * @param {number} timestamp
   */
  #tick(timestamp) {
    if (!this.running) {
      return;
    }

    const rawDt = (timestamp - this.lastTime) / 1000;
    this.lastTime = timestamp;

    // Cap delta time to 50ms to prevent simulation jumps after tab switches.
    const dt = Math.max(0, Math.min(rawDt, 0.05));
    if (dt > 0) {
      this.fps = this.fps * 0.9 + (1 / dt) * 0.1;
    }
    this.elapsed += dt;

    this.onUpdate(dt, this.elapsed);
    this.onRender(this.elapsed);

    this.rafId = requestAnimationFrame(this.#boundTick);
  }
}
