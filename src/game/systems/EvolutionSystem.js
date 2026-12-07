import { EVOLUTIONS } from '../data/evolutions.js';

/**
 * Evoluciones de armas. Una evolución está disponible cuando el arma tiene su
 * nivel máximo, aún no ha evolucionado y el jugador tiene la pasiva requerida.
 */
export default class EvolutionSystem {
  constructor({ weapons, passiveLevel, defs = EVOLUTIONS }) {
    this.weapons = weapons;
    this.passiveLevel = passiveLevel; // (id) => nivel actual de la pasiva
    this.defs = defs;
    this.unlocked = [];
  }

  get(id) {
    return this.defs.find((e) => e.id === id) ?? null;
  }

  isEligible(evo) {
    const weapon = this.weapons.get(evo.weapon);
    return !!weapon && weapon.isMaxed && !weapon.evolved && this.passiveLevel(evo.requires.passive) >= evo.requires.level;
  }

  available() {
    return this.defs.filter((e) => this.isEligible(e));
  }

  evolve(id) {
    const evo = this.get(id);
    if (!evo) throw new Error(`Evolución desconocida: ${id}`);
    if (!this.isEligible(evo)) throw new Error(`La evolución ${id} no está disponible`);
    this.weapons.evolve(evo);
    this.unlocked.push(evo);
    return evo;
  }
}
