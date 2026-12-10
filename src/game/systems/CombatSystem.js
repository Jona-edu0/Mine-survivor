import { wrapAngle } from '../utils/math.js';

/**
 * Reglas de combate: búsqueda de objetivos, daño en arco y daño por contacto.
 * No conoce a las armas ni a la interfaz; comunica resultados por eventos.
 */
export default class CombatSystem {
  constructor(scene, { player, enemies, effects, bus, rng = Math.random }) {
    this.rng = rng;
    this.scene = scene;
    this.player = player;
    this.enemies = enemies;
    this.effects = effects;
    this.bus = bus;

    // Colisión sólida jugador-enemigo; el callback aplica el daño por contacto.
    scene.physics.add.collider(player, enemies.group, this.onPlayerTouchesEnemy, undefined, this);
  }

  /** Lista (sin copiar) de todos los enemigos del pool; comprobar `active` al recorrerla. */
  enemyList() {
    return this.enemies.group.getChildren();
  }

  /** Los `count` enemigos activos más cercanos dentro del alcance (excluyendo `exclude`). */
  nearestEnemies(x, y, range, count, exclude = null) {
    const found = [];
    for (const e of this.enemyList()) {
      if (!e.active || e === exclude) continue;
      const dx = e.body.center.x - x;
      const dy = e.body.center.y - y;
      const d2 = dx * dx + dy * dy;
      const reach = range + e.stats.hitRadius;
      if (d2 <= reach * reach) found.push({ e, d2 });
    }
    found.sort((a, b) => a.d2 - b.d2);
    return found.slice(0, count).map((f) => f.e);
  }

  /** Enemigo activo más cercano dentro del alcance (o null). */
  findNearestEnemy(x, y, range) {
    const list = this.enemies.group.getChildren();
    let best = null;
    let bestD2 = Infinity;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.active) continue;
      const dx = e.body.center.x - x;
      const dy = e.body.center.y - y;
      const d2 = dx * dx + dy * dy;
      const reach = range + e.stats.hitRadius;
      if (d2 <= reach * reach && d2 < bestD2) {
        best = e;
        bestD2 = d2;
      }
    }
    return best;
  }

  /** Daña a todos los enemigos dentro de un sector circular. Devuelve cuántos golpeó. */
  damageInArc(x, y, angle, range, arc, damage, knockback, opts = null) {
    const list = this.enemies.group.getChildren();
    const half = arc / 2;
    let hits = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.active) continue;
      const dx = e.body.center.x - x;
      const dy = e.body.center.y - y;
      const d2 = dx * dx + dy * dy;
      const reach = range + e.stats.hitRadius;
      if (d2 > reach * reach) continue;
      // Si está pegado al jugador, el ángulo no es fiable: cuenta como dentro.
      if (d2 > 28 * 28 && Math.abs(wrapAngle(Math.atan2(dy, dx) - angle)) > half) continue;

      const dist = Math.sqrt(d2) || 1;
      this.damageEnemy(e, damage, (dx / dist) * knockback, (dy / dist) * knockback, opts);
      hits++;
    }
    return hits;
  }

  /** Daña a todos los enemigos dentro de un círculo (hasta `maxTargets`). Devuelve cuántos golpeó. */
  damageInRadius(x, y, radius, damage, knockback, opts = null, maxTargets = 30) {
    const list = this.enemyList();
    let hits = 0;
    for (let i = 0; i < list.length && hits < maxTargets; i++) {
      const e = list[i];
      if (!e.active) continue;
      const dx = e.body.center.x - x;
      const dy = e.body.center.y - y;
      const reach = radius + e.stats.hitRadius;
      const d2 = dx * dx + dy * dy;
      if (d2 > reach * reach) continue;
      const dist = Math.sqrt(d2) || 1;
      this.damageEnemy(e, damage, (dx / dist) * knockback, (dy / dist) * knockback, opts);
      hits++;
    }
    return hits;
  }

  /** Remata a un enemigo que gestiona su propia muerte (jefes): bajas, experiencia y contabilidad. */
  finishKill(enemy) {
    enemy.despawn();
    this.bus.emit('enemy-killed', enemy);
    this.bus.emit('enemy-removed', enemy);
  }

  /** Rayo que salta del enemigo golpeado a los más cercanos (sin generar más rayos). */
  chainLightning(source, damage, maxTargets, range = 150) {
    const origin = source.body.center;
    let fx = origin.x;
    let fy = origin.y;
    for (const t of this.nearestEnemies(origin.x, origin.y, range, maxTargets, source)) {
      const tx = t.body.center.x;
      const ty = t.body.center.y;
      this.effects.lightning(fx, fy, tx, ty);
      this.damageEnemy(t, damage, 0, 0, { noProcs: true });
      fx = tx;
      fy = ty;
    }
  }

  /** Efectos "al golpear" que dan las armas y las pasivas: aturdimiento, fuego y rayos. */
  applyProcs(enemy, amount, opts) {
    if (opts.stunMs && enemy.stun) enemy.stun(opts.stunMs);
    if (opts.burnDps > 0 && enemy.ignite) enemy.ignite(opts.burnDps, opts.burnMs ?? 2500);
    if (opts.chainChance > 0 && this.rng() < opts.chainChance) {
      this.chainLightning(enemy, amount * (opts.chainDamageMult ?? 0.6), opts.chainTargets ?? 2);
    }
  }

  /**
   * ÚNICO punto por el que los enemigos reciben daño. `opts` (opcional):
   *   { burnDps, burnMs, chainChance, chainTargets, stunMs }  efectos al golpear
   *   { noProcs: true }  no encadena efectos (rayos secundarios)
   *   { dot: true }      daño por fuego (sin destello ni nuevos efectos)
   */
  damageEnemy(enemy, amount, knockX, knockY, opts = null) {
    const { x, y } = enemy.body.center;
    const dot = !!(opts && opts.dot);
    const killed = enemy.takeDamage(amount, knockX, knockY, !dot);
    this.bus.emit('damage-dealt', amount, enemy);
    if (dot) this.effects.dotHit(x, y, amount, killed, enemy);
    else this.effects.enemyHit(x, y, amount, killed, enemy);

    if (killed) {
      this.bus.emit('enemy-killed', enemy); // kills + experiencia
      this.bus.emit('enemy-removed', enemy); // contabilidad de la oleada
      return true;
    }
    if (opts && !opts.noProcs && !dot) this.applyProcs(enemy, amount, opts);
    return false;
  }

  /**
   * ÚNICO punto por el que el jugador recibe daño (contacto, flechas,
   * explosiones). Devuelve el daño real o 0 si era invulnerable.
   */
  damagePlayer(amount, x = this.player.x, y = this.player.y - 30) {
    const dealt = this.player.takeDamage(amount);
    if (!dealt) return 0;
    this.effects.playerHit(x, y, typeof dealt === 'number' ? dealt : amount);
    this.bus.emit('player-damaged', this.player, typeof dealt === 'number' ? dealt : amount);
    if (this.player.dead) this.bus.emit('player-died');
    return dealt;
  }

  onPlayerTouchesEnemy(player, enemy) {
    if (!enemy.active) return;
    const damage = enemy.contactDamage ?? enemy.stats.contactDamage;
    if (!(damage > 0)) return; // esqueletos y creepers no hacen daño por contacto
    this.damagePlayer(damage, player.x, player.y - 30);
  }
}
