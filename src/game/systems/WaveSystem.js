import { WAVES, SPAWN_TABLE } from '../data/waves.js';
import { difficultyFor } from './Difficulty.js';

/* ----------------------------- Planificación (funciones puras) ----------------------------- */

export function waveEnemyCount(wave, cfg = WAVES) {
  const k = Math.max(0, wave - 1);
  const n = Math.round(cfg.base + cfg.perWave * k + cfg.growth * Math.pow(k, cfg.exponent));
  return Math.min(cfg.maxPerWave, n);
}

export function weightsForWave(wave, table = SPAWN_TABLE) {
  let weights = {};
  for (const row of table) if (wave >= row.fromWave) weights = row.weights;
  return weights;
}

function pickWeighted(rng, weights) {
  const entries = Object.entries(weights);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [id, w] of entries) {
    r -= w;
    if (r < 0) return id;
  }
  return entries[entries.length - 1][0];
}

/**
 * Plan de una oleada: lista de enemigos a generar (ya sorteados), ritmo de
 * aparición y tiempo límite. Los tipos que aparecen por primera vez en esta
 * oleada están garantizados (al menos 2) para que el jugador los conozca.
 */
export function planWave(wave, rng, { cfg = WAVES, table = SPAWN_TABLE, groupSize = 1, announceFirst = false } = {}) {
  const total = waveEnemyCount(wave, cfg);
  const weights = weightsForWave(wave, table);
  const previous = weightsForWave(wave - 1, table);
  // En la oleada 1 de una dimensión nueva se anuncian sus enemigos (en el Overworld, no)
  const newTypes = wave > 1 ? Object.keys(weights).filter((id) => !(id in previous)) : (announceFirst ? Object.keys(weights) : []);

  const queue = Array.from({ length: total }, () => pickWeighted(rng, weights));
  for (const id of newTypes) {
    let have = queue.filter((q) => q === id).length;
    for (let tries = 0; have < Math.min(2, total) && tries < 50; tries++) {
      const i = Math.floor(rng() * queue.length);
      if (!newTypes.includes(queue[i])) {
        queue[i] = id;
        have += 1;
      }
    }
  }

  const timeLimitSec = Math.min(cfg.timeLimitMax, cfg.timeLimitBase + cfg.timeLimitPerWave * (wave - 1));
  const tandas = Math.max(1, Math.ceil(total / groupSize));
  return {
    number: wave,
    total,
    queue,
    group: groupSize,
    newTypes,
    timeLimitMs: timeLimitSec * 1000,
    intervalMs: (timeLimitSec * 1000 * cfg.spawnWindow) / tandas,
  };
}

/* ----------------------------- Sistema ----------------------------- */

/**
 * Máquina de estados de las oleadas: intro → activa → descanso → activa...
 * Decide CUÁNDO y QUÉ enemigos aparecen (la posición y los topes los resuelve
 * EnemySpawner a través del callback `spawn`).
 *
 * Eventos (bus): 'wave-start', 'wave-complete'. Escucha 'enemy-removed'.
 */
export default class WaveSystem {
  constructor({ bus, spawn, rng = Math.random, cfg = WAVES, table = SPAWN_TABLE, dimension = 0 }) {
    this.bus = bus;
    this.spawn = spawn; // (typeId, mods) => boolean (true = aceptada)
    this.rng = rng;
    this.cfg = cfg;
    this.table = table; // enemigos de la dimensión actual
    this.dimension = dimension; // índice de dimensión (escala la dificultad)
    this.suspended = false; // true mientras hay un jefe: no avanza nada ni aparecen enemigos

    this.state = 'intro'; // 'intro' | 'active' | 'rest'
    this.number = 0;
    this.timer = cfg.firstDelayMs; // cuenta atrás en intro/descanso
    this.plan = null;
    this.queue = [];
    this.alive = 0; // enemigos de esta oleada generados y aún en pie (incluye los pendientes)
    this.elapsedMs = 0;
    this.spawnTimer = 0;
    this.mods = null;

    bus.on('enemy-removed', this.onEnemyRemoved, this);
  }

  get remaining() {
    return this.state === 'active' ? this.queue.length + this.alive : 0;
  }

  get total() {
    return this.plan ? this.plan.total : 0;
  }

  get timeLeftMs() {
    if (this.state === 'active') return Math.max(0, this.plan.timeLimitMs - this.elapsedMs);
    return Math.max(0, this.timer);
  }

  get nextNumber() {
    return this.number + 1;
  }

  /** Fracción de la oleada superada (0..1) para la barra del HUD. */
  get progress() {
    if (this.state === 'rest') return 1;
    if (this.state !== 'active' || !this.plan.total) return 0;
    return 1 - this.remaining / this.plan.total;
  }

  onEnemyRemoved(enemy) {
    if (this.state === 'active' && enemy.waveNumber === this.number) this.alive = Math.max(0, this.alive - 1);
  }

  /** Nueva dimensión: vuelve a la introducción con su propia tabla de enemigos. */
  reset({ table = this.table, dimension = this.dimension } = {}) {
    this.table = table;
    this.dimension = dimension;
    this.suspended = false;
    this.state = 'intro';
    this.number = 0;
    this.timer = this.cfg.firstDelayMs;
    this.plan = null;
    this.queue = [];
    this.alive = 0;
    this.elapsedMs = 0;
    this.spawnTimer = 0;
    this.mods = null;
  }

  update(delta, elapsedSec = 0) {
    if (this.suspended) return;
    if (this.state === 'active') this.updateActive(delta);
    else {
      this.timer -= delta;
      if (this.timer <= 0) this.start(this.number + 1, elapsedSec);
    }
  }

  start(number, elapsedSec) {
    const diff = difficultyFor(number, elapsedSec, undefined, this.dimension);
    this.number = number;
    this.plan = planWave(number, this.rng, { cfg: this.cfg, table: this.table, groupSize: diff.groupSize, announceFirst: this.dimension > 0 });
    this.queue = [...this.plan.queue];
    this.mods = { ...diff, waveNumber: number };
    this.alive = 0;
    this.elapsedMs = 0;
    this.spawnTimer = 0;
    this.state = 'active';
    this.bus.emit('wave-start', {
      number,
      total: this.plan.total,
      newTypes: this.plan.newTypes,
      timeLimitMs: this.plan.timeLimitMs,
    });
  }

  updateActive(delta) {
    this.elapsedMs += delta;
    this.spawnTimer -= delta;

    while (this.spawnTimer <= 0 && this.queue.length) {
      let accepted = 0;
      for (let g = 0; g < this.plan.group && this.queue.length; g++) {
        if (!this.trySpawn()) break;
        accepted += 1;
      }
      if (accepted === 0) {
        this.spawnTimer = this.cfg.retryMs; // topes alcanzados: reintentar luego
        break;
      }
      this.spawnTimer += this.plan.intervalMs;
    }

    if (this.queue.length === 0 && this.alive === 0) this.complete('cleared');
    else if (this.elapsedMs >= this.plan.timeLimitMs) this.complete('timeout');
  }

  /** Intenta generar uno de los próximos enemigos de la cola (si un tipo está al tope, prueba otro). */
  trySpawn() {
    const limit = Math.min(this.queue.length, 6);
    for (let i = 0; i < limit; i++) {
      if (this.spawn(this.queue[i], this.mods)) {
        this.queue.splice(i, 1);
        this.alive += 1;
        return true;
      }
    }
    return false;
  }

  complete(reason) {
    const finished = this.number;
    this.state = 'rest';
    this.timer = this.cfg.restMs;
    this.queue = []; // lo que no llegó a aparecer se descarta
    this.alive = 0;
    this.bus.emit('wave-complete', { number: finished, reason });
  }
}
