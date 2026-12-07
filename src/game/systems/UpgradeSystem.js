import PlayerStats from '../components/PlayerStats.js';
import { UPGRADES, FALLBACK_UPGRADES, STAT_INFO, formatEffect, formatInstant, formatValue } from '../data/upgrades.js';
import { WEAPONS, formatWeaponEffects } from '../data/weapons.js';
import { RELICS } from '../data/bosses.js';

// Probabilidad relativa de las opciones de arma frente a una pasiva (peso 1)
const WEIGHT = { newWeapon: 2, weaponLevel: 1.6, evolution: 100 };

/**
 * Gestiona TODO lo que se puede elegir al subir de nivel:
 *   - pasivas   (data/upgrades.js → PlayerStats)
 *   - armas nuevas y mejoras de arma (WeaponSystem)
 *   - evoluciones (EvolutionSystem)
 * Solo ofrece opciones que realmente se pueden aplicar. Una evolución disponible
 * se ofrece SIEMPRE. No conoce ninguna mejora, arma ni evolución concreta.
 *
 * Identificadores de las opciones: 'damage' (pasiva) · 'weapon:bow' · 'weaponLevel:bow' · 'evolution:bow_multishot'.
 */
export default class UpgradeSystem {
  constructor(stats = new PlayerStats(), { defs = UPGRADES, fallback = FALLBACK_UPGRADES, rng = Math.random, weaponDefs = WEAPONS } = {}) {
    this.stats = stats;
    this.defs = defs;
    this.fallback = fallback;
    this.rng = rng;
    this.weaponDefs = weaponDefs;
    this.weapons = null; // WeaponSystem (se conecta con attach)
    this.evolutions = null; // EvolutionSystem
    this.levels = new Map(); // pasiva → nivel actual (en orden de adquisición)
    this.relics = []; // reliquias de jefe obtenidas
  }

  /** Conecta los sistemas de armas y evoluciones. */
  attach({ weapons, evolutions }) {
    this.weapons = weapons;
    this.evolutions = evolutions;
  }

  /* ----------------------------- Pasivas ----------------------------- */

  levelOf(id) {
    return this.levels.get(id) ?? 0;
  }

  maxLevel(def) {
    return def.repeatable ? Infinity : def.levels.length;
  }

  /** Pasivas adquiridas, en el orden en que se eligieron. */
  acquired() {
    const all = [...this.defs, ...this.fallback];
    return [...this.levels.entries()]
      .map(([id, level]) => ({ def: all.find((d) => d.id === id), level }))
      .filter((a) => a.def && !a.def.repeatable);
  }

  meetsRequirements(def, ctx) {
    const req = def.requires;
    if (!req) return true;
    if (req.playerLevel && ctx.playerLevel < req.playerLevel) return false;
    if (req.weapon && !(ctx.weapons ?? this.weapons?.ids() ?? []).includes(req.weapon)) return false;
    if (req.weaponTag && !(ctx.weaponTags ?? this.weapons?.tags() ?? []).includes(req.weaponTag)) return false;
    if (req.upgrades) {
      for (const [id, level] of Object.entries(req.upgrades)) if (this.levelOf(id) < level) return false;
    }
    return true;
  }

  isEligible(def, ctx) {
    return this.levelOf(def.id) < this.maxLevel(def) && this.meetsRequirements(def, ctx);
  }

  /* ----------------------------- Armas y evoluciones ----------------------------- */

  /** Armas nuevas (si hay ranura libre) y mejoras de las armas que ya se tienen. */
  weaponOffers() {
    if (!this.weapons) return [];
    const offers = [];
    for (const def of Object.values(this.weaponDefs)) {
      const weapon = this.weapons.get(def.id);
      if (!weapon) {
        if (this.weapons.canAdd()) {
          offers.push({ id: `weapon:${def.id}`, kind: 'weapon', weaponId: def.id, type: 'weapon', name: def.name, icon: def.icon, weight: WEIGHT.newWeapon });
        }
      } else if (!weapon.isMaxed) {
        offers.push({ id: `weaponLevel:${def.id}`, kind: 'weaponLevel', weaponId: def.id, type: 'weapon', name: weapon.name, icon: def.icon, weight: WEIGHT.weaponLevel });
      }
    }
    return offers;
  }

  evolutionOffers() {
    if (!this.evolutions) return [];
    return this.evolutions.available().map((e) => ({
      id: `evolution:${e.id}`, kind: 'evolution', evolutionId: e.id, type: 'evolution', name: e.name,
      icon: this.weaponDefs[e.weapon].icon, weight: WEIGHT.evolution,
    }));
  }

  /** Ofertas de reliquia (recompensa de jefe) que aún no se tienen. */
  relicOffers(ids) {
    return ids
      .filter((id) => RELICS[id] && !this.relics.includes(id))
      .map((id) => ({ id: `relic:${id}`, kind: 'relic', relicId: id, type: 'relic', name: RELICS[id].name, icon: RELICS[id].icon, weight: 1 }));
  }

  /** Elige hasta `count` opciones DISTINTAS y aplicables, con probabilidad según `weight`. */
  rollChoices(count, ctx) {
    const picks = this.evolutionOffers().slice(0, count); // las evoluciones disponibles van siempre
    const pool = [...this.defs.filter((d) => this.isEligible(d, ctx)), ...this.weaponOffers()];

    while (picks.length < count && pool.length) {
      const total = pool.reduce((sum, d) => sum + (d.weight ?? 1), 0);
      let r = this.rng() * total;
      let index = pool.findIndex((d) => (r -= d.weight ?? 1) < 0);
      if (index < 0) index = pool.length - 1;
      picks.push(pool.splice(index, 1)[0]);
    }
    // Si quedan pocas opciones disponibles, se completa con consumibles
    for (const f of this.fallback) {
      if (picks.length >= count) break;
      picks.push(f);
    }
    return picks;
  }

  /* ----------------------------- Aplicar ----------------------------- */

  /** Aplica la opción `id` y devuelve lo ocurrido ({ kind, def, level, effects, instant }). */
  apply(id) {
    if (id.startsWith('weapon:')) {
      const weapon = this.weapons.add(id.slice('weapon:'.length));
      return { kind: 'weapon', def: { id, name: weapon.name, icon: weapon.icon }, level: 1, effects: [], instant: null, weapon };
    }
    if (id.startsWith('weaponLevel:')) {
      const weaponId = id.slice('weaponLevel:'.length);
      if (!this.weapons.levelUp(weaponId)) throw new Error(`El arma ${weaponId} ya está al nivel máximo`);
      const weapon = this.weapons.get(weaponId);
      return { kind: 'weaponLevel', def: { id, name: weapon.name, icon: weapon.icon }, level: weapon.level, effects: [], instant: null, weapon };
    }
    if (id.startsWith('relic:')) {
      const relic = RELICS[id.slice('relic:'.length)];
      if (!relic) throw new Error(`Reliquia desconocida: ${id}`);
      if (this.relics.includes(relic.id)) throw new Error(`Ya tienes la reliquia ${relic.id}`);
      for (const e of relic.effects) this.stats.add(e.stat, e.value);
      this.relics.push(relic.id);
      return { kind: 'relic', def: { id, name: relic.name, icon: relic.icon }, level: 1, effects: relic.effects, instant: relic.instant ?? null, relic };
    }
    if (id.startsWith('evolution:')) {
      const evolution = this.evolutions.evolve(id.slice('evolution:'.length));
      return { kind: 'evolution', def: evolution, level: 1, effects: [], instant: null, evolution };
    }

    const def = [...this.defs, ...this.fallback].find((d) => d.id === id);
    if (!def) throw new Error(`Mejora desconocida: ${id}`);
    const level = this.levelOf(id);
    if (level >= this.maxLevel(def)) throw new Error(`La mejora ${id} ya está al nivel máximo`);

    const effects = def.levels[Math.min(level, def.levels.length - 1)];
    for (const e of effects) this.stats.add(e.stat, e.value);
    this.levels.set(id, level + 1);
    return { kind: 'passive', def, level: level + 1, effects, instant: def.instant ?? null };
  }

  /* ----------------------------- Textos para las tarjetas ----------------------------- */

  /** Datos listos para mostrar en la tarjeta del menú (sin lógica en la UI). */
  describe(def) {
    if (def.kind === 'weapon') return this.describeNewWeapon(def);
    if (def.kind === 'weaponLevel') return this.describeWeaponLevel(def);
    if (def.kind === 'evolution') return this.describeEvolution(def);
    if (def.kind === 'relic') return this.describeRelic(def);
    return this.describePassive(def);
  }

  describeNewWeapon(offer) {
    const w = this.weaponDefs[offer.weaponId];
    const b = w.base;
    return {
      id: offer.id, name: w.name, icon: w.icon, type: 'weapon', kindLabel: '¡ARMA NUEVA!',
      description: w.description, level: 1, maxLevel: w.levels.length, isNew: true,
      effectLines: [`Daño ${Math.round(b.damage)}`, `Recarga ${(b.cooldownMs / 1000).toFixed(1)} s`, b.radius ? `Radio ${b.radius}` : `Alcance ${b.range}`],
      totalLines: [w.levels[0].text],
    };
  }

  describeWeaponLevel(offer) {
    const weapon = this.weapons.get(offer.weaponId);
    const w = this.weaponDefs[offer.weaponId];
    const next = w.levels[weapon.level]; // el nivel que se va a conseguir
    return {
      id: offer.id, name: weapon.name, icon: w.icon, type: 'weapon', kindLabel: null,
      description: w.description, level: weapon.level + 1, maxLevel: w.levels.length, isNew: false,
      effectLines: [next.text, ...formatWeaponEffects(next.effects)].slice(0, 3),
      totalLines: [`Daño actual: ${Math.round(weapon.damage)}`],
    };
  }

  describeEvolution(offer) {
    const evo = this.evolutions.get(offer.evolutionId);
    return {
      id: offer.id, name: evo.name, icon: offer.icon, type: 'evolution', kindLabel: '¡EVOLUCIÓN!',
      description: evo.description, level: 1, maxLevel: null, isNew: true,
      effectLines: evo.lines, totalLines: [],
    };
  }

  describeRelic(offer) {
    const r = RELICS[offer.relicId];
    const lines = r.effects.map(formatEffect);
    if (r.instant) lines.push(formatInstant(r.instant));
    return {
      id: offer.id, name: r.name, icon: r.icon, type: 'relic', kindLabel: '¡RECOMPENSA!',
      description: r.description, level: 1, maxLevel: null, isNew: true, effectLines: lines, totalLines: [],
    };
  }

  describePassive(def) {
    const current = this.levelOf(def.id);
    const index = Math.min(current, def.levels.length - 1);
    const effects = def.levels[index];

    const effectLines = effects.map(formatEffect);
    if (def.instant) effectLines.push(formatInstant(def.instant));

    // Total acumulado de cada estadística tras aplicar este nivel
    const totalLines = [];
    for (const stat of new Set(effects.map((e) => e.stat))) {
      let total = 0;
      for (let i = 0; i <= index; i++) {
        for (const e of def.levels[i]) if (e.stat === stat) total += e.value;
      }
      totalLines.push(`${STAT_INFO[stat].label}: ${formatValue(STAT_INFO[stat].unit, total)}`);
    }

    return {
      id: def.id,
      name: def.name,
      icon: def.icon,
      type: def.type,
      kindLabel: null,
      description: def.description,
      level: current + 1,
      maxLevel: def.repeatable ? null : def.levels.length,
      isNew: current === 0,
      effectLines,
      totalLines,
    };
  }
}
