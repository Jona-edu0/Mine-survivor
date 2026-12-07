import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRunner } from './helpers.js';
import { CREDITS } from '../src/game/data/credits.js';
import { CREDITS_PANEL, layoutCredits, wrapText, textWidth } from '../src/game/ui/creditsLayout.js';
import { GAME, SCENES } from '../src/game/config.js';

const { test, done } = createRunner('créditos');
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('Contenido: título, desarrolladores, docente e institución exactos', () => {
  assert.equal(CREDITS.title, 'CECyTE BROTHERS');
  const by = Object.fromEntries(CREDITS.sections.map((s) => [s.heading, s.lines]));
  assert.deepEqual(by['Desarrolladores'], ['Brandon Ulises Meléndrez Angulo', 'Jonathan Eduardo López Leal']);
  assert.deepEqual(by['Docente organizador del concurso'], ['Jacobo Gaxiola Montoya']);
  assert.deepEqual(by['Institución educativa'], ['CECyTE Alhuey', 'Colegio de Estudios Científicos y Tecnológicos del Estado de Sinaloa']);
  assert.equal(CREDITS.sections.length, 3);
});

test('Diseño: todo cabe dentro del panel y de la pantalla (960×540)', () => {
  const lay = layoutCredits(CREDITS);
  const { x, y, w, h } = CREDITS_PANEL;
  assert.ok(lay.fits, `el contenido (${lay.total}px) no cabe en el panel (${h}px)`);
  assert.ok(x >= 0 && y >= 0 && x + w <= GAME.WIDTH && y + h <= GAME.HEIGHT, 'el panel está dentro de la pantalla');
  for (const it of lay.items) {
    assert.ok(it.y >= y + 8 && it.y <= y + h - 8, `fila fuera del panel: ${it.text || it.kind} (y=${it.y})`);
    assert.ok(it.x - it.width / 2 >= x + 10 && it.x + it.width / 2 <= x + w - 10, `fila más ancha que el panel: ${it.text} (${it.width}px)`);
    if (it.kind !== 'rule') assert.equal(it.width, textWidth(it.text, it.size), 'el ancho coincide con la fuente monoespaciada');
  }
});

test('Diseño: las filas no se solapan y siguen el orden de los datos', () => {
  const { items } = layoutCredits(CREDITS);
  for (let i = 1; i < items.length; i++) {
    const a = items[i - 1];
    const b = items[i];
    const gap = b.y - a.y - (a.size || 4) / 2 - (b.size || 4) / 2;
    assert.ok(gap >= 4, `filas pegadas o solapadas: "${a.text}" / "${b.text}" (hueco ${gap})`);
  }
  const texts = items.filter((i) => i.kind !== 'rule').map((i) => i.text).join('|');
  const expected = CREDITS.sections.flatMap((s) => [s.heading.toUpperCase(), ...s.lines]).join('|');
  assert.equal(texts, expected, 'nada se pierde ni se reordena (el texto largo no se parte)');
  assert.equal(items.filter((i) => i.kind === 'rule').length, CREDITS.sections.length - 1, 'una línea entre secciones');
});

test('Diseño: un texto demasiado largo se reduce o se divide, nunca se sale', () => {
  const big = { sections: [{ heading: 'Prueba', lines: ['palabra '.repeat(40).trim(), 'Otra línea corta'] }] };
  const { items, fits } = layoutCredits(big);
  for (const it of items) assert.ok(it.width <= CREDITS_PANEL.w - 60 + 0.001, `se sale: ${it.text.length} caracteres`);
  assert.ok(items.filter((i) => i.kind === 'line').length > 2, 'se dividió en varias filas');
  assert.equal(typeof fits, 'boolean');
  assert.deepEqual(wrapText('uno dos tres', 10, 90), ['uno dos', 'tres']);
});

test('Integración: botón Créditos en el menú y escena registrada', () => {
  assert.equal(SCENES.CREDITS, 'Credits');
  const menu = read('src/game/scenes/MenuScene.js');
  assert.ok(menu.includes("'Créditos'") && menu.includes('openCredits'), 'el menú tiene el botón');
  assert.ok(/openCredits\(\) \{[^}]*SCENES\.CREDITS/s.test(menu), 'el botón abre la escena de créditos');
  assert.ok(menu.includes('this.mainButtons = ['), 'el botón forma parte de los botones del menú (se desactiva con los modales)');
  const main = read('src/main.js');
  assert.ok(main.includes('CreditsScene') && /scenes = \[[^\]]*CreditsScene/.test(main), 'la escena está registrada');
});

test('Integración: la pantalla de créditos puede volver al menú (botón y teclado)', () => {
  const scene = read('src/game/scenes/CreditsScene.js');
  assert.ok(/goBack\(\) \{[^}]*changeScene\(this, SCENES\.MENU\)/s.test(scene), 'goBack vuelve al menú con fundido');
  assert.ok(scene.includes("'Volver al menú'") && scene.includes('this.goBack()'), 'hay botón de regreso');
  for (const k of ['ESC', 'ENTER', 'BACKSPACE']) assert.ok(scene.includes(`keydown-${k}`), `tecla ${k}`);
  assert.ok(scene.includes('this.transitioning = false'), 'reinicia el bloqueo de doble clic al entrar');
});

test('No se tocó ninguna otra escena ni sistema: los créditos solo importan módulos de UI/config', () => {
  const scene = read('src/game/scenes/CreditsScene.js');
  const imports = [...scene.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
  assert.ok(imports.every((i) => i === 'phaser' || /^\.\.\/(config\.js|(ui|utils|data)\/)/.test(i)), imports.join(', '));
  assert.ok(!/systems\/|entities\/|weapons\//.test(scene), 'sin dependencias de mecánicas');
});

done();
