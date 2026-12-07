import Phaser from 'phaser';
import { SCENES, GAME, DEPTH, FEEDBACK, XP } from '../config.js';
import Player from '../entities/Player.js';
import PlayerStats from '../components/PlayerStats.js';
import Progression from '../components/Progression.js';
import { WEAPON_CLASSES } from '../weapons/index.js';
import WeaponSystem from '../systems/WeaponSystem.js';
import EvolutionSystem from '../systems/EvolutionSystem.js';
import PlayerProjectiles from '../systems/PlayerProjectiles.js';
import { buildInventory } from '../systems/Inventory.js';
import WorldGenerator from '../systems/WorldGenerator.js';
import EnemyManager from '../systems/EnemyManager.js';
import CombatSystem from '../systems/CombatSystem.js';
import EnemySpawner, { findSpawnPosition } from '../systems/EnemySpawner.js';
import WaveSystem from '../systems/WaveSystem.js';
import ProjectileSystem from '../systems/ProjectileSystem.js';
import EffectsSystem from '../systems/EffectsSystem.js';
import ExperienceSystem from '../systems/ExperienceSystem.js';
import UpgradeSystem from '../systems/UpgradeSystem.js';
import DimensionSystem from '../systems/DimensionSystem.js';
import BossSystem from '../systems/BossSystem.js';
import TelegraphSystem from '../systems/TelegraphSystem.js';
import HazardSystem from '../systems/HazardSystem.js';
import AmbienceSystem from '../systems/AmbienceSystem.js';
import TransitionSystem from '../systems/TransitionSystem.js';
import RewardSystem from '../systems/RewardSystem.js';
import HUD from '../ui/HUD.js';
import TransitionOverlay from '../ui/TransitionOverlay.js';
import { ENEMIES } from '../data/enemies.js';
import { BOSSES, RELICS } from '../data/bosses.js';
import { DIMENSIONS } from '../data/dimensions.js';
import { Settings } from '../utils/Settings.js';
import { Sfx } from '../utils/Sfx.js';
import { Music } from '../utils/Music.js';
import { clamp } from '../utils/math.js';
import { changeScene } from '../utils/SceneTransitions.js';

/** Ejecuta un paso de inicialización; si falla, el mensaje indica cuál. */
function step(name, fn) {
  try {
    return fn();
  } catch (err) {
    err.message = `[GameScene.create > ${name}] ${err.message}`;
    throw err;
  }
}

const MAX_DELTA_MS = 50; // evita saltos enormes tras cambiar de pestaña
const AFTER_BOSS_MS = 2200; // pausa tras derrotar a un jefe antes de la recompensa

export default class GameScene extends Phaser.Scene {
  constructor() {
    super(SCENES.GAME);
  }

  create() {
    this.transitioning = false; // cambio de escena de Phaser (fundido)
    this.isGameOver = false;
    this.victory = false;
    this.inTransition = false; // transición entre dimensiones
    this.stats = { timeMs: 0, kills: 0, enemies: 0 };
    this.defeatedBosses = [];
    this.nextDustAt = 0;
    this.groanIn = Phaser.Math.Between(FEEDBACK.groanMinMs, FEEDBACK.groanMaxMs);

    // Progresión: niveles pendientes por resolver y menú abierto
    this.pendingLevelUps = 0;
    this.levelUpOpen = false;
    this.celebrate = null;
    this.pendingEvolution = null;
    this.pendingTransition = null; // dimensión a la que se viajará tras la recompensa
    this.startTransitionOnResume = false;
    this.rewardPlan = null;
    this.rewardSummary = null;
    this.playerStats = new PlayerStats();
    this.progression = new Progression();
    this.upgrades = new UpgradeSystem(this.playerStats);

    // Bus propio por partida: así no se acumulan listeners entre reinicios.
    this.bus = new Phaser.Events.EventEmitter();

    // Parámetros de prueba por URL: ?dim=nether|end  ?boss=SEGUNDOS
    const q = new URLSearchParams(window.location.search);
    const startDim = DIMENSIONS[q.get('dim')] ? q.get('dim') : 'overworld';
    const bossSec = Number(q.get('boss'));

    this.dimensions = new DimensionSystem({ bus: this.bus, start: startDim });
    const dim = this.dimensions.config;

    this.world = step('mundo', () => new WorldGenerator(this));
    const start = { x: dim.world.width / 2, y: dim.world.height / 2 };
    step('mapa', () => this.world.build(start, dim.world));
    this.physics.world.setBounds(0, 0, this.world.bounds.width, this.world.bounds.height);

    this.player = step('jugador', () => new Player(this, start.x, start.y, this.playerStats));
    this.createMobileControls();
    this.enemies = step('enemigos', () => new EnemyManager(this));
    this.effects = step('efectos', () => new EffectsSystem(this));
    this.combat = step('combate', () => new CombatSystem(this, {
      player: this.player,
      enemies: this.enemies,
      effects: this.effects,
      bus: this.bus,
    }));
    this.projectiles = step('proyectiles', () => new ProjectileSystem(this, {
      player: this.player,
      combat: this.combat,
      effects: this.effects,
      obstacles: this.world.obstacleRects,
      bounds: this.world.bounds,
    }));
    this.telegraphs = step('telégrafos', () => new TelegraphSystem(this));
    // Los enemigos reciben acceso a los sistemas que necesitan (flechas, explosiones, jefes...)
    this.enemies.setContext({
      effects: this.effects,
      combat: this.combat,
      projectiles: this.projectiles,
      telegraphs: this.telegraphs,
      bus: this.bus,
      bounds: this.world.bounds,
    });
    this.spawner = step('aparición', () => new EnemySpawner({
      player: this.player,
      enemies: this.enemies,
      effects: this.effects,
      bus: this.bus,
      obstacles: this.world.obstacleRects,
      hazards: this.world.hazards,
      bounds: this.world.bounds,
    }));
    this.waves = step('oleadas', () => new WaveSystem({
      bus: this.bus,
      spawn: (typeId, mods) => this.spawner.requestSpawn(typeId, mods),
      table: dim.spawnTable,
      dimension: this.dimensions.index,
    }));
    this.bosses = step('jefes', () => new BossSystem({
      bus: this.bus,
      spawn: (id) => this.spawnBoss(id),
      intervalOverrideMs: bossSec > 0 ? bossSec * 1000 : null,
    }));
    this.bosses.setDimension(dim);
    this.hazards = new HazardSystem({ player: this.player, combat: this.combat, hazards: this.world.hazards });

    // Armas: sistema modular (la espada es solo la inicial)
    this.playerProjectiles = step('proyectiles del jugador', () => new PlayerProjectiles(this, {
      owner: this.player,
      combat: this.combat,
      effects: this.effects,
      bounds: this.world.bounds,
    }));
    this.weapons = step('armas', () => new WeaponSystem(this, {
      owner: this.player,
      ctx: { combat: this.combat, projectiles: this.playerProjectiles, effects: this.effects, bus: this.bus },
      stats: this.playerStats,
      classes: WEAPON_CLASSES,
    }));
    this.evolutions = new EvolutionSystem({ weapons: this.weapons, passiveLevel: (id) => this.upgrades.levelOf(id) });
    this.upgrades.attach({ weapons: this.weapons, evolutions: this.evolutions });
    step('arma inicial', () => this.weapons.add('sword'));
    this.rewards = new RewardSystem({ upgrades: this.upgrades, weapons: this.weapons });

    this.experience = step('experiencia', () => new ExperienceSystem(this, {
      player: this.player,
      progression: this.progression,
      stats: this.playerStats,
      effects: this.effects,
      bus: this.bus,
      bounds: this.world.bounds,
    }));

    this.ambience = step('ambiente', () => new AmbienceSystem(this));
    this.ambience.apply(dim.ambient);
    this.transition = new TransitionSystem();
    this.overlay = new TransitionOverlay(this);

    this.hud = step('HUD', () => new HUD(this, {
      player: this.player,
      weapons: this.weapons,
      progression: this.progression,
      upgrades: this.upgrades,
      waves: this.waves,
      bosses: this.bosses,
      dimensions: this.dimensions,
      onPause: () => this.pauseGame(),
    }));
    this.hud.refreshUpgrades();

    this.physics.add.collider(this.player, this.world.obstacles);

    const cam = this.cameras.main;
    const cb = this.world.cameraBounds;
    cam.setBounds(cb.x, cb.y, cb.width, cb.height);
    cam.startFollow(this.player, true, 0.12, 0.12);
    cam.fadeIn(300, 0, 0, 0);

    this.bus.on('enemy-killed', () => { this.stats.kills += 1; });
    this.bus.on('player-damaged', () => {
      if (Settings.get('screenShake')) cam.shake(120, 0.004);
    });
    this.bus.on('player-died', this.handlePlayerDeath, this);
    this.bus.on('wave-start', (w) => {
      const names = w.newTypes.map((id) => ENEMIES[id].name).join(' y ');
      this.hud.showWaveBanner(`¡OLEADA ${w.number}!`, names ? `¡Nuevo enemigo: ${names}!` : `${w.total} enemigos`, '#ffaa00');
      this.effects.waveStart();
    });
    this.bus.on('wave-complete', (w) => {
      this.hud.showWaveBanner(`¡OLEADA ${w.number} SUPERADA!`, w.reason === 'timeout' ? 'Se acabó el tiempo' : 'Todos derrotados', '#55ff55');
      this.effects.waveEnd();
    });
    this.bus.on('level-up', (levels) => {
      this.pendingLevelUps += levels;
      this.tryOpenLevelUp();
    });
    this.bus.on('boss-alert', this.onBossAlert, this);
    this.bus.on('boss-spawned', this.onBossSpawned, this);
    this.bus.on('boss-phase', this.onBossPhase, this);
    this.bus.on('boss-defeated', this.onBossDefeated, this);
    this.bus.on('dimension-enter', this.onDimensionEnter, this);

    const onPauseKey = (event) => !event.repeat && this.pauseGame();
    this.input.keyboard.on('keydown-ESC', onPauseKey);
    this.input.keyboard.on('keydown-P', onPauseKey);

    // Al reanudar: se descartan teclas "pegadas", se celebra la subida de nivel/recompensa y, si toca, se viaja
    const onResume = () => {
      this.input.keyboard.resetKeys();
      const c = this.celebrate;
      if (c) {
        this.celebrate = null;
        this.effects.levelUp(this.player.x, this.player.y);
        this.effects.upgradeText(this.player.x, this.player.y - 50, c.text);
        if (c.level) this.hud.showLevelUp(c.level);
        if (c.evolution) {
          this.effects.evolution(this.player.x, this.player.y);
          this.hud.showEvolution(c.evolution);
        }
      }
      if (this.rewardSummary) this.showRewardSummary();
      if (this.startTransitionOnResume) {
        this.startTransitionOnResume = false;
        const next = this.pendingTransition;
        this.pendingTransition = null;
        this.beginTransition(next);
      }
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);

    // Si la ventana pierde el foco o la pestaña se oculta, se pausa sola
    const onFocusLost = () => this.pauseGame();
    this.game.events.on('blur', onFocusLost);
    this.game.events.on('hidden', onFocusLost);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off('blur', onFocusLost);
      this.game.events.off('hidden', onFocusLost);
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
      this.destroyMobileControls();
      this.bus.removeAllListeners();
      this.weapons.destroy();
      Music.stop(); // un solo temporizador de música: nunca se acumulan
    });

    Music.setIntensity(0);
    Music.start(dim.music);
    this.hud.showWaveBanner(`¡${dim.name.toUpperCase()}!`, 'Sobrevive y derrota a su jefe', '#ffaa00');
  }

  update(time, rawDelta) {
    const delta = Math.min(rawDelta, MAX_DELTA_MS);
    this.effects.update(delta, this.player.health.ratio);
    if (this.isGameOver) return;

    if (this.inTransition) {
      this.transition.update(delta);
      this.overlay.update(this.transition, delta);
      this.hud.update(this.stats, delta);
      return;
    }
    if (this.victory) {
      this.hud.update(this.stats, delta);
      return;
    }

    this.stats.timeMs += delta; // tiempo total de supervivencia (no se reinicia al cambiar de dimensión)
    this.dimensions.update(delta);
    this.player.update(time, delta);
    this.enemies.update(time, this.player, delta);
    this.weapons.update(delta);
    this.playerProjectiles.update(delta);
    this.experience.update(delta);
    this.bosses.update(delta);
    this.waves.suspended = this.bosses.active; // con un jefe vivo no aparecen enemigos normales
    this.waves.update(delta, this.dimensions.elapsedSec);
    this.spawner.update(delta);
    this.projectiles.update(delta);
    this.telegraphs.update(delta);
    this.hazards.update(delta);
    this.updateAmbience(time, delta);
    if (this.hud.showFps) this.stats.enemies = this.enemies.activeCount;
    this.hud.update(this.stats, delta);
  }

  createMobileControls() {
    const isTouchDevice = this.sys.game.device.input.touch
      || navigator.maxTouchPoints > 0
      || window.matchMedia('(pointer: coarse)').matches;
    const isDesktop = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (isDesktop ? Settings.get('hideJoystickOnDesktop') : !isTouchDevice) return;

    this.mobileMove = { x: 0, y: 0 };
    this.mobileJoystick = {
      x: 112,
      y: GAME.HEIGHT - 148,
      radius: 62,
      pointerId: null,
    };
    this.mobileJoystickGfx = this.add.graphics().setScrollFactor(0).setDepth(DEPTH.HUD + 1);
    this.mobileJoystickLabel = this.add.text(
      this.mobileJoystick.x,
      this.mobileJoystick.y - this.mobileJoystick.radius - 18,
      'MOVER',
      { fontFamily: 'monospace', fontSize: '10px', color: '#ffffff', stroke: '#000000', strokeThickness: 3 },
    ).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH.HUD + 1);
    this.drawMobileJoystick(0, 0, false);

    this.input.on('pointerdown', this.onMobilePointerDown, this);
    this.input.on('pointermove', this.onMobilePointerMove, this);
    this.input.on('pointerup', this.onMobilePointerUp, this);
    this.input.on('pointerupoutside', this.onMobilePointerUp, this);
  }

  drawMobileJoystick(dx, dy, active) {
    const { x, y, radius } = this.mobileJoystick;
    const g = this.mobileJoystickGfx;
    g.clear();
    g.fillStyle(0x000000, active ? 0.58 : 0.35).fillCircle(x, y, radius + 8);
    g.fillStyle(0x3c3c3c, active ? 0.82 : 0.58).fillCircle(x, y, radius);
    g.lineStyle(4, 0xffffff, active ? 0.8 : 0.48).strokeCircle(x, y, radius);
    g.fillStyle(0xaaaaaa, active ? 0.92 : 0.72).fillCircle(x + dx, y + dy, 25);
    g.fillStyle(0xffffff, 0.35).fillRect(x + dx - 15, y + dy - 19, 30, 4);
  }

  onMobilePointerDown(pointer) {
    const stick = this.mobileJoystick;
    if (stick.pointerId !== null || Math.hypot(pointer.x - stick.x, pointer.y - stick.y) > stick.radius + 22) return;
    stick.pointerId = pointer.id;
    this.updateMobileJoystick(pointer);
  }

  onMobilePointerMove(pointer) {
    if (this.mobileJoystick.pointerId === pointer.id && pointer.isDown) this.updateMobileJoystick(pointer);
  }

  updateMobileJoystick(pointer) {
    const stick = this.mobileJoystick;
    const dx = pointer.x - stick.x;
    const dy = pointer.y - stick.y;
    const distance = Math.hypot(dx, dy);
    const scale = distance > stick.radius ? stick.radius / distance : 1;
    const offsetX = dx * scale;
    const offsetY = dy * scale;
    const magnitude = Math.min(Math.hypot(offsetX, offsetY) / stick.radius, 1);
    const deadZone = 0.12;
    const strength = magnitude < deadZone ? 0 : (magnitude - deadZone) / (1 - deadZone);

    this.mobileMove.x = distance ? (offsetX / stick.radius) * strength : 0;
    this.mobileMove.y = distance ? (offsetY / stick.radius) * strength : 0;
    this.drawMobileJoystick(offsetX, offsetY, true);
  }

  onMobilePointerUp(pointer) {
    if (this.mobileJoystick.pointerId !== pointer.id) return;
    this.mobileJoystick.pointerId = null;
    this.mobileMove.x = 0;
    this.mobileMove.y = 0;
    this.drawMobileJoystick(0, 0, false);
  }

  destroyMobileControls() {
    if (!this.mobileJoystick) return;
    this.input.off('pointerdown', this.onMobilePointerDown, this);
    this.input.off('pointermove', this.onMobilePointerMove, this);
    this.input.off('pointerup', this.onMobilePointerUp, this);
    this.input.off('pointerupoutside', this.onMobilePointerUp, this);
  }

  /** Polvo al caminar y gruñidos ocasionales de la horda. */
  updateAmbience(time, delta) {
    const p = this.player;
    if (p.isMoving && time >= this.nextDustAt) {
      this.effects.dust(p.x, p.y + p.config.depthOffset - 2);
      this.nextDustAt = time + FEEDBACK.dustIntervalMs;
    }
    this.groanIn -= delta;
    if (this.groanIn <= 0) {
      if (this.enemies.activeCount > 0 && this.dimensions.current === 'overworld') Sfx.play('groan');
      this.groanIn = Phaser.Math.Between(FEEDBACK.groanMinMs, FEEDBACK.groanMaxMs);
    }
  }

  pauseGame() {
    if (this.isGameOver || this.transitioning || this.levelUpOpen || this.inTransition || this.victory || this.scene.isPaused()) return;
    this.scene.launch(SCENES.PAUSE, { inventory: buildInventory({ weapons: this.weapons, upgrades: this.upgrades, evolutions: this.evolutions }) });
    this.scene.pause();
  }

  /* ----------------------------- Jefes ----------------------------- */

  /** Crea al jefe (la llama BossSystem): los voladores entran por el borde de la arena, el resto a 380-480 px. */
  spawnBoss(id) {
    const def = BOSSES[id];
    const b = this.world.bounds;
    const pc = this.player.body.center;
    let pos;
    if (def.moveMode === 'fly') {
      pos = { x: b.width / 2 + def.flyRadius, y: b.height / 2 };
    } else {
      pos = findSpawnPosition(Math.random, {
        center: pc, minR: 380, maxR: 480, bounds: b, margin: 120,
        obstacles: this.world.obstacleRects, hazards: this.world.hazards, padding: 60, tries: 40,
      }) ?? { x: clamp(pc.x + 420, 120, b.width - 120), y: pc.y };
    }
    return this.enemies.spawn(id, pos.x, pos.y, {});
  }

  onBossAlert({ name }) {
    this.waves.suspended = true;
    this.spawner.cancelPending();
    this.enemies.despawnAll(); // el combate contra el jefe empieza sin la horda
    this.hud.showWaveBanner(`¡${name.toUpperCase()}!`, 'Se acerca un jefe', '#ff5555');
    this.effects.bossAlert();
    Music.setIntensity(0.6);
  }

  onBossSpawned({ boss }) {
    this.effects.bossEntrance(boss.x, boss.y);
    Music.setIntensity(1);
  }

  onBossPhase({ number, name }) {
    if (number > 1) this.hud.showWaveBanner(`FASE ${number}`, name, '#ffaa00');
  }

  onBossDefeated({ bossId }) {
    const def = BOSSES[bossId];
    this.defeatedBosses.push(bossId);
    this.waves.suspended = true;
    Music.setIntensity(0);
    if (this.dimensions.isLast) {
      this.startVictory();
      return;
    }
    this.hud.showWaveBanner(`¡${def.name.toUpperCase()} DERROTADO!`, `Has superado el ${this.dimensions.config.name}`, '#55ff55');
    this.effects.waveEnd();
    this.effects.levelUp(this.player.x, this.player.y);
    this.pendingTransition = this.dimensions.next;
    this.rewardPlan = this.rewards.plan(bossId);
    this.time.delayedCall(AFTER_BOSS_MS, () => this.afterBoss());
  }

  /** Tras la pausa de victoria: recompensa especial (si hay) y viaje a la siguiente dimensión. */
  afterBoss() {
    if (this.isGameOver) return;
    if (this.rewardPlan && this.rewardPlan.choices.length) this.openRewardMenu();
    else {
      const next = this.pendingTransition;
      this.pendingTransition = null;
      this.beginTransition(next);
    }
  }

  openRewardMenu() {
    if (this.isGameOver) return;
    if (this.levelUpOpen) { // ya hay un menú abierto: se reintenta cuando se cierre
      this.time.delayedCall(600, () => this.openRewardMenu());
      return;
    }
    this.levelUpOpen = true;
    const choices = this.rewardPlan.choices.map((o) => this.upgrades.describe(o));
    this.scene.launch(SCENES.LEVEL_UP, {
      level: null,
      title: '¡RECOMPENSA!',
      subtitle: 'Elige tu botín del jefe',
      choices,
      onChoose: (id) => this.onRewardChosen(id),
    });
    this.scene.pause();
  }

  /** Aplica la recompensa elegida + la parte automática (XP, curación, nivel de arma). */
  onRewardChosen(id) {
    const result = this.upgrades.apply(id);
    this.player.refreshStats();
    this.applyInstant(result.instant);
    if (result.kind === 'evolution') this.pendingEvolution = result.evolution;
    this.rewardSummary = this.rewards.applyImmediate(this.rewardPlan, { progression: this.progression, player: this.player });
    // El XP del jefe se suma directamente a Progression (no pasa por los orbes): sus niveles se cuentan aquí
    this.pendingLevelUps += this.rewardSummary.levelsGained;
    this.rewardPlan = null;
    this.hud.refreshUpgrades();
    this.effects.weaponUpgrade(this.player.x, this.player.y);

    if (this.pendingLevelUps > 0) return this.buildLevelUpPayload(); // el XP del jefe puede subir niveles
    return this.closeMenus(result);
  }

  showRewardSummary() {
    const r = this.rewardSummary;
    this.rewardSummary = null;
    const lines = [];
    if (r.xp) lines.push(`+${r.xp} XP`);
    if (r.healed > 0) lines.push(`+${Math.round(r.healed)} Vida`);
    r.weaponUpgrades.forEach((w) => lines.push(`${w.name} Nv.${w.level}`));
    lines.forEach((t, i) => this.time.delayedCall(i * 450, () => this.effects.upgradeText(this.player.x, this.player.y - 80 - i * 18, t)));
  }

  /* ----------------------------- Dimensiones ----------------------------- */

  /** Reacciona a la entrada en una dimensión: ambiente, música, oleadas y temporizador del jefe. */
  onDimensionEnter({ config }) {
    this.ambience.apply(config.ambient);
    Music.start(config.music);
    Music.setIntensity(0);
    this.waves.reset({ table: config.spawnTable, dimension: this.dimensions.index });
    this.bosses.setDimension(config);
  }

  beginTransition(nextId) {
    if (!nextId || this.inTransition || this.isGameOver) return;
    const cfg = DIMENSIONS[nextId];
    this.inTransition = true;
    this.physics.pause();
    this.player.body.setVelocity(0, 0);
    this.weapons.cancel();
    this.overlay.begin(cfg.transition);
    Sfx.play('portal');
    this.transition.start({ onSwap: () => this.swapDimension(nextId), onDone: () => this.finishTransition() });
  }

  /** Con la pantalla tapada: se cambia el mundo SIN tocar al jugador (vida, armas, mejoras y XP se conservan). */
  swapDimension(nextId) {
    this.experience.collectAll(); // la experiencia suelta no se pierde
    this.enemies.despawnAll();
    this.spawner.cancelPending();
    this.projectiles.clear();
    this.playerProjectiles.clear();
    this.telegraphs.clearAll();

    this.dimensions.enter(nextId); // dispara onDimensionEnter
    const cfg = this.dimensions.config;
    const start = { x: cfg.world.width / 2, y: cfg.world.height / 2 };
    this.world.rebuild(start, cfg.world);

    const b = this.world.bounds;
    this.physics.world.setBounds(0, 0, b.width, b.height);
    const cb = this.world.cameraBounds;
    const cam = this.cameras.main;
    cam.setBounds(cb.x, cb.y, cb.width, cb.height);
    this.player.body.reset(start.x, start.y);
    cam.centerOn(start.x, start.y);
  }

  finishTransition() {
    this.inTransition = false;
    this.physics.resume();
    this.overlay.update(this.transition);
    this.player.grantGrace(2000);
    const cfg = this.dimensions.config;
    this.hud.showWaveBanner(`¡${cfg.name.toUpperCase()}!`, 'Derrota a su jefe para avanzar', '#ffaa00');
    this.effects.waveStart();
    this.tryOpenLevelUp(); // niveles pendientes de la experiencia absorbida
  }

  /* ----------------------------- Victoria ----------------------------- */

  startVictory() {
    this.victory = true;
    this.physics.pause();
    this.weapons.cancel();
    this.playerProjectiles.clear();
    this.projectiles.clear();
    this.telegraphs.clearAll();
    this.spawner.cancelPending();
    this.enemies.despawnAll();
    Sfx.play('victory');
    this.effects.evolution(this.player.x, this.player.y);
    this.hud.showWaveBanner('¡VICTORIA!', 'Has derrotado al Ender Dragon', '#ffd24a');
    this.time.delayedCall(4200, () => changeScene(this, SCENES.VICTORY, this.runSummary(true)));
  }

  /** Datos de la partida para las pantallas finales. */
  runSummary(victory) {
    return {
      victory,
      timeMs: this.stats.timeMs,
      kills: this.stats.kills,
      level: this.progression.level,
      wave: Math.max(1, this.waves.number),
      dimension: this.dimensions.config.name,
      bosses: this.defeatedBosses.map((id) => BOSSES[id].name),
      weapons: this.weapons.snapshot(),
      passives: this.upgrades.acquired().length,
      relics: this.upgrades.relics.map((id) => RELICS[id].name),
    };
  }

  /* ----------------------------- Subida de nivel ----------------------------- */

  /** Abre el menú de mejoras (pausando la partida) si hay niveles pendientes. */
  tryOpenLevelUp() {
    if (this.levelUpOpen || this.isGameOver || this.inTransition || this.pendingLevelUps <= 0) return;
    this.levelUpOpen = true;
    this.scene.launch(SCENES.LEVEL_UP, this.buildLevelUpPayload());
    this.scene.pause();
  }

  /** Datos del menú para el nivel que se está resolviendo ahora. */
  buildLevelUpPayload() {
    // Si se subieron varios niveles de golpe, se resuelven de uno en uno
    const level = this.progression.level - this.pendingLevelUps + 1;
    const ctx = { playerLevel: level, weapons: this.weapons.ids(), weaponTags: this.weapons.tags() };
    const choices = this.upgrades.rollChoices(XP.choices, ctx).map((def) => this.upgrades.describe(def));
    return { level, choices, onChoose: (id) => this.onUpgradeChosen(id) };
  }

  applyInstant(instant) {
    if (!instant) return;
    const { heal = 0, healPct = 0 } = instant;
    this.player.heal(heal + this.player.health.max * healPct);
  }

  /** Aplica la mejora elegida. Devuelve el siguiente menú o null si se puede reanudar. */
  onUpgradeChosen(id) {
    const result = this.upgrades.apply(id);
    this.player.refreshStats();
    this.applyInstant(result.instant);
    this.hud.refreshUpgrades();
    if (result.kind === 'evolution') this.pendingEvolution = result.evolution; // se anuncia al reanudar
    if (result.kind === 'weapon' || result.kind === 'weaponLevel' || result.kind === 'evolution') {
      this.effects.weaponUpgrade(this.player.x, this.player.y);
    }
    this.pendingLevelUps -= 1;

    if (this.pendingLevelUps > 0) return this.buildLevelUpPayload();
    return this.closeMenus(result);
  }

  /** Cierra la cadena de menús: da un respiro al jugador y, si toca, programa el viaje de dimensión. */
  closeMenus(result) {
    this.levelUpOpen = false;
    this.player.grantGrace(XP.graceAfterLevelUpMs);
    const text = result.kind === 'weapon' || result.kind === 'evolution' || result.kind === 'relic'
      ? `¡${result.def.name}!`
      : `${result.def.name} Nv.${result.level}`;
    this.celebrate = {
      level: result.kind === 'relic' ? 0 : this.progression.level,
      text,
      evolution: this.pendingEvolution ?? null,
    };
    this.pendingEvolution = null;
    if (this.pendingTransition) this.startTransitionOnResume = true;
    return null;
  }

  handlePlayerDeath() {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.physics.pause();
    this.weapons.cancel(); // evita que las armas queden congeladas a mitad de ataque
    this.playerProjectiles.clear();
    this.telegraphs.clearAll();
    Music.stop();
    Sfx.play('gameOver');
    this.hud.update(this.stats);
    this.time.delayedCall(1100, () => changeScene(this, SCENES.GAME_OVER, this.runSummary(false)));
  }
}
