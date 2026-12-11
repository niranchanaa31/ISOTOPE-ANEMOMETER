/**
 * Detailed top-down maintenance robot controlled by the player.
 */
export class PlayerRobot {
  /**
   * @param {number} x
   * @param {number} y
   */
  constructor(x = 140, y = 360) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = 18;
    this.angle = 0;
    this.maxSpeed = 245;
    this.accel = 1550;
    this.friction = 10.5;
    this.walkPhase = 0;
    this.energy = 3;
    this.maxEnergy = 3;
    this.invulnTimer = 0;
    this.hitFlash = 0;
    this.interactingTowerId = null;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.walkPhase = 0;
    this.energy = this.maxEnergy;
    this.invulnTimer = 0;
    this.hitFlash = 0;
    this.interactingTowerId = null;
  }

  /**
   * Updates velocity, smooth acceleration, orientation, and animation timers.
   * @param {number} dt
   * @param {{ x: number, y: number }} moveVec
   */
  update(dt, moveVec) {
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt * 3.5);
    }

    if (Math.abs(moveVec.x) > 0.01 || Math.abs(moveVec.y) > 0.01) {
      this.vx += moveVec.x * this.accel * dt;
      this.vy += moveVec.y * this.accel * dt;
    } else {
      const damp = Math.exp(-this.friction * dt);
      this.vx *= damp;
      this.vy *= damp;
      if (Math.hypot(this.vx, this.vy) < 4) {
        this.vx = 0;
        this.vy = 0;
      }
    }

    const speed = Math.hypot(this.vx, this.vy);
    if (speed > this.maxSpeed) {
      const ratio = this.maxSpeed / speed;
      this.vx *= ratio;
      this.vy *= ratio;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (speed > 12) {
      const targetAngle = Math.atan2(this.vy, this.vx);
      let diff = targetAngle - this.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.angle += diff * Math.min(1, dt * 14);
      this.walkPhase += dt * (4 + speed * 0.045);
    }
  }

  /**
   * Renders the maintenance robot with directional treads, core glow, and sensor visor.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} elapsed
   */
  render(ctx, elapsed) {
    // Blink during recovery protection
    if (this.invulnTimer > 0 && Math.floor(elapsed * 16) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.48;
      this.#drawRobot(ctx, elapsed);
      ctx.restore();
    } else {
      this.#drawRobot(ctx, elapsed);
    }

    // Recovery shield ring
    if (this.invulnTimer > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.4 + 0.3 * Math.sin(elapsed * 14)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius + 7, elapsed * 3, elapsed * 3 + Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  #drawRobot(ctx, elapsed) {
    const speed = Math.hypot(this.vx, this.vy);
    const bob = speed > 10 ? Math.sin(this.walkPhase * 2) * 1.1 : 0;

    ctx.save();
    ctx.translate(this.x, this.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(2, 5, this.radius + 1, this.radius - 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(this.angle);

    // Side treads / hover pods
    const treadShift = Math.sin(this.walkPhase) * 1.5;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(-14 + treadShift * side, side * 13 - 4, 28, 8, 3);
      ctx.fill();
      ctx.stroke();
    }

    // Articulated forward servo prongs
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.lineTo(18 + bob, -6);
    ctx.moveTo(10, 8);
    ctx.lineTo(18 + bob, 6);
    ctx.stroke();

    // Main metallic octagonal chassis
    const bodyGrad = ctx.createLinearGradient(-15, -15, 15, 15);
    bodyGrad.addColorStop(0, this.hitFlash > 0.1 ? '#f87171' : '#cbd5e1');
    bodyGrad.addColorStop(0.5, this.hitFlash > 0.1 ? '#dc2626' : '#64748b');
    bodyGrad.addColorStop(1, '#334155');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-14, -12, 28, 24, 7);
    ctx.fill();
    ctx.stroke();

    // Directional visor
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(5, -7, 7, 14, 2);
    ctx.fill();

    ctx.fillStyle = this.interactingTowerId !== null ? '#34d399' : '#22d3ee';
    ctx.fillRect(7, -5, 4, 10);

    // Central reactor core
    const pulse = 0.75 + 0.25 * Math.sin(elapsed * 5);
    const coreColor = this.hitFlash > 0.1 ? 'rgba(248, 113, 113, 0.95)' : `rgba(34, 211, 238, ${pulse})`;
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(-2, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-2, 0, 7.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}
