/**
 * Utilidades para generar texturas por código.
 * `createPixelTexture` dibuja sprites a partir de filas de texto + paleta.
 */

/** Devuelve una lista de errores (vacía si el sprite es válido). */
export function validateSprite(name, rows, palette) {
  const errors = [];
  if (!rows.length) errors.push(`${name}: sin filas`);
  const width = rows[0]?.length ?? 0;
  rows.forEach((row, y) => {
    if (row.length !== width) errors.push(`${name}: fila ${y} mide ${row.length}, se esperaba ${width}`);
    for (const ch of row) {
      if (ch !== '.' && !palette[ch]) errors.push(`${name}: carácter '${ch}' sin color (fila ${y})`);
    }
  });
  return errors;
}

export function createPixelTexture(scene, key, { rows, palette, scale = 1 }) {
  if (scene.textures.exists(key)) return;
  const errors = validateSprite(key, rows, palette);
  if (errors.length) throw new Error(errors.join('\n'));

  const w = rows[0].length;
  const h = rows.length;
  const tex = scene.textures.createCanvas(key, w * scale, h * scale);
  const ctx = tex.getContext();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch === '.') continue;
      ctx.fillStyle = palette[ch];
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  tex.refresh();
}

/** Crea una textura dibujando directamente sobre un canvas 2D. */
export function createCanvasTexture(scene, key, width, height, draw) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  draw(tex.getContext(), width, height);
  tex.refresh();
}
