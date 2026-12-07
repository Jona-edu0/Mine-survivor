/**
 * Jefes y recompensas (solo datos). Para añadir un jefe nuevo:
 *   1. define aquí sus estadísticas, ataques y fases,
 *   2. crea su sprite en utils/spriteData.js,
 *   3. crea una clase que extienda `Boss` (entities/bosses/) y regístrala en EnemyManager.ENEMY_TYPES,
 *   4. asígnalo a una dimensión (data/dimensions.js → boss).
 *
 * Los ataques son PATRONES (no aleatorios): cada fase recorre su lista `pattern` en orden,
 * con una pausa (`restMs`) entre ataques. Todo ataque fuerte avisa antes (`windupMs`).
 *
 * Tipos de ataque (`kind`):
 *   slam     círculo en el suelo (radius, damage); `center`: 'boss' | 'player' (posición fijada al empezar el aviso)
 *   charge   embestida en línea recta (speed, durationMs, width, damage); la dirección se fija al empezar el aviso
 *   volley   proyectiles: abanico (count, spreadDeg) o anillo (ring: true)
 *   barrage  varios círculos que explotan en secuencia alrededor del jugador (count, radius, stagger, spread)
 */

/** Intervalo por defecto hasta que aparece el jefe de cada dimensión (cámbialo a 10 min aquí). */
export const BOSS_INTERVAL_MS = 5 * 60 * 1000;

export const BOSS_ALERT_MS = 2600; // aviso previo a la aparición

export const BOSSES = {
  warden: {
    id: 'warden',
    name: 'Warden',
    dimension: 'overworld',
    frames: ['warden_0', 'warden_1'],
    walkAnim: 'warden-walk',
    frameRate: 3,
    maxHealth: 2200,
    speed: 58,
    contactDamage: 14,
    xp: 40,
    hitRadius: 38,
    hitCenterY: 70,
    depthOffset: 56,
    entranceMs: 2200,
    deathMs: 2400,
    phaseChangeMs: 1300,
    moveMode: 'chase',
    moveWhileAttacking: false,
    barColor: 0x2fa7a0,
    attacks: {
      slam: { kind: 'slam', windupMs: 950, radius: 100, damage: 30, recoverMs: 500, center: 'boss' },
      roar: { kind: 'slam', windupMs: 1500, radius: 230, damage: 26, recoverMs: 700, center: 'boss' },
      charge: { kind: 'charge', windupMs: 850, speed: 520, durationMs: 560, width: 106, damage: 24, recoverMs: 700 },
      sonic: { kind: 'volley', windupMs: 1000, count: 3, spreadDeg: 9, speed: 310, damage: 18, texture: 'sonic_wave', radius: 9, range: 600, recoverMs: 600 },
    },
    phases: [
      { id: 'stalk', name: 'Acecho', from: 1, pattern: ['slam', 'rest', 'slam', 'rest'], restMs: 1500, speedMult: 1 },
      { id: 'fury', name: 'Furia', from: 0.6, pattern: ['slam', 'charge', 'rest'], restMs: 1100, speedMult: 1.2 },
      { id: 'roar', name: 'Rugido', from: 0.3, pattern: ['sonic', 'roar', 'charge', 'rest'], restMs: 800, speedMult: 1.35 },
    ],
    rewards: { xp: 180, healPct: 0.5, weaponLevels: 1, evolution: true, relics: ['warden_heart', 'sculk_sense', 'deep_dark_armor'] },
  },

  wither: {
    id: 'wither',
    name: 'Wither',
    dimension: 'nether',
    frames: ['wither_0', 'wither_1'],
    walkAnim: 'wither-walk',
    frameRate: 4,
    maxHealth: 4200,
    speed: 85,
    contactDamage: 10,
    xp: 80,
    hitRadius: 34,
    hitCenterY: 36,
    depthOffset: 30,
    entranceMs: 2600,
    deathMs: 2600,
    phaseChangeMs: 1300,
    moveMode: 'orbit',
    keepMin: 240,
    keepMax: 340,
    moveWhileAttacking: true,
    barColor: 0x6a6a6a,
    attacks: {
      skulls: { kind: 'volley', windupMs: 800, count: 3, spreadDeg: 12, speed: 250, damage: 14, texture: 'wither_skull', radius: 8, range: 700, explode: { radius: 46, damage: 14 }, recoverMs: 500 },
      fan5: { kind: 'volley', windupMs: 900, count: 5, spreadDeg: 14, speed: 250, damage: 14, texture: 'wither_skull', radius: 8, range: 700, explode: { radius: 46, damage: 14 }, recoverMs: 500 },
      ring: { kind: 'volley', ring: true, windupMs: 1100, count: 10, speed: 210, damage: 12, texture: 'wither_skull', radius: 8, range: 600, recoverMs: 600 },
      barrage: { kind: 'barrage', windupMs: 1100, count: 3, radius: 72, stagger: 260, spread: 170, damage: 22, recoverMs: 500 },
      barrage6: { kind: 'barrage', windupMs: 1100, count: 6, radius: 72, stagger: 260, spread: 220, damage: 22, recoverMs: 500 },
      dash: { kind: 'charge', windupMs: 900, speed: 560, durationMs: 500, width: 98, damage: 20, recoverMs: 700 },
    },
    phases: [
      { id: 'watch', name: 'Vigilia', from: 1, pattern: ['skulls', 'rest', 'barrage', 'rest'], restMs: 1300, speedMult: 1 },
      { id: 'siege', name: 'Asedio', from: 0.66, pattern: ['fan5', 'barrage', 'rest', 'dash'], restMs: 1000, speedMult: 1.15 },
      { id: 'burst', name: 'Estallido', from: 0.33, pattern: ['ring', 'barrage6', 'fan5', 'rest'], restMs: 750, speedMult: 1.3 },
    ],
    rewards: { xp: 380, healPct: 0.6, weaponLevels: 1, evolution: true, relics: ['nether_star', 'wither_rose', 'soul_plate'] },
  },

  ender_dragon: {
    id: 'ender_dragon',
    name: 'Ender Dragon',
    dimension: 'end',
    frames: ['dragon_0', 'dragon_1'],
    walkAnim: 'dragon-walk',
    frameRate: 3,
    maxHealth: 7500,
    speed: 300, // debe superar la velocidad tangencial de su órbita (flyOmega · flyRadius = 260 px/s)
    contactDamage: 16,
    xp: 200,
    hitRadius: 44,
    hitCenterY: 45,
    depthOffset: 40,
    entranceMs: 3000,
    deathMs: 3600,
    phaseChangeMs: 1500,
    moveMode: 'fly',
    flyRadius: 520,
    flyOmega: 0.5,
    moveWhileAttacking: true,
    barColor: 0xb36cff,
    attacks: {
      fireball: { kind: 'volley', windupMs: 900, count: 3, spreadDeg: 14, speed: 280, damage: 16, texture: 'dragon_ball', radius: 9, range: 800, explode: { radius: 60, damage: 16 }, recoverMs: 500 },
      ring: { kind: 'volley', ring: true, windupMs: 1200, count: 12, speed: 230, damage: 12, texture: 'dragon_ball', radius: 9, range: 700, recoverMs: 600 },
      meteors: { kind: 'barrage', windupMs: 1000, count: 5, radius: 70, stagger: 240, spread: 220, damage: 22, recoverMs: 500 },
      meteors8: { kind: 'barrage', windupMs: 1000, count: 8, radius: 70, stagger: 240, spread: 260, damage: 22, recoverMs: 500 },
      dive: { kind: 'charge', windupMs: 1100, speed: 720, durationMs: 1000, width: 118, damage: 26, recoverMs: 900 },
    },
    phases: [
      { id: 'flight', name: 'Vuelo', from: 1, pattern: ['fireball', 'meteors', 'rest'], restMs: 1200, speedMult: 1 },
      { id: 'dive', name: 'Ataque directo', from: 0.66, pattern: ['dive', 'fireball', 'dive', 'rest'], restMs: 900, speedMult: 1.15 },
      { id: 'final', name: 'Aliento final', from: 0.33, pattern: ['meteors8', 'ring', 'dive', 'fireball'], restMs: 650, speedMult: 1.3 },
    ],
    rewards: null, // el jefe final da paso a la pantalla de victoria
    trophy: 'Huevo de dragón',
  },
};

/**
 * Reliquias: recompensas exclusivas de cada jefe (se eligen 1 de 3). Solo usan estadísticas
 * que ya existen en PlayerStats, así que se integran con el resto de mejoras sin duplicar nada.
 */
export const RELICS = {
  warden_heart: {
    id: 'warden_heart', name: 'Corazón del Warden', icon: 'icon_health',
    description: 'Late en la oscuridad: vida máxima muy superior.',
    effects: [{ stat: 'maxHealth', value: 50 }], instant: { heal: 50 },
  },
  sculk_sense: {
    id: 'sculk_sense', name: 'Sentido Sculk', icon: 'icon_magnet',
    description: 'Atraes la experiencia desde lejos y ganas más de ella.',
    effects: [{ stat: 'pickupRadiusPct', value: 0.6 }, { stat: 'xpGainPct', value: 0.25 }],
  },
  deep_dark_armor: {
    id: 'deep_dark_armor', name: 'Armadura Profunda', icon: 'icon_defense',
    description: 'Un blindaje de las profundidades que también te aligera.',
    effects: [{ stat: 'defense', value: 0.12 }, { stat: 'moveSpeedPct', value: 0.08 }],
  },
  nether_star: {
    id: 'nether_star', name: 'Estrella del Nether', icon: 'icon_attack_speed',
    description: 'Un poder que multiplica tu ataque.',
    effects: [{ stat: 'damagePct', value: 0.3 }, { stat: 'attackSpeedPct', value: 0.15 }],
  },
  wither_rose: {
    id: 'wither_rose', name: 'Rosa Wither', icon: 'icon_fire',
    description: 'Tus golpes queman y descargan rayos más a menudo.',
    effects: [{ stat: 'burnDps', value: 6 }, { stat: 'chainChance', value: 0.15 }],
  },
  soul_plate: {
    id: 'soul_plate', name: 'Placa de Almas', icon: 'icon_defense',
    description: 'Las almas atrapadas te protegen y te sanan.',
    effects: [{ stat: 'defense', value: 0.15 }, { stat: 'maxHealth', value: 30 }], instant: { heal: 30 },
  },
};
