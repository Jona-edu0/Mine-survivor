import { FONT, DEPTH } from '../config.js';

/** Pool de textos flotantes (números de daño). Sin crear tweens ni objetos por golpe. */
export default class FloatingTextPool {
  constructor(scene, size = 30) {
    this.lifeMs = 700;
    this.items = [];
    for (let i = 0; i < size; i++) {
      const t = scene.add
        .text(0, 0, '', { fontFamily: FONT, fontSize: '14px', color: '#ffffff' })
        .setOrigin(0.5)
        .setShadow(2, 2, '#000000', 0, false, true)
        .setResolution(2)
        .setDepth(DEPTH.FLOATING_TEXT)
        .setActive(false)
        .setVisible(false);
      t.life = 0;
      this.items.push(t);
    }
  }

  show(x, y, text, color = '#ffffff') {
    const t = this.items.find((item) => !item.active);
    if (!t) return;
    t.setText(text).setColor(color).setPosition(x, y).setAlpha(1).setActive(true).setVisible(true);
    t.life = 0;
  }

  update(delta) {
    for (const t of this.items) {
      if (!t.active) continue;
      t.life += delta;
      if (t.life >= this.lifeMs) {
        t.setActive(false).setVisible(false);
        continue;
      }
      t.y -= delta * 0.04;
      const k = t.life / this.lifeMs;
      t.setAlpha(1 - k * k);
    }
  }
}
