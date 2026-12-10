import { XP } from '../config.js';

/** Experiencia necesaria para subir DESDE `level` al siguiente. */
export function xpRequired(level, cfg = XP) {
  const n = Math.max(0, level - 1);
  const late = cfg.late ? cfg.late.perLevel * Math.pow(Math.max(0, n - cfg.late.from + 1), cfg.late.exponent) : 0;
  return Math.round(cfg.base + cfg.linear * n + cfg.curve * Math.pow(n, cfg.exponent) + late);
}

/** Nivel y experiencia del jugador. Sin dependencias de Phaser. */
export default class Progression {
  constructor(cfg = XP) {
    this.cfg = cfg;
    this.level = 1;
    this.xp = 0; // experiencia dentro del nivel actual
    this.total = 0; // experiencia acumulada en toda la partida
    this.required = xpRequired(1, cfg);
  }

  get ratio() {
    return Math.min(1, this.xp / this.required);
  }

  /**
   * Suma experiencia y devuelve cuántos niveles se ganaron (puede ser más de
   * uno). El sobrante pasa al siguiente nivel: nada se pierde.
   */
  addXp(amount) {
    if (!(amount > 0)) return 0;
    this.xp += amount;
    this.total += amount;
    let gained = 0;
    while (this.xp >= this.required) {
      this.xp -= this.required;
      this.level += 1;
      gained += 1;
      this.required = xpRequired(this.level, this.cfg);
    }
    return gained;
  }
}
