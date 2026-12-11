/**
 * Virtual joystick and touch action controls for mobile / tablet viewports.
 */
export class MobileControls {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.rootEl
   * @param {import('../engine/input.js').InputManager} options.input
   * @param {() => void} options.onPause
   */
  constructor({ rootEl, input, onPause }) {
    this.rootEl = rootEl;
    this.input = input;
    this.onPause = onPause;
    this.mode = 'auto';
    this.visibleDuringGameplay = false;
    this.stickPointerId = null;

    this.joystickBase = this.rootEl.querySelector('#touch-joystick');
    this.joystickKnob = this.rootEl.querySelector('#touch-knob');
    this.#bindEvents();
    this.refreshVisibility(false);
  }

  setMode(mode) {
    this.mode = mode || 'auto';
    this.refreshVisibility(this.visibleDuringGameplay);
  }

  isTouchCapable() {
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches
    );
  }

  refreshVisibility(inGameplay) {
    this.visibleDuringGameplay = inGameplay;
    let show = false;
    if (inGameplay) {
      if (this.mode === 'on') show = true;
      else if (this.mode === 'off') show = false;
      else show = this.isTouchCapable();
    }
    this.rootEl.classList.toggle('hidden', !show);
    if (!show) {
      this.#resetJoystick();
      this.input.virtualActions.rotateLeft = false;
      this.input.virtualActions.rotateRight = false;
      this.input.virtualActions.fine = false;
    }
  }

  #bindEvents() {
    if (this.joystickBase) {
      this.joystickBase.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.stickPointerId = e.pointerId;
        this.joystickBase.setPointerCapture?.(e.pointerId);
        this.#updateJoystick(e.clientX, e.clientY);
      });

      this.joystickBase.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.stickPointerId) return;
        e.preventDefault();
        this.#updateJoystick(e.clientX, e.clientY);
      });

      const endStick = (e) => {
        if (e.pointerId !== this.stickPointerId) return;
        this.#resetJoystick();
      };
      this.joystickBase.addEventListener('pointerup', endStick);
      this.joystickBase.addEventListener('pointercancel', endStick);
    }

    const bindHoldButton = (selector, prop) => {
      const btn = this.rootEl.querySelector(selector);
      if (!btn) return;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.input.virtualActions[prop] = true;
        btn.classList.add('active');
      });
      const release = (e) => {
        e.preventDefault();
        this.input.virtualActions[prop] = false;
        btn.classList.remove('active');
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    };

    bindHoldButton('#touch-btn-q', 'rotateLeft');
    bindHoldButton('#touch-btn-r', 'rotateRight');

    const btnInteract = this.rootEl.querySelector('#touch-btn-e');
    if (btnInteract) {
      btnInteract.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.input.virtualActions.interact = true;
      });
    }

    const btnFine = this.rootEl.querySelector('#touch-btn-fine');
    if (btnFine) {
      btnFine.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.input.virtualActions.fine = !this.input.virtualActions.fine;
        btnFine.classList.toggle('active', this.input.virtualActions.fine);
      });
    }

    const btnPause = this.rootEl.querySelector('#touch-btn-pause');
    if (btnPause) {
      btnPause.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.onPause();
      });
    }
  }

  #updateJoystick(clientX, clientY) {
    const rect = this.joystickBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = rect.width * 0.36;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    this.input.virtualMove.x = dx / maxRadius;
    this.input.virtualMove.y = dy / maxRadius;

    if (this.joystickKnob) {
      this.joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    }
  }

  #resetJoystick() {
    this.stickPointerId = null;
    this.input.virtualMove.x = 0;
    this.input.virtualMove.y = 0;
    if (this.joystickKnob) {
      this.joystickKnob.style.transform = 'translate(0px, 0px)';
    }
  }
}
