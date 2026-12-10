import Phaser from 'phaser';
import { COLORS } from '../config.js';
import { createText, drawPanel } from './UIKit.js';

export const CARD = { w: 250, h: 340 };

// Color de acento según el tipo de mejora
const ACCENT = { stat: 0x55ff55, weapon: 0x55ffff, consumable: 0xffaa00, evolution: 0xffd24a, relic: 0x55ffff };

/**
 * Tarjeta de una mejora en el menú de subida de nivel. Solo dibuja los datos
 * que le entrega UpgradeSystem.describe(); no contiene lógica de mejoras.
 */
export default class UpgradeCard extends Phaser.GameObjects.Container {
  constructor(scene, x, y, view, index, onSelect) {
    super(scene, x, y);
    this.view = view;
    this.hover = false;
    this.pressed = false;
    this.gfx = scene.add.graphics();

    const maxLevel = view.maxLevel;
    const levelLabel = view.kindLabel
      ?? (maxLevel ? (view.isNew ? `¡NUEVA! Nv.1/${maxLevel}` : `Nivel ${view.level}/${maxLevel}`) : 'Consumible');
    const labelColor = view.type === 'evolution' ? COLORS.gold : view.type === 'relic' ? '#55ffff' : view.isNew ? COLORS.green : COLORS.yellow;
    const nameSize = view.name.length > 17 ? 9 : 11;

    const items = [
      this.gfx,
      createText(scene, -CARD.w / 2 + 24, -140, `[${index + 1}]`, 9, COLORS.gray),
      createText(scene, 0, -140, view.name, nameSize, view.type === 'evolution' ? COLORS.gold : COLORS.yellow),
      scene.add.image(0, -80, view.icon).setScale(5),
      createText(scene, 0, -26, levelLabel, 9, labelColor),
      createText(scene, 0, 6, view.description, 9, COLORS.text, {
        align: 'center',
        wordWrap: { width: 214 },
        lineSpacing: 4,
      }).setOrigin(0.5, 0),
    ];
    if (view.type === 'evolution') items.push(scene.add.image(34, -116, 'icon_evolved'));
    view.effectLines.forEach((line, i) => items.push(createText(scene, 0, 78 + i * 16, line, 10, '#55ff55')));
    view.totalLines.forEach((line, i) => items.push(createText(scene, 0, 128 + i * 14, line, 9, COLORS.gray)));
    this.add(items);

    this.setSize(CARD.w, CARD.h);
    this.setInteractive({ useHandCursor: true });
    scene.add.existing(this);

    this.on('pointerover', () => this.setHover(true));
    this.on('pointerout', () => {
      this.pressed = false;
      this.setHover(false);
    });
    this.on('pointerdown', () => {
      this.pressed = true;
    });
    this.on('pointerup', () => {
      const clicked = this.pressed;
      this.pressed = false;
      if (clicked) onSelect(index);
    });
    this.on('pointerupoutside', () => {
      this.pressed = false;
    });
    this.draw();
  }

  setHover(value) {
    this.hover = value;
    this.draw();
  }

  draw() {
    const g = this.gfx;
    const { w, h } = CARD;
    const x = -w / 2;
    const y = -h / 2;
    g.clear();
    drawPanel(g, x, y, w, h, { fill: this.hover ? 0x2c3a2c : 0x1b1b1b, alpha: 0.96 });
    g.fillStyle(ACCENT[this.view.type] ?? ACCENT.stat, 1).fillRect(x + 4, y + 4, w - 8, 4);
    if (this.view.type === 'evolution') g.lineStyle(3, 0xffd24a, 1).strokeRect(x + 1, y + 1, w - 2, h - 2);
    if (this.hover) g.lineStyle(3, 0xffff55, 1).strokeRect(x + 1, y + 1, w - 2, h - 2);

    // Casilla del icono (estilo inventario)
    g.fillStyle(0x000000, 1).fillRect(-42, -122, 84, 84);
    g.fillStyle(0x8b8b8b, 1).fillRect(-40, -120, 80, 80);
    g.fillStyle(0x373737, 1).fillRect(-40, -120, 80, 3).fillRect(-40, -120, 3, 80);
    g.fillStyle(0xffffff, 0.5).fillRect(-40, -43, 80, 3).fillRect(37, -120, 3, 80);

    // Indicadores de nivel: uno por nivel, relleno hasta el que se alcanzará
    const max = this.view.maxLevel;
    if (max) {
      const step = 12;
      const startX = -((max - 1) * step) / 2 - 4;
      for (let i = 0; i < max; i++) {
        const filled = i < this.view.level;
        const isNext = i === this.view.level - 1;
        g.fillStyle(0x000000, 1).fillRect(startX + i * step - 1, -15, 10, 10);
        g.fillStyle(isNext ? 0xffff55 : filled ? 0x55ff55 : 0x444444, 1).fillRect(startX + i * step, -14, 8, 8);
      }
    }

    // Separador
    g.fillStyle(0xffffff, 0.18).fillRect(x + 16, 64, w - 32, 2);
  }
}
