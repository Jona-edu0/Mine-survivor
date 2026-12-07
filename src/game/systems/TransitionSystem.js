/**
 * Transición entre dimensiones como máquina de estados (sin Phaser):
 * fundido de salida → (cambio de dimensión, una sola vez) → pausa → fundido de entrada.
 * La interfaz solo lee `alpha` y `portal` para dibujarse.
 */
export default class TransitionSystem {
  constructor({ outMs = 1500, holdMs = 1000, inMs = 1200 } = {}) {
    this.outMs = outMs;
    this.holdMs = holdMs;
    this.inMs = inMs;
    this.state = 'idle'; // 'idle' | 'out' | 'hold' | 'in'
    this.t = 0;
    this.options = null;
  }

  get active() {
    return this.state !== 'idle';
  }

  /** Oscuridad de la pantalla (0..1). */
  get alpha() {
    if (this.state === 'out') return Math.min(1, this.t / this.outMs);
    if (this.state === 'hold') return 1;
    if (this.state === 'in') return Math.max(0, 1 - this.t / this.inMs);
    return 0;
  }

  /** Intensidad del efecto de portal (0..1): crece al entrar, máxima en la pausa, baja al salir. */
  get portal() {
    if (this.state === 'out') return Math.min(1, this.t / this.outMs);
    if (this.state === 'hold') return 1;
    if (this.state === 'in') return Math.max(0, 1 - (this.t / this.inMs) * 1.4);
    return 0;
  }

  /** Inicia la transición. Devuelve false si ya hay una en curso (no se duplican). */
  start(options) {
    if (this.active) return false;
    this.options = options; // { message, color, portal, onSwap, onDone }
    this.state = 'out';
    this.t = 0;
    return true;
  }

  update(delta) {
    if (!this.active) return;
    this.t += delta;
    if (this.state === 'out' && this.t >= this.outMs) {
      this.state = 'hold';
      this.t = 0;
      this.options.onSwap?.(); // pantalla totalmente tapada: aquí se cambia el mundo
    } else if (this.state === 'hold' && this.t >= this.holdMs) {
      this.state = 'in';
      this.t = 0;
    } else if (this.state === 'in' && this.t >= this.inMs) {
      const done = this.options.onDone;
      this.state = 'idle';
      this.t = 0;
      this.options = null;
      done?.();
    }
  }
}
