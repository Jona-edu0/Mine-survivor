import Phaser from 'phaser';
import Health from '../components/Health.js';
import Burn from '../components/Burn.js';

/**
 * Base compartida de enemigos. Un enemigo nuevo solo necesita unas
 * estadísticas (data/enemies.js) y, si se comporta distinto, sobrescribir
 * `move()` (y opcionalmente `onSpawn`, `onDespawn`, `statusVisual`).
 * Los enemigos se reciclan (pool): `spawn()` los reactiva.
 *
 * `ctx` (lo asigna EnemyManager) da acceso a los sistemas que algunos
 * enemigos necesitan: { effects, combat, projectiles, bus }.
 */
export default class Enemy extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, stats) {
    super(scene, 0, 0, stats.frames[0]);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.stats = stats;
    this.typeId = stats.id;
    this.ctx = {};
    this.health = new Health(stats.maxHealth);
    this.burn = new Burn();
    this.speed = stats.speed;
    this.contactDamage = stats.contactDamage;
    this.damageMult = 1;
    this.xpValue = stats.xp;
    this.waveNumber = 0;
    this.knockUntil = 0;
    this.flashUntil = 0;

    const r = stats.hitRadius;
    this.body.setCircle(r, this.width / 2 - r, stats.hitCenterY - r);
    this.disableBody(true, true); // empieza inactivo en el pool
  }

  /**
   * Activa (o reactiva) el enemigo. `mods` escala sus estadísticas con la
   * dificultad (ver systems/Difficulty.js): { healthMult, speedMult,
   * damageMult, xpMult, waveNumber }.
   */
  spawn(x, y, mods = {}) {
    this.enableBody(true, x, y, true, true);
    this.body.setCollideWorldBounds(true);
    this.health.max = this.stats.maxHealth * (mods.healthMult ?? 1);
    this.health.reset();
    this.mods = mods; // los guarda (p. ej. el Magma Cube los hereda a sus crías)
    this.damageMult = mods.damageMult ?? 1;
    this.contactDamage = this.stats.contactDamage * this.damageMult;
    this.xpValue = this.stats.xp * (mods.xpMult ?? 1);
    this.waveNumber = mods.waveNumber ?? 0;
    // Variante (ver data/spawning.js): resistencia, aspecto y recompensa
    this.resist = Math.min(0.6, Math.max(0, mods.resist ?? 0));
    this.variant = mods.variant ?? null;
    this.isElite = !!mods.elite;
    this.variantTint = mods.tint ?? null;
    this.emeraldMult = mods.emeraldMult ?? 1;
    this.speed =
      this.stats.speed * (mods.speedMult ?? 1) * (1 + (Math.random() * 2 - 1) * this.stats.speedJitter);
    this.knockUntil = 0;
    this.flashUntil = 0;
    this.burn.reset();
    this.clearTint();
    if (this.variantTint !== null) this.setTint(this.variantTint);
    this.setScale(mods.scale ?? 1);
    this.setAlpha(1);
    this.body.setVelocity(0, 0);
    this.play({ key: this.stats.walkAnim, startFrame: Math.random() < 0.5 ? 0 : 1 });
    this.onSpawn();
    return this;
  }

  /** Lógica por frame (la llama EnemyManager). */
  tick(time, target, delta = 16) {
    // Fuego: daño periódico (pasa por CombatSystem para contar bajas y experiencia)
    if (this.burn.active) {
      const dot = this.burn.tick(delta);
      if (dot > 0 && this.ctx.combat) {
        this.ctx.combat.damageEnemy(this, dot, 0, 0, { dot: true });
        if (!this.active) return; // murió quemado
        this.ctx.effects?.burnSpark(this.x, this.y);
      }
    }

    const status = this.statusVisual() ?? (this.burn.active ? { color: 0xff9a3c, fill: false } : null);
    if (time < this.flashUntil) this.setTintFill(0xffffff); // destello al recibir daño
    else if (status) {
      if (status.fill) this.setTintFill(status.color);
      else this.setTint(status.color);
    } else if (this.variantTint !== null) {
      if (this.tintTopLeft !== this.variantTint) this.setTint(this.variantTint); // las variantes conservan su color
    } else if (this.isTinted) this.clearTint();

    if (time >= this.knockUntil) this.move(target, delta);
    this.setDepth(this.y + this.stats.depthOffset);
  }

  /** Comportamiento por defecto: perseguir al objetivo en línea recta. */
  move(target) {
    const dx = target.body.center.x - this.body.center.x;
    const dy = target.body.center.y - this.body.center.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) this.body.setVelocity((dx / dist) * this.speed, (dy / dist) * this.speed);
    else this.body.setVelocity(0, 0);
  }

  /** Ganchos para las subclases. */
  onSpawn() {}

  onDespawn() {}

  /** Tinte de estado { color, fill } (p. ej. apuntando, mecha encendida) o null. */
  statusVisual() {
    return null;
  }

  /** Prende fuego al enemigo (ver Burn). */
  ignite(dps, durationMs) {
    this.burn.ignite(dps, durationMs);
  }

  /** Lo deja inmóvil un instante (hacha). */
  stun(ms) {
    this.knockUntil = Math.max(this.knockUntil, this.scene.time.now + ms);
    this.body.setVelocity(0, 0);
  }

  /** Devuelve true si el golpe lo mató. `flash` = false para el daño por fuego. */
  takeDamage(amount, knockX = 0, knockY = 0, flash = true) {
    const killed = this.health.damage(this.resist > 0 ? amount * (1 - this.resist) : amount);
    const now = this.scene.time.now;
    if (flash) this.flashUntil = now + 90;
    if (killed) {
      this.despawn();
    } else if (knockX !== 0 || knockY !== 0) {
      this.knockUntil = now + this.stats.knockbackMs;
      this.body.setVelocity(knockX, knockY);
    }
    return killed;
  }

  /** Retira al enemigo del juego (muerte o autodestrucción). */
  despawn() {
    this.disableBody(true, true);
    this.onDespawn();
  }
}
