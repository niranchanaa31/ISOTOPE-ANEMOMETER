import { GAME_CONFIG } from '../config.js';
import { CanvasEngine } from '../engine/canvasEngine.js';
import { GameLoop } from '../engine/gameLoop.js';
import { InputManager } from '../engine/input.js';
import { SaveStorage } from './storage.js';
import { SoundEngine } from '../audio/soundEngine.js';
import { MenuBackground } from '../ui/menuBackground.js';
import { MenuController } from '../ui/menuController.js';
import { StateOverlays } from '../ui/stateOverlays.js';
import { MobileControls } from '../ui/mobileControls.js';
import { GameSession } from './gameSession.js';

/**
 * Root application controller managing screens, gameplay loop, audio, and persistence.
 */
export class IsotopeAnemometerApp {
  /**
   * @param {Object} options
   * @param {HTMLCanvasElement|null} options.canvas
   * @param {HTMLElement|null} options.menuOverlay
   * @param {HTMLElement|null} options.stateOverlay
   * @param {HTMLElement|null} options.mobileOverlay
   * @param {HTMLElement|null} options.hudPauseBtn
   */
  constructor({ canvas, menuOverlay, stateOverlay, mobileOverlay, hudPauseBtn }) {
    this.config = GAME_CONFIG;
    this.canvas = canvas;
    this.menuOverlay = menuOverlay;
    this.stateOverlay = stateOverlay;
    this.mobileOverlay = mobileOverlay;
    this.hudPauseBtn = hudPauseBtn;

    this.storage = new SaveStorage();
    this.sound = new SoundEngine(this.storage.getSettings());
    this.engine = null;
    this.input = null;
    this.loop = null;
    this.menuBackground = new MenuBackground();
    this.menuController = null;
    this.stateOverlays = null;
    this.mobileControls = null;
    this.session = null;

    this.mode = 'menu';
    this.initialized = false;
    this.#onFullscreenClick = () => this.toggleFullscreen();
  }

  #onFullscreenClick;

  /**
   * Initializes Canvas engine, input, audio, menus, mobile controls, and main loop.
   * @returns {boolean}
   */
  init() {
    if (!this.canvas || !(this.canvas instanceof HTMLCanvasElement)) {
      return false;
    }

    this.engine = new CanvasEngine(this.canvas);
    if (!this.engine.ctx) {
      return false;
    }
    this.engine.init();

    this.input = new InputManager(this.engine);
    this.input.init();

    this.session = new GameSession({
      input: this.input,
      sound: this.sound,
      storage: this.storage,
      onLevelComplete: (payload) => this.#handleLevelComplete(payload),
      onGameOver: (reason) => this.#handleGameOver(reason),
    });

    if (this.menuOverlay) {
      this.menuController = new MenuController({
        rootEl: this.menuOverlay,
        storage: this.storage,
        onStartLevel: (levelNumber) => this.startLevel(levelNumber),
        onUiClick: () => this.sound.playUiClick(),
        onSettingsChanged: (settings) => {
          this.sound.applySettings(settings);
          this.mobileControls?.setMode(settings.touchControls);
        },
      });
      this.menuController.show('home');
    }

    if (this.stateOverlay) {
      this.stateOverlays = new StateOverlays({
        rootEl: this.stateOverlay,
        onResume: () => this.resumeGame(),
        onRestart: () => this.restartCurrentLevel(),
        onNextLevel: () => this.startNextLevel(),
        onReturnMenu: () => this.returnToMenu(),
        onUiClick: () => this.sound.playUiClick(),
      });
      this.stateOverlays.hideAll();
    }

    if (this.mobileOverlay) {
      this.mobileControls = new MobileControls({
        rootEl: this.mobileOverlay,
        input: this.input,
        onPause: () => this.togglePause(),
      });
      this.mobileControls.setMode(this.storage.getSettings().touchControls);
    }

    if (this.hudPauseBtn) {
      this.hudPauseBtn.addEventListener('click', () => {
        this.sound.playUiClick();
        this.togglePause();
      });
    }

    const fsBtn = document.getElementById('btn-fullscreen');
    if (fsBtn) {
      fsBtn.addEventListener('click', this.#onFullscreenClick);
    }

    // Unlock audio cleanly on first interaction
    window.addEventListener('pointerdown', () => this.sound.unlock(), { once: true });
    window.addEventListener('keydown', () => this.sound.unlock(), { once: true });

    // Auto-pause active gameplay if the browser tab becomes inactive
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'playing') {
        this.togglePause();
      }
    });

    this.loop = new GameLoop(
      (dt, elapsed) => this.update(dt, elapsed),
      (elapsed) => this.render(elapsed)
    );
    this.loop.start();
    this.initialized = true;
    return true;
  }

  startLevel(levelNumber) {
    this.sound.unlock();
    this.input.clearAll();
    this.session.loadLevel(levelNumber);
    this.mode = 'playing';
    this.menuController?.hide();
    this.stateOverlays?.hideAll();
    this.mobileControls?.refreshVisibility(true);
    this.hudPauseBtn?.classList.remove('hidden');
  }

  restartCurrentLevel() {
    this.input.clearAll();
    this.session.restartLevel();
    this.mode = 'playing';
    this.stateOverlays?.hideAll();
    this.mobileControls?.refreshVisibility(true);
    this.hudPauseBtn?.classList.remove('hidden');
  }

  startNextLevel() {
    const nextId = Math.min(this.config.totalLevels, this.session.level.id + 1);
    this.startLevel(nextId);
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.input.clearAll();
      this.stateOverlays?.showPause(this.session.level);
      this.mobileControls?.refreshVisibility(false);
    } else if (this.mode === 'paused') {
      this.resumeGame();
    }
  }

  resumeGame() {
    if (this.mode === 'paused') {
      this.input.clearAll();
      this.mode = 'playing';
      this.stateOverlays?.hideAll();
      this.mobileControls?.refreshVisibility(true);
    }
  }

  returnToMenu() {
    this.input.clearAll();
    this.mode = 'menu';
    this.stateOverlays?.hideAll();
    this.mobileControls?.refreshVisibility(false);
    this.hudPauseBtn?.classList.add('hidden');
    this.menuController?.show('home');
  }

  toggleFullscreen() {
    this.sound.playUiClick();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  #handleLevelComplete(payload) {
    this.input.clearAll();
    this.mobileControls?.refreshVisibility(false);
    this.hudPauseBtn?.classList.add('hidden');
    if (payload.isFinalVictory) {
      this.mode = 'victory';
      this.stateOverlays?.showVictory({
        level: payload.level,
        results: payload.results,
        campaign: this.storage.getTotalCampaignScore(),
      });
    } else {
      this.mode = 'levelComplete';
      this.stateOverlays?.showLevelComplete(payload);
    }
  }

  #handleGameOver(reason) {
    this.input.clearAll();
    this.mode = 'gameOver';
    this.mobileControls?.refreshVisibility(false);
    this.hudPauseBtn?.classList.add('hidden');
    this.stateOverlays?.showGameOver(reason, this.session.level);
  }

  update(dt) {
    if (this.input.consumeJustPressed('Escape') || this.input.consumeJustPressed('KeyP')) {
      if (this.mode === 'playing' || this.mode === 'paused') {
        this.togglePause();
      } else if (this.mode === 'menu' && this.menuController?.currentPanel !== 'home') {
        this.menuController.switchPanel('home');
      }
    }

    if (this.mode === 'menu') {
      this.menuBackground.update(dt);
    } else if (this.mode === 'playing') {
      this.session.update(dt);
    } else if (this.mode === 'paused' || this.mode === 'gameOver') {
      if (this.input.consumeJustPressed('KeyR')) {
        this.restartCurrentLevel();
      }
    }

    this.input.endFrame();
  }

  render(elapsed) {
    this.engine.beginFrame();
    if (this.mode === 'menu') {
      this.menuBackground.render(this.engine.ctx, elapsed);
    } else {
      this.session.render(this.engine.ctx);
    }
  }
}
