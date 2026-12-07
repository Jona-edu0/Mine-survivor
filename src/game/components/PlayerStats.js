const MAX_DEFENSE = 0.6; // tope de reducción de daño

/**
 * Acumula los modificadores que dan las mejoras. Es un simple registro
 * clave → valor: las mejoras no necesitan lógica propia, solo suman aquí y
 * el jugador / las armas leen los resultados.
 *   *Pct  → porcentajes en fracción (0.10 = +10%)
 *   resto → valores planos
 */
export default class PlayerStats {
  constructor() {
    this.mods = {};
  }

  get(stat) {
    return this.mods[stat] ?? 0;
  }

  add(stat, value) {
    this.mods[stat] = this.get(stat) + value;
  }

  get damageMult() {
    return 1 + this.get('damagePct');
  }

  get attackSpeedMult() {
    return 1 + this.get('attackSpeedPct');
  }

  get moveSpeedMult() {
    return 1 + this.get('moveSpeedPct');
  }

  get pickupRadiusMult() {
    return 1 + this.get('pickupRadiusPct');
  }

  get xpGainMult() {
    return 1 + this.get('xpGainPct');
  }

  get maxHealthBonus() {
    return this.get('maxHealth');
  }

  get damageReduction() {
    return Math.min(MAX_DEFENSE, this.get('defense'));
  }

  /** Daño final que recibe el jugador (nunca menos de 1). */
  reduceDamage(amount) {
    return Math.max(1, amount * (1 - this.damageReduction));
  }
}
