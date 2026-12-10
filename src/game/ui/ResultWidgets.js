import { COLORS } from '../config.js';
import { createText } from './UIKit.js';
import { formatNumber } from '../utils/format.js';

/** Filas de estadísticas de combate (las comparten las pantallas de Game Over y Victoria). */
export function combatRows(combat = {}) {
  return [
    ['Daño infligido', formatNumber(combat.damageDealt ?? 0), COLORS.yellow],
    ['Daño recibido', formatNumber(combat.damageTaken ?? 0), COLORS.red],
    ['Golpe más fuerte', formatNumber(combat.biggestHit ?? 0), COLORS.gold],
    ['Vida recuperada', formatNumber(combat.healed ?? 0), COLORS.green],
  ];
}

/** Dibuja los iconos de las armas usadas (marco, nivel y estrella si está evolucionada). */
export function drawWeaponIcons(scene, g, weapons, { x, y, step = 52 }) {
  const objs = [];
  weapons.slice(0, 6).forEach((w, i) => {
    const cx = x + i * step;
    g.fillStyle(w.evolved ? 0xffd24a : 0x000000, 1).fillRect(cx - 22, y - 22, 44, 44);
    g.fillStyle(0x8b8b8b, 1).fillRect(cx - 20, y - 20, 40, 40);
    objs.push(scene.add.image(cx, y, w.icon).setScale(3));
    objs.push(createText(scene, cx + 18, y + 20, w.level >= w.maxLevel ? 'MAX' : String(w.level), 8, COLORS.yellow).setOrigin(1, 1));
    if (w.evolved) objs.push(scene.add.image(cx + 12, y - 12, 'icon_evolved'));
  });
  return objs;
}

/** Hace aparecer los objetos uno tras otro (se desvanecen y suben un poco). */
export function staggerIn(scene, objs, { delay = 300, step = 90, dy = 12, duration = 320 } = {}) {
  objs.forEach((obj, i) => {
    const y = obj.y;
    obj.setAlpha(0);
    obj.y = y + dy;
    scene.tweens.add({ targets: obj, alpha: 1, y, duration, delay: delay + i * step, ease: 'Sine.out' });
  });
}
