import Weapon from './Weapon.js';
import { Sfx } from '../utils/Sfx.js';

/**
 * Tridente: proyectil que atraviesa a varios enemigos; en niveles avanzados
 * cada golpe puede descargar rayos. "Tridente de tormenta": tres tridentes y rayos siempre.
 */
export default class Trident extends Weapon {
  attack(target) {
    const c = this.center;
    const t = target.body.center;
    const angle = Math.atan2(t.y - c.y, t.x - c.x);
    const n = this.count;
    const spread = (this.def.base.spreadDeg * Math.PI) / 180;
    const opts = this.hitOpts();
    const storm = this.evolution?.visual === 'storm';

    for (let i = 0; i < n; i++) {
      this.ctx.projectiles.fire({
        kind: 'trident', x: c.x, y: c.y, angle: angle + (i - (n - 1) / 2) * spread,
        speed: this.speed, damage: this.damage, range: this.range, pierce: this.pierce, opts,
        tint: storm ? 0xbfefff : null, trail: storm ? 'spark' : 'water',
      });
    }
    Sfx.play('trident');
  }
}
