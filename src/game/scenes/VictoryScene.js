import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { Settings } from '../utils/Settings.js';
import { formatTime } from '../utils/format.js';
import { Music } from '../utils/Music.js';
import { changeScene } from '../utils/SceneTransitions.js';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;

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
    };
    const best = Settings.get('bestWinMs');
    this.isRecord = best === 0 || (this.result.timeMs > 0 && this.result.timeMs < best);
    this.bestMs = this.isRecord ? this.result.timeMs : best;
    if (this.isRecord) Settings.set('bestWinMs', this.result.timeMs);
  }

  create() {
    this.transitioning = false;
    Music.stop();
    this.cameras.main.fadeIn(600, 0, 0, 0);

    this.add.tileSprite(0, 0, W, H, 'ground_end').setOrigin(0).setTileScale(1.5);
    this.add.rectangle(0, 0, W, H, 0x10002a, 0.55).setOrigin(0);
    this.add.particles(0, 0, 'px_xp', {
      x: { min: 0, max: W },
      y: -10,
      lifespan: { min: 3000, max: 5000 },
      speedY: { min: 40, max: 110 },
      scale: { start: 2, end: 0.5 },
      alpha: { start: 1, end: 0 },
      frequency: 90,
      maxAliveParticles: 60,
      blendMode: 'ADD',
    });

    const title = createText(this, W / 2, 62, '¡VICTORIA!', 46, '#ffd24a', { stroke: '#3a2400', strokeThickness: 8 });
    title.setScale(0.3);
    this.tweens.add({ targets: title, scale: 1, duration: 600, ease: 'Back.easeOut' });
    createText(this, W / 2, 112, 'Has derrotado al Ender Dragon y completado el viaje', 11, COLORS.text);

    const g = this.add.graphics();
    drawPanel(g, W / 2 - 300, 138, 600, 262);
    const r = this.result;
    const rows = [
      ['Tiempo total', formatTime(r.timeMs), COLORS.yellow],
      ['Jefes derrotados', `${r.bosses.length}/3`, COLORS.gold],
      ['Enemigos eliminados', String(r.kills), COLORS.yellow],
      ['Nivel alcanzado', String(r.level), COLORS.green],
      ['Habilidades · reliquias', `${r.passives} · ${r.relics.length}`, COLORS.text],
    ];
    rows.forEach(([label, value, color], i) => {
      const y = 168 + i * 32;
      createText(this, W / 2 - 272, y, label, 13).setOrigin(0, 0.5);
      createText(this, W / 2 + 272, y, value, 13, color).setOrigin(1, 0.5);
    });

    // Armas obtenidas
    createText(this, W / 2 - 272, 340, 'Armas', 13).setOrigin(0, 0.5);
    r.weapons.slice(0, 6).forEach((w, i) => {
      const x = W / 2 + 272 - 28 - (r.weapons.length - 1 - i) * 52;
      g.fillStyle(w.evolved ? 0xffd24a : 0x000000, 1).fillRect(x - 22, 322, 44, 44);
      g.fillStyle(0x8b8b8b, 1).fillRect(x - 20, 324, 40, 40);
      this.add.image(x, 343, w.icon).setScale(3);
      createText(this, x + 18, 363, w.level >= w.maxLevel ? 'MAX' : String(w.level), 8, COLORS.yellow).setOrigin(1, 1);
      if (w.evolved) this.add.image(x + 12, 330, 'icon_evolved');
    });

    createText(this, W / 2, 384, r.bosses.join(' · '), 9, COLORS.gold);
    if (this.isRecord) {
      const badge = createText(this, W / 2, 414, '¡NUEVO RÉCORD DE VICTORIA!', 12, COLORS.green);
      this.tweens.add({ targets: badge, alpha: 0.3, duration: 450, yoyo: true, repeat: -1 });
    } else {
      createText(this, W / 2, 414, `Mejor victoria: ${formatTime(this.bestMs)}`, 10, COLORS.gray);
    }

    new PixelButton(this, W / 2 - 170, 478, 'Nueva partida', () => changeScene(this, SCENES.GAME), { width: 300, height: 48 });
    new PixelButton(this, W / 2 + 170, 478, 'Menú principal', () => changeScene(this, SCENES.MENU), { width: 300, height: 48 });

    this.keysReady = false;
    this.time.delayedCall(700, () => { this.keysReady = true; });
    this.input.keyboard.on('keydown-ENTER', () => this.keysReady && changeScene(this, SCENES.GAME));
    this.input.keyboard.on('keydown-ESC', () => this.keysReady && changeScene(this, SCENES.MENU));
  }
}
