import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { Settings } from '../utils/Settings.js';
import { formatTime } from '../utils/format.js';
import { changeScene } from '../utils/SceneTransitions.js';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super(SCENES.GAME_OVER);
  }

  init(data) {
    this.result = { timeMs: data?.timeMs ?? 0, kills: data?.kills ?? 0, level: data?.level ?? 1, wave: data?.wave ?? 1,
      dimension: data?.dimension ?? 'Overworld', bosses: data?.bosses ?? [],
    };
    const best = Settings.get('bestTimeMs');
    this.isRecord = this.result.timeMs > best;
    this.bestMs = Math.max(best, this.result.timeMs);
    if (this.isRecord) Settings.set('bestTimeMs', this.result.timeMs);
  }

  create() {
    this.transitioning = false;
    this.cameras.main.fadeIn(400, 0, 0, 0);

    this.ground = this.add.tileSprite(0, 0, W, H, 'netherrack').setOrigin(0).setTileScale(1.5);
    this.add.rectangle(0, 0, W, H, 0x2a0000, 0.6).setOrigin(0);
    this.add.particles(0, 0, 'px_ember', {
      x: { min: 0, max: W },
      y: H + 10,
      lifespan: { min: 3000, max: 6000 },
      speedY: { min: -80, max: -30 },
      scale: { start: 1.6, end: 0 },
      alpha: { start: 1, end: 0 },
      frequency: 80,
      blendMode: 'ADD',
    });

    createText(this, W / 2, 90, '¡HAS MUERTO!', 44, COLORS.red, { stroke: '#2a0000', strokeThickness: 8 });
    createText(this, W / 2, 140, 'La horda ha acabado contigo', 12, COLORS.gray);

    const g = this.add.graphics();
    drawPanel(g, W / 2 - 280, 160, 560, 226);
    const rows = [
      ['Tiempo sobrevivido', formatTime(this.result.timeMs), COLORS.yellow],
      ['Progreso', `${this.result.dimension} · Oleada ${this.result.wave}`, COLORS.gold],
      ['Jefes derrotados', `${this.result.bosses.length}/3`, COLORS.gold],
      ['Enemigos derrotados', String(this.result.kills), COLORS.yellow],
      ['Nivel alcanzado', String(this.result.level), COLORS.green],
      ['Mejor tiempo', formatTime(this.bestMs), COLORS.gold],
    ];
    rows.forEach(([label, value, color], i) => {
      const y = 190 + i * 32;
      createText(this, W / 2 - 250, y, label, 14).setOrigin(0, 0.5);
      createText(this, W / 2 + 250, y, value, 14, color).setOrigin(1, 0.5);
    });

    if (this.isRecord && this.result.timeMs > 0) {
      const badge = createText(this, W / 2, 404, '¡NUEVO RÉCORD!', 12, COLORS.green);
      this.tweens.add({ targets: badge, alpha: 0.3, duration: 450, yoyo: true, repeat: -1 });
    }

    new PixelButton(this, W / 2, 440, 'Volver a jugar', () => this.retry(), { width: 320, height: 48 });
    new PixelButton(this, W / 2, 498, 'Menú principal', () => this.toMenu(), { width: 320, height: 48 });

    // Los atajos esperan medio segundo para no saltarse la pantalla sin querer
    this.keysReady = false;
    this.time.delayedCall(500, () => {
      this.keysReady = true;
    });
    this.input.keyboard.on('keydown-ENTER', () => this.keysReady && this.retry());
    this.input.keyboard.on('keydown-R', () => this.keysReady && this.retry());
    this.input.keyboard.on('keydown-ESC', () => this.keysReady && this.toMenu());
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
