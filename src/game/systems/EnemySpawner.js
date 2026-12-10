import { SPAWNING, TYPE_CAPS } from '../data/waves.js';
import { WORLD } from '../config.js';
import { TAU } from '../utils/math.js';

/**
 * Busca una posición de aparición: en un anillo alrededor del jugador (ni
 * encima de él ni demasiado lejos), dentro del mundo y fuera de obstáculos.
 * Función pura (fácil de probar). Devuelve { x, y } o null.
 */
export function findSpawnPosition(rng, { center, minR, maxR, bounds, margin, obstacles = [], hazards = [], padding = 0, tries = 24, hint = null }) {
  for (let i = 0; i < tries; i++) {
    // `hint` = { angle, spread }: dirección preferida. Si en el 60 % de los intentos no hay sitio, se acepta cualquier dirección
    const angle = hint && i < tries * 0.6 ? hint.angle + (rng() - 0.5) * 2 * hint.spread : rng() * TAU;
    const r = minR + rng() * (maxR - minR);
    const x = center.x + Math.cos(angle) * r;
    const y = center.y + Math.sin(angle) * r;
    if (x < margin || y < margin || x > bounds.width - margin || y > bounds.height - margin) continue;
    const blocked = obstacles.some(
      (o) => Math.abs(x - o.x) <= o.w / 2 + padding && Math.abs(y - o.y) <= o.h / 2 + padding,
    );
    const inHazard = hazards.some((h) => Math.hypot(x - h.x, y - h.y) <= h.r + padding);
    if (!blocked && !inHazard) return { x, y };
  }
  return null;
}

/**
 * Ejecuta las apariciones que pide WaveSystem: aplica los topes (total y por
 * tipo), elige la posición, muestra el indicador de aparición y, pasado un
 * instante, genera al enemigo ya con la dificultad aplicada.
 */
export default class EnemySpawner {
  constructor({ player, enemies, effects, bus, obstacles = [], hazards = [], rng = Math.random, cfg = SPAWNING, caps = TYPE_CAPS, bounds = WORLD }) {
    this.hazards = hazards; // lava: nunca se aparece sobre ella
    this.player = player;
    this.enemies = enemies;
    this.effects = effects;
    this.bus = bus;
    this.obstacles = obstacles;
    this.rng = rng;
    this.cfg = cfg;
    this.caps = caps;
    this.bounds = bounds;
    this.pending = []; // apariciones con indicador en curso
  }

  get pendingCount() {
    return this.pending.length;
  }

  pendingOfType(typeId) {
    let n = 0;
    for (const p of this.pending) if (p.typeId === typeId) n += 1;
    return n;
  }

  /** Acepta (true) o rechaza (false) una aparición. `mods` viene de la dificultad. */
  requestSpawn(typeId, mods, hint = null) {
    if (this.enemies.activeCount + this.pending.length >= mods.maxAlive) return false;
    const cap = this.caps[typeId] ?? Infinity;
    if (this.enemies.countActiveByType(typeId) + this.pendingOfType(typeId) >= cap) return false;

    const pos = findSpawnPosition(this.rng, {
      center: this.player.body.center,
      minR: this.cfg.minRadius,
      maxR: this.cfg.maxRadius,
      bounds: this.bounds,
      margin: this.cfg.margin,
      obstacles: this.obstacles,
      hazards: this.hazards,
      padding: this.cfg.obstaclePadding,
      tries: this.cfg.tries,
      hint,
    });
    if (!pos) return false;

    this.pending.push({ typeId, x: pos.x, y: pos.y, timeLeft: this.cfg.indicatorMs, mods });
    this.effects.spawnMarker(pos.x, pos.y, this.cfg.indicatorMs);
    return true;
  }

  /** Cancela las apariciones en curso (llega un jefe o se cambia de dimensión). */
  cancelPending() {
    this.pending.length = 0;
  }

  update(delta) {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const p = this.pending[i];
      p.timeLeft -= delta;
      if (p.timeLeft > 0) continue;

      this.pending.splice(i, 1);
      const enemy = this.enemies.spawn(p.typeId, p.x, p.y, p.mods);
      // Si no hay hueco en el pool, se descuenta para que la oleada no se atasque
      if (!enemy) this.bus.emit('enemy-removed', { waveNumber: p.mods.waveNumber });
    }
  }
}
