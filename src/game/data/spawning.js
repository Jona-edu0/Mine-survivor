/**
 * Aparición continua de enemigos, escalado adaptativo y variantes (solo datos).
 * Todo el ritmo del modo continuo se ajusta aquí; el modo clásico sigue usando data/waves.js.
 */

/** 'continuous' = aparición continua (por defecto). 'classic' = oleadas de antes (`?waves=classic` en la URL). */
export const SPAWN_MODE = 'continuous';

export const CONTINUOUS = {
  firstDelayMs: 2500, // espera antes de que aparezca el primer enemigo
  stageMs: 40000, // cada etapa ("oleada") dura 40 s: sube la dificultad y puede traer enemigos nuevos
  // Enemigos por segundo en la etapa k (k = etapa - 1): base + perStage·k + growth·k^exponent (con tope `max`)
  rate: { base: 0.55, perStage: 0.07, growth: 0.012, exponent: 1.3, max: 2.6 },
  hardMaxRate: 6, // tope absoluto (incluidas las hordas y el poder del jugador)
  aliveBoost: 1.25, // el límite de enemigos vivos del modo continuo = el de DIFFICULTY.maxAlive × esto
  maxAliveHard: 140, // nunca más enemigos que esto a la vez, sea cual sea la calidad
  maxDebt: 3, // si los topes impiden aparecer, se acumulan como máximo 3 apariciones (sin ráfagas al liberarse)
  retryMs: 300, // espera tras un rechazo (tope alcanzado)
  powerRefreshMs: 1000, // cada cuánto se recalcula el poder del jugador

  // Horda: momento de mayor intensidad (aviso → horda). Ocurre cada `everyStages` etapas desde `startAtStage`.
  surge: { everyStages: 3, startAtStage: 3, startAtFraction: 0.5, durationMs: 14000, warnMs: 2500, rateMult: 2, eliteBoost: 3 },

  patternHoldMs: 6000, // un patrón (p. ej. un chorro desde el norte) dura unos segundos antes de cambiar
  // Cómo se reparten por el mapa
  patterns: [
    { id: 'scatter', minStage: 1, weight: 6 }, // por todas partes
    { id: 'stream', minStage: 2, weight: 2.5 }, // un chorro desde una dirección
    { id: 'flank', minStage: 4, weight: 2 }, // desde dos lados opuestos
    { id: 'ring', minStage: 6, weight: 1 }, // rodeando al jugador
  ],
  surgePatterns: [
    { id: 'ring', weight: 3 },
    { id: 'stream', weight: 2 },
    { id: 'flank', weight: 2 },
  ],
  spread: { stream: 0.45, flank: 0.5, ring: 0.2 }, // dispersión angular (radianes)
};

/* ----------------------------- Escalado adaptativo ----------------------------- */

/**
 * "Poder" del jugador: 1 = recién empezado. Cada término suma un poco; después se aplican rendimientos
 * decrecientes (ver adaptiveFactors), así que un jugador muy fuerte endurece el juego pero no lo hace imposible.
 */
export const POWER = {
  perLevel: 0.03, // por nivel del jugador
  damage: 0.45, // por cada +100 % de daño general
  attackSpeed: 0.35, // por cada +100 % de velocidad de ataque
  weaponLevel: 0.045, // por cada nivel de arma (por encima del primero)
  weaponCount: 0.08, // por cada arma extra
  passive: 0.02, // por cada nivel de mejora pasiva
  health: 0.25, // por cada +100 de vida máxima extra
  defense: 1.0, // por cada +100 % de reducción de daño
};

/** Efecto máximo del poder sobre los enemigos y la rapidez con la que se alcanza (cuanto mayor `soft`, más lento). */
export const ADAPTIVE = {
  soft: 3,
  max: { health: 0.9, damage: 0.25, speed: 0.05, rate: 0.35 }, // +90 % de vida como máximo, etc.
  hardCap: { health: 9, damage: 3.2, speed: 1.4 }, // multiplicadores finales máximos (con tiempo, dimensión y poder)
};

/* ----------------------------- Variantes y élite ----------------------------- */

export const VARIANT_RULES = {
  startStage: 3, // primera etapa con variantes
  chancePerStage: 0.035, // probabilidad de variante normal = (etapa - startStage + 1) · esto
  maxChance: 0.4,
  eliteStartStage: 5,
  eliteChancePerStage: 0.006,
  eliteMaxChance: 0.07,
  eliteCapBase: 2, // élites vivos a la vez: base + 1 cada `eliteCapEveryStages` etapas
  eliteCapEveryStages: 6,
  // No reciben variantes: las crías de Magma Cube heredarían el multiplicador dos veces
  excluded: ['magma_cube', 'magma_cube_small'],
};

/**
 * Multiplicadores de cada variante sobre las estadísticas del enemigo.
 *   health/damage/speed/xp  multiplicadores · resist  reducción de daño recibido (0..0.6)
 *   tint/scale              aspecto (para distinguirlas de un vistazo) · emerald  multiplicador de la recompensa
 *   notFor                  tipos de enemigo que no pueden tenerla
 */
export const VARIANTS = {
  tough: { name: 'Resistente', health: 1.8, damage: 1, speed: 0.9, xp: 1.6, resist: 0.25, tint: 0x8fa3b8, scale: 1.1, emerald: 1.5, minStage: 3, weight: 3, notFor: [] },
  swift: { name: 'Veloz', health: 0.8, damage: 1, speed: 1.45, xp: 1.4, resist: 0, tint: 0x66e0ff, scale: 0.94, emerald: 1.3, minStage: 3, weight: 3, notFor: ['shulker', 'ghast'] },
  brute: { name: 'Salvaje', health: 1.25, damage: 1.7, speed: 1, xp: 1.8, resist: 0, tint: 0xff6a6a, scale: 1.12, emerald: 1.6, minStage: 5, weight: 2, notFor: ['creeper'] },
  wise: { name: 'Sabio', health: 1.1, damage: 1, speed: 1, xp: 4, resist: 0, tint: 0xb8ff7a, scale: 1, emerald: 2, minStage: 4, weight: 2, notFor: [] },
  elite: { name: 'Élite', health: 4.5, damage: 1.35, speed: 1.05, xp: 7, resist: 0.2, tint: 0xffd24a, scale: 1.3, emerald: 8, minStage: 5, weight: 0, elite: true, notFor: ['creeper', 'shulker'] },
};
