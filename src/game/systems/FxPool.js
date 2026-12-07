/**
 * Pool de imágenes con animación simple (escala, transparencia, giro y
 * desplazamiento vertical) para efectos breves: marcas de aparición, ondas de
 * explosión, restos de enemigos... Sin tweens ni objetos nuevos por efecto.
 */
export default class FxPool {
  constructor(scene, texture, size, depth) {
    this.depth = depth;
    this.items = [];
    for (let i = 0; i < size; i++) {
      const img = scene.add.image(0, 0, texture).setDepth(depth).setActive(false).setVisible(false);
      img.fx = null;
      this.items.push(img);
    }
  }

  /** Lanza un efecto. Si el pool está lleno, reutiliza el más antiguo. */
  spawn({ x, y, duration, texture = null, scaleFrom = 1, scaleTo = 1, alphaFrom = 1, alphaTo = 0,
    rotation = 0, spin = 0, vy = 0, tint = null, flipX = false, depth = this.depth }) {
    let img = this.items.find((i) => !i.active);
    if (!img) img = this.items.reduce((a, b) => (a.fx.life >= b.fx.life ? a : b));

    if (texture) img.setTexture(texture);
    img.setActive(true).setVisible(true).setPosition(x, y).setDepth(depth);
    img.setRotation(rotation).setScale(scaleFrom).setAlpha(alphaFrom).setFlipX(flipX);
    if (tint !== null) img.setTint(tint);
    else img.clearTint();
    img.fx = { life: 0, duration, scaleFrom, scaleTo, alphaFrom, alphaTo, spin, vy, rotation };
    return img;
  }

  update(delta) {
    for (const img of this.items) {
      if (!img.active) continue;
      const fx = img.fx;
      fx.life += delta;
      const t = fx.life / fx.duration;
      if (t >= 1) {
        img.setActive(false).setVisible(false);
        continue;
      }
      fx.rotation += fx.spin * delta;
      img.setScale(fx.scaleFrom + (fx.scaleTo - fx.scaleFrom) * t);
      img.setAlpha(fx.alphaFrom + (fx.alphaTo - fx.alphaFrom) * t);
      img.setRotation(fx.rotation);
      if (fx.vy) img.y += fx.vy * delta;
    }
  }
}
