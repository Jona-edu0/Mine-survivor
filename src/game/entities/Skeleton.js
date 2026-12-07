import Enemy from './Enemy.js';
import { ENEMIES } from '../data/enemies.js';
import { SkeletonBrain } from '../ai/brains.js';

/** Esqueleto: mantiene la distancia, apunta (se detiene y brilla) y dispara flechas. */
export default class Skeleton extends Enemy {
  constructor(scene) {
    super(scene, ENEMIES.skeleton);
    this.brain = new SkeletonBrain(this.stats.ai);
  }

  onSpawn() {
    this.brain.reset();
  }

  move(target, delta) {
    const dx = target.body.center.x - this.body.center.x;
    const dy = target.body.center.y - this.body.center.y;
    const out = this.brain.step(delta, dx, dy, Math.hypot(dx, dy));
    this.body.setVelocity(out.vx * this.speed, out.vy * this.speed);

    if (out.shoot && this.ctx.projectiles) {
      const p = this.stats.projectile;
      const c = this.body.center;
      this.ctx.projectiles.fire({
        x: c.x,
        y: c.y,
        angle: Math.atan2(dy, dx), // hacia donde está el jugador en el instante del disparo
        speed: p.speed,
        damage: p.damage * this.damageMult,
        range: p.range,
      });
    }
  }

  statusVisual() {
    return this.brain.aiming ? { color: 0xffd27a, fill: false } : null;
  }
}
