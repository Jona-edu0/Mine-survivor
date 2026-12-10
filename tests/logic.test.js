// Pruebas de la lógica pura (sin Phaser ni navegador): `npm test`
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Health from '../src/game/components/Health.js';
import { wrapAngle, mulberry32, distSq } from '../src/game/utils/math.js';
import { formatTime } from '../src/game/utils/format.js';
import { validateSprite } from '../src/game/utils/PixelArt.js';
import { SPRITES } from '../src/game/utils/spriteData.js';
import { generateLayout } from '../src/game/systems/WorldLayout.js';
import CombatSystem from '../src/game/systems/CombatSystem.js';
import { Sfx } from '../src/game/utils/Sfx.js';
import { Settings } from '../src/game/utils/Settings.js';
import { WORLD, ZOMBIE, SWORD, PLAYER, XP, GAME } from '../src/game/config.js';
import Progression, { xpRequired } from '../src/game/components/Progression.js';
import PlayerStats from '../src/game/components/PlayerStats.js';
import UpgradeSystem from '../src/game/systems/UpgradeSystem.js';
import ExperienceSystem, { orbTint, orbScale } from '../src/game/systems/ExperienceSystem.js';
import { UPGRADES, FALLBACK_UPGRADES, STAT_INFO } from '../src/game/data/upgrades.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}\n${err.stack}`);
    process.exitCode = 1;
  }
}

// ---------------------------------------------------------------- Health
test('Health: daño, muerte e invulnerabilidad', () => {
  const h = new Health(100);
  assert.equal(h.canTakeDamage(0), true);
  assert.equal(h.damage(30), false);
  assert.equal(h.current, 70);
  h.setInvulnerable(1000, 800);
  assert.equal(h.canTakeDamage(1500), false, 'invulnerable a mitad de ventana');
  assert.equal(h.canTakeDamage(1800), true, 'vulnerable al terminar la ventana');
  assert.equal(h.damage(500), true);
  assert.equal(h.current, 0, 'no baja de cero');
  assert.equal(h.canTakeDamage(99999), false, 'un muerto no recibe daño');
  h.reset();
  assert.equal(h.current, 100);
});

test('Health: curar no supera el máximo', () => {
  const h = new Health(50);
  h.damage(10);
  h.heal(999);
  assert.equal(h.current, 50);
});

// ---------------------------------------------------------------- Utilidades
test('wrapAngle normaliza a [-PI, PI]', () => {
  assert.ok(Math.abs(wrapAngle(3 * Math.PI) - Math.PI) < 1e-9 || Math.abs(wrapAngle(3 * Math.PI) + Math.PI) < 1e-9);
  assert.ok(Math.abs(wrapAngle(-4) - (-4 + 2 * Math.PI)) < 1e-9);
  assert.ok(Math.abs(wrapAngle(0.5) - 0.5) < 1e-9);
});

test('mulberry32 es determinista', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  for (let i = 0; i < 10; i++) assert.equal(a(), b());
});

test('formatTime', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(65_900), '01:05');
  assert.equal(formatTime(-5), '00:00');
});

// ---------------------------------------------------------------- Sprites
test('Todos los sprites son rectangulares y usan solo colores de su paleta', () => {
  for (const [name, def] of Object.entries(SPRITES)) {
    assert.deepEqual(validateSprite(name, def.rows, def.palette), [], name);
  }
});

test('validateSprite detecta filas desiguales y colores sin definir', () => {
  assert.ok(validateSprite('x', ['AB', 'A'], { A: '#fff', B: '#000' }).length > 0);
  assert.ok(validateSprite('x', ['AZ'], { A: '#fff' }).length > 0);
});

test('Los frames de animación comparten tamaño', () => {
  const size = (k) => [SPRITES[k].rows[0].length, SPRITES[k].rows.length];
  assert.deepEqual(size('player_0'), size('player_1'));
  assert.deepEqual(size('player_0'), size('player_idle'));
  assert.deepEqual(size('zombie_0'), size('zombie_1'));
});

// ---------------------------------------------------------------- Mapa
test('Layout del mapa: zona segura, límites y separación mínima', () => {
  const start = { x: WORLD.width / 2, y: WORLD.height / 2 };
  for (const seed of [1, 7, 1234, 99999]) {
    const items = generateLayout(mulberry32(seed), WORLD, start);
    const solids = items.filter((i) => ['tree', 'rock', 'ore'].includes(i.type));
    assert.ok(solids.length > 150, `suficientes sólidos (seed ${seed}): ${solids.length}`);

    for (const i of items.filter((it) => !['dirt', 'stone', 'flower'].includes(it.type))) {
      assert.ok(distSq(i.x, i.y, start.x, start.y) >= WORLD.safeRadius ** 2 - 4, `${i.type} fuera de zona segura`);
    }
    for (const i of items) {
      assert.ok(i.x >= WORLD.margin - 1 && i.x <= WORLD.width - WORLD.margin + 1, 'x dentro de límites');
      assert.ok(i.y >= WORLD.margin - 1 && i.y <= WORLD.height - WORLD.margin + 1, 'y dentro de límites');
    }
    // Pasillos transitables: ningún par de sólidos más cerca que su separación (con tolerancia de redondeo)
    for (let a = 0; a < solids.length; a++) {
      for (let b = a + 1; b < solids.length; b++) {
        const min = Math.min(WORLD.spacing.tree, WORLD.spacing.rock, WORLD.spacing.ore) - 2;
        assert.ok(distSq(solids[a].x, solids[a].y, solids[b].x, solids[b].y) >= min * min, 'sólidos demasiado juntos');
      }
    }
  }
});

test('Los sólidos tienen collider definido y los huecos son más anchos que el jugador', () => {
  for (const t of ['tree', 'rock', 'ore']) assert.ok(WORLD.colliders[t]);
  const gap = WORLD.spacing.tree - WORLD.colliders.tree.w;
  assert.ok(gap > PLAYER.hitRadius * 2 * 2, `hueco ${gap}px debe superar 2x el diámetro del jugador`);
});

// ---------------------------------------------------------------- Combate
function fakeEnemy(x, y, { active = true, hp = ZOMBIE.maxHealth } = {}) {
  return {
    active,
    hp,
    stats: ZOMBIE,
    body: { center: { x, y } },
    lastKnock: null,
    takeDamage(amount, kx, ky) {
      this.hp -= amount;
      this.lastKnock = [kx, ky];
      if (this.hp <= 0) this.active = false;
      return this.hp <= 0;
    },
  };
}

function makeCombat(enemies) {
  const events = [];
  const effects = { hits: [], enemyHit(...a) { this.hits.push(a); }, playerHit() {} };
  const bus = { emit: (name, payload) => events.push([name, payload]) };
  const scene = { physics: { add: { collider() {} } } };
  const combat = new CombatSystem(scene, { player: {}, enemies: { group: { getChildren: () => enemies } }, effects, bus });
  return { combat, events, effects };
}

test('findNearestEnemy: elige el más cercano, ignora inactivos y fuera de alcance', () => {
  const near = fakeEnemy(60, 0);
  const far = fakeEnemy(100, 0);
  const dead = fakeEnemy(10, 0, { active: false });
  const outside = fakeEnemy(1000, 0);
  const { combat } = makeCombat([far, dead, outside, near]);
  assert.equal(combat.findNearestEnemy(0, 0, SWORD.range), near);
  assert.equal(makeCombat([outside]).combat.findNearestEnemy(0, 0, SWORD.range), null);
});

test('damageInArc: golpea dentro del arco/alcance y no fuera', () => {
  const front = fakeEnemy(80, 0); // delante (ángulo 0)
  const frontDiag = fakeEnemy(60, 40); // ~34°, dentro de ±65°
  const behind = fakeEnemy(-80, 0); // detrás
  const side = fakeEnemy(0, 80); // 90°, fuera del arco
  const tooFar = fakeEnemy(SWORD.range + ZOMBIE.hitRadius + 20, 0);
  const arc = (SWORD.arcDeg * Math.PI) / 180;
  const { combat } = makeCombat([front, frontDiag, behind, side, tooFar]);

  const hits = combat.damageInArc(0, 0, 0, SWORD.range, arc, SWORD.damage, SWORD.knockback);
  assert.equal(hits, 2);
  assert.equal(front.hp, ZOMBIE.maxHealth - SWORD.damage);
  assert.equal(frontDiag.hp, ZOMBIE.maxHealth - SWORD.damage);
  for (const e of [behind, side, tooFar]) assert.equal(e.hp, ZOMBIE.maxHealth, 'no debía recibir daño');
  assert.ok(front.lastKnock[0] > 0, 'empuje alejándose del jugador');
});

test('damageInArc: un enemigo pegado al jugador siempre es golpeado', () => {
  const adjacent = fakeEnemy(-10, 5);
  const { combat } = makeCombat([adjacent]);
  assert.equal(combat.damageInArc(0, 0, 0, SWORD.range, 1, SWORD.damage, 0), 1);
});

test('Un zombie muere en ceil(vida/daño) golpes y emite enemy-killed una sola vez', () => {
  const z = fakeEnemy(50, 0);
  const { combat, events } = makeCombat([z]);
  const arc = (SWORD.arcDeg * Math.PI) / 180;
  const needed = Math.ceil(ZOMBIE.maxHealth / SWORD.damage);
  for (let i = 0; i < needed + 2; i++) combat.damageInArc(0, 0, 0, SWORD.range, arc, SWORD.damage, 0);
  assert.equal(z.hp <= 0, true);
  assert.equal(events.filter(([n]) => n === 'enemy-killed').length, 1);
});

test('Contacto: el daño respeta la invulnerabilidad y avisa de la muerte', () => {
  const events = [];
  const bus = { emit: (n) => events.push(n) };
  const effects = { playerHit() {}, enemyHit() {} };
  const scene = { physics: { add: { collider() {} } } };
  let calls = 0;
  const player = {
    dead: false, x: 0, y: 0,
    takeDamage(a) { calls++; if (calls === 1) return true; if (calls === 2) { this.dead = true; return true; } return false; },
  };
  const combat = new CombatSystem(scene, { player, enemies: { group: {} }, effects, bus });
  const zombie = { active: true, stats: ZOMBIE };
  combat.onPlayerTouchesEnemy(player, zombie);
  combat.onPlayerTouchesEnemy(player, zombie);
  combat.onPlayerTouchesEnemy(player, zombie); // invulnerable: sin evento
  assert.deepEqual(events, ['player-damaged', 'player-damaged', 'player-died']);
  combat.onPlayerTouchesEnemy(player, { active: false, stats: ZOMBIE });
  assert.equal(calls, 3, 'enemigo inactivo no cuenta');
});

// ---------------------------------------------------------------- Spawn
// ---------------------------------------------------------------- Balance
// ---------------------------------------------------------------- Sonido
function fakeAudioContext(state = 'running') {
  const log = { osc: 0, src: 0, gain: 0, resumed: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = (extra = {}) => ({ connect: (n) => n, ...extra });
  return {
    state,
    currentTime: 10,
    sampleRate: 8000,
    destination: {},
    log,
    createGain() { log.gain++; return node({ gain: param() }); },
    createOscillator() { log.osc++; return node({ frequency: param(), type: '', start() {}, stop() {} }); },
    createBiquadFilter() { return node({ frequency: param(), Q: param(), type: '' }); },
    createBufferSource() { log.src++; return node({ buffer: null, start() {}, stop() {} }); },
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    resume() { log.resumed++; return Promise.resolve(); },
  };
}

test('Sfx: sin contexto de audio no falla', () => {
  assert.equal(Sfx.init({}), false);
  assert.equal(Sfx.init(undefined), false);
  Sfx.play('click'); // no debe lanzar
});

test('Sfx: contexto bloqueado pide reanudarse y no programa sonidos', () => {
  const c = fakeAudioContext('suspended');
  assert.equal(Sfx.init({ context: c }), true);
  Sfx.play('click');
  assert.equal(c.log.resumed, 1);
  assert.equal(c.log.osc, 0);
});

test('Sfx: reproduce, limita repeticiones y respeta volumen 0', () => {
  const c = fakeAudioContext('running');
  Sfx.init({ context: c });
  Sfx.play('hit');
  const first = c.log.osc;
  assert.ok(first > 0, 'creó osciladores');
  Sfx.play('hit'); // mismo instante: se descarta
  assert.equal(c.log.osc, first, 'respeta el intervalo mínimo');
  c.currentTime += 1;
  Sfx.play('hit');
  assert.ok(c.log.osc > first, 'suena de nuevo pasado el intervalo');

  const before = c.log.osc;
  Settings.set('volume', 0);
  c.currentTime += 5;
  Sfx.play('swing');
  assert.equal(c.log.osc, before, 'volumen 0 = silencio');
  Settings.set('volume', 0.75);
});

test('Sfx: todos los sonidos se construyen sin errores', () => {
  const c = fakeAudioContext('running');
  Sfx.init({ context: c });
  for (const name of Sfx.names) {
    c.currentTime += 10;
    Sfx.play(name);
  }
  assert.ok(c.log.osc + c.log.src >= Sfx.names.length);
  Sfx.play('no-existe'); // desconocido: se ignora
});

// ================================================================ ETAPA 2
// ---------------------------------------------------------------- Progresión
test('xpRequired: crece estrictamente y el primer nivel es accesible', () => {
  let prev = 0;
  for (let l = 1; l <= 60; l++) {
    const r = xpRequired(l);
    assert.ok(r > prev, `nivel ${l}: ${r} debe superar ${prev}`);
    prev = r;
  }
  assert.ok(xpRequired(1) <= ZOMBIE.xp * 4, 'el primer nivel exige como máximo ~4 zombies');
});

test('Progression: sube de nivel, arrastra el sobrante y no pierde experiencia', () => {
  const p = new Progression();
  assert.equal(p.level, 1);
  assert.equal(p.addXp(xpRequired(1) - 1), 0);
  assert.equal(p.level, 1);
  assert.equal(p.addXp(1 + 4), 1);
  assert.equal(p.level, 2);
  assert.ok(Math.abs(p.xp - 4) < 1e-9, 'el sobrante pasa al nivel siguiente');
  assert.equal(p.addXp(0), 0);
  assert.equal(p.addXp(-5), 0, 'no admite experiencia negativa');
});

test('Progression: varios niveles de golpe y conservación del total', () => {
  const p = new Progression();
  const gained = p.addXp(100);
  assert.equal(gained, 3, '15 + 26 + 39 = 80 → tres niveles');
  assert.equal(p.level, 4);
  assert.ok(Math.abs(p.xp - 20) < 1e-9);
  // total = suma de requisitos superados + sobrante
  const spent = [1, 2, 3].reduce((sum, l) => sum + xpRequired(l), 0);
  assert.ok(Math.abs(p.total - (spent + p.xp)) < 1e-9, 'ninguna experiencia se pierde');
  assert.ok(p.ratio >= 0 && p.ratio < 1);
});

// ---------------------------------------------------------------- Mejoras: datos
test('Definiciones de mejoras: válidas y completas', () => {
  const ids = new Set();
  for (const def of [...UPGRADES, ...FALLBACK_UPGRADES]) {
    assert.ok(!ids.has(def.id), `id repetido: ${def.id}`);
    ids.add(def.id);
    for (const k of ['name', 'icon', 'type', 'description', 'levels']) assert.ok(def[k], `${def.id} sin ${k}`);
    assert.ok(['stat', 'weapon', 'consumable'].includes(def.type));
    assert.ok(SPRITES[def.icon], `${def.id}: el icono ${def.icon} no existe`);
    assert.ok(def.levels.length >= 1 && (def.repeatable || def.levels.length >= 2));
    for (const effects of def.levels) for (const e of effects) {
      assert.ok(STAT_INFO[e.stat], `${def.id}: estadística desconocida ${e.stat}`);
      assert.ok(typeof e.value === 'number' && e.value > 0);
    }
  }
  assert.deepEqual(
    ['damage', 'attackSpeed', 'moveSpeed', 'maxHealth', 'pickupRadius', 'xpGain', 'defense', 'fortune', 'fire', 'multishot', 'electric', 'pierce'].filter((id) => !ids.has(id)),
    [], 'faltan mejoras pedidas',
  );
});

test('Los textos de las mejoras caben en las tarjetas', () => {
  const up = new UpgradeSystem(new PlayerStats());
  for (const def of [...UPGRADES, ...FALLBACK_UPGRADES]) {
    assert.ok(def.name.length * 11 <= 215, `${def.id}: nombre largo`);
    assert.ok(def.description.length <= 72, `${def.id}: descripción larga (${def.description.length})`);
    const maxLevels = def.repeatable ? 1 : def.levels.length;
    for (let l = 0; l < maxLevels; l++) {
      const v = up.describe(def);
      assert.ok(v.effectLines.length <= 3 && v.totalLines.length <= 2, `${def.id}: demasiadas líneas`);
      v.effectLines.forEach((t) => assert.ok(t.length <= 22, `${def.id}: "${t}" (${t.length})`));
      v.totalLines.forEach((t) => assert.ok(t.length <= 24, `${def.id}: "${t}" (${t.length})`));
      if (!def.repeatable) up.apply(def.id);
    }
  }
});

// ---------------------------------------------------------------- UpgradeSystem
test('UpgradeSystem: ofrece 3 mejoras distintas y respeta requisitos', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const up = new UpgradeSystem(new PlayerStats(), { rng: mulberry32(seed) });
    const picks = up.rollChoices(3, { playerLevel: 2, weaponTags: ['melee'] });
    assert.equal(picks.length, 3);
    assert.equal(new Set(picks.map((d) => d.id)).size, 3, 'distintas');
    const low = up.rollChoices(3, { playerLevel: 1, weaponTags: ['melee'] });
    assert.ok(!low.some((d) => d.id === 'defense'), 'nivel 1: sin requisitos superiores');
    const melee = up.rollChoices(12, { playerLevel: 9, weaponTags: ['melee'] });
    assert.ok(!melee.some((d) => d.id === 'multishot' || d.id === 'pierce'), 'sin armas de proyectil no hay Multidisparo ni Perforación');
    const bow = up.rollChoices(12, { playerLevel: 9, weaponTags: ['projectile', 'piercing'] });
    assert.equal(bow.filter((d) => d.id === 'multishot' || d.id === 'pierce').length, 2, 'con arco sí');
  }
});

test('UpgradeSystem: variedad (todas las mejoras pueden aparecer)', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const up = new UpgradeSystem(new PlayerStats(), { rng: mulberry32(seed) });
    up.rollChoices(3, { playerLevel: 9, weaponTags: ['melee', 'projectile', 'piercing', 'area'] }).forEach((d) => seen.add(d.id));
  }
  assert.equal(seen.size, UPGRADES.length);
});

test('UpgradeSystem: aplicar acumula efectos, sube niveles y respeta el máximo', () => {
  const stats = new PlayerStats();
  const up = new UpgradeSystem(stats);
  up.apply('damage');
  up.apply('damage');
  assert.equal(up.levelOf('damage'), 2);
  assert.ok(Math.abs(stats.damageMult - 1.2) < 1e-9);
  for (let i = 0; i < 3; i++) up.apply('damage');
  assert.throws(() => up.apply('damage'), /máximo/);
  assert.throws(() => up.apply('no-existe'), /desconocida/);
  assert.ok(!up.isEligible(UPGRADES[0], { playerLevel: 99 }), 'al máximo ya no se ofrece');
  assert.deepEqual(up.acquired().map((a) => [a.def.id, a.level]), [['damage', 5]]);
});

test('UpgradeSystem: describe genera textos y totales acumulados', () => {
  const up = new UpgradeSystem(new PlayerStats());
  const damage = UPGRADES.find((d) => d.id === 'damage');
  up.apply('damage');
  const v = up.describe(damage);
  assert.equal(v.level, 2);
  assert.equal(v.isNew, false);
  assert.deepEqual(v.effectLines, ['+10% Daño']);
  assert.deepEqual(v.totalLines, ['Daño: +20%']);
  const health = up.describe(UPGRADES.find((d) => d.id === 'maxHealth'));
  assert.ok(health.isNew);
  assert.deepEqual(health.effectLines, ['+15 Vida máxima', 'Cura 10 de vida']);
});

test('UpgradeSystem: si no quedan mejoras se ofrece un consumible', () => {
  const up = new UpgradeSystem(new PlayerStats());
  const ctx = { playerLevel: 99, weaponTags: ['melee'] };
  for (const d of UPGRADES) while (up.levelOf(d.id) < up.maxLevel(d)) up.apply(d.id);
  const picks = up.rollChoices(3, ctx);
  // En partidas largas siguen saliendo 3 opciones útiles (antes solo había una)
  assert.deepEqual(picks.map((p) => p.id), ['feast', 'vigor', 'whetstone']);
  up.apply('feast');
  up.apply('feast'); // repetible
  assert.equal(up.levelOf('feast'), 2);
  const hp = up.stats.maxHealthBonus;
  const dmg = up.stats.damageMult;
  up.apply('vigor'); up.apply('vigor');
  up.apply('whetstone'); up.apply('whetstone');
  assert.equal(up.stats.maxHealthBonus, hp + 16, 'vigor suma vida máxima cada vez');
  assert.ok(Math.abs(up.stats.damageMult - (dmg + 0.06)) < 1e-9, 'la piedra de afilar suma daño cada vez (poco)');
});

// ---------------------------------------------------------------- Estadísticas y armas
test('PlayerStats: defensa reduce el daño, con tope y mínimo de 1', () => {
  const s = new PlayerStats();
  assert.equal(s.reduceDamage(8), 8);
  s.add('defense', 0.2);
  assert.ok(Math.abs(s.reduceDamage(10) - 8) < 1e-9);
  s.add('defense', 5);
  assert.equal(s.damageReduction, 0.6, 'tope de reducción');
  assert.equal(s.reduceDamage(1), 1, 'siempre al menos 1');
});

// ---------------------------------------------------------------- Orbes de experiencia
function makeBus() {
  const handlers = {};
  return {
    on(name, fn, ctx) { (handlers[name] ??= []).push([fn, ctx]); },
    emit(name, ...args) { (handlers[name] ?? []).forEach(([fn, ctx]) => fn.apply(ctx, args)); },
  };
}

function fakeImage() {
  return {
    active: true, visible: true, x: 0, y: 0, scale: 1, tint: 0,
    setDepth() { return this; },
    setActive(v) { this.active = v; return this; },
    setVisible(v) { this.visible = v; return this; },
    setScale(v) { this.scale = v; return this; },
    setPosition(x, y) { this.x = x; this.y = y; return this; },
    setTint(t) { this.tint = t; return this; },
  };
}

function makeXpWorld(cfg = XP) {
  const bus = makeBus();
  const events = [];
  bus.on('level-up', (n) => events.push(['level-up', n]));
  const stats = new PlayerStats();
  const progression = new Progression();
  const effects = { pickups: [], xpPickup(x, y, pitch) { this.pickups.push([x, y, pitch]); } };
  const player = { body: { center: { x: 0, y: 0 } } };
  const scene = { add: { image: () => fakeImage() } };
  const xp = new ExperienceSystem(scene, { player, progression, stats, effects, bus, cfg });
  const run = (ms) => { for (let t = 0; t < ms; t += 16) xp.update(16); };
  return { xp, bus, stats, progression, effects, player, events, run };
}

test('Orbes: un enemigo muerto deja un orbe con su experiencia en su posición', () => {
  const w = makeXpWorld();
  w.bus.emit('enemy-killed', { body: { center: { x: 300, y: 120 } }, xpValue: 7, stats: ZOMBIE });
  assert.equal(w.xp.active, 1);
  const orb = w.xp.orbs[0];
  assert.equal(orb.value, 7);
  assert.equal(orb.px, 300);
  assert.equal(orb.py, 120);
  w.bus.emit('enemy-killed', { body: { center: { x: 5, y: 5 } }, stats: ZOMBIE }); // sin xpValue: usa stats.xp
  assert.equal(w.xp.orbs[1].value, ZOMBIE.xp);
});

test('Orbes: permanecen lejos del jugador y se recogen al acercarse', () => {
  const w = makeXpWorld();
  w.xp.spawnOrb(300, 0, 5);
  w.run(20000);
  assert.equal(w.xp.active, 1, 'siguen en el mapa indefinidamente');
  assert.equal(w.progression.total, 0);

  w.player.body.center.x = w.xp.orbs[0].px - XP.pickupRadius + 5; // dentro del radio (el orbe 'salta' al aparecer)
  w.run(3000);
  assert.equal(w.xp.active, 0, 'recogido');
  assert.ok(Math.abs(w.progression.xp - 5) < 1e-9, 'la experiencia aumentó');
  assert.equal(w.effects.pickups.length, 1, 'efecto al recoger');
});

test('Orbes: el radio de recolección es configurable y mejorable', () => {
  const w = makeXpWorld();
  w.xp.spawnOrb(500, 0, 5);
  w.run(1000); // el orbe 'salta' al aparecer y se asienta
  w.player.body.center.x = w.xp.orbs[0].px - XP.pickupRadius * 1.5; // a 1,5 veces el radio base
  w.run(1000);
  assert.equal(w.xp.active, 1, 'fuera del radio base');
  new UpgradeSystem(w.stats).apply('pickupRadius'); // +20%... no basta
  new UpgradeSystem(w.stats).apply('pickupRadius');
  new UpgradeSystem(w.stats).apply('pickupRadius'); // +60% → radio 96 > 90
  w.run(3000);
  assert.equal(w.xp.active, 0, 'con la mejora llega desde más lejos');
});

test('Orbes: la mejora de experiencia multiplica lo que se gana', () => {
  const w = makeXpWorld();
  const up = new UpgradeSystem(w.stats);
  up.apply('xpGain');
  up.apply('xpGain'); // +20%
  w.xp.spawnOrb(10, 0, 10);
  w.run(2000);
  assert.ok(Math.abs(w.progression.xp - 12) < 1e-9);
});

test('Orbes: la subida de nivel se notifica, también varios niveles a la vez', () => {
  const w = makeXpWorld();
  w.xp.spawnOrb(10, 0, 100);
  w.run(2000);
  assert.deepEqual(w.events, [['level-up', 3]]);
  assert.equal(w.progression.level, 4);
});

test('Orbes: con muchos orbes se absorbe el más antiguo sin perder experiencia', () => {
  const w = makeXpWorld({ ...XP, maxOrbs: 3 });
  w.player.body.center.x = 5000; // lejos: nadie recoge
  for (let i = 0; i < 10; i++) w.xp.spawnOrb(100 + i, 0, 2);
  assert.equal(w.xp.orbs.length, 3, 'nunca se crean más del tope');
  assert.equal(w.xp.active, 3);
  const onMap = w.xp.orbs.filter((o) => o.active).reduce((s, o) => s + o.value, 0);
  assert.ok(Math.abs(w.progression.total + onMap - 20) < 1e-9, 'total conservado');
});

test('Orbes: los orbes se reciclan y su apariencia es válida', () => {
  const w = makeXpWorld();
  w.xp.spawnOrb(10, 0, 5);
  w.run(2000);
  const first = w.xp.orbs[0];
  w.xp.spawnOrb(50, 0, 5);
  assert.equal(w.xp.orbs.length, 1, 'reutiliza el objeto recogido');
  assert.equal(w.xp.orbs[0], first);
  for (let p = 0; p < 20; p += 0.37) {
    const c = orbTint(p);
    assert.ok(c >= 0 && c <= 0xffffff && ((c >> 8) & 255) === 255, 'siempre verde brillante');
  }
  assert.ok(orbScale(1) < orbScale(15) && orbScale(15) < orbScale(100), 'los orbes valiosos son más grandes');
});

// ---------------------------------------------------------------- Ciclo completo
// ---------------------------------------------------------------- Versión
test('Versión: package.json, el juego y el CHANGELOG coinciden', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/, 'formato MAYOR.MENOR.PARCHE');
  assert.equal(GAME.VERSION, pkg.version, 'GAME.VERSION debe coincidir con package.json');
  const changelog = fs.readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  assert.ok(changelog.includes(`## [v${pkg.version}]`), `falta la entrada v${pkg.version} en CHANGELOG.md`);
  const first = changelog.match(/## \[v([\d.]+)\]/)[1];
  assert.equal(first, pkg.version, 'la entrada más reciente va primero');
});

test('Balance de pasivas: ninguna es desproporcionada al máximo', () => {
  const total = (stat) => UPGRADES.flatMap((d) => d.levels.flat()).filter((e) => e.stat === stat).reduce((sum, e) => sum + e.value, 0);
  assert.ok(total('damagePct') <= 0.6, 'daño máximo +60%');
  assert.ok(total('attackSpeedPct') <= 0.5);
  assert.ok(total('defense') <= 0.3, 'la defensa no vuelve invulnerable');
  assert.ok(total('moveSpeedPct') <= 0.35);
  assert.ok(total('fortune') <= 0.3, 'Fortuna: como máximo 30% de orbes triples');
  assert.ok(total('chainChance') <= 0.5);
  assert.ok(total('projectileCount') <= 2 && total('pierceAdd') <= 3);
});

console.log(`\n${passed} pruebas OK${process.exitCode ? ' (con fallos)' : ''}`);
