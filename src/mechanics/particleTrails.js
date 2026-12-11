import { distanceToSegment } from '../world/collision.js';

/**
 * Manages decaying purple isotope particle trails (stationary periodic beams
 * and moving trail emitters) with pre-activation telegraph warnings and
 * half-life-inspired exponential visual & physical decay.
 */
export class ParticleTrailSystem {
  constructor() {
    this.emitters = [];
    this.nodes = [];
    this.beams = [];
    this.activeWarningCount = 0;
  }

  /**
   * Configures level emitters.
   * Emitter types:
   * - 'patrol': moves along waypoints and drops decaying circular isotope nodes.
   * - 'barrier': alternates dormant -> warning -> active decaying corridor beam.
   * @param {Array<Object>} emitterConfigs
   */
  configure(emitterConfigs = []) {
    this.nodes = [];
    this.beams = [];
    this.emitters = emitterConfigs.map((cfg) => ({
      ...cfg,
      type: cfg.type || 'patrol',
      waypointIndex: 0,
      x: cfg.waypoints ? cfg.waypoints[0].x : cfg.x1,
      y: cfg.waypoints ? cfg.waypoints[0].y : cfg.y1,
      spawnAccum: 0,
      cycleTimer: cfg.initialOffset || 0,
      state: 'dormant',
      warningEmitted: false,
    }));
  }

  /**
   * Updates emitters, half-life node decay, and barrier beam states.
   * @param {number} dt
   * @returns {{ warningStarted: boolean }}
   */
  update(dt) {
    let warningStarted = false;
    let warnCount = 0;

    for (const em of this.emitters) {
      if (em.type === 'patrol') {
        this.#updatePatrolEmitter(em, dt);
        if (em.state === 'warning') warnCount++;
        if (em.warningEmitted) {
          warningStarted = true;
          em.warningEmitted = false;
        }
      } else if (em.type === 'barrier') {
        this.#updateBarrierEmitter(em, dt);
        if (em.state === 'warning') warnCount++;
        if (em.warningEmitted) {
          warningStarted = true;
          em.warningEmitted = false;
        }
      }
    }

    // Half-life decay for trail nodes
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const node = this.nodes[i];
      node.age += dt;
      if (node.age < node.warningTime) {
        node.state = 'warning';
        node.intensity = 1;
        warnCount++;
      } else {
        node.state = 'active';
        const activeAge = node.age - node.warningTime;
        node.intensity = Math.pow(0.5, activeAge / node.halfLife);
        if (node.intensity < 0.14) {
          this.nodes.splice(i, 1);
        }
      }
    }

    // Half-life decay for active barrier beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const beam = this.beams[i];
      beam.age += dt;
      beam.intensity = Math.pow(0.5, beam.age / beam.halfLife);
      if (beam.intensity < 0.14) {
        this.beams.splice(i, 1);
      }
    }

    this.activeWarningCount = warnCount;
    return { warningStarted };
  }

  #updatePatrolEmitter(em, dt) {
    const waypoints = em.waypoints;
    if (!waypoints || waypoints.length < 2) return;

    const speed = em.speed || 95;
    const nextIdx = (em.waypointIndex + 1) % waypoints.length;
    const target = waypoints[nextIdx];
    const dx = target.x - em.x;
    const dy = target.y - em.y;
    const dist = Math.hypot(dx, dy);

    if (dist <= speed * dt) {
      em.x = target.x;
      em.y = target.y;
      em.waypointIndex = nextIdx;
    } else if (dist > 0.001) {
      em.x += (dx / dist) * speed * dt;
      em.y += (dy / dist) * speed * dt;
    }

    em.spawnAccum += dt;
    const interval = em.spawnInterval || 0.34;
    if (em.spawnAccum >= interval) {
      em.spawnAccum -= interval;
      if (this.nodes.length < 180) {
        this.nodes.push({
          x: em.x,
          y: em.y,
          radius: em.radius || 17,
          age: 0,
          warningTime: em.warningTime ?? 0.65,
          halfLife: em.halfLife || 1.65,
          state: 'warning',
          intensity: 1,
        });
      }
    }
  }

  #updateBarrierEmitter(em, dt) {
    const dormantDur = em.dormantDuration ?? 3.5;
    const warnDur = em.warningDuration ?? 1.6;
    const period = dormantDur + warnDur + (em.cooldownDuration ?? 3.2);

    const prevState = em.state;
    em.cycleTimer = (em.cycleTimer + dt) % period;

    if (em.cycleTimer < dormantDur) {
      em.state = 'dormant';
    } else if (em.cycleTimer < dormantDur + warnDur) {
      em.state = 'warning';
      if (prevState !== 'warning') {
        em.warningEmitted = true;
      }
    } else {
      em.state = 'active';
      if (prevState === 'warning') {
        this.beams.push({
          x1: em.x1,
          y1: em.y1,
          x2: em.x2,
          y2: em.y2,
          radius: em.radius || 14,
          age: 0,
          halfLife: em.halfLife || 1.5,
          intensity: 1,
        });
      }
    }
  }

  /**
   * Checks whether the player collides with any active decaying trail node or beam.
   * Returns collision push normal to keep player out of hazard loops.
   * @param {{ x: number, y: number, radius: number }} player
   * @returns {{ hit: boolean, nx: number, ny: number }}
   */
  checkPlayerCollision(player) {
    for (const node of this.nodes) {
      if (node.state !== 'active') continue;
      const effectiveRadius = node.radius * (0.65 + 0.35 * node.intensity);
      const dx = player.x - node.x;
      const dy = player.y - node.y;
      const dist = Math.hypot(dx, dy);
      if (dist < player.radius + effectiveRadius - 3) {
        return {
          hit: true,
          nx: dist > 0.001 ? dx / dist : 0,
          ny: dist > 0.001 ? dy / dist : -1,
        };
      }
    }

    for (const beam of this.beams) {
      const effectiveRadius = beam.radius * (0.65 + 0.35 * beam.intensity);
      const seg = distanceToSegment(player.x, player.y, beam.x1, beam.y1, beam.x2, beam.y2);
      if (seg.dist < player.radius + effectiveRadius - 2) {
        return {
          hit: true,
          nx: seg.nx,
          ny: seg.ny,
        };
      }
    }

    return { hit: false, nx: 0, ny: 0 };
  }

  /**
   * Renders warning telegraphs, active decaying purple trails, and patrol emitters.
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} elapsed
   */
  render(ctx, elapsed) {
    // 1. Barrier warning telegraphs
    for (const em of this.emitters) {
      if (em.type !== 'barrier') continue;

      // Emitter node terminals
      for (const [tx, ty] of [[em.x1, em.y1], [em.x2, em.y2]]) {
        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = em.state === 'warning' ? '#f472b6' : '#9333ea';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tx, ty, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (em.state === 'warning') {
        const blink = 0.45 + 0.45 * Math.sin(elapsed * 16);
        ctx.save();
        ctx.strokeStyle = `rgba(232, 121, 249, ${blink})`;
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(em.x1, em.y1);
        ctx.lineTo(em.x2, em.y2);
        ctx.stroke();
        ctx.restore();

        // Warning diamond at midpoint
        const mx = (em.x1 + em.x2) / 2;
        const my = (em.y1 + em.y2) / 2;
        ctx.fillStyle = `rgba(244, 114, 182, ${blink})`;
        ctx.font = 'bold 12px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('▲ HAZARD', mx, my - 12);
      }
    }

    // 2. Active decaying barrier beams
    for (const beam of this.beams) {
      const alpha = Math.min(1, beam.intensity * 1.15);
      const w = (beam.radius * 2) * (0.5 + 0.5 * beam.intensity);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(168, 85, 247, ${alpha * 0.35})`;
      ctx.lineWidth = w + 10;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(192, 132, 252, ${alpha * 0.88})`;
      ctx.lineWidth = w * 0.55;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Patrol trail nodes (warning then decaying active purple glow)
    for (const node of this.nodes) {
      if (node.state === 'warning') {
        const pulse = 0.35 + 0.4 * Math.sin(elapsed * 18);
        ctx.strokeStyle = `rgba(232, 121, 249, ${pulse})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius * 0.85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const r = node.radius * (0.55 + 0.45 * node.intensity);
        const grad = ctx.createRadialGradient(node.x, node.y, 2, node.x, node.y, r + 6);
        grad.addColorStop(0, `rgba(233, 213, 255, ${0.85 * node.intensity})`);
        grad.addColorStop(0.55, `rgba(168, 85, 247, ${0.65 * node.intensity})`);
        grad.addColorStop(1, 'rgba(126, 34, 206, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(node.x, node.y, r + 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Patrol emitter drones
    for (const em of this.emitters) {
      if (em.type !== 'patrol') continue;
      ctx.save();
      ctx.translate(em.x, em.y);
      ctx.rotate(elapsed * 3.5);
      ctx.fillStyle = '#2e1065';
      ctx.strokeStyle = '#d8b4fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
