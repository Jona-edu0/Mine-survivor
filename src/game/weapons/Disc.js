import Weapon from './Weapon.js';
import { Sfx } from '../utils/Sfx.js';

const REHIT_MS = 300;

/**
 * Disco: se lanza hacia el enemigo más cercano, golpea a todos los que cruza,
 * llega a su alcance máximo y regresa hacia el jugador.
 * "Disco perforador": más grande, más discos y sigue cortando mientras toca a un enemigo.
 */
export default class Disc extends Weapon {
  attack(target) {
    // No se lanzan más discos de los que caben en el ciclo ida-y-vuelta
    if (this.ctx.projectiles.activeOfKind('disc') >= this.count * 2) return;

    const c = this.center;
    const t = target.body.center;
    const angle = Math.atan2(t.y - c.y, t.x - c.x);
    const n = this.count;
    const spread = (this.def.base.spreadDeg * Math.PI) / 180;
    const opts = this.hitOpts();

    for (let i = 0; i < n; i++) {
      this.ctx.projectiles.fire({
        kind: 'disc', x: c.x, y: c.y, angle: angle + (i - (n - 1) / 2) * spread,
        speed: this.speed, damage: this.damage, range: this.range, size: this.size,
        rehitMs: this.flag('rehit') ? REHIT_MS : 0, opts,
        tint: this.evolved ? 0xff9ad8 : null, trail: this.evolved ? 'gold' : 'white',
      });
    }
    Sfx.play('disc');
  }
}
