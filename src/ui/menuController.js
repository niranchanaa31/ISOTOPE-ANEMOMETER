/**
 * Manages main menu screen transitions, level selection preview,
 * how-to-play instructions, and settings controls.
 */
export class MenuController {
  /**
   * @param {Object} options
   * @param {HTMLElement} options.rootEl
   * @param {import('../core/storage.js').SaveStorage} options.storage
   * @param {(levelNumber: number) => void} options.onStartLevel
   * @param {() => void} [options.onUiClick]
   * @param {(settings: Object) => void} [options.onSettingsChanged]
   */
  constructor({ rootEl, storage, onStartLevel, onUiClick, onSettingsChanged }) {
    this.rootEl = rootEl;
    this.storage = storage;
    this.onStartLevel = onStartLevel;
    this.onUiClick = onUiClick || (() => {});
    this.onSettingsChanged = onSettingsChanged || (() => {});
    this.currentPanel = 'home';
    this.levelsMeta = [
      { id: 1, name: 'Calibration Chamber', towers: 2, summary: '2 Towers • Stable Start • Tutorial' },
      { id: 2, name: 'Dual Containment Rings', towers: 3, summary: '3 Towers • 2 Sequential Targets' },
      { id: 3, name: 'Thermal Instability', towers: 4, summary: '4 Towers • Rapid Thermal Cycles' },
      { id: 4, name: 'Decay Labyrinth', towers: 5, summary: '5 Towers • Directional Airflows' },
      { id: 5, name: 'Isotope Overload', towers: 6, summary: '6 Towers • 3 Final Stages' },
    ];
    this.#bindEvents();
    this.syncSettingsUI();
    this.renderLevelCards();
  }

  show(panel = 'home') {
    this.rootEl.classList.remove('hidden');
    this.switchPanel(panel);
    this.renderLevelCards();
    this.syncSettingsUI();
  }

  hide() {
    this.rootEl.classList.add('hidden');
  }

  switchPanel(panelName) {
    this.currentPanel = panelName;
    const panels = this.rootEl.querySelectorAll('[data-menu-panel]');
    for (const panel of panels) {
      const active = panel.getAttribute('data-menu-panel') === panelName;
      panel.classList.toggle('hidden', !active);
    }
  }

  renderLevelCards() {
    const grid = this.rootEl.querySelector('#level-select-grid');
    if (!grid) return;

    const unlocked = this.storage.data.unlockedLevel;
    const savedLevels = this.storage.data.levels || {};
    grid.innerHTML = '';

    for (const meta of this.levelsMeta) {
      const isUnlocked = meta.id <= unlocked;
      const record = savedLevels[meta.id] || {};
      const stars = record.stars || 0;
      const bestScore = record.bestScore || 0;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `level-card ${isUnlocked ? 'level-card--unlocked' : 'level-card--locked'}`;
      card.disabled = !isUnlocked;

      const starStr = [1, 2, 3]
        .map((idx) => `<span class="star ${idx <= stars ? 'star--earned' : ''}">★</span>`)
        .join('');

      card.innerHTML = `
        <div class="level-card__header">
          <span class="level-card__num">SECTOR 0${meta.id}</span>
          <span class="level-card__stars">${starStr}</span>
        </div>
        <div class="level-card__title">${meta.name}</div>
        <div class="level-card__meta">${meta.summary}</div>
        <div class="level-card__footer">
          <span>${isUnlocked ? (bestScore > 0 ? `BEST: ${bestScore}` : 'READY') : 'LOCKED'}</span>
          <span class="level-card__action">${isUnlocked ? 'DEPLOY →' : 'SEALED'}</span>
        </div>
      `;

      if (isUnlocked) {
        card.addEventListener('click', () => {
          this.onUiClick();
          this.onStartLevel(meta.id);
        });
      }

      grid.appendChild(card);
    }
  }

  syncSettingsUI() {
    const settings = this.storage.getSettings();
    const volumeSlider = this.rootEl.querySelector('#setting-volume');
    const volumeVal = this.rootEl.querySelector('#setting-volume-value');
    const muteToggle = this.rootEl.querySelector('#setting-mute');
    const touchSelect = this.rootEl.querySelector('#setting-touch');

    if (volumeSlider) volumeSlider.value = String(Math.round(settings.volume * 100));
    if (volumeVal) volumeVal.textContent = `${Math.round(settings.volume * 100)}%`;
    if (muteToggle) muteToggle.checked = settings.muted;
    if (touchSelect) touchSelect.value = settings.touchControls;
  }

  #bindEvents() {
    const playBtn = this.rootEl.querySelector('#btn-play');
    const levelsBtn = this.rootEl.querySelector('#btn-levels');
    const howToBtn = this.rootEl.querySelector('#btn-howto');
    const settingsBtn = this.rootEl.querySelector('#btn-settings');

    if (playBtn) {
      playBtn.addEventListener('click', () => {
        this.onUiClick();
        this.onStartLevel(this.storage.data.unlockedLevel || 1);
      });
    }
    if (levelsBtn) {
      levelsBtn.addEventListener('click', () => {
        this.onUiClick();
        this.renderLevelCards();
        this.switchPanel('levels');
      });
    }
    if (howToBtn) {
      howToBtn.addEventListener('click', () => {
        this.onUiClick();
        this.switchPanel('howto');
      });
    }
    if (settingsBtn) {
      settingsBtn.addEventListener('click', () => {
        this.onUiClick();
        this.syncSettingsUI();
        this.switchPanel('settings');
      });
    }

    const backButtons = this.rootEl.querySelectorAll('[data-menu-back]');
    for (const btn of backButtons) {
      btn.addEventListener('click', () => {
        this.onUiClick();
        this.switchPanel('home');
      });
    }

    const volumeSlider = this.rootEl.querySelector('#setting-volume');
    const volumeVal = this.rootEl.querySelector('#setting-volume-value');
    if (volumeSlider) {
      volumeSlider.addEventListener('input', (e) => {
        const vol = Number(e.target.value) / 100;
        if (volumeVal) volumeVal.textContent = `${Math.round(vol * 100)}%`;
        this.storage.updateSettings({ volume: vol });
        this.onSettingsChanged(this.storage.getSettings());
      });
    }

    const muteToggle = this.rootEl.querySelector('#setting-mute');
    if (muteToggle) {
      muteToggle.addEventListener('change', (e) => {
        this.onUiClick();
        this.storage.updateSettings({ muted: Boolean(e.target.checked) });
        this.onSettingsChanged(this.storage.getSettings());
      });
    }

    const touchSelect = this.rootEl.querySelector('#setting-touch');
    if (touchSelect) {
      touchSelect.addEventListener('change', (e) => {
        this.onUiClick();
        this.storage.updateSettings({ touchControls: e.target.value });
        this.onSettingsChanged(this.storage.getSettings());
      });
    }

    const resetBtn = this.rootEl.querySelector('#btn-reset-progress');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.onUiClick();
        this.storage.resetProgress();
        this.renderLevelCards();
      });
    }
  }
}
