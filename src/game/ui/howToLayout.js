import { COLORS } from '../config.js';
import { wrapText, textWidth } from './creditsLayout.js';

/** Diseño de una página del tutorial (lógica pura, probada sin Phaser). Texto monoespaciado. */
export const HOWTO_PANEL = { x: 80, y: 100, w: 800, h: 320 };

const PAD = 30;
const TITLE_SIZE = 16;
const TEXT_SIZE = 12;
const BULLET_INDENT = 22;

export function layoutPage(page, panel = HOWTO_PANEL) {
  const left = panel.x + PAD;
  const maxW = panel.w - PAD * 2 - BULLET_INDENT;
  const items = [];
  let y = panel.y + 34;

  items.push({ kind: 'title', text: page.title, size: TITLE_SIZE, color: '#ff7a2f', x: panel.x + panel.w / 2, y, width: textWidth(page.title, TITLE_SIZE) });
  y += 46;

  for (const line of page.lines) {
    wrapText(line, TEXT_SIZE, maxW).forEach((row, i) => {
      if (i === 0) items.push({ kind: 'bullet', text: '', size: 0, color: COLORS.yellow, x: left + 4, y, width: 8 });
      items.push({ kind: 'text', text: row, size: TEXT_SIZE, color: COLORS.text, x: left + BULLET_INDENT, y, width: textWidth(row, TEXT_SIZE) });
      y += TEXT_SIZE + 10;
    });
    y += 10;
  }

  let bottom = y - 10;
  if (page.tip) {
    const tipY = panel.y + panel.h - 34;
    const rows = wrapText(page.tip, 10, panel.w - PAD * 2);
    rows.forEach((row, i) => items.push({ kind: 'tip', text: row, size: 10, color: COLORS.gold ?? COLORS.yellow, x: panel.x + panel.w / 2, y: tipY - (rows.length - 1 - i) * 18, width: textWidth(row, 10) }));
    bottom = Math.max(bottom, tipY + 8);
    // El texto no debe llegar hasta la sugerencia
    const lastText = items.filter((i) => i.kind === 'text').at(-1);
    const gapOk = !lastText || lastText.y + TEXT_SIZE / 2 + 10 <= tipY - (rows.length - 1) * 18 - 5 - 4;
    return { items, bottom, fits: gapOk && bottom <= panel.y + panel.h - 8 };
  }
  return { items, bottom, fits: bottom <= panel.y + panel.h - 8 };
}
