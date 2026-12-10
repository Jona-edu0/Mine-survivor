/** Ajustes y récords persistidos en localStorage (con respaldo en memoria). */
const STORAGE_KEY = 'minecraft-survivors:v1';

export const DEFAULTS = {
  // Audio (0 = silencio). El volumen final de cada categoría es general × categoría.
  volume: 0.75,
  musicVolume: 0.75,
  sfxVolume: 1,
  // Gráficos y efectos
  quality: 'high', // 'low' | 'medium' | 'high' (ver utils/Quality.js)
  screenShake: true,
  damageNumbers: true,
  ambientParticles: true,
  showFps: false,
  // Controles: 'both' (WASD + flechas), 'wasd' o 'arrows'
  controls: 'both',
  touchControls: true,
  // Progreso
  tutorialSeen: false,
  bestTimeMs: 0,
  bestWinMs: 0,
};

/** Convierte lo guardado por versiones anteriores y descarta valores inválidos. */
export function sanitize(raw) {
  const out = { ...DEFAULTS };
  if (!raw || typeof raw !== 'object') return out;
  for (const key of Object.keys(DEFAULTS)) {
    if (!(key in raw) || typeof raw[key] !== typeof DEFAULTS[key]) continue;
    out[key] = raw[key];
  }
  // Versiones <= 0.5: la música era un interruptor SÍ/NO
  if (raw.music === false && typeof raw.musicVolume !== 'number') out.musicVolume = 0;
  for (const key of ['volume', 'musicVolume', 'sfxVolume']) out[key] = Math.min(1, Math.max(0, out[key]));
  if (!['low', 'medium', 'high'].includes(out.quality)) out.quality = DEFAULTS.quality;
  if (!['both', 'wasd', 'arrows'].includes(out.controls)) out.controls = DEFAULTS.controls;
  return out;
}

function load() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return sanitize(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...DEFAULTS };
  }
}

let data = load();

function save() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* almacenamiento no disponible: se mantiene solo en memoria */
  }
}

export const Settings = {
  get(key) {
    return data[key];
  },
  set(key, value) {
    data[key] = value;
    save();
  },
  toggle(key) {
    this.set(key, !data[key]);
    return data[key];
  },
  /** Avanza al siguiente valor de una lista (para ajustes con varias opciones). */
  cycle(key, values) {
    const i = values.findIndex((v) => (typeof v === 'number' ? Math.abs(v - data[key]) < 0.01 : v === data[key]));
    const next = values[(i + 1) % values.length];
    this.set(key, next);
    return next;
  },
  /** Vuelve a los valores por defecto de audio, gráficos y controles (conserva récords y tutorial). */
  resetPreferences() {
    const keep = { tutorialSeen: data.tutorialSeen, bestTimeMs: data.bestTimeMs, bestWinMs: data.bestWinMs };
    data = { ...DEFAULTS, ...keep };
    save();
  },
};
