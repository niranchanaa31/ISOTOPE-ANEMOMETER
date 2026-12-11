/**
 * Lightweight pooled visual effects: airflow streams, synchronization bursts,
 * collision sparks, and screen-flash feedback.
 */
export class VfxSystem {
  constructor() {
    this.airflowParticles = [];
    this.bursts = [];
    this.sparks = [];
    this.screenFlash = 0;
    this.screenFlashColor = 'rgba(248, 113, 113, 0.35)';
    this.shakeTimer = 0;
    this.shakeMagnitude = 0;
  }

  reset(towers = []) {
    this.airflowParticles = [];
    this.bursts = [];
    this.sparks = [];
    this.screenFlash = 0;
    this.shakeTimer = 0;
    this.shakeMagnitude = 0;

    // Seed ambient directional airflow streaks near each tower
    for (const tower of towers) {
      for (let i = 0; i < 6; i++) {
        this.airflowParticles.push({
          tower,
          offset: (i / 6) * 84 - 42,
          lane: (Math.random() - 0.5) * 44,
          alpha: 0.25 + Math.random() * 0.35,
        });
      }
    }
  }

  spawnSyncBurst(x, y, color = '#34d399') {
    if (this.bursts.length > 24) return;
    this.bursts.push({
      x,
      y,
      radius: 18,
      maxRadius: 110,
      life: 0,
      maxLife: 0.65,
      color,
    });
  }

  spawnCollisionSparks(x, y) {
    this.screenFlash = 1;
    this.screenFlashColor = 'rgba(239, 68, 68, 0.32)';
    this.shakeTimer = 0.28;
    this.shakeMagnitude = 6;

    for (let i = 0; i < 14; i++) {
      if (this.sparks.length >= 90) break;
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 70 + Math.random() * 140;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.2,
        color: i % 2 === 0 ? '#f472b6' : '#fb923c',
      });
    }
  }

  update(dt) {
    if (this.screenFlash > 0) {
      this.screenFlash = Math.max(0, this.screenFlash - dt * 2.8);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    for (const p of this.airflowParticles) {
      const spd = 28 + p.tower.windSpeed * 8;
      p.offset += spd * dt;
      if (p.offset > 44) {
        p.offset = -44;
      }
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.bursts.splice(i, 1);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.94;
      s.vy *= 0.94;
      if (s.life >= s.maxLife) {
        this.sparks.splice(i, 1);
      }
    }
  }

  getShakeOffset() {
    if (this.shakeTimer <= 0) return { x: 0, y: 0 };
    const mag = this.shakeMagnitude * (this.shakeTimer / 0.28);
    return {
      x: (Math.random() - 0.5) * mag * 2,
      y: (Math.random() - 0.5) * mag * 2,
    };
  }

  render(ctx) {
    // Airflow directional particles around towers
    ctx.lineWidth = 1.4;
    for (const p of this.airflowParticles) {
      const rad = (p.tower.airflowAngle * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const px = p.tower.x + cos * p.offset - sin * p.lane;
      const py = p.tower.y + sin * p.offset + cos * p.lane;
      const fade = 1 - Math.abs(p.offset) / 44;

      ctx.strokeStyle = `rgba(125, 211, 252, ${p.alpha * fade})`;
      ctx.beginPath();
      ctx.moveTo(px - cos * 6, py - sin * 6);
      ctx.lineTo(px + cos * 6, py + sin * 6);
      ctx.stroke();
    }

    // Synchronization bursts
    for (const b of this.bursts) {
      const t = b.life / b.maxLife;
      const r = b.radius + (b.maxRadius - b.radius) * t;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Collision sparks
    for (const s of this.sparks) {
      const t = 1 - s.life / s.maxLife;
      ctx.fillStyle = s.color;
      ctx.globalAlpha = t;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.5 * t + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (this.screenFlash > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.screenFlash;
      ctx.fillStyle = this.screenFlashColor;
      ctx.fillRect(0, 0, 1280, 720);
      ctx.restore();
    }
  }
}
