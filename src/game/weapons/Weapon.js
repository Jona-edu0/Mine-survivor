import PlayerStats from '../components/PlayerStats.js';
import { clamp } from '../utils/math.js';

const DEFAULT_MIN_COOLDOWN_MS = 250;

/**
 * Base de armas con ataque automático. Una subclase define `attack(target)`
 * y, si hace falta, `updateEffects`, `cancel` y `destroy`.
 *
 * Las estadísticas efectivas combinan TRES fuentes sin duplicar variables:
 *   - `def.base`        valores iniciales del arma (data/weapons.js)
 *   - `this.local`      modificadores del arma (niveles y evolución), en un PlayerStats propio
 *   - `this.global`     el PlayerStats del jugador (Fuerza, Prisa, Multidisparo...)
 *
 * `ctx` = { combat, projectiles, effects, bus }.
 */
export default class Weapon {
  constructor(scene, owner, ctx, def, globalStats = new PlayerStats()) {
    this.scene = scene;
    this.owner = owner;
    this.ctx = ctx;
    this.combat = ctx.combat;
    this.def = def;
    this.global = globalStats;
    this.local = new PlayerStats();
    this.level = 0;
    this.evolution = null;
    this.cooldownLeft = 350; // el primer ataque llega enseguida
    this.applyLevel(); // nivel 1 (sin ganchos: la subclase aún no ha terminado de construirse)
  }

  /* ----------------------------- Identidad ----------------------------- */

  get id() {
    return this.def.id;
  }

  get name() {
    return this.evolution ? this.evolution.name : this.def.name;
  }

  get icon() {
    return this.def.icon;
  }

  get maxLevel() {
    return this.def.levels.length;
  }

  get isMaxed() {
    return this.level >= this.maxLevel;
  }

  get evolved() {
    return this.evolution !== null;
  }

  get center() {
    return this.owner.body.center;
  }

  /* ----------------------------- Niveles y evolución ----------------------------- */

  applyLevel() {
    for (const e of this.def.levels[this.level].effects) this.local.add(e.stat, e.value);
    this.level += 1;
  }

  /** Sube un nivel. Devuelve false si ya está al máximo. */
  levelUp() {
    if (this.isMaxed) return false;
    this.applyLevel();
    this.onLevelUp();
    return true;
  }

  evolve(evolution) {
    if (this.evolved) return false;
    for (const e of evolution.effects) this.local.add(e.stat, e.value);
    this.evolution = evolution;
    this.onEvolve(evolution);
    return true;
  }

  flag(name) {
    return this.local.get(name) > 0;
  }

  /* ----------------------------- Estadísticas efectivas ----------------------------- */

  get damage() {
    return this.def.base.damage * (1 + this.local.get('damagePct')) * this.global.damageMult;
  }

  get cooldownMs() {
    const speed = (1 + this.local.get('cooldownPct')) * this.global.attackSpeedMult;
    return Math.max(this.def.minCooldownMs ?? DEFAULT_MIN_COOLDOWN_MS, this.def.base.cooldownMs / speed);
  }

  get range() {
    return this.def.base.range * (1 + this.local.get('rangePct'));
  }

  get radius() {
    return Math.min(this.def.maxRadius ?? Infinity, (this.def.base.radius ?? 0) * (1 + this.local.get('radiusPct')));
  }

  get speed() {
    return (this.def.base.speed ?? 0) * (1 + this.local.get('speedPct'));
  }

  get size() {
    return 1 + this.local.get('sizePct');
  }

  /** Proyectiles por disparo: base + niveles + Multidisparo (solo armas con la etiqueta 'projectile'). */
  get count() {
    const bonus = this.def.tags.includes('projectile') ? this.global.get('projectileCount') : 0;
    return Math.min(this.def.maxCount ?? 1, (this.def.base.count ?? 1) + this.local.get('countAdd') + bonus);
  }

  /** Enemigos que atraviesa: base + niveles + Perforación (armas con la etiqueta 'piercing'). */
  get pierce() {
    const bonus = this.def.tags.includes('piercing') ? this.global.get('pierceAdd') : 0;
    return (this.def.base.pierce ?? 0) + this.local.get('pierceAdd') + bonus;
  }

  get targetRange() {
    return this.range;
  }

  /** Efectos "al golpear" comunes a todas las armas (los aplica CombatSystem). */
  hitOpts() {
    const g = this.global;
    const l = this.local;
    return {
      source: this.id,
      burnDps: g.get('burnDps') + l.get('burnDps'),
      burnMs: 2500,
      chainChance: clamp(g.get('chainChance') + l.get('chainChance'), 0, 1),
      chainTargets: (this.def.base.chainTargets ?? 2) + l.get('chainTargets'),
      chainDamageMult: 0.6,
      knockback: this.def.base.knockback ?? 120,
    };
  }

  /* ----------------------------- Ciclo de ataque ----------------------------- */

  update(delta) {
    this.updateEffects(delta);
    this.cooldownLeft -= delta;
    if (this.cooldownLeft > 0) return;

    const target = this.findTarget();
    if (target) {
      this.attack(target);
      this.ctx.bus?.emit('weapon-fired', this, target);
      this.cooldownLeft = this.cooldownMs;
    } else {
      this.cooldownLeft = 0; // listo para atacar en cuanto aparezca un enemigo
    }
  }

  findTarget() {
    const c = this.center;
    return this.combat.findNearestEnemy(c.x, c.y, this.targetRange);
  }

  /* ----------------------------- Ganchos para las subclases ----------------------------- */

  // eslint-disable-next-line no-unused-vars
  attack(target) {}

  // eslint-disable-next-line no-unused-vars
  updateEffects(delta) {}

  onLevelUp() {}

  // eslint-disable-next-line no-unused-vars
  onEvolve(evolution) {}

  /** Interrumpe el ataque en curso (p. ej. al morir el jugador). */
  cancel() {}

  destroy() {}
}
