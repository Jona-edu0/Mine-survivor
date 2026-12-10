/** Formatea milisegundos como mm:ss. */
export function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/** Número con separador de miles (12,345). */
export function formatNumber(n) {
  return Math.round(Number.isFinite(n) ? n : 0).toLocaleString('en-US');
}
