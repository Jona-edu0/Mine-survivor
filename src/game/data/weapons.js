/**
 * Definición de armas (solo datos). Para añadir una arma nueva:
 *   1. agrega aquí su definición (base + niveles),
 *   2. crea su sprite/icono en utils/spriteData.js,
 *   3. crea una clase que extienda `Weapon` y regístrala en weapons/index.js.
 *
 *  type         'melee' | 'ranged' | 'area' | 'returning' (tipo de ataque, informativo)
 *  tags         'projectile' (le afecta Multidisparo), 'piercing' (le afecta Perforación), 'melee', 'area'
 *  base         parámetros iniciales (cada arma usa los que necesita)
 *  levels       un elemento POR NIVEL: { text, effects: [{ stat, value }] } → nivel máximo = levels.length
 *               (los efectos del nivel 1 se aplican al obtener el arma)
 *  minCooldownMs  recarga mínima: ninguna combinación de mejoras la baja de aquí
 *
 * Estadísticas locales de cada arma (se suman en un PlayerStats propio):
 *   damagePct, cooldownPct, rangePct, radiusPct, speedPct, sizePct   (fracciones: 0.2 = +20%)
 *   countAdd, pierceAdd, chainTargets, burnDps                       (valores planos)
 *   chainChance                                                      (0..1)
 *   tier, rehit, quake, ...                                          (banderas > 0 = activas)
 */

export const WEAPON_SLOTS = 4; // armas equipables a la vez (hay 6 disponibles: cada partida es distinta)
export const MAX_PLAYER_PROJECTILES = 70; // límite de proyectiles del jugador en pantalla

/** Cómo se muestran los efectos de nivel de arma (las banderas no se listan). */
export const WEAPON_STAT_INFO = {
  damagePct: { label: 'Daño', unit: 'pct' },
  cooldownPct: { label: 'Vel. de ataque', unit: 'pct' },
  rangePct: { label: 'Alcance', unit: 'pct' },
  radiusPct: { label: 'Área', unit: 'pct' },
  speedPct: { label: 'Vel. proyectil', unit: 'pct' },
  sizePct: { label: 'Tamaño', unit: 'pct' },
  countAdd: { label: 'Proyectiles', unit: 'flat' },
  pierceAdd: { label: 'Perforación', unit: 'flat' },
  chainChance: { label: 'Rayos', unit: 'pct' },
  chainTargets: { label: 'Saltos de rayo', unit: 'flat' },
  burnDps: { label: 'Fuego/s', unit: 'flat' },
};

const fx = (stat, value) => ({ stat, value });

export const WEAPONS = {
  sword: {
    id: 'sword',
    name: 'Espada de hierro',
    icon: 'icon_w_sword',
    type: 'melee',
    tags: ['melee'],
    description: 'Barrido cercano que golpea a todos los enemigos de su arco.',
    base: { damage: 15, cooldownMs: 750, range: 110, knockback: 220, arcDeg: 130, swingMs: 260, hitAt: 0.35 },
    minCooldownMs: 300,
    levels: [
      { text: 'Daño básico', effects: [] },
      { text: 'Mayor daño', effects: [fx('damagePct', 0.25)] },
      { text: 'Mayor alcance', effects: [fx('rangePct', 0.2)] },
      { text: 'Mayor velocidad', effects: [fx('cooldownPct', 0.2)] },
      { text: 'Barrido doble', effects: [fx('damagePct', 0.2), fx('tier', 1)] },
    ],
  },

  bow: {
    id: 'bow',
    name: 'Arco',
    icon: 'icon_w_bow',
    type: 'ranged',
    tags: ['projectile', 'piercing'],
    description: 'Dispara flechas al enemigo más cercano, desde lejos.',
    base: { damage: 10, cooldownMs: 1000, range: 460, speed: 420, count: 1, pierce: 0, spreadDeg: 14 },
    minCooldownMs: 350,
    maxCount: 8,
    levels: [
      { text: 'Una flecha', effects: [] },
      { text: 'Mayor daño', effects: [fx('damagePct', 0.25)] },
      { text: 'Mayor velocidad', effects: [fx('cooldownPct', 0.2)] },
      { text: 'Dos flechas', effects: [fx('countAdd', 1)] },
      { text: 'Disparo múltiple', effects: [fx('countAdd', 1), fx('pierceAdd', 1)] },
    ],
  },

  axe: {
    id: 'axe',
    name: 'Hacha',
    icon: 'icon_w_axe',
    type: 'area',
    tags: ['melee', 'area'],
    description: 'Golpe pesado y lento: daña en área y aturde a los enemigos.',
    base: { damage: 42, cooldownMs: 2200, range: 130, radius: 62, knockback: 380, stunMs: 350, swingMs: 420 },
    minCooldownMs: 900,
    maxRadius: 130,
    levels: [
      { text: 'Golpe pesado', effects: [] },
      { text: 'Mayor daño', effects: [fx('damagePct', 0.3)] },
      { text: 'Mayor área', effects: [fx('radiusPct', 0.2)] },
      { text: 'Mayor velocidad', effects: [fx('cooldownPct', 0.2)] },
      { text: 'Golpe sísmico', effects: [fx('damagePct', 0.25), fx('radiusPct', 0.15), fx('tier', 1)] },
    ],
  },

  trident: {
    id: 'trident',
    name: 'Tridente',
    icon: 'icon_w_trident',
    type: 'ranged',
    tags: ['projectile', 'piercing'],
    description: 'Lanza un tridente que atraviesa a varios enemigos.',
    base: { damage: 22, cooldownMs: 1500, range: 520, speed: 360, count: 1, pierce: 2, spreadDeg: 10, chainTargets: 2 }, // pierce = enemigos ADEMÁS del primero
    minCooldownMs: 500,
    maxCount: 6,
    levels: [
      { text: 'Atraviesa 3', effects: [] },
      { text: 'Mayor daño', effects: [fx('damagePct', 0.25)] },
      { text: 'Mayor velocidad', effects: [fx('cooldownPct', 0.2)] },
      { text: 'Rayos y +2 atrav.', effects: [fx('pierceAdd', 2), fx('chainChance', 0.2)] },
      { text: 'Tormenta eléctrica', effects: [fx('damagePct', 0.25), fx('chainChance', 0.2)] },
    ],
  },

  tnt: {
    id: 'tnt',
    name: 'TNT',
    icon: 'icon_w_tnt',
    type: 'area',
    tags: ['area'],
    description: 'Lanza un TNT que explota tras unos instantes y daña en área.',
    base: { damage: 45, cooldownMs: 3200, range: 300, radius: 70, fuseMs: 1200, throwMs: 450, knockback: 300, count: 1 },
    minCooldownMs: 1200,
    maxRadius: 160,
    maxCount: 3,
    levels: [
      { text: 'Explosión de área', effects: [] },
      { text: 'Mayor daño', effects: [fx('damagePct', 0.3)] },
      { text: 'Mayor radio', effects: [fx('radiusPct', 0.2)] },
      { text: 'Mayor velocidad', effects: [fx('cooldownPct', 0.2)] },
      { text: 'Doble TNT', effects: [fx('countAdd', 1), fx('damagePct', 0.15)] },
    ],
  },

  disc: {
    id: 'disc',
    name: 'Disco',
    icon: 'icon_w_disc',
    type: 'returning',
    tags: ['returning', 'piercing'],
    description: 'Lanza un disco que golpea a todos y regresa hacia ti.',
    base: { damage: 18, cooldownMs: 2200, range: 280, speed: 330, count: 1, spreadDeg: 16 },
    minCooldownMs: 900,
    maxCount: 4,
    levels: [
      { text: 'Va y vuelve', effects: [] },
      { text: 'Mayor daño', effects: [fx('damagePct', 0.3)] },
      { text: 'Mayor alcance', effects: [fx('rangePct', 0.2)] },
      { text: 'Más velocidad', effects: [fx('speedPct', 0.25), fx('cooldownPct', 0.15)] },
      { text: 'Doble disco', effects: [fx('countAdd', 1)] },
    ],
  },
};

/* ----------------------------- Formato de textos ----------------------------- */

import { formatValue } from './upgrades.js';

/** Líneas "+25% Daño" de una lista de efectos (omite las banderas). */
export function formatWeaponEffects(effects) {
  return effects
    .filter((e) => WEAPON_STAT_INFO[e.stat])
    .map((e) => `${formatValue(WEAPON_STAT_INFO[e.stat].unit, e.value)} ${WEAPON_STAT_INFO[e.stat].label}`);
}
