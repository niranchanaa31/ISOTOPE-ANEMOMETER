import { ARENA_BOUNDS, getLevelConfig } from '../levels/levels.js';
import { PlayerRobot } from '../world/playerRobot.js';
import { LabRenderer } from '../world/labRenderer.js';
import { findNearestInRange, resolveWorldCollisions } from '../world/collision.js';
import { AnemometerTower } from '../mechanics/anemometerTower.js';
import { ThermalSystem } from '../mechanics/thermalSystem.js';
import { SynchronizationSystem } from '../mechanics/synchronization.js';
import { ParticleTrailSystem } from '../mechanics/particleTrails.js';
import { calculateLevelResults } from '../mechanics/scoring.js';
import { VfxSystem } from '../engine/vfx.js';
import { HudRenderer } from '../ui/hudRenderer.js';

/**
 * Coordinates active level simulation, physics, hazards, tutorial flow,
 * and state transitions (playing, paused, complete, gameOver).
 */
export class GameSession {
  /**
   * @param {Object} options
   * @param {import('../engine/input.js').InputManager} options.input
   * @param {import('../audio/soundEngine.js').SoundEngine} options.sound
   * @param {import('../core/storage.js').SaveStorage} options.storage
   * @param {(payload: Object) => void} options.onLevelComplete
   * @param {(reason: string) => void} options.onGameOver
   */
  constructor({ input, sound, storage, onLevelComplete, onGameOver }) {
    this.input = input;
    this.sound = sound;
    this.storage = storage;
    this.onLevelComplete = onLevelComplete;
    this.onGameOver = onGameOver;

    this.labRenderer = new LabRenderer();
    this.hudRenderer = new HudRenderer();
    this.player = new PlayerRobot();
    this.thermal = new ThermalSystem();
    this.sync = new SynchronizationSystem();
    this.trails = new ParticleTrailSystem();
    this.vfx = new VfxSystem();

    this.level = getLevelConfig(1);
    this.towers = [];
    this.remainingTime = 90;
    this.engagedTowerId = null;
    this.nearbyTowerId = null;
    this.tutorialStep = 0;
    this.tutorialPostActivated = false;
    this.stabilizationTimer = 0;
    this.stabilizationPending = false;
    this.score = 0;
    this.elapsed = 0;
  }

  /**
   * Loads (or cleanly restarts) a level by number (1..5).
   * @param {number} levelId
   */
  loadLevel(levelId) {
    this.level = getLevelConfig(levelId);
    this.elapsed = 0;
    this.remainingTime = this.level.timeLimit;
    this.engagedTowerId = null;
    this.nearbyTowerId = null;
    this.tutorialStep = 0;
    this.tutorialPostActivated = !this.level.hasTutorial;
    this.stabilizationTimer = 0;
    this.stabilizationPending = false;
    this.score = this.storage.getTotalCampaignScore().totalScore;

    this.player.reset(this.level.spawn.x, this.level.spawn.y);
    this.towers = this.level.towers.map((spec) => new AnemometerTower(spec));
    this.thermal.configure(this.level.thermal);
    this.sync.configure(this.level.stages, this.level.tolerance);

    // For Level 1 tutorial, withhold post-tutorial emitters until player learns Tower 1
    const initialEmitters = (this.level.emitters || []).filter((e) => !e.afterTutorial);
    this.trails.configure(initialEmitters);
    this.vfx.reset(this.towers);

    const stage = this.sync.getCurrentStage();
    for (const t of this.towers) {
      t.recompute(this.thermal.multiplier, stage.targetWind, this.level.tolerance);
    }
  }

  restartLevel() {
    this.loadLevel(this.level.id);
  }

  /**
   * Advances simulation by dt seconds while actively playing.
   * @param {number} dt
   */
  update(dt) {
    this.elapsed += dt;
    this.vfx.update(dt);

    // Handle Level 5 celebratory stabilization sequence before victory modal
    if (this.stabilizationPending) {
      this.stabilizationTimer += dt;
      for (const t of this.towers) {
        t.update(dt, this.thermal.multiplier, this.sync.getCurrentStage().targetWind, this.level.tolerance);
      }
      if (Math.random() < dt * 4) {
        const t = this.towers[Math.floor(Math.random() * this.towers.length)];
        this.vfx.spawnSyncBurst(t.x, t.y, '#34d399');
      }
      if (this.stabilizationTimer >= 2.2) {
        this.stabilizationPending = false;
        this.#finishLevel();
      }
      return;
    }

    // Countdown level timer
    this.remainingTime -= dt;
    if (this.remainingTime <= 0) {
      this.remainingTime = 0;
      this.sound.playGameOver();
      this.onGameOver('Containment countdown expired before calibration completed.');
      return;
    }

    // Update thermal cycles
    const phaseChanged = this.thermal.update(dt);
    if (phaseChanged) {
      this.sound.playThermalShift(this.thermal.phase);
    }

    // Update player movement & world collision
    const moveVec = this.input.getMovementVector();
    this.player.update(dt, moveVec);
    resolveWorldCollisions(this.player, this.level.obstacles, ARENA_BOUNDS, this.towers);

    // Nearby tower check
    const nearest = findNearestInRange(this.player, this.towers, 80);
    this.nearbyTowerId = nearest ? nearest.id : null;

    // Auto-disengage if robot moves away from engaged tower
    let engagedTower = this.#getTowerById(this.engagedTowerId);
    if (engagedTower) {
      const dist = Math.hypot(this.player.x - engagedTower.x, this.player.y - engagedTower.y);
      if (dist > engagedTower.interactRadius + 16) {
        this.engagedTowerId = null;
        this.player.interactingTowerId = null;
        engagedTower = null;
      }
    }

    // Toggle interact with E or virtual E
    const interactPressed = this.input.consumeJustPressed('KeyE') || this.input.virtualActions.interact;
    if (interactPressed) {
      if (this.engagedTowerId !== null) {
        this.engagedTowerId = null;
        this.player.interactingTowerId = null;
        this.sound.playEngage(false);
      } else if (nearest) {
        this.engagedTowerId = nearest.id;
        this.player.interactingTowerId = nearest.id;
        this.sound.playEngage(true);
      }
      engagedTower = this.#getTowerById(this.engagedTowerId);
    }

    // Pointer click/drag on nearby tower engages & rotates circular dial
    const stage = this.sync.getCurrentStage();
    if (this.input.pointer.justDown) {
      const clickedNearby = this.towers.find(
        (t) =>
          Math.hypot(this.input.pointer.x - t.x, this.input.pointer.y - t.y) <= 68 &&
          Math.hypot(this.player.x - t.x, this.player.y - t.y) <= t.interactRadius + 8
      );
      if (clickedNearby && this.engagedTowerId !== clickedNearby.id) {
        this.engagedTowerId = clickedNearby.id;
        this.player.interactingTowerId = clickedNearby.id;
        engagedTower = clickedNearby;
        this.sound.playEngage(true);
      }
    }

    // Rotor adjustment controls (Q/R + Shift + Mouse Circular Drag)
    if (engagedTower) {
      const fine = this.input.isShiftHeld();
      const speedDeg = fine ? 22 : 105;
      let rotated = false;

      if (this.input.isDown('KeyQ') || this.input.virtualActions.rotateLeft) {
        engagedTower.adjustAngle(-speedDeg * dt, this.thermal.multiplier, stage.targetWind, this.level.tolerance);
        rotated = true;
      }
      if (this.input.isDown('KeyR') || this.input.virtualActions.rotateRight) {
        engagedTower.adjustAngle(speedDeg * dt, this.thermal.multiplier, stage.targetWind, this.level.tolerance);
        rotated = true;
      }

      if (this.input.pointer.down) {
        const pdx = this.input.pointer.x - engagedTower.x;
        const pdy = this.input.pointer.y - engagedTower.y;
        const pdist = Math.hypot(pdx, pdy);
        if (pdist >= 12 && pdist <= 150) {
          const pointerDeg = (Math.atan2(pdy, pdx) * 180) / Math.PI;
          engagedTower.setAngle(pointerDeg, this.thermal.multiplier, stage.targetWind, this.level.tolerance);
          rotated = true;
        }
      }

      if (rotated) {
        this.sound.playRotorStep(fine);
      }
    }

    // Update all towers
    for (const tower of this.towers) {
      tower.update(dt, this.thermal.multiplier, stage.targetWind, this.level.tolerance);
    }

    // Tutorial progression (Level 1)
    if (this.level.hasTutorial) {
      this.#updateTutorial(engagedTower);
    }

    // Update decaying particle trails
    const trailEvents = this.trails.update(dt);
    if (trailEvents.warningStarted) {
      this.sound.playHazardWarning();
    }

    // Player hazard collision check
    if (this.player.invulnTimer <= 0) {
      const hit = this.trails.checkPlayerCollision(this.player);
      if (hit.hit) {
        this.player.energy = Math.max(0, this.player.energy - 1);
        this.player.invulnTimer = 1.65;
        this.player.hitFlash = 1;
        this.player.x += hit.nx * 14;
        this.player.y += hit.ny * 14;
        this.player.vx = hit.nx * 230;
        this.player.vy = hit.ny * 230;
        resolveWorldCollisions(this.player, this.level.obstacles, ARENA_BOUNDS, this.towers);
        this.vfx.spawnCollisionSparks(this.player.x, this.player.y);
        this.sound.playCollision();

        if (this.player.energy <= 0) {
          this.sound.playGameOver();
          this.onGameOver('Robot energy depleted by decaying isotope trails.');
          return;
        }
      }
    }

    // Update synchronization state
    const syncRes = this.sync.update(dt, this.towers);
    if (syncRes.event === 'synced_locked') {
      this.sound.playSyncLock();
      for (const t of this.towers) {
        this.vfx.spawnSyncBurst(t.x, t.y, '#34d399');
      }
    } else if (syncRes.event === 'stage_complete') {
      this.sound.playStageComplete();
      for (const t of this.towers) {
        this.vfx.spawnSyncBurst(t.x, t.y, '#22d3ee');
      }
    } else if (syncRes.event === 'level_complete') {
      if (this.level.id === 5) {
        this.stabilizationPending = true;
        this.stabilizationTimer = 0;
        this.sound.playVictory();
        for (const t of this.towers) {
          this.vfx.spawnSyncBurst(t.x, t.y, '#34d399');
        }
      } else {
        this.#finishLevel();
      }
    }
  }

  /**
   * Renders the entire laboratory world, towers, gauges, trails, robot, VFX, and HUD.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    const thermalState = this.thermal.getState();
    const stage = this.sync.getCurrentStage();
    const shake = this.vfx.getShakeOffset();

    ctx.save();
    ctx.translate(shake.x, shake.y);

    this.labRenderer.renderEnvironment(ctx, {
      bounds: ARENA_BOUNDS,
      rings: this.level.rings,
      obstacles: this.level.obstacles,
      pathways: this.level.pathways,
      thermal: thermalState,
      elapsed: this.elapsed,
    });

    this.trails.render(ctx, this.elapsed);

    for (const tower of this.towers) {
      tower.render(ctx, {
        isNearby: tower.id === this.nearbyTowerId,
        isEngaged: tower.id === this.engagedTowerId,
        elapsed: this.elapsed,
      });
    }

    this.player.render(ctx, this.elapsed);

    for (const tower of this.towers) {
      tower.renderGauge(ctx, stage.targetWind, this.level.tolerance, tower.id === this.engagedTowerId);
    }

    this.vfx.render(ctx);
    this.labRenderer.renderLightingOverlay(ctx, thermalState);

    ctx.restore();

    this.hudRenderer.render(ctx, {
      level: this.level,
      remainingTime: this.remainingTime,
      player: this.player,
      score: this.score,
      thermal: thermalState,
      sync: this.sync,
      engagedTower: this.#getTowerById(this.engagedTowerId),
      nearbyTower: this.#getTowerById(this.nearbyTowerId),
      warningsActive: this.trails.activeWarningCount > 0 || this.trails.beams.length > 0,
      tutorialHint: this.#getTutorialHint(),
      elapsed: this.elapsed,
      stabilizationTimer: this.stabilizationPending ? this.stabilizationTimer : 0,
    });
  }

  #finishLevel() {
    const results = calculateLevelResults({
      levelConfig: this.level,
      remainingTime: this.remainingTime,
      energy: this.player.energy,
      maxEnergy: this.player.maxEnergy,
      accuracyRatio: this.sync.getAverageAccuracy(),
    });
    this.storage.recordLevelResult(this.level.id, results.totalScore, results.stars);
    if (this.level.id < 5) {
      this.sound.playLevelComplete();
    }
    this.onLevelComplete({
      level: this.level,
      remainingTime: this.remainingTime,
      energy: this.player.energy,
      maxEnergy: this.player.maxEnergy,
      results,
      isFinalVictory: this.level.id === 5,
    });
  }

  #updateTutorial(engagedTower) {
    const t1 = this.towers[0];
    if (this.tutorialStep === 0 && engagedTower?.id === 1) {
      this.tutorialStep = 1;
    } else if (this.tutorialStep === 1 && t1?.isSynchronized) {
      this.tutorialStep = 2;
      if (!this.tutorialPostActivated) {
        this.tutorialPostActivated = true;
        this.thermal.enableAfterTutorial();
        this.trails.configure(this.level.emitters || []);
      }
    }
  }

  #getTutorialHint() {
    if (!this.level.hasTutorial) return '';
    if (this.tutorialStep === 0) {
      return 'Step 1: Move with WASD / Arrows to Tower T1 and press [E] to engage.';
    }
    if (this.tutorialStep === 1) {
      return 'Step 2: Rotate with [Q]/[R] (Shift = fine) or drag the circular dial to reach 5.0 ±0.5 m/s.';
    }
    return 'Step 3: Watch the purple trail warning! Cross safely to Tower T2 and equalize both towers.';
  }

  #getTowerById(id) {
    if (id === null || id === undefined) return null;
    return this.towers.find((t) => t.id === id) || null;
  }
}
