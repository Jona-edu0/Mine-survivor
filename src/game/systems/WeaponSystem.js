import { WEAPONS, WEAPON_SLOTS } from '../data/weapons.js';

/**
 * Armas equipadas del jugador. Cada arma es independiente: este sistema solo
 * las crea, las actualiza y responde a las subidas de nivel / evoluciones.
 */
export default class WeaponSystem {
  constructor(scene, { owner, ctx, stats, classes, defs = WEAPONS, slots = WEAPON_SLOTS }) {
    this.scene = scene;
    this.owner = owner;
    this.ctx = ctx;
    this.stats = stats; // PlayerStats global (las armas lo leen: Fuerza, Prisa...)
    this.classes = classes;
    this.defs = defs;
    this.slots = slots;
    this.weapons = new Map(); // en orden de obtención
    this.version = 0; // aumenta con cada cambio (el HUD solo se redibuja entonces)
  }

  get count() {
    return this.weapons.size;
  }

  has(id) {
    return this.weapons.has(id);
  }

  get(id) {
    return this.weapons.get(id) ?? null;
  }

  list() {
    return [...this.weapons.values()];
  }

  ids() {
    return [...this.weapons.keys()];
  }

  /** Etiquetas de las armas equipadas (requisitos de las pasivas). */
  tags() {
    return [...new Set(this.list().flatMap((w) => w.def.tags))];
  }

  canAdd() {
    return this.weapons.size < this.slots;
  }

  add(id) {
    const def = this.defs[id];
    if (!def) throw new Error(`Arma desconocida: ${id}`);
    if (this.has(id)) throw new Error(`Ya tienes el arma ${id}`);
    if (!this.canAdd()) throw new Error('No quedan ranuras de arma');
    const Weapon = this.classes[id];
    if (!Weapon) throw new Error(`Falta la clase del arma ${id}`);
    const weapon = new Weapon(this.scene, this.owner, this.ctx, def, this.stats);
    this.weapons.set(id, weapon);
    this.version += 1;
    return weapon;
  }

  levelUp(id) {
    const weapon = this.get(id);
    if (!weapon) throw new Error(`No tienes el arma ${id}`);
    const ok = weapon.levelUp();
    if (ok) this.version += 1;
    return ok;
  }

  evolve(evolution) {
    const weapon = this.get(evolution.weapon);
    if (!weapon) throw new Error(`No tienes el arma ${evolution.weapon}`);
    const ok = weapon.evolve(evolution);
    if (ok) this.version += 1;
    return ok;
  }

  update(delta) {
    for (const w of this.weapons.values()) w.update(delta);
  }

  cancel() {
    for (const w of this.weapons.values()) w.cancel();
  }

  destroy() {
    for (const w of this.weapons.values()) w.destroy();
  }

  /** Datos para el inventario (sin referencias a objetos de Phaser). */
  snapshot() {
    return this.list().map((w) => ({
      id: w.id, name: w.name, icon: w.icon, level: w.level, maxLevel: w.maxLevel, evolved: w.evolved,
    }));
  }
}
