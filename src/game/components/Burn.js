/** Daño por fuego a lo largo del tiempo. Sin dependencias de Phaser. */
export default class Burn {
  constructor(tickMs = 500) {
    this.tickMs = tickMs;
    this.reset();
  }

  reset() {
    this.dps = 0;
    this.left = 0;
    this.acc = 0;
  }

  get active() {
    return this.left > 0;
  }

  /** Prende (o refresca) el fuego: se conserva la mayor intensidad. */
  ignite(dps, durationMs) {
    if (!(dps > 0)) return;
    this.dps = Math.max(this.dps, dps);
    this.left = Math.max(this.left, durationMs);
  }

  /** Avanza el tiempo y devuelve el daño que toca aplicar ahora (0 si ninguno). */
  tick(delta) {
    if (this.left <= 0) return 0;
    this.left -= delta;
    this.acc += delta;
    let damage = 0;
    if (this.acc >= this.tickMs) {
      this.acc -= this.tickMs;
      damage = (this.dps * this.tickMs) / 1000;
    }
    if (this.left <= 0) this.reset();
    return damage;
  }
}
