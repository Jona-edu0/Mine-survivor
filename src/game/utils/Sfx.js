import { Settings } from './Settings.js';

/**
 * Efectos de sonido sintetizados con Web Audio (sin archivos de audio).
 * Si el navegador no soporta Web Audio o el contexto aún está bloqueado, las
 * llamadas a `play` simplemente no hacen nada.
 */
let ctx = null;
let master = null;
let noiseBuffer = null;
const lastPlayed = {};

function makeNoiseBuffer(c) {
  const length = c.sampleRate; // 1 segundo de ruido blanco
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function envelope(gainNode, t0, dur, peak) {
  const g = gainNode.gain;
  g.setValueAtTime(0.0001, t0);
  g.linearRampToValueAtTime(peak, t0 + 0.005);
  g.exponentialRampToValueAtTime(0.0001, t0 + dur);
}

/** Tono con barrido de frecuencia (f0 → f1) y filtro opcional. */
function tone({ type = 'square', f0, f1 = f0, dur, peak = 0.2, delay = 0, filter = null }) {
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  const gain = ctx.createGain();
  envelope(gain, t0, dur, peak);
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = filter.type;
    f.frequency.value = filter.freq;
    osc.connect(f);
    f.connect(gain);
  } else {
    osc.connect(gain);
  }
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Ráfaga de ruido filtrado (barridos, chasquidos). */
function noise({ filterType = 'bandpass', f0, f1 = f0, q = 1, dur, peak = 0.2, delay = 0 }) {
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = filterType;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t0);
  f.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
  const gain = ctx.createGain();
  envelope(gain, t0, dur, peak);
  src.connect(f);
  f.connect(gain);
  gain.connect(master);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

/** `gap` = segundos mínimos entre dos reproducciones del mismo sonido. */
const SOUNDS = {
  click: { gap: 0.03, play: () => tone({ type: 'square', f0: 700, f1: 500, dur: 0.05, peak: 0.12 }) },
  hover: { gap: 0.06, play: () => tone({ type: 'square', f0: 900, dur: 0.025, peak: 0.05 }) },
  swing: { gap: 0.1, play: () => noise({ f0: 500, f1: 2600, q: 0.8, dur: 0.2, peak: 0.9 }) },
  hit: {
    gap: 0.04,
    play: () => {
      tone({ type: 'sawtooth', f0: 260, f1: 90, dur: 0.09, peak: 0.2 });
      noise({ filterType: 'highpass', f0: 1500, dur: 0.04, peak: 0.15 });
    },
  },
  zombieDie: {
    gap: 0.08,
    play: () => tone({ type: 'sawtooth', f0: 150, f1: 45, dur: 0.3, peak: 0.3, filter: { type: 'lowpass', freq: 700 } }),
  },
  hurt: { gap: 0.1, play: () => tone({ type: 'triangle', f0: 340, f1: 130, dur: 0.24, peak: 0.3 }) },
  groan: {
    gap: 0.5,
    play: () => tone({ type: 'sawtooth', f0: 95, f1: 62, dur: 0.7, peak: 0.07, filter: { type: 'lowpass', freq: 380 } }),
  },
  // Experiencia: blip agudo cuyo tono puede subir en cadena (parámetro `pitch`)
  xp: { gap: 0.025, play: (p) => tone({ type: 'square', f0: 880 * p, f1: 1320 * p, dur: 0.07, peak: 0.08 }) },
  levelUp: {
    gap: 0.5,
    play: () => [523, 659, 784, 1047].forEach((f0, i) => tone({ type: 'square', f0, dur: 0.16, peak: 0.14, delay: i * 0.09 })),
  },
  select: {
    gap: 0.1,
    play: () => {
      tone({ type: 'triangle', f0: 660, f1: 990, dur: 0.12, peak: 0.22 });
      tone({ type: 'triangle', f0: 990, f1: 1320, dur: 0.18, peak: 0.18, delay: 0.08 });
    },
  },
  // Combate y oleadas
  arrow: {
    gap: 0.05,
    play: () => {
      noise({ f0: 1800, f1: 700, q: 1.2, dur: 0.12, peak: 0.35 });
      tone({ type: 'triangle', f0: 300, f1: 200, dur: 0.08, peak: 0.1 });
    },
  },
  fuse: { gap: 0.4, play: () => noise({ filterType: 'highpass', f0: 3000, f1: 6500, dur: 1.2, peak: 0.16 }) },
  explosion: {
    gap: 0.1,
    play: () => {
      noise({ filterType: 'lowpass', f0: 900, f1: 80, q: 0.7, dur: 0.6, peak: 0.9 });
      tone({ type: 'sawtooth', f0: 90, f1: 35, dur: 0.5, peak: 0.35 });
    },
  },
  waveStart: {
    gap: 1,
    play: () =>
      [196, 196, 262].forEach((f0, i) =>
        tone({ type: 'sawtooth', f0, dur: 0.28, peak: 0.18, delay: i * 0.22, filter: { type: 'lowpass', freq: 900 } })),
  },
  waveEnd: {
    gap: 1,
    play: () => [392, 523, 659, 784].forEach((f0, i) => tone({ type: 'triangle', f0, dur: 0.2, peak: 0.2, delay: i * 0.1 })),
  },
  // Armas
  bow: {
    gap: 0.06,
    play: () => {
      tone({ type: 'triangle', f0: 520, f1: 220, dur: 0.1, peak: 0.2 });
      noise({ f0: 2200, f1: 900, q: 1.5, dur: 0.07, peak: 0.2 });
    },
  },
  axe: {
    gap: 0.15,
    play: () => {
      tone({ type: 'sawtooth', f0: 130, f1: 45, dur: 0.3, peak: 0.4, filter: { type: 'lowpass', freq: 500 } });
      noise({ filterType: 'lowpass', f0: 1200, f1: 120, dur: 0.25, peak: 0.5 });
    },
  },
  trident: { gap: 0.08, play: () => noise({ f0: 900, f1: 3200, q: 1, dur: 0.22, peak: 0.45 }) },
  tntThrow: { gap: 0.1, play: () => tone({ type: 'square', f0: 260, f1: 520, dur: 0.12, peak: 0.12 }) },
  disc: { gap: 0.1, play: () => tone({ type: 'sine', f0: 700, f1: 1100, dur: 0.18, peak: 0.18 }) },
  zap: {
    gap: 0.05,
    play: () => {
      noise({ filterType: 'highpass', f0: 2500, f1: 6000, dur: 0.12, peak: 0.3 });
      tone({ type: 'sawtooth', f0: 1400, f1: 300, dur: 0.1, peak: 0.12 });
    },
  },
  evolve: {
    gap: 1,
    play: () => [392, 494, 587, 784, 988].forEach((f0, i) => tone({ type: 'square', f0, dur: 0.22, peak: 0.16, delay: i * 0.09 })),
  },
  // Jefes y dimensiones
  bossAlert: {
    gap: 1,
    play: () => {
      [98, 98, 73.4].forEach((f0, i) => tone({ type: 'sawtooth', f0, dur: 0.7, peak: 0.28, delay: i * 0.55, filter: { type: 'lowpass', freq: 400 } }));
      noise({ filterType: 'lowpass', f0: 200, f1: 60, q: 0.7, dur: 1.6, peak: 0.5 });
    },
  },
  phase: {
    gap: 0.5,
    play: () => {
      tone({ type: 'sawtooth', f0: 220, f1: 55, dur: 0.5, peak: 0.35, filter: { type: 'lowpass', freq: 600 } });
      noise({ filterType: 'lowpass', f0: 1500, f1: 100, dur: 0.4, peak: 0.5 });
    },
  },
  slam: {
    gap: 0.1,
    play: () => {
      tone({ type: 'sawtooth', f0: 110, f1: 38, dur: 0.35, peak: 0.45, filter: { type: 'lowpass', freq: 400 } });
      noise({ filterType: 'lowpass', f0: 900, f1: 90, dur: 0.3, peak: 0.6 });
    },
  },
  fireball: { gap: 0.08, play: () => noise({ f0: 600, f1: 2200, q: 1, dur: 0.25, peak: 0.35 }) },
  teleport: {
    gap: 0.1,
    play: () => {
      tone({ type: 'sine', f0: 1600, f1: 300, dur: 0.18, peak: 0.2 });
      noise({ filterType: 'highpass', f0: 3500, f1: 7000, dur: 0.15, peak: 0.2 });
    },
  },
  portal: {
    gap: 1,
    play: () => {
      tone({ type: 'sine', f0: 120, f1: 900, dur: 2.2, peak: 0.25 });
      noise({ f0: 300, f1: 3000, q: 0.6, dur: 2, peak: 0.35 });
    },
  },
  bossDeath: {
    gap: 1,
    play: () => {
      [196, 175, 147, 123, 98].forEach((f0, i) => tone({ type: 'sawtooth', f0, f1: f0 * 0.6, dur: 0.6, peak: 0.3, delay: i * 0.35, filter: { type: 'lowpass', freq: 700 } }));
      noise({ filterType: 'lowpass', f0: 1200, f1: 60, dur: 2, peak: 0.6 });
    },
  },
  victory: {
    gap: 2,
    play: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f0, i) => tone({ type: 'square', f0, dur: 0.3, peak: 0.16, delay: i * 0.16 })),
  },
  heal: {
    gap: 0.25,
    play: () => [523, 659, 784].forEach((f0, i) => tone({ type: 'sine', f0, dur: 0.16, peak: 0.12, delay: i * 0.07 })),
  },
  gameOver: {
    gap: 1,
    play: () => [392, 311, 247, 185].forEach((f0, i) => tone({ type: 'triangle', f0, dur: 0.28, peak: 0.25, delay: i * 0.22 })),
  },
};

export const Sfx = {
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
    noiseBuffer = makeNoiseBuffer(c);
    return true;
  },

  play(name, options = {}) {
    const sound = SOUNDS[name];
    if (!ctx || !sound) return;
    const volume = Settings.get('volume') * Settings.get('sfxVolume');
    if (!(volume > 0)) return;

    // Los navegadores bloquean el audio hasta que hay un gesto del usuario.
    if (ctx.state === 'suspended') {
      try {
        const p = ctx.resume();
        if (p && p.catch) p.catch(() => {});
      } catch {
        /* sin audio hasta el próximo gesto */
      }
      return;
    }
    if (ctx.state !== 'running') return;

    const now = ctx.currentTime;
    if (now - (lastPlayed[name] ?? -Infinity) < sound.gap) return;
    lastPlayed[name] = now;
    master.gain.value = volume;
    sound.play(options.pitch ?? 1);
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

  get names() {
    return Object.keys(SOUNDS);
  },
};
