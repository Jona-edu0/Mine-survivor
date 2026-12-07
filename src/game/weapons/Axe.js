import Weapon from './Weapon.js';
import { DEPTH } from '../config.js';
import { Sfx } from '../utils/Sfx.js';

const QUAKE_DELAY_MS = 300;

/**
 * Hacha: golpe pesado y lento con daño en ÁREA y aturdimiento.
 *  - Nivel 5 ("Golpe sísmico"): onda más vistosa.
 *  - "Hacha devastadora": una segunda onda sísmica mucho mayor tras el golpe.
 */
export default class Axe extends Weapon {
  constructor(scene, owner, ctx, def, globalStats) {
    super(scene, owner, ctx, def, globalStats);
    this.sprite = scene.add.image(0, 0, 'axe').setVisible(false).setDepth(DEPTH.EFFECTS + 1);
    this.sprite.setOrigin(0.1, 0.5);
    this.swinging = false;
    this.time = 0;
    this.impacts = [];
    this.aim = 0;
  }

  attack(target) {
    const c = this.center;
    const t = target.body.center;
    const dx = t.x - c.x;
    const dy = t.y - c.y;
    const dist = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, this.range / dist); // el impacto cae sobre el enemigo (sin pasarse del alcance)
    const ix = c.x + dx * k;
    const iy = c.y + dy * k;

    this.aim = Math.atan2(dy, dx);
    this.time = 0;
    this.swinging = true;
    this.sprite.setVisible(true);

    const swing = this.def.base.swingMs;
    const radius = this.radius;
    this.impacts = [{ at: swing * 0.55, x: ix, y: iy, radius, mult: 1, big: this.flag('tier') }];
    if (this.flag('quake')) {
      const big = Math.min(radius * 1.6, this.def.maxRadius * 1.3);
      this.impacts.push({ at: swing * 0.55 + QUAKE_DELAY_MS, x: ix, y: iy, radius: big, mult: 0.5, big: true });
    }
  }

  cancel() {
    this.swinging = false;
    this.impacts = [];
    this.sprite.setVisible(false);
  }

  updateEffects(delta) {
    if (!this.swinging) return;
    this.time += delta;
    const swing = this.def.base.swingMs;
    const c = this.center;

    // El hacha se levanta y cae sobre el objetivo
    const t = Math.min(1, this.time / swing);
    const eased = t * t;
    this.sprite.setPosition(c.x, c.y).setRotation(this.aim - 1.7 + eased * 2.4);
    if (this.time >= swing) this.sprite.setVisible(false);

    while (this.impacts.length && this.time >= this.impacts[0].at) {
      const imp = this.impacts.shift();
      const opts = { ...this.hitOpts(), stunMs: this.def.base.stunMs + (this.flag('quake') ? 250 : 0) };
      this.combat.damageInRadius(imp.x, imp.y, imp.radius, this.damage * imp.mult, this.def.base.knockback, opts, 30);
      this.ctx.effects.shockwave(imp.x, imp.y, imp.radius, imp.big);
      Sfx.play('axe');
    }

    if (this.time >= swing && this.impacts.length === 0) this.cancel();
  }

  destroy() {
    this.sprite.destroy();
  }
}
