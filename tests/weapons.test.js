// Pruebas de armas, evoluciones, proyectiles del jugador y menú de mejoras (v0.4.0): `npm test`
import assert from 'node:assert/strict';
import { createRunner, makeBus, fakeScene } from './helpers.js';
import { mulberry32 } from '../src/game/utils/math.js';
import { SPRITES } from '../src/game/utils/spriteData.js';
import { WEAPONS, WEAPON_SLOTS, WEAPON_STAT_INFO, MAX_PLAYER_PROJECTILES } from '../src/game/data/weapons.js';
import { EVOLUTIONS } from '../src/game/data/evolutions.js';
import { UPGRADES } from '../src/game/data/upgrades.js';
import PlayerStats from '../src/game/components/PlayerStats.js';
import Progression from '../src/game/components/Progression.js';
import Burn from '../src/game/components/Burn.js';
import { WEAPON_CLASSES } from '../src/game/weapons/index.js';
import WeaponSystem from '../src/game/systems/WeaponSystem.js';
import EvolutionSystem from '../src/game/systems/EvolutionSystem.js';
import UpgradeSystem from '../src/game/systems/UpgradeSystem.js';
import PlayerProjectiles from '../src/game/systems/PlayerProjectiles.js';
import CombatSystem from '../src/game/systems/CombatSystem.js';
import ExperienceSystem from '../src/game/systems/ExperienceSystem.js';
import { buildInventory } from '../src/game/systems/Inventory.js';
import { XP } from '../src/game/config.js';

const { test, done } = createRunner('armas y evoluciones');
const WEAPON_IDS = Object.keys(WEAPONS);
const FLAGS = new Set(['tier', 'rehit', 'quake', 'ring']);

/* ----------------------------- Objetos falsos ----------------------------- */

/** Efectos falsos: cualquier método existe y registra sus llamadas en `.calls`. */
function makeFx() {
  const calls = {};
  return new Proxy({}, {
    get: (t, k) => (k === 'calls' ? calls : (...a) => { (calls[k] ??= []).push(a); }),
  });
}

function enemyAt(x, y, { hp = 30, radius = 12 } = {}) {
  return {
    active: true, hp, hits: [], stunned: 0, burn: null, flashes: [],
    stats: { hitRadius: radius },
    body: { center: { x, y } },
    takeDamage(amount, kx, ky, flash = true) { this.hp -= amount; this.hits.push(amount); this.flashes.push(flash); if (this.hp <= 0) this.active = false; return this.hp <= 0; },
    stun(ms) { this.stunned = ms; },
    ignite(dps, ms) { this.burn = { dps, ms }; },
  };
}

/** Mundo mínimo con los sistemas REALES conectados a objetos falsos. */
function makeWorld(enemies = [], { rng = Math.random, slots = WEAPON_SLOTS, projectiles = null } = {}) {
  const bus = makeBus();
  const fx = makeFx();
  const player = { dead: false, x: 0, y: 0, body: { center: { x: 0, y: 0 } }, takeDamage: () => 1 };
  const combat = new CombatSystem({ physics: { add: { collider() {} } } }, { player, enemies: { group: { getChildren: () => enemies } }, effects: fx, bus, rng });
  const proj = projectiles ?? new PlayerProjectiles(fakeScene(), { owner: player, combat, effects: fx });
  const stats = new PlayerStats();
  const ctx = { combat, projectiles: proj, effects: fx, bus };
  const weapons = new WeaponSystem(fakeScene(), { owner: player, ctx, stats, classes: WEAPON_CLASSES, slots });
  const evolutions = new EvolutionSystem({ weapons, passiveLevel: (id) => upgrades.levelOf(id) });
  const upgrades = new UpgradeSystem(stats, { rng });
  upgrades.attach({ weapons, evolutions });
  const tick = (ms, step = 16) => { for (let t = 0; t < ms; t += step) { weapons.update(step); proj.update(step); } };
  return { bus, fx, player, combat, projectiles: proj, stats, weapons, evolutions, upgrades, enemies, tick };
}

function maxOut(weapons, id) {
  if (!weapons.has(id)) weapons.add(id);
  while (weapons.levelUp(id));
  return weapons.get(id);
}

/** Daño nominal por segundo a un enemigo (solo para comparar el equilibrio entre armas). */
function nominalDps(w) {
  let mult = 1;
  if (w.id === 'sword' && w.flag('tier')) mult = 1.6;
  if (w.id === 'disc') mult = 2; // ida y vuelta
  if (w.id === 'axe' && w.flag('quake')) mult = 1.5;
  return (w.damage * w.count * mult * 1000) / w.cooldownMs;
}

/* ============================================================ Datos ============================================================ */
test('Armas: seis armas completas, con 5 niveles, iconos y clases', () => {
  assert.deepEqual([...WEAPON_IDS].sort(), ['axe', 'bow', 'disc', 'sword', 'tnt', 'trident']);
  for (const [id, w] of Object.entries(WEAPONS)) {
    assert.equal(w.id, id);
    for (const k of ['name', 'icon', 'type', 'tags', 'description', 'base', 'levels', 'minCooldownMs']) assert.ok(w[k] !== undefined, `${id} sin ${k}`);
    assert.ok(['melee', 'ranged', 'area', 'returning'].includes(w.type));
    assert.equal(w.levels.length, 5, `${id}: 5 niveles`);
    assert.ok(SPRITES[w.icon], `${id}: falta el icono ${w.icon}`);
    assert.ok(WEAPON_CLASSES[id], `${id}: falta la clase`);
    for (const k of ['damage', 'cooldownMs', 'range']) assert.ok(w.base[k] > 0, `${id}.${k}`);
    assert.ok(w.minCooldownMs <= w.base.cooldownMs);
    for (const lv of w.levels) for (const e of lv.effects) assert.ok(WEAPON_STAT_INFO[e.stat] || FLAGS.has(e.stat), `${id}: estadística desconocida ${e.stat}`);
  }
  for (const k of ['axe', 'trident', 'disc', 'tnt_block', 'icon_evolved']) assert.ok(SPRITES[k], `sprite ${k}`);
});

test('Armas: los textos caben en las tarjetas', () => {
  for (const w of Object.values(WEAPONS)) {
    assert.ok(w.name.length <= 17, `${w.id}: nombre`);
    assert.ok(w.description.length <= 72, `${w.id}: descripción (${w.description.length})`);
    for (const lv of w.levels) assert.ok(lv.text.length <= 22, `${w.id}: "${lv.text}"`);
  }
});

test('Evoluciones: datos válidos y enlazados con armas y pasivas reales', () => {
  assert.ok(EVOLUTIONS.length >= 5);
  const ids = new Set();
  for (const e of EVOLUTIONS) {
    assert.ok(!ids.has(e.id));
    ids.add(e.id);
    assert.ok(WEAPONS[e.weapon], `${e.id}: arma ${e.weapon}`);
    const passive = UPGRADES.find((u) => u.id === e.requires.passive);
    assert.ok(passive, `${e.id}: pasiva ${e.requires.passive}`);
    assert.ok(e.requires.level >= 1 && e.requires.level <= passive.levels.length, `${e.id}: nivel de pasiva alcanzable`);
    for (const fx of e.effects) assert.ok(WEAPON_STAT_INFO[fx.stat] || FLAGS.has(fx.stat), `${e.id}: ${fx.stat}`);
    assert.ok(e.name.length * 9 <= 215 && e.description.length <= 72 && e.message);
    assert.ok(e.lines.length >= 1 && e.lines.length <= 3);
    e.lines.forEach((l) => assert.ok(l.length <= 22, `${e.id}: "${l}"`));
  }
  assert.equal(new Set(EVOLUTIONS.map((e) => e.weapon)).size, EVOLUTIONS.length, 'una evolución por arma');
});

/* ============================================================ Estadísticas ============================================================ */
test('Arma: los niveles aplican exactamente lo que dice la configuración', () => {
  const w = makeWorld().weapons.add('sword');
  const base = WEAPONS.sword.base;
  assert.equal(w.level, 1);
  assert.equal(w.damage, base.damage);
  assert.equal(w.cooldownMs, base.cooldownMs);
  assert.equal(w.range, base.range);
  w.levelUp();
  assert.ok(Math.abs(w.damage - base.damage * 1.25) < 1e-9, 'nivel 2: mayor daño');
  w.levelUp();
  assert.ok(Math.abs(w.range - base.range * 1.2) < 1e-9, 'nivel 3: mayor alcance');
  w.levelUp();
  assert.ok(Math.abs(w.cooldownMs - base.cooldownMs / 1.2) < 1e-9, 'nivel 4: mayor velocidad');
  assert.equal(w.flag('tier'), false);
  w.levelUp();
  assert.equal(w.level, 5);
  assert.equal(w.flag('tier'), true, 'nivel 5: barrido doble');
  assert.ok(w.isMaxed);
  assert.equal(w.levelUp(), false, 'no pasa del máximo');
  assert.equal(w.level, 5);
});

test('Arco: una flecha, más daño, más velocidad, dos flechas, disparo múltiple', () => {
  const w = makeWorld().weapons.add('bow');
  assert.equal(w.count, 1);
  w.levelUp(); assert.ok(w.damage > WEAPONS.bow.base.damage);
  w.levelUp(); assert.ok(w.cooldownMs < WEAPONS.bow.base.cooldownMs);
  assert.equal(w.count, 1);
  w.levelUp(); assert.equal(w.count, 2);
  w.levelUp(); assert.equal(w.count, 3);
  assert.equal(w.pierce, 1, 'el último nivel añade perforación');
});

test('Pasivas globales: Fuerza y Prisa afectan a TODAS las armas; Multidisparo y Perforación solo a las que corresponde', () => {
  const world = makeWorld([], { slots: 6 });
  const all = Object.fromEntries(WEAPON_IDS.map((id) => [id, world.weapons.add(id)]));
  const before = Object.fromEntries(WEAPON_IDS.map((id) => [id, { d: all[id].damage, c: all[id].cooldownMs, n: all[id].count, p: all[id].pierce }]));

  world.upgrades.apply('damage');
  world.upgrades.apply('attackSpeed');
  world.upgrades.apply('multishot');
  world.upgrades.apply('pierce');
  for (const id of WEAPON_IDS) {
    assert.ok(Math.abs(all[id].damage - before[id].d * 1.1) < 1e-9, `${id}: Fuerza`);
    assert.ok(all[id].cooldownMs < before[id].c, `${id}: Prisa`);
  }
  assert.equal(all.bow.count, before.bow.n + 1, 'Multidisparo: arco');
  assert.equal(all.trident.count, before.trident.n + 1, 'Multidisparo: tridente');
  for (const id of ['sword', 'axe', 'tnt', 'disc']) assert.equal(all[id].count, before[id].n, `${id}: Multidisparo no aplica`);
  for (const id of ['bow', 'trident', 'disc']) assert.equal(all[id].pierce, before[id].p + 1, `${id}: Perforación`);
  for (const id of ['sword', 'axe', 'tnt']) assert.equal(all[id].pierce, before[id].p, `${id}: Perforación no aplica`);
});

test('Balance: recarga mínima, límites de proyectiles y de área en cualquier combinación', () => {
  const world = makeWorld([], { slots: 6 });
  for (const id of WEAPON_IDS) maxOut(world.weapons, id);
  // todas las pasivas al máximo
  for (const def of UPGRADES) while (world.upgrades.levelOf(def.id) < def.levels.length) world.upgrades.apply(def.id);
  for (const evo of EVOLUTIONS) world.evolutions.evolve(evo.id);

  for (const id of WEAPON_IDS) {
    const w = world.weapons.get(id);
    assert.ok(w.cooldownMs >= WEAPONS[id].minCooldownMs, `${id}: recarga ${w.cooldownMs.toFixed(0)} ms`);
    assert.ok(w.count <= (WEAPONS[id].maxCount ?? 1), `${id}: máx. ${WEAPONS[id].maxCount} proyectiles`);
    if (WEAPONS[id].maxRadius) assert.ok(w.radius <= WEAPONS[id].maxRadius + 1e-9, `${id}: radio ${w.radius}`);
  }
  // Peor caso de proyectiles simultáneos < límite del pool
  const worst = world.weapons.get('bow').count + 10 + world.weapons.get('trident').count * 2 + world.weapons.get('disc').count * 2 + world.weapons.get('tnt').count * 2;
  assert.ok(worst < MAX_PLAYER_PROJECTILES, `peor caso ${worst} < ${MAX_PLAYER_PROJECTILES}`);
});

test('Balance: las armas son distintas entre sí y las evoluciones son fuertes pero acotadas', () => {
  const rows = [];
  for (const id of WEAPON_IDS) {
    const world = makeWorld();
    const w = world.weapons.add(id);
    const l1 = nominalDps(w);
    maxOut(world.weapons, id);
    const max = nominalDps(w);
    const evo = EVOLUTIONS.find((e) => e.weapon === id);
    let evoDps = null;
    if (evo) {
      for (let i = 0; i < evo.requires.level; i++) world.upgrades.apply(evo.requires.passive);
      world.evolutions.evolve(evo.id);
      evoDps = nominalDps(w);
    }
    rows.push({ id, l1, max, evoDps });
    assert.ok(l1 >= 8 && l1 <= 32, `${id}: dps nivel 1 = ${l1.toFixed(1)}`);
    assert.ok(max > l1 * 1.4 && max <= l1 * 4.5, `${id}: máx x${(max / l1).toFixed(2)}`);
    if (evoDps) {
      assert.ok(evoDps >= max * 1.25, `${id}: la evolución debe notarse (x${(evoDps / max).toFixed(2)})`);
      assert.ok(evoDps <= max * 3, `${id}: la evolución no debe romper el juego (x${(evoDps / max).toFixed(2)})`);
    }
  }
  const types = new Set(WEAPON_IDS.map((id) => WEAPONS[id].type));
  assert.equal(types.size, 4, 'tipos de ataque distintos');
  console.log('      · DPS nominal (nv.1 → máx → evolución): ' + rows.map((r) => `${r.id} ${r.l1.toFixed(0)}→${r.max.toFixed(0)}${r.evoDps ? '→' + r.evoDps.toFixed(0) : ''}`).join(' · '));
});

/* ============================================================ WeaponSystem ============================================================ */
test('WeaponSystem: añadir, límite de ranuras, duplicados, instantánea y versión', () => {
  const w = makeWorld([], { slots: 2 });
  assert.equal(w.weapons.count, 0);
  const v0 = w.weapons.version;
  w.weapons.add('sword');
  w.weapons.add('bow');
  assert.ok(w.weapons.version > v0);
  assert.equal(w.weapons.canAdd(), false);
  assert.throws(() => w.weapons.add('axe'), /ranuras/);
  assert.throws(() => w.weapons.add('sword'), /Ya tienes/);
  assert.throws(() => w.weapons.add('nope'), /desconocida/);
  assert.deepEqual(w.weapons.ids(), ['sword', 'bow']);
  assert.deepEqual(w.weapons.tags().sort(), ['melee', 'piercing', 'projectile']);
  const snap = w.weapons.snapshot();
  assert.deepEqual(snap.map((s) => [s.id, s.level, s.maxLevel, s.evolved]), [['sword', 1, 5, false], ['bow', 1, 5, false]]);
  const v1 = w.weapons.version;
  w.weapons.levelUp('bow');
  assert.ok(w.weapons.version > v1, 'el HUD se entera de los cambios');
  assert.throws(() => w.weapons.levelUp('axe'), /No tienes/);
});

test('Armas sin enemigos: no fallan ni disparan (todas las armas, evolucionadas incluidas)', () => {
  const world = makeWorld([], { slots: 6 });
  for (const id of WEAPON_IDS) maxOut(world.weapons, id);
  for (const def of UPGRADES) while (world.upgrades.levelOf(def.id) < def.levels.length) world.upgrades.apply(def.id);
  for (const evo of EVOLUTIONS) world.evolutions.evolve(evo.id);
  world.tick(6000);
  assert.equal(world.projectiles.active, 0, 'sin objetivo no se dispara nada');
  assert.equal(world.fx.calls.explosion, undefined);
  world.weapons.cancel();
  world.weapons.destroy();
});

/* ============================================================ Cada arma en acción ============================================================ */
test('Espada: ataca automáticamente al más cercano y golpea a todos los del arco', () => {
  const near = enemyAt(80, 0, { hp: 500 });
  const second = enemyAt(60, 40, { hp: 500 });
  const behind = enemyAt(-80, 0, { hp: 500 });
  const world = makeWorld([near, second, behind]);
  world.weapons.add('sword');
  world.tick(1400);
  assert.ok(near.hits.length >= 1 && second.hits.length >= 1, 'golpea a los del arco');
  assert.equal(behind.hits.length, 0, 'no a los de atrás');
  assert.equal(near.hits[0], WEAPONS.sword.base.damage);
});

test('Espada nivel 5: barrido doble = dos golpes por ataque', () => {
  const e = enemyAt(80, 0, { hp: 5000 });
  const w1 = makeWorld([e]);
  w1.weapons.add('sword');
  w1.tick(900);
  const single = e.hits.length;
  const e2 = enemyAt(80, 0, { hp: 5000 });
  const w2 = makeWorld([e2]);
  maxOut(w2.weapons, 'sword');
  w2.tick(900);
  assert.ok(e2.hits.length >= single * 2, `doble barrido: ${e2.hits.length} golpes vs ${single}`);
});

test('Arco: dispara flechas hacia el enemigo y las flechas le dañan', () => {
  const e = enemyAt(300, 0, { hp: 500 });
  const world = makeWorld([e]);
  world.weapons.add('bow');
  world.tick(2500);
  assert.ok(e.hits.length >= 1);
  assert.equal(e.hits[0], WEAPONS.bow.base.damage);
});

test('Tridente: atraviesa varios enemigos y no repite golpes sobre el mismo', () => {
  const line = [150, 220, 290, 360, 430].map((x) => enemyAt(x, 0, { hp: 500 }));
  const world = makeWorld(line);
  world.weapons.add('trident');
  world.tick(1700); // un solo lanzamiento (el siguiente llega a los 1,85 s)
  const hits = line.map((e) => e.hits.length);
  assert.deepEqual(hits.slice(0, 3), [1, 1, 1], 'atraviesa 3');
  assert.deepEqual(hits.slice(3), [0, 0], 'el cuarto y el quinto ya no');
});

test('Hacha: golpe de área con aturdimiento, lento y pesado', () => {
  const a = enemyAt(100, 0, { hp: 500 });
  const nearA = enemyAt(130, 30, { hp: 500 });
  const far = enemyAt(100, 200, { hp: 500 });
  const world = makeWorld([a, nearA, far]);
  world.weapons.add('axe');
  world.tick(1500);
  assert.ok(a.hits.length === 1 && nearA.hits.length === 1, 'daña en área');
  assert.equal(far.hits.length, 0);
  assert.equal(a.hits[0], WEAPONS.axe.base.damage);
  assert.equal(a.stunned, WEAPONS.axe.base.stunMs, 'aturde');
  assert.ok(WEAPONS.axe.base.damage > WEAPONS.sword.base.damage * 2 && WEAPONS.axe.base.cooldownMs > WEAPONS.sword.base.cooldownMs * 2);
});

test('TNT: tiene tiempo de preparación y explota en área sin dañar a quien está fuera', () => {
  const center = enemyAt(200, 0, { hp: 500 });
  const inside = enemyAt(240, 30, { hp: 500 });
  const outside = enemyAt(200, 260, { hp: 500 });
  const world = makeWorld([center, inside, outside]);
  world.weapons.add('tnt');
  world.tick(1000);
  assert.equal(center.hits.length, 0, 'aún no ha explotado (mecha)');
  assert.ok(world.projectiles.activeOfKind('tnt') >= 1);
  world.tick(1000);
  assert.equal(center.hits.length, 1);
  assert.equal(inside.hits.length, 1, 'afecta a varios a la vez');
  assert.equal(outside.hits.length, 0);
  assert.equal(world.fx.calls.explosion.length, 1);
});

test('Disco: sale, regresa al jugador y golpea a los enemigos del camino', () => {
  const e1 = enemyAt(120, 0, { hp: 5000 });
  const e2 = enemyAt(220, 0, { hp: 5000 });
  const world = makeWorld([e1, e2]);
  world.weapons.add('disc');
  world.tick(600);
  assert.equal(world.projectiles.activeOfKind('disc'), 1, 'en vuelo');
  world.tick(1800); // regresa antes de que toque el siguiente lanzamiento (a los 2,55 s)
  assert.equal(world.projectiles.activeOfKind('disc'), 0, 'el jugador lo recoge');
  assert.deepEqual([e1.hits.length, e2.hits.length], [2, 2], 'ida y vuelta, una vez por pasada');
});

/* ============================================================ PlayerProjectiles ============================================================ */
test('Proyectiles: una flecha sin perforación golpea solo al primero', () => {
  const [a, b] = [enemyAt(100, 0), enemyAt(160, 0)];
  const w = makeWorld([a, b]);
  w.projectiles.fire({ kind: 'arrow', x: 0, y: 0, angle: 0, speed: 420, damage: 10, range: 500, pierce: 0 });
  w.tick(1500);
  assert.deepEqual([a.hits.length, b.hits.length], [1, 0]);
  assert.equal(w.projectiles.active, 0);
});

test('Proyectiles: perforación N atraviesa N enemigos más; cada uno una sola vez', () => {
  const line = [100, 140, 180, 220].map((x) => enemyAt(x, 0, { hp: 500 }));
  const w = makeWorld(line);
  w.projectiles.fire({ kind: 'arrow', x: 0, y: 0, angle: 0, speed: 420, damage: 10, range: 600, pierce: 2 });
  w.tick(2000);
  assert.deepEqual(line.map((e) => e.hits.length), [1, 1, 1, 0]);
});

test('Proyectiles: no atraviesan enemigos aunque vayan muy rápido', () => {
  for (const speed of [900, 2000, 4000]) {
    const e = enemyAt(300, 0, { hp: 500 });
    const w = makeWorld([e]);
    w.projectiles.fire({ kind: 'arrow', x: 0, y: 0, angle: 0, speed, damage: 10, range: 900, pierce: 0 });
    w.tick(1000);
    assert.equal(e.hits.length, 1, `velocidad ${speed}`);
  }
});

test('Proyectiles: caducan al llegar a su alcance y se reciclan con tope', () => {
  const w = makeWorld([]);
  w.projectiles.fire({ kind: 'arrow', x: 0, y: 0, angle: 0, speed: 420, damage: 10, range: 200, pierce: 0 });
  w.tick(700);
  assert.equal(w.projectiles.active, 0);

  const small = new PlayerProjectiles(fakeScene(), { owner: w.player, combat: w.combat, effects: w.fx, max: 3 });
  const shots = [1, 2, 3, 4, 5].map(() => small.fire({ kind: 'arrow', x: -9999, y: -9999, angle: 0, speed: 1, damage: 1, range: 10 }));
  assert.equal(shots.filter(Boolean).length, 3, 'nunca más del máximo');
  assert.equal(small.pool.length, 3);
  small.clear();
  assert.equal(small.active, 0);
  assert.ok(small.fire({ kind: 'arrow', x: 0, y: 0, angle: 0, speed: 1, damage: 1, range: 10 }), 'se reutilizan');
  assert.equal(small.pool.length, 3);
});

test('Disco: vuelve al jugador aunque este se mueva, y la evolución corta mientras toca', () => {
  const w = makeWorld([]);
  w.projectiles.fire({ kind: 'disc', x: 0, y: 0, angle: 0, speed: 330, damage: 10, range: 250 });
  w.tick(900); // ya ha dado la vuelta
  w.player.body.center.x = -150; // el jugador se mueve
  w.tick(2500);
  assert.equal(w.projectiles.activeOfKind('disc'), 0, 'lo recoge en su nueva posición');

  const count = (rehitMs) => {
    const e = enemyAt(250, 0, { hp: 99999 });
    const ww = makeWorld([e]);
    ww.projectiles.fire({ kind: 'disc', x: 0, y: 0, angle: 0, speed: 330, damage: 1, range: 260, size: 2.5, rehitMs });
    ww.tick(3000);
    return e.hits.length;
  };
  assert.ok(count(100) > count(0), `con rehit golpea más (${count(100)} vs ${count(0)})`);
});

test('TNT: respeta el límite de enemigos afectados por explosión', () => {
  const crowd = Array.from({ length: 60 }, (_, i) => enemyAt(200 + (i % 6), (i % 7) * 2, { hp: 500 }));
  const w = makeWorld(crowd);
  w.projectiles.fire({ kind: 'tnt', x: 0, y: 0, tx: 200, ty: 0, throwMs: 300, fuseMs: 500, radius: 160, damage: 40, knockback: 100 });
  w.tick(1200);
  const hit = crowd.filter((e) => e.hits.length).length;
  assert.equal(hit, 30, 'máximo 30 enemigos por explosión');
});

/* ============================================================ Efectos al golpear ============================================================ */
test('Fuego: golpear con burnDps prende al enemigo; el daño por fuego no genera más efectos', () => {
  const e = enemyAt(50, 0);
  const w = makeWorld([e]);
  w.combat.damageEnemy(e, 5, 0, 0, { burnDps: 6, burnMs: 2500 });
  assert.deepEqual(e.burn, { dps: 6, ms: 2500 });
  const o = enemyAt(60, 0);
  const w2 = makeWorld([o]);
  w2.combat.damageEnemy(o, 5, 0, 0, { dot: true, burnDps: 6, chainChance: 1 });
  assert.equal(o.burn, null);
  assert.equal(o.flashes[0], false, 'sin destello blanco');
  assert.ok(w2.fx.calls.dotHit && !w2.fx.calls.enemyHit);
  assert.equal(w2.fx.calls.lightning, undefined);
});

test('Burn: refresca, conserva la mayor intensidad, aplica daño por ticks y termina', () => {
  const b = new Burn(500);
  assert.equal(b.tick(100), 0);
  b.ignite(6, 2000);
  b.ignite(4, 1000);
  assert.equal(b.dps, 6);
  assert.equal(b.left, 2000);
  let total = 0;
  for (let t = 0; t < 2600; t += 50) total += b.tick(50);
  assert.ok(Math.abs(total - 12) < 1e-9, `6/s durante 2 s = 12 (obtuvo ${total})`);
  assert.equal(b.active, false);
  b.ignite(0, 1000);
  assert.equal(b.active, false);
});

test('Rayos: saltan a los enemigos cercanos con probabilidad, sin encadenarse sin fin', () => {
  const list = () => [enemyAt(50, 0), enemyAt(100, 0), enemyAt(130, 0), enemyAt(900, 0)];
  let es = list();
  let w = makeWorld(es, { rng: () => 0 });
  w.combat.damageEnemy(es[0], 10, 0, 0, { chainChance: 1, chainTargets: 2, chainDamageMult: 0.6 });
  assert.equal(es[1].hits[0], 6);
  assert.equal(es[2].hits[0], 6);
  assert.equal(es[3].hits.length, 0, 'el lejano no');
  assert.equal(es[1].hits.length, 1, 'sin rayos en cadena infinitos');
  assert.equal(w.fx.calls.lightning.length, 2);

  es = list();
  w = makeWorld(es, { rng: () => 0.9 });
  w.combat.damageEnemy(es[0], 10, 0, 0, { chainChance: 0.5 });
  assert.equal(es[1].hits.length, 0, 'sin suerte no hay rayo');
  es = list();
  w = makeWorld(es, { rng: () => 0.1 });
  w.combat.damageEnemy(es[0], 10, 0, 0, { chainChance: 0.5 });
  assert.equal(es[1].hits.length, 1);
});

test('CombatSystem: aturdimiento, bajas por fuego y límite en daño de área', () => {
  const e = enemyAt(50, 0, { hp: 5 });
  const w = makeWorld([e]);
  w.combat.damageEnemy(e, 1, 0, 0, { stunMs: 350 });
  assert.equal(e.stunned, 350);
  w.combat.damageEnemy(e, 10, 0, 0, { dot: true });
  assert.equal(w.bus.count('enemy-killed'), 1, 'morir quemado cuenta como baja (experiencia)');
  assert.equal(w.bus.count('enemy-removed'), 1);

  const crowd = Array.from({ length: 50 }, () => enemyAt(10, 10));
  const w2 = makeWorld(crowd);
  assert.equal(w2.combat.damageInRadius(0, 0, 100, 5, 50, null, 12), 12);
  assert.equal(w2.combat.damageInRadius(0, 0, 100, 5, 50, null), 30, 'por defecto máx. 30');
});

/* ============================================================ Menú de mejoras ============================================================ */
test('Menú: las opciones de arma son siempre aplicables (ranuras, máximo, duplicados)', () => {
  const w = makeWorld([], { slots: 2 });
  w.weapons.add('sword');
  let offers = w.upgrades.weaponOffers().map((o) => o.id);
  assert.ok(offers.includes('weapon:bow') && offers.includes('weaponLevel:sword'));
  assert.ok(!offers.includes('weapon:sword'), 'no se ofrece lo que ya se tiene');
  w.weapons.add('bow');
  offers = w.upgrades.weaponOffers().map((o) => o.id);
  assert.ok(!offers.some((id) => id.startsWith('weapon:')), 'sin ranuras no hay armas nuevas');
  assert.ok(offers.includes('weaponLevel:bow'));
  maxOut(w.weapons, 'sword');
  assert.ok(!w.upgrades.weaponOffers().some((o) => o.id === 'weaponLevel:sword'), 'las armas al máximo no se mejoran');
});

test('Menú: las evoluciones disponibles se ofrecen siempre y solo si se cumplen las condiciones', () => {
  for (const evo of EVOLUTIONS) {
    const w = makeWorld([], { rng: mulberry32(3) });
    const weapon = w.weapons.add(evo.weapon);
    const ctx = { playerLevel: 9 };
    const offered = () => w.upgrades.rollChoices(3, ctx).some((c) => c.id === `evolution:${evo.id}`);
    assert.equal(offered(), false, `${evo.id}: arma sin subir`);
    while (weapon.levelUp());
    assert.equal(offered(), false, `${evo.id}: falta la pasiva`);
    for (let i = 0; i < evo.requires.level - 1; i++) w.upgrades.apply(evo.requires.passive);
    if (evo.requires.level > 1) assert.equal(offered(), false, `${evo.id}: pasiva a medias`);
    w.upgrades.apply(evo.requires.passive);
    for (let seed = 1; seed <= 25; seed++) {
      const up = new UpgradeSystem(w.stats, { rng: mulberry32(seed) });
      up.levels = w.upgrades.levels;
      up.attach({ weapons: w.weapons, evolutions: w.evolutions });
      assert.equal(up.rollChoices(3, ctx)[0].id, `evolution:${evo.id}`, `${evo.id}: siempre primera (semilla ${seed})`);
    }
    w.upgrades.apply(`evolution:${evo.id}`);
    assert.equal(offered(), false, `${evo.id}: ya evolucionada`);
  }
});

test('Menú: aplicar arma / nivel / evolución actualiza el sistema y devuelve datos claros', () => {
  const w = makeWorld();
  w.weapons.add('sword');
  const gain = w.upgrades.apply('weapon:bow');
  assert.equal(gain.kind, 'weapon');
  assert.equal(gain.def.name, 'Arco');
  assert.ok(w.weapons.has('bow'));
  const up = w.upgrades.apply('weaponLevel:bow');
  assert.deepEqual([up.kind, up.level], ['weaponLevel', 2]);
  assert.throws(() => w.upgrades.apply('weapon:bow'), /Ya tienes/);
  maxOut(w.weapons, 'sword');
  assert.throws(() => w.upgrades.apply('weaponLevel:sword'), /máximo/);
  assert.throws(() => w.upgrades.apply('evolution:sword_fire'), /no está disponible/);
  w.upgrades.apply('fire');
  const evo = w.upgrades.apply('evolution:sword_fire');
  assert.equal(evo.kind, 'evolution');
  assert.equal(w.weapons.get('sword').name, 'Espada de fuego');
});

test('Menú: las tarjetas muestran con claridad qué arma / mejora se obtiene', () => {
  const w = makeWorld();
  w.weapons.add('sword');
  const fresh = w.upgrades.describe(w.upgrades.weaponOffers().find((o) => o.id === 'weapon:bow'));
  assert.equal(fresh.kindLabel, '¡ARMA NUEVA!');
  assert.equal(fresh.name, 'Arco');
  assert.equal(fresh.icon, 'icon_w_bow');
  assert.equal(fresh.type, 'weapon');
  assert.equal(fresh.maxLevel, 5);
  assert.ok(fresh.effectLines.some((l) => l.startsWith('Daño')));

  const lvl = w.upgrades.describe(w.upgrades.weaponOffers().find((o) => o.id === 'weaponLevel:sword'));
  assert.equal(lvl.level, 2);
  assert.equal(lvl.effectLines[0], 'Mayor daño');
  assert.ok(lvl.effectLines.includes('+25% Daño'));
  assert.equal(lvl.kindLabel, null);

  maxOut(w.weapons, 'sword');
  w.upgrades.apply('fire');
  const evo = w.upgrades.describe(w.upgrades.evolutionOffers()[0]);
  assert.equal(evo.kindLabel, '¡EVOLUCIÓN!');
  assert.equal(evo.type, 'evolution');
  assert.equal(evo.name, 'Espada de fuego');
  assert.equal(evo.effectLines.length, 3);
});

test('Menú (propiedad): en partidas simuladas todas las opciones ofrecidas se pueden aplicar y los textos caben', () => {
  const stats = { maxName: 0 };
  for (let seed = 1; seed <= 60; seed++) {
    const rng = mulberry32(seed * 7919);
    const w = makeWorld([], { rng });
    w.weapons.add('sword');
    for (let level = 2; level <= 45; level++) {
      const ctx = { playerLevel: level };
      const choices = w.upgrades.rollChoices(3, ctx);
      assert.ok(choices.length >= 1 && choices.length <= 3);
      assert.equal(new Set(choices.map((c) => c.id)).size, choices.length, 'opciones distintas');

      for (const c of choices) {
        const v = w.upgrades.describe(c);
        assert.ok(v.name && v.icon && v.description !== undefined && SPRITES[v.icon], `tarjeta incompleta: ${c.id}`);
        assert.ok(v.name.length * (v.name.length > 17 ? 9 : 11) <= 215, `nombre largo: ${v.name}`);
        assert.ok(v.description.length <= 72, `descripción larga: ${c.id}`);
        assert.ok(v.effectLines.length <= 3 && v.totalLines.length <= 2);
        v.effectLines.forEach((l) => assert.ok(l.length <= 22, `"${l}" (${c.id})`));
        v.totalLines.forEach((l) => assert.ok(l.length <= 24, `"${l}" (${c.id})`));
        if (v.kindLabel) assert.ok(v.kindLabel.length <= 16);
        stats.maxName = Math.max(stats.maxName, v.name.length);
      }
      const pick = choices[Math.floor(rng() * choices.length)];
      assert.doesNotThrow(() => w.upgrades.apply(pick.id), `aplicar ${pick.id}`);

      assert.ok(w.weapons.count <= WEAPON_SLOTS, 'nunca más ranuras que el límite');
      for (const wp of w.weapons.list()) assert.ok(wp.level >= 1 && wp.level <= wp.maxLevel);
      assert.ok(w.evolutions.unlocked.length <= w.weapons.count);
    }
  }
});

/* ============================================================ Evoluciones ============================================================ */
function evolved(evoId) {
  const evo = EVOLUTIONS.find((e) => e.id === evoId);
  const world = makeWorld();
  const weapon = maxOut(world.weapons, evo.weapon);
  for (let i = 0; i < evo.requires.level; i++) world.upgrades.apply(evo.requires.passive);
  const before = { dps: nominalDps(weapon), damage: weapon.damage, range: weapon.range, count: weapon.count, radius: weapon.radius };
  world.evolutions.evolve(evoId);
  return { world, weapon, before, evo };
}

test('Evolución: Espada de fuego → más daño y alcance, prende fuego, cambia su visual', () => {
  const { weapon, before } = evolved('sword_fire');
  assert.equal(weapon.name, 'Espada de fuego');
  assert.ok(weapon.damage >= before.damage + 0.39 * WEAPONS.sword.base.damage, '+40% de daño sobre la base');
  assert.ok(weapon.range >= before.range + 0.24 * WEAPONS.sword.base.range, '+25% de alcance sobre la base');
  assert.ok(weapon.hitOpts().burnDps >= 8);
  assert.equal(weapon.fire, true);
  assert.ok(weapon.arcRad > (WEAPONS.sword.base.arcDeg * Math.PI) / 180, 'arco más amplio');
});

test('Evolución: Espada de fuego deja enemigos ardiendo de verdad (de punta a punta)', () => {
  const e = enemyAt(80, 0, { hp: 5000 });
  const { world } = evolved('sword_fire');
  world.enemies.push(e);
  world.tick(1500);
  assert.ok(e.hits.length >= 1);
  assert.ok(e.burn && e.burn.dps >= 8, 'el enemigo quedó prendido');
  assert.ok(world.fx.calls.weaponTrail, 'estela de llamas');
});

test('Evolución: Arco multishot → +2 flechas por salva y un anillo cada 4 salvas', () => {
  const { world, weapon, before } = evolved('bow_multishot');
  assert.equal(before.count, 4, '3 del arma al máximo + 1 de Multidisparo (requisito de la evolución)');
  assert.equal(weapon.count, 6);
  const fired = [];
  world.weapons.ctx.projectiles = { fire: (s) => fired.push(s), activeOfKind: () => 0 };
  const target = enemyAt(200, 0);
  const salvas = [];
  for (let i = 0; i < 4; i++) {
    fired.length = 0;
    weapon.attack(target);
    salvas.push(fired.length);
  }
  assert.deepEqual(salvas, [6, 6, 6, 6 + 10], 'cada 4ª salva añade un anillo de 10');
});

test('Evolución: Tridente de tormenta → 2 tridentes y rayos siempre', () => {
  const { weapon, world } = evolved('trident_storm');
  assert.equal(weapon.count, 2);
  assert.equal(weapon.hitOpts().chainChance, 1);
  assert.ok(weapon.hitOpts().chainTargets >= 4);

  const es = [enemyAt(150, 0, { hp: 9999 }), enemyAt(200, 40, { hp: 9999 }), enemyAt(220, -40, { hp: 9999 })];
  es.forEach((e) => world.enemies.push(e));
  world.tick(1500);
  assert.ok(world.fx.calls.lightning && world.fx.calls.lightning.length >= 1, 'cae algún rayo');
});

test('Evolución: Disco perforador → más discos, más grande y corta sin parar', () => {
  const { weapon, before } = evolved('disc_piercing');
  assert.equal(weapon.count, before.count + 1);
  assert.ok(weapon.size >= 1.6);
  assert.equal(weapon.flag('rehit'), true);
  assert.ok(weapon.range > before.range * 1.2);
});

test('Evolución: Hacha devastadora → segunda onda sísmica mucho mayor', () => {
  const { weapon, world, before } = evolved('axe_devastating');
  assert.ok(weapon.radius > before.radius * 1.3);
  assert.ok(weapon.radius <= WEAPONS.axe.maxRadius);
  const e = enemyAt(100, 0, { hp: 99999 });
  const wide = enemyAt(100, 150, { hp: 99999 }); // solo lo alcanza la segunda onda
  world.enemies.push(e, wide);
  world.tick(2000);
  assert.ok(e.hits.length >= 2, 'recibe las dos ondas');
  assert.ok(wide.hits.length >= 1, 'la segunda onda llega más lejos');
  assert.ok(world.fx.calls.shockwave.length >= 2);
});

test('Evolución: todas las evoluciones aumentan notablemente el poder, son únicas y se registran', () => {
  const world = makeWorld([], { slots: 6 });
  for (const evo of EVOLUTIONS) {
    const w = maxOut(world.weapons, evo.weapon);
    for (let i = 0; i < evo.requires.level; i++) world.upgrades.apply(evo.requires.passive);
    const before = nominalDps(w);
    assert.equal(world.evolutions.isEligible(evo), true, evo.id);
    world.evolutions.evolve(evo.id);
    assert.ok(nominalDps(w) >= before * 1.25, `${evo.id}: x${(nominalDps(w) / before).toFixed(2)}`);
    assert.equal(w.evolved, true);
    assert.equal(w.evolve(evo), false, 'no se evoluciona dos veces');
    assert.throws(() => world.evolutions.evolve(evo.id), /no está disponible/);
  }
  assert.equal(world.evolutions.unlocked.length, EVOLUTIONS.length);
  assert.throws(() => world.evolutions.evolve('nope'), /desconocida/);
});

/* ============================================================ Inventario y resto de sistemas ============================================================ */
test('Inventario: refleja armas, pasivas y evoluciones al instante', () => {
  const w = makeWorld();
  w.weapons.add('sword');
  let inv = buildInventory(w);
  assert.equal(inv.slots, WEAPON_SLOTS);
  assert.deepEqual(inv.weapons.map((x) => x.name), ['Espada de hierro']);
  assert.deepEqual([inv.passives.length, inv.evolutions.length], [0, 0]);

  w.upgrades.apply('weapon:bow');
  w.upgrades.apply('damage');
  w.upgrades.apply('damage');
  w.upgrades.apply('fire');
  maxOut(w.weapons, 'sword');
  w.upgrades.apply('evolution:sword_fire');
  inv = buildInventory(w);
  assert.equal(inv.weapons.length, 2, 'cantidad de armas equipadas');
  assert.equal(inv.weapons[0].evolved, true);
  assert.equal(inv.weapons[0].name, 'Espada de fuego');
  assert.deepEqual(inv.passives.map((p) => [p.id, p.level]), [['damage', 2], ['fire', 1]]);
  assert.ok(inv.passives.every((p) => SPRITES[p.icon] && p.maxLevel >= p.level));
  assert.deepEqual(inv.evolutions.map((e) => e.id), ['sword_fire']);
});

test('Fortuna: probabilidad de orbes de experiencia triples', () => {
  const make = (rng) => {
    const stats = new PlayerStats();
    const progression = new Progression();
    const xp = new ExperienceSystem(fakeScene(), { player: { body: { center: { x: 0, y: 0 } } }, progression, stats, effects: makeFx(), bus: makeBus(), rng });
    return { xp, stats };
  };
  const enemy = { body: { center: { x: 5, y: 5 } }, xpValue: 10 };

  const none = make(() => 0);
  none.xp.onEnemyKilled(enemy);
  assert.equal(none.xp.orbs[0].value, 10, 'sin Fortuna nunca');

  const lucky = make(() => 0);
  lucky.stats.add('fortune', 0.25);
  lucky.xp.onEnemyKilled(enemy);
  assert.equal(lucky.xp.orbs[0].value, 30, 'con suerte: x3');

  const unlucky = make(() => 0.99);
  unlucky.stats.add('fortune', 0.25);
  unlucky.xp.onEnemyKilled(enemy);
  assert.equal(unlucky.xp.orbs[0].value, 10);

  let triples = 0;
  const r = mulberry32(5);
  for (let i = 0; i < 4000; i++) {
    const s = make(r);
    s.stats.add('fortune', 0.25);
    s.xp.onEnemyKilled(enemy);
    if (s.xp.orbs[0].value === 30) triples++;
  }
  assert.ok(Math.abs(triples / 4000 - 0.25) < 0.03, `frecuencia ${(triples / 4000).toFixed(3)}`);
  assert.ok(XP.maxOrbs > 0);
});

done();
