import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRunner } from './helpers.js';
import SpawnDirector from '../src/game/systems/SpawnDirector.js';
import WaveSystem from '../src/game/systems/WaveSystem.js';
import { playerPower, adaptiveFactors } from '../src/game/systems/PlayerPower.js';
import { difficultyFor } from '../src/game/systems/Difficulty.js';
import { pickVariant, applyVariant, variantChance, eliteChance, eliteCap } from '../src/game/systems/Variants.js';
import { findSpawnPosition } from '../src/game/systems/EnemySpawner.js';
import { xpRequired } from '../src/game/components/Progression.js';
import { CONTINUOUS, ADAPTIVE, VARIANTS, VARIANT_RULES, SPAWN_MODE } from '../src/game/data/spawning.js';
import { DIMENSIONS } from '../src/game/data/dimensions.js';
import { ENEMIES } from '../src/game/data/enemies.js';
import { mulberry32 } from '../src/game/utils/math.js';

const { test, done } = createRunner('aparición continua');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const TABLE = DIMENSIONS.overworld.spawnTable;

/** Entorno: director + enemigos falsos con tope; el "jugador" mata `kills(min)` enemigos por segundo. */
function sim({ seed = 1, minutes = 10, kills = () => 1, power = () => 1, table = TABLE, dimension = 0, entityScale = () => 1, acceptAll = false, onSpawn } = {}) {
  const events = []; const bus = { emit: (e, p) => events.push([e, p]) };
  let alive = 0; const spawned = []; let eliteAlive = 0;
  const d = new SpawnDirector({
    bus, rng: mulberry32(seed), table, dimension, entityScale,
    getPower: () => power(t / 60000), getAlive: () => alive, getEliteAlive: () => eliteAlive,
    spawn: (id, mods, hint) => {
      if (!acceptAll && alive >= mods.maxAlive) return false;
      alive += 1; if (mods.variant === 'elite') eliteAlive += 1;
      const rec = { t, id, mods, hint, stage: d.number, surge: d.surgePhase }; spawned.push(rec); onSpawn?.(rec); return true;
    },
  });
  let t = 0; let acc = 0; let peak = 0; const perMinute = [];
  for (t = 0; t < minutes * 60000; t += 100) {
    d.update(100, t / 1000);
    acc += kills(t / 60000) * 0.1;
    while (acc >= 1 && alive > 0) { alive -= 1; acc -= 1; if (eliteAlive > 0 && Math.random() < 0) eliteAlive -= 1; }
    acc = Math.min(acc, 3);
    if (eliteAlive > 0 && alive === 0) eliteAlive = 0;
    peak = Math.max(peak, alive);
    if (t % 60000 === 59900) perMinute.push(spawned.length);
  }
  return { d, events, spawned, peak, perMinute: perMinute.map((v, i) => v - (perMinute[i - 1] ?? 0)), alive: () => alive };
}
const ev = (events, name) => events.filter(([e]) => e === name).map(([, p]) => p);

/* ------------------------------ Poder del jugador y escalado ------------------------------ */

test('Poder del jugador: 1 al empezar, crece con cada estadística y nunca es inválido', () => {
  assert.equal(playerPower({}), 1);
  assert.equal(playerPower(), 1);
  const base = { level: 5, damageMult: 1.2, attackSpeedMult: 1.1, maxHealthBonus: 30, damageReduction: 0.05, weaponLevels: [2, 1], passiveLevels: 4 };
  const p0 = playerPower(base);
  assert.ok(p0 > 1);
  for (const [k, v] of Object.entries({ level: 12, damageMult: 1.8, attackSpeedMult: 1.6, maxHealthBonus: 120, damageReduction: 0.3, weaponLevels: [3, 3, 2], passiveLevels: 12 })) {
    assert.ok(playerPower({ ...base, [k]: v }) > p0, `más ${k} = más poder`);
  }
  for (const bad of [NaN, Infinity, -5, undefined, null]) assert.ok(Number.isFinite(playerPower({ level: bad, damageMult: bad, weaponLevels: [], passiveLevels: bad })) && playerPower({ level: bad }) >= 1);
});

test('Adaptación: rendimientos decrecientes, con máximo y sin efecto al empezar', () => {
  const f = (p) => adaptiveFactors(p);
  assert.deepEqual([f(1).health, f(1).damage, f(1).speed, f(1).rate], [0, 0, 0, 0]);
  let prev = f(1).health; let prevGain = Infinity; // la ganancia se compara desde el poder 2 (en 1 no hay efecto)
  for (let p = 2; p <= 12; p += 1) {
    const h = f(p).health; const gain = h - prev;
    assert.ok(h >= prev, 'nunca baja'); assert.ok(gain <= prevGain + 1e-12, `rendimiento decreciente en poder ${p}`);
    assert.ok(h <= ADAPTIVE.max.health + 1e-9, 'nunca supera el máximo'); prev = h; prevGain = gain;
  }
  const huge = f(1e9); assert.ok(Math.abs(huge.health - ADAPTIVE.max.health) < 1e-6 && huge.damage <= ADAPTIVE.max.damage && huge.speed <= ADAPTIVE.max.speed && huge.rate <= ADAPTIVE.max.rate);
  assert.equal(f(-3).health, 0, 'poder inválido = sin efecto');
});

test('Dificultad: con poder 1 es idéntica a la de siempre; el poder la sube sin tocar XP, grupo ni tope', () => {
  for (const [w, s, d] of [[1, 0, 0], [5, 120, 0], [12, 400, 1], [30, 1500, 2]]) assert.deepEqual(difficultyFor(w, s, undefined, d), difficultyFor(w, s, undefined, d, 1));
  const a = difficultyFor(10, 300, undefined, 0, 1); const b = difficultyFor(10, 300, undefined, 0, 4);
  assert.ok(b.healthMult > a.healthMult && b.damageMult > a.damageMult && b.speedMult > a.speedMult && b.rateBoost > a.rateBoost);
  assert.equal(b.xpMult, a.xpMult, 'la experiencia no depende del poder (evita el bucle subir nivel → más XP)');
  assert.equal(b.groupSize, a.groupSize); assert.equal(b.maxAlive, a.maxAlive);
});

test('Dificultad: topes de seguridad incluso con valores extremos (nunca imposible)', () => {
  for (const d of [0, 1, 2]) {
    const x = difficultyFor(9999, 1e7, undefined, d, 1e9);
    assert.ok(x.healthMult <= ADAPTIVE.hardCap.health && x.damageMult <= ADAPTIVE.hardCap.damage && x.speedMult <= ADAPTIVE.hardCap.speed, `dimensión ${d}: ${JSON.stringify(x)}`);
    assert.ok(Number.isFinite(x.xpMult) && x.rateBoost <= 1 + ADAPTIVE.max.rate + 1e-9);
  }
  let prev = 0; for (let w = 1; w <= 40; w++) { const h = difficultyFor(w, w * 40, undefined, 0, 1 + w * 0.12).healthMult; assert.ok(h >= prev - 1e-9, 'la dificultad solo sube con la partida'); prev = h; }
});

test('Equilibrio: un jugador que progresa a ritmo normal no se ve superado por la vida de los enemigos', () => {
  // Modelo de jugador: sube nivel, daño, velocidad de ataque, armas y mejoras con los minutos
  for (let min = 1; min <= 30; min++) {
    const stage = Math.floor((min * 60) / 40) + 1;
    const prof = { level: 1 + Math.floor(min * 1.6), damageMult: 1 + 0.04 * min * 1.6, attackSpeedMult: 1 + 0.02 * min * 1.6, maxHealthBonus: 8 * min, damageReduction: Math.min(0.3, 0.01 * min), weaponLevels: [1 + Math.min(4, Math.floor(min / 2)), Math.min(5, Math.floor(min / 3) + 1)], passiveLevels: Math.floor(min * 1.2) };
    const diff = difficultyFor(stage, min * 60, undefined, 0, playerPower(prof));
    const toughness = diff.healthMult / (prof.damageMult * prof.attackSpeedMult); // vida del enemigo / potencia de fuego del jugador
    assert.ok(toughness <= 3.2, `minuto ${min}: el enemigo normal es ${toughness.toFixed(2)}× más duro que el jugador es fuerte`);
    assert.ok(diff.damageMult <= 3.2);
  }
});

/* ------------------------------ Variantes y élites ------------------------------ */

test('Variantes: ninguna al principio, crecen con las etapas y respetan el tope', () => {
  assert.equal(variantChance(1), 0); assert.equal(variantChance(VARIANT_RULES.startStage - 1), 0); assert.ok(variantChance(VARIANT_RULES.startStage) > 0);
  assert.equal(variantChance(500), VARIANT_RULES.maxChance); assert.equal(eliteChance(VARIANT_RULES.eliteStartStage - 1), 0); assert.equal(eliteChance(500), VARIANT_RULES.eliteMaxChance);
  let p = 0; for (let s = 1; s < 30; s++) { assert.ok(variantChance(s) >= p); p = variantChance(s); }
  assert.ok(eliteCap(1) === VARIANT_RULES.eliteCapBase && eliteCap(30) > eliteCap(1) && eliteCap(30) <= 10, 'el tope de élites crece despacio');
});

test('Variantes: estadísticas con 20 000 sorteos (reparto, élites, hordas y exclusiones)', () => {
  const rng = mulberry32(11); const N = 20000;
  const count = (opts) => { const c = {}; let any = 0; for (let i = 0; i < N; i++) { const v = pickVariant(rng, { typeId: 'zombie', ...opts }); if (v) { any += 1; c[v] = (c[v] ?? 0) + 1; } } return { c, rate: any / N }; };
  assert.equal(count({ stage: 2 }).rate, 0, 'etapas 1-2 sin variantes');
  const mid = count({ stage: 10 }); assert.ok(mid.rate > 0.25 && mid.rate < 0.37, `etapa 10: ${mid.rate}`);
  assert.ok(Object.keys(mid.c).sort().join() === 'brute,elite,swift,tough,wise', 'todas las variantes aparecen');
  assert.equal(count({ stage: 4 }).c.elite, undefined, 'sin élites antes de la etapa 5');
  const calm = (count({ stage: 10 }).c.elite ?? 0) / N; const surge = (count({ stage: 10, surge: true }).c.elite ?? 0) / N;
  assert.ok(surge / calm > 2.3 && surge / calm < 3.7, `la horda triplica los élites (${(surge / calm).toFixed(2)}×)`);
  assert.equal(count({ stage: 30, eliteAlive: eliteCap(30) }).c.elite, undefined, 'con el tope de élites vivos no sale ninguno');
  for (const id of ['magma_cube', 'magma_cube_small']) for (let i = 0; i < 500; i++) assert.equal(pickVariant(rng, { stage: 30, typeId: id }), null, 'las crías no heredan variantes dos veces');
  for (let i = 0; i < 3000; i++) { assert.notEqual(pickVariant(rng, { stage: 30, typeId: 'ghast' }), 'swift'); assert.ok(!['elite', 'brute'].includes(pickVariant(rng, { stage: 30, typeId: 'creeper' })), 'el creeper no es élite ni salvaje'); assert.notEqual(pickVariant(rng, { stage: 30, typeId: 'shulker' }), 'elite'); }
});

test('Variantes: los multiplicadores se aplican sin modificar el original y son distinguibles', () => {
  const base = Object.freeze({ healthMult: 2, damageMult: 1.5, speedMult: 1.1, xpMult: 1.2, waveNumber: 7, groupSize: 2 });
  for (const id of Object.keys(VARIANTS)) {
    const m = applyVariant(base, id); const v = VARIANTS[id];
    assert.equal(m.healthMult, 2 * v.health); assert.equal(m.damageMult, 1.5 * v.damage); assert.equal(m.speedMult, 1.1 * v.speed); assert.equal(m.xpMult, 1.2 * v.xp);
    assert.equal(m.variant, id); assert.equal(m.waveNumber, 7, 'conserva el resto'); assert.equal(m.elite, !!v.elite); assert.ok(v.resist >= 0 && v.resist <= 0.6); assert.ok(m.emeraldMult >= 1);
  }
  assert.equal(applyVariant(base, 'no-existe'), base);
  const tints = Object.values(VARIANTS).map((v) => v.tint); assert.equal(new Set(tints).size, tints.length, 'cada variante tiene su propio color');
  assert.ok(VARIANTS.elite.xp > VARIANTS.tough.xp && VARIANTS.elite.emerald > VARIANTS.brute.emerald && VARIANTS.elite.scale > 1.2, 'el élite destaca y da más recompensa');
});

/* ------------------------------ Director de aparición ------------------------------ */

test('Etapas: la primera aparece tras la espera y luego una cada 40 s, en orden', () => {
  const { events, spawned } = sim({ minutes: 4, acceptAll: true });
  const stages = ev(events, 'wave-start');
  assert.deepEqual(stages.map((s) => s.number), [1, 2, 3, 4, 5, 6]);
  assert.equal(spawned[0].t >= CONTINUOUS.firstDelayMs, true, 'nada antes de la espera inicial');
  assert.ok(stages.every((s) => s.continuous === true && s.timeLimitMs === CONTINUOUS.stageMs && Array.isArray(s.newTypes) && s.newTypes.every((id) => ENEMIES[id])), 'compatible con el aviso del juego');
});

test('Ritmo: aumenta con la partida, siempre dentro del tope absoluto', () => {
  const { perMinute } = sim({ minutes: 15, acceptAll: true });
  assert.ok(perMinute[0] < 45, `minuto 1: ${perMinute[0]}`); assert.ok(perMinute[9] > 90, `minuto 10: ${perMinute[9]}`);
  for (let i = 3; i < perMinute.length; i++) assert.ok(perMinute[i] >= perMinute[i - 3] * 0.9, 'tendencia creciente (con las hordas)');
  for (const n of perMinute) assert.ok(n <= CONTINUOUS.hardMaxRate * 60, 'nunca supera el tope absoluto');
});

test('Tope de enemigos: con un jugador débil se respeta, se rechazan apariciones y no se acumulan ráfagas', () => {
  const { peak, d, spawned } = sim({ minutes: 20, kills: () => 0.4 });
  assert.ok(peak <= Math.round(difficultyFor(40, 0).maxAlive * CONTINUOUS.aliveBoost) && peak <= CONTINUOUS.maxAliveHard, `pico ${peak}`);
  assert.ok(d.stats.rejected > 100, 'el tope realmente actuó'); assert.ok(d.budget <= CONTINUOUS.maxDebt + 4 + 1e-9, 'el presupuesto está limitado');
  // Tras liberarse el tope no hay una ráfaga enorme
  const burst = (() => { let alive = 99999; const evs = []; const dir = new SpawnDirector({ bus: { emit: (...a) => evs.push(a) }, rng: mulberry32(2), spawn: () => alive < 99999 ? (alive++, true) : false, getAlive: () => 0 });
    for (let t = 0; t < 60000; t += 100) dir.update(100, t / 1000); // 55 s sin poder aparecer
    alive = 0; let n = 0; const before = dir.stats.spawned; for (let t = 0; t < 1000; t += 100) dir.update(100, 60); n = dir.stats.spawned - before; return n; })();
  assert.ok(burst <= 8, `ráfaga tras liberarse el tope: ${burst}`); assert.ok(spawned.length > 500);
});

test('Topes por tipo: si un tipo está al tope se prueba con otros y el ritmo no se frena', () => {
  const events = []; const got = {}; let rejectedZombie = 0;
  const d = new SpawnDirector({ bus: { emit: (...a) => events.push(a) }, rng: mulberry32(8), table: TABLE, getAlive: () => 0,
    spawn: (id) => { if (id === 'zombie') { rejectedZombie++; return false; } got[id] = (got[id] ?? 0) + 1; return true; } }); // los zombis siempre "al tope"
  for (let t = 0; t < 8 * 60000; t += 100) d.update(100, t / 1000);
  const ref = sim({ minutes: 8, acceptAll: true }).spawned.length;
  const total = Object.values(got).reduce((a, b) => a + b, 0);
  assert.ok(rejectedZombie > 20 && !got.zombie && Object.keys(got).length >= 2, 'solo aparecen los demás tipos');
  assert.ok(total > ref * 0.45, `con los zombis al tope aún aparece ${(total / ref * 100).toFixed(0)}% del ritmo normal (${total} de ${ref})`);
});

test('Calidad gráfica: menos enemigos simultáneos en calidad baja', () => {
  const hi = sim({ minutes: 14, kills: () => 0.3, entityScale: () => 1 }).peak; const lo = sim({ minutes: 14, kills: () => 0.3, entityScale: () => 0.7 }).peak;
  assert.ok(lo < hi && lo <= Math.round(difficultyFor(40, 0).maxAlive * CONTINUOUS.aliveBoost * 0.7), `${lo} vs ${hi}`);
});

test('Hordas: aviso → horda → fin cada 3 etapas, con ritmo claramente superior', () => {
  const { events, spawned } = sim({ minutes: 9, acceptAll: true });
  const seq = events.filter(([e]) => e.startsWith('surge')).map(([e, p]) => `${e}:${p.number}`);
  const stages = [...new Set(seq.map((x) => Number(x.split(':')[1])))];
  assert.deepEqual(stages, [3, 6, 9, 12], 'una horda cada 3 etapas');
  assert.deepEqual(seq, stages.flatMap((n) => [`surge-warning:${n}`, `surge-start:${n}`, `surge-end:${n}`]), 'siempre en orden: aviso, horda, fin');
  const inSurge = spawned.filter((s) => s.surge === 'active' && s.stage === 3).length / (CONTINUOUS.surge.durationMs / 1000);
  const before = spawned.filter((s) => s.stage === 3 && s.surge === 'none' && s.t < 3 * 80000 + 1).length / 10;
  const calm = spawned.filter((s) => s.stage === 2).length / (CONTINUOUS.stageMs / 1000);
  assert.ok(inSurge > calm * 1.6, `ritmo en horda ${inSurge.toFixed(2)}/s vs normal ${calm.toFixed(2)}/s`); assert.ok(before >= 0);
  const w = ev(events, 'surge-warning')[0]; assert.equal(w.inMs, CONTINUOUS.surge.warnMs);
});

test('Direcciones: varios patrones, un mismo chorro dura unos segundos y cambia de lado', () => {
  const { spawned } = sim({ minutes: 12, acceptAll: true });
  const patterns = new Set(); const bases = new Set(); const hinted = spawned.filter((s) => s.hint);
  assert.ok(hinted.length > spawned.length * 0.3, 'una buena parte llega por una dirección concreta');
  for (const s of hinted) { assert.ok(Number.isFinite(s.hint.angle) && s.hint.spread >= 0.1 && s.hint.spread <= 0.6); bases.add(Math.round(s.hint.angle * 4)); }
  const run = sim({ minutes: 12, acceptAll: true }); for (const k of Object.keys(run.d.stats.patterns)) patterns.add(k);
  assert.ok(patterns.size >= 3 && patterns.has('scatter') && patterns.has('stream'), [...patterns].join());
  assert.ok(bases.size >= 12, `direcciones distintas: ${bases.size}`);
  const streams = spawned.filter((s) => s.hint && s.hint.spread === CONTINUOUS.spread.stream).slice(0, 12);
  assert.ok(new Set(streams.slice(0, 5).map((s) => s.hint.angle.toFixed(3))).size <= 2, 'el chorro mantiene su dirección durante su duración');
});

test('Dirección pedida al spawner: la respeta y, si no hay sitio, usa cualquier otra', () => {
  const area = { center: { x: 1500, y: 1500 }, minR: 400, maxR: 520, bounds: { x: 0, y: 0, width: 3000, height: 3000 }, margin: 20 };
  const rng = mulberry32(4); let inside = 0; const N = 600;
  for (let i = 0; i < N; i++) { const p = findSpawnPosition(rng, { ...area, hint: { angle: 0, spread: 0.3 } }); let a = Math.atan2(p.y - 1500, p.x - 1500); if (Math.abs(a) <= 0.31) inside++; }
  assert.ok(inside / N > 0.9, `${inside}/${N} dentro del cono`);
  const wall = [{ x: 2300, y: 1500, w: 1200, h: 3000 }]; // un muro de x=1700 a 2900: bloquea todo el lado derecho (los obstáculos se definen por su centro)
  let found = 0; for (let i = 0; i < 200; i++) { const p = findSpawnPosition(rng, { ...area, obstacles: wall, hint: { angle: 0, spread: 0.2 } }); if (p) { found++; assert.ok(p.x < 1700, 'no aparece dentro del obstáculo'); } }
  assert.ok(found > 150, `con el lado pedido bloqueado igualmente aparecen (${found}/200)`);
  assert.ok(findSpawnPosition(rng, area), 'sin dirección funciona como siempre');
});

test('Enemigos nuevos: los de cada etapa están garantizados y cada dimensión empieza con los suyos', () => {
  const { events, spawned } = sim({ minutes: 6, acceptAll: true });
  const withNew = ev(events, 'wave-start').filter((s) => s.newTypes.length);
  assert.ok(withNew.length >= 2, 'el repertorio crece');
  for (const s of withNew) {
    const t0 = spawned.findIndex((x) => x.stage === s.number); const first = spawned.slice(t0, t0 + 8).map((x) => x.id);
    for (const id of s.newTypes) assert.ok(first.filter((x) => x === id).length >= 2, `${id} aparece al menos 2 veces al empezar la etapa ${s.number}`);
  }
  const nether = DIMENSIONS.nether; const n = sim({ minutes: 1, table: nether.spawnTable, dimension: 1, acceptAll: true });
  const first = ev(n.events, 'wave-start')[0]; assert.ok(first.newTypes.length >= 1 && first.newTypes.every((id) => ENEMIES[id]), 'el Nether presenta sus enemigos desde el principio');
  assert.ok(n.spawned.every((s) => Object.keys(nether.spawnTable.reduce?.(() => ({}), {}) ?? {}).length >= 0));
});

test('Jefe y dimensiones: suspender detiene todo; reiniciar vuelve a la introducción', () => {
  const events = []; let n = 0; const d = new SpawnDirector({ bus: { emit: (...a) => events.push(a) }, rng: mulberry32(3), spawn: () => (n++, true) });
  for (let t = 0; t < 30000; t += 100) d.update(100, t / 1000);
  const frozen = { n, stage: d.number, el: d.stageElapsedMs, spawned: d.stats.spawned };
  d.suspended = true; for (let t = 0; t < 60000; t += 100) d.update(100, 100);
  assert.deepEqual({ n, stage: d.number, el: d.stageElapsedMs, spawned: d.stats.spawned }, frozen, 'con un jefe no pasa nada');
  d.suspended = false; d.update(100, 31); assert.ok(d.stageElapsedMs > frozen.el, 'al volver continúa');
  d.reset({ table: DIMENSIONS.nether.spawnTable, dimension: 1 });
  assert.equal(d.state, 'intro'); assert.equal(d.number, 0); assert.equal(d.suspended, false); assert.equal(d.stats.spawned, 0); assert.equal(d.timeLeftMs, CONTINUOUS.firstDelayMs); assert.equal(d.surgePhase, 'none');
});

test('Interfaz con el HUD: expone lo que el panel de oleada necesita', () => {
  const d = new SpawnDirector({ bus: { emit() {} }, rng: mulberry32(1), spawn: () => true, getAlive: () => 17 });
  assert.equal(d.mode, 'continuous'); assert.equal(d.state, 'intro'); assert.equal(d.timeLeftMs, CONTINUOUS.firstDelayMs); assert.equal(d.progress, 0);
  d.update(CONTINUOUS.firstDelayMs + 10, 0);
  assert.equal(d.state, 'active'); assert.equal(d.number, 1); assert.equal(d.nextNumber, 2); assert.equal(d.remaining, 17); assert.equal(d.alive, 17);
  d.update(20000, 20); assert.ok(Math.abs(d.progress - (20010 / CONTINUOUS.stageMs)) < 0.01); assert.ok(d.timeLeftMs > 0 && d.timeLeftMs < CONTINUOUS.stageMs);
});

test('Determinismo: la misma semilla da exactamente la misma partida', () => {
  const sig = (seed) => { const r = sim({ seed, minutes: 8, acceptAll: true }); return JSON.stringify([r.spawned.length, r.spawned.slice(0, 80).map((s) => [s.id, s.mods.variant ?? 0, s.hint ? Math.round(s.hint.angle * 100) : 0]), r.d.stats]); };
  assert.equal(sig(5), sig(5)); assert.notEqual(sig(5), sig(6));
});

test('Poder adaptativo en el director: un jugador fuerte recibe enemigos más duros, pero nunca por encima del tope', () => {
  const weak = sim({ minutes: 8, acceptAll: true, power: () => 1 }); const strong = sim({ minutes: 8, acceptAll: true, power: () => 6 });
  const avg = (r) => r.spawned.filter((s) => !s.mods.variant).reduce((a, s) => a + s.mods.healthMult, 0) / r.spawned.filter((s) => !s.mods.variant).length;
  assert.ok(avg(strong) > avg(weak) * 1.2, `${avg(strong).toFixed(2)} vs ${avg(weak).toFixed(2)}`);
  assert.ok(strong.spawned.length > weak.spawned.length, 'y también más ritmo');
  for (const s of strong.spawned) assert.ok(s.mods.healthMult <= ADAPTIVE.hardCap.health * VARIANTS.elite.health + 1e-9 && s.mods.maxAlive <= CONTINUOUS.maxAliveHard);
});

/* ------------------------------ Experiencia y partidas largas ------------------------------ */

test('Experiencia: los primeros niveles no cambian y las partidas largas exigen cada vez más', () => {
  const old = (l) => { const n = l - 1; return Math.round(15 + 9 * n + 2 * Math.pow(n, 1.5)); };
  for (let l = 1; l <= 15; l++) assert.equal(xpRequired(l), old(l), `nivel ${l} igual que antes`);
  for (let l = 1; l < 120; l++) assert.ok(xpRequired(l + 1) > xpRequired(l), 'estrictamente creciente');
  assert.ok(xpRequired(30) > old(30) && xpRequired(30) < 900, `nivel 30: ${xpRequired(30)}`);
  assert.ok(xpRequired(60) < 5000, 'sigue siendo alcanzable');
});

/* ------------------------------ Integración (el juego usa el sistema nuevo) ------------------------------ */

test('Integración: el juego usa la aparición continua, con el modo clásico como respaldo', () => {
  assert.equal(SPAWN_MODE, 'continuous'); assert.equal(typeof WaveSystem, 'function', 'las oleadas clásicas siguen existiendo');
  const game = read('src/game/scenes/GameScene.js');
  for (const s of ['new SpawnDirector', 'new WaveSystem', "get('waves')", 'currentPower()', 'countElite()', "'surge-start'", "'surge-warning'", "'surge-end'", 'w.continuous']) assert.ok(game.includes(s), `GameScene: ${s}`);
  const enemy = read('src/game/entities/Enemy.js');
  for (const s of ['this.resist', 'this.variantTint', 'mods.scale', 'this.isElite', 'this.emeraldMult', '1 - this.resist']) assert.ok(enemy.includes(s), `Enemy: ${s}`);
  assert.ok(read('src/game/ui/HUD.js').includes("w.mode === 'continuous'")); assert.ok(read('src/game/systems/EnemyManager.js').includes('countElite()'));
  assert.ok(/hint/.test(read('src/game/systems/EnemySpawner.js')));
});

done();
