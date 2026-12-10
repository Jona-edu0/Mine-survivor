import { DIFFICULTY } from '../data/waves.js';
import { ADAPTIVE } from '../data/spawning.js';
import { adaptiveFactors } from './PlayerPower.js';

/**
 * Cálculo CENTRAL de la dificultad. Es la única función que decide cuánto
 * más fuertes son los enemigos; el resto del código solo aplica el resultado.
 * Considera la oleada, el tiempo (dentro de la dimensión actual) y la dimensión.
 */
export function difficultyFor(wave, elapsedSec = 0, cfg = DIFFICULTY, dimension = 0, power = 1) {
  const k = Math.max(0, wave - 1);
  const minutes = Math.max(0, elapsedSec) / 60;
  const dim = cfg.dimension[Math.min(Math.max(0, dimension), cfg.dimension.length - 1)];

  const baseHealth = Math.min(cfg.health.max, 1 + cfg.health.perWave * k + cfg.health.perMin * minutes) * dim.health;
  // Adaptación al jugador (rendimientos decrecientes y topes duros). Con poder 1 no cambia nada.
  const adapt = adaptiveFactors(power);
  const cap = ADAPTIVE.hardCap;
  const healthMult = Math.min(cap.health, baseHealth * (1 + adapt.health));
  const damageMult = Math.min(cap.damage, Math.min(cfg.damage.max, 1 + cfg.damage.perWave * k) * dim.damage * (1 + adapt.damage));
  const speedMult = Math.min(cap.speed, Math.min(cfg.speed.max, 1 + cfg.speed.perWave * k) * dim.speed * (1 + adapt.speed));
  // La experiencia NO depende del poder del jugador (si no, subir de nivel haría subir de nivel más rápido)
  const xpMult = 1 + (baseHealth - 1) * cfg.xpScale;
  const groupSize = Math.min(cfg.group.max, cfg.group.base + Math.floor(k / cfg.group.everyWaves));
  const maxAlive = Math.min(cfg.maxAlive.max, cfg.maxAlive.base + cfg.maxAlive.perWave * k);

  return { wave, dimension, healthMult, damageMult, speedMult, xpMult, groupSize, maxAlive, rateBoost: 1 + adapt.rate };
}
