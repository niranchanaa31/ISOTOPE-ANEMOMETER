/**
 * Tracks multi-tower wind-speed equalization, configurable tolerance,
 * synchronization hold countdown, and multi-stage target progression.
 */
export class SynchronizationSystem {
  constructor() {
    this.stageIndex = 0;
    this.stages = [];
    this.tolerance = 0.5;
    this.syncTimer = 0;
    this.syncedCount = 0;
    this.allSynced = false;
    this.wasAllSynced = false;
    this.accuracySamples = [];
  }

  /**
   * @param {Array<{ targetWind: number, syncDuration: number, label?: string }>} stages
   * @param {number} tolerance
   */
  configure(stages, tolerance) {
    this.stages = stages;
    this.tolerance = tolerance;
    this.stageIndex = 0;
    this.syncTimer = 0;
    this.syncedCount = 0;
    this.allSynced = false;
    this.wasAllSynced = false;
    this.accuracySamples = [];
  }

  getCurrentStage() {
    return this.stages[this.stageIndex] || this.stages[0];
  }

  /**
   * Updates synchronization progress for the current frame.
   * @param {number} dt
   * @param {Array<import('./anemometerTower.js').AnemometerTower>} towers
   * @returns {{ event: 'none'|'synced_locked'|'synced_lost'|'stage_complete'|'level_complete', stageIndex: number }}
   */
  update(dt, towers) {
    const stage = this.getCurrentStage();
    let count = 0;
    let totalError = 0;

    for (const tower of towers) {
      if (tower.isSynchronized) {
        count++;
      }
      totalError += Math.abs(tower.windSpeed - stage.targetWind);
    }

    this.syncedCount = count;
    this.allSynced = towers.length > 0 && count === towers.length;

    let event = 'none';
    if (this.allSynced && !this.wasAllSynced) {
      event = 'synced_locked';
    } else if (!this.allSynced && this.wasAllSynced && this.syncTimer > 0) {
      event = 'synced_lost';
    }
    this.wasAllSynced = this.allSynced;

    if (this.allSynced) {
      this.syncTimer += dt;
      const avgError = totalError / Math.max(1, towers.length);
      this.accuracySamples.push(Math.max(0, 1 - avgError / Math.max(0.05, this.tolerance)));

      if (this.syncTimer >= stage.syncDuration) {
        if (this.stageIndex + 1 < this.stages.length) {
          this.stageIndex += 1;
          this.syncTimer = 0;
          this.allSynced = false;
          this.wasAllSynced = false;
          return { event: 'stage_complete', stageIndex: this.stageIndex };
        }
        return { event: 'level_complete', stageIndex: this.stageIndex };
      }
    } else {
      this.syncTimer = 0;
    }

    return { event, stageIndex: this.stageIndex };
  }

  /**
   * Returns average normalized accuracy in [0, 1] for bonus scoring.
   */
  getAverageAccuracy() {
    if (this.accuracySamples.length === 0) return 0.5;
    const sum = this.accuracySamples.reduce((a, b) => a + b, 0);
    return Math.max(0, Math.min(1, sum / this.accuracySamples.length));
  }
}
