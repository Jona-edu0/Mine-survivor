import { RELICS } from '../data/bosses.js';

/** Instantánea del inventario (armas, pasivas y evoluciones) para la interfaz. */
export function buildInventory({ weapons, upgrades, evolutions }) {
  return {
    slots: weapons.slots,
    weapons: weapons.snapshot(),
    passives: upgrades.acquired().map((a) => ({
      id: a.def.id, name: a.def.name, icon: a.def.icon, level: a.level, maxLevel: a.def.levels.length,
    })),
    evolutions: evolutions.unlocked.map((e) => ({ id: e.id, name: e.name, weapon: e.weapon })),
    relics: upgrades.relics.map((id) => ({ id, name: RELICS[id].name, icon: RELICS[id].icon })),
  };
}
