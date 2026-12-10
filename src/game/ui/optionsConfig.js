import { DEFAULTS } from '../utils/Settings.js';

/**
 * Definición de las pestañas y filas de la pantalla de Opciones (solo datos + funciones puras).
 *   kind 'steps'   lista de valores numéricos (volúmenes)
 *   kind 'choice'  lista de valores con etiquetas
 *   kind 'toggle'  SÍ / NO
 *   kind 'fullscreen'  lo gestiona la escena (Scale Manager)
 */
const VOLUME_STEPS = [0, 0.25, 0.5, 0.75, 1];

export const OPTION_TABS = [
  {
    id: 'audio',
    label: 'AUDIO',
    rows: [
      { label: 'Volumen general', key: 'volume', kind: 'steps', values: VOLUME_STEPS },
      { label: 'Música', key: 'musicVolume', kind: 'steps', values: VOLUME_STEPS },
      { label: 'Efectos de sonido', key: 'sfxVolume', kind: 'steps', values: VOLUME_STEPS },
    ],
  },
  {
    id: 'graphics',
    label: 'GRÁFICOS',
    rows: [
      { label: 'Calidad gráfica', key: 'quality', kind: 'choice', values: ['low', 'medium', 'high'], labels: { low: 'BAJA', medium: 'MEDIA', high: 'ALTA' } },
      { label: 'Partículas ambientales', key: 'ambientParticles', kind: 'toggle' },
      { label: 'Sacudida de pantalla', key: 'screenShake', kind: 'toggle' },
      { label: 'Números de daño', key: 'damageNumbers', kind: 'toggle' },
      { label: 'Mostrar FPS', key: 'showFps', kind: 'toggle' },
      { label: 'Pantalla completa', kind: 'fullscreen' },
    ],
  },
  {
    id: 'controls',
    label: 'CONTROLES',
    rows: [
      { label: 'Teclas de movimiento', key: 'controls', kind: 'choice', values: ['both', 'wasd', 'arrows'], labels: { both: 'WASD + FLECHAS', wasd: 'SOLO WASD', arrows: 'SOLO FLECHAS' } },
      { label: 'Joystick táctil', key: 'touchControls', kind: 'toggle' },
    ],
    info: [
      'Móvil: gira el teléfono a horizontal.',
      'Arrastra el joystick de la izquierda.',
      'En PC, desactiva el joystick táctil.',
      'WASD o flechas siguen funcionando.',
    ],
  },
];

/** Texto que muestra el botón de una fila para un valor dado. */
export function formatValue(row, value) {
  if (row.kind === 'toggle') return value ? 'SÍ' : 'NO';
  if (row.kind === 'choice') return row.labels[value] ?? String(value);
  if (row.kind === 'steps') return value <= 0 ? 'SILENCIO' : `${Math.round(value * 100)}%`;
  return String(value);
}

/** Siguiente valor de una fila al pulsar su botón (cíclico). */
export function nextValue(row, current) {
  if (row.kind === 'toggle') return !current;
  const values = row.values;
  // Para números se parte del paso MÁS CERCANO (un valor guardado entre dos pasos no debe saltar a otro lugar)
  let i = values.findIndex((v) => v === current);
  if (i < 0 && typeof current === 'number') {
    i = values.reduce((best, v, k) => (Math.abs(v - current) < Math.abs(values[best] - current) ? k : best), 0);
  }
  return values[(i + 1) % values.length];
}

/** Todas las claves que usa la pantalla (para comprobar que existen en los ajustes). */
export const optionKeys = () => OPTION_TABS.flatMap((t) => t.rows.filter((r) => r.key).map((r) => r.key)).filter((k) => k in DEFAULTS);
