import Phaser from 'phaser';
import { COLORS } from '../config.js';
import { createText } from './UIKit.js';
import { Sfx } from '../utils/Sfx.js';

const STATES = {
  normal: { base: 0x6f6f6f, light: 0xa8a8a8, dark: 0x3a3a3a, text: COLORS.text },
  hover: { base: 0x7d89c4, light: 0xb5bfee, dark: 0x3f4a85, text: COLORS.yellow },
  down: { base: 0x5a6399, light: 0x3f4a85, dark: 0xb5bfee, text: COLORS.yellow },
  disabled: { base: 0x4a4a4a, light: 0x5e5e5e, dark: 0x2e2e2e, text: '#888888' },
};

/** Botón con aspecto de botón de Minecraft. */
export default class PixelButton extends Phaser.GameObjects.Container {
  constructor(scene, x, y, label, onClick, { width = 280, height = 46, fontSize = 16 } = {}) {
    super(scene, x, y);
    this.bw = width;
    this.bh = height;
    this.onClick = onClick;
    this.enabled = true;
    this.pressed = false;

    this.gfx = scene.add.graphics();
    this.label = createText(scene, 0, 0, label, fontSize);
    this.add([this.gfx, this.label]);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });
    scene.add.existing(this);

    this.on('pointerover', () => {
      if (this.enabled) {
        Sfx.play('hover');
        this.grow(1.04);
      }
      this.draw('hover');
    });
    this.on('pointerout', () => {
      this.pressed = false;
      this.grow(1);
      this.draw('normal');
    });
    this.on('pointerdown', () => {
      this.pressed = true;
      this.draw('down');
    });
    this.on('pointerup', () => {
      const clicked = this.pressed;
      this.pressed = false;
      this.draw('hover');
      if (clicked && this.enabled) {
        Sfx.play('click');
        this.onClick();
      }
    });
    this.draw('normal');
  }

  draw(state) {
    const s = STATES[this.enabled ? state : 'disabled'];
    const { gfx: g, bw: w, bh: h } = this;
    const x = -w / 2;
    const y = -h / 2;
    g.clear();
    g.fillStyle(0x000000, 1).fillRect(x, y, w, h);
    g.fillStyle(s.base, 1).fillRect(x + 2, y + 2, w - 4, h - 4);
    g.fillStyle(s.light, 1).fillRect(x + 2, y + 2, w - 4, 3).fillRect(x + 2, y + 2, 3, h - 4);
    g.fillStyle(s.dark, 1).fillRect(x + 2, y + h - 5, w - 4, 3).fillRect(x + w - 5, y + 2, 3, h - 4);
    this.label.setColor(s.text);
    this.label.y = state === 'down' && this.enabled ? 2 : 0;
  }

  /** Pequeño crecimiento al pasar el cursor por encima. */
  grow(scale) {
    this.scene.tweens.add({ targets: this, scaleX: scale, scaleY: scale, duration: 90, ease: 'Sine.out' });
  }

  setLabel(text) {
    this.label.setText(text);
    return this;
  }

  setEnabled(value) {
    this.enabled = value;
    if (this.input) this.input.enabled = value;
    this.pressed = false;
    this.draw('normal');
    return this;
  }
}
