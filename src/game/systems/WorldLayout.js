import { between, clamp, distSq, pick } from '../utils/math.js';

/**
 * Genera la lista de elementos del mapa SIN tocar Phaser (fácil de probar).
 * Garantiza: nada dentro de la zona segura del inicio, nada fuera de los
 * márgenes, y separación mínima entre elementos que ocupan espacio, de modo
 * que siempre existan pasillos transitables entre árboles y rocas.
 */
export function generateLayout(rng, cfg, start) {
  const { width, height, margin, safeRadius, counts, spacing, art } = cfg;
  const hazardRadius = cfg.hazardRadius ?? 0;
  const items = [];
  const blockers = [];

  const inSafeZone = (x, y) => distSq(x, y, start.x, start.y) < safeRadius * safeRadius;
  const isFree = (x, y, sp) =>
    blockers.every((b) => distSq(x, y, b.x, b.y) >= Math.max(sp, b.sp) ** 2);

  function findSpot(sp, around, spread, avoidSafe = true) {
    for (let i = 0; i < 40; i++) {
      let x;
      let y;
      if (around) {
        x = around.x + (rng() * 2 - 1) * spread;
        y = around.y + (rng() * 2 - 1) * spread;
      } else {
        x = between(rng, margin, width - margin);
        y = between(rng, margin, height - margin);
      }
      x = clamp(x, margin, width - margin);
      y = clamp(y, margin, height - margin);
      if (avoidSafe && inSafeZone(x, y)) continue;
      if (sp && !isFree(x, y, sp)) continue;
      return { x, y };
    }
    return null;
  }

  function add(type, keys, sp, around, spread, avoidSafe = true) {
    const spot = findSpot(sp, around, spread, avoidSafe);
    if (!spot) return;
    if (sp) blockers.push({ x: spot.x, y: spot.y, sp });
    const item = { type, key: pick(rng, keys), x: Math.round(spot.x), y: Math.round(spot.y) };
    if (type === 'lava') item.r = hazardRadius; // radio del peligro (círculo que daña)
    items.push(item);
  }

  // Decoración plana (no ocupa espacio)
  for (let i = 0; i < counts.dirt; i++) add('dirt', art.dirt, 0, null, 0, false);
  for (let i = 0; i < counts.stone; i++) add('stone', art.stone, 0, null, 0, false);

  // Arboledas: la mayoría de los árboles se agrupan en torno a unos centros
  const groves = [];
  for (let i = 0; i < counts.groves; i++) {
    const g = findSpot(0, null, 0);
    if (g) groves.push(g);
  }
  for (let i = 0; i < counts.trees; i++) {
    const useGrove = groves.length > 0 && rng() < 0.75;
    add('tree', art.trees, spacing.tree, useGrove ? pick(rng, groves) : null, 280);
  }

  // Lava: peligros del suelo (solo si la dimensión los tiene); nunca en la zona segura
  for (let i = 0; i < (counts.lava ?? 0); i++) add('lava', art.lava, spacing.lava ?? 150);
  for (let i = 0; i < counts.rocks; i++) add('rock', art.rocks, spacing.rock);
  for (let i = 0; i < counts.ores; i++) add('ore', art.ores, spacing.ore);
  for (let i = 0; i < counts.bushes; i++) add('bush', art.bushes, spacing.bush);
  for (let i = 0; i < counts.flowers; i++) add('flower', art.flowers, 0, null, 0, false);

  return items;
}
