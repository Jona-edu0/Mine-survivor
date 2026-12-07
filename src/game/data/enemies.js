/**
 * Definición de enemigos (solo datos). Para añadir uno nuevo:
 *   1. agrega aquí sus estadísticas,
 *   2. crea su sprite en utils/spriteData.js,
 *   3. crea una clase que extienda `Enemy` y regístrala en EnemyManager.ENEMY_TYPES,
 *   4. inclúyelo en SPAWN_TABLE (data/waves.js).
 *
 *  frames        texturas de la animación de caminar (2 cuadros)
 *  xp            experiencia base (se escala con la dificultad)
 *  contactDamage daño al tocar al jugador (0 = no hace daño por contacto)
 *  ai            parámetros de su "cerebro" (ver ai/brains.js)
 */
export const ENEMIES = {
  zombie: {
    id: 'zombie',
    name: 'Zombie',
    frames: ['zombie_0', 'zombie_1'],
    walkAnim: 'zombie-walk',
    frameRate: 5,
    maxHealth: 30,
    speed: 80,
    speedJitter: 0.12, // variación aleatoria para que no formen una fila
    contactDamage: 8,
    xp: 5,
    hitRadius: 12,
    hitCenterY: 32,
    depthOffset: 20,
    knockbackMs: 140,
  },

  // Rápida y frágil: se mueve en zigzag y a veces se abalanza en línea recta.
  spider: {
    id: 'spider',
    name: 'Spider',
    frames: ['spider_0', 'spider_1'],
    walkAnim: 'spider-walk',
    frameRate: 10,
    maxHealth: 16,
    speed: 112,
    speedJitter: 0.1,
    contactDamage: 6,
    xp: 7,
    hitRadius: 11,
    hitCenterY: 16,
    depthOffset: 12,
    knockbackMs: 100,
    ai: {
      weaveAmp: 0.6, // amplitud lateral del zigzag
      weaveHz: 1.6, // oscilaciones por segundo
      lungeRange: 190, // distancia a la que puede abalanzarse
      lungeMs: 380,
      lungeSpeedMult: 1.8,
      lungeCooldownMs: [2400, 4000],
    },
  },

  // A distancia: mantiene la separación, apunta (se detiene un instante) y dispara.
  skeleton: {
    id: 'skeleton',
    name: 'Skeleton',
    frames: ['skeleton_0', 'skeleton_1'],
    walkAnim: 'skeleton-walk',
    frameRate: 5,
    maxHealth: 22,
    speed: 68,
    speedJitter: 0.1,
    contactDamage: 0,
    xp: 9,
    hitRadius: 11,
    hitCenterY: 32,
    depthOffset: 20,
    knockbackMs: 140,
    ai: {
      keepMin: 170, // si el jugador está más cerca, retrocede
      keepMax: 250, // si está más lejos, se acerca
      shootRange: 330,
      windupMs: 450, // tiempo apuntando (el jugador puede reaccionar)
      cooldownMs: 2300,
      strafeMult: 0.55,
    },
    projectile: { speed: 235, damage: 7, range: 520 },
  },

  // Se acerca, se enciende la mecha cuando está cerca y explota en área.
  creeper: {
    id: 'creeper',
    name: 'Creeper',
    frames: ['creeper_0', 'creeper_1'],
    walkAnim: 'creeper-walk',
    frameRate: 4,
    maxHealth: 28,
    speed: 72,
    speedJitter: 0.08,
    contactDamage: 0,
    xp: 12,
    hitRadius: 12,
    hitCenterY: 32,
    depthOffset: 20,
    knockbackMs: 140,
    ai: {
      triggerRange: 64, // a esta distancia empieza la mecha
      abortRange: 135, // si el jugador se aleja más, la mecha se apaga
      fuseMs: 1300,
      radius: 92, // radio de la explosión (se dibuja en el suelo)
      damage: 28,
      falloff: 0.35, // en el borde hace un 35% menos de daño
    },
  },

  /* ======================= NETHER ======================= */

  // Cuerpo a cuerpo con golpe preparado (se ve venir y se puede esquivar).
  piglin: {
    id: 'piglin',
    name: 'Piglin',
    frames: ['piglin_0', 'piglin_1'],
    walkAnim: 'piglin-walk',
    frameRate: 6,
    maxHealth: 42,
    speed: 92,
    speedJitter: 0.1,
    contactDamage: 0,
    xp: 14,
    hitRadius: 12,
    hitCenterY: 32,
    depthOffset: 20,
    knockbackMs: 130,
    ai: { attackRange: 56, windupMs: 380, cooldownMs: 1100, reach: 78, damage: 14 },
  },

  // Flota a distancia y lanza ráfagas de 3 bolas de fuego.
  blaze: {
    id: 'blaze',
    name: 'Blaze',
    frames: ['blaze_0', 'blaze_1'],
    walkAnim: 'blaze-walk',
    frameRate: 8,
    maxHealth: 26,
    speed: 62,
    speedJitter: 0.1,
    contactDamage: 0,
    xp: 16,
    hitRadius: 12,
    hitCenterY: 30,
    depthOffset: 20,
    knockbackMs: 120,
    ai: { keepMin: 190, keepMax: 270, shootRange: 380, windupMs: 520, cooldownMs: 2900, strafeMult: 0.7, burst: 3, spreadDeg: 11 },
    projectile: { speed: 230, damage: 8, range: 560, texture: 'fireball', radius: 6 },
  },

  // Grande y lento: bola de fuego explosiva con aviso largo.
  ghast: {
    id: 'ghast',
    name: 'Ghast',
    frames: ['ghast_0', 'ghast_1'],
    walkAnim: 'ghast-walk',
    frameRate: 2,
    maxHealth: 55,
    speed: 42,
    speedJitter: 0.08,
    contactDamage: 0,
    xp: 22,
    hitRadius: 26,
    hitCenterY: 32,
    depthOffset: 28,
    knockbackMs: 80,
    ai: { keepMin: 280, keepMax: 380, shootRange: 540, windupMs: 950, cooldownMs: 3600, strafeMult: 0.5, burst: 1, spreadDeg: 0 },
    projectile: { speed: 190, damage: 18, range: 700, texture: 'ghast_ball', radius: 10, explode: { radius: 78, damage: 18 } },
  },

  // Avanza a saltos y, al morir, se divide en dos más pequeños.
  magma_cube: {
    id: 'magma_cube',
    name: 'Magma Cube',
    frames: ['magma_cube_0', 'magma_cube_1'],
    walkAnim: 'magma_cube-walk',
    frameRate: 3,
    maxHealth: 46,
    speed: 70,
    speedJitter: 0.1,
    contactDamage: 10,
    xp: 12,
    hitRadius: 16,
    hitCenterY: 24,
    depthOffset: 20,
    knockbackMs: 100,
    ai: { hopMs: 420, pauseMs: 620, hopMult: 2.4, splitInto: 'magma_cube_small', splitCount: 2 },
  },
  magma_cube_small: {
    id: 'magma_cube_small',
    name: 'Magma Cube pequeño',
    frames: ['magma_cube_small_0', 'magma_cube_small_1'],
    walkAnim: 'magma_cube_small-walk',
    frameRate: 4,
    maxHealth: 16,
    speed: 85,
    speedJitter: 0.1,
    contactDamage: 6,
    xp: 5,
    hitRadius: 11,
    hitCenterY: 17,
    depthOffset: 12,
    knockbackMs: 100,
    ai: { hopMs: 360, pauseMs: 480, hopMult: 2.6 },
  },

  /* ======================= THE END ======================= */

  // Se teletransporta junto al jugador (con aviso) y golpea con un ataque preparado.
  enderman: {
    id: 'enderman',
    name: 'Enderman',
    frames: ['enderman_0', 'enderman_1'],
    walkAnim: 'enderman-walk',
    frameRate: 6,
    maxHealth: 58,
    speed: 108,
    speedJitter: 0.08,
    contactDamage: 0,
    xp: 24,
    hitRadius: 10,
    hitCenterY: 32,
    depthOffset: 22,
    knockbackMs: 90,
    ai: {
      attackRange: 60, windupMs: 320, cooldownMs: 1000, reach: 84, damage: 20,
      teleportMinMs: 3500, teleportMaxMs: 6000, teleportMinDist: 170, teleportDist: [100, 150], telegraphMs: 350,
    },
  },

  // Torreta: inmóvil, dispara balas lentas con aviso.
  shulker: {
    id: 'shulker',
    name: 'Shulker',
    frames: ['shulker_0', 'shulker_1'],
    walkAnim: 'shulker-walk',
    frameRate: 2,
    maxHealth: 64,
    speed: 0,
    speedJitter: 0,
    contactDamage: 0,
    xp: 26,
    hitRadius: 18,
    hitCenterY: 26,
    depthOffset: 22,
    knockbackMs: 0,
    ai: { keepMin: 0, keepMax: 99999, shootRange: 620, windupMs: 750, cooldownMs: 2800, strafeMult: 0, burst: 1, spreadDeg: 0 },
    projectile: { speed: 170, damage: 10, range: 700, texture: 'shulker_bullet', radius: 6 },
  },
};
