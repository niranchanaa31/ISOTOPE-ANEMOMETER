/**
 * Controls Pause, Level Complete, Game Over, and Final Victory modal overlays.
 */
export class StateOverlays {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.rootEl
   * @param {() => void} options.onResume
   * @param {() => void} options.onRestart
   * @param {() => void} options.onNextLevel
   * @param {() => void} options.onReturnMenu
   * @param {() => void} options.onUiClick
   */
  constructor({ rootEl, onResume, onRestart, onNextLevel, onReturnMenu, onUiClick }) {
    this.rootEl = rootEl;
    this.onResume = onResume;
    this.onRestart = onRestart;
    this.onNextLevel = onNextLevel;
    this.onReturnMenu = onReturnMenu;
    this.onUiClick = onUiClick;
    this.#bindEvents();
  }

  hideAll() {
    this.rootEl.classList.add('hidden');
    for (const panel of this.rootEl.querySelectorAll('[data-state-panel]')) {
      panel.classList.add('hidden');
    }
  }

  showPause(level) {
    this.#showPanel('pause');
    const title = this.rootEl.querySelector('#pause-sector-label');
    if (title) title.textContent = `SECTOR 0${level.id}: ${level.name.toUpperCase()}`;
  }

  showLevelComplete({ level, remainingTime, energy, maxEnergy, results }) {
    this.#showPanel('complete');
    this.#setText('#complete-sector-label', `SECTOR 0${level.id}: ${level.name.toUpperCase()} STABILIZED`);
    this.#setText('#complete-base', `${results.basePoints}`);
    this.#setText('#complete-time', `+${results.timeBonus} (${remainingTime.toFixed(1)}s left)`);
    this.#setText('#complete-energy', `+${results.energyBonus} (${energy}/${maxEnergy} cells)`);
    this.#setText('#complete-accuracy', `+${results.accuracyBonus}`);
    this.#setText('#complete-total', `${results.totalScore}`);
    this.#renderStars('#complete-stars', results.stars);
  }

  showGameOver(reason, level) {
    this.#showPanel('gameover');
    this.#setText('#gameover-sector-label', `SECTOR 0${level.id}: ${level.name.toUpperCase()}`);
    this.#setText('#gameover-reason', reason);
  }

  showVictory({ level, results, campaign }) {
    this.#showPanel('victory');
    this.#setText('#victory-level-score', `${results.totalScore}`);
    this.#setText('#victory-campaign-score', `${campaign.totalScore}`);
    this.#setText('#victory-stars-total', `${campaign.totalStars} / 15 ★`);
    this.#setText('#victory-sector-note', `Final Sector 0${level.id} (${level.name}) Equalized`);
    this.#renderStars('#victory-stars', results.stars);
  }

  #showPanel(name) {
    this.rootEl.classList.remove('hidden');
    for (const panel of this.rootEl.querySelectorAll('[data-state-panel]')) {
      panel.classList.toggle('hidden', panel.getAttribute('data-state-panel') !== name);
    }
  }

  #setText(selector, text) {
    const el = this.rootEl.querySelector(selector);
    if (el) el.textContent = text;
  }

  #renderStars(selector, earned) {
    const el = this.rootEl.querySelector(selector);
    if (!el) return;
    el.innerHTML = [1, 2, 3]
      .map((i) => `<span class="result-star ${i <= earned ? 'result-star--earned' : ''}">★</span>`)
      .join('');
  }

  #bindEvents() {
    this.rootEl.querySelector('#btn-resume')?.addEventListener('click', () => {
      this.onUiClick();
      this.onResume();
    });
    for (const btn of this.rootEl.querySelectorAll('[data-action-restart]')) {
      btn.addEventListener('click', () => {
        this.onUiClick();
        this.onRestart();
      });
    }
    this.rootEl.querySelector('#btn-next-level')?.addEventListener('click', () => {
      this.onUiClick();
      this.onNextLevel();
    });
    for (const btn of this.rootEl.querySelectorAll('[data-action-menu]')) {
      btn.addEventListener('click', () => {
        this.onUiClick();
        this.onReturnMenu();
      });
    }
  }
}
