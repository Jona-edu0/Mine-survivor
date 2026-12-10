import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { Settings } from '../utils/Settings.js';
import { formatTime, formatNumber } from '../utils/format.js';
import { combatRows, drawWeaponIcons, staggerIn } from '../ui/ResultWidgets.js';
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
      combat: data?.combat ?? {},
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
    const objs = [];
    rows.forEach(([label, value, color], i) => {
      const y = 160 + i * 26;
      objs.push(createText(this, W / 2 - 272, y, label, 13).setOrigin(0, 0.5));
      objs.push(createText(this, W / 2 + 272, y, value, 13, color).setOrigin(1, 0.5));
    });

    // Armas obtenidas
    objs.push(createText(this, W / 2 - 272, 360, 'Armas', 13).setOrigin(0, 0.5));
    const shown = Math.min(r.weapons.length, 6);
    objs.push(...drawWeaponIcons(this, g, r.weapons, { x: W / 2 + 272 - 22 - (shown - 1) * 52, y: 360 }));
    staggerIn(this, objs, { delay: 500, step: 60 });

    createText(this, W / 2, 392, r.bosses.join(' · '), 9, COLORS.gold);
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
