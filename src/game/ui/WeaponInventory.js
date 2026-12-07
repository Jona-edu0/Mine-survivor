import { COLORS } from '../config.js';
import { createText } from './UIKit.js';

const SLOT = 44;
const GAP = 6;

/**
 * Inventario compacto del HUD: una casilla por arma (icono, nivel y estrella
 * dorada si evolucionó) y el contador de armas equipadas. Solo se redibuja
 * cuando cambian las armas (WeaponSystem.version).
 */
export default class WeaponInventory {
  constructor(scene, { x, y, slots }) {
    this.x = x;
    this.y = y;
    this.slots = slots;
    this.gfx = scene.add.graphics();
    this.items = Array.from({ length: slots }, () => ({
      icon: scene.add.image(0, 0, 'icon_w_sword').setScale(3).setVisible(false),
      star: scene.add.image(0, 0, 'icon_evolved').setVisible(false),
      level: createText(scene, 0, 0, '', 8, COLORS.yellow).setOrigin(1, 1).setVisible(false),
    }));
    const tx = x + slots * (SLOT + GAP) + 6;
    this.title = createText(scene, tx, y + 10, 'ARMAS', 9, COLORS.gray).setOrigin(0, 0.5);
    this.count = createText(scene, tx, y + 30, `0/${slots}`, 12, COLORS.text).setOrigin(0, 0.5);
  }

  /** Objetos de Phaser que el HUD debe fijar a la pantalla. */
  get objects() {
    return [this.gfx, this.title, this.count, ...this.items.flatMap((i) => [i.icon, i.star, i.level])];
  }

  /** `weapons` = WeaponSystem.snapshot() */
  refresh(weapons) {
    const g = this.gfx;
    g.clear();
    this.items.forEach((item, i) => {
      const x = this.x + i * (SLOT + GAP);
      const w = weapons[i];
      const border = w?.evolved ? 0xffd24a : 0x000000;
      g.fillStyle(border, 1).fillRect(x, this.y, SLOT, SLOT);
      g.fillStyle(w ? 0x8b8b8b : 0x3a3a3a, 1).fillRect(x + 2, this.y + 2, SLOT - 4, SLOT - 4);
      if (w) {
        g.fillStyle(0x373737, 1).fillRect(x + 2, this.y + 2, SLOT - 4, 3).fillRect(x + 2, this.y + 2, 3, SLOT - 4);
        g.fillStyle(0xffffff, 0.45).fillRect(x + 2, this.y + SLOT - 5, SLOT - 4, 3).fillRect(x + SLOT - 5, this.y + 2, 3, SLOT - 4);
      }

      item.icon.setVisible(!!w);
      item.level.setVisible(!!w);
      item.star.setVisible(!!w?.evolved);
      if (!w) return;
      item.icon.setTexture(w.icon).setPosition(x + SLOT / 2, this.y + SLOT / 2 - 1);
      item.level.setText(w.level >= w.maxLevel ? 'MAX' : String(w.level)).setPosition(x + SLOT - 3, this.y + SLOT - 2);
      item.star.setPosition(x + SLOT - 9, this.y + 9);
    });
    this.count.setText(`${weapons.length}/${this.slots}`);
  }
}
