import { FONT, COLORS } from '../config.js';

/** Texto con la tipografía pixel y sombra al estilo Minecraft (centrado por defecto). */
export function createText(scene, x, y, str, size = 16, color = COLORS.text, style = {}) {
  const t = scene.add.text(x, y, str, { fontFamily: FONT, fontSize: `${size}px`, color, ...style });
  const off = Math.max(1, Math.round(size / 8));
  t.setOrigin(0.5).setShadow(off, off, COLORS.shadow, 0, false, true).setResolution(2);
  return t;
}

/** Panel oscuro con borde y bisel, dibujado sobre un Graphics. */
export function drawPanel(g, x, y, w, h, { fill = 0x1b1b1b, alpha = 0.78 } = {}) {
  g.fillStyle(0x000000, 1).fillRect(x, y, w, h);
  g.fillStyle(fill, alpha).fillRect(x + 2, y + 2, w - 4, h - 4);
  g.fillStyle(0xffffff, 0.14).fillRect(x + 2, y + 2, w - 4, 2).fillRect(x + 2, y + 2, 2, h - 4);
  g.fillStyle(0x000000, 0.3).fillRect(x + 2, y + h - 4, w - 4, 2).fillRect(x + w - 4, y + 2, 2, h - 4);
}
