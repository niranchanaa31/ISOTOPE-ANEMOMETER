import { GAME_CONFIG } from '../config.js';

/**
 * Renders the top-down cyclotron scientific laboratory floor, containment rings,
 * corridors, solid structural obstacles, and layered ambient lighting.
 */
export class LabRenderer {
  constructor() {
    this.width = GAME_CONFIG.logicalWidth;
    this.height = GAME_CONFIG.logicalHeight;
    this.floorPatternCanvas = null;
  }

  /**
   * Builds a cached metallic floor tile pattern for fast rendering.
   */
  #ensureFloorPattern(ctx) {
    if (this.floorPatternCanvas) {
      return this.floorPatternCanvas;
    }
    const tile = document.createElement('canvas');
    tile.width = 64;
    tile.height = 64;
    const tctx = tile.getContext('2d');

    tctx.fillStyle = '#0b1422';
    tctx.fillRect(0, 0, 64, 64);

    // Subtle metallic bevel panel
    tctx.fillStyle = '#0e192a';
    tctx.fillRect(2, 2, 60, 60);

    tctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
    tctx.lineWidth = 1;
    tctx.strokeRect(1.5, 1.5, 61, 61);

    // Corner rivets
    tctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    for (const [rx, ry] of [[6, 6], [58, 6], [6, 58], [58, 58]]) {
      tctx.beginPath();
      tctx.arc(rx, ry, 1.2, 0, Math.PI * 2);
      tctx.fill();
    }

    // Center seam
    tctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    tctx.beginPath();
    tctx.moveTo(32, 4);
    tctx.lineTo(32, 60);
    tctx.stroke();

    this.floorPatternCanvas = ctx.createPattern(tile, 'repeat');
    return this.floorPatternCanvas;
  }

  /**
   * Renders the laboratory deck, pathways, containment rings, and solid walls.
   * @param {CanvasRenderingContext2D} ctx
   * @param {Object} state
   */
  renderEnvironment(ctx, state) {
    const { bounds, rings, obstacles, pathways, thermal, elapsed } = state;

    // Outer frame void
    ctx.fillStyle = '#050a12';
    ctx.fillRect(0, 0, this.width, this.height);

    // Playable deck metallic tiling
    const pattern = this.#ensureFloorPattern(ctx);
    ctx.save();
    ctx.beginPath();
    ctx.rect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
    ctx.clip();

    ctx.fillStyle = pattern || '#0b1422';
    ctx.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);

    // Laboratory pathway lane guides
    if (pathways) {
      for (const lane of pathways) {
        ctx.fillStyle = 'rgba(14, 116, 144, 0.09)';
        ctx.fillRect(lane.x, lane.y, lane.w, lane.h);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)';
        ctx.lineWidth = 1;
        ctx.setLineDash([10, 8]);
        ctx.strokeRect(lane.x + 1, lane.y + 1, lane.w - 2, lane.h - 2);
        ctx.setLineDash([]);
      }
    }

    // Glowing cyclotron containment rings
    this.#renderContainmentRings(ctx, rings, thermal, elapsed);

    // Arena perimeter inner warning border
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bounds.left + 1, bounds.top + 1, bounds.right - bounds.left - 2, bounds.bottom - bounds.top - 2);

    ctx.restore();

    // Solid walls, bulkheads, and consoles with drop shadows
    this.#renderObstacles(ctx, obstacles);
  }

  #renderContainmentRings(ctx, rings, thermal, elapsed) {
    if (!rings || rings.length === 0) return;

    const phase = thermal?.phase || 'stable';
    const intensity = thermal?.intensity ?? 0;

    let ringRgb = '34, 211, 238';
    let scale = 1;
    if (phase === 'expansion') {
      ringRgb = '251, 146, 60';
      scale = 1 + 0.055 * intensity;
    } else if (phase === 'contraction') {
      ringRgb = '56, 189, 248';
      scale = 1 - 0.055 * intensity;
    }

    for (const ring of rings) {
      const r = ring.radius * scale;

      // Soft ambient glow
      const glow = ctx.createRadialGradient(ring.x, ring.y, Math.max(8, r - 28), ring.x, ring.y, r + 32);
      glow.addColorStop(0, `rgba(${ringRgb}, 0)`);
      glow.addColorStop(0.5, `rgba(${ringRgb}, ${0.09 + 0.07 * intensity})`);
      glow.addColorStop(1, `rgba(${ringRgb}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, r + 32, 0, Math.PI * 2);
      ctx.fill();

      // Primary containment track
      ctx.strokeStyle = `rgba(${ringRgb}, 0.42)`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating electromagnetic arc segments
      ctx.save();
      ctx.translate(ring.x, ring.y);
      ctx.rotate(elapsed * (ring.spin || 0.32));
      ctx.strokeStyle = `rgba(${ringRgb}, 0.72)`;
      ctx.lineWidth = 2;
      ctx.setLineDash([42, 26]);
      ctx.beginPath();
      ctx.arc(0, 0, r - 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Containment emitter nodes around perimeter
      const nodes = ring.nodes || 8;
      for (let i = 0; i < nodes; i++) {
        const a = (i / nodes) * Math.PI * 2;
        const nx = ring.x + Math.cos(a) * r;
        const ny = ring.y + Math.sin(a) * r;
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = `rgba(${ringRgb}, 0.85)`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  #renderObstacles(ctx, obstacles) {
    if (!obstacles) return;

    for (const obs of obstacles) {
      // Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(obs.x + 4, obs.y + 6, obs.w, obs.h);

      // Metallic bulkhead body
      const grad = ctx.createLinearGradient(obs.x, obs.y, obs.x + obs.w, obs.y + obs.h);
      grad.addColorStop(0, '#263549');
      grad.addColorStop(1, '#141e2e');
      ctx.fillStyle = grad;
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Top highlight lip
      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.fillRect(obs.x, obs.y, obs.w, 3);

      // Border
      ctx.strokeStyle = '#3b516e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(obs.x + 0.5, obs.y + 0.5, obs.w - 1, obs.h - 1);

      // Hazard diagonal stripe accent on divider walls
      if (obs.kind === 'shield' && obs.w > 24 && obs.h > 24) {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
        ctx.lineWidth = 2;
        ctx.strokeRect(obs.x + 5, obs.y + 5, obs.w - 10, obs.h - 10);
      }
    }
  }

  /**
   * Renders atmospheric vignette and thermal ambient lighting tint over the chamber.
   * @param {CanvasRenderingContext2D} ctx
   * @param {Object} thermal
   */
  renderLightingOverlay(ctx, thermal) {
    const phase = thermal?.phase || 'stable';
    const intensity = thermal?.intensity ?? 0;

    if (phase === 'expansion' && intensity > 0.02) {
      ctx.fillStyle = `rgba(249, 115, 22, ${0.06 * intensity})`;
      ctx.fillRect(0, 0, this.width, this.height);
    } else if (phase === 'contraction' && intensity > 0.02) {
      ctx.fillStyle = `rgba(56, 189, 248, ${0.06 * intensity})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // Subtle edge vignette
    const vig = ctx.createRadialGradient(
      this.width / 2,
      this.height / 2,
      320,
      this.width / 2,
      this.height / 2,
      740
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(2, 6, 14, 0.46)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.width, this.height);
  }
}
