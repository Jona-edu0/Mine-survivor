/** Ajustes y récord persistidos en localStorage (con respaldo en memoria). */
const STORAGE_KEY = 'minecraft-survivors:v1';

const DEFAULTS = {
  screenShake: true,
  damageNumbers: true,
  showFps: false,
  hideJoystickOnDesktop: true,
  music: true,
  bestWinMs: 0,
  volume: 0.75, // 0 = silencio
  bestTimeMs: 0,
};

function load() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return { ...DEFAULTS, ...(raw ? JSON.parse(raw) : {}) };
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
};
