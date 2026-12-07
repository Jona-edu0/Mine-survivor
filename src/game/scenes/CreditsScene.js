import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { changeScene } from '../utils/SceneTransitions.js';
import { CREDITS } from '../data/credits.js';
import { CREDITS_PANEL, layoutCredits } from '../ui/creditsLayout.js';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;

/**
 * Pantalla de Créditos. Reutiliza el estilo del menú (suelo, cielo, nubes, brasas, panel y botón
 * de Minecraft) y los créditos aparecen uno a uno. Los datos viven en data/credits.js.
 */
export default class CreditsScene extends Phaser.Scene {
  constructor() {
    super(SCENES.CREDITS);
  }

  create() {
    this.transitioning = false;
    this.cameras.main.fadeIn(300, 0, 0, 0);

    this.buildBackground();
    const appear = []; // elementos que entran en orden: { obj, dy }

    // Título destacado
    const label = createText(this, W / 2, 24, CREDITS.label, 12, COLORS.yellow).setDepth(50);
    const title = createText(this, W / 2, 66, CREDITS.title, 40, '#ff7a2f', { stroke: '#3a1500', strokeThickness: 8 }).setDepth(50);
    const steve = this.add.sprite(100, 66, 'player_idle').setScale(2).setDepth(50);
    steve.play('player-walk');
    const zombie = this.add.sprite(W - 100, 66, 'zombie_0').setScale(2).setFlipX(true).setDepth(50);
    zombie.play('zombie-walk');

    // Panel con los créditos
    const { x, y, w, h } = CREDITS_PANEL;
    const panel = this.add.graphics().setDepth(20);
    drawPanel(panel, x, y, w, h, { fill: 0x202020, alpha: 0.92 });

    const layout = layoutCredits(CREDITS);
    for (const it of layout.items) {
      let obj;
      if (it.kind === 'rule') obj = this.buildRule(it);
      else obj = createText(this, it.x, it.y, it.text, it.size, it.color).setDepth(30);
      appear.push({ obj, dy: 14 });
    }

    // Botón para volver
    this.backButton = new PixelButton(this, W / 2, 494, 'Volver al menú', () => this.goBack(), { width: 300, height: 44 });
    this.backButton.setDepth(40);

    this.input.keyboard.on('keydown-ESC', () => this.goBack());
    this.input.keyboard.on('keydown-ENTER', () => this.goBack());
    this.input.keyboard.on('keydown-BACKSPACE', () => this.goBack());

    this.playIntro({ label, title, panel, appear, steve, zombie });
  }

  update(time, delta) {
    this.ground.tilePositionX += delta * 0.03;
    this.ground.tilePositionY += delta * 0.012;
    for (const c of this.clouds) {
      c.x += c.speed * delta * 0.001;
      if (c.x > W + 120) c.x = -120;
    }
  }

  goBack() {
    changeScene(this, SCENES.MENU);
  }

  /* ----------------------------- Animación ----------------------------- */

  playIntro({ label, title, panel, appear, steve, zombie }) {
    // El título cae con rebote y luego flota suavemente (igual que en el menú)
    const titleY = title.y;
    title.y = titleY - 70;
    title.setAlpha(0);
    this.tweens.add({
      targets: title,
      y: titleY,
      alpha: 1,
      duration: 650,
      ease: 'Bounce.out',
      onComplete: () => this.tweens.add({ targets: title, y: '+=5', duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' }),
    });
    this.fadeIn([label, steve, zombie], 400, 150);

    panel.setAlpha(0);
    this.tweens.add({ targets: panel, alpha: 1, duration: 400, delay: 250 });

    // Los textos aparecen de uno en uno, subiendo un poco
    appear.forEach(({ obj, dy }, i) => {
      const targetY = obj.y;
      obj.setAlpha(0);
      obj.y = targetY + dy;
      this.tweens.add({ targets: obj, alpha: 1, y: targetY, duration: 380, delay: 500 + i * 130, ease: 'Sine.out' });
    });

    this.backButton.setAlpha(0);
    this.tweens.add({ targets: this.backButton, alpha: 1, duration: 400, delay: 600 + appear.length * 130 });
  }

  fadeIn(targets, duration, delay) {
    targets.forEach((t) => t.setAlpha(0));
    this.tweens.add({ targets, alpha: 1, duration, delay });
  }

  /** Línea decorativa de bloques de hierba entre secciones. */
  buildRule(it) {
    const g = this.add.graphics().setDepth(30);
    const block = 8;
    const step = 12;
    const count = Math.floor(it.width / step);
    const startX = it.x - (count * step - (step - block)) / 2;
    for (let i = 0; i < count; i++) {
      g.fillStyle(0x000000, 1).fillRect(startX + i * step - 1, it.y - 3, block + 2, 6);
      g.fillStyle(i % 2 ? 0x6aa84f : 0x4f8a3a, 1).fillRect(startX + i * step, it.y - 2, block, 4);
    }
    g.y = 0;
    return g;
  }

  /* ----------------------------- Fondo ----------------------------- */

  buildBackground() {
    this.ground = this.add.tileSprite(0, 0, W, H, 'ground').setOrigin(0).setDepth(0);

    const sky = this.add.graphics().setDepth(1);
    const bands = 9;
    for (let i = 0; i < bands; i++) {
      sky.fillStyle(0x2b0a24, 0.78 * (1 - i / bands));
      sky.fillRect(0, i * (H / bands), W, H / bands + 1);
    }

    this.clouds = [];
    for (let i = 0; i < 5; i++) {
      const cloud = this.add.image(Phaser.Math.Between(0, W), Phaser.Math.Between(20, 100), 'cloud').setAlpha(0.6).setDepth(2);
      cloud.speed = Phaser.Math.Between(8, 22);
      this.clouds.push(cloud);
    }

    this.add.image(40, H + 30, 'tree_oak').setOrigin(0.5, 1).setScale(2.5).setDepth(5);
    this.add.image(W - 40, H + 30, 'tree_dark').setOrigin(0.5, 1).setScale(2.5).setDepth(5);

    this.add
      .particles(0, 0, 'px_ember', {
        x: { min: 0, max: W },
        y: H + 10,
        lifespan: { min: 3000, max: 6000 },
        speedY: { min: -70, max: -25 },
        speedX: { min: -15, max: 15 },
        scale: { start: 1.6, end: 0 },
        alpha: { start: 1, end: 0 },
        frequency: 110,
        blendMode: 'ADD',
      })
      .setDepth(7);
  }
}
