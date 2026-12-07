import Weapon from './Weapon.js';
import { DEPTH } from '../config.js';
import { Sfx } from '../utils/Sfx.js';

const SLASH_TEXTURE_RADIUS = 78; // radio exterior de la textura 'slash_arc'

/**
 * Espada de barrido: apunta al enemigo más cercano y golpea a todos los que
 * estén dentro del arco. El jugador puede moverse durante el ataque.
 *  - Nivel 5 ("Barrido doble"): barre de ida y vuelta (dos golpes).
 *  - Evolución "Espada de fuego": arco más amplio, llamas y fuego sobre los enemigos.
 */
export default class Sword extends Weapon {
  constructor(scene, owner, ctx, def, globalStats) {
    super(scene, owner, ctx, def, globalStats);
    this.blade = scene.add.image(0, 0, 'sword_blade').setVisible(false).setDepth(DEPTH.EFFECTS + 1);
    this.slash = scene.add.image(0, 0, 'slash_arc').setVisible(false).setDepth(DEPTH.EFFECTS);
    this.swinging = false;
    this.swingTime = 0;
    this.hitIndex = 0;
    this.trailT = 0;
    this.aim = 0;
    this.layout();
  }

  get fire() {
    return this.evolution?.visual === 'fire';
  }

  get double() {
    return this.flag('tier');
  }

  get arcRad() {
    return ((this.def.base.arcDeg + (this.fire ? 30 : 0)) * Math.PI) / 180;
  }

  get swingMs() {
    return this.def.base.swingMs * (this.double ? 1.5 : 1);
  }

  /** Momentos del barrido en los que se aplica daño. */
  get hits() {
    return this.double
      ? [{ at: 0.28, mult: 1 }, { at: 0.78, mult: 0.6 }]
      : [{ at: this.def.base.hitAt, mult: 1 }];
  }

  /** Ajusta el tamaño de los efectos al alcance actual. */
  layout() {
    const range = this.range;
    const bladeScale = (range * 0.85 - 16) / this.blade.width;
    this.blade.setScale(bladeScale).setOrigin(-(16 / bladeScale) / this.blade.width, 0.5);
    this.slashScale = (range / SLASH_TEXTURE_RADIUS) * (this.double ? 1.12 : 1);
    const tint = this.fire ? 0xff8a2a : this.double ? 0xbdf2ff : null;
    if (tint === null) {
      this.blade.clearTint();
      this.slash.clearTint();
    } else {
      this.blade.setTint(tint);
      this.slash.setTint(tint);
    }
  }

  onLevelUp() {
    this.layout();
  }

  onEvolve() {
    this.layout();
  }

  attack(target) {
    const o = this.center;
    const t = target.body.center;
    this.layout();
    this.aim = Math.atan2(t.y - o.y, t.x - o.x);
    this.swingTime = 0;
    this.hitIndex = 0;
    this.swinging = true;
    this.blade.setVisible(true);
    this.slash.setVisible(true);
    this.updateEffects(0);
    Sfx.play('swing');
  }

  cancel() {
    this.swinging = false;
    this.blade.setVisible(false);
    this.slash.setVisible(false);
  }

  updateEffects(delta) {
    if (!this.swinging) return;

    this.swingTime += delta;
    const t = Math.min(1, this.swingTime / this.swingMs);
    const half = this.arcRad / 2;
    const c = this.center;

    // Barrido doble: ida (primera mitad) y vuelta (segunda mitad)
    const phase = this.double ? (t < 0.5 ? t * 2 : 1 - (t - 0.5) * 2) : t;
    const eased = 1 - (1 - phase) * (1 - phase);
    const rotation = this.aim - half * 1.15 + eased * half * 2.3;

    this.blade.setPosition(c.x, c.y).setRotation(rotation);
    this.slash
      .setPosition(c.x, c.y)
      .setRotation(this.aim)
      .setScale(this.slashScale * (0.7 + 0.3 * eased))
      .setAlpha(0.95 * (1 - t * t));

    if (this.fire) {
      this.trailT += delta;
      if (this.trailT >= 30) {
        this.trailT = 0;
        const reach = this.range * 0.85;
        this.ctx.effects.weaponTrail(c.x + Math.cos(rotation) * reach, c.y + Math.sin(rotation) * reach, 'fire');
      }
    }

    const hits = this.hits;
    while (this.hitIndex < hits.length && t >= hits[this.hitIndex].at) {
      const h = hits[this.hitIndex++];
      this.combat.damageInArc(c.x, c.y, this.aim, this.range, this.arcRad, this.damage * h.mult, this.def.base.knockback, this.hitOpts());
    }

    if (t >= 1) this.cancel();
  }

  destroy() {
    this.blade.destroy();
    this.slash.destroy();
  }
}
