// Pruebas de dimensiones, jefes, temporizador, transiciones y recompensas (v0.5.0): `npm test`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRunner, makeBus, fakeScene, fakeImage } from './helpers.js';
import { mulberry32, distSq } from '../src/game/utils/math.js';
import { SPRITES } from '../src/game/utils/spriteData.js';
import { generateTextures } from '../src/game/utils/TextureFactory.js';
import { ENEMIES } from '../src/game/data/enemies.js';
import { DIFFICULTY, TYPE_CAPS, WAVES } from '../src/game/data/waves.js';
import { BOSSES, RELICS, BOSS_INTERVAL_MS, BOSS_ALERT_MS } from '../src/game/data/bosses.js';
import { DIMENSIONS, DIMENSION_ORDER } from '../src/game/data/dimensions.js';
import { STAT_INFO, formatEffect } from '../src/game/data/upgrades.js';
import { difficultyFor } from '../src/game/systems/Difficulty.js';
import WaveSystem, { planWave } from '../src/game/systems/WaveSystem.js';
import { generateLayout } from '../src/game/systems/WorldLayout.js';
import { findSpawnPosition } from '../src/game/systems/EnemySpawner.js';
import BossController, { MAX_VOLLEY } from '../src/game/ai/bossController.js';
import { MeleeBrain, HopBrain, EndermanBrain, SkeletonBrain } from '../src/game/ai/brains.js';
import BossSystem, { BossTimer } from '../src/game/systems/BossSystem.js';
import DimensionSystem from '../src/game/systems/DimensionSystem.js';
import TransitionSystem from '../src/game/systems/TransitionSystem.js';
import RewardSystem from '../src/game/systems/RewardSystem.js';
import HazardSystem from '../src/game/systems/HazardSystem.js';
import TelegraphSystem from '../src/game/systems/TelegraphSystem.js';
import ProjectileSystem from '../src/game/systems/ProjectileSystem.js';
import UpgradeSystem from '../src/game/systems/UpgradeSystem.js';
import WeaponSystem from '../src/game/systems/WeaponSystem.js';
import EvolutionSystem from '../src/game/systems/EvolutionSystem.js';
import PlayerStats from '../src/game/components/PlayerStats.js';
import Progression from '../src/game/components/Progression.js';
import { WEAPON_CLASSES } from '../src/game/weapons/index.js';
import { Music, MOODS, MUSIC_LEVEL } from '../src/game/utils/Music.js';
import { Sfx } from '../src/game/utils/Sfx.js';
import { Settings } from '../src/game/utils/Settings.js';
import { WORLD, PLAYER } from '../src/game/config.js';

const { test, done } = createRunner('jefes y dimensiones');
const BOSS_IDS = Object.keys(BOSSES);
const noopFx = () => new Proxy({}, { get: () => () => {} });

/* ============================================================ Datos ============================================================ */
test('Intervalo de jefes: 5 minutos por defecto, central y configurable', () => {
  assert.equal(BOSS_INTERVAL_MS, 5 * 60 * 1000);
  for (const id of DIMENSION_ORDER) assert.equal(DIMENSIONS[id].bossAfterMs, BOSS_INTERVAL_MS, `${id} usa el intervalo central`);
});

test('Dimensiones: orden Overworld → Nether → End, cada una con su jefe y su mapa', () => {
  assert.deepEqual(DIMENSION_ORDER, ['overworld', 'nether', 'end']);
  assert.deepEqual(DIMENSION_ORDER.map((d) => DIMENSIONS[d].boss), ['warden', 'wither', 'ender_dragon']);
  for (const id of DIMENSION_ORDER) {
    const d = DIMENSIONS[id];
    assert.equal(d.id, id);
    assert.ok(BOSSES[d.boss], `${id}: jefe ${d.boss}`);
    assert.equal(BOSSES[d.boss].dimension, id);
    for (const k of ['name', 'world', 'spawnTable', 'ambient', 'music']) assert.ok(d[k], `${id} sin ${k}`);
    assert.ok(['overworld', 'nether', 'end'].includes(d.music));
    if (id !== 'overworld') assert.ok(d.transition?.message && d.transition.color !== undefined && d.transition.portal !== undefined, `${id}: transición`);
  }
  assert.equal(DIMENSIONS.nether.transition.message, 'Entrando al Nether');
  assert.equal(DIMENSIONS.end.transition.message, 'Entrando al End');
  assert.ok(DIMENSIONS.end.world.void && DIMENSIONS.end.world.width < DIMENSIONS.overworld.world.width, 'el End es una isla más pequeña');
});

test('Dimensiones: los enemigos de cada una son los previstos y existen', () => {
  const types = (id) => new Set(DIMENSIONS[id].spawnTable.flatMap((r) => Object.keys(r.weights)));
  assert.deepEqual([...types('overworld')].sort(), ['creeper', 'skeleton', 'spider', 'zombie']);
  assert.deepEqual([...types('nether')].sort(), ['blaze', 'ghast', 'magma_cube', 'piglin']);
  assert.deepEqual([...types('end')].sort(), ['enderman', 'shulker']);
  for (const id of DIMENSION_ORDER) for (const t of types(id)) {
    assert.ok(ENEMIES[t], t);
    assert.ok(TYPE_CAPS[t] > 0, `${t} sin tope`);
  }
  for (const t of Object.keys(ENEMIES)) assert.ok(TYPE_CAPS[t] > 0, `${t}: tope`);
  const xp = (t) => ENEMIES[t].xp;
  assert.ok(xp('piglin') > xp('zombie') && xp('enderman') > xp('piglin'), 'las dimensiones avanzadas dan más experiencia');
});

test('Texturas: todo lo que usan las dimensiones, enemigos, jefes y proyectiles se genera', () => {
  const keys = new Set();
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}) });
  generateTextures({ textures: { exists: (k) => keys.has(k), createCanvas: (k) => { keys.add(k); return { getContext: () => ctx, refresh() {} }; } } });

  const need = new Set(['blast_zone', 'blast_ring', 'spawn_ring', 'telegraph_line', 'island_chunk', 'px_white', 'px_portal', 'px_ember', 'px_smoke', 'arrow']);
  for (const d of Object.values(DIMENSIONS)) {
    need.add(d.world.groundTexture);
    for (const list of Object.values(d.world.art ?? {})) list.forEach((k) => need.add(k));
    if (d.ambient.particles) need.add(d.ambient.particles.texture);
  }
  for (const e of Object.values(ENEMIES)) {
    e.frames.forEach((f) => need.add(f));
    if (e.projectile) need.add(e.projectile.texture ?? 'arrow'); // el esqueleto usa la flecha por defecto
  }
  for (const b of Object.values(BOSSES)) {
    b.frames.forEach((f) => need.add(f));
    for (const a of Object.values(b.attacks)) if (a.texture) need.add(a.texture);
  }
  const missing = [...need].filter((k) => !keys.has(k));
  assert.deepEqual(missing, [], `texturas sin generar: ${missing.join(', ')}`);
});

test('Jefes: datos completos, sprites grandes y fases coherentes', () => {
  for (const [id, b] of Object.entries(BOSSES)) {
    assert.equal(b.id, id);
    for (const k of ['name', 'frames', 'walkAnim', 'maxHealth', 'speed', 'contactDamage', 'hitRadius', 'hitCenterY', 'entranceMs', 'deathMs', 'moveMode', 'attacks', 'phases', 'barColor']) {
      assert.ok(b[k] !== undefined, `${id} sin ${k}`);
    }
    assert.equal(b.frames.length, 2);
    const sprite = SPRITES[b.frames[0]];
    assert.ok(sprite && SPRITES[b.frames[1]]);
    const [w, h] = [sprite.rows[0].length * sprite.scale, sprite.rows.length * sprite.scale];
    assert.ok(w >= 90 && h >= 70, `${id}: tamaño considerablemente mayor que un enemigo normal (${w}x${h})`);
    assert.ok(b.hitCenterY + b.hitRadius <= h && b.hitCenterY - b.hitRadius >= 0, `${id}: hitbox dentro del sprite`);
    assert.ok(b.hitRadius >= 30, 'hitbox grande');
    assert.ok(['chase', 'orbit', 'fly'].includes(b.moveMode));
    assert.ok(b.phases.length >= 3, `${id}: al menos 3 fases`);
    assert.equal(b.phases[0].from, 1);
    b.phases.forEach((p, i) => {
      if (i > 0) assert.ok(p.from < b.phases[i - 1].from, `${id}: umbrales decrecientes`);
      assert.ok(p.pattern.length >= 2 && p.restMs > 0 && p.speedMult >= 1);
      for (const a of p.pattern) assert.ok(a === 'rest' || b.attacks[a], `${id}: ataque ${a} no definido`);
    });
    for (let i = 1; i < b.phases.length; i++) assert.ok(b.phases[i].speedMult >= b.phases[i - 1].speedMult, 'más agresivo al bajar la vida');
  }
  assert.ok(BOSSES.wither.maxHealth > BOSSES.warden.maxHealth && BOSSES.ender_dragon.maxHealth > BOSSES.wither.maxHealth, 'cada jefe es más duro que el anterior');
  assert.equal(BOSSES.ender_dragon.rewards, null);
  assert.deepEqual(BOSSES.ender_dragon.phases.map((p) => p.id), ['flight', 'dive', 'final'], 'vuelo → ataque directo → especial');
});

test('Jefes: todo ataque fuerte avisa con tiempo y los volúmenes de proyectiles están acotados', () => {
  for (const b of Object.values(BOSSES)) {
    for (const [id, a] of Object.entries(b.attacks)) {
      assert.ok(['slam', 'charge', 'volley', 'barrage'].includes(a.kind), `${b.id}.${id}`);
      assert.ok(a.windupMs >= 800, `${b.id}.${id}: aviso de ${a.windupMs} ms`);
      assert.ok(a.damage > 0 && a.recoverMs > 0);
      if (a.kind === 'slam') assert.ok(a.radius > 0);
      if (a.kind === 'charge') assert.ok(a.speed > 0 && a.durationMs > 0 && a.width >= 2 * (b.hitRadius + PLAYER.hitRadius), `${b.id}.${id}: el aviso cubre la zona real`);
      if (a.kind === 'volley') {
        assert.ok(a.count <= MAX_VOLLEY, `${b.id}.${id}: ${a.count} proyectiles`);
        assert.ok(SPRITES[a.texture], a.texture);
        assert.ok(a.range > 0 && a.speed > 0);
      }
      if (a.kind === 'barrage') assert.ok(a.count <= 8 && a.stagger >= 200 && a.spread > 0);
    }
  }
  // Todas las salvas juntas caben de sobra en el pool de proyectiles enemigos (60)
  const worst = Math.max(...Object.values(BOSSES).flatMap((b) => Object.values(b.attacks).filter((a) => a.kind === 'volley').map((a) => a.count)));
  assert.ok(worst * 3 < 60);
});

/* ============================================================ BossTimer / BossSystem ============================================================ */
function makeBosses({ spawn, alertMs = 1000, override = null, dim = DIMENSIONS.overworld } = {}) {
  const bus = makeBus();
  const spawned = [];
  const sys = new BossSystem({
    bus, alertMs, intervalOverrideMs: override,
    spawn: spawn ?? ((id) => { const boss = { id }; spawned.push(id); return boss; }),
  });
  sys.setDimension(dim);
  const run = (ms, step = 100) => { for (let t = 0; t < ms; t += step) sys.update(step); };
  return { sys, bus, spawned, run };
}

test('BossTimer: avanza solo con update, avisa una sola vez y se puede reiniciar', () => {
  const t = new BossTimer(1000);
  for (let i = 0; i < 50; i++) assert.equal(t.update(0), false, 'sin tiempo (pausa) no avanza');
  assert.equal(t.remainingMs, 1000);
  assert.equal(t.update(600), false);
  assert.equal(t.update(600), true);
  assert.equal(t.update(600), false, 'solo una vez');
  assert.equal(t.remainingMs, 0);
  t.reset(500);
  assert.equal(t.remainingMs, 500);
  assert.equal(t.update(500), true);
});

test('BossSystem: el jefe aparece exactamente a los 5 minutos, tras un aviso', () => {
  const b = makeBosses();
  assert.equal(b.sys.state, 'idle');
  assert.equal(b.sys.timeLeftMs, BOSS_INTERVAL_MS);
  b.run(BOSS_INTERVAL_MS - 200);
  assert.equal(b.bus.count('boss-alert'), 0);
  assert.ok(b.sys.timeLeftMs > 0 && b.sys.timeLeftMs <= 200 + 1);
  b.run(300);
  assert.equal(b.sys.state, 'alert');
  assert.equal(b.bus.count('boss-alert'), 1);
  assert.deepEqual(b.bus.log.find((e) => e[0] === 'boss-alert')[1], { bossId: 'warden', name: 'Warden', dimensionId: 'overworld' });
  assert.deepEqual(b.spawned, [], 'aún no ha aparecido: hay un aviso antes');
  b.run(1200);
  assert.equal(b.sys.state, 'fight');
  assert.deepEqual(b.spawned, ['warden']);
  assert.equal(b.bus.count('boss-spawned'), 1);
});

test('BossSystem: nunca hay dos jefes y el contador se detiene mientras hay uno activo', () => {
  const b = makeBosses({ alertMs: 500 });
  b.run(BOSS_INTERVAL_MS + 2000);
  assert.equal(b.sys.active, true);
  assert.equal(b.sys.timeLeftMs, 0);
  b.run(15 * 60 * 1000); // muchísimo tiempo con el jefe vivo
  assert.deepEqual(b.spawned, ['warden'], 'un solo jefe');
  assert.equal(b.bus.count('boss-alert'), 1);
  assert.equal(b.sys.timer.due, true);
});

test('BossSystem: si no hay hueco reintenta sin duplicar; al morir queda derrotado', () => {
  let ok = false;
  const spawned = [];
  const b = makeBosses({ alertMs: 500, spawn: (id) => (ok ? (spawned.push(id), { id }) : null) });
  b.run(BOSS_INTERVAL_MS + 3000);
  assert.deepEqual(spawned, []);
  assert.equal(b.sys.state, 'alert');
  ok = true;
  b.run(1500);
  assert.deepEqual(spawned, ['warden']);
  assert.equal(b.bus.count('boss-spawned'), 1);

  b.bus.emit('boss-died', {});
  assert.equal(b.sys.state, 'defeated');
  assert.equal(b.bus.count('boss-defeated'), 1);
  b.bus.emit('boss-died', {});
  assert.equal(b.bus.count('boss-defeated'), 1, 'no se duplica');
  b.run(BOSS_INTERVAL_MS * 2);
  assert.deepEqual(spawned, ['warden'], 'derrotado: no vuelve a aparecer');
});

test('BossSystem: el intervalo es configurable y el temporizador se reinicia al cambiar de dimensión', () => {
  const b = makeBosses({ override: 10 * 60 * 1000 });
  b.run(5 * 60 * 1000 + 5000);
  assert.equal(b.bus.count('boss-alert'), 0, 'con 10 min no aparece a los 5');
  b.run(5 * 60 * 1000);
  assert.equal(b.bus.count('boss-alert'), 1);

  const c = makeBosses({ alertMs: 100 });
  c.run(200000);
  const before = c.sys.timeLeftMs;
  c.sys.setDimension(DIMENSIONS.nether);
  assert.equal(c.sys.bossId, 'wither');
  assert.equal(c.sys.state, 'idle');
  assert.equal(c.sys.timeLeftMs, BOSS_INTERVAL_MS);
  assert.ok(before < BOSS_INTERVAL_MS);
  const custom = { id: 'x', boss: 'wither', bossAfterMs: 120000 };
  c.sys.setDimension(custom);
  assert.equal(c.sys.timeLeftMs, 120000, 'cada dimensión puede tener su propio plazo');
  c.sys.setDimension({ id: 'sin-jefe', boss: null });
  assert.equal(c.sys.state, 'none');
  c.run(BOSS_INTERVAL_MS * 3);
  assert.equal(c.bus.count('boss-alert'), 0);
});

/* ============================================================ DimensionSystem / Transition ============================================================ */
test('DimensionSystem: progresión, tiempo por dimensión y evento de entrada', () => {
  const bus = makeBus();
  const d = new DimensionSystem({ bus });
  assert.equal(d.current, 'overworld');
  assert.equal(d.next, 'nether');
  assert.equal(d.isLast, false);
  d.update(5000);
  assert.equal(d.elapsedSec, 5);
  d.enter('nether');
  assert.equal(d.elapsedMs, 0, 'el tiempo de la dimensión se reinicia');
  assert.equal(d.index, 1);
  assert.deepEqual([bus.log[0][0], bus.log[0][1].id, bus.log[0][1].previous], ['dimension-enter', 'nether', 'overworld']);
  d.enter('end');
  assert.equal(d.next, null);
  assert.equal(d.isLast, true);
  assert.throws(() => d.enter('nope'), /desconocida/);
});

test('DimensionSystem es independiente de los jefes (no importa nada de ellos)', () => {
  const src = fs.readFileSync(new URL('../src/game/systems/DimensionSystem.js', import.meta.url), 'utf8');
  assert.ok(!/boss/i.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'sin referencias a jefes en el código');
});

test('TransitionSystem: fundido → cambio UNA vez → fundido, sin duplicados', () => {
  const t = new TransitionSystem({ outMs: 1000, holdMs: 500, inMs: 800 });
  const calls = { swap: 0, done: 0 };
  assert.equal(t.start({ onSwap: () => calls.swap++, onDone: () => calls.done++ }), true);
  assert.equal(t.start({ onSwap: () => calls.swap++ }), false, 'no se puede iniciar otra');
  const alphas = [];
  for (let i = 0; i < 400; i++) {
    t.update(16);
    alphas.push(t.alpha);
    if (t.state === 'hold') assert.equal(calls.swap, 1, 'el cambio ocurre con la pantalla tapada');
  }
  assert.equal(calls.swap, 1);
  assert.equal(calls.done, 1);
  assert.equal(t.active, false);
  assert.equal(t.alpha, 0);
  assert.ok(Math.max(...alphas) === 1, 'llega a tapar toda la pantalla');
  const peak = alphas.indexOf(1);
  assert.ok(alphas.slice(0, peak).every((a, i, arr) => i === 0 || a >= arr[i - 1]), 'oscurece progresivamente');
  assert.equal(t.start({}), true, 'se puede volver a usar');
});

/* ============================================================ Recompensas ============================================================ */
function makeRewardWorld() {
  const bus = makeBus();
  const stats = new PlayerStats();
  const ctx = { combat: {}, effects: noopFx(), projectiles: {}, bus };
  const owner = { body: { center: { x: 0, y: 0 } } };
  const weapons = new WeaponSystem(fakeScene(), { owner, ctx, stats, classes: WEAPON_CLASSES });
  const upgrades = new UpgradeSystem(stats, { rng: mulberry32(2) });
  const evolutions = new EvolutionSystem({ weapons, passiveLevel: (id) => upgrades.levelOf(id) });
  upgrades.attach({ weapons, evolutions });
  weapons.add('sword');
  const progression = new Progression();
  const player = { health: { current: 40, max: 100 }, heal(n) { this.health.current = Math.min(this.health.max, this.health.current + n); }, refreshStats() {} };
  const rewards = new RewardSystem({ upgrades, weapons });
  return { stats, weapons, upgrades, evolutions, progression, player, rewards, bus };
}

test('Reliquias: datos válidos y se integran con PlayerStats sin duplicar sistemas', () => {
  for (const r of Object.values(RELICS)) {
    assert.ok(SPRITES[r.icon], r.id);
    assert.ok(r.name.length <= 22 && r.description.length <= 72, r.id);
    for (const e of r.effects) assert.ok(STAT_INFO[e.stat], `${r.id}: ${e.stat}`);
    r.effects.forEach((e) => assert.ok(formatEffect(e).length <= 22, `"${formatEffect(e)}"`));
    assert.ok(r.effects.length + (r.instant ? 1 : 0) <= 3);
  }
  for (const b of Object.values(BOSSES)) for (const id of b.rewards?.relics ?? []) assert.ok(RELICS[id], id);
});

test('Recompensas: el plan sale de la configuración del jefe (3 reliquias a elegir)', () => {
  const w = makeRewardWorld();
  const plan = w.rewards.plan('warden');
  assert.deepEqual(plan.choices.map((c) => c.id), ['relic:warden_heart', 'relic:sculk_sense', 'relic:deep_dark_armor']);
  assert.deepEqual(plan.immediate, { xp: 180, healPct: 0.5, weaponLevels: 1 });
  assert.equal(w.rewards.plan('ender_dragon'), null, 'el jefe final no da botín');
  const nether = w.rewards.plan('wither');
  assert.equal(nether.choices.length, 3);
  assert.ok(nether.immediate.xp > plan.immediate.xp, 'cada jefe da más');
  const views = plan.choices.map((c) => w.upgrades.describe(c));
  views.forEach((v) => { assert.equal(v.kindLabel, '¡RECOMPENSA!'); assert.equal(v.type, 'relic'); assert.ok(v.effectLines.length >= 1 && v.effectLines.every((l) => l.length <= 22)); });
});

test('Recompensas: se aplican de verdad (reliquia, XP, curación y nivel de arma)', () => {
  const w = makeRewardWorld();
  const plan = w.rewards.plan('warden');
  const damageBefore = w.weapons.get('sword').damage;

  const relic = w.upgrades.apply('relic:warden_heart');
  assert.equal(relic.kind, 'relic');
  assert.equal(w.stats.maxHealthBonus, 50, 'estadística real');
  assert.deepEqual(w.upgrades.relics, ['warden_heart']);
  assert.throws(() => w.upgrades.apply('relic:warden_heart'), /Ya tienes/);
  assert.ok(!w.upgrades.relicOffers(['warden_heart']).length, 'no se vuelve a ofrecer');

  const summary = w.rewards.applyImmediate(plan, { progression: w.progression, player: w.player });
  assert.equal(summary.xp, 180);
  assert.ok(summary.levelsGained >= 1 && w.progression.level >= 2, 'el XP del jefe sube de nivel');
  assert.equal(summary.healed, 50, '50% de 100');
  assert.equal(w.player.health.current, 90);
  assert.deepEqual(summary.weaponUpgrades.map((u) => [u.id, u.level]), [['sword', 2]]);
  assert.ok(w.weapons.get('sword').damage > damageBefore);
});

test('Recompensas: una evolución disponible se ofrece primero (desbloqueo de evolución)', () => {
  const w = makeRewardWorld();
  const sword = w.weapons.get('sword');
  while (sword.levelUp());
  w.upgrades.apply('fire');
  const plan = w.rewards.plan('warden');
  assert.equal(plan.choices[0].id, 'evolution:sword_fire');
  assert.equal(plan.choices.length, 3);
  w.upgrades.apply(plan.choices[0].id);
  assert.equal(sword.evolved, true);
});

/* ============================================================ BossController: fases y ataques ============================================================ */
const START = { bx: 0, by: 0, px: 300, py: 0, cx: 0, cy: 0 };

function run(controller, ms, ctx = {}, step = 16) {
  const events = [];
  const t0 = controller.t ?? 0;
  for (let t = 0; t < ms; t += step) {
    const out = controller.update(step, { ...START, healthRatio: 1, ...ctx });
    for (const e of out.events) events.push({ ...e, at: t0 + t });
  }
  return events;
}

test('BossController: entrada invulnerable, después comienza el combate y la fase 1', () => {
  for (const def of Object.values(BOSSES)) {
    const c = new BossController(def, mulberry32(1));
    assert.equal(c.invulnerable, true);
    const early = run(c, def.entranceMs - 100);
    assert.equal(early.length, 0);
    assert.equal(c.state, 'entrance');
    const events = run(c, 200);
    assert.deepEqual(events.map((e) => e.type), ['fightStart', 'phase']);
    assert.equal(c.state, 'fight');
    assert.equal(c.invulnerable, false);
    assert.equal(c.phaseNumber, 1);
  }
});

test('BossController: las fases cambian al bajar la vida, una sola vez y sin retroceder', () => {
  for (const def of Object.values(BOSSES)) {
    const c = new BossController(def, mulberry32(2));
    run(c, def.entranceMs + 50);
    const phases = [];
    let ratio = 1;
    while (ratio > 0.01) {
      ratio -= 0.002;
      for (const e of run(c, 16, { healthRatio: ratio })) if (e.type === 'phase') phases.push([e.number, +ratio.toFixed(3)]);
      if (ratio < 0.5 && ratio > 0.4) { // la vida "se recupera": no debe volver a una fase anterior
        run(c, 16, { healthRatio: 0.9 });
      }
    }
    assert.deepEqual(phases.map((p) => p[0]), def.phases.slice(1).map((_, i) => i + 2), `${def.id}: fases en orden`);
    phases.forEach(([number, at], i) => assert.ok(Math.abs(at - def.phases[i + 1].from) < 0.01, `${def.id}: fase ${number} a la vida correcta (${at})`));
    assert.equal(c.phaseNumber, def.phases.length);
  }
});

test('BossController: cambiar de fase cancela el ataque en curso y da un respiro', () => {
  const def = BOSSES.warden;
  const c = new BossController(def, mulberry32(3));
  run(c, def.entranceMs + 50);
  // espera a que empiece un ataque
  let events = [];
  for (let i = 0; i < 400 && !events.some((e) => e.type === 'telegraph'); i++) events = run(c, 16);
  assert.ok(c.attack, 'hay un ataque en curso');
  const after = run(c, 16, { healthRatio: def.phases[1].from - 0.01 });
  assert.ok(after.some((e) => e.type === 'cancel'));
  assert.ok(after.some((e) => e.type === 'phase' && e.number === 2));
  assert.equal(c.attack, null);
  const breathing = run(c, def.phaseChangeMs - 100, { healthRatio: def.phases[1].from - 0.01 });
  assert.ok(!breathing.some((e) => e.type === 'telegraph'), 'respiro: sin ataques inmediatos');
});

test('BossController: cada ataque avisa ANTES y solo golpea cuando termina el aviso', () => {
  for (const def of Object.values(BOSSES)) {
    for (const [id, a] of Object.entries(def.attacks)) {
      const single = { ...def, phases: [{ id: 't', name: 't', from: 1, pattern: [id, 'rest'], restMs: 400, speedMult: 1 }] };
      const c = new BossController(single, mulberry32(4));
      run(c, single.entranceMs + 50);
      const events = run(c, 6000);
      const tele = events.find((e) => e.type === 'telegraph');
      assert.ok(tele, `${def.id}.${id}: emite aviso`);
      const executes = events.filter((e) => ['strike', 'dash', 'volley'].includes(e.type));
      assert.ok(executes.length >= 1, `${def.id}.${id}: ejecuta`);
      const first = executes[0];
      const gap = first.at - tele.at;
      if (a.kind === 'barrage') assert.ok(gap >= a.windupMs - 20, `${def.id}.${id}: primera explosión a los ${gap} ms`);
      else assert.ok(gap >= a.windupMs - 20 && gap <= a.windupMs + 40, `${def.id}.${id}: golpea ${gap} ms después (aviso ${a.windupMs})`);
      assert.ok(!events.some((e) => ['strike', 'dash', 'volley'].includes(e.type) && e.at < tele.at), 'nada antes del aviso');
    }
  }
});

test('BossController: los ataques siguen un PATRÓN fijo (no son aleatorios)', () => {
  for (const def of Object.values(BOSSES)) {
    for (const seed of [1, 99]) {
      const c = new BossController(def, mulberry32(seed));
      run(c, def.entranceMs + 50);
      const order = [];
      for (let i = 0; i < 6000 && order.length < 8; i++) {
        // un ataque = los avisos que salen en el MISMO fotograma (la "barrage" emite varios a la vez)
        const tg = c.update(16, { ...START, healthRatio: 1 }).events.filter((e) => e.type === 'telegraph');
        if (tg.length) order.push(tg[0].attack);
      }
      const expected = def.phases[0].pattern.filter((p) => p !== 'rest');
      assert.ok(order.length >= 6, `${def.id}: ataques observados ${order.length}`);
      order.slice(0, 6).forEach((id, i) => assert.equal(id, expected[i % expected.length], `${def.id} (semilla ${seed}): ataque ${i}`));
    }
  }
});

test('BossController: muerte en dos tiempos (derrota animada) sin más ataques', () => {
  for (const def of Object.values(BOSSES)) {
    const c = new BossController(def, mulberry32(5));
    run(c, def.entranceMs + 50);
    const dying = run(c, 16, { healthRatio: 0 });
    assert.deepEqual(dying.map((e) => e.type), ['cancel', 'dying']);
    assert.equal(c.invulnerable, true, 'durante la derrota es invulnerable');
    const mid = run(c, def.deathMs - 200, { healthRatio: 0 });
    assert.equal(mid.length, 0, 'sin ataques mientras muere');
    const end = run(c, 400, { healthRatio: 0 });
    assert.deepEqual(end.map((e) => e.type), ['dead']);
    assert.equal(run(c, 2000, { healthRatio: 0 }).length, 0, 'después de morir no emite nada');
  }
});

test('BossController: los volúmenes de proyectiles por salva respetan el límite', () => {
  for (const def of Object.values(BOSSES)) {
    for (const [id, a] of Object.entries(def.attacks).filter(([, x]) => x.kind === 'volley')) {
      const single = { ...def, phases: [{ id: 't', name: 't', from: 1, pattern: [id, 'rest'], restMs: 300, speedMult: 1 }] };
      const c = new BossController(single, mulberry32(6));
      run(c, single.entranceMs + 50);
      const v = run(c, 4000).find((e) => e.type === 'volley');
      assert.ok(v.projectiles.length === Math.min(a.count, MAX_VOLLEY), `${def.id}.${id}`);
      v.projectiles.forEach((p) => assert.ok(p.speed > 0 && SPRITES[p.texture] && p.range > 0));
      if (a.ring) {
        const angles = v.projectiles.map((p) => p.angle).sort((x, y) => x - y);
        assert.ok(angles[angles.length - 1] - angles[0] > 5, 'el anillo cubre toda la circunferencia');
      }
    }
  }
});

test('BossController: movimientos distintos (persigue / orbita a distancia / vuela en círculos)', () => {
  // Warden: persigue
  let c = new BossController(BOSSES.warden, mulberry32(1));
  let { vx } = c.movement(16, { ...START, px: 500 });
  assert.ok(vx > 0);

  // Wither: se mantiene a distancia (retrocede si está cerca, se acerca si está lejos, si no orbita)
  c = new BossController(BOSSES.wither, mulberry32(1));
  assert.ok(c.movement(16, { ...START, px: 100 }).vx < 0, 'demasiado cerca: retrocede');
  assert.ok(c.movement(16, { ...START, px: 700 }).vx > 0, 'demasiado lejos: se acerca');
  const tangent = c.movement(16, { ...START, px: 290 });
  assert.ok(Math.abs(tangent.vx) < 1e-9 && Math.abs(tangent.vy) > 10, 'a buena distancia: rodea al jugador');

  // Dragón: órbita alrededor del centro de la arena sin salirse de su radio
  c = new BossController(BOSSES.ender_dragon, mulberry32(1));
  let pos = { x: BOSSES.ender_dragon.flyRadius, y: 0 };
  let maxR = 0;
  let minR = Infinity;
  let swept = 0;
  let last = Math.atan2(pos.y, pos.x);
  for (let i = 0; i < 2500; i++) {
    const m = c.movement(16, { bx: pos.x, by: pos.y, px: 0, py: 0, cx: 0, cy: 0 });
    pos = { x: pos.x + m.vx * 0.016, y: pos.y + m.vy * 0.016 };
    const r = Math.hypot(pos.x, pos.y);
    if (i > 500) { maxR = Math.max(maxR, r); minR = Math.min(minR, r); }
    const a = Math.atan2(pos.y, pos.x);
    swept += Math.abs(Math.atan2(Math.sin(a - last), Math.cos(a - last)));
    last = a;
  }
  assert.ok(maxR < BOSSES.ender_dragon.flyRadius * 1.15 && minR > BOSSES.ender_dragon.flyRadius * 0.85, `radio de vuelo ${minR.toFixed(0)}-${maxR.toFixed(0)}`);
  assert.ok(swept > Math.PI * 2, 'da vueltas completas');
});

/* ============================================================ Esquivar: simulación de combate ============================================================ */
const PLAYER_SPEED = PLAYER.speed;
const REACT_MS = 250;

/**
 * Simula un combate completo (la vida baja linealmente para recorrer todas las fases) con un
 * jugador que reacciona a los avisos (con retardo) o que se queda quieto. Devuelve cuántos
 * ataques de suelo (golpes de área y embestidas) lo alcanzaron.
 */
function fightSim(def, { dodge, seconds = 100, seed = 7 }) {
  const c = new BossController(def, mulberry32(seed));
  let boss = def.moveMode === 'fly' ? { x: def.flyRadius, y: 0 } : { x: 400, y: 0 };
  let player = { x: 0, y: 0 };
  const threats = [];
  const result = { groundHits: 0, strikes: 0, dashes: 0, telegraphs: 0, phases: [], dead: false, hitBy: [] };
  let dashHit = false;
  let t = 0;

  while (t < (seconds + 20) * 1000 && !result.dead) {
    const dt = 16;
    const ratio = Math.max(0, 1 - Math.max(0, t - def.entranceMs) / (seconds * 1000));
    const out = c.update(dt, { bx: boss.x, by: boss.y, px: player.x, py: player.y, cx: 0, cy: 0, healthRatio: ratio });
    boss = { x: boss.x + out.vx * 0.016, y: boss.y + out.vy * 0.016 };

    for (const e of out.events) {
      if (e.type === 'telegraph' && (e.shape === 'circle' || e.shape === 'line')) { threats.push({ ...e, start: t }); result.telegraphs++; }
      if (e.type === 'phase') result.phases.push(e.number);
      if (e.type === 'strike') {
        result.strikes++;
        if (Math.hypot(player.x - e.x, player.y - e.y) <= e.radius + PLAYER.hitRadius) { result.groundHits++; result.hitBy.push(`strike:${e.attack}@${(t / 1000).toFixed(1)}s`); }
      }
      if (e.type === 'dash') { result.dashes++; dashHit = false; }
      if (e.type === 'dead') result.dead = true;
    }
    if (c.dashing && !dashHit && Math.hypot(player.x - boss.x, player.y - boss.y) <= def.hitRadius + PLAYER.hitRadius + 4) {
      dashHit = true;
      result.groundHits++;
      result.hitBy.push(`dash@${(t / 1000).toFixed(1)}s`);
    }

    if (dodge) {
      // Solo reacciona a avisos que lleven al menos REACT_MS en pantalla y aún no hayan golpeado
      let px = 0;
      let py = 0;
      for (const th of threats) {
        if (t < th.start + REACT_MS || t > th.start + th.ms + 60) continue;
        let ox;
        let oy;
        let reach;
        if (th.shape === 'circle') {
          ox = player.x - th.x; oy = player.y - th.y; reach = th.radius + PLAYER.hitRadius + 18;
        } else {
          const dx = Math.cos(th.angle); const dy = Math.sin(th.angle);
          const along = Math.min(th.length, Math.max(0, (player.x - th.x) * dx + (player.y - th.y) * dy));
          ox = player.x - (th.x + dx * along); oy = player.y - (th.y + dy * along);
          reach = th.width / 2 + PLAYER.hitRadius + 18;
          if (Math.hypot(ox, oy) < 1) { ox = -dy; oy = dx; }
        }
        const d = Math.hypot(ox, oy) || 1;
        if (d < reach) { px += ox / d; py += oy / d; }
      }
      const m = Math.hypot(px, py);
      if (m > 0) player = { x: player.x + (px / m) * PLAYER_SPEED * 0.016, y: player.y + (py / m) * PLAYER_SPEED * 0.016 };
    }
    for (let i = threats.length - 1; i >= 0; i--) if (t > threats[i].start + threats[i].ms + 200) threats.splice(i, 1);
    t += dt;
  }
  return result;
}

test('ESQUIVAR: un jugador que reacciona a los avisos esquiva TODOS los ataques de suelo de los tres jefes', () => {
  for (const def of Object.values(BOSSES)) {
    for (const seed of [1, 7, 42]) {
      const r = fightSim(def, { dodge: true, seed });
      assert.ok(r.dead, `${def.id}: el combate termina`);
      assert.deepEqual(r.phases, def.phases.map((_, i) => i + 1), `${def.id}: recorre todas las fases`);
      assert.ok(r.strikes + r.dashes >= 10, `${def.id}: hubo ataques de suelo (${r.strikes + r.dashes})`);
      assert.equal(r.groundHits, 0, `${def.id} (semilla ${seed}): no se pudo esquivar: ${r.hitBy.join(', ')}`);
    }
  }
});

test('ESQUIVAR: los ataques SÍ son peligrosos para quien no reacciona', () => {
  for (const def of Object.values(BOSSES)) {
    const r = fightSim(def, { dodge: false });
    assert.ok(r.groundHits >= 3, `${def.id}: quieto recibe ${r.groundHits} impactos`);
  }
});

test('ESQUIVAR: salvas de proyectiles — aviso largo y tiempo de llegada suficiente', () => {
  const reactionPlusSidestep = 0.25 + 60 / PLAYER_SPEED; // reaccionar + apartarse un cuerpo
  for (const def of Object.values(BOSSES)) {
    for (const [id, a] of Object.entries(def.attacks).filter(([, x]) => x.kind === 'volley')) {
      assert.ok(a.windupMs / 1000 >= reactionPlusSidestep, `${def.id}.${id}: el aviso (${a.windupMs} ms) da tiempo a reaccionar`);
      const nearest = def.moveMode === 'chase' ? 120 : def.keepMin ?? 300; // distancia mínima habitual al jugador
      assert.ok(nearest / a.speed >= 0.35, `${def.id}.${id}: los proyectiles tardan ${(nearest / a.speed).toFixed(2)} s en llegar`);
    }
  }
});

test('Jefes: vencibles y progresivamente más duros (tiempo de combate con un DPS típico)', () => {
  const dps = 120;
  const ttk = Object.fromEntries(BOSS_IDS.map((id) => [id, BOSSES[id].maxHealth / dps]));
  for (const id of BOSS_IDS) assert.ok(ttk[id] >= 15 && ttk[id] <= 120, `${id}: ${ttk[id].toFixed(0)} s`);
  assert.ok(ttk.warden < ttk.wither && ttk.wither < ttk.ender_dragon);
  console.log(`      · tiempo de combate con ${dps} DPS: ` + BOSS_IDS.map((id) => `${id} ${ttk[id].toFixed(0)} s`).join(' · '));
});

/* ============================================================ Enemigos nuevos (cerebros) ============================================================ */
test('Piglin / Enderman: golpe preparado que se puede esquivar', () => {
  const cfg = ENEMIES.piglin.ai;
  const b = new MeleeBrain(cfg, mulberry32(1));
  b.cooldown = 0;
  let out = b.step(16, 40, 0, 40); // dentro del alcance de ataque
  assert.ok(out.winding && out.vx === 0 && out.vy === 0, 'se detiene a prepararlo');
  let strike = null;
  let t = 16;
  while (!strike && t < 2000) { out = b.step(16, 40, 0, 40); t += 16; if (out.strike) strike = out; }
  assert.ok(Math.abs(t - cfg.windupMs) <= 40, `preparación de ${t} ms`);
  assert.equal(strike.hit, true, 'el jugador quieto recibe el golpe');

  const dodger = new MeleeBrain(cfg, mulberry32(1));
  dodger.cooldown = 0;
  dodger.step(16, 40, 0, 40);
  let hit = null;
  for (let i = 0; i < 60 && hit === null; i++) { const o = dodger.step(16, 200, 0, cfg.reach + 20); if (o.strike) hit = o.hit; }
  assert.equal(hit, false, 'si se aparta fuera del alcance, falla');
  assert.ok(dodger.cooldown > 0, 'y tiene recarga');
});

test('Magma Cube: avanza a saltos (pausa y salto) y las crías heredan la dificultad', () => {
  const cfg = ENEMIES.magma_cube.ai;
  const b = new HopBrain(cfg, mulberry32(1));
  let hops = 0;
  let paused = 0;
  let x = 0;
  for (let i = 0; i < 600; i++) {
    const o = b.step(16, 500 - x, 0, 500 - x);
    if (o.hopping) hops++; else paused++;
    assert.ok(o.hopping || o.vx === 0, 'en pausa no se mueve');
    x += o.vx * 70 * 0.016;
  }
  assert.ok(hops > 100 && paused > 100, `saltos ${hops}, pausas ${paused}`);
  assert.ok(x > 150, 'avanza hacia el jugador');
  assert.equal(ENEMIES.magma_cube.ai.splitInto, 'magma_cube_small');
  assert.ok(ENEMIES.magma_cube_small.maxHealth < ENEMIES.magma_cube.maxHealth && !ENEMIES.magma_cube_small.ai.splitInto, 'las crías no vuelven a dividirse');
});

test('Enderman: se teletransporta cerca del jugador, con aviso, y no antes de tiempo', () => {
  const cfg = ENEMIES.enderman.ai;
  const b = new EndermanBrain(cfg, mulberry32(3));
  let teleports = 0;
  let telegraphStart = null;
  let telegraphMs = 0;
  let t = 0;
  for (let i = 0; i < 2000; i++) {
    const o = b.step(16, 600, 0, 600); // el jugador está lejos
    t += 16;
    if (o.telegraph && telegraphStart === null) telegraphStart = t;
    if (o.telegraph) telegraphMs = t - telegraphStart;
    if (o.teleportTo) {
      teleports++;
      const d = Math.hypot(o.teleportTo.ox, o.teleportTo.oy);
      assert.ok(d >= cfg.teleportDist[0] - 1 && d <= cfg.teleportDist[1] + 1, `aparece a ${d.toFixed(0)} px del jugador`);
      assert.ok(telegraphMs >= cfg.telegraphMs - 40, `aviso de ${telegraphMs} ms`);
      telegraphStart = null;
    }
  }
  assert.ok(teleports >= 3, `teletransportes: ${teleports}`);

  const near = new EndermanBrain(cfg, mulberry32(3));
  let tp = 0;
  for (let i = 0; i < 1500; i++) if (near.step(16, 60, 0, 60).teleportTo) tp++;
  assert.equal(tp, 0, 'pegado al jugador no se teletransporta');
});

test('Blaze / Ghast / Shulker: distancia, preparación y proyectiles propios', () => {
  for (const id of ['blaze', 'ghast', 'shulker']) {
    const e = ENEMIES[id];
    assert.ok(e.projectile && SPRITES[e.projectile.texture] && e.ai.windupMs >= 500);
  }
  assert.ok(ENEMIES.blaze.ai.burst === 3 && ENEMIES.ghast.projectile.explode.radius > 0, 'ráfaga de 3 / bola explosiva');
  assert.equal(ENEMIES.shulker.speed, 0, 'el Shulker es una torreta');
  const b = new SkeletonBrain(ENEMIES.ghast.ai, mulberry32(1));
  b.cooldown = 1e9;
  assert.ok(b.step(16, 100, 0, 100).vx < 0, 'el Ghast se aleja si te acercas');
  const sh = new SkeletonBrain(ENEMIES.shulker.ai, mulberry32(1));
  sh.cooldown = 1e9;
  for (let i = 0; i < 100; i++) { const o = sh.step(16, 300, 0, 300); assert.ok(o.vx === 0 && Math.abs(o.vy) < 1e-9); }
});

/* ============================================================ Proyectiles explosivos, telégrafos, peligros ============================================================ */
test('Proyectiles explosivos: detonan en área al impactar, y el daño directo no se duplica', () => {
  const calls = { damage: [], explosions: [], impacts: 0 };
  const combat = { damagePlayer: (a) => { calls.damage.push(a); return a; } };
  const effects = { impact: () => calls.impacts++, explosion: (x, y, r) => calls.explosions.push(r) };
  const player = { body: { center: { x: 300, y: 0 } } };
  const ps = new ProjectileSystem(fakeScene(), { player, combat, effects });
  ps.fire({ x: 0, y: 0, angle: 0, speed: 250, damage: 14, range: 700, texture: 'wither_skull', radius: 8, explode: { radius: 46, damage: 14 } });
  for (let i = 0; i < 200; i++) ps.update(16);
  assert.deepEqual(calls.damage, [14], 'un único daño');
  assert.deepEqual(calls.explosions, [46]);
  assert.equal(ps.active, 0);

  // Explota junto al jugador sin tocarlo: daño por radio; si pasa lejos, nada
  const near = { damage: [], expl: 0 };
  const ps2 = new ProjectileSystem(fakeScene(), {
    player: { body: { center: { x: 300, y: 40 } } },
    combat: { damagePlayer: (a) => near.damage.push(a) }, effects: { impact() {}, explosion: () => near.expl++ },
    obstacles: [{ x: 300, y: 0, w: 14, h: 14 }],
  });
  ps2.fire({ x: 0, y: 0, angle: 0, speed: 250, damage: 18, range: 700, texture: 'ghast_ball', radius: 10, explode: { radius: 78, damage: 18 } });
  for (let i = 0; i < 200; i++) ps2.update(16);
  assert.equal(near.expl, 1, 'explota al chocar con un obstáculo');
  assert.deepEqual(near.damage, [18], 'el jugador estaba dentro del radio de la explosión');

  const far = { damage: [] };
  const ps3 = new ProjectileSystem(fakeScene(), {
    player: { body: { center: { x: 300, y: 300 } } },
    combat: { damagePlayer: (a) => far.damage.push(a) }, effects: { impact() {}, explosion() {} }, obstacles: [{ x: 300, y: 0, w: 14, h: 14 }],
  });
  ps3.fire({ x: 0, y: 0, angle: 0, speed: 250, damage: 18, range: 700, texture: 'ghast_ball', radius: 10, explode: { radius: 78, damage: 18 } });
  for (let i = 0; i < 200; i++) ps3.update(16);
  assert.deepEqual(far.damage, [], 'lejos de la explosión no hay daño');
});

test('Proyectiles enemigos: pool con tope y usan la textura pedida', () => {
  const ps = new ProjectileSystem(fakeScene(), { player: { body: { center: { x: 9e4, y: 9e4 } } }, combat: {}, effects: noopFx(), max: 5 });
  const shots = Array.from({ length: 9 }, () => ps.fire({ x: 0, y: 0, angle: 0, speed: 10, damage: 1, range: 50, texture: 'fireball' }));
  assert.equal(shots.filter(Boolean).length, 5);
  assert.equal(shots[0].texture.key, 'fireball');
  ps.clear();
  assert.equal(ps.active, 0);
});

test('TelegraphSystem: avisos de círculo y franja con tiempo de vida y pool acotado', () => {
  const tg = new TelegraphSystem(fakeScene(), { size: 3 });
  const c = tg.show({ aid: 1, shape: 'circle', x: 5, y: 6, radius: 120, ms: 1000 });
  assert.equal(c.texture.key, 'blast_zone');
  assert.ok(Math.abs(c.scale - 2) < 1e-9, 'escala = radio / 60');
  const l = tg.show({ aid: 2, shape: 'line', x: 0, y: 0, angle: 1, length: 640, width: 100, ms: 800 });
  assert.equal(l.texture.key, 'telegraph_line');
  assert.equal(tg.show({ aid: 3, shape: 'aura', ms: 500 }), null, 'el aura la dibuja el jefe');
  assert.equal(tg.activeCount, 2);
  const a0 = c.alpha;
  tg.update(500);
  assert.ok(c.alpha > a0, 'el aviso se intensifica hasta el impacto');
  tg.update(600);
  assert.equal(c.active, false, 'caduca solo');
  for (let i = 0; i < 10; i++) tg.show({ aid: i, shape: 'circle', x: 0, y: 0, radius: 50, ms: 1000 });
  assert.ok(tg.items.length === 3 && tg.activeCount <= 3, 'nunca crece');
  tg.clearAll();
  assert.equal(tg.activeCount, 0);
});

test('HazardSystem: la lava daña por ticks solo mientras se está dentro', () => {
  const hits = [];
  const player = { body: { center: { x: 500, y: 500 } } };
  const h = new HazardSystem({ player, combat: { damagePlayer: (a) => hits.push(a) }, hazards: [{ x: 100, y: 100, r: 34 }], damage: 6, tickMs: 450 });
  for (let i = 0; i < 100; i++) h.update(16);
  assert.equal(hits.length, 0, 'fuera: nada');
  player.body.center = { x: 110, y: 105 };
  for (let i = 0; i < 125; i++) h.update(16); // 2 s
  assert.ok(h.inside);
  assert.ok(hits.length >= 4 && hits.length <= 5, `ticks: ${hits.length}`);
  assert.ok(hits.every((d) => d === 6));
  player.body.center = { x: 500, y: 500 };
  h.update(16);
  assert.equal(h.inside, false);
});

/* ============================================================ Oleadas y dificultad por dimensión ============================================================ */
test('Dificultad: cada dimensión es más difícil que la anterior (misma oleada)', () => {
  for (const wave of [1, 4, 10]) {
    const [o, n, e] = [0, 1, 2].map((dim) => difficultyFor(wave, 60, DIFFICULTY, dim));
    for (const k of ['healthMult', 'damageMult', 'speedMult']) assert.ok(n[k] > o[k] && e[k] > n[k], `${k} (oleada ${wave})`);
    assert.ok(e.xpMult > n.xpMult && n.xpMult > o.xpMult);
  }
  assert.equal(difficultyFor(1, 0).healthMult, 1, 'el Overworld inicial no cambia');
  assert.ok(difficultyFor(1, 0, DIFFICULTY, 2).healthMult <= 2.2 && difficultyFor(12, 300, DIFFICULTY, 2).damageMult <= 3.2, 'aumento moderado');
  // Se aplica dentro de la oleada (los enemigos reciben los multiplicadores)
  const bus = makeBus();
  const ws = new WaveSystem({ bus, rng: mulberry32(1), spawn: () => true, table: DIMENSIONS.nether.spawnTable, dimension: 1 });
  ws.start(1, 0);
  assert.equal(ws.mods.healthMult, difficultyFor(1, 0, DIFFICULTY, 1).healthMult);
});

test('WaveSystem: se adapta a cada dimensión (tabla, anuncio de enemigos nuevos) y se puede reiniciar', () => {
  const bus = makeBus();
  const requested = [];
  const ws = new WaveSystem({ bus, rng: mulberry32(8), spawn: (t) => { requested.push(t); return true; } });
  ws.start(3, 0);
  assert.ok(ws.plan.queue.every((t) => ['zombie', 'spider'].includes(t)), 'Overworld oleada 3');

  ws.reset({ table: DIMENSIONS.nether.spawnTable, dimension: 1 });
  assert.equal(ws.state, 'intro');
  assert.equal(ws.number, 0);
  assert.equal(ws.remaining, 0);
  ws.update(WAVES.firstDelayMs + 50);
  const start = bus.log.filter((e) => e[0] === 'wave-start').pop()[1];
  assert.equal(start.number, 1, 'la numeración de oleadas se reinicia');
  assert.deepEqual(start.newTypes, ['piglin'], 'se anuncian los enemigos de la nueva dimensión');
  assert.ok(ws.plan.queue.every((t) => t === 'piglin'));

  ws.reset({ table: DIMENSIONS.end.spawnTable, dimension: 2 });
  ws.update(WAVES.firstDelayMs + 50);
  assert.ok(ws.plan.queue.every((t) => t === 'enderman'));

  // Mezcla variada en oleadas avanzadas
  const kinds = new Set();
  for (let s = 1; s <= 30; s++) planWave(8, mulberry32(s), { table: DIMENSIONS.nether.spawnTable }).queue.forEach((t) => kinds.add(t));
  assert.deepEqual([...kinds].sort(), ['blaze', 'ghast', 'magma_cube', 'piglin']);
});

test('WaveSystem: suspendida (jefe activo) no avanza ni genera nada', () => {
  const bus = makeBus();
  let spawns = 0;
  const ws = new WaveSystem({ bus, rng: mulberry32(1), spawn: () => { spawns++; return true; } });
  ws.update(WAVES.firstDelayMs + 50);
  ws.update(5000);
  const spawnedBefore = spawns;
  const timeBefore = ws.elapsedMs;
  ws.suspended = true;
  for (let i = 0; i < 2000; i++) ws.update(16);
  assert.equal(spawns, spawnedBefore);
  assert.equal(ws.elapsedMs, timeBefore, 'el reloj de la oleada se detiene');
  assert.equal(bus.count('wave-complete'), 0, 'ni se agota el tiempo');
  ws.suspended = false;
  ws.update(100);
  assert.ok(ws.elapsedMs > timeBefore, 'al reanudar sigue donde estaba');
});

/* ============================================================ Mapas de las dimensiones ============================================================ */
test('Mapas: cada dimensión se genera con sus elementos, respetando zona segura, límites y separación', () => {
  for (const id of DIMENSION_ORDER) {
    const world = DIMENSIONS[id].world;
    const start = { x: world.width / 2, y: world.height / 2 };
    for (const seed of [1, 5, 99]) {
      const items = generateLayout(mulberry32(seed), world, start);
      const allowed = new Set(Object.values(world.art).flat());
      assert.ok(items.every((i) => allowed.has(i.key)), `${id}: solo usa su propio arte`);
      assert.ok(items.filter((i) => ['tree', 'rock', 'ore'].includes(i.type)).length > 80, `${id}: suficientes elementos sólidos`);
      for (const i of items) {
        assert.ok(i.x >= world.margin - 1 && i.x <= world.width - world.margin + 1 && i.y >= world.margin - 1 && i.y <= world.height - world.margin + 1, `${id}: dentro del mapa`);
        if (!['dirt', 'stone', 'flower'].includes(i.type)) assert.ok(distSq(i.x, i.y, start.x, start.y) >= world.safeRadius ** 2 - 4, `${id}: ${i.type} fuera de la zona segura`);
      }
      const lava = items.filter((i) => i.type === 'lava');
      if (id === 'nether') {
        assert.ok(lava.length >= 8, `lava: ${lava.length}`);
        assert.ok(lava.every((l) => l.r === 34));
        const solids = items.filter((i) => ['tree', 'rock', 'ore', 'bush'].includes(i.type));
        for (const l of lava) for (const s of solids) assert.ok(distSq(l.x, l.y, s.x, s.y) >= (world.spacing.lava - 2) ** 2, 'la lava no tapa árboles ni rocas');
      } else {
        assert.equal(lava.length, 0, `${id}: sin lava`);
      }
    }
  }
});

test('Aparición: nunca sobre la lava', () => {
  const hazards = [{ x: 1000, y: 1000, r: 600 }]; // una "mancha" enorme
  const rng = mulberry32(3);
  for (let i = 0; i < 200; i++) {
    const p = findSpawnPosition(rng, { center: { x: 1000, y: 1000 }, minR: 400, maxR: 640, bounds: WORLD, margin: 40, hazards, padding: 24, tries: 60 });
    if (p) assert.ok(Math.hypot(p.x - 1000, p.y - 1000) > 624 - 1e-6, 'fuera de la lava');
  }
});

/* ============================================================ Música ============================================================ */
function fakeAudio(state = 'running') {
  const log = { osc: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = (extra = {}) => ({ connect: (n) => n, ...extra });
  return {
    state, currentTime: 100, destination: {}, log,
    createGain: () => node({ gain: param() }),
    createOscillator: () => { log.osc++; return node({ frequency: param(), type: '', start() {}, stop() {} }); },
    createBiquadFilter: () => node({ frequency: param(), type: '' }),
  };
}

test('Música: un único temporizador, una por dimensión, se detiene del todo y respeta los ajustes', () => {
  const timers = { set: 0, cleared: 0 };
  Music.setTimers({ setInterval: () => { timers.set++; return timers.set; }, clearInterval: () => { timers.cleared++; } });
  const ctx = fakeAudio();
  assert.equal(Music.init({ context: ctx }), true);
  Settings.set('musicVolume', 0.7);
  Settings.set('volume', 0.75);

  Music.start('overworld');
  assert.equal(Music.playing, true);
  assert.equal(timers.set, 1);
  assert.ok(ctx.log.osc > 0, 'programa notas');
  Music.start('overworld');
  assert.equal(timers.set, 1, 'no se duplica');
  Music.start('nether');
  assert.equal(timers.set, 1, 'cambiar de dimensión reutiliza el temporizador');
  assert.equal(Music.mood, 'nether');
  Music.start('end');
  assert.equal(Music.mood, 'end');
  Music.start('inexistente');
  assert.equal(Music.mood, 'end');

  const calm = ctx.log.osc;
  ctx.currentTime += 10;
  Music.setIntensity(0);
  Music.tick();
  const calmNotes = ctx.log.osc - calm;
  const before = ctx.log.osc;
  ctx.currentTime += 10;
  Music.setIntensity(1);
  Music.tick();
  assert.ok(ctx.log.osc - before > calmNotes, 'en combate suena más (ritmo y pulso)');

  Music.stop();
  assert.equal(Music.playing, false);
  assert.equal(timers.cleared, 1);
  Music.stop();
  assert.equal(timers.cleared, 1, 'detener dos veces no falla');

  // ajustes y contexto bloqueado
  const silent = fakeAudio();
  Music.init({ context: silent });
  Settings.set('musicVolume', 0);
  Music.start('overworld');
  assert.equal(silent.log.osc, 0, 'música desactivada: silencio');
  Music.stop();
  Settings.set('musicVolume', 0.7);
  Settings.set('volume', 0);
  Music.start('overworld');
  assert.equal(silent.log.osc, 0, 'volumen 0: silencio');
  Music.stop();
  Settings.set('volume', 0.75);
  const locked = fakeAudio('suspended');
  Music.init({ context: locked });
  Music.start('nether');
  assert.equal(locked.log.osc, 0, 'contexto bloqueado: no programa nada');
  Music.stop();
  assert.equal(Music.init({}), false);
  Music.start('overworld');
  Music.stop();
});

test('Audio: la música es audible (nivel cercano a los efectos y sin notas graves)', () => {
  for (const [id, m] of Object.entries(MOODS)) {
    assert.ok(m.gain * MUSIC_LEVEL >= 0.07, `${id}: nota demasiado baja (${(m.gain * MUSIC_LEVEL).toFixed(3)})`);
    assert.ok(m.padGain * MUSIC_LEVEL >= 0.06, `${id}: capa de fondo demasiado baja`);
    assert.ok(Math.min(...m.notes, m.padFreq) >= 100, `${id}: frecuencias por debajo de 100 Hz (inaudibles en altavoces pequeños)`);
    assert.ok(m.gain <= 0.2 && m.padGain <= 0.2, `${id}: no debe tapar los efectos`);
  }
});

test('Audio: un gesto del usuario reanuda el contexto bloqueado (y solo si está bloqueado)', () => {
  const withBuffer = (c) => ({ ...c, createBuffer: () => ({ getChannelData: () => new Float32Array(8) }) });
  for (const api of [Music, Sfx]) {
    const resumed = [];
    const ctx = withBuffer({ ...fakeAudio('suspended'), resume: () => { resumed.push(1); return Promise.resolve(); } });
    Music.init({ context: ctx });
    Sfx.init({ context: ctx });
    api.unlock();
    assert.equal(resumed.length, 1, 'bloqueado: se reanuda');
    ctx.state = 'running';
    api.unlock();
    assert.equal(resumed.length, 1, 'ya en marcha: no hace nada');
    const throwing = withBuffer({ ...fakeAudio('suspended'), resume: () => { throw new Error('bloqueado'); } });
    Music.init({ context: throwing });
    Sfx.init({ context: throwing });
    assert.doesNotThrow(() => api.unlock(), 'un fallo del navegador no rompe el juego');
  }
  Music.init({});
  Sfx.init({});
  assert.doesNotThrow(() => { Music.unlock(); Sfx.unlock(); }, 'sin audio no hace nada');
});

/* ============================================================ Campaña completa (sistemas reales) ============================================================ */
test('CAMPAÑA: Overworld → Nether → End con jefes, recompensas, transiciones y victoria', () => {
  const bus = makeBus();
  const dims = new DimensionSystem({ bus });
  const waves = new WaveSystem({ bus, rng: mulberry32(5), spawn: () => true, table: dims.config.spawnTable, dimension: dims.index });
  const spawned = [];
  const bosses = new BossSystem({ bus, alertMs: 2000, spawn: (id) => { spawned.push(id); return { id }; } });
  bosses.setDimension(dims.config);
  const world = makeRewardWorld();
  const transition = new TransitionSystem({ outMs: 800, holdMs: 400, inMs: 600 });
  const swaps = [];
  let victory = false;
  let totalMs = 0;
  const alerts = [];

  bus.on('dimension-enter', ({ config }) => {
    waves.reset({ table: config.spawnTable, dimension: dims.index });
    bosses.setDimension(config);
  });
  bus.on('boss-alert', (e) => alerts.push([e.bossId, dims.elapsedSec]));
  bus.on('boss-defeated', ({ bossId }) => {
    if (dims.isLast) { victory = true; return; }
    const plan = world.rewards.plan(bossId);
    world.upgrades.apply(plan.choices[0].id);
    world.rewards.applyImmediate(plan, { progression: world.progression, player: world.player });
    transition.start({ onSwap: () => { swaps.push(dims.next); dims.enter(dims.next); } });
  });

  const tick = (ms) => {
    for (let t = 0; t < ms; t += 50) {
      if (transition.active) { transition.update(50); continue; } // el juego se detiene durante la transición
      if (victory) continue;
      totalMs += 50;
      dims.update(50);
      bosses.update(50);
      waves.suspended = bosses.active;
      waves.update(50, dims.elapsedSec);
    }
  };
  const kill = (id) => bus.emit('boss-died', { id });

  // --- Overworld ---
  tick(BOSS_INTERVAL_MS - 1000);
  assert.equal(alerts.length, 0);
  assert.ok(waves.state !== 'intro', 'las oleadas ya estaban en marcha');
  tick(2000);
  assert.deepEqual(alerts.map((a) => a[0]), ['warden']);
  assert.ok(Math.abs(alerts[0][1] - 300) < 0.2, `alerta a los ${alerts[0][1]} s`);
  assert.equal(waves.suspended, true, 'sin enemigos normales durante el jefe');
  tick(3000);
  assert.deepEqual(spawned, ['warden']);
  const frozen = waves.elapsedMs;
  tick(60000);
  assert.equal(waves.elapsedMs, frozen, 'las oleadas están detenidas mientras vive el jefe');
  assert.deepEqual(spawned, ['warden'], 'solo un jefe');
  const levelBefore = world.progression.level;
  kill('warden');
  tick(5000);
  assert.deepEqual(swaps, ['nether']);
  assert.equal(dims.current, 'nether');
  assert.ok(world.stats.maxHealthBonus === 50 && world.upgrades.relics.length === 1, 'conserva la reliquia');
  assert.ok(world.progression.level > levelBefore, 'conserva y suma experiencia');
  assert.equal(world.weapons.get('sword').level, 2, 'conserva y mejora sus armas');

  // --- Nether ---
  assert.equal(bosses.state, 'idle');
  assert.equal(bosses.bossId, 'wither');
  assert.ok(BOSS_INTERVAL_MS - bosses.timeLeftMs < 4000, 'el temporizador se reinició (solo ha corrido lo posterior a la transición)');
  assert.equal(waves.dimension, 1);
  tick(BOSS_INTERVAL_MS + 4000);
  assert.deepEqual(spawned, ['warden', 'wither']);
  kill('wither');
  tick(5000);
  assert.deepEqual(swaps, ['nether', 'end']);

  // --- The End ---
  assert.equal(dims.isLast, true);
  assert.equal(bosses.bossId, 'ender_dragon');
  tick(BOSS_INTERVAL_MS + 4000);
  assert.deepEqual(spawned, ['warden', 'wither', 'ender_dragon']);
  kill('ender_dragon');
  assert.equal(victory, true, 'derrotar al Ender Dragon termina la partida');
  const timeAtVictory = totalMs;
  tick(100000);
  assert.equal(totalMs, timeAtVictory, 'los temporizadores se detienen');
  assert.equal(bus.count('dimension-enter'), 2);
  assert.ok(totalMs >= 3 * BOSS_INTERVAL_MS, `tiempo total ${(totalMs / 60000).toFixed(1)} min`);
});

done();
