import { COLORS } from '../config.js';

/**
 * Diseño de la pantalla de Créditos (lógica pura, sin Phaser, para poder probarla).
 * La tipografía pixel del juego es monoespaciada: cada carácter mide 1 em (= su tamaño en px),
 * así que el ancho de un texto es `caracteres × tamaño` y se puede garantizar que cabe.
 */
export const CREDITS_PANEL = { x: 80, y: 112, w: 800, h: 340 };

const PAD_X = 30;
const HEADING_SIZE = 12;
const LINE_SIZES = [14, 12, 10]; // se usa el mayor al que quepa el texto
const RULE = { width: 160, height: 4, gap: 20 };

export const textWidth = (text, size) => text.length * size;

/** Divide por palabras para que cada fila quepa en `maxWidth`. */
export function wrapText(text, size, maxWidth) {
  const rows = [];
  let row = '';
  for (const word of text.split(' ')) {
    const next = row ? `${row} ${word}` : word;
    if (row && textWidth(next, size) > maxWidth) {
      rows.push(row);
      row = word;
    } else {
      row = next;
    }
  }
  if (row) rows.push(row);
  return rows;
}

/**
 * Devuelve la lista de elementos con su posición (centrados en el panel y en vertical).
 * Cada elemento: { kind: 'heading' | 'line' | 'rule', text, size, color, x, y, width }.
 */
export function layoutCredits(data, panel = CREDITS_PANEL) {
  const innerW = panel.w - PAD_X * 2;
  const cx = panel.x + panel.w / 2;
  const items = [];
  let cursor = 0; // relativo al inicio del bloque; después se centra

  data.sections.forEach((section, si) => {
    if (si > 0) {
      cursor += RULE.gap;
      items.push({ kind: 'rule', text: '', size: 0, color: COLORS.gray, x: cx, y: cursor + RULE.height / 2, width: RULE.width });
      cursor += RULE.height + RULE.gap;
    }
    const heading = section.heading.toUpperCase();
    items.push({ kind: 'heading', text: heading, size: HEADING_SIZE, color: COLORS.yellow, x: cx, y: cursor + HEADING_SIZE / 2, width: textWidth(heading, HEADING_SIZE) });
    cursor += HEADING_SIZE + 20;

    for (const line of section.lines) {
      const size = LINE_SIZES.find((s) => textWidth(line, s) <= innerW) ?? LINE_SIZES[LINE_SIZES.length - 1];
      for (const row of wrapText(line, size, innerW)) {
        items.push({ kind: 'line', text: row, size, color: COLORS.text, x: cx, y: cursor + size / 2, width: textWidth(row, size) });
        cursor += size + 16;
      }
    }
    cursor -= 16; // sin hueco tras la última fila de la sección
  });

  const total = cursor;
  const top = panel.y + (panel.h - total) / 2;
  for (const it of items) it.y += top;
  return { items, top, bottom: top + total, total, fits: total <= panel.h - 40 };
}
