import Enemy from './Enemy.js';
import { SkeletonBrain } from '../ai/brains.js';
import { Sfx } from '../utils/Sfx.js';

/**
 * Base de los enemigos a distancia del Nether y el End (Blaze, Ghast, Shulker): mantienen la
 * distancia, apuntan (se detienen y brillan) y disparan una salva con las estadísticas de
 * `stats.projectile`. Comparten el cerebro del esqueleto con otros parámetros.
 */
export default class RangedEnemy extends Enemy {
  constructor(scene, stats, aimColor = 0xffd27a) {
    super(scene, stats);
    this.brain = new SkeletonBrain(stats.ai);
    this.aimColor = aimColor;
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
    if (out.shoot && this.ctx.projectiles) this.shoot(dx, dy);
  }

  shoot(dx, dy) {
    const { projectile: p, ai } = this.stats;
    const c = this.body.center;
    const base = Math.atan2(dy, dx); // hacia donde está el jugador en el instante del disparo
    const n = ai.burst ?? 1;
    const spread = ((ai.spreadDeg ?? 0) * Math.PI) / 180;
    for (let i = 0; i < n; i++) {
      this.ctx.projectiles.fire({
        x: c.x, y: c.y, angle: base + (i - (n - 1) / 2) * spread,
        speed: p.speed, damage: p.damage * this.damageMult, range: p.range, texture: p.texture, radius: p.radius,
        explode: p.explode ? { radius: p.explode.radius, damage: p.explode.damage * this.damageMult } : null,
      });
    }
    Sfx.play('fireball');
  }

  statusVisual() {
    return this.brain.aiming ? { color: this.aimColor, fill: false } : null;
  }
}
