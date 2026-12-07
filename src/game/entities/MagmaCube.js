import Enemy from './Enemy.js';
import { ENEMIES } from '../data/enemies.js';
import { HopBrain } from '../ai/brains.js';

/**
 * Magma Cube: avanza a saltos (pausa y salto rápido). Al morir se divide en crías más
 * pequeñas; las crías se generan de forma diferida y no cuentan para la oleada, de modo
 * que no bloquean su final ni se eliminan "dos veces".
 */
export class MagmaCube extends Enemy {
  constructor(scene, stats = ENEMIES.magma_cube) {
    super(scene, stats);
    this.brain = new HopBrain(stats.ai);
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
    this.setScale(1, out.hopping ? 1.12 : 0.92); // pequeño "estiramiento" al saltar
  }

  takeDamage(amount, knockX = 0, knockY = 0, flash = true) {
    const killed = super.takeDamage(amount, knockX, knockY, flash);
    if (killed) this.split();
    return killed;
  }

  split() {
    const ai = this.stats.ai;
    if (!ai.splitInto || !this.ctx.enemies) return;
    const c = this.body.center;
    const m = this.mods ?? {};
    for (let i = 0; i < ai.splitCount; i++) {
      const a = (i / ai.splitCount) * Math.PI * 2 + Math.random();
      this.ctx.enemies.queueSpawn(ai.splitInto, c.x + Math.cos(a) * 16, c.y + Math.sin(a) * 16, { ...m, waveNumber: 0 });
    }
  }
}

export class MagmaCubeSmall extends MagmaCube {
  constructor(scene) {
    super(scene, ENEMIES.magma_cube_small);
  }
}
