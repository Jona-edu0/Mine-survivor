import { VARIANTS, VARIANT_RULES } from '../data/spawning.js';

/** Probabilidad de que un enemigo normal salga con una variante en una etapa dada. */
export function variantChance(stage, rules = VARIANT_RULES) {
  if (stage < rules.startStage) return 0;
  return Math.min(rules.maxChance, (stage - rules.startStage + 1) * rules.chancePerStage);
}

export function eliteChance(stage, rules = VARIANT_RULES) {
  if (stage < rules.eliteStartStage) return 0;
  return Math.min(rules.eliteMaxChance, (stage - rules.eliteStartStage + 1) * rules.eliteChancePerStage);
}

/** Élites permitidos a la vez en una etapa. */
export function eliteCap(stage, rules = VARIANT_RULES) {
  return rules.eliteCapBase + Math.floor(Math.max(0, stage - 1) / rules.eliteCapEveryStages);
}

/**
 * Sortea la variante de un enemigo (o null). Función pura.
 * `surge` triplica (por defecto) la probabilidad de élite; `eliteAlive` respeta el tope de élites vivos.
 */
export function pickVariant(rng, { stage, typeId, surge = false, eliteAlive = 0, eliteBoost = 3, rules = VARIANT_RULES, variants = VARIANTS }) {
  if (rules.excluded.includes(typeId)) return null;

  const allowed = (id) => !variants[id].notFor.includes(typeId) && stage >= variants[id].minStage;

  if (eliteAlive < eliteCap(stage, rules) && allowed('elite')) {
    const chance = Math.min(1, eliteChance(stage, rules) * (surge ? eliteBoost : 1));
    if (rng() < chance) return 'elite';
  }
  if (rng() >= variantChance(stage, rules)) return null;

  const pool = Object.entries(variants).filter(([id, v]) => v.weight > 0 && allowed(id));
  if (!pool.length) return null;
  const total = pool.reduce((s, [, v]) => s + v.weight, 0);
  let r = rng() * total;
  for (const [id, v] of pool) {
    r -= v.weight;
    if (r < 0) return id;
  }
  return pool[pool.length - 1][0];
}

/** Devuelve nuevos `mods` con los multiplicadores de la variante aplicados (los originales no se tocan). */
export function applyVariant(mods, id, variants = VARIANTS) {
  const v = variants[id];
  if (!v) return mods;
  return {
    ...mods,
    healthMult: mods.healthMult * v.health,
    damageMult: mods.damageMult * v.damage,
    speedMult: mods.speedMult * v.speed,
    xpMult: mods.xpMult * v.xp,
    resist: v.resist,
    scale: v.scale,
    tint: v.tint,
    elite: !!v.elite,
    variant: id,
    emeraldMult: v.emerald,
  };
}
