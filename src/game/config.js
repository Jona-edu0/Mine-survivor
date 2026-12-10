import { ENEMIES } from './data/enemies.js';
import { WEAPONS } from './data/weapons.js';

/* ------------------------------------------------------------------ *
 *  Configuración central. Todo lo "tuneable" vive aquí.
 * ------------------------------------------------------------------ */

export const GAME = {
  WIDTH: 960,
  HEIGHT: 540,
  TITLE: 'Minecraft Survivors',
  VERSION: '0.8.0',
};

export const SCENES = {
  BOOT: 'Boot',
  MENU: 'Menu',
  GAME: 'Game',
  PAUSE: 'Pause',
  GAME_OVER: 'GameOver',
  LEVEL_UP: 'LevelUp',
  VICTORY: 'Victory',
  CREDITS: 'Credits',
  OPTIONS: 'Options',
  HOWTO: 'HowTo',
};

// Las entidades se ordenan por su coordenada Y (efecto top-down). Estos
// valores deben quedar por encima de cualquier Y posible del mundo.
export const DEPTH = {
  GROUND: -10,
  DECAL: 1,
  EFFECTS: 9000,
  FLOATING_TEXT: 9500,
  HUD: 10000,
};

export const FONT = '"Press Start 2P", "Courier New", monospace';

export const COLORS = {
  text: '#ffffff',
  shadow: '#3f3f3f',
  yellow: '#ffff55',
  red: '#ff5555',
  green: '#55ff55',
  gray: '#aaaaaa',
  gold: '#ffaa00',
};

export const WORLD = {
  width: 3200,
  height: 3200,
  margin: 90, // distancia mínima a los bordes para decoración
  safeRadius: 280, // zona libre alrededor del inicio del jugador
  seed: null, // null = mundo distinto en cada partida
  art: {
    trees: ['tree_oak', 'tree_oak', 'tree_dark', 'tree_birch'],
    rocks: ['rock_a', 'rock_b'],
    ores: ['ore_coal', 'ore_iron', 'ore_gold', 'ore_redstone', 'ore_diamond', 'ore_lapis'],
    bushes: ['bush'],
    flowers: ['flower_red', 'flower_yellow', 'flower_blue', 'flower_white'],
    dirt: ['dirt_patch'],
    stone: ['stone_patch'],
  },
  // Cantidades y separación mínima (px) entre elementos que colisionan.
  counts: { groves: 16, trees: 170, rocks: 55, ores: 28, bushes: 90, flowers: 260, dirt: 26, stone: 14 },
  spacing: { tree: 78, rock: 80, ore: 90, bush: 40 },
  // Hitbox pequeña en la base: el follaje nunca bloquea al jugador.
  colliders: {
    tree: { w: 12, h: 10, lift: 5 },
    rock: { w: 22, h: 12, lift: 6 },
    ore: { w: 22, h: 12, lift: 6 },
  },
};

export const PLAYER = {
  displayName: 'Steve',
  maxHealth: 100,
  speed: 170, // px/s
  invulnerabilityMs: 900,
  hitRadius: 11,
  hitCenterY: 30, // centro de la hitbox dentro del sprite (px)
  depthOffset: 20, // distancia del centro del sprite a sus pies
};

// Las estadísticas de TODOS los enemigos viven en data/enemies.js; las oleadas y la
// dificultad en data/waves.js. El zombie se re-exporta por compatibilidad.
export const ZOMBIE = ENEMIES.zombie;

// La espada vive ahora en data/weapons.js; se re-exporta con la forma anterior por compatibilidad.
export const SWORD = { id: WEAPONS.sword.id, name: WEAPONS.sword.name, level: 1, ...WEAPONS.sword.base };

// Efectos de "game feel" y ambiente.
export const FEEDBACK = {
  dustIntervalMs: 170, // polvo al caminar
  damageFlashMs: 350, // duración del destello rojo al recibir daño
  lowHealthRatio: 0.3, // por debajo de esto la pantalla "late" en rojo
  groanMinMs: 3500, // gruñidos ocasionales de la horda
  groanMaxMs: 8000,
};

// Experiencia y niveles. Requisito para subir desde el nivel L (n = L - 1):
//   base + linear * n + curve * n^exponent
// Con estos valores: 15, 26, 39, 52, 67, 82... (≈ un nivel cada 20-25 s al inicio).
export const XP = {
  base: 15,
  linear: 9,
  curve: 2,
  exponent: 1.5,
  // Partidas largas: a partir del nivel `from` cada nivel exige algo más (los primeros niveles no cambian)
  late: { from: 15, perLevel: 1.2, exponent: 2 },
  pickupRadius: 60, // px a los que los orbes empiezan a volar hacia el jugador
  collectRadius: 16, // px a los que se absorben
  magnetStartSpeed: 90, // px/s al empezar a volar
  magnetSpeed: 280, // px/s máximos (siempre superior a la velocidad del jugador)
  magnetAccel: 900,
  popSpeed: 70, // impulso con el que "saltan" al aparecer
  maxOrbs: 150, // al superarlo, el orbe más antiguo se absorbe (no se pierde experiencia)
  tiers: [
    { min: 0, scale: 1 },
    { min: 10, scale: 1.3 },
    { min: 30, scale: 1.6 },
  ],
  choices: 3, // mejoras que se ofrecen al subir de nivel
  graceAfterLevelUpMs: 600, // invulnerabilidad al reanudar, por cortesía
};
