/** Vida + invulnerabilidad temporal. Sin dependencias de Phaser. */
export default class Health {
  constructor(max) {
    this.max = max;
    this.current = max;
    this.invulnerableUntil = 0;
  }

  reset() {
    this.current = this.max;
    this.invulnerableUntil = 0;
  }

  get isDead() {
    return this.current <= 0;
  }

  get ratio() {
    return this.max > 0 ? this.current / this.max : 0;
  }

  canTakeDamage(now) {
    return !this.isDead && now >= this.invulnerableUntil;
  }

  /** Resta vida y devuelve true si esto la dejó en cero. */
  damage(amount) {
    this.current = Math.max(0, this.current - amount);
    return this.isDead;
  }

  heal(amount) {
    this.current = Math.min(this.max, this.current + amount);
  }

  setInvulnerable(now, ms) {
    this.invulnerableUntil = now + ms;
  }
}
