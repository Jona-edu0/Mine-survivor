import { Settings } from './Settings.js';

/**
 * Música ambiental PROCEDURAL (Web Audio, sin archivos): cada dimensión tiene su
 * "estado de ánimo" (notas, timbre y ritmo). Un solo temporizador programa las notas
 * con unos segundos de antelación; `stop()` lo detiene (nunca se acumulan).
 * `setIntensity(0..1)` acelera el ritmo y añade un pulso grave (combate contra jefes).
 */
/** Nivel de la música respecto al volumen general (los efectos usan 1.0). */
export const MUSIC_LEVEL = 0.8;
const LOOKAHEAD_S = 1.6;
const TICK_MS = 400;

// Las frecuencias graves (< 100 Hz) casi no se oyen en altavoces pequeños: todas quedan por encima.
export const MOODS = {
  menu: { gap: 3, notes: [329.6, 392, 440, 523.3, 587.3], type: 'triangle', gain: 0.12, padFreq: 164.8, padType: 'sine', padEvery: 8, padGain: 0.09 },
  boss: { gap: 1.1, notes: [220, 233.1, 261.6, 311.1, 329.6], type: 'sawtooth', gain: 0.1, padFreq: 110, padType: 'sawtooth', padEvery: 4, padGain: 0.09, lowpass: 900 },
  overworld: { gap: 2.4, notes: [261.6, 293.7, 329.6, 392, 440, 523.3], type: 'triangle', gain: 0.13, padFreq: 130.8, padType: 'sine', padEvery: 9, padGain: 0.1 },
  nether: { gap: 3.4, notes: [110, 116.5, 130.8, 146.8, 164.8], type: 'sawtooth', gain: 0.1, padFreq: 110, padType: 'sawtooth', padEvery: 6, padGain: 0.09, lowpass: 700 },
  end: { gap: 2.8, notes: [659, 784, 880, 988, 1175], type: 'sine', gain: 0.11, padFreq: 196, padType: 'sine', padEvery: 8, padGain: 0.1 },
};

let ctx = null;
let master = null;
let timer = null;
let mood = null;
let intensity = 0;
let nextNote = 0;
let nextPad = 0;
let nextPulse = 0;
let timers = { setInterval: (...a) => globalThis.setInterval(...a), clearInterval: (...a) => globalThis.clearInterval(...a) };

function voice({ type, freq, t0, dur, peak, attack = 0.05, lowpass = 0 }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(peak, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (lowpass) {
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass;
    osc.connect(f);
    f.connect(gain);
  } else {
    osc.connect(gain);
  }
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const Music = {
  /** Acepta el SoundManager de Phaser (o cualquier objeto con `context`). */
  init(soundManager) {
    const c = soundManager && soundManager.context;
    if (!c || typeof c.createGain !== 'function') {
      ctx = null;
      return false;
    }
    ctx = c;
    master = c.createGain();
    master.connect(c.destination);
    return true;
  },

  /** Reanuda el audio si el navegador lo bloqueó (se llama desde un gesto del usuario). */
  unlock() {
    if (!ctx || ctx.state !== 'suspended') return;
    try {
      const p = ctx.resume();
      if (p && p.catch) p.catch(() => {});
    } catch {
      /* se reintenta en el próximo gesto */
    }
  },

  /** Solo para pruebas: sustituye setInterval / clearInterval. */
  setTimers(api) {
    timers = api;
  },

  get playing() {
    return timer !== null;
  },

  get mood() {
    return mood;
  },

  start(name) {
    if (!MOODS[name]) return;
    if (!ctx) {
      mood = name; // sin Web Audio: no hay nada que programar (y no se crea ningún temporizador)
      return;
    }
    if (timer !== null && mood === name) return; // ya está sonando: no se duplica
    mood = name;
    nextNote = nextPad = nextPulse = 0;
    if (timer === null) timer = timers.setInterval(() => this.tick(), TICK_MS);
    this.tick();
  },

  stop() {
    if (timer !== null) timers.clearInterval(timer);
    timer = null;
    mood = null;
  },

  setIntensity(value) {
    intensity = Math.max(0, Math.min(1, value));
  },

  /** Programa las notas de los próximos segundos (se llama sola cada TICK_MS). */
  tick() {
    if (!ctx || !mood || ctx.state !== 'running') return;
    const vol = Settings.get('volume') * Settings.get('musicVolume');
    master.gain.value = vol * MUSIC_LEVEL;
    if (!(vol > 0)) return;

    const m = MOODS[mood];
    const now = ctx.currentTime;
    // Tras una suspensión (pestaña oculta) no se acumulan notas atrasadas
    if (nextNote < now) nextNote = now;
    if (nextPad < now) nextPad = now;
    if (nextPulse < now) nextPulse = now;

    let guard = 0;
    while (nextNote < now + LOOKAHEAD_S && guard++ < 8) {
      const freq = m.notes[Math.floor(Math.random() * m.notes.length)];
      voice({ type: m.type, freq, t0: nextNote, dur: 2.2, peak: m.gain, lowpass: m.lowpass });
      nextNote += (m.gap / (1 + intensity * 1.4)) * (0.8 + Math.random() * 0.4);
    }
    while (nextPad < now + LOOKAHEAD_S && guard++ < 16) {
      voice({ type: m.padType, freq: m.padFreq, t0: nextPad, dur: m.padEvery + 1.5, peak: m.padGain, attack: 1.5, lowpass: m.lowpass });
      nextPad += m.padEvery;
    }
    if (intensity > 0.3) {
      while (nextPulse < now + LOOKAHEAD_S && guard++ < 32) {
        voice({ type: 'sine', freq: 58, t0: nextPulse, dur: 0.35, peak: 0.12, attack: 0.01 });
        nextPulse += 0.5 / (0.6 + intensity);
      }
    }
  },
};
