import { IsotopeAnemometerApp } from './core/app.js';

/**
 * Bootstrap entry point for G1600 - Isotope Anemometer.
 */
function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  const menuOverlay = document.getElementById('menu-overlay');
  const stateOverlay = document.getElementById('state-overlay');
  const mobileOverlay = document.getElementById('mobile-controls');
  const hudPauseBtn = document.getElementById('hud-pause-btn');

  const app = new IsotopeAnemometerApp({
    canvas,
    menuOverlay,
    stateOverlay,
    mobileOverlay,
    hudPauseBtn,
  });
  const ok = app.init();

  if (ok) {
    window.__ISOTOPE_ANEMOMETER__ = app;
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
