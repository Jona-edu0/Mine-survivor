import Enemy from './Enemy.js';
import { ENEMIES } from '../data/enemies.js';
import { CreeperBrain, explosionDamage } from '../ai/brains.js';
import { DEPTH, PLAYER } from '../config.js';

/**
 * Creeper: se acerca y, cerca del jugador, enciende la mecha (parpadea, se
 * hincha y marca en el suelo el área de la explosión). Si el jugador se aleja
 * a tiempo no recibe daño. Al explotar se destruye (no da experiencia).
 */
export default class Creeper extends Enemy {
  constructor(scene) {
    super(scene, ENEMIES.creeper);
    this.brain = new CreeperBrain(this.stats.ai);
    // Telégrafo: círculo rojo en el suelo con el radio real de la explosión
    this.zone = scene.add.image(0, 0, 'blast_zone').setDepth(DEPTH.DECAL + 4).setVisible(false);
  }

  onSpawn() {
    this.brain.reset();
    this.hideTelegraph();
  }

  onDespawn() {
    this.hideTelegraph();
    this.setScale(1);
  }

  hideTelegraph() {
    this.zone.setVisible(false);
  }

  move(target, delta) {
    const tc = target.body.center;
    const c = this.body.center;
    const dx = tc.x - c.x;
    const dy = tc.y - c.y;
    const dist = Math.hypot(dx, dy);
    const wasFusing = this.brain.fusing;
    const out = this.brain.step(delta, dx, dy, dist);
    this.body.setVelocity(out.vx * this.speed, out.vy * this.speed);

    if (out.fusing) {
      if (!wasFusing) this.ctx.effects?.fuseStarted();
      const r = this.stats.ai.radius;
      this.setScale(1 + 0.25 * out.fuseRatio);
      this.zone
        .setVisible(true)
        .setPosition(c.x, c.y + 6)
        .setScale(r / 60)
        .setAlpha(0.35 + 0.5 * out.fuseRatio);
    } else {
      this.setScale(1);
      this.hideTelegraph();
    }

    if (out.explode) this.explode(tc, dist);
  }

  /** Parpadeo blanco cada vez más rápido a medida que se acaba la mecha. */
  statusVisual() {
    if (!this.brain.fusing) return null;
    const period = 220 - 150 * this.brain.fuseRatio; // 220 ms → 70 ms
    return Math.floor(this.brain.fuse / period) % 2 ? { color: 0xffffff, fill: true } : null;
  }

  explode(targetCenter, dist) {
    const cfg = this.stats.ai;
    const c = this.body.center;
    this.ctx.effects?.explosion(c.x, c.y, cfg.radius);

    const dmg = explosionDamage(dist, cfg, PLAYER.hitRadius) * this.damageMult;
    if (dmg > 0 && this.ctx.combat) this.ctx.combat.damagePlayer(dmg, targetCenter.x, targetCenter.y - 30);

    this.despawn();
    // Se retira sin dar experiencia, pero la oleada sí debe contarlo como eliminado
    this.ctx.bus?.emit('enemy-removed', this);
  }
}
