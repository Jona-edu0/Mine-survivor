import Weapon from './Weapon.js';
import { Sfx } from '../utils/Sfx.js';

/**
 * TNT: lanza bloques que explotan tras una mecha y dañan en área a todos los
 * enemigos cercanos. No daña al jugador. Con varios TNT apunta a enemigos distintos.
 */
export default class Tnt extends Weapon {
  attack(target) {
    const c = this.center;
    const n = this.count;
    let targets = this.combat.nearestEnemies(c.x, c.y, this.range, n);
    if (!targets.length) targets = [target];
    const opts = this.hitOpts();
    const base = this.def.base;

    for (let i = 0; i < n; i++) {
      const t = targets[i % targets.length].body.center;
      const extra = i >= targets.length; // más TNT que enemigos: caen cerca del mismo
      this.ctx.projectiles.fire({
        kind: 'tnt', x: c.x, y: c.y,
        tx: t.x + (extra ? (Math.random() - 0.5) * 90 : 0),
        ty: t.y + (extra ? (Math.random() - 0.5) * 90 : 0),
        throwMs: base.throwMs, fuseMs: base.fuseMs, radius: this.radius,
        damage: this.damage, knockback: base.knockback, opts,
      });
    }
    Sfx.play('tntThrow');
  }
}
