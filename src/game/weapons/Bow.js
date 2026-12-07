import Weapon from './Weapon.js';
import { Sfx } from '../utils/Sfx.js';
import { TAU } from '../utils/math.js';

/**
 * Arco: dispara flechas en abanico hacia el enemigo más cercano.
 * "Arco multishot" (evolución): salvas más grandes y, cada 4 salvas, un anillo de flechas.
 */
export default class Bow extends Weapon {
  constructor(scene, owner, ctx, def, globalStats) {
    super(scene, owner, ctx, def, globalStats);
    this.volleys = 0;
  }

  attack(target) {
    const c = this.center;
    const t = target.body.center;
    const angle = Math.atan2(t.y - c.y, t.x - c.x);
    const n = this.count;
    const spread = ((this.def.base.spreadDeg + (this.evolved ? 6 : 0)) * Math.PI) / 180;
    const opts = this.hitOpts();
    const tint = this.evolved ? 0xffd24a : 0xbfe9ff;
    const trail = this.evolved ? 'gold' : 'white';

    for (let i = 0; i < n; i++) {
      this.ctx.projectiles.fire({
        kind: 'arrow', x: c.x, y: c.y, angle: angle + (i - (n - 1) / 2) * spread,
        speed: this.speed, damage: this.damage, range: this.range, pierce: this.pierce, opts, tint, trail,
      });
    }

    this.volleys += 1;
    if (this.flag('ring') && this.volleys % 4 === 0) {
      const m = 10;
      for (let i = 0; i < m; i++) {
        this.ctx.projectiles.fire({
          kind: 'arrow', x: c.x, y: c.y, angle: angle + (i / m) * TAU,
          speed: this.speed, damage: this.damage * 0.6, range: this.range * 0.7, pierce: 0, opts, tint, trail,
        });
      }
      this.ctx.effects.weaponTrail(c.x, c.y, 'gold');
    }
    Sfx.play('bow');
  }
}
