import { DEPTH } from '../config.js';

/**
 * Avisos en el suelo de los ataques fuertes de los jefes: círculos (golpes de área) y
 * franjas (embestidas). Se reciclan (pool) y se apagan solos al cumplirse su tiempo.
 * El alfa crece hasta el impacto para que el jugador "lea" cuándo va a ocurrir.
 */
export default class TelegraphSystem {
  constructor(scene, { size = 24 } = {}) {
    this.items = [];
    for (let i = 0; i < size; i++) {
      const img = scene.add.image(0, 0, 'blast_zone').setDepth(DEPTH.DECAL + 4).setActive(false).setVisible(false);
      img.tg = null;
      this.items.push(img);
    }
  }

  get activeCount() {
    let n = 0;
    for (const i of this.items) if (i.active) n += 1;
    return n;
  }

  /** shape: 'circle' { x, y, radius } | 'line' { x, y, angle, length, width }. `ms` = tiempo hasta el impacto. */
  show({ aid, shape, x, y, radius = 0, angle = 0, length = 0, width = 0, ms }) {
    if (shape !== 'circle' && shape !== 'line') return null; // 'aura' la dibuja el propio jefe
    let img = this.items.find((i) => !i.active);
    if (!img) img = this.items.reduce((a, b) => (a.tg.life >= b.tg.life ? a : b)); // pool lleno: reutiliza el más antiguo

    img.setActive(true).setVisible(true).setPosition(x, y).setAlpha(0.25);
    if (shape === 'circle') {
      img.setTexture('blast_zone').setOrigin(0.5, 0.5).setRotation(0).setScale(radius / 60);
    } else {
      img.setTexture('telegraph_line').setOrigin(0, 0.5).setRotation(angle).setScale(length / 64, width / 16);
    }
    img.tg = { aid, shape, life: 0, ms };
    return img;
  }

  clearAll() {
    for (const i of this.items) if (i.active) i.setActive(false).setVisible(false);
  }

  update(delta) {
    for (const img of this.items) {
      if (!img.active) continue;
      const tg = img.tg;
      tg.life += delta;
      const t = tg.life / tg.ms;
      if (t >= 1) {
        img.setActive(false).setVisible(false);
        continue;
      }
      img.setAlpha(0.25 + 0.6 * t * (1 + 0.15 * Math.sin(tg.life * 0.03)));
    }
  }
}
