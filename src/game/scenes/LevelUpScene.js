import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText } from '../ui/UIKit.js';
import UpgradeCard, { CARD } from '../ui/UpgradeCard.js';
import { Sfx } from '../utils/Sfx.js';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;
const GAP = 28;

/**
 * Menú de subida de nivel. Se lanza ENCIMA de GameScene, que queda pausada
 * (así se detienen enemigos, ataques, tiempo y daño, pero el fondo sigue
 * visible). Recibe { level, choices, onChoose }: `onChoose(id)` aplica la
 * mejora y devuelve los datos del siguiente menú (si hay más niveles
 * pendientes) o null para reanudar la partida.
 */
export default class LevelUpScene extends Phaser.Scene {
  constructor() {
    super(SCENES.LEVEL_UP);
  }

  init(data) {
    this.payload = data;
  }

  create() {
    const { level, choices, title: customTitle, subtitle } = this.payload;
    const touch = this.sys.game.device.input.touch;
    this.chosen = false;
    this.locked = true; // evita elegir sin querer al abrirse
    this.cards = [];

    this.add.rectangle(0, 0, W, H, 0x000000, 0.62).setOrigin(0);

    // Lluvia de destellos verdes
    this.add.particles(0, 0, 'px_xp', {
      x: { min: 0, max: W },
      y: -10,
      lifespan: { min: 2500, max: 4000 },
      speedY: { min: 50, max: 130 },
      speedX: { min: -20, max: 20 },
      scale: { start: 1.8, end: 0.4 },
      alpha: { start: 1, end: 0 },
      frequency: 60,
      blendMode: 'ADD',
    });
    this.burst = this.add
      .particles(0, 0, 'px_xp', {
        emitting: false,
        lifespan: { min: 400, max: 800 },
        speed: { min: 80, max: 260 },
        scale: { start: 2.2, end: 0 },
        alpha: { start: 1, end: 0 },
      })
      .setDepth(50);

    const title = createText(this, W / 2, 100, customTitle ?? `¡NIVEL ${level}!`, customTitle ? 30 : 34, customTitle ? '#ffd24a' : '#80ff20', { stroke: '#0a2a00', strokeThickness: 6 });
    title.setScale(0.2);
    this.tweens.add({ targets: title, scale: 1, duration: 380, ease: 'Back.easeOut' });
    createText(this, W / 2, 134, subtitle ?? (touch ? 'Toca una tarjeta para elegirla' : 'Elige una mejora'), 12, COLORS.text);

    // Tarjetas centradas según cuántas haya
    const n = choices.length;
    const totalW = n * CARD.w + (n - 1) * GAP;
    const startX = (W - totalW) / 2 + CARD.w / 2;
    const y = 320;
    choices.forEach((view, i) => {
      const card = new UpgradeCard(this, startX + i * (CARD.w + GAP), y + 40, view, i, (index) => this.choose(index));
      card.setAlpha(0);
      this.tweens.add({ targets: card, y, alpha: 1, duration: 260, delay: 120 + i * 90, ease: 'Back.easeOut' });
      this.cards.push(card);
    });

    ['ONE', 'TWO', 'THREE'].forEach((key, i) => {
      this.input.keyboard.on(`keydown-${key}`, () => this.choose(i));
    });

    Sfx.play('levelUp');
    this.time.delayedCall(420, () => {
      this.locked = false;
    });
  }

  choose(index) {
    if (this.chosen || this.locked || !this.cards[index]) return;
    this.chosen = true;
    const card = this.cards[index];

    Sfx.play('select');
    this.cameras.main.flash(140, 255, 255, 255);
    this.burst.explode(36, card.x, card.y);
    this.cards.forEach((c, i) => {
      if (i !== index) this.tweens.add({ targets: c, alpha: 0, duration: 180 });
    });
    this.tweens.add({ targets: card, scale: 1.08, duration: 150, yoyo: true });

    this.time.delayedCall(340, () => this.finish(card.view.id));
  }

  finish(id) {
    const next = this.payload.onChoose(id);
    if (next) {
      this.scene.restart(next); // quedan niveles por resolver: nuevo menú sin reanudar
    } else {
      this.scene.resume(SCENES.GAME);
      this.scene.stop();
    }
  }
}
