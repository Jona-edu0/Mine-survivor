import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { changeScene } from '../utils/SceneTransitions.js';
import { buildBackdrop } from '../ui/Backdrop.js';
import { CREDITS } from '../data/credits.js';
import { CREDITS_PANEL, layoutCredits } from '../ui/creditsLayout.js';
import { getViewport, onViewportResize } from '../ui/viewport.js';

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
    this.viewport = getViewport(this);
    this.cameras.main.fadeIn(300, 0, 0, 0);

    this.backdrop = buildBackdrop(this, { cloudCount: 5, cloudMaxY: 100, emberFrequency: 110 });

    // Título destacado
    this.label = createText(this, this.viewport.width / 2, 24, CREDITS.label, 12, COLORS.yellow).setDepth(50);
    this.title = createText(this, this.viewport.width / 2, 66, CREDITS.title, 40, '#ff7a2f', { stroke: '#3a1500', strokeThickness: 8 }).setDepth(50);
    this.steve = this.add.sprite(100, 66, 'player_idle').setScale(2).setDepth(50);
    this.steve.play('player-walk');
    this.zombie = this.add.sprite(this.viewport.width - 100, 66, 'zombie_0').setScale(2).setFlipX(true).setDepth(50);
    this.zombie.play('zombie-walk');

    // Panel con los créditos
    this.panel = this.add.graphics().setDepth(20);
    this.creditObjects = [];
    this.appear = [];

    // Botón para volver
    this.backButton = new PixelButton(this, this.viewport.width / 2, 494, 'Volver al menú', () => this.goBack(), { width: 300, height: 44 });
    this.backButton.setDepth(40);
    this.layoutViewport();
    onViewportResize(this, (width, height) => this.layoutViewport(width, height));

    this.input.keyboard.on('keydown-ESC', () => this.goBack());
    this.input.keyboard.on('keydown-ENTER', () => this.goBack());
    this.input.keyboard.on('keydown-BACKSPACE', () => this.goBack());

    this.playIntro({ label: this.label, title: this.title, panel: this.panel, appear: this.appear, steve: this.steve, zombie: this.zombie });
  }

  update(time, delta) {
    this.backdrop.update(delta);
  }

  goBack() {
    changeScene(this, SCENES.MENU);
  }

  layoutViewport(width = this.viewport.width, height = this.viewport.height) {
    this.viewport = { width, height };
    const offsetY = Math.max(0, (height - GAME.HEIGHT) / 2);
    const panelWidth = Math.min(1100, width - 160);
    this.panelRect = { x: (width - panelWidth) / 2, y: CREDITS_PANEL.y + offsetY, w: panelWidth, h: CREDITS_PANEL.h };
    this.tweens.killTweensOf([this.label, this.title, this.steve, this.zombie, this.backButton, ...this.creditObjects]);
    this.label.setPosition(width / 2, 24 + offsetY).setAlpha(1);
    this.title.setPosition(width / 2, 66 + offsetY).setAlpha(1);
    this.steve.setPosition(100, 66 + offsetY).setAlpha(1);
    this.zombie.setPosition(width - 100, 66 + offsetY).setAlpha(1);
    this.backButton.setPosition(width / 2, height - 46).setAlpha(1);
    drawPanel(this.panel.clear(), this.panelRect.x, this.panelRect.y, this.panelRect.w, this.panelRect.h, { fill: 0x202020, alpha: 0.92 });
    this.creditObjects.forEach((object) => object.destroy());
    this.creditObjects = [];
    this.appear = [];
    const layout = layoutCredits(CREDITS, this.panelRect);
    for (const item of layout.items) {
      const object = item.kind === 'rule'
        ? this.buildRule(item)
        : createText(this, item.x, item.y, item.text, item.size, item.color).setDepth(30);
      this.creditObjects.push(object);
      this.appear.push({ obj: object, dy: 14 });
    }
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
}
