import { Settings } from './Settings.js';

/**
 * Calidad gráfica: reduce la cantidad de partículas (el coste de dibujado más variable del juego).
 *   effects  multiplicador de las partículas de golpes, explosiones, XP, etc.
 *   ambient  multiplicador de las partículas ambientales (brasas, polvo del End...)
 *   entities multiplicador del máximo de enemigos vivos a la vez (menos enemigos = más fluidez)
 */
export const QUALITY = {
  low: { label: 'BAJA', effects: 0.4, ambient: 0.3, entities: 0.7 },
  medium: { label: 'MEDIA', effects: 0.7, ambient: 0.6, entities: 0.85 },
  high: { label: 'ALTA', effects: 1, ambient: 1, entities: 1 },
};

export const currentQuality = () => QUALITY[Settings.get('quality')] ?? QUALITY.high;

/** Cantidad de partículas tras aplicar la calidad (siempre al menos 1 si `count` > 0). */
export function scaledCount(count, scale = currentQuality().effects) {
  if (count <= 0) return 0;
  return Math.max(1, Math.round(count * scale));
}

/** Para destellos de 1 partícula: en calidad baja solo una parte de ellos se dibuja. */
export const shouldEmitSingle = (rng = Math.random) => rng() < currentQuality().effects;
