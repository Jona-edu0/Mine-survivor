import Enemy from './Enemy.js';
import { ENEMIES } from '../data/enemies.js';
import { EndermanBrain } from '../ai/brains.js';
import { clamp } from '../utils/math.js';

/**
 * Enderman: golpe preparado como el Piglin y, de vez en cuando, se teletransporta junto al
 * jugador. El destino se marca con partículas unos instantes antes (se puede reaccionar).
 */
export default class Enderman extends Enemy {
  constructor(scene) {
    super(scene, ENEMIES.enderman);
    this.brain = new EndermanBrain(this.stats.ai);
    this.marked = false;
  }

  onSpawn() {
    this.brain.reset();
    this.marked = false;
  }

  move(target, delta) {
    const tc = target.body.center;
    const c = this.body.center;
    const dx = tc.x - c.x;
    const dy = tc.y - c.y;
    const out = this.brain.step(delta, dx, dy, Math.hypot(dx, dy));
    this.body.setVelocity(out.vx * this.speed, out.vy * this.speed);

    if (out.telegraph && out.dest && !this.marked) {
      this.marked = true;
      this.ctx.effects?.teleportMark(tc.x + out.dest.ox, tc.y + out.dest.oy);
    }
    if (!out.telegraph) this.marked = false;

    if (out.teleportTo) {
      const b = this.ctx.bounds ?? { width: 3200, height: 3200 };
      const nx = clamp(tc.x + out.teleportTo.ox, 40, b.width - 40);
      const ny = clamp(tc.y + out.teleportTo.oy, 40, b.height - 40);
      this.ctx.effects?.teleport(c.x, c.y, nx, ny);
      this.body.reset(nx, ny);
    }
    if (out.strike) {
      this.ctx.effects?.meleeSwing(c.x + dx * 0.4, c.y + dy * 0.4);
      if (out.hit && this.ctx.combat) this.ctx.combat.damagePlayer(this.stats.ai.damage * this.damageMult, tc.x, tc.y - 30);
    }
  }

  statusVisual() {
    if (this.brain.teleporting) return { color: 0xaa66ff, fill: true };
    return this.brain.melee.winding ? { color: 0xd96bff, fill: false } : null;
  }
}
