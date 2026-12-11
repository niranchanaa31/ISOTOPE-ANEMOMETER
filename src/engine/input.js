/**
 * Handles keyboard, mouse, and virtual touch input states in logical world coordinates.
 */
export class InputManager {
  /**
   * @param {import('./canvasEngine.js').CanvasEngine} engine
   */
  constructor(engine) {
    this.engine = engine;
    this.keys = new Set();
    this.justPressed = new Set();
    this.pointer = {
      x: 0,
      y: 0,
      down: false,
      justDown: false,
      justUp: false,
      activeId: null,
    };
    this.virtualMove = { x: 0, y: 0 };
    this.virtualActions = {
      interact: false,
      rotateLeft: false,
      rotateRight: false,
      fine: false,
    };

    this.#onKeyDown = (e) => this.#handleKeyDown(e);
    this.#onKeyUp = (e) => this.#handleKeyUp(e);
    this.#onPointerDown = (e) => this.#handlePointerDown(e);
    this.#onPointerMove = (e) => this.#handlePointerMove(e);
    this.#onPointerUp = (e) => this.#handlePointerUp(e);
    this.#onBlur = () => this.clearAll();
  }

  #onKeyDown;
  #onKeyUp;
  #onPointerDown;
  #onPointerMove;
  #onPointerUp;
  #onBlur;

  init() {
    window.addEventListener('keydown', this.#onKeyDown);
    window.addEventListener('keyup', this.#onKeyUp);
    window.addEventListener('blur', this.#onBlur);
    const canvas = this.engine.canvas;
    canvas.addEventListener('pointerdown', this.#onPointerDown);
    window.addEventListener('pointermove', this.#onPointerMove);
    window.addEventListener('pointerup', this.#onPointerUp);
    window.addEventListener('pointercancel', this.#onPointerUp);
  }

  destroy() {
    window.removeEventListener('keydown', this.#onKeyDown);
    window.removeEventListener('keyup', this.#onKeyUp);
    window.removeEventListener('blur', this.#onBlur);
    const canvas = this.engine.canvas;
    canvas.removeEventListener('pointerdown', this.#onPointerDown);
    window.removeEventListener('pointermove', this.#onPointerMove);
    window.removeEventListener('pointerup', this.#onPointerUp);
    window.removeEventListener('pointercancel', this.#onPointerUp);
  }

  clearAll() {
    this.keys.clear();
    this.justPressed.clear();
    this.pointer.down = false;
    this.pointer.justDown = false;
    this.pointer.justUp = false;
    this.pointer.activeId = null;
    this.virtualMove.x = 0;
    this.virtualMove.y = 0;
    this.virtualActions.interact = false;
    this.virtualActions.rotateLeft = false;
    this.virtualActions.rotateRight = false;
    this.virtualActions.fine = false;
  }

  /**
   * Clears single-frame edge triggers at the end of each update tick.
   */
  endFrame() {
    this.justPressed.clear();
    this.pointer.justDown = false;
    this.pointer.justUp = false;
    this.virtualActions.interact = false;
  }

  isDown(code) {
    return this.keys.has(code);
  }

  consumeJustPressed(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  /**
   * Returns normalized 2D movement vector from WASD, Arrow keys, or virtual stick.
   * @returns {{ x: number, y: number }}
   */
  getMovementVector() {
    let vx = this.virtualMove.x;
    let vy = this.virtualMove.y;

    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) vx -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) vx += 1;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) vy -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) vy += 1;

    const mag = Math.hypot(vx, vy);
    if (mag > 1) {
      vx /= mag;
      vy /= mag;
    }
    return { x: vx, y: vy };
  }

  isShiftHeld() {
    return this.isDown('ShiftLeft') || this.isDown('ShiftRight') || this.virtualActions.fine;
  }

  #handleKeyDown(e) {
    const code = e.code;
    const gameCodes = [
      'KeyW', 'KeyA', 'KeyS', 'KeyD',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'KeyE', 'KeyQ', 'KeyR', 'KeyP', 'Escape', 'Space',
    ];
    if (gameCodes.includes(code)) {
      const tag = document.activeElement?.tagName;
      if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
        e.preventDefault();
      }
    }
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  }

  #handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  #handlePointerDown(e) {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') {
      return;
    }
    const world = this.engine.clientToWorld(e.clientX, e.clientY);
    this.pointer.x = world.x;
    this.pointer.y = world.y;
    this.pointer.down = true;
    this.pointer.justDown = true;
    this.pointer.activeId = e.pointerId;
  }

  #handlePointerMove(e) {
    if (this.pointer.activeId !== null && e.pointerId !== this.pointer.activeId) {
      return;
    }
    const world = this.engine.clientToWorld(e.clientX, e.clientY);
    this.pointer.x = world.x;
    this.pointer.y = world.y;
  }

  #handlePointerUp(e) {
    if (this.pointer.activeId !== null && e.pointerId !== this.pointer.activeId) {
      return;
    }
    const world = this.engine.clientToWorld(e.clientX, e.clientY);
    this.pointer.x = world.x;
    this.pointer.y = world.y;
    this.pointer.down = false;
    this.pointer.justUp = true;
    this.pointer.activeId = null;
  }
}
