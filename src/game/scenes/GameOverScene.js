import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { combatRows, drawWeaponIcons, staggerIn } from '../ui/ResultWidgets.js';
import { Settings } from '../utils/Settings.js';
import { formatTime, formatNumber } from '../utils/format.js';
import { changeScene } from '../utils/SceneTransitions.js';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;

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
    this.cameras.main.fadeIn(500, 0, 0, 0);

    this.ground = this.add.tileSprite(0, 0, W, H, 'netherrack').setOrigin(0).setTileScale(1.5);
    this.add.rectangle(0, 0, W, H, 0x2a0000, 0.62).setOrigin(0);
    this.add.particles(0, 0, 'px_ember', {
      x: { min: 0, max: W },
      y: H + 10,
      lifespan: { min: 3000, max: 6000 },
      speedY: { min: -80, max: -30 },
      scale: { start: 1.6, end: 0 },
      alpha: { start: 1, end: 0 },
      frequency: 80,
      maxAliveParticles: 50,
      blendMode: 'ADD',
    });

    // Título: cae con un golpe y tiembla un instante
    const title = createText(this, W / 2, 66, '¡HAS MUERTO!', 44, COLORS.red, { stroke: '#2a0000', strokeThickness: 8 });
    title.setScale(1.6).setAlpha(0);
    this.tweens.add({ targets: title, scale: 1, alpha: 1, duration: 450, ease: 'Back.easeOut' });
    const sub = createText(this, W / 2, 112, 'La horda ha acabado contigo', 12, COLORS.gray);

    const g = this.add.graphics();
    drawPanel(g, 60, 138, 840, 262);
    g.fillStyle(0x000000, 0.6).fillRect(478, 158, 4, 222); // separador de columnas
    const r = this.result;

    const left = [
      ['Tiempo sobrevivido', formatTime(r.timeMs), COLORS.yellow],
      ['Progreso', `${r.dimension} · Oleada ${r.wave}`, COLORS.gold],
      ['Jefes derrotados', `${r.bosses.length}/3`, COLORS.gold],
      ['Enemigos derrotados', formatNumber(r.kills), COLORS.yellow],
      ['Nivel alcanzado', String(r.level), COLORS.green],
      ['Mejor tiempo', formatTime(this.bestMs), COLORS.gold],
    ];
    const objs = [createText(this, 90, 166, 'PARTIDA', 12, '#ff7a2f').setOrigin(0, 0.5)];
    this.addRows(objs, left, 90, 450, 198);
    const right = combatRows(r.combat);
    objs.push(createText(this, 510, 166, 'COMBATE', 12, '#ff7a2f').setOrigin(0, 0.5));
    this.addRows(objs, right, 510, 870, 198);

    objs.push(createText(this, 510, 322, 'ARMAS', 12, '#ff7a2f').setOrigin(0, 0.5));
    objs.push(...drawWeaponIcons(this, g, r.weapons, { x: 530, y: 360 }));
    staggerIn(this, [title, sub], { delay: 0, step: 150, dy: 0 });
    staggerIn(this, objs, { delay: 450, step: 55 });

    if (this.isRecord && r.timeMs > 0) {
      const badge = createText(this, W / 2, 418, '¡NUEVO RÉCORD!', 12, COLORS.green);
      this.tweens.add({ targets: badge, alpha: 0.3, duration: 450, yoyo: true, repeat: -1 });
    }

    new PixelButton(this, W / 2, 460, 'Volver a jugar', () => this.retry(), { width: 320, height: 44 });
    new PixelButton(this, W / 2, 506, 'Menú principal', () => this.toMenu(), { width: 320, height: 44 });

    // Los atajos esperan medio segundo para no saltarse la pantalla sin querer
    this.keysReady = false;
    this.time.delayedCall(500, () => {
      this.keysReady = true;
    });
    this.input.keyboard.on('keydown-ENTER', () => this.keysReady && this.retry());
    this.input.keyboard.on('keydown-R', () => this.keysReady && this.retry());
    this.input.keyboard.on('keydown-ESC', () => this.keysReady && this.toMenu());
  }

  addRows(objs, rows, xLeft, xRight, y0) {
    rows.forEach(([label, value, color], i) => {
      const y = y0 + i * 30;
      objs.push(createText(this, xLeft, y, label, 13).setOrigin(0, 0.5));
      objs.push(createText(this, xRight, y, value, 13, color).setOrigin(1, 0.5));
    });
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
