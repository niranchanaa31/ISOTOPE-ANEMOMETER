import { GAME_CONFIG } from '../config.js';

const DEFAULT_SAVE = {
  unlockedLevel: 1,
  levels: {},
  settings: {
    volume: 0.7,
    muted: false,
    touchControls: 'auto',
  },
};

/**
 * Persists player progression, scores, and settings in LocalStorage.
 */
export class SaveStorage {
  constructor(storageKey = GAME_CONFIG.storageKey) {
    this.storageKey = storageKey;
    this.data = this.load();
  }

  /**
   * Loads saved state safely, falling back to defaults if unavailable or corrupt.
   * @returns {typeof DEFAULT_SAVE}
   */
  load() {
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        return structuredClone(DEFAULT_SAVE);
      }
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.max(1, Math.min(GAME_CONFIG.totalLevels, Number(parsed.unlockedLevel) || 1)),
        levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
        settings: {
          volume: typeof parsed.settings?.volume === 'number' ? Math.max(0, Math.min(1, parsed.settings.volume)) : 0.7,
          muted: Boolean(parsed.settings?.muted),
          touchControls: ['auto', 'on', 'off'].includes(parsed.settings?.touchControls)
            ? parsed.settings.touchControls
            : 'auto',
        },
      };
    } catch {
      return structuredClone(DEFAULT_SAVE);
    }
  }

  /**
   * Saves current state to LocalStorage.
   */
  save() {
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota or private browsing errors gracefully.
    }
  }

  getSettings() {
    return this.data.settings;
  }

  updateSettings(patch) {
    this.data.settings = { ...this.data.settings, ...patch };
    this.save();
  }

  resetProgress() {
    this.data.unlockedLevel = 1;
    this.data.levels = {};
    this.save();
  }

  /**
   * Saves level completion stars, best score, and unlocks the next level.
   * @param {number} levelId
   * @param {number} score
   * @param {number} stars
   */
  recordLevelResult(levelId, score, stars) {
    const prev = this.data.levels[levelId] || { bestScore: 0, stars: 0, completed: false };
    this.data.levels[levelId] = {
      completed: true,
      bestScore: Math.max(prev.bestScore || 0, score),
      stars: Math.max(prev.stars || 0, stars),
    };
    if (levelId >= this.data.unlockedLevel && levelId < GAME_CONFIG.totalLevels) {
      this.data.unlockedLevel = levelId + 1;
    }
    this.save();
  }

  getTotalCampaignScore() {
    let total = 0;
    let totalStars = 0;
    for (const lvl of Object.values(this.data.levels || {})) {
      total += lvl.bestScore || 0;
      totalStars += lvl.stars || 0;
    }
    return { totalScore: total, totalStars };
  }
}
