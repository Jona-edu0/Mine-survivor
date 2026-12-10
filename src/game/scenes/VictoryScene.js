import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { Settings } from '../utils/Settings.js';
import { formatTime, formatNumber } from '../utils/format.js';
import { combatRows, drawWeaponIcons, staggerIn } from '../ui/ResultWidgets.js';
import { Music } from '../utils/Music.js';
import { changeScene } from '../utils/SceneTransitions.js';
import { getViewport, onViewportResize } from '../ui/viewport.js';

/** Pantalla final: la partida completa (derrotar al Ender Dragon) con sus estadísticas. */
export default class VictoryScene extends Phaser.Scene {
  constructor() {
    super(SCENES.VICTORY);
  }

  init(data) {
    this.result = {
      timeMs: data?.timeMs ?? 0,
      kills: data?.kills ?? 0,
      level: data?.level ?? 1,
      bosses: data?.bosses ?? [],
      weapons: data?.weapons ?? [],
      passives: data?.passives ?? 0,
      relics: data?.relics ?? [],
      combat: data?.combat ?? {},
    };
    const best = Settings.get('bestWinMs');
    this.isRecord = best === 0 || (this.result.timeMs > 0 && this.result.timeMs < best);
    this.bestMs = this.isRecord ? this.result.timeMs : best;
    if (this.isRecord) Settings.set('bestWinMs', this.result.timeMs);
  }

  create() {
    this.transitioning = false;
    this.viewport = getViewport(this);
    Music.stop();
    this.cameras.main.fadeIn(600, 0, 0, 0);

    this.ground = this.add.tileSprite(0, 0, this.viewport.width, this.viewport.height, 'ground_end').setOrigin(0).setTileScale(1.5).setDepth(-3);
    this.veil = this.add.rectangle(0, 0, this.viewport.width, this.viewport.height, 0x10002a, 0.55).setOrigin(0).setDepth(-2);

    this.title = createText(this, this.viewport.width / 2, 62, '¡VICTORIA!', 46, '#ffd24a', { stroke: '#3a2400', strokeThickness: 8 });
    const title = this.title;
    title.setScale(0.3);
    this.subtitle = createText(this, this.viewport.width / 2, 112, 'Has derrotado al Ender Dragon y completado el viaje', 11, COLORS.text);

    this.panel = this.add.graphics();
    const r = this.result;
    const combat = combatRows(r.combat);
    const rows = [
      ['Tiempo total', formatTime(r.timeMs), COLORS.yellow],
      ['Jefes derrotados', `${r.bosses.length}/3`, COLORS.gold],
      ['Enemigos eliminados', formatNumber(r.kills), COLORS.yellow],
      ['Nivel alcanzado', String(r.level), COLORS.green],
      ['Habilidades · reliquias', `${r.passives} · ${r.relics.length}`, COLORS.text],
      combat[0],
      combat[1],
    ];
    this.rowObjects = [];
    rows.forEach(([label, value, color], i) => {
      this.rowObjects.push([
        createText(this, 0, 0, label, 13).setOrigin(0, 0.5),
        createText(this, 0, 0, value, 13, color).setOrigin(1, 0.5),
      ]);
    });

    // Armas obtenidas
    this.weaponHeader = createText(this, 0, 0, 'Armas', 13).setOrigin(0, 0.5);
    this.weaponObjects = [];
    this.bossNames = createText(this, this.viewport.width / 2, 392, r.bosses.join(' · '), 9, COLORS.gold);
    if (this.isRecord) {
      this.recordText = createText(this, 0, 0, '¡NUEVO RÉCORD DE VICTORIA!', 12, COLORS.green);
    } else {
      this.recordText = createText(this, 0, 0, `Mejor victoria: ${formatTime(this.bestMs)}`, 10, COLORS.gray);
    }
    this.textObjects = [this.subtitle, ...this.rowObjects.flat(), this.weaponHeader, this.bossNames, this.recordText];
    this.buttons = [
      new PixelButton(this, 0, 0, 'Nueva partida', () => changeScene(this, SCENES.GAME), { width: 300, height: 48 }),
      new PixelButton(this, 0, 0, 'Menú principal', () => changeScene(this, SCENES.MENU), { width: 300, height: 48 }),
    ];
    this.layoutViewport();
    onViewportResize(this, (width, height) => this.layoutViewport(width, height));
    title.setScale(0.3);
    this.tweens.add({ targets: title, scale: 1, duration: 600, ease: 'Back.easeOut' });
    staggerIn(this, this.textObjects, { delay: 500, step: 60 });
    if (this.isRecord) this.tweens.add({ targets: this.recordText, alpha: 0.3, duration: 450, yoyo: true, repeat: -1 });

    this.keysReady = false;
    this.time.delayedCall(700, () => { this.keysReady = true; });
    this.input.keyboard.on('keydown-ENTER', () => this.keysReady && changeScene(this, SCENES.GAME));
    this.input.keyboard.on('keydown-ESC', () => this.keysReady && changeScene(this, SCENES.MENU));
  }

  createParticles() {
    this.particles?.destroy();
    this.particles = this.add.particles(0, 0, 'px_xp', {
      x: { min: 0, max: this.viewport.width },
      y: -10,
      lifespan: { min: 3000, max: 5000 },
      speedY: { min: 40, max: 110 },
      scale: { start: 2, end: 0.5 },
      alpha: { start: 1, end: 0 },
      frequency: 90,
      maxAliveParticles: 60,
      blendMode: 'ADD',
    }).setDepth(-1);
  }

  layoutViewport(width = this.viewport.width, height = this.viewport.height) {
    this.viewport = { width, height };
    const offsetY = Math.max(0, (height - GAME.HEIGHT) / 2);
    const panelWidth = Math.min(900, Math.max(600, width - 120));
    const panel = { x: (width - panelWidth) / 2, y: 138 + offsetY, w: panelWidth, h: 262 };
    this.ground.setSize(width, height);
    this.veil.setSize(width, height);
    this.title.setPosition(width / 2, 62 + offsetY);
    this.subtitle.setPosition(width / 2, 112 + offsetY);
    this.tweens.killTweensOf([this.title, ...this.textObjects]);
    this.textObjects.forEach((object) => object.setAlpha(1));
    this.panel.clear();
    drawPanel(this.panel, panel.x, panel.y, panel.w, panel.h);
    this.rowObjects.forEach(([label, value], i) => {
      const y = panel.y + 22 + i * 26;
      label.setPosition(panel.x + 28, y);
      value.setPosition(panel.x + panel.w - 28, y);
    });
    this.weaponHeader.setPosition(panel.x + 28, panel.y + 222);
    this.weaponObjects.forEach((object) => object.destroy());
    const shown = Math.min(this.result.weapons.length, 6);
    const first = panel.x + panel.w - 50 - Math.max(0, shown - 1) * 52;
    this.weaponObjects = drawWeaponIcons(this, this.panel, this.result.weapons, { x: first, y: panel.y + 222 });
    this.bossNames.setPosition(width / 2, panel.y + 254);
    this.recordText.setPosition(width / 2, panel.y + 276);
    this.buttons[0].setPosition(width / 2 - 170, height - 62);
    this.buttons[1].setPosition(width / 2 + 170, height - 62);
    this.createParticles();
  }
}
