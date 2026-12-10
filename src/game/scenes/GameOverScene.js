import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { combatRows, drawWeaponIcons, staggerIn } from '../ui/ResultWidgets.js';
import { Settings } from '../utils/Settings.js';
import { formatTime, formatNumber } from '../utils/format.js';
import { changeScene } from '../utils/SceneTransitions.js';
import { getViewport, onViewportResize } from '../ui/viewport.js';

/** Pantalla de derrota: estadísticas de la partida y del combate, armas usadas y atajos. */
export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super(SCENES.GAME_OVER);
  }

  init(data) {
    this.result = {
      timeMs: data?.timeMs ?? 0,
      kills: data?.kills ?? 0,
      level: data?.level ?? 1,
      wave: data?.wave ?? 1,
      dimension: data?.dimension ?? 'Overworld',
      bosses: data?.bosses ?? [],
      weapons: data?.weapons ?? [],
      combat: data?.combat ?? {},
    };
    const best = Settings.get('bestTimeMs');
    this.isRecord = this.result.timeMs > best;
    this.bestMs = Math.max(best, this.result.timeMs);
    if (this.isRecord) Settings.set('bestTimeMs', this.result.timeMs);
  }

  create() {
    this.transitioning = false;
    this.viewport = getViewport(this);
    this.cameras.main.fadeIn(500, 0, 0, 0);

    this.ground = this.add.tileSprite(0, 0, this.viewport.width, this.viewport.height, 'netherrack').setOrigin(0).setTileScale(1.5).setDepth(-3);
    this.veil = this.add.rectangle(0, 0, this.viewport.width, this.viewport.height, 0x2a0000, 0.62).setOrigin(0).setDepth(-2);

    // Título: cae con un golpe y tiembla un instante
    this.title = createText(this, this.viewport.width / 2, 66, '¡HAS MUERTO!', 44, COLORS.red, { stroke: '#2a0000', strokeThickness: 8 });
    const title = this.title;
    this.subtitle = createText(this, this.viewport.width / 2, 112, 'La horda ha acabado contigo', 12, COLORS.gray);

    this.panel = this.add.graphics();
    const r = this.result;

    const left = [
      ['Tiempo sobrevivido', formatTime(r.timeMs), COLORS.yellow],
      ['Progreso', `${r.dimension} · Oleada ${r.wave}`, COLORS.gold],
      ['Jefes derrotados', `${r.bosses.length}/3`, COLORS.gold],
      ['Enemigos derrotados', formatNumber(r.kills), COLORS.yellow],
      ['Nivel alcanzado', String(r.level), COLORS.green],
      ['Mejor tiempo', formatTime(this.bestMs), COLORS.gold],
    ];
    this.leftHeader = createText(this, 0, 0, 'PARTIDA', 12, '#ff7a2f').setOrigin(0, 0.5);
    this.leftRows = this.addRows(left);
    const right = combatRows(r.combat);
    this.rightHeader = createText(this, 0, 0, 'COMBATE', 12, '#ff7a2f').setOrigin(0, 0.5);
    this.rightRows = this.addRows(right);
    this.weaponHeader = createText(this, 0, 0, 'ARMAS', 12, '#ff7a2f').setOrigin(0, 0.5);
    this.weaponObjects = [];
    this.textObjects = [
      title, this.subtitle, this.leftHeader, this.rightHeader, this.weaponHeader,
      ...this.leftRows.flat(), ...this.rightRows.flat(),
    ];

    if (this.isRecord && r.timeMs > 0) {
      this.badge = createText(this, 0, 0, '¡NUEVO RÉCORD!', 12, COLORS.green);
      this.tweens.add({ targets: this.badge, alpha: 0.3, duration: 450, yoyo: true, repeat: -1 });
    }

    this.retryButton = new PixelButton(this, 0, 0, 'Volver a jugar', () => this.retry(), { width: 320, height: 44 });
    this.menuButton = new PixelButton(this, 0, 0, 'Menú principal', () => this.toMenu(), { width: 320, height: 44 });
    this.layoutViewport();
    onViewportResize(this, (width, height) => this.layoutViewport(width, height));
    title.setScale(1.6).setAlpha(0);
    this.tweens.add({ targets: title, scale: 1, alpha: 1, duration: 450, ease: 'Back.easeOut' });
    staggerIn(this, [title, this.subtitle], { delay: 0, step: 150, dy: 0 });
    staggerIn(this, [...this.textObjects.slice(2), ...this.weaponObjects], { delay: 450, step: 55 });

    // Los atajos esperan medio segundo para no saltarse la pantalla sin querer
    this.keysReady = false;
    this.time.delayedCall(500, () => {
      this.keysReady = true;
    });
    this.input.keyboard.on('keydown-ENTER', () => this.keysReady && this.retry());
    this.input.keyboard.on('keydown-R', () => this.keysReady && this.retry());
    this.input.keyboard.on('keydown-ESC', () => this.keysReady && this.toMenu());
  }

  addRows(rows) {
    return rows.map(([label, value, color]) => [
      createText(this, 0, 0, label, 13).setOrigin(0, 0.5),
      createText(this, 0, 0, value, 13, color).setOrigin(1, 0.5),
    ]);
  }

  createEmbers() {
    this.embers?.destroy();
    this.embers = this.add.particles(0, 0, 'px_ember', {
      x: { min: 0, max: this.viewport.width },
      y: this.viewport.height + 10,
      lifespan: { min: 3000, max: 6000 },
      speedY: { min: -80, max: -30 },
      scale: { start: 1.6, end: 0 },
      alpha: { start: 1, end: 0 },
      frequency: 80,
      maxAliveParticles: 50,
      blendMode: 'ADD',
    }).setDepth(-1);
  }

  layoutViewport(width = this.viewport.width, height = this.viewport.height) {
    this.viewport = { width, height };
    const offsetY = Math.max(0, (height - GAME.HEIGHT) / 2);
    const panel = { x: 60, y: 138 + offsetY, w: width - 120, h: 262 };
    this.ground.setSize(width, height);
    this.veil.setSize(width, height);
    this.title.setPosition(width / 2, 66 + offsetY);
    this.subtitle.setPosition(width / 2, 112 + offsetY);
    this.textObjects.forEach((object) => this.tweens.killTweensOf(object));
    this.textObjects.forEach((object) => object.setAlpha(1));
    this.panel.clear();
    drawPanel(this.panel, panel.x, panel.y, panel.w, panel.h);
    this.panel.fillStyle(0x000000, 0.6).fillRect(width / 2 - 2, panel.y + 20, 4, 222);
    this.leftHeader.setPosition(panel.x + 30, panel.y + 28);
    this.rightHeader.setPosition(width / 2 + 30, panel.y + 28);
    this.weaponHeader.setPosition(width / 2 + 30, panel.y + 184);
    this.leftRows.forEach(([label, value], i) => {
      const y = panel.y + 60 + i * 30;
      label.setPosition(panel.x + 30, y);
      value.setPosition(width / 2 - 30, y);
    });
    this.rightRows.forEach(([label, value], i) => {
      const y = panel.y + 60 + i * 30;
      label.setPosition(width / 2 + 30, y);
      value.setPosition(panel.x + panel.w - 30, y);
    });
    this.weaponObjects.forEach((object) => object.destroy());
    this.weaponObjects = drawWeaponIcons(this, this.panel, this.result.weapons, { x: width / 2 + 50, y: panel.y + 222 });
    this.weaponObjects.forEach((object) => object.setAlpha(1));
    this.badge?.setPosition(width / 2, height - 122).setAlpha(1);
    this.retryButton.setPosition(width / 2, height - 80);
    this.menuButton.setPosition(width / 2, height - 34);
    this.createEmbers();
  }

  update(time, delta) {
    this.ground.tilePositionX += delta * 0.01;
  }

  retry() {
    changeScene(this, SCENES.GAME);
  }

  toMenu() {
    changeScene(this, SCENES.MENU);
  }
}
