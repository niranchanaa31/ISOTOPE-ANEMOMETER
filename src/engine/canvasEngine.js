import { GAME_CONFIG } from '../config.js';

/**
 * Manages responsive sizing, HiDPI scaling, and logical-to-screen coordinate
 * conversion for the 1280x720 HTML5 Canvas.
 */
export class CanvasEngine {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.logicalWidth = GAME_CONFIG.logicalWidth;
    this.logicalHeight = GAME_CONFIG.logicalHeight;
    this.dpr = 1;
    this.displayWidth = this.logicalWidth;
    this.displayHeight = this.logicalHeight;
    this.scale = 1;
    this.#boundResize = () => this.resize();
  }

  #boundResize;

  /**
   * Attaches resize listeners and performs initial sizing.
   */
  init() {
    window.addEventListener('resize', this.#boundResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', this.#boundResize);
    }
    this.resize();
  }

  /**
   * Removes event listeners cleanly.
   */
  destroy() {
    window.removeEventListener('resize', this.#boundResize);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this.#boundResize);
    }
  }

  /**
   * Recalculates CSS display size and HiDPI backing resolution while
   * preserving the 16:9 logical aspect ratio.
   */
  resize() {
    const parent = this.canvas.parentElement;
    const availW = parent ? parent.clientWidth : window.innerWidth;
    const availH = parent ? parent.clientHeight : window.innerHeight;

    const targetAspect = this.logicalWidth / this.logicalHeight;
    const availAspect = availW / Math.max(1, availH);

    let cssW;
    let cssH;
    if (availAspect > targetAspect) {
      cssH = Math.max(240, Math.floor(availH));
      cssW = Math.floor(cssH * targetAspect);
    } else {
      cssW = Math.max(320, Math.floor(availW));
      cssH = Math.floor(cssW / targetAspect);
    }

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.displayWidth = cssW;
    this.displayHeight = cssH;
    this.scale = cssW / this.logicalWidth;

    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;

    const pixelW = Math.max(1, Math.round(cssW * this.dpr));
    const pixelH = Math.max(1, Math.round(cssH * this.dpr));

    if (this.canvas.width !== pixelW || this.canvas.height !== pixelH) {
      this.canvas.width = pixelW;
      this.canvas.height = pixelH;
    }
  }

  /**
   * Prepares the 2D context for a resolution-independent frame in 1280x720 space.
   */
  beginFrame() {
    const scaleX = this.canvas.width / this.logicalWidth;
    const scaleY = this.canvas.height / this.logicalHeight;
    this.ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    this.ctx.fillStyle = '#070d17';
    this.ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
  }

  /**
   * Converts browser client coordinates into 1280x720 logical canvas space.
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{ x: number, y: number }}
   */
  clientToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const normX = (clientX - rect.left) / Math.max(1, rect.width);
    const normY = (clientY - rect.top) / Math.max(1, rect.height);
    return {
      x: normX * this.logicalWidth,
      y: normY * this.logicalHeight,
    };
  }
}
