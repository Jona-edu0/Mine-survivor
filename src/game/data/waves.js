/**
 * Configuración central de oleadas y dificultad. Todos los números que
 * controlan el ritmo del juego están aquí (y solo aquí).
 */

export const WAVES = {
  firstDelayMs: 2500, // espera antes de la primera oleada
  restMs: 6000, // descanso entre oleadas
  retryMs: 400, // reintento si el spawner rechaza una aparición (topes)
  // Enemigos por oleada: base + perWave·k + growth·k^exponent  (k = oleada - 1)
  base: 10,
  perWave: 3,
  growth: 0.2,
  exponent: 1.4,
  maxPerWave: 60,
  // Duración máxima de cada oleada (s). Si se agota, la oleada termina igualmente.
  timeLimitBase: 35,
  timeLimitPerWave: 3.5,
  timeLimitMax: 80,
  spawnWindow: 0.7, // fracción del tiempo límite en la que aparecen todos
};

/** Qué enemigos aparecen según la oleada (se usa la última fila con fromWave <= oleada). */
export const SPAWN_TABLE = [
  { fromWave: 1, weights: { zombie: 1 } },
  { fromWave: 3, weights: { zombie: 4, spider: 1 } },
  { fromWave: 4, weights: { zombie: 3, spider: 2 } },
  { fromWave: 6, weights: { zombie: 3, spider: 2, skeleton: 2 } },
  { fromWave: 8, weights: { zombie: 3, spider: 2, skeleton: 2, creeper: 1.5 } },
  { fromWave: 11, weights: { zombie: 3, spider: 2.5, skeleton: 2.5, creeper: 2.5 } },
];

/** Máximo de enemigos vivos de cada tipo a la vez. */
export const TYPE_CAPS = {
  zombie: 60, spider: 18, skeleton: 8, creeper: 6,
  piglin: 40, blaze: 8, ghast: 4, magma_cube: 14, magma_cube_small: 28,
  enderman: 10, shulker: 6,
};

/** Escalado de dificultad (ver systems/Difficulty.js). */
export const DIFFICULTY = {
  health: { perWave: 0.07, perMin: 0.03, max: 3.0 },
  damage: { perWave: 0.04, max: 1.8 },
  speed: { perWave: 0.012, max: 1.18 },
  xpScale: 0.5, // la experiencia crece la mitad de rápido que la vida
  group: { base: 1, everyWaves: 4, max: 4 }, // enemigos por tanda de aparición
  maxAlive: { base: 40, perWave: 4, max: 90 }, // límite de enemigos simultáneos
  // Multiplicadores por dimensión (índice 0 = Overworld). Se aplican sobre el resultado de oleada/tiempo.
  dimension: [
    { health: 1, damage: 1, speed: 1 },
    { health: 1.5, damage: 1.3, speed: 1.05 },
    { health: 2.1, damage: 1.6, speed: 1.1 },
  ],
};

/** Dónde y cómo aparecen. */
export const SPAWNING = {
  minRadius: 400, // nunca más cerca del jugador que esto
  maxRadius: 640,
  indicatorMs: 600, // tiempo que se ve la marca antes de aparecer
  tries: 24,
  margin: 40, // distancia mínima a los bordes del mundo
  obstaclePadding: 24, // margen alrededor de árboles/rocas
};
