// Pruebas de oleadas, dificultad, enemigos, spawner y proyectiles (v0.3.0): `npm test`
import assert from 'node:assert/strict';
import { createRunner, makeBus, fakeScene } from './helpers.js';
import { mulberry32, distSq } from '../src/game/utils/math.js';
import { SPRITES } from '../src/game/utils/spriteData.js';
import { ENEMIES } from '../src/game/data/enemies.js';
import { WAVES, SPAWN_TABLE, TYPE_CAPS, DIFFICULTY, SPAWNING } from '../src/game/data/waves.js';
import { difficultyFor } from '../src/game/systems/Difficulty.js';
import WaveSystem, { planWave, waveEnemyCount, weightsForWave } from '../src/game/systems/WaveSystem.js';
import EnemySpawner, { findSpawnPosition } from '../src/game/systems/EnemySpawner.js';
import ProjectileSystem from '../src/game/systems/ProjectileSystem.js';
import FxPool from '../src/game/systems/FxPool.js';
import CombatSystem from '../src/game/systems/CombatSystem.js';
import { SpiderBrain, SkeletonBrain, CreeperBrain, explosionDamage } from '../src/game/ai/brains.js';
import Progression from '../src/game/components/Progression.js';
import { WORLD, PLAYER, SWORD, XP } from '../src/game/config.js';

const { test, done } = createRunner('oleadas y enemigos');
const ids = Object.keys(ENEMIES);

// ============================================================ Datos de enemigos
test('Enemigos: datos completos y sprites existentes', () => {
  const anims = new Set();
  for (const [id, e] of Object.entries(ENEMIES)) {
    assert.equal(e.id, id);
    for (const k of ['name', 'frames', 'walkAnim', 'frameRate', 'maxHealth', 'speed', 'contactDamage', 'xp', 'hitRadius', 'hitCenterY', 'depthOffset', 'knockbackMs']) {
      assert.ok(e[k] !== undefined, `${id} sin ${k}`);
    }
    assert.equal(e.frames.length, 2);
    for (const f of e.frames) assert.ok(SPRITES[f], `${id}: falta el sprite ${f}`);
    assert.ok(!anims.has(e.walkAnim), 'animaciones únicas');
    anims.add(e.walkAnim);
    // La hitbox cabe dentro del sprite
    const [w, h] = [SPRITES[e.frames[0]].rows[0].length, SPRITES[e.frames[0]].rows.length].map((n) => n * SPRITES[e.frames[0]].scale);
    assert.ok(e.hitCenterY + e.hitRadius <= h && e.hitCenterY - e.hitRadius >= 0, `${id}: hitbox fuera del sprite`);
    assert.ok(e.hitRadius * 2 <= w);
    assert.ok(SPRITES[e.frames[0]].rows.length === SPRITES[e.frames[1]].rows.length && SPRITES[e.frames[0]].rows[0].length === SPRITES[e.frames[1]].rows[0].length, `${id}: frames de distinto tamaño`);
  }
  assert.ok(SPRITES.arrow, 'sprite de flecha');
});

test('Enemigos: experiencia según peligro y comportamientos distintos', () => {
  const xp = (id) => ENEMIES[id].xp;
  assert.ok(xp('zombie') < xp('spider') && xp('spider') < xp('skeleton') && xp('skeleton') < xp('creeper'));
  assert.ok(ENEMIES.spider.speed > ENEMIES.zombie.speed * 1.3, 'la araña es mucho más rápida');
  assert.ok(ENEMIES.spider.maxHealth < ENEMIES.zombie.maxHealth, 'y más frágil');
  assert.equal(ENEMIES.skeleton.contactDamage, 0);
  assert.equal(ENEMIES.creeper.contactDamage, 0);
  assert.ok(ENEMIES.skeleton.projectile.speed > PLAYER.speed, 'la flecha es más rápida que el jugador');
  assert.ok(ENEMIES.creeper.ai.abortRange > ENEMIES.creeper.ai.radius, 'se puede escapar de la explosión');
});

test('Tablas de oleadas: solo referencian enemigos que existen', () => {
  for (const row of SPAWN_TABLE) for (const id of Object.keys(row.weights)) assert.ok(ENEMIES[id], id);
  for (const id of Object.keys(TYPE_CAPS)) assert.ok(ENEMIES[id], id);
  for (const id of ids) assert.ok(TYPE_CAPS[id] > 0, `${id} sin tope`);
  const froms = SPAWN_TABLE.map((r) => r.fromWave);
  assert.deepEqual(froms, [...froms].sort((a, b) => a - b), 'ordenada por oleada');
});

// ============================================================ Dificultad
test('Dificultad: crece con la oleada y el tiempo, con topes', () => {
  let prev = difficultyFor(1, 0);
  assert.equal(prev.healthMult, 1);
  assert.equal(prev.damageMult, 1);
  for (let w = 2; w <= 60; w++) {
    const d = difficultyFor(w, w * 45);
    for (const k of ['healthMult', 'damageMult', 'speedMult', 'maxAlive', 'groupSize']) assert.ok(d[k] >= prev[k], `${k} no baja (oleada ${w})`);
    assert.ok(d.healthMult <= DIFFICULTY.health.max && d.damageMult <= DIFFICULTY.damage.max && d.speedMult <= DIFFICULTY.speed.max);
    assert.ok(d.maxAlive <= DIFFICULTY.maxAlive.max && d.groupSize <= DIFFICULTY.group.max);
    assert.ok(d.xpMult < d.healthMult + 1e-9, 'la experiencia crece más despacio que la vida');
    prev = d;
  }
  assert.ok(difficultyFor(5, 0).healthMult < difficultyFor(5, 600).healthMult, 'el tiempo también cuenta');
});

test('Dificultad moderada: no se dispara en las primeras 10 oleadas', () => {
  const d = difficultyFor(10, 10 * 55);
  assert.ok(d.healthMult <= 2.2, `vida x${d.healthMult.toFixed(2)}`);
  assert.ok(d.damageMult <= 1.5, `daño x${d.damageMult.toFixed(2)}`);
  assert.ok(d.speedMult <= 1.15);
  // El jugador sin mejoras sigue pudiendo huir de lo que persigue a la máxima dificultad
  const fastestChaser = Math.max(ENEMIES.zombie.speed * (1 + ENEMIES.zombie.speedJitter), ENEMIES.spider.speed * (1 + ENEMIES.spider.speedJitter)) * DIFFICULTY.speed.max;
  assert.ok(PLAYER.speed > fastestChaser, `jugador ${PLAYER.speed} vs perseguidor ${fastestChaser.toFixed(0)}`);
});

// ============================================================ Planificación de oleadas
test('Oleadas: más enemigos cada vez, con tope', () => {
  let prev = 0;
  for (let w = 1; w <= 40; w++) {
    const n = waveEnemyCount(w);
    assert.ok(n >= prev && n <= WAVES.maxPerWave);
    prev = n;
  }
  assert.ok(waveEnemyCount(10) > waveEnemyCount(1) * 2);
  assert.equal(waveEnemyCount(40), WAVES.maxPerWave);
});

test('Oleadas: la composición sigue la progresión pedida', () => {
  const kinds = (w) => {
    const seen = new Set();
    for (let seed = 1; seed <= 60; seed++) planWave(w, mulberry32(seed)).queue.forEach((t) => seen.add(t));
    return [...seen].sort();
  };
  assert.deepEqual(kinds(1), ['zombie'], 'iniciales: zombies');
  assert.deepEqual(kinds(2), ['zombie']);
  assert.deepEqual(kinds(4), ['spider', 'zombie'], 'intermedias: zombies y arañas');
  assert.deepEqual(kinds(6), ['skeleton', 'spider', 'zombie'], 'avanzadas: esqueletos');
  assert.deepEqual(kinds(8), ['creeper', 'skeleton', 'spider', 'zombie'], 'creepers');
  assert.deepEqual(kinds(15), ['creeper', 'skeleton', 'spider', 'zombie'], 'posteriores: combinaciones');
});

test('Oleadas: los enemigos nuevos aparecen al menos 2 veces en su primera oleada', () => {
  for (const [wave, type] of [[3, 'spider'], [6, 'skeleton'], [8, 'creeper']]) {
    for (let seed = 1; seed <= 50; seed++) {
      const plan = planWave(wave, mulberry32(seed));
      assert.ok(plan.newTypes.includes(type));
      assert.ok(plan.queue.filter((t) => t === type).length >= 2, `oleada ${wave}, semilla ${seed}`);
      assert.equal(plan.queue.length, plan.total);
    }
  }
  assert.deepEqual(planWave(1, mulberry32(1)).newTypes, [], 'la oleada 1 no anuncia nada');
});

test('Oleadas: el ritmo de aparición cabe en la ventana de tiempo', () => {
  for (let w = 1; w <= 30; w++) {
    const diff = difficultyFor(w, 0);
    const p = planWave(w, mulberry32(w), { groupSize: diff.groupSize });
    const tandas = Math.ceil(p.total / p.group);
    const finishAt = p.intervalMs * (tandas - 1);
    assert.ok(finishAt <= p.timeLimitMs * WAVES.spawnWindow + 1, `oleada ${w}`);
    assert.ok(p.timeLimitMs <= WAVES.timeLimitMax * 1000);
    assert.ok(p.intervalMs >= 300, `no más de ~3 tandas por segundo (oleada ${w}: ${p.intervalMs.toFixed(0)} ms)`);
  }
  assert.deepEqual(weightsForWave(1), { zombie: 1 });
});

// ============================================================ WaveSystem (máquina de estados)
function makeWaves({ accept = () => true, seed = 3 } = {}) {
  const bus = makeBus();
  const requests = [];
  const ws = new WaveSystem({
    bus,
    rng: mulberry32(seed),
    spawn: (type, mods) => {
      if (!accept(type, mods)) return false;
      requests.push({ type, mods, waveNumber: mods.waveNumber });
      return true;
    },
  });
  let t = 0;
  const run = (ms, step = 50) => { for (let i = 0; i < ms; i += step) { t += step; ws.update(step, t / 1000); } };
  const killAll = () => { while (requests.length) bus.emit('enemy-removed', requests.shift()); };
  return { ws, bus, requests, run, killAll };
}

test('WaveSystem: la primera oleada empieza tras el retraso inicial', () => {
  const w = makeWaves();
  w.run(WAVES.firstDelayMs - 100);
  assert.equal(w.ws.state, 'intro');
  assert.equal(w.bus.count('wave-start'), 0);
  assert.ok(w.ws.timeLeftMs > 0);
  w.run(200);
  assert.equal(w.ws.state, 'active');
  assert.equal(w.ws.number, 1);
  const start = w.bus.log.find((e) => e[0] === 'wave-start')[1];
  assert.equal(start.number, 1);
  assert.equal(start.total, waveEnemyCount(1));
});

test('WaveSystem: ciclo completo (oleada → descanso → siguiente) y contadores', () => {
  const w = makeWaves();
  w.run(WAVES.firstDelayMs + 100);
  assert.equal(w.ws.remaining, waveEnemyCount(1), 'quedan todos');
  assert.equal(w.ws.progress, 0);

  // Va generando enemigos con el tiempo, nunca más de los planificados
  w.run(20000);
  assert.ok(w.requests.length > 0);
  assert.ok(w.requests.every((r) => r.type === 'zombie'), 'la oleada 1 solo trae zombies');
  assert.ok(w.requests.every((r) => r.mods.waveNumber === 1 && r.mods.healthMult >= 1));
  assert.ok(w.ws.remaining <= waveEnemyCount(1));

  // Eliminarlos todos completa la oleada
  const before = w.ws.remaining;
  w.killAll();
  assert.ok(w.ws.remaining < before);
  for (let i = 0; i < 600 && w.ws.state === 'active'; i++) { w.run(100); w.killAll(); } // elimina a medida que aparecen
  assert.equal(w.ws.state, 'rest');
  const done1 = w.bus.log.find((e) => e[0] === 'wave-complete')[1];
  assert.equal(done1.number, 1);
  assert.equal(done1.reason, 'cleared');
  assert.equal(w.ws.remaining, 0);
  assert.equal(w.ws.progress, 1);
  assert.ok(w.ws.timeLeftMs > 0 && w.ws.timeLeftMs <= WAVES.restMs, 'cuenta atrás de descanso');

  // Tras el descanso arranca la oleada 2 (con más enemigos)
  w.run(WAVES.restMs + 200);
  assert.equal(w.ws.state, 'active');
  assert.equal(w.ws.number, 2);
  assert.ok(w.ws.total > waveEnemyCount(1));
  assert.equal(w.bus.count('wave-start'), 2);
});

test('WaveSystem: si se acaba el tiempo la oleada termina y los rezagados no afectan a la siguiente', () => {
  const w = makeWaves();
  w.run(WAVES.firstDelayMs + 100);
  w.run(WAVES.timeLimitBase * 1000 + 500); // nadie mata a nadie
  assert.equal(w.ws.state, 'rest');
  assert.equal(w.bus.log.find((e) => e[0] === 'wave-complete')[1].reason, 'timeout');
  const stragglers = [...w.requests];
  w.run(WAVES.restMs + 200);
  assert.equal(w.ws.number, 2);
  const remainingBefore = w.ws.remaining;
  stragglers.forEach((e) => w.bus.emit('enemy-removed', e)); // mueren enemigos de la oleada 1
  assert.equal(w.ws.remaining, remainingBefore, 'no cuentan para la oleada 2');
});

test('WaveSystem: si el spawner rechaza apariciones (topes) reintenta sin perder enemigos', () => {
  let open = false;
  const w = makeWaves({ accept: () => open });
  w.run(WAVES.firstDelayMs + 100);
  w.run(5000);
  assert.equal(w.requests.length, 0);
  assert.equal(w.ws.remaining, waveEnemyCount(1), 'la cola sigue intacta');
  open = true;
  w.run(3000);
  assert.ok(w.requests.length > 0, 'cuando hay hueco, aparecen');
});

test('WaveSystem: los enemigos con tope de tipo no bloquean al resto de la cola', () => {
  // Las arañas están "al tope": deben aparecer los demás tipos igualmente
  const w = makeWaves({ accept: (type) => type !== 'spider' });
  w.ws.start(5, 0);
  w.run(20000);
  assert.ok(w.requests.length > 0);
  assert.ok(w.requests.every((r) => r.type !== 'spider'));
});

// ============================================================ Posición de aparición
test('findSpawnPosition: anillo alrededor del jugador, dentro del mundo y fuera de obstáculos', () => {
  const rng = mulberry32(9);
  const center = { x: 1600, y: 1600 };
  const obstacles = Array.from({ length: 80 }, () => ({ x: 800 + rng() * 1600, y: 800 + rng() * 1600, w: 12, h: 10 }));
  for (let i = 0; i < 300; i++) {
    const p = findSpawnPosition(rng, { center, minR: SPAWNING.minRadius, maxR: SPAWNING.maxRadius, bounds: WORLD, margin: SPAWNING.margin, obstacles, padding: SPAWNING.obstaclePadding });
    assert.ok(p, 'encuentra posición');
    const d = Math.sqrt(distSq(p.x, p.y, center.x, center.y));
    assert.ok(d >= SPAWNING.minRadius - 1e-6 && d <= SPAWNING.maxRadius + 1e-6, `distancia ${d}`);
    assert.ok(p.x >= SPAWNING.margin && p.y >= SPAWNING.margin && p.x <= WORLD.width - SPAWNING.margin && p.y <= WORLD.height - SPAWNING.margin);
    assert.ok(!obstacles.some((o) => Math.abs(p.x - o.x) <= o.w / 2 + SPAWNING.obstaclePadding && Math.abs(p.y - o.y) <= o.h / 2 + SPAWNING.obstaclePadding), 'dentro de un obstáculo');
  }
});

test('findSpawnPosition: nunca encima del jugador, ni siquiera junto a los bordes; devuelve null si no hay sitio', () => {
  const rng = mulberry32(4);
  for (const center of [{ x: 60, y: 60 }, { x: 3140, y: 3140 }, { x: 60, y: 3140 }]) {
    for (let i = 0; i < 100; i++) {
      const p = findSpawnPosition(rng, { center, minR: 400, maxR: 640, bounds: WORLD, margin: 40, tries: 60 });
      if (p) assert.ok(distSq(p.x, p.y, center.x, center.y) >= 400 * 400 - 1);
    }
  }
  const everything = [{ x: 1600, y: 1600, w: 10000, h: 10000 }];
  assert.equal(findSpawnPosition(rng, { center: { x: 1600, y: 1600 }, minR: 400, maxR: 640, bounds: WORLD, margin: 40, obstacles: everything }), null);
});

// ============================================================ EnemySpawner
function makeSpawner({ active = 0, byType = {}, failSpawn = false } = {}) {
  const bus = makeBus();
  const spawned = [];
  const markers = [];
  const enemies = {
    activeCount: active,
    countActiveByType: (t) => byType[t] ?? 0,
    spawn(type, x, y, mods) { if (failSpawn) return null; const e = { type, x, y, mods }; spawned.push(e); this.activeCount++; return e; },
  };
  const effects = { spawnMarker: (x, y, ms) => markers.push([x, y, ms]) };
  const player = { body: { center: { x: 1600, y: 1600 } } };
  const sp = new EnemySpawner({ player, enemies, effects, bus, rng: mulberry32(2) });
  return { sp, bus, spawned, markers, enemies };
}
const mods = (extra = {}) => ({ ...difficultyFor(3, 0), waveNumber: 3, ...extra });

test('EnemySpawner: muestra el indicador y genera al enemigo después, con la dificultad aplicada', () => {
  const s = makeSpawner();
  assert.equal(s.sp.requestSpawn('zombie', mods()), true);
  assert.equal(s.markers.length, 1);
  assert.equal(s.markers[0][2], SPAWNING.indicatorMs);
  assert.equal(s.spawned.length, 0, 'todavía no ha aparecido');
  assert.equal(s.sp.pendingCount, 1);
  s.sp.update(SPAWNING.indicatorMs - 10);
  assert.equal(s.spawned.length, 0);
  s.sp.update(20);
  assert.equal(s.spawned.length, 1);
  assert.equal(s.spawned[0].mods.waveNumber, 3);
  assert.equal(s.spawned[0].type, 'zombie');
  assert.equal(s.sp.pendingCount, 0);
  const d = Math.sqrt(distSq(s.spawned[0].x, s.spawned[0].y, 1600, 1600));
  assert.ok(d >= SPAWNING.minRadius, 'nunca encima del jugador');
});

test('EnemySpawner: respeta el límite total (incluye apariciones pendientes) y el de cada tipo', () => {
  const m = mods({ maxAlive: 5 });
  const s = makeSpawner({ active: 3 });
  assert.equal(s.sp.requestSpawn('zombie', m), true);
  assert.equal(s.sp.requestSpawn('zombie', m), true);
  assert.equal(s.sp.requestSpawn('zombie', m), false, '3 vivos + 2 pendientes = tope 5');

  const capped = makeSpawner({ byType: { skeleton: TYPE_CAPS.skeleton } });
  assert.equal(capped.sp.requestSpawn('skeleton', mods()), false, 'tope de esqueletos');
  assert.equal(capped.sp.requestSpawn('zombie', mods()), true, 'otros tipos siguen pudiendo');

  const pend = makeSpawner({ byType: { creeper: TYPE_CAPS.creeper - 1 } });
  assert.equal(pend.sp.requestSpawn('creeper', mods()), true);
  assert.equal(pend.sp.requestSpawn('creeper', mods()), false, 'cuenta también a los pendientes');
});

test('EnemySpawner: si no hay hueco en el pool avisa para que la oleada no se atasque', () => {
  const s = makeSpawner({ failSpawn: true });
  s.sp.requestSpawn('zombie', mods({ waveNumber: 7 }));
  s.sp.update(SPAWNING.indicatorMs + 1);
  const removed = s.bus.log.filter((e) => e[0] === 'enemy-removed');
  assert.equal(removed.length, 1);
  assert.equal(removed[0][1].waveNumber, 7);
});

test('EnemySpawner: no genera dentro de obstáculos', () => {
  const bus = makeBus();
  const obstacles = [];
  // Un mundo casi lleno de obstáculos salvo una franja: debe respetarlos todos
  for (let x = 0; x <= 3200; x += 40) for (let y = 0; y <= 3200; y += 40) if (!(x > 2000 && x < 2300)) obstacles.push({ x, y, w: 30, h: 30 });
  const out = [];
  const sp = new EnemySpawner({
    player: { body: { center: { x: 1600, y: 1600 } } },
    enemies: { activeCount: 0, countActiveByType: () => 0, spawn: (t, x, y) => { out.push({ x, y }); return {}; } },
    effects: { spawnMarker() {} }, bus, obstacles, rng: mulberry32(5), cfg: { ...SPAWNING, tries: 400 },
  });
  for (let i = 0; i < 30; i++) sp.requestSpawn('zombie', mods());
  sp.update(1000);
  assert.ok(out.length > 0);
  for (const p of out) assert.ok(!obstacles.some((o) => Math.abs(p.x - o.x) <= o.w / 2 + SPAWNING.obstaclePadding && Math.abs(p.y - o.y) <= o.h / 2 + SPAWNING.obstaclePadding));
});

// ============================================================ Comportamiento: araña
test('Araña: se acerca más deprisa que un zombie y se mueve en zigzag', () => {
  const cfg = ENEMIES.spider.ai;
  const brain = new SpiderBrain(cfg, mulberry32(1));
  let x = 0, y = 0;
  const target = { x: 5000, y: 0 }; // lejos: sin embestidas
  let maxLateral = 0, speedSum = 0, steps = 0;
  for (let i = 0; i < 300; i++) {
    const dx = target.x - x, dy = target.y - y;
    const out = brain.step(16, dx, dy, Math.hypot(dx, dy));
    x += out.vx * ENEMIES.spider.speed * 0.016;
    y += out.vy * ENEMIES.spider.speed * 0.016;
    maxLateral = Math.max(maxLateral, Math.abs(y));
    speedSum += Math.hypot(out.vx, out.vy);
    steps++;
  }
  assert.ok(maxLateral > 8, `zigzag lateral de ${maxLateral.toFixed(1)} px`);
  assert.ok(Math.abs(speedSum / steps - 1) < 0.01, 'el zigzag no cambia la velocidad total');
  assert.ok(x / (300 * 0.016) > ENEMIES.zombie.speed * 1.0, 'avanza más rápido que un zombie');
});

test('Araña: se abalanza (recta y más rápida) solo cuando está cerca', () => {
  const cfg = ENEMIES.spider.ai;
  const far = new SpiderBrain(cfg, mulberry32(2));
  for (let i = 0; i < 600; i++) assert.equal(far.step(16, cfg.lungeRange + 200, 0, cfg.lungeRange + 200).lunging, false);

  const near = new SpiderBrain(cfg, mulberry32(2));
  let lunged = 0, speed = 0, straight = true;
  for (let i = 0; i < 600; i++) {
    const out = near.step(16, 150, 0, 150);
    if (out.lunging) { lunged++; speed = Math.hypot(out.vx, out.vy); if (Math.abs(out.vy) > 1e-9) straight = false; }
  }
  assert.ok(lunged > 0, 'embiste');
  assert.ok(Math.abs(speed - cfg.lungeSpeedMult) < 1e-9);
  assert.ok(straight, 'la embestida va en línea recta');
  assert.ok(lunged * 16 < 600 * 16 * 0.5, 'no embiste todo el rato');
});

// ============================================================ Comportamiento: esqueleto
test('Esqueleto: mantiene la distancia (retrocede / se acerca / se desplaza de lado)', () => {
  const cfg = ENEMIES.skeleton.ai;
  const b = new SkeletonBrain(cfg, mulberry32(3));
  b.cooldown = 1e9; // sin disparar: aislar el movimiento
  let out = b.step(16, cfg.keepMin - 50, 0, cfg.keepMin - 50);
  assert.ok(out.vx < 0, 'demasiado cerca: se aleja del jugador');
  out = b.step(16, cfg.keepMax + 80, 0, cfg.keepMax + 80);
  assert.ok(out.vx > 0, 'demasiado lejos: se acerca');
  out = b.step(16, (cfg.keepMin + cfg.keepMax) / 2, 0, (cfg.keepMin + cfg.keepMax) / 2);
  assert.ok(Math.abs(out.vx) < 1e-9 && Math.abs(out.vy) > 0.1, 'a buena distancia: de lado');

  // Simulación: partiendo pegado al jugador termina a una distancia cómoda
  const sim = new SkeletonBrain(cfg, mulberry32(4));
  sim.cooldown = 1e9;
  let sx = 40, sy = 0; // esqueleto casi encima del jugador (que está en el origen)
  for (let i = 0; i < 900; i++) {
    const o = sim.step(16, -sx, -sy, Math.hypot(sx, sy));
    sx += o.vx * ENEMIES.skeleton.speed * 0.016;
    sy += o.vy * ENEMIES.skeleton.speed * 0.016;
  }
  const finalDist = Math.hypot(sx, sy);
  assert.ok(finalDist >= cfg.keepMin - 10 && finalDist <= cfg.keepMax + 10, `distancia final ${finalDist.toFixed(0)}`);

  // Y desde lejos se acerca hasta la misma franja
  const far = new SkeletonBrain(cfg, mulberry32(4));
  far.cooldown = 1e9;
  sx = 600; sy = 0;
  for (let i = 0; i < 900; i++) {
    const o = far.step(16, -sx, -sy, Math.hypot(sx, sy));
    sx += o.vx * ENEMIES.skeleton.speed * 0.016;
    sy += o.vy * ENEMIES.skeleton.speed * 0.016;
  }
  assert.ok(Math.hypot(sx, sy) <= cfg.keepMax + 10, 'se acerca hasta su distancia de tiro');
});

test('Esqueleto: apunta (se detiene) y dispara tras el tiempo de preparación, con recarga', () => {
  const cfg = ENEMIES.skeleton.ai;
  const b = new SkeletonBrain(cfg, mulberry32(5));
  b.cooldown = 0;
  const dist = 220;
  let t = 0, aimingStart = null, shots = [];
  for (let i = 0; i < 2000; i++) {
    const out = b.step(16, dist, 0, dist);
    t += 16;
    if (out.aiming && aimingStart === null) aimingStart = t;
    if (out.aiming) { assert.equal(out.vx, 0); assert.equal(out.vy, 0); }
    if (out.shoot) { shots.push(t); aimingStart = null; }
  }
  assert.ok(shots.length >= 2, `disparos: ${shots.length}`);
  const gap = shots[1] - shots[0];
  assert.ok(gap >= cfg.windupMs + cfg.cooldownMs * 0.85 - 20, `intervalo ${gap} ms`);
  assert.ok(gap <= cfg.windupMs + cfg.cooldownMs * 1.15 + 40);
});

test('Esqueleto: no dispara fuera de su alcance y el aviso dura windupMs', () => {
  const cfg = ENEMIES.skeleton.ai;
  const b = new SkeletonBrain(cfg, mulberry32(6));
  b.cooldown = 0;
  for (let i = 0; i < 200; i++) assert.equal(b.step(16, cfg.shootRange + 100, 0, cfg.shootRange + 100).shoot, false);
  const c = new SkeletonBrain(cfg, mulberry32(6));
  c.cooldown = 0;
  let aimMs = 0, shot = false;
  for (let i = 0; i < 200 && !shot; i++) {
    const out = c.step(16, 200, 0, 200);
    if (out.aiming) aimMs += 16;
    shot = out.shoot;
  }
  assert.ok(shot);
  assert.ok(Math.abs(aimMs - cfg.windupMs) <= 32, `aviso de ${aimMs} ms`);
});

// ============================================================ Comportamiento: creeper
test('Creeper: se acerca, enciende la mecha cerca y explota tras fuseMs', () => {
  const cfg = ENEMIES.creeper.ai;
  const c = new CreeperBrain(cfg);
  let out = c.step(16, 300, 0, 300);
  assert.ok(out.vx > 0 && !out.fusing, 'lejos: se acerca');
  out = c.step(16, cfg.triggerRange - 5, 0, cfg.triggerRange - 5);
  assert.ok(out.fusing && out.vx === 0 && out.vy === 0, 'cerca: se detiene y enciende la mecha');

  let t = 16, ratios = [], exploded = false;
  while (t < cfg.fuseMs + 100 && !exploded) {
    out = c.step(16, 40, 0, 40);
    t += 16;
    ratios.push(out.fuseRatio);
    exploded = out.explode;
  }
  assert.ok(exploded);
  assert.ok(Math.abs(t - cfg.fuseMs) <= 32, `explota a los ${t} ms`);
  assert.ok(ratios.every((r, i) => i === 0 || r >= ratios[i - 1]), 'la mecha avanza de forma continua');
  assert.equal(c.fusing, false, 'queda listo para reutilizarse');
});

test('Creeper: si el jugador se aleja, la mecha se apaga y no hay explosión', () => {
  const cfg = ENEMIES.creeper.ai;
  const c = new CreeperBrain(cfg);
  c.step(16, 50, 0, 50);
  for (let i = 0; i < 20; i++) c.step(16, 50, 0, 50);
  assert.ok(c.fusing && c.fuse > 0);
  const out = c.step(16, cfg.abortRange + 10, 0, cfg.abortRange + 10);
  assert.equal(out.aborted, true);
  assert.equal(c.fusing, false);
  assert.equal(c.fuse, 0, 'la mecha se reinicia');
  let boom = false;
  for (let i = 0; i < 200; i++) boom = boom || c.step(16, cfg.abortRange + 50, 0, cfg.abortRange + 50).explode;
  assert.equal(boom, false);
});

test('Creeper: el jugador puede esquivar la explosión corriendo (reacción posible)', () => {
  const cfg = ENEMIES.creeper.ai;
  // Caso 1: huye lejos → la mecha se apaga (o, si explota, no le alcanza)
  const run = (stopAt) => {
    const c = new CreeperBrain(cfg);
    let playerX = cfg.triggerRange - 4; // pegado al creeper (que está en x=0)
    let dmg = 0, exploded = false, aborted = false;
    for (let t = 0; t < cfg.fuseMs + 200; t += 16) {
      if (playerX < stopAt) playerX += PLAYER.speed * 0.016 * 0.6; // corre al 60% de su velocidad
      const out = c.step(16, playerX, 0, playerX);
      aborted = aborted || out.aborted;
      if (out.explode) { exploded = true; dmg = explosionDamage(playerX, cfg, PLAYER.hitRadius); }
    }
    return { dmg, exploded, aborted };
  };
  const flee = run(1000);
  assert.equal(flee.exploded, false, 'huyendo lejos no explota');
  assert.equal(flee.aborted, true);
  // Caso 2: solo sale del radio de la explosión (sigue en rango de mecha) → explota sin dañarle
  const justOut = run(cfg.radius + PLAYER.hitRadius + 8);
  assert.equal(justOut.exploded, true);
  assert.equal(justOut.dmg, 0, 'sin daño');
  // y si se queda quieto, sí lo recibe
  const d = explosionDamage(cfg.triggerRange - 4, cfg, PLAYER.hitRadius);
  assert.ok(d > 0 && d <= cfg.damage);
});

test('Creeper: el daño de explosión decae con la distancia y es 0 fuera del radio', () => {
  const cfg = ENEMIES.creeper.ai;
  assert.equal(explosionDamage(0, cfg), cfg.damage);
  assert.ok(explosionDamage(cfg.radius, cfg) < explosionDamage(10, cfg));
  assert.ok(Math.abs(explosionDamage(cfg.radius, cfg) - cfg.damage * (1 - cfg.falloff)) < 1e-9);
  assert.equal(explosionDamage(cfg.radius + 50, cfg), 0);
  assert.ok(explosionDamage(cfg.radius + 5, cfg, 11) > 0, 'cuenta el tamaño del jugador');
});

// ============================================================ Proyectiles
function makeProjectiles({ obstacles = [], player = { x: 500, y: 0 }, max = 40 } = {}) {
  const calls = { damage: [], impacts: [] };
  const combat = { damagePlayer: (amount) => { calls.damage.push(amount); return amount; } };
  const effects = { impact: (x, y) => calls.impacts.push([x, y]) };
  const p = { body: { center: { x: player.x, y: player.y } } };
  const ps = new ProjectileSystem(fakeScene(), { player: p, combat, effects, obstacles, max });
  const run = (ms) => { for (let t = 0; t < ms; t += 16) ps.update(16); };
  return { ps, calls, run, player: p };
}

test('Proyectiles: vuelan, impactan al jugador una sola vez y desaparecen', () => {
  const w = makeProjectiles();
  const a = w.ps.fire({ x: 0, y: 0, angle: 0, speed: 235, damage: 7, range: 600 });
  assert.ok(a.active);
  w.run(300);
  assert.ok(a.px > 50 && w.calls.damage.length === 0, 'en vuelo');
  w.run(3000);
  assert.deepEqual(w.calls.damage, [7], 'un único impacto con su daño');
  assert.equal(a.active, false);
  assert.equal(w.ps.active, 0);
  assert.equal(w.calls.impacts.length, 1);
});

test('Proyectiles: fallan si el jugador se aparta y caducan al llegar a su alcance', () => {
  const w = makeProjectiles();
  w.ps.fire({ x: 0, y: 0, angle: 0, speed: 235, damage: 7, range: 520 });
  w.run(200);
  w.player.body.center.y = 120; // se aparta
  w.run(4000);
  assert.equal(w.calls.damage.length, 0);
  assert.equal(w.ps.active, 0, 'caducó');
});

test('Proyectiles: los árboles y rocas bloquean las flechas (incluso a gran velocidad)', () => {
  const wall = [{ x: 250, y: 0, w: 12, h: 10 }];
  for (const speed of [235, 900]) {
    const w = makeProjectiles({ obstacles: wall });
    w.ps.fire({ x: 0, y: 0, angle: 0, speed, damage: 7, range: 900 });
    w.run(3000);
    assert.equal(w.calls.damage.length, 0, `velocidad ${speed}: el obstáculo da cobertura`);
    assert.equal(w.calls.impacts.length, 1);
    assert.equal(w.ps.active, 0);
  }
  const fuera = makeProjectiles({ obstacles: [{ x: 250, y: 200, w: 12, h: 10 }] });
  fuera.ps.fire({ x: 0, y: 0, angle: 0, speed: 235, damage: 7, range: 900 });
  fuera.run(3000);
  assert.equal(fuera.calls.damage.length, 1, 'un obstáculo fuera de la trayectoria no bloquea');
});

test('Proyectiles: apuntan en cualquier dirección y respetan el pool', () => {
  const w = makeProjectiles({ player: { x: 0, y: 300 }, max: 3 });
  const a = w.ps.fire({ x: 0, y: 0, angle: Math.PI / 2, speed: 235, damage: 5, range: 600 });
  assert.ok(Math.abs(a.rotation - Math.PI / 2) < 1e-9);
  w.run(3000);
  assert.equal(w.calls.damage.length, 1, 'hacia abajo también impacta');

  const shots = [0, 1, 2, 3, 4].map(() => w.ps.fire({ x: -1000, y: -1000, angle: 0, speed: 100, damage: 1, range: 100 }));
  assert.equal(shots.filter(Boolean).length, 3, 'nunca más del máximo');
  assert.equal(w.ps.pool.length, 3);
  w.ps.clear();
  assert.equal(w.ps.active, 0);
  assert.ok(w.ps.fire({ x: 0, y: 0, angle: 0, speed: 100, damage: 1, range: 100 }), 'se reutilizan');
  assert.equal(w.ps.pool.length, 3);
});

// ============================================================ Combate unificado
function makeCombat(player) {
  const bus = makeBus();
  const effects = { hits: [], playerHit() { this.hits.push('player'); }, enemyHit() {} };
  const scene = { physics: { add: { collider() {} } } };
  const combat = new CombatSystem(scene, { player, enemies: { group: { getChildren: () => [] } }, effects, bus });
  return { combat, bus, effects };
}

test('CombatSystem.damagePlayer: único punto de daño, con eventos y muerte', () => {
  let hp = 10;
  const player = { dead: false, x: 0, y: 0, takeDamage(a) { if (hp <= 0) return 0; hp -= a; if (hp <= 0) this.dead = true; return a; } };
  const { combat, bus } = makeCombat(player);
  assert.equal(combat.damagePlayer(4), 4);
  assert.equal(bus.count('player-damaged'), 1);
  assert.equal(bus.count('player-died'), 0);
  assert.equal(combat.damagePlayer(9), 9);
  assert.equal(bus.count('player-died'), 1);
  assert.equal(combat.damagePlayer(5), 0, 'invulnerable / muerto: sin efecto');
  assert.equal(bus.count('player-damaged'), 2);
});

test('CombatSystem: esqueletos y creepers no hacen daño por contacto; los demás escalan con la dificultad', () => {
  let called = 0;
  const player = { dead: false, x: 0, y: 0, takeDamage(a) { called += a; return a; } };
  const { combat } = makeCombat(player);
  combat.onPlayerTouchesEnemy(player, { active: true, stats: ENEMIES.skeleton, contactDamage: 0 });
  combat.onPlayerTouchesEnemy(player, { active: true, stats: ENEMIES.creeper });
  assert.equal(called, 0);
  combat.onPlayerTouchesEnemy(player, { active: true, stats: ENEMIES.zombie, contactDamage: ENEMIES.zombie.contactDamage * 1.5 });
  assert.equal(called, ENEMIES.zombie.contactDamage * 1.5);
});

test('CombatSystem: matar a un enemigo emite kill (XP) y removed (oleada)', () => {
  const player = { dead: false, x: 0, y: 0, takeDamage: () => 1 };
  const { combat, bus } = makeCombat(player);
  const e = { active: true, stats: ENEMIES.spider, body: { center: { x: 1, y: 1 } }, takeDamage: () => true };
  combat.damageEnemy(e, 99, 0, 0);
  assert.equal(bus.count('enemy-killed'), 1);
  assert.equal(bus.count('enemy-removed'), 1);
  const alive = { ...e, takeDamage: () => false };
  combat.damageEnemy(alive, 1, 0, 0);
  assert.equal(bus.count('enemy-removed'), 1, 'si sobrevive no se retira');
});

// ============================================================ Efectos
test('FxPool: ciclo de vida, interpolación y reutilización del más antiguo', () => {
  const pool = new FxPool(fakeScene(), 'blast_ring', 2, 5);
  const a = pool.spawn({ x: 1, y: 2, duration: 100, scaleFrom: 1, scaleTo: 3, alphaFrom: 1, alphaTo: 0 });
  pool.update(50);
  assert.ok(Math.abs(a.scale - 2) < 1e-9 && Math.abs(a.alpha - 0.5) < 1e-9);
  pool.update(60);
  assert.equal(a.active, false, 'termina solo');

  const first = pool.spawn({ x: 0, y: 0, duration: 1000 });
  pool.update(100);
  const second = pool.spawn({ x: 0, y: 0, duration: 1000 });
  pool.update(100);
  const third = pool.spawn({ x: 5, y: 5, duration: 1000 }); // lleno: reutiliza el más antiguo
  assert.equal(third, first);
  assert.notEqual(third, second);
});

// ============================================================ Simulación de balance
test('Balance: simulación de 6 minutos (oleadas + dificultad + experiencia)', () => {
  const bus = makeBus();
  const alive = [];
  const progression = new Progression();
  const levelTimes = [];
  const waveStarts = [];
  const caps = { maxAliveSeen: 0 };
  const ws = new WaveSystem({
    bus, rng: mulberry32(11),
    spawn: (type, m) => {
      if (alive.length >= m.maxAlive) return false;
      if (alive.filter((e) => e.type === type).length >= TYPE_CAPS[type]) return false;
      alive.push({ type, mods: m, waveNumber: m.waveNumber, hp: ENEMIES[type].maxHealth * m.healthMult });
      caps.maxAliveSeen = Math.max(caps.maxAliveSeen, alive.length);
      return true;
    },
  });
  bus.on('wave-start', (w) => waveStarts.push(w.number));

  const efficiency = 0.6; // el jugador no acierta siempre (enemigos que se alejan, esquivan...)
  const hitsPerSec = (1000 / SWORD.cooldownMs) * 2 * efficiency;
  let hitBudget = 0;
  const DT = 100;
  for (let t = 0; t < 360000; t += DT) {
    ws.update(DT, t / 1000);
    hitBudget += (hitsPerSec * DT) / 1000;
    while (alive.length && hitBudget > 0) {
      const e = alive[0];
      const need = Math.ceil(e.hp / SWORD.damage);
      if (hitBudget < need) break;
      hitBudget -= need;
      alive.shift();
      for (let g = progression.addXp(ENEMIES[e.type].xp * e.mods.xpMult); g > 0; g--) levelTimes.push(t / 1000);
      bus.emit('enemy-removed', e);
    }
    if (!alive.length) hitBudget = Math.min(hitBudget, 3); // sin enemigos no se acumula "golpes"
  }

  assert.equal(waveStarts[0], 1);
  assert.deepEqual(waveStarts, waveStarts.map((_, i) => i + 1), 'las oleadas son consecutivas');
  assert.ok(waveStarts.length >= 4 && waveStarts.length <= 10, `oleadas en 6 min: ${waveStarts.length}`);
  assert.ok(caps.maxAliveSeen <= DIFFICULTY.maxAlive.max, 'respeta el límite de enemigos simultáneos');
  assert.ok(levelTimes.length >= 6 && levelTimes.length <= 20, `niveles en 6 min: ${levelTimes.length}`);
  assert.ok(levelTimes[0] <= 40, `primer nivel a los ${levelTimes[0]} s`);
  const gaps = levelTimes.slice(1).map((t, i) => t - levelTimes[i]);
  const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  assert.ok(avg >= 8, `el menú de mejoras no aparece constantemente (media ${avg.toFixed(1)} s)`);
  console.log(`      · 6 min: oleada ${waveStarts[waveStarts.length - 1]}, nivel ${progression.level}, 1.º nivel a los ${levelTimes[0].toFixed(0)} s, media ${avg.toFixed(1)} s entre niveles`);
});

done();
