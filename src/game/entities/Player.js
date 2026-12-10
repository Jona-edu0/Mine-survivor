import Phaser from 'phaser';
import Health from '../components/Health.js';
import PlayerStats from '../components/PlayerStats.js';
import { PLAYER } from '../config.js';
import { Settings } from '../utils/Settings.js';
import { movementAxis } from '../utils/controls.js';

const { KeyCodes } = Phaser.Input.Keyboard;

export default class Player extends Phaser.Physics.Arcade.Sprite {
  constructor(scene, x, y, stats = new PlayerStats(), config = PLAYER) {
    super(scene, x, y, 'player_idle');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.config = config;
    this.stats = stats; // modificadores de las mejoras
    this.graceMs = 0; // invulnerabilidad extra (se descuenta con delta: inmune a las pausas)
    this.displayName = config.displayName;
    this.speed = config.speed;
    this.health = new Health(config.maxHealth);
    this.dead = false;
    this.hitTintUntil = 0;
    this.touchInput = { x: 0, y: 0 }; // lo escribe la palanca táctil (ui/TouchControls.js)
    this.facing = { x: 1, y: 0 }; // última dirección de movimiento (indicador y orientación)
    this.pulseMs = 0; // pulso de ataque (se descuenta con delta)
    this.onHealed = null; // la escena lo usa para mostrar el efecto de curación

    const r = config.hitRadius;
    this.body.setCircle(r, this.width / 2 - r, config.hitCenterY - r);
    this.body.setCollideWorldBounds(true); // el jugador no sale del mapa
    this.body.pushable = false; // los zombies no pueden empujarlo

    this.keys = scene.input.keyboard.addKeys({
      up: KeyCodes.W,
      down: KeyCodes.S,
      left: KeyCodes.A,
      right: KeyCodes.D,
      up2: KeyCodes.UP,
      down2: KeyCodes.DOWN,
      left2: KeyCodes.LEFT,
      right2: KeyCodes.RIGHT,
    });
  }

  get isMoving() {
    return !this.dead && (this.body.velocity.x !== 0 || this.body.velocity.y !== 0);
  }

  setSpeed(value) {
    this.speed = value;
  }

  update(time, delta = 0) {
    if (this.dead) return;
    if (this.graceMs > 0) this.graceMs = Math.max(0, this.graceMs - delta);
    this.handleMovement();
    this.handleDamageFeedback(time);
    this.handlePulse(delta);
    this.setDepth(this.y + this.config.depthOffset);
  }

  handleMovement() {
    const { x: dx, y: dy } = movementAxis(this.keys, Settings.get('controls'), this.touchInput);

    if (dx !== 0 || dy !== 0) {
      this.body.setVelocity(dx * this.speed, dy * this.speed);
      this.facing.x = dx;
      this.facing.y = dy;
      this.anims.play('player-walk', true);
    } else {
      this.body.setVelocity(0, 0);
      if (this.anims.isPlaying) {
        this.anims.stop();
        this.setTexture('player_idle');
      }
    }
  }

  handleDamageFeedback(time) {
    if (time < this.hitTintUntil) {
      this.setTint(0xff5555);
    } else if (this.isTinted) {
      this.clearTint();
    }
    // Parpadeo mientras dura la invulnerabilidad
    const invulnerable = time < this.health.invulnerableUntil || this.graceMs > 0;
    this.setAlpha(invulnerable && Math.floor(time / 80) % 2 ? 0.45 : 1);
  }

  /** Pequeño "golpe" visual al atacar: el sprite se estira un instante hacia el enemigo. */
  attackPulse() {
    this.pulseMs = 110;
  }

  handlePulse(delta) {
    if (this.pulseMs > 0) {
      this.pulseMs = Math.max(0, this.pulseMs - delta);
      const t = this.pulseMs / 110; // 1 → 0
      this.setScale(1 + 0.12 * t, 1 - 0.08 * t);
    } else if (this.scaleX !== 1 || this.scaleY !== 1) {
      this.setScale(1);
    }
  }

  /** Recalcula velocidad y vida máxima tras elegir una mejora. */
  refreshStats() {
    this.speed = this.config.speed * this.stats.moveSpeedMult;
    const newMax = this.config.maxHealth + this.stats.maxHealthBonus;
    const diff = newMax - this.health.max;
    this.health.max = newMax;
    if (diff > 0) this.health.heal(diff); // al subir el máximo también sube la vida actual
  }

  heal(amount) {
    const before = this.health.current;
    this.health.heal(amount);
    const gained = this.health.current - before;
    if (gained > 0 && this.onHealed) this.onHealed(gained);
  }

  grantGrace(ms) {
    this.graceMs = Math.max(this.graceMs, ms);
  }

  /**
   * Aplica un golpe. Devuelve el daño real recibido (ya con la defensa) o 0
   * si era invulnerable.
   */
  takeDamage(amount) {
    const now = this.scene.time.now;
    if (this.dead || this.graceMs > 0 || !this.health.canTakeDamage(now)) return 0;

    const dealt = this.stats.reduceDamage(amount);
    this.health.damage(dealt);
    this.health.setInvulnerable(now, this.config.invulnerabilityMs);
    this.hitTintUntil = now + 150;
    if (this.health.isDead) this.die();
    return dealt;
  }

  die() {
    this.dead = true;
    this.body.setVelocity(0, 0);
    this.anims.stop();
    this.setTexture('player_idle');
    this.setAlpha(1);
    this.setTint(0xff3333);
    this.scene.tweens.add({ targets: this, angle: 90, alpha: 0.35, duration: 700, ease: 'Quad.easeOut' });
  }
}
