import Enemy from './Enemy.js';
import { ENEMIES } from '../data/enemies.js';
import { MeleeBrain } from '../ai/brains.js';

/** Piglin: persigue y golpea cuerpo a cuerpo con un golpe PREPARADO (se detiene y brilla antes). */
export default class Piglin extends Enemy {
  constructor(scene) {
    super(scene, ENEMIES.piglin);
    this.brain = new MeleeBrain(this.stats.ai);
  }

  onSpawn() {
    this.brain.reset();
  }

  move(target, delta) {
    const tc = target.body.center;
    const c = this.body.center;
    const dx = tc.x - c.x;
    const dy = tc.y - c.y;
    const out = this.brain.step(delta, dx, dy, Math.hypot(dx, dy));
    this.body.setVelocity(out.vx * this.speed, out.vy * this.speed);
    if (out.strike) {
      this.ctx.effects?.meleeSwing(c.x + dx * 0.4, c.y + dy * 0.4);
      if (out.hit && this.ctx.combat) this.ctx.combat.damagePlayer(this.stats.ai.damage * this.damageMult, tc.x, tc.y - 30);
    }
  }

  statusVisual() {
    return this.brain.winding ? { color: 0xffd27a, fill: false } : null;
  }
}
