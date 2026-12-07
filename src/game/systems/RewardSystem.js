import { BOSSES } from '../data/bosses.js';

/**
 * Recompensas de los jefes (configuradas en data/bosses.js → rewards). Se integran con los
 * sistemas existentes: experiencia (Progression), vida (Player), niveles de arma
 * (WeaponSystem), evoluciones (EvolutionSystem) y reliquias (UpgradeSystem → PlayerStats).
 */
export default class RewardSystem {
  constructor({ upgrades, weapons, bosses = BOSSES }) {
    this.upgrades = upgrades;
    this.weapons = weapons;
    this.bosses = bosses;
  }

  /** Plan de recompensa del jefe, o null si no da (el jefe final). */
  plan(bossId) {
    const r = this.bosses[bossId]?.rewards;
    if (!r) return null;
    const choices = [];
    if (r.evolution) choices.push(...this.upgrades.evolutionOffers()); // desbloqueo de evolución si ya se puede
    choices.push(...this.upgrades.relicOffers(r.relics ?? []));
    return {
      bossId,
      immediate: { xp: r.xp ?? 0, healPct: r.healPct ?? 0, weaponLevels: r.weaponLevels ?? 0 },
      choices: choices.slice(0, 3),
    };
  }

  /** Aplica la parte automática. Devuelve un resumen para mostrarlo al jugador. */
  applyImmediate(plan, { progression, player }) {
    const { xp, healPct, weaponLevels } = plan.immediate;
    const levelsGained = xp > 0 ? progression.addXp(xp) : 0; // puede provocar subidas de nivel (flujo normal)

    let healed = 0;
    if (healPct > 0) {
      const before = player.health.current;
      player.heal(player.health.max * healPct);
      healed = player.health.current - before;
    }

    // Mejora el arma de menor nivel que aún pueda subir (equilibra la build)
    const weaponUpgrades = [];
    for (let i = 0; i < weaponLevels; i++) {
      const target = this.weapons.list().filter((w) => !w.isMaxed).sort((a, b) => a.level - b.level)[0];
      if (!target) break;
      this.weapons.levelUp(target.id);
      weaponUpgrades.push({ id: target.id, name: target.name, level: target.level });
    }
    return { xp, levelsGained, healed, weaponUpgrades };
  }
}
