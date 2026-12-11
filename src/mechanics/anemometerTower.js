import { computeAngleEfficiency, computeWindSpeed, normalizeAngleDeg } from './physics.js';

/**
 * Metallic anemometer tower with animated three-cup rotor, adjustable angle dial,
 * airflow vector guide, and integrated circular wind-speed gauge.
 */
export class AnemometerTower {
  /**
   * @param {Object} spec
   * @param {number} spec.id
   * @param {number} spec.x
   * @param {number} spec.y
   * @param {number} spec.baseWind
   * @param {number} [spec.airflowAngle=0]
   * @param {number} [spec.initialAngle=120]
   * @param {'top'|'bottom'|'left'|'right'} [spec.gaugePlacement='top']
   */
  constructor(spec) {
    this.id = spec.id;
    this.x = spec.x;
    this.y = spec.y;
    this.baseWind = spec.baseWind;
    this.airflowAngle = spec.airflowAngle || 0;
    this.initialAngle = normalizeAngleDeg(spec.initialAngle ?? 135);
    this.rotorAngle = this.initialAngle;
    this.gaugePlacement = spec.gaugePlacement || 'top';
    this.solidRadius = 24;
    this.interactRadius = 80;

    this.cupSpinAngle = Math.random() * Math.PI * 2;
    this.angleEfficiency = 0.5;
    this.windSpeed = 0;
    this.isSynchronized = false;
    this.syncPulse = 0;
    this.rotorTrail = [];
  }

  reset() {
    this.rotorAngle = this.initialAngle;
    this.syncPulse = 0;
    this.rotorTrail = [];
  }

  /**
   * Adjusts rotor angle by delta degrees and immediately recomputes readings.
   * @param {number} deltaDeg
   * @param {number} thermalMultiplier
   * @param {number} targetWind
   * @param {number} tolerance
   */
  adjustAngle(deltaDeg, thermalMultiplier, targetWind, tolerance) {
    this.rotorAngle = normalizeAngleDeg(this.rotorAngle + deltaDeg);
    this.recompute(thermalMultiplier, targetWind, tolerance);
  }

  /**
   * Sets rotor angle directly (used for mouse/touch circular dial dragging).
   * @param {number} angleDeg
   * @param {number} thermalMultiplier
   * @param {number} targetWind
   * @param {number} tolerance
   */
  setAngle(angleDeg, thermalMultiplier, targetWind, tolerance) {
    this.rotorAngle = normalizeAngleDeg(angleDeg);
    this.recompute(thermalMultiplier, targetWind, tolerance);
  }

  /**
   * Recomputes wind speed and synchronization flag immediately.
   * @param {number} thermalMultiplier
   * @param {number} targetWind
   * @param {number} tolerance
   */
  recompute(thermalMultiplier, targetWind, tolerance) {
    this.angleEfficiency = computeAngleEfficiency(this.rotorAngle, this.airflowAngle);
    this.windSpeed = computeWindSpeed(this.baseWind, this.rotorAngle, this.airflowAngle, thermalMultiplier);
    this.isSynchronized = Math.abs(this.windSpeed - targetWind) <= tolerance;
  }

  /**
   * Updates cup rotor spin animation and rotor glow trails.
   * @param {number} dt
   * @param {number} thermalMultiplier
   * @param {number} targetWind
   * @param {number} tolerance
   */
  update(dt, thermalMultiplier, targetWind, tolerance) {
    this.recompute(thermalMultiplier, targetWind, tolerance);
    const spinRate = 1.4 + this.windSpeed * 0.95;
    this.cupSpinAngle = (this.cupSpinAngle + dt * spinRate) % (Math.PI * 2);

    if (this.isSynchronized) {
      this.syncPulse = Math.min(1, this.syncPulse + dt * 4);
    } else {
      this.syncPulse = Math.max(0, this.syncPulse - dt * 4);
    }
  }

  /**
   * Renders the tower structure, interaction ring, three-cup rotor, and dial.
   * @param {CanvasRenderingContext2D} ctx
   * @param {Object} opts
   */
  render(ctx, { isNearby, isEngaged, elapsed }) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Interaction zone ring
    if (isEngaged || isNearby) {
      ctx.save();
      ctx.strokeStyle = isEngaged
        ? 'rgba(52, 211, 153, 0.85)'
        : `rgba(34, 211, 238, ${0.35 + 0.2 * Math.sin(elapsed * 5)})`;
      ctx.lineWidth = isEngaged ? 2.5 : 1.5;
      ctx.setLineDash(isEngaged ? [] : [8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, this.interactRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active circular rotor angle dial ring when engaged
    if (isEngaged) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();

      // Tick marks every 30 deg
      for (let d = 0; d < 360; d += 30) {
        const rad = (d * Math.PI) / 180;
        const inner = d % 90 === 0 ? 46 : 50;
        ctx.strokeStyle = d % 90 === 0 ? 'rgba(226, 232, 240, 0.7)' : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
        ctx.lineTo(Math.cos(rad) * 56, Math.sin(rad) * 56);
        ctx.stroke();
      }
    }

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.arc(3, 5, this.solidRadius + 2, 0, Math.PI * 2);
    ctx.fill();

    // Airflow direction chevron outside base
    const flowRad = (this.airflowAngle * Math.PI) / 180;
    ctx.save();
    ctx.rotate(flowRad);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-36, -4);
    ctx.lineTo(-28, 0);
    ctx.lineTo(-36, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Metallic pedestal base
    const baseGrad = ctx.createRadialGradient(-6, -6, 4, 0, 0, this.solidRadius);
    baseGrad.addColorStop(0, '#64748b');
    baseGrad.addColorStop(0.65, '#334155');
    baseGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.arc(0, 0, this.solidRadius, 0, Math.PI * 2);
    ctx.fill();

    // Glowing tower status ring
    const statusColor = this.isSynchronized ? '#34d399' : isEngaged ? '#22d3ee' : '#f59e0b';
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.solidRadius - 2, 0, Math.PI * 2);
    ctx.stroke();

    // Adjustable rotor orientation vane (user-controlled angle)
    const vaneRad = (this.rotorAngle * Math.PI) / 180;
    ctx.save();
    ctx.rotate(vaneRad);
    ctx.strokeStyle = isEngaged ? '#34d399' : '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(34, 0);
    ctx.stroke();

    // Pointer tip
    ctx.fillStyle = isEngaged ? '#6ee7b7' : '#bae6fd';
    ctx.beginPath();
    ctx.arc(34, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Glowing rotor motion trail arc
    ctx.save();
    ctx.rotate(this.cupSpinAngle);
    ctx.strokeStyle = this.isSynchronized
      ? 'rgba(52, 211, 153, 0.35)'
      : 'rgba(34, 211, 238, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const start = (i * Math.PI * 2) / 3 - 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, 20, start, start + 0.5);
      ctx.stroke();
    }

    // Three-cup rotor arms (120 deg apart)
    for (let i = 0; i < 3; i++) {
      const armAngle = (i * Math.PI * 2) / 3;
      const cx = Math.cos(armAngle) * 19;
      const cy = Math.sin(armAngle) * 19;

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      // Cup hemisphere
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.8, armAngle + 0.3, armAngle + Math.PI + 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Center hub + tower ID number
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`T${this.id}`, 0, 0.5);

    ctx.restore();
  }

  /**
   * Renders the animated circular wind-speed gauge beside the tower.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} targetWind
   * @param {number} tolerance
   * @param {boolean} isEngaged
   */
  renderGauge(ctx, targetWind, tolerance, isEngaged) {
    let ox = 0;
    let oy = -64;
    if (this.gaugePlacement === 'bottom') {
      ox = 0;
      oy = 66;
    } else if (this.gaugePlacement === 'left') {
      ox = -74;
      oy = 0;
    } else if (this.gaugePlacement === 'right') {
      ox = 74;
      oy = 0;
    }

    const gx = this.x + ox;
    const gy = this.y + oy;
    const maxScale = Math.max(10, Math.ceil(this.baseWind * 1.25));

    ctx.save();
    ctx.translate(gx, gy);

    // Compact holographic backing plate
    ctx.fillStyle = isEngaged ? 'rgba(8, 22, 36, 0.94)' : 'rgba(8, 16, 28, 0.88)';
    ctx.strokeStyle = this.isSynchronized
      ? 'rgba(52, 211, 153, 0.85)'
      : isEngaged
        ? 'rgba(34, 211, 238, 0.85)'
        : 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = isEngaged ? 2 : 1.4;
    ctx.beginPath();
    ctx.roundRect(-42, -30, 84, 58, 7);
    ctx.fill();
    ctx.stroke();

    // Circular gauge arc
    const arcRadius = 17;
    const arcY = -6;
    const startA = Math.PI * 0.8;
    const endA = Math.PI * 2.2;
    const span = endA - startA;

    // Background track
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, arcY, arcRadius, startA, endA);
    ctx.stroke();

    // Target tolerance arc band
    const minRatio = Math.max(0, Math.min(1, (targetWind - tolerance) / maxScale));
    const maxRatio = Math.max(0, Math.min(1, (targetWind + tolerance) / maxScale));
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(0, arcY, arcRadius, startA + minRatio * span, startA + maxRatio * span);
    ctx.stroke();

    // Current wind needle
    const valRatio = Math.max(0, Math.min(1, this.windSpeed / maxScale));
    const needleA = startA + valRatio * span;
    ctx.strokeStyle = this.isSynchronized ? '#34d399' : '#fb923c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, arcY);
    ctx.lineTo(Math.cos(needleA) * (arcRadius - 2), arcY + Math.sin(needleA) * (arcRadius - 2));
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, arcY, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Numeric wind speed in m/s
    ctx.fillStyle = this.isSynchronized ? '#6ee7b7' : '#f8fafc';
    ctx.font = 'bold 10px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${this.windSpeed.toFixed(2)} m/s`, 0, 14);

    // SYNC / UNSYNC status badge
    ctx.fillStyle = this.isSynchronized ? '#34d399' : '#f59e0b';
    ctx.font = 'bold 8.5px Consolas, monospace';
    ctx.fillText(this.isSynchronized ? `SYNC` : `TGT ${targetWind.toFixed(1)}`, 0, 24);

    ctx.restore();
  }
}
