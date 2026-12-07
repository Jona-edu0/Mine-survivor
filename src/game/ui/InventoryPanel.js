import { COLORS } from '../config.js';
import { createText, drawPanel } from './UIKit.js';

/**
 * Inventario detallado (pantalla de pausa): armas con nombre y nivel,
 * habilidades pasivas y evoluciones desbloqueadas. `inv` = buildInventory().
 */
export function buildInventoryPanel(scene, x, y, w, h, inv, depth = 0) {
  const objs = []; // todo lo creado, para fijar su profundidad (debe quedar sobre el velo de la pausa)
  const track = (o) => { objs.push(o); return o; };
  const g = track(scene.add.graphics());
  drawPanel(g, x, y, w, h, { fill: 0x202020, alpha: 0.96 });
  track(createText(scene, x + w / 2, y + 26, 'INVENTARIO', 14, COLORS.yellow));

  // Armas
  track(createText(scene, x + 20, y + 56, `ARMAS ${inv.weapons.length}/${inv.slots}`, 10, COLORS.gray).setOrigin(0, 0.5));
  for (let i = 0; i < inv.slots; i++) {
    const ry = y + 94 + i * 36;
    const wp = inv.weapons[i];
    g.fillStyle(wp?.evolved ? 0xffd24a : 0x000000, 1).fillRect(x + 16, ry - 16, 32, 32);
    g.fillStyle(wp ? 0x8b8b8b : 0x3a3a3a, 1).fillRect(x + 18, ry - 14, 28, 28);
    if (!wp) {
      track(createText(scene, x + 60, ry, '— vacío —', 9, '#666666').setOrigin(0, 0.5));
      continue;
    }
    track(scene.add.image(x + 32, ry, wp.icon).setScale(2));
    track(createText(scene, x + 60, ry, wp.name, 10, wp.evolved ? COLORS.gold : COLORS.text).setOrigin(0, 0.5));
    track(createText(scene, x + w - 20, ry, wp.level >= wp.maxLevel ? 'MAX' : `Nv.${wp.level}/${wp.maxLevel}`, 10, COLORS.yellow).setOrigin(1, 0.5));
    if (wp.evolved) track(scene.add.image(x + w - 84, ry, 'icon_evolved'));
  }

  // Pasivas (dos columnas)
  const py = y + 94 + inv.slots * 36 + 4;
  track(createText(scene, x + 20, py, `HABILIDADES ${inv.passives.length}`, 10, COLORS.gray).setOrigin(0, 0.5));
  if (inv.passives.length === 0) track(createText(scene, x + 20, py + 26, 'Aún no tienes pasivas', 9, '#666666').setOrigin(0, 0.5));
  inv.passives.forEach((p, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const px = x + 20 + col * 230;
    const ry = py + 28 + row * 26;
    track(scene.add.image(px + 12, ry, p.icon).setScale(2));
    track(createText(scene, px + 30, ry, p.name, 8, COLORS.text).setOrigin(0, 0.5));
    track(createText(scene, px + 214, ry, `Nv.${p.level}`, 8, COLORS.yellow).setOrigin(1, 0.5));
  });

  // Reliquias de jefe
  const rel = (inv.relics ?? []).map((r) => r.name).join(', ');
  if (rel) track(createText(scene, x + 20, y + h - 40, `Reliquias: ${rel}`, 8, '#55ffff', { wordWrap: { width: w - 40 } }).setOrigin(0, 0.5));

  // Evoluciones
  const evo = inv.evolutions.length ? inv.evolutions.map((e) => e.name).join(', ') : 'ninguna';
  track(createText(scene, x + 20, y + h - 20, `Evoluciones: ${evo}`, 8, inv.evolutions.length ? COLORS.gold : COLORS.gray, {
    wordWrap: { width: w - 40 },
  }).setOrigin(0, 0.5));

  objs.forEach((o) => o.setDepth(depth));
  return objs;
}
