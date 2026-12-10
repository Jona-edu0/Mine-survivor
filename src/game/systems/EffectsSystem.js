import { DEPTH, FEEDBACK } from '../config.js';
import { Settings } from '../utils/Settings.js';
import { Sfx } from '../utils/Sfx.js';
import { scaledCount, shouldEmitSingle } from '../utils/Quality.js';
import FloatingTextPool from '../ui/FloatingTextPool.js';
import FxPool from './FxPool.js';
import { getViewport, onViewportResize } from '../ui/viewport.js';

/**
 * Aplica la calidad gráfica a un emisor: `explode(n, x, y)` genera menos partículas en calidad
 * media/baja (y en baja solo una parte de los destellos de 1 partícula). Un único punto de control.
 */
function withQuality(emitter) {
  const explode = emitter.explode.bind(emitter);
  emitter.explode = (count, x, y) => {
    if (count <= 1) return shouldEmitSingle() ? explode(count, x, y) : undefined;
    return explode(scaledCount(count), x, y);
  };
  return emitter;
}

/**
 * "Game feel": partículas, números de daño, viñeta de daño y sonidos de
 * combate. Los emisores se reutilizan (sin crear objetos por golpe).
 */
export default class EffectsSystem {
  constructor(scene) {
    this.scene = scene;
    this.viewport = getViewport(scene);
    this.hitEmitter = scene.add
      .particles(0, 0, 'px_white', {
        emitting: false,
        lifespan: { min: 200, max: 380 },
        speed: { min: 60, max: 170 },
        scale: { start: 1.2, end: 0 },
        alpha: { start: 1, end: 0 },
      })
      .setDepth(DEPTH.EFFECTS);

    this.deathEmitter = scene.add
      .particles(0, 0, 'px_green', {
        emitting: false,
        lifespan: { min: 350, max: 650 },
        speed: { min: 40, max: 190 },
        scale: { start: 2, end: 0 },
        alpha: { start: 1, end: 0 },
      })
      .setDepth(DEPTH.EFFECTS);

    // Destellos verdes de la experiencia y de la subida de nivel
    this.xpEmitter = scene.add
      .particles(0, 0, 'px_xp', {
        emitting: false,
        lifespan: { min: 200, max: 360 },
        speed: { min: 30, max: 90 },
        scale: { start: 1.2, end: 0 },
        alpha: { start: 1, end: 0 },
      })
      .setDepth(DEPTH.EFFECTS);

    this.levelEmitter = scene.add
      .particles(0, 0, 'px_xp', {
        emitting: false,
        lifespan: { min: 600, max: 1000 },
        speed: { min: 60, max: 220 },
        scale: { start: 2, end: 0 },
        alpha: { start: 1, end: 0 },
      })
      .setDepth(DEPTH.EFFECTS);

    // Polvo bajo los pies: por debajo de las entidades, por encima del suelo
    this.dustEmitter = scene.add
      .particles(0, 0, 'px_dirt', {
        emitting: false,
        lifespan: { min: 250, max: 420 },
        speed: { min: 10, max: 35 },
        scale: { start: 1.3, end: 0 },
        alpha: { start: 0.8, end: 0 },
      })
      .setDepth(DEPTH.DECAL + 2);

    // Viñeta fija a la pantalla, justo debajo del HUD
    this.vignette = scene.add
      .image(this.viewport.width / 2, this.viewport.height / 2, 'vignette')
      .setDisplaySize(this.viewport.width, this.viewport.height)
      .setScrollFactor(0)
      .setDepth(DEPTH.HUD - 1)
      .setAlpha(0);
    onViewportResize(scene, (width, height) => {
      this.viewport = { width, height };
      this.vignette.setPosition(width / 2, height / 2).setDisplaySize(width, height);
    });
    this.flash = 0; // 1 = destello recién producido, decae a 0
    this.clock = 0;

    this.floating = new FloatingTextPool(scene);

    // Efectos de enemigos y oleadas
    this.portalEmitter = scene.add
      .particles(0, 0, 'px_portal', {
        emitting: false,
        lifespan: { min: 350, max: 700 },
        speed: { min: 20, max: 90 },
        scale: { start: 1.6, end: 0 },
        alpha: { start: 1, end: 0 },
      })
      .setDepth(DEPTH.DECAL + 3);
    this.fireEmitter = scene.add
      .particles(0, 0, 'px_ember', {
        emitting: false,
        lifespan: { min: 300, max: 700 },
        speed: { min: 60, max: 260 },
        scale: { start: 2.2, end: 0 },
        alpha: { start: 1, end: 0 },
      })
      .setDepth(DEPTH.EFFECTS);
    this.smokeEmitter = scene.add
      .particles(0, 0, 'px_smoke', {
        emitting: false,
        lifespan: { min: 500, max: 1000 },
        speed: { min: 30, max: 140 },
        scale: { start: 2.6, end: 0 },
        alpha: { start: 0.8, end: 0 },
      })
      .setDepth(DEPTH.EFFECTS);

    this.spawnFx = new FxPool(scene, 'spawn_ring', 12, DEPTH.DECAL + 3); // marca de aparición
    this.zoneFx = new FxPool(scene, 'blast_zone', 6, DEPTH.DECAL + 4); // destello de zona de explosión
    this.blastFx = new FxPool(scene, 'blast_ring', 6, DEPTH.EFFECTS); // onda expansiva
    this.ghostFx = new FxPool(scene, 'zombie_0', 20, 0); // restos de enemigos al morir

    // Armas: estelas de proyectiles, rayos y ondas
    this.trailEmitters = {
      white: this.hitEmitter,
      gold: scene.add.particles(0, 0, 'px_xp', { emitting: false, lifespan: { min: 200, max: 400 }, speed: { min: 10, max: 50 }, scale: { start: 1.4, end: 0 }, alpha: { start: 1, end: 0 } }).setDepth(DEPTH.EFFECTS),
      water: scene.add.particles(0, 0, 'px_water', { emitting: false, lifespan: { min: 250, max: 450 }, speed: { min: 10, max: 60 }, scale: { start: 1.5, end: 0 }, alpha: { start: 0.9, end: 0 } }).setDepth(DEPTH.EFFECTS),
      spark: scene.add.particles(0, 0, 'px_white', { emitting: false, lifespan: { min: 150, max: 300 }, speed: { min: 30, max: 110 }, scale: { start: 1.2, end: 0 }, alpha: { start: 1, end: 0 } }).setDepth(DEPTH.EFFECTS),
      fire: this.fireEmitter,
    };
    [this.hitEmitter, this.deathEmitter, this.xpEmitter, this.levelEmitter, this.portalEmitter, this.fireEmitter, this.smokeEmitter, this.dustEmitter,
      this.trailEmitters.gold, this.trailEmitters.water, this.trailEmitters.spark].forEach(withQuality);
    this.boltGfx = scene.add.graphics().setDepth(DEPTH.EFFECTS + 5);
    this.bolts = []; // rayos activos: { points, life }
  }

  enemyHit(x, y, amount, killed, enemy = null) {
    this.hitEmitter.explode(5, x, y);
    if (killed) {
      this.deathEmitter.explode(14, x, y);
      if (enemy && enemy.texture) this.deathGhost(enemy);
    }
    this.damageNumber(x, y - 26, amount, '#ffffff');
    Sfx.play(killed ? 'zombieDie' : 'hit');
  }

  playerHit(x, y, amount) {
    this.damageNumber(x, y, amount, '#ff5555');
    this.flash = 1;
    Sfx.play('hurt');
  }

  xpPickup(x, y, pitch = 1) {
    this.xpEmitter.explode(3, x, y);
    Sfx.play('xp', { pitch });
  }

  levelUp(x, y) {
    this.levelEmitter.explode(28, x, y);
  }

  /** Texto flotante sobre el jugador (p. ej. la mejora elegida). */
  upgradeText(x, y, text) {
    this.floating.show(x, y, text, '#ffff55');
  }

  /** El enemigo se vuelca, se enrojece y se desvanece. */
  deathGhost(enemy) {
    this.ghostFx.spawn({
      texture: enemy.texture.key,
      x: enemy.x,
      y: enemy.y,
      duration: 380,
      scaleFrom: enemy.scaleX,
      scaleTo: enemy.scaleX * 0.85,
      alphaFrom: 1,
      alphaTo: 0,
      spin: Math.random() < 0.5 ? 0.0035 : -0.0035,
      vy: -0.03,
      tint: 0xff5555,
      flipX: enemy.flipX,
      depth: enemy.depth,
    });
  }

  /** Marca de aparición: anillo púrpura que se cierra + partículas de portal. */
  spawnMarker(x, y, durationMs) {
    this.spawnFx.spawn({ x, y, duration: durationMs, scaleFrom: 1.6, scaleTo: 0.5, alphaFrom: 0.2, alphaTo: 1 });
    this.portalEmitter.explode(10, x, y);
  }

  /** Impacto de una flecha. */
  impact(x, y) {
    this.hitEmitter.explode(4, x, y);
  }

  fuseStarted() {
    Sfx.play('fuse');
  }

  /** Explosión del creeper: onda, fuego, humo, sacudida y sonido. */
  explosion(x, y, radius) {
    this.blastFx.spawn({ x, y, duration: 320, scaleFrom: 0.2, scaleTo: (radius / 60) * 1.15, alphaFrom: 1, alphaTo: 0 });
    this.zoneFx.spawn({ x, y, duration: 260, scaleFrom: radius / 60, scaleTo: radius / 60, alphaFrom: 1, alphaTo: 0 });
    this.fireEmitter.explode(26, x, y);
    this.smokeEmitter.explode(18, x, y);
    Sfx.play('explosion');
    // Solo las explosiones grandes sacuden la cámara (las de proyectiles pequeños no)
    if (radius >= 80 && Settings.get('screenShake')) this.scene.cameras.main.shake(240, 0.009);
  }

  /* ----------------------------- Jefes y dimensiones ----------------------------- */

  bossAlert() {
    Sfx.play('bossAlert');
    this.scene.cameras.main.flash(500, 120, 0, 0);
    if (Settings.get('screenShake')) this.scene.cameras.main.shake(700, 0.006);
  }

  /** Aparición dramática: rayo desde el cielo, onda y partículas. */
  bossEntrance(x, y) {
    this.lightning(x, y - 320, x, y);
    this.lightning(x - 60, y - 280, x, y);
    this.blastFx.spawn({ x, y, duration: 700, scaleFrom: 0.3, scaleTo: 4.2, alphaFrom: 1, alphaTo: 0, tint: 0xffffff });
    this.levelEmitter.explode(40, x, y);
    Sfx.play('phase');
  }

  bossPhase(x, y) {
    Sfx.play('phase');
    this.scene.cameras.main.flash(280, 255, 90, 60);
    if (Settings.get('screenShake')) this.scene.cameras.main.shake(400, 0.007);
    this.fireEmitter.explode(30, x, y);
  }

  /** Golpe de área de un jefe (círculo). */
  bossStrike(x, y, radius) {
    this.blastFx.spawn({ x, y, duration: 360, scaleFrom: 0.25, scaleTo: (radius / 60) * 1.1, alphaFrom: 1, alphaTo: 0, tint: 0xff6a3a });
    this.zoneFx.spawn({ x, y, duration: 300, scaleFrom: radius / 60, scaleTo: radius / 60, alphaFrom: 1, alphaTo: 0 });
    this.smokeEmitter.explode(10, x, y);
    Sfx.play('slam');
    if (radius >= 80 && Settings.get('screenShake')) this.scene.cameras.main.shake(200, 0.007);
  }

  bossDeathBurst(x, y) {
    this.deathEmitter.explode(16, x, y);
    this.fireEmitter.explode(10, x, y);
  }

  teleportMark(x, y) {
    this.portalEmitter.explode(8, x, y);
  }

  teleport(x0, y0, x1, y1) {
    this.portalEmitter.explode(14, x0, y0);
    this.portalEmitter.explode(14, x1, y1);
    Sfx.play('teleport');
  }

  meleeSwing(x, y) {
    this.hitEmitter.explode(4, x, y);
  }

  waveStart() {
    Sfx.play('waveStart');
    this.scene.cameras.main.flash(260, 80, 30, 80);
  }

  waveEnd() {
    Sfx.play('waveEnd');
  }

  /** Daño por fuego: número naranja pequeño y chispa (sin destello blanco). */
  dotHit(x, y, amount, killed, enemy = null) {
    this.damageNumber(x, y - 20, amount, '#ff9a3c');
    if (killed) {
      this.deathEmitter.explode(14, x, y);
      if (enemy && enemy.texture) this.deathGhost(enemy);
      Sfx.play('zombieDie');
    }
  }

  burnSpark(x, y) {
    this.fireEmitter.explode(1, x, y - 10);
  }

  /** Estela de un proyectil o ataque ('white' | 'gold' | 'water' | 'spark' | 'fire'). */
  weaponTrail(x, y, kind) {
    const emitter = this.trailEmitters[kind] ?? this.hitEmitter;
    emitter.explode(kind === 'gold' && Math.random() < 0.3 ? 4 : 1, x, y);
  }

  /** Rayo quebrado entre dos puntos (dura unos instantes). */
  lightning(x1, y1, x2, y2) {
    const points = [{ x: x1, y: y1 }];
    const steps = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 22));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      points.push({ x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 14, y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 14 });
    }
    points.push({ x: x2, y: y2 });
    this.bolts.push({ points, life: 160 });
    if (this.bolts.length > 24) this.bolts.shift();
    this.spawnSparkAt(x2, y2);
    Sfx.play('zap');
  }

  spawnSparkAt(x, y) {
    this.trailEmitters.spark.explode(5, x, y);
  }

  /** Onda sísmica del hacha. */
  shockwave(x, y, radius, big = false) {
    this.blastFx.spawn({ x, y, duration: big ? 380 : 280, scaleFrom: 0.25, scaleTo: (radius / 60) * 1.1, alphaFrom: 0.9, alphaTo: 0, tint: 0xd9b27a });
    this.smokeEmitter.explode(big ? 16 : 8, x, y);
    if (big && Settings.get('screenShake')) this.scene.cameras.main.shake(180, 0.006);
  }

  /** Una mejora de arma o pasiva elegida. */
  /** Curación: cruces verdes que suben y un destello verde. */
  heal(x, y, amount = 0) {
    for (let i = 0; i < 3; i++) {
      this.spawnFx.spawn({ x: x + (i - 1) * 14, y: y - 18, duration: 700 + i * 120, texture: 'heal_plus', scaleFrom: 1.2, scaleTo: 2.2, alphaFrom: 1, alphaTo: 0, vy: -0.045 });
    }
    this.xpEmitter.explode(6, x, y - 10);
    if (amount >= 1) this.damageNumber(x, y - 30, `+${Math.round(amount)}`, '#5dff7a');
    Sfx.play('heal');
  }

  weaponUpgrade(x, y) {
    this.levelEmitter.explode(14, x, y);
  }

  /** ¡Evolución! Explosión dorada, onda, destello y fanfarria. */
  evolution(x, y) {
    this.levelEmitter.explode(60, x, y);
    this.blastFx.spawn({ x, y, duration: 700, scaleFrom: 0.2, scaleTo: 3.6, alphaFrom: 1, alphaTo: 0, tint: 0xffd24a });
    this.scene.cameras.main.flash(300, 255, 210, 80);
    Sfx.play('evolve');
  }

  dust(x, y) {
    this.dustEmitter.explode(2, x, y);
  }

  damageNumber(x, y, amount, color) {
    if (!Settings.get('damageNumbers')) return;
    this.floating.show(x, y, `-${Math.round(amount)}`, color);
  }

  updateBolts(delta) {
    if (this.bolts.length === 0 && !this.boltsDrawn) return;
    const g = this.boltGfx;
    g.clear();
    this.boltsDrawn = this.bolts.length > 0;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= delta;
      if (b.life <= 0) {
        this.bolts.splice(i, 1);
        continue;
      }
      for (const [width, color] of [[5, 0x4aa8ff], [2, 0xffffff]]) {
        g.lineStyle(width, color, 1);
        for (let k = 1; k < b.points.length; k++) g.lineBetween(b.points[k - 1].x, b.points[k - 1].y, b.points[k].x, b.points[k].y);
      }
    }
  }

  /** `hpRatio` (0..1) activa el latido rojo cuando la vida es baja. */
  update(delta, hpRatio = 1) {
    this.floating.update(delta);
    this.spawnFx.update(delta);
    this.zoneFx.update(delta);
    this.blastFx.update(delta);
    this.ghostFx.update(delta);
    this.updateBolts(delta);
    this.clock += delta;
    this.flash = Math.max(0, this.flash - delta / FEEDBACK.damageFlashMs);
    const pulse = hpRatio < FEEDBACK.lowHealthRatio ? 0.22 + 0.12 * Math.sin(this.clock * 0.006) : 0;
    this.vignette.setAlpha(Math.max(this.flash * 0.85, pulse));
  }
}
