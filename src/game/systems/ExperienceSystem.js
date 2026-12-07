import { XP, DEPTH, WORLD } from '../config.js';
import { clamp, TAU } from '../utils/math.js';

/** Color pulsante verde-amarillo de los orbes (misma fórmula que Minecraft). */
export function orbTint(phase) {
  const r = Math.floor((Math.sin(phase) + 1) * 0.5 * 255);
  const b = Math.floor((Math.sin(phase + 4.1887902) + 1) * 0.1 * 255);
  return (r << 16) | (255 << 8) | b;
}

export function orbScale(value, tiers = XP.tiers) {
  let scale = tiers[0].scale;
  for (const tier of tiers) if (value >= tier.min) scale = tier.scale;
  return scale;
}

/**
 * Orbes de experiencia: aparecen donde muere un enemigo, esperan en el suelo
 * y, al acercarse el jugador, vuelan hacia él. Se reciclan (pool) y no usan
 * física: basta con comprobar la distancia.
 */
export default class ExperienceSystem {
  constructor(scene, { player, progression, stats, effects, bus, cfg = XP, rng = Math.random, bounds = WORLD }) {
    this.rng = rng;
    this.bounds = bounds; // límites del mundo actual (cambian de dimensión)
    this.scene = scene;
    this.player = player;
    this.progression = progression;
    this.stats = stats; // PlayerStats: radio de recolección y bonus de experiencia
    this.effects = effects;
    this.bus = bus;
    this.cfg = cfg;

    this.orbs = [];
    this.active = 0;
    this.clock = 0;
    this.counter = 0;
    this.streak = 0;
    this.lastPickupAt = -Infinity;

    bus.on('enemy-killed', this.onEnemyKilled, this);
  }

  onEnemyKilled(enemy) {
    let value = enemy.xpValue ?? enemy.stats?.xp ?? 0;
    if (this.rng() < this.stats.get('fortune')) value *= 3; // Fortuna: orbe de experiencia triple
    if (value > 0) this.spawnOrb(enemy.body.center.x, enemy.body.center.y, value);
  }

  createOrb() {
    const orb = this.scene.add.image(0, 0, 'xp_orb').setDepth(DEPTH.DECAL + 3).setActive(false).setVisible(false);
    this.orbs.push(orb);
    return orb;
  }

  oldest() {
    let best = null;
    for (const o of this.orbs) if (o.active && (!best || o.order < best.order)) best = o;
    return best;
  }

  spawnOrb(x, y, value) {
    let orb = this.orbs.find((o) => !o.active);
    if (!orb) {
      if (this.orbs.length < this.cfg.maxOrbs) {
        orb = this.createOrb();
      } else {
        // Tope alcanzado: el orbe más antiguo se absorbe (su experiencia NO se pierde)
        orb = this.oldest();
        this.collect(orb, true);
      }
    }

    const angle = Math.random() * TAU;
    const pop = this.cfg.popSpeed * (0.4 + Math.random() * 0.6);
    orb.setActive(true).setVisible(true);
    orb.value = value;
    orb.px = x;
    orb.py = y;
    orb.vx = Math.cos(angle) * pop;
    orb.vy = Math.sin(angle) * pop;
    orb.speed = 0;
    orb.magnet = false;
    orb.phase = Math.random() * TAU;
    orb.born = this.clock;
    orb.order = ++this.counter;
    orb.baseScale = orbScale(value, this.cfg.tiers);
    orb.setScale(0).setPosition(x, y);
    this.active += 1;
    return orb;
  }

  update(delta) {
    this.clock += delta;
    if (this.active === 0) return;

    const dt = delta / 1000;
    const cfg = this.cfg;
    const c = this.player.body.center;
    const radius = cfg.pickupRadius * this.stats.pickupRadiusMult;
    const radius2 = radius * radius;
    const damp = Math.exp(-6 * dt);

    for (let i = 0; i < this.orbs.length; i++) {
      const o = this.orbs[i];
      if (!o.active) continue;

      const dx = c.x - o.px;
      const dy = c.y - o.py;
      const d2 = dx * dx + dy * dy;

      if (!o.magnet && d2 <= radius2) {
        o.magnet = true;
        o.speed = cfg.magnetStartSpeed;
      }

      if (o.magnet) {
        o.speed = Math.min(cfg.magnetSpeed, o.speed + cfg.magnetAccel * dt);
        const dist = Math.sqrt(d2);
        const step = o.speed * dt;
        if (dist <= cfg.collectRadius || step >= dist) {
          this.collect(o);
          continue;
        }
        o.px += (dx / dist) * step;
        o.py += (dy / dist) * step;
      } else {
        // Pequeño salto inicial que se frena solo
        o.px = clamp(o.px + o.vx * dt, 8, this.bounds.width - 8);
        o.py = clamp(o.py + o.vy * dt, 8, this.bounds.height - 8);
        o.vx *= damp;
        o.vy *= damp;
      }

      const age = this.clock - o.born;
      o.setScale(o.baseScale * Math.min(1, age / 150));
      o.setPosition(o.px, o.py + Math.sin(this.clock * 0.005 + o.phase) * 2.5);
      o.setTint(orbTint(this.clock * 0.004 + o.phase));
    }
  }

  /** Absorbe TODOS los orbes del mapa (al cambiar de dimensión no se pierde experiencia). */
  collectAll() {
    for (const o of this.orbs) if (o.active) this.collect(o, true);
  }

  /** Absorbe un orbe: suma experiencia (con bonus) y avisa si hubo subida de nivel. */
  collect(orb, silent = false) {
    const value = orb.value * this.stats.xpGainMult;
    orb.setActive(false).setVisible(false);
    this.active -= 1;

    const levels = this.progression.addXp(value);

    if (!silent) {
      // Cadena de recogidas rápidas: el sonido sube de tono (como en Minecraft)
      this.streak = this.clock - this.lastPickupAt < 350 ? this.streak + 1 : 0;
      this.lastPickupAt = this.clock;
      this.effects.xpPickup(orb.px, orb.py, 1 + 0.04 * Math.min(this.streak, 14));
    }

    this.bus.emit('xp-collected', value);
    if (levels > 0) this.bus.emit('level-up', levels);
  }
}
