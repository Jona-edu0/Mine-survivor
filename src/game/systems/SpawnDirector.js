import { CONTINUOUS } from '../data/spawning.js';
import { SPAWN_TABLE } from '../data/waves.js';
import { difficultyFor } from './Difficulty.js';
import { weightsForWave } from './WaveSystem.js';
import { pickVariant, applyVariant } from './Variants.js';
import { TAU } from '../utils/math.js';

function pickWeighted(rng, entries, weightOf) {
  const total = entries.reduce((s, e) => s + weightOf(e), 0);
  let r = rng() * total;
  for (const e of entries) {
    r -= weightOf(e);
    if (r < 0) return e;
  }
  return entries[entries.length - 1];
}

/**
 * Aparición CONTINUA de enemigos. Ofrece el mismo interfaz que WaveSystem (state, number, remaining,
 * timeLeftMs, progress, suspended, reset, update) para que el HUD, los jefes y las dimensiones no cambien.
 *
 *  - Un "presupuesto" de apariciones crece cada segundo según el ritmo de la etapa; cuando hay al menos
 *    una, se genera una tanda (de 1 a 4 enemigos según la etapa).
 *  - Cada etapa dura `stageMs`: sube la dificultad y puede traer enemigos nuevos.
 *  - Cada pocas etapas hay una HORDA (aviso → ritmo muy superior, más élites y patrones agresivos).
 *  - La dificultad se recalcula en cada tanda con el poder actual del jugador (ver PlayerPower).
 *  - Si los topes impiden aparecer, el presupuesto se limita (sin ráfagas al liberarse) y se reintenta.
 *
 * Eventos (bus): 'wave-start' (cada etapa), 'surge-warning', 'surge-start', 'surge-end'.
 */
export default class SpawnDirector {
  constructor({ bus, spawn, rng = Math.random, cfg = CONTINUOUS, table = SPAWN_TABLE, dimension = 0, getPower = () => 1, getAlive = () => 0, getEliteAlive = () => 0, entityScale = () => 1 }) {
    this.bus = bus;
    this.spawn = spawn; // (typeId, mods, hint) => boolean
    this.rng = rng;
    this.cfg = cfg;
    this.mode = 'continuous';
    this.getPower = getPower;
    this.getAlive = getAlive;
    this.getEliteAlive = getEliteAlive;
    this.entityScale = entityScale;
    this.reset({ table, dimension });
  }

  /* ----------------------------- Estado para el HUD ----------------------------- */

  get alive() {
    return this.getAlive();
  }

  get remaining() {
    return this.alive;
  }

  get total() {
    return 0;
  }

  get timeLeftMs() {
    return this.state === 'active' ? Math.max(0, this.cfg.stageMs - this.stageElapsedMs) : Math.max(0, this.timer);
  }

  get nextNumber() {
    return this.number + 1;
  }

  get progress() {
    return this.state === 'active' ? Math.min(1, this.stageElapsedMs / this.cfg.stageMs) : 0;
  }

  /** Ritmo actual en enemigos por segundo (etapa, poder del jugador y horda). */
  get rate() {
    const r = this.cfg.rate;
    const k = Math.max(0, this.number - 1);
    let rate = Math.min(r.max, r.base + r.perStage * k + r.growth * Math.pow(k, r.exponent));
    rate *= this.rateBoost;
    if (this.surgePhase === 'active') rate *= this.cfg.surge.rateMult;
    return Math.min(this.cfg.hardMaxRate, rate);
  }

  /* ----------------------------- Control ----------------------------- */

  /** Nueva dimensión (o partida): vuelve a la introducción con su propia tabla de enemigos. */
  reset({ table = this.table, dimension = this.dimension } = {}) {
    this.table = table;
    this.dimension = dimension;
    this.suspended = false; // true mientras hay un jefe: no aparece nada
    this.state = 'intro'; // 'intro' | 'active'
    this.number = 0; // etapa actual
    this.timer = this.cfg.firstDelayMs;
    this.stageElapsedMs = 0;
    this.budget = 0;
    this.spawnTimer = 0;
    this.power = 1;
    this.rateBoost = 1;
    this.powerTimer = 0;
    this.forced = []; // enemigos nuevos que deben aparecer en cuanto empieza la etapa
    this.surgePhase = 'none'; // 'none' | 'warning' | 'active'
    this.surgeLeftMs = 0;
    this.surgeDone = false;
    this.pattern = null;
    this.stats = { tandas: 0, spawned: 0, rejected: 0, variants: {}, patterns: {}, surges: 0 };
  }

  update(delta, elapsedSec = 0) {
    if (this.suspended) return;
    this.elapsedSec = elapsedSec;

    if (this.state === 'intro') {
      this.timer -= delta;
      if (this.timer <= 0) this.startStage(1);
      return;
    }

    this.stageElapsedMs += delta;
    this.updateSurge(delta);
    if (this.stageElapsedMs >= this.cfg.stageMs) {
      const carry = this.stageElapsedMs - this.cfg.stageMs;
      this.startStage(this.number + 1);
      this.stageElapsedMs = carry;
    }

    this.powerTimer -= delta;
    if (this.powerTimer <= 0) {
      this.power = this.getPower();
      this.powerTimer = this.cfg.powerRefreshMs;
    }

    if (this.pattern) this.pattern.leftMs -= delta;
    this.budget = Math.min(this.budget + (this.rate * delta) / 1000, this.cfg.maxDebt + 4);
    this.spawnTimer -= delta;
    if (this.spawnTimer <= 0 && this.budget >= 1) this.spawnTanda();
  }

  /* ----------------------------- Etapas y hordas ----------------------------- */

  startStage(number) {
    const weights = weightsForWave(number, this.table);
    const previous = weightsForWave(number - 1, this.table);
    // Los enemigos que aparecen por primera vez en esta etapa están garantizados (2) para que se conozcan
    const newTypes = number > 1 ? Object.keys(weights).filter((id) => !(id in previous)) : this.dimension > 0 ? Object.keys(weights) : [];
    this.forced = newTypes.flatMap((id) => [id, id]);
    this.number = number;
    this.stageElapsedMs = 0;
    this.state = 'active';
    this.surgePhase = 'none';
    this.surgeDone = false;
    this.bus.emit('wave-start', { number, total: 0, newTypes, timeLimitMs: this.cfg.stageMs, continuous: true });
  }

  isSurgeStage(number) {
    const s = this.cfg.surge;
    return number >= s.startAtStage && (number - s.startAtStage) % s.everyStages === 0;
  }

  updateSurge(delta) {
    if (!this.isSurgeStage(this.number)) return;
    const s = this.cfg.surge;
    const startAt = this.cfg.stageMs * s.startAtFraction;
    if (this.surgePhase === 'none' && !this.surgeDone && this.stageElapsedMs >= startAt - s.warnMs) {
      this.surgePhase = 'warning';
      this.bus.emit('surge-warning', { number: this.number, inMs: s.warnMs });
    }
    if (this.surgePhase === 'warning' && this.stageElapsedMs >= startAt) {
      this.surgePhase = 'active';
      this.surgeLeftMs = s.durationMs;
      this.pattern = null; // la horda empieza con un patrón propio
      this.stats.surges += 1;
      this.bus.emit('surge-start', { number: this.number, durationMs: s.durationMs });
    } else if (this.surgePhase === 'active') {
      this.surgeLeftMs -= delta;
      if (this.surgeLeftMs <= 0) {
        this.surgePhase = 'none';
        this.surgeDone = true;
        this.bus.emit('surge-end', { number: this.number });
      }
    }
  }

  /* ----------------------------- Apariciones ----------------------------- */

  /** Elige (o mantiene durante unos segundos) el patrón de aparición: por dónde llegan los enemigos. */
  currentPattern() {
    if (this.pattern && this.pattern.leftMs > 0) return this.pattern;
    const pool = this.surgePhase === 'active' ? this.cfg.surgePatterns : this.cfg.patterns.filter((p) => this.number >= p.minStage);
    const chosen = pickWeighted(this.rng, pool, (p) => p.weight);
    this.pattern = { id: chosen.id, base: this.rng() * TAU, leftMs: this.cfg.patternHoldMs, count: 0 };
    return this.pattern;
  }

  /** Dirección preferida del enemigo nº `i` de la tanda (undefined = cualquiera). */
  hintFor(pattern, i, n) {
    const spread = this.cfg.spread;
    pattern.count += 1;
    switch (pattern.id) {
      case 'stream':
        return { angle: pattern.base, spread: spread.stream };
      case 'flank':
        return { angle: pattern.base + (pattern.count % 2) * Math.PI, spread: spread.flank };
      case 'ring':
        return { angle: pattern.base + (pattern.count * TAU) / Math.max(6, n), spread: spread.ring };
      default:
        return null;
    }
  }

  spawnTanda() {
    const diff = difficultyFor(this.number, this.elapsedSec, undefined, this.dimension, this.power);
    this.rateBoost = diff.rateBoost;
    const maxAlive = Math.min(this.cfg.maxAliveHard, Math.round(diff.maxAlive * this.cfg.aliveBoost * this.entityScale()));
    const mods = { ...diff, maxAlive, waveNumber: this.number };
    const weights = weightsForWave(this.number, this.table);
    const entries = Object.entries(weights);
    if (!entries.length) return;

    const pattern = this.currentPattern();
    const want = Math.min(diff.groupSize, Math.floor(this.budget));
    const surge = this.surgePhase === 'active';
    let eliteNow = 0;
    let accepted = 0;
    this.stats.tandas += 1;

    for (let i = 0; i < want; i++) {
      // Si un tipo está al tope (p. ej. 60 zombis) se prueba con otros antes de rendirse: el ritmo no se frena sin motivo
      const tried = new Set();
      let placed = false;
      for (let attempt = 0; attempt < 3 && !placed; attempt++) {
        let typeId = this.forced.length && !tried.has(this.forced[0]) ? this.forced[0] : null;
        if (!typeId) {
          const open = entries.filter(([id]) => !tried.has(id));
          if (!open.length) break;
          typeId = pickWeighted(this.rng, open, (e) => e[1])[0];
        }
        const variant = pickVariant(this.rng, {
          stage: this.number,
          typeId,
          surge,
          eliteAlive: this.getEliteAlive() + eliteNow,
          eliteBoost: this.cfg.surge.eliteBoost,
        });
        const finalMods = variant ? applyVariant(mods, variant) : mods;
        if (this.spawn(typeId, finalMods, this.hintFor(pattern, i, want))) {
          placed = true;
          if (this.forced[0] === typeId) this.forced.shift();
          accepted += 1;
          if (variant === 'elite') eliteNow += 1;
          if (variant) this.stats.variants[variant] = (this.stats.variants[variant] ?? 0) + 1;
        } else {
          tried.add(typeId);
          this.stats.rejected += 1;
        }
      }
      if (!placed) break; // tope alcanzado: se reintenta más tarde
    }

    this.stats.patterns[pattern.id] = (this.stats.patterns[pattern.id] ?? 0) + accepted;
    this.stats.spawned += accepted;
    this.budget -= accepted;
    this.spawnTimer = accepted === 0 ? this.cfg.retryMs : 120;
  }
}
