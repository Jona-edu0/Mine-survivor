/**
 * Lectura de movimiento (lógica pura, probada sin Phaser).
 * `keys` = { up, down, left, right, up2, down2, left2, right2 } con `.isDown`.
 * scheme: 'both' (WASD + flechas), 'wasd' o 'arrows'. `touch` = { x, y } de la palanca táctil (-1..1).
 * Devuelve un vector de longitud <= 1 (las diagonales no son más rápidas).
 */
export function movementAxis(keys, scheme = 'both', touch = null) {
  const wasd = scheme !== 'arrows';
  const arrows = scheme !== 'wasd';
  const down = (a, b) => (wasd && a.isDown) || (arrows && b.isDown);
  let dx = (down(keys.right, keys.right2) ? 1 : 0) - (down(keys.left, keys.left2) ? 1 : 0);
  let dy = (down(keys.down, keys.down2) ? 1 : 0) - (down(keys.up, keys.up2) ? 1 : 0);

  if (dx === 0 && dy === 0 && touch && (touch.x !== 0 || touch.y !== 0)) {
    dx = touch.x;
    dy = touch.y;
  }
  const len = Math.hypot(dx, dy);
  if (len === 0) return { x: 0, y: 0 };
  if (len > 1) return { x: dx / len, y: dy / len };
  // Con teclado la longitud es 1 (o 1.41 en diagonal, que ya se normalizó); la palanca puede ser menor
  return { x: dx, y: dy };
}

/** Convierte el arrastre de la palanca (px) en un vector -1..1 con zona muerta. */
export function joystickVector(dx, dy, radius = 60, deadZone = 0.15) {
  const len = Math.hypot(dx, dy);
  if (len === 0 || radius <= 0) return { x: 0, y: 0 };
  const m = Math.min(1, len / radius);
  if (m < deadZone) return { x: 0, y: 0 };
  // Reescala para que justo después de la zona muerta el movimiento empiece desde 0
  const k = (m - deadZone) / (1 - deadZone);
  return { x: (dx / len) * k, y: (dy / len) * k };
}
