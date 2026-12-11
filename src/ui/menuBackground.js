import { GAME_CONFIG } from '../config.js';

/**
 * Renders animated cyclotron rings and floating isotope particles on the title canvas.
 */
export class MenuBackground {
  constructor() {
    this.width = GAME_CONFIG.logicalWidth;
    this.height = GAME_CONFIG.logicalHeight;
    this.particles = this.#createParticles(56);
    this.ringAngles = [0, 0, 0];
  }

  #createParticles(count) {
    const list = [];
    for (let i = 0; i < count; i++) {
      const orbit = 90 + Math.random() * 520;
      list.push({
        angle: Math.random() * Math.PI * 2,
        orbit,
        speed: (0.08 + Math.random() * 0.22) * (i % 2 === 0 ? 1 : -1),
        radius: 1.5 + Math.random() * 2.8,
        alpha: 0.25 + Math.random() * 0.6,
        hue: i % 5 === 0 ? 'purple' : i % 3 === 0 ? 'orange' : 'cyan',
        drift: Math.random() * Math.PI * 2,
      });
    }
    return list;
  }

  /**
   * @param {number} dt
   */
  update(dt) {
    this.ringAngles[0] = (this.ringAngles[0] + dt * 0.22) % (Math.PI * 2);
    this.ringAngles[1] = (this.ringAngles[1] - dt * 0.34) % (Math.PI * 2);
    this.ringAngles[2] = (this.ringAngles[2] + dt * 0.14) % (Math.PI * 2);

    for (const p of this.particles) {
      p.angle += p.speed * dt;
      p.drift += dt * 1.4;
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} elapsed
   */
  render(ctx, elapsed) {
    const cx = this.width / 2;
    const cy = this.height / 2;

    // Deep reactor radial backdrop
    const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 680);
    bgGrad.addColorStop(0, '#0f2238');
    bgGrad.addColorStop(0.55, '#091322');
    bgGrad.addColorStop(1, '#04080f');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle hex/tech grid
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.045)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = 0; y <= this.height; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    // Concentric animated cyclotron containment rings
    const ringSpecs = [
      { r: 175, color: 'rgba(34, 211, 238, 0.26)', dash: [36, 16], width: 2.5, angle: this.ringAngles[0] },
      { r: 270, color: 'rgba(56, 189, 248, 0.18)', dash: [64, 22, 14, 22], width: 2, angle: this.ringAngles[1] },
      { r: 370, color: 'rgba(168, 85, 247, 0.16)', dash: [24, 18], width: 1.5, angle: this.ringAngles[2] },
    ];

    for (const spec of ringSpecs) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(spec.angle);
      ctx.strokeStyle = spec.color;
      ctx.lineWidth = spec.width;
      ctx.setLineDash(spec.dash);
      ctx.beginPath();
      ctx.arc(0, 0, spec.r + Math.sin(elapsed * 1.3) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Orbiting isotope particles
    for (const p of this.particles) {
      const r = p.orbit + Math.sin(p.drift) * 10;
      const x = cx + Math.cos(p.angle) * r;
      const y = cy + Math.sin(p.angle) * r * 0.72;
      const glow = p.alpha * (0.7 + 0.3 * Math.sin(p.drift * 1.7));

      let fill;
      if (p.hue === 'purple') {
        fill = `rgba(192, 132, 252, ${glow})`;
      } else if (p.hue === 'orange') {
        fill = `rgba(251, 146, 60, ${glow * 0.85})`;
      } else {
        fill = `rgba(34, 211, 238, ${glow})`;
      }

      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
