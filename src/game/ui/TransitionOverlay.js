import { GAME, DEPTH } from '../config.js';
import { createText } from './UIKit.js';

/**
 * Dibuja la transición entre dimensiones (lee TransitionSystem): velo de color que oscurece
 * la pantalla, anillos de portal que giran y el mensaje "Entrando al ...".
 */
export default class TransitionOverlay {
  constructor(scene) {
    const W = GAME.WIDTH;
    const H = GAME.HEIGHT;
    const depth = DEPTH.HUD + 50;
    this.veil = scene.add.image(W / 2, H / 2, 'px_white').setScale(W / 4, H / 4).setScrollFactor(0).setDepth(depth).setAlpha(0).setVisible(false);
    this.rings = [0, 1, 2, 3].map(() =>
      scene.add.image(W / 2, H / 2, 'spawn_ring').setScrollFactor(0).setDepth(depth + 1).setAlpha(0).setVisible(false));
    this.text = createText(scene, W / 2, H / 2 + 150, '', 24, '#ffffff', { stroke: '#000000', strokeThickness: 5 })
      .setScrollFactor(0).setDepth(depth + 2).setAlpha(0).setVisible(false);
    this.clock = 0;
  }

  /** Configura colores y mensaje (de data/dimensions.js → transition). */
  begin({ color, portal, message }) {
    this.veil.setTint(color);
    this.rings.forEach((r) => r.setTint(portal));
    this.text.setText(message);
  }

  update(transition, delta = 16) {
    const active = transition.active;
    this.veil.setVisible(active).setAlpha(transition.alpha);
    this.clock += delta;
    const p = transition.portal;
    this.rings.forEach((ring, i) => {
      ring.setVisible(active && p > 0);
      // Anillos concéntricos que giran y laten, cada vez más grandes
      const pulse = 1 + 0.06 * Math.sin(this.clock * 0.004 + i);
      ring.setScale((2 + i * 3) * p * pulse).setRotation(this.clock * 0.0007 * (i % 2 ? -1 : 1)).setAlpha(0.8 * p * (1 - i * 0.18));
    });
    this.text.setVisible(active && p > 0.5).setAlpha(Math.min(1, (p - 0.5) * 2));
  }
}
