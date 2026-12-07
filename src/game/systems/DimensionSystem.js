import { DIMENSIONS, DIMENSION_ORDER } from '../data/dimensions.js';

/**
 * Dimensión actual y su progresión (Overworld → Nether → End). NO conoce a los jefes:
 * solo emite 'dimension-enter' y otros sistemas reaccionan (BossSystem, WaveSystem, el mundo...).
 */
export default class DimensionSystem {
  constructor({ bus, dims = DIMENSIONS, order = DIMENSION_ORDER, start = order[0] }) {
    this.bus = bus;
    this.dims = dims;
    this.order = order;
    this.current = start;
    this.elapsedMs = 0; // tiempo en la dimensión actual
  }

  get config() {
    return this.dims[this.current];
  }

  get index() {
    return this.order.indexOf(this.current);
  }

  /** Id de la siguiente dimensión o null si esta es la última. */
  get next() {
    return this.order[this.index + 1] ?? null;
  }

  get isLast() {
    return this.next === null;
  }

  get elapsedSec() {
    return this.elapsedMs / 1000;
  }

  update(delta) {
    this.elapsedMs += delta;
  }

  enter(id) {
    if (!this.dims[id]) throw new Error(`Dimensión desconocida: ${id}`);
    const previous = this.current;
    this.current = id;
    this.elapsedMs = 0;
    this.bus.emit('dimension-enter', { id, previous, config: this.config });
  }
}
