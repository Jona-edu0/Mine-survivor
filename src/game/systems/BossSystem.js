import { BOSSES, BOSS_ALERT_MS } from '../data/bosses.js';

/** Cuenta atrás hasta la aparición del jefe (se avanza con delta: se detiene sola con la pausa). */
export class BossTimer {
  constructor(intervalMs = 0) {
    this.reset(intervalMs);
  }

  reset(intervalMs = this.intervalMs) {
    this.intervalMs = intervalMs;
    this.elapsed = 0;
    this.due = false;
  }

  /** Avanza el tiempo. Devuelve true UNA sola vez: cuando se cumple el plazo. */
  update(dt) {
    if (this.due) return false;
    this.elapsed += dt;
    if (this.elapsed >= this.intervalMs) {
      this.elapsed = this.intervalMs;
      this.due = true;
      return true;
    }
    return false;
  }

  get remainingMs() {
    return Math.max(0, this.intervalMs - this.elapsed);
  }
}

/**
 * Controla cuándo aparece el jefe de la dimensión actual y que haya UNO solo.
 * Estados: none (sin jefe) → idle (cuenta atrás) → alert (aviso) → fight → defeated.
 * Mientras está en alert/fight (`active`) el temporizador está parado y WaveSystem suspendido.
 *
 * Eventos (bus): 'boss-alert', 'boss-spawned', 'boss-defeated'. Escucha 'boss-died'.
 * `spawn(bossId)` crea la entidad (la aporta GameScene) y devuelve null si no pudo.
 */
export default class BossSystem {
  constructor({ bus, spawn, bosses = BOSSES, alertMs = BOSS_ALERT_MS, intervalOverrideMs = null }) {
    this.bus = bus;
    this.spawn = spawn;
    this.bosses = bosses;
    this.alertMs = alertMs;
    this.intervalOverrideMs = intervalOverrideMs; // p. ej. ?boss=20 en la URL para probar rápido
    this.timer = new BossTimer(0);
    this.state = 'none';
    this.dimensionId = null;
    this.bossId = null;
    this.boss = null;
    this.alertLeft = 0;
    this.retryLeft = 0;
    bus.on('boss-died', this.onBossDied, this);
  }

  /** Se llama al entrar en una dimensión: reinicia el temporizador. */
  setDimension(dim) {
    this.dimensionId = dim.id;
    this.bossId = dim.boss ?? null;
    this.boss = null;
    this.alertLeft = 0;
    this.retryLeft = 0;
    if (!this.bossId) {
      this.state = 'none';
      return;
    }
    this.timer.reset(this.intervalOverrideMs ?? dim.bossAfterMs);
    this.state = 'idle';
  }

  get active() {
    return this.state === 'alert' || this.state === 'fight';
  }

  get timeLeftMs() {
    return this.state === 'idle' ? this.timer.remainingMs : 0;
  }

  get bossName() {
    return this.bossId ? this.bosses[this.bossId].name : '';
  }

  update(delta) {
    if (this.state === 'idle') {
      if (this.timer.update(delta)) {
        this.state = 'alert';
        this.alertLeft = this.alertMs;
        this.bus.emit('boss-alert', { bossId: this.bossId, name: this.bossName, dimensionId: this.dimensionId });
      }
    } else if (this.state === 'alert') {
      this.alertLeft -= delta;
      if (this.alertLeft > 0) return;
      if (this.retryLeft > 0) {
        this.retryLeft -= delta;
        return;
      }
      const boss = this.spawn(this.bossId);
      if (boss) {
        this.boss = boss;
        this.state = 'fight';
        this.bus.emit('boss-spawned', { bossId: this.bossId, boss });
      } else {
        this.retryLeft = 1000; // sin hueco: reintenta, pero nunca crea dos
      }
    }
  }

  onBossDied() {
    if (this.state !== 'fight') return;
    this.state = 'defeated';
    this.boss = null;
    this.bus.emit('boss-defeated', { bossId: this.bossId, dimensionId: this.dimensionId });
  }
}
