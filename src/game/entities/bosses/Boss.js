import Enemy from '../Enemy.js';
import BossController from '../../ai/bossController.js';
import { PLAYER } from '../../config.js';
import { Sfx } from '../../utils/Sfx.js';

/**
 * Base de los jefes. Es un Enemy normal (mismo pool, CombatSystem, orbes y armas), pero su
 * comportamiento lo decide un BossController puro; esta clase solo traduce sus eventos a
 * telégrafos, daño, proyectiles y efectos. La muerte es en dos tiempos: el jefe queda
 * invulnerable durante su animación de derrota y entonces se remata con CombatSystem.finishKill.
 */
export default class Boss extends Enemy {
  constructor(scene, def) {
    super(scene, { ...def, speedJitter: 0, knockbackMs: 0, contactDamage: 0 });
    this.isBoss = true;
    this.def = def;
    this.controller = null;
    this.touchCd = 0;
    this.dashDamage = 0;
    this.auraLeft = 0;
    this.deathBurstT = 0;
    this.flying = def.moveMode !== 'chase';
  }

  spawn(x, y, mods = {}) {
    super.spawn(x, y, { healthMult: mods.bossHealthMult ?? 1, speedMult: 1, damageMult: mods.damageMult ?? 1, xpMult: 1, waveNumber: 0 });
    this.controller = new BossController(this.def);
    this.contactDamage = 0; // el contacto lo gestiona el propio jefe (ver touch)
    this.touchCd = 0;
    this.auraLeft = 0;
    this.deathBurstT = 0;
    this.body.checkCollision.none = this.flying; // los jefes voladores no empujan ni son empujados
    this.setScale(0.3);
    return this;
  }

  /** Durante la entrada y la muerte no recibe daño; la baja se confirma al terminar la animación. */
  takeDamage(amount, knockX = 0, knockY = 0, flash = true) {
    if (!this.controller || this.controller.invulnerable) return false;
    this.health.damage(amount);
    if (flash) this.flashUntil = this.scene.time.now + 70;
    return false;
  }

  tick(time, target, delta = 16) {
    super.tick(time, target, delta);
    if (this.flying) this.setDepth(this.y + 1500); // el dragón y el Wither vuelan sobre los árboles
  }

  move(target, delta) {
    const c = this.body.center;
    const tc = target.body.center;
    const b = this.ctx.bounds ?? { width: 3200, height: 3200 };
    const out = this.controller.update(delta, {
      bx: c.x, by: c.y, px: tc.x, py: tc.y, cx: b.width / 2, cy: b.height / 2,
      healthRatio: Math.max(0, this.health.current / this.health.max),
    });
    this.body.setVelocity(out.vx, out.vy);
    for (const ev of out.events) this.handle(ev, c, tc);
    if (!this.active) return; // acaba de morir
    this.animate(delta, c);
    this.touch(tc, c, delta);
  }

  handle(ev, c, tc) {
    const fx = this.ctx.effects;
    switch (ev.type) {
      case 'fightStart':
        this.ctx.bus?.emit('boss-fight-start', { boss: this });
        break;
      case 'phase':
        this.ctx.bus?.emit('boss-phase', { boss: this, bossId: this.def.id, number: ev.number, total: this.def.phases.length, name: ev.phase.name });
        if (ev.index > 0) fx?.bossPhase(c.x, c.y);
        break;
      case 'telegraph':
        if (ev.shape === 'aura') this.auraLeft = ev.ms;
        else this.ctx.telegraphs?.show(ev);
        break;
      case 'strike':
        this.strike(ev, tc);
        break;
      case 'dash':
        this.dashDamage = ev.damage * this.damageMult;
        Sfx.play('slam');
        break;
      case 'volley':
        this.volley(ev);
        break;
      case 'cancel':
        this.ctx.telegraphs?.clearAll();
        break;
      case 'dying':
        this.ctx.telegraphs?.clearAll();
        this.ctx.projectiles?.clear();
        this.ctx.bus?.emit('boss-dying', { boss: this });
        Sfx.play('bossDeath');
        break;
      case 'dead':
        this.ctx.combat.finishKill(this);
        this.ctx.bus?.emit('boss-died', this);
        break;
      default:
        break;
    }
  }

  /** Golpe de área: daña al jugador si está dentro del círculo en ESE instante (se puede esquivar). */
  strike(ev, tc) {
    this.ctx.effects?.bossStrike(ev.x, ev.y, ev.radius);
    if (Math.hypot(tc.x - ev.x, tc.y - ev.y) <= ev.radius + PLAYER.hitRadius) {
      this.ctx.combat.damagePlayer(ev.damage * this.damageMult, tc.x, tc.y - 30);
    }
  }

  volley(ev) {
    if (!this.ctx.projectiles) return;
    for (const p of ev.projectiles) {
      this.ctx.projectiles.fire({
        x: ev.x, y: ev.y, angle: p.angle, speed: p.speed, damage: p.damage * this.damageMult, range: p.range,
        texture: p.texture, radius: p.radius,
        explode: p.explode ? { radius: p.explode.radius, damage: p.explode.damage * this.damageMult } : null,
      });
    }
    Sfx.play('fireball');
  }

  animate(delta, c) {
    const ctl = this.controller;
    if (ctl.state === 'entrance') {
      const t = Math.min(1, ctl.stateT / this.def.entranceMs);
      this.setScale(0.3 + 0.7 * t);
    } else if (ctl.state === 'fight') {
      this.setScale(1);
    } else if (ctl.state === 'dying') {
      this.setAlpha(Math.max(0.25, 1 - (ctl.stateT / this.def.deathMs) * 0.75));
      this.deathBurstT += delta;
      if (this.deathBurstT >= 220) {
        this.deathBurstT = 0;
        this.ctx.effects?.bossDeathBurst(c.x + (Math.random() - 0.5) * 80, c.y + (Math.random() - 0.5) * 60);
      }
    }
    if (this.auraLeft > 0) this.auraLeft -= delta;
  }

  /** Daño por contacto (o por embestida) con enfriamiento: el jugador también tiene invulnerabilidad. */
  touch(tc, c, delta) {
    this.touchCd = Math.max(0, this.touchCd - delta);
    if (this.controller.state !== 'fight' || this.touchCd > 0) return;
    if (Math.hypot(tc.x - c.x, tc.y - c.y) > this.def.hitRadius + PLAYER.hitRadius + 4) return;
    const dmg = this.controller.dashing ? this.dashDamage : this.def.contactDamage * this.damageMult;
    this.ctx.combat.damagePlayer(dmg, tc.x, tc.y - 30);
    this.touchCd = 700;
  }

  statusVisual() {
    const ctl = this.controller;
    if (!ctl) return null;
    if (ctl.state === 'dying') return Math.floor(ctl.stateT / 90) % 2 ? { color: 0xff5555, fill: true } : null;
    if (ctl.state === 'entrance') return Math.floor(ctl.stateT / 160) % 2 ? { color: 0xffffff, fill: false } : null;
    return this.auraLeft > 0 || ctl.dashing ? { color: 0xffb050, fill: false } : null;
  }

  onDespawn() {
    this.ctx.telegraphs?.clearAll();
    this.setScale(1);
    this.setAlpha(1);
  }
}
