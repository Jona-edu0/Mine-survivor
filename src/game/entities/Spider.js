import Enemy from './Enemy.js';
import { ENEMIES } from '../data/enemies.js';
import { SpiderBrain } from '../ai/brains.js';

/** Araña: rápida y frágil; avanza en zigzag y se abalanza en línea recta. */
export default class Spider extends Enemy {
  constructor(scene) {
    super(scene, ENEMIES.spider);
    this.brain = new SpiderBrain(this.stats.ai);
  }

  onSpawn() {
    this.brain.reset();
  }

  move(target, delta) {
    const dx = target.body.center.x - this.body.center.x;
    const dy = target.body.center.y - this.body.center.y;
    const out = this.brain.step(delta, dx, dy, Math.hypot(dx, dy));
    this.body.setVelocity(out.vx * this.speed, out.vy * this.speed);
  }

  /** Se enrojece durante la embestida para que el jugador la lea. */
  statusVisual() {
    return this.brain.lunging ? { color: 0xff7777, fill: false } : null;
  }
}
