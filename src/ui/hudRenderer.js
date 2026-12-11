import { GAME_CONFIG } from '../config.js';

/**
 * Renders animated holographic top and bottom HUD bars, active rotor readouts,
 * thermal cycle meters, synchronization progress, and tutorial prompts.
 */
export class HudRenderer {
  constructor() {
    this.width = GAME_CONFIG.logicalWidth;
    this.height = GAME_CONFIG.logicalHeight;
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {Object} state
   */
  render(ctx, state) {
    const {
      level,
      remainingTime,
      player,
      score,
      thermal,
      sync,
      engagedTower,
      nearbyTower,
      warningsActive,
      tutorialHint,
      elapsed,
      stabilizationTimer,
    } = state;

    this.#renderTopBar(ctx, { level, remainingTime, player, score, thermal, sync, elapsed });
    this.#renderBottomBar(ctx, {
      level,
      sync,
      engagedTower,
      nearbyTower,
      warningsActive,
      elapsed,
    });

    if (tutorialHint) {
      this.#renderTutorialBanner(ctx, tutorialHint);
    }

    if (stabilizationTimer > 0) {
      this.#renderStabilizationBanner(ctx, stabilizationTimer);
    }
  }

  #renderTopBar(ctx, { level, remainingTime, player, score, thermal, sync, elapsed }) {
    // Top holographic bar background
    ctx.fillStyle = 'rgba(6, 13, 24, 0.92)';
    ctx.fillRect(0, 0, this.width, 66);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 66);
    ctx.lineTo(this.width, 66);
    ctx.stroke();

    // 1. Sector / Level Box
    this.#drawHudPanel(ctx, 16, 8, 255, 50, 'rgba(34, 211, 238, 0.35)');
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 10px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`SECTOR 0${level.id} / 05`, 28, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px Segoe UI, sans-serif';
    ctx.fillText(level.name.toUpperCase(), 28, 45);

    // 2. Timer Box
    const lowTime = remainingTime <= 15;
    const timerColor = lowTime ? (Math.sin(elapsed * 10) > 0 ? '#f87171' : '#fbbf24') : '#e2e8f0';
    this.#drawHudPanel(ctx, 283, 8, 132, 50, lowTime ? 'rgba(248, 113, 113, 0.65)' : 'rgba(34, 211, 238, 0.3)');
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px Consolas, monospace';
    ctx.fillText('TIME LEFT', 295, 24);
    ctx.fillStyle = timerColor;
    ctx.font = 'bold 20px Consolas, monospace';
    ctx.fillText(`${Math.max(0, remainingTime).toFixed(1)}s`, 295, 47);

    // 3. Player Energy Box
    this.#drawHudPanel(ctx, 427, 8, 158, 50, player.energy <= 1 ? 'rgba(248, 113, 113, 0.65)' : 'rgba(34, 211, 238, 0.3)');
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px Consolas, monospace';
    ctx.fillText(`ENERGY (${player.energy}/${player.maxEnergy})`, 439, 24);
    for (let i = 0; i < player.maxEnergy; i++) {
      const cx = 445 + i * 36;
      const active = i < player.energy;
      ctx.fillStyle = active ? '#22d3ee' : 'rgba(51, 65, 85, 0.7)';
      ctx.strokeStyle = active ? '#a5f3fc' : '#475569';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx, 32, 28, 15, 3);
      ctx.fill();
      ctx.stroke();
    }

    // 4. Thermal Phase & Cycle Progress Box
    let phaseLabel = 'STABLE';
    let phaseColor = '#38bdf8';
    if (thermal.phase === 'expansion') {
      phaseLabel = `EXPANSION (${thermal.multiplier.toFixed(2)}x)`;
      phaseColor = '#fb923c';
    } else if (thermal.phase === 'contraction') {
      phaseLabel = `CONTRACTION (${thermal.multiplier.toFixed(2)}x)`;
      phaseColor = '#38bdf8';
    } else {
      phaseLabel = `STABLE (${thermal.multiplier.toFixed(2)}x)`;
      phaseColor = '#34d399';
    }

    this.#drawHudPanel(ctx, 597, 8, 250, 50, phaseColor);
    ctx.fillStyle = phaseColor;
    ctx.font = 'bold 10.5px Consolas, monospace';
    ctx.fillText(`THERMAL: ${phaseLabel}`, 609, 24);

    // Thermal cycle progress bar
    const barX = 609;
    const barY = 34;
    const barW = 224;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(barX, barY, barW, 10);
    // Half-cycle marker
    ctx.fillStyle = 'rgba(251, 146, 60, 0.32)';
    ctx.fillRect(barX, barY, barW / 2, 10);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.fillRect(barX + barW / 2, barY, barW / 2, 10);

    if (thermal.enabled) {
      const markerX = barX + thermal.cycleProgress * barW;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(markerX - 2, barY - 2, 4, 14);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '9px Consolas, monospace';
      ctx.fillText(`NEXT: ${thermal.nextPhaseSeconds.toFixed(1)}s`, barX, 54);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '9px Consolas, monospace';
      ctx.fillText('CALIBRATION LOCKED', barX, 54);
    }

    // 5. Target & Sync Counter Box
    const stage = sync.getCurrentStage();
    this.#drawHudPanel(ctx, 859, 8, 255, 50, sync.allSynced ? '#34d399' : 'rgba(34, 211, 238, 0.35)');
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px Consolas, monospace';
    ctx.fillText(
      `STAGE ${sync.stageIndex + 1}/${sync.stages.length}  •  SYNC ${sync.syncedCount}/${level.towers.length}`,
      871,
      24
    );
    ctx.fillStyle = sync.allSynced ? '#6ee7b7' : '#fbbf24';
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.fillText(`TGT ${stage.targetWind.toFixed(1)} ±${sync.tolerance.toFixed(2)} m/s`, 871, 46);

    // 6. Score Box (leaving top-right corner clear for Pause button)
    this.#drawHudPanel(ctx, 1124, 8, 92, 50, 'rgba(34, 211, 238, 0.3)');
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px Consolas, monospace';
    ctx.fillText('SCORE', 1134, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px Consolas, monospace';
    ctx.fillText(`${score}`, 1134, 46);
  }

  #renderBottomBar(ctx, { level, sync, engagedTower, nearbyTower, warningsActive, elapsed }) {
    const barY = 670;
    ctx.fillStyle = 'rgba(6, 13, 24, 0.92)';
    ctx.fillRect(0, barY, this.width, 50);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, barY);
    ctx.lineTo(this.width, barY);
    ctx.stroke();

    const activeTower = engagedTower || nearbyTower;

    // Left: Active Tower Angle & Controls readout
    ctx.textAlign = 'left';
    if (engagedTower) {
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 13px Consolas, monospace';
      ctx.fillText(
        `ENGAGED T${engagedTower.id}  |  ROTOR: ${Math.round(engagedTower.rotorAngle)}°  |  SPEED: ${engagedTower.windSpeed.toFixed(2)} m/s`,
        22,
        barY + 22
      );
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px Consolas, monospace';
      ctx.fillText('Q/R: Rotate  •  SHIFT: Fine  •  MOUSE DRAG: Circular Dial  •  E: Release', 22, barY + 39);
    } else if (nearbyTower) {
      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 13px Consolas, monospace';
      ctx.fillText(
        `NEAR TOWER T${nearbyTower.id} (ROTOR ${Math.round(nearbyTower.rotorAngle)}°) — PRESS [E] TO CALIBRATE`,
        22,
        barY + 22
      );
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px Consolas, monospace';
      ctx.fillText('WASD / Arrows: Move  •  E: Engage Tower  •  P / Esc: Pause', 22, barY + 39);
    } else {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.fillText(`${level.subtitle}`, 22, barY + 22);
      ctx.fillStyle = '#64748b';
      ctx.font = '11px Consolas, monospace';
      ctx.fillText('Move with WASD / Arrows near any tower and press [E] to adjust rotor angles.', 22, barY + 39);
    }

    // Center-Right: Synchronization Hold Countdown Bar
    const stage = sync.getCurrentStage();
    const syncBarX = 760;
    const syncBarW = 260;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = sync.allSynced ? '#34d399' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(syncBarX, barY + 11, syncBarW, 28, 6);
    ctx.fill();
    ctx.stroke();

    const ratio = Math.max(0, Math.min(1, sync.syncTimer / stage.syncDuration));
    if (ratio > 0) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.55)';
      ctx.beginPath();
      ctx.roundRect(syncBarX + 2, barY + 13, (syncBarW - 4) * ratio, 24, 4);
      ctx.fill();
    }

    ctx.fillStyle = sync.allSynced ? '#ecfdf5' : '#94a3b8';
    ctx.font = 'bold 11.5px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      sync.allSynced
        ? `SYNCHRONIZING: ${sync.syncTimer.toFixed(1)}s / ${stage.syncDuration.toFixed(1)}s`
        : `HOLD SYNC (${sync.syncedCount}/${level.towers.length} READY)`,
      syncBarX + syncBarW / 2,
      barY + 29
    );

    // Far Right: Hazard Warning Indicator
    const warnX = 1036;
    const warnW = 228;
    const blink = warningsActive && Math.sin(elapsed * 14) > 0;
    ctx.fillStyle = warningsActive
      ? (blink ? 'rgba(168, 85, 247, 0.35)' : 'rgba(88, 28, 135, 0.45)')
      : 'rgba(15, 23, 42, 0.75)';
    ctx.strokeStyle = warningsActive ? '#e879f9' : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(warnX, barY + 11, warnW, 28, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = warningsActive ? '#f5d0fe' : '#64748b';
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.fillText(
      warningsActive ? '▲ ISOTOPE TRAIL WARNING' : activeTower ? `TOWER T${activeTower.id} TRACKED` : 'HAZARD MONITOR: CLEAR',
      warnX + warnW / 2,
      barY + 29
    );
  }

  #renderTutorialBanner(ctx, text) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 22, 38, 0.9)';
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(240, 78, 800, 34, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 12.5px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`TUTORIAL: ${text}`, 640, 99);
    ctx.restore();
  }

  #renderStabilizationBanner(ctx, timer) {
    ctx.save();
    ctx.fillStyle = `rgba(16, 185, 129, ${Math.min(0.28, timer * 0.14)})`;
    ctx.fillRect(0, 66, this.width, 604);
    ctx.fillStyle = 'rgba(6, 78, 59, 0.92)';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(350, 326, 580, 72, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ecfdf5';
    ctx.font = 'bold 20px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CYCLOTRON CORE STABILIZED!', 640, 358);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '13px Consolas, monospace';
    ctx.fillText('Final containment harmonics verified across all 6 towers.', 640, 382);
    ctx.restore();
  }

  #drawHudPanel(ctx, x, y, w, h, borderColor) {
    ctx.fillStyle = 'rgba(13, 25, 43, 0.86)';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 6);
    ctx.fill();
    ctx.stroke();
  }
}
