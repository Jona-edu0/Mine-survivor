/**
 * Definición de mejoras (solo datos). Para añadir una nueva basta con agregar
 * un objeto a UPGRADES; no hay que tocar el menú ni el resto del código.
 *
 *  id            identificador único
 *  name          nombre mostrado (≤ 20 caracteres)
 *  icon          clave de textura (ver spriteData.js)
 *  type          'stat' | 'weapon' | 'consumable'  (define el color de la tarjeta)
 *  description   texto corto (≤ 72 caracteres)
 *  levels        una lista de efectos POR NIVEL: [[{stat, value}], ...]  → nivel máximo = levels.length
 *  instant       efecto inmediato opcional: { heal } o { healPct }
 *  requires      requisitos opcionales: { playerLevel, weapon (id), weaponTag, upgrades: { id: nivel } }
 *  weight        probabilidad relativa de aparecer (por defecto 1)
 *  repeatable    (solo consumibles) puede elegirse infinitas veces
 */

/** Etiquetas y formato de cada estadística (usadas para generar los textos solas). */
export const STAT_INFO = {
  damagePct: { label: 'Daño', unit: 'pct' },
  attackSpeedPct: { label: 'Vel. de ataque', unit: 'pct' },
  moveSpeedPct: { label: 'Vel. de movim.', unit: 'pct' },
  maxHealth: { label: 'Vida máxima', unit: 'flat' },
  pickupRadiusPct: { label: 'Radio de imán', unit: 'pct' },
  xpGainPct: { label: 'Experiencia', unit: 'pct' },
  defense: { label: 'Defensa', unit: 'pct' },
  fortune: { label: 'Fortuna', unit: 'pct' },
  burnDps: { label: 'Fuego/s', unit: 'flat' },
  projectileCount: { label: 'Proyectiles', unit: 'flat' },
  pierceAdd: { label: 'Perforación', unit: 'flat' },
  chainChance: { label: 'Rayos', unit: 'pct' },
};

const repeat = (n, effects) => Array.from({ length: n }, () => effects);

export const UPGRADES = [
  {
    id: 'damage',
    name: 'Fuerza',
    icon: 'icon_damage',
    type: 'stat',
    description: 'Todas tus armas hacen más daño.',
    levels: repeat(5, [{ stat: 'damagePct', value: 0.1 }]),
  },
  {
    id: 'attackSpeed',
    name: 'Prisa',
    icon: 'icon_attack_speed',
    type: 'stat',
    description: 'Atacas con más rapidez: menos espera entre golpes.',
    levels: repeat(5, [{ stat: 'attackSpeedPct', value: 0.08 }]),
  },
  {
    id: 'moveSpeed',
    name: 'Botas veloces',
    icon: 'icon_move_speed',
    type: 'stat',
    description: 'Te mueves más rápido para esquivar a la horda.',
    levels: repeat(5, [{ stat: 'moveSpeedPct', value: 0.06 }]),
  },
  {
    id: 'maxHealth',
    name: 'Vitalidad',
    icon: 'icon_health',
    type: 'stat',
    description: 'Más vida máxima y recuperas un poco al elegirla.',
    levels: repeat(5, [{ stat: 'maxHealth', value: 15 }]),
    instant: { heal: 10 },
  },
  {
    id: 'pickupRadius',
    name: 'Imán de XP',
    icon: 'icon_magnet',
    type: 'stat',
    description: 'Atraes los orbes de experiencia desde más lejos.',
    levels: repeat(5, [{ stat: 'pickupRadiusPct', value: 0.2 }]),
  },
  {
    id: 'xpGain',
    name: 'Sabiduría',
    icon: 'icon_xp',
    type: 'stat',
    description: 'Cada orbe te da más experiencia.',
    levels: repeat(5, [{ stat: 'xpGainPct', value: 0.1 }]),
  },
  {
    id: 'defense',
    name: 'Armadura',
    icon: 'icon_defense',
    type: 'stat',
    description: 'Los enemigos te hacen menos daño.',
    levels: repeat(5, [{ stat: 'defense', value: 0.04 }]),
    requires: { playerLevel: 2 },
  },
  {
    id: 'fortune',
    name: 'Fortuna',
    icon: 'icon_fortune',
    type: 'stat',
    description: 'Los enemigos pueden soltar orbes de experiencia triples.',
    levels: repeat(5, [{ stat: 'fortune', value: 0.05 }]),
  },
  {
    id: 'fire',
    name: 'Llama',
    icon: 'icon_fire',
    type: 'stat',
    description: 'Todas tus armas prenden fuego a los enemigos que golpean.',
    levels: repeat(3, [{ stat: 'burnDps', value: 4 }]),
  },
  {
    id: 'multishot',
    name: 'Multidisparo',
    icon: 'icon_multishot',
    type: 'stat',
    description: 'Tus armas de proyectil lanzan un proyectil adicional.',
    levels: repeat(2, [{ stat: 'projectileCount', value: 1 }]),
    requires: { weaponTag: 'projectile' },
  },
  {
    id: 'electric',
    name: 'Conductor',
    icon: 'icon_electric',
    type: 'stat',
    description: 'Tus golpes pueden descargar rayos sobre enemigos cercanos.',
    levels: repeat(4, [{ stat: 'chainChance', value: 0.12 }]),
  },
  {
    id: 'pierce',
    name: 'Perforación',
    icon: 'icon_pierce',
    type: 'stat',
    description: 'Los proyectiles y discos atraviesan a más enemigos.',
    levels: repeat(3, [{ stat: 'pierceAdd', value: 1 }]),
    requires: { weaponTag: 'piercing' },
  },
];

/** Solo se ofrecen cuando no quedan suficientes mejoras disponibles. */
export const FALLBACK_UPGRADES = [
  {
    id: 'feast',
    name: 'Festín',
    icon: 'icon_health',
    type: 'consumable',
    description: 'Recuperas parte de tu vida al instante.',
    levels: [[]],
    instant: { healPct: 0.35 },
    repeatable: true,
  },
  // En partidas largas, cuando ya no quedan mejoras normales, estas siguen dando algo útil (pequeño, para no desequilibrar)
  {
    id: 'vigor',
    name: 'Vigor',
    icon: 'icon_health',
    type: 'consumable',
    description: 'Un poco más de vida máxima y te curas.',
    levels: [[{ stat: 'maxHealth', value: 8 }]],
    instant: { healPct: 0.2 },
    repeatable: true,
  },
  {
    id: 'whetstone',
    name: 'Piedra de afilar',
    icon: 'icon_damage',
    type: 'consumable',
    description: 'Tus armas hacen un poco más de daño.',
    levels: [[{ stat: 'damagePct', value: 0.03 }]],
    repeatable: true,
  },
];

/* ----------------------------- Formato de textos ----------------------------- */

export function formatValue(unit, value) {
  const sign = value < 0 ? '-' : '+';
  const abs = Math.abs(value);
  return unit === 'pct' ? `${sign}${Math.round(abs * 100)}%` : `${sign}${Math.round(abs * 10) / 10}`;
}

/** "+10% Daño", "+15 Vida máxima"... */
export function formatEffect(effect) {
  const info = STAT_INFO[effect.stat];
  return `${formatValue(info.unit, effect.value)} ${info.label}`;
}

export function formatInstant(instant) {
  if (instant.heal) return `Cura ${instant.heal} de vida`;
  if (instant.healPct) return `Cura ${Math.round(instant.healPct * 100)}% de vida`;
  return '';
}
