import { POWER, ADAPTIVE } from '../data/spawning.js';

/**
 * Poder del jugador (función pura): 1 = recién empezado. Resume nivel, daño, velocidad de ataque,
 * armas, mejoras y resistencia. Sirve para que el juego se adapte sin volverse imposible.
 */
export function playerPower(
  { level = 1, damageMult = 1, attackSpeedMult = 1, maxHealthBonus = 0, damageReduction = 0, weaponLevels = [], passiveLevels = 0 } = {},
  cfg = POWER,
) {
  const weaponSum = weaponLevels.reduce((s, l) => s + Math.max(1, l), 0);
  const extraWeaponLevels = Math.max(0, weaponSum - Math.max(1, weaponLevels.length));
  const extraWeapons = Math.max(0, weaponLevels.length - 1);
  const p =
    1 +
    Math.max(0, level - 1) * cfg.perLevel +
    Math.max(0, damageMult - 1) * cfg.damage +
    Math.max(0, attackSpeedMult - 1) * cfg.attackSpeed +
    extraWeaponLevels * cfg.weaponLevel +
    extraWeapons * cfg.weaponCount +
    Math.max(0, passiveLevels) * cfg.passive +
    (Math.max(0, maxHealthBonus) / 100) * cfg.health +
    Math.max(0, damageReduction) * cfg.defense;
  return Number.isFinite(p) ? Math.max(1, p) : 1;
}

/**
 * Cuánto endurece el juego un poder dado. Rendimientos decrecientes: sube rápido al principio y se
 * acerca a un máximo (nunca lo supera). Con poder 1 todo vale 0.
 */
export function adaptiveFactors(power, cfg = ADAPTIVE) {
  const f = 1 - Math.exp(-Math.max(0, power - 1) / cfg.soft); // 0..1
  return { health: cfg.max.health * f, damage: cfg.max.damage * f, speed: cfg.max.speed * f, rate: cfg.max.rate * f, ratio: f };
}
