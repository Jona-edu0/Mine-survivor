import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRunner } from './helpers.js';
import { sanitize, DEFAULTS } from '../src/game/utils/Settings.js';
import { QUALITY, scaledCount } from '../src/game/utils/Quality.js';
import { movementAxis, joystickVector } from '../src/game/utils/controls.js';
import { OPTION_TABS, formatValue, nextValue, optionKeys } from '../src/game/ui/optionsConfig.js';
import { TUTORIAL_PAGES } from '../src/game/data/tutorial.js';
import { HOWTO_PANEL, layoutPage } from '../src/game/ui/howToLayout.js';
import { BOSS_INTERVAL_MS } from '../src/game/data/bosses.js';
import { WEAPON_SLOTS } from '../src/game/data/weapons.js';
import { SCENES } from '../src/game/config.js';
import { Sfx } from '../src/game/utils/Sfx.js';
import { MOODS } from '../src/game/utils/Music.js';
import { DIMENSIONS } from '../src/game/data/dimensions.js';
import { formatNumber } from '../src/game/utils/format.js';
import { combatRows } from '../src/game/ui/ResultWidgets.js';

const { test, done } = createRunner('pulido final');
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const walk = (d) => readdirSync(join(ROOT, d)).flatMap((f) => (statSync(join(ROOT, d, f)).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
const SRC = walk('src').filter((f) => f.endsWith('.js'));

/* ------------------------------ Ajustes ------------------------------ */

test('Ajustes: valores por defecto y datos corruptos o antiguos', () => {
  assert.deepEqual(sanitize(null), DEFAULTS);
  assert.deepEqual(sanitize('basura'), DEFAULTS);
  const o = sanitize({ volume: 5, musicVolume: -2, sfxVolume: 'alto', quality: 'ultra', controls: 'raton', screenShake: 'sí' });
  assert.equal(o.volume, 1, 'se limita a 0..1');
  assert.equal(o.musicVolume, 0);
  assert.equal(o.sfxVolume, DEFAULTS.sfxVolume, 'tipo incorrecto: vuelve al valor por defecto');
  assert.equal(o.quality, 'high');
  assert.equal(o.controls, 'both');
  assert.equal(o.screenShake, true);
  assert.equal(sanitize({ bestTimeMs: 90000, bestWinMs: 1500000, tutorialSeen: true }).bestTimeMs, 90000, 'los récords se conservan');
});

test('Ajustes: la música apagada de versiones anteriores se migra a volumen 0', () => {
  assert.equal(sanitize({ music: false }).musicVolume, 0);
  assert.equal(sanitize({ music: true }).musicVolume, DEFAULTS.musicVolume);
  assert.equal(sanitize({ music: false, musicVolume: 0.5 }).musicVolume, 0.5, 'si ya hay volumen nuevo, manda ese');
});

test('Ajustes: todas las opciones de la pantalla existen en los ajustes y se pueden recorrer', () => {
  const keys = optionKeys();
  for (const tab of OPTION_TABS) for (const row of tab.rows.filter((r) => r.key)) assert.ok(keys.includes(row.key), `ajuste desconocido: ${row.key}`);
  for (const row of OPTION_TABS.flatMap((t) => t.rows).filter((r) => r.key)) {
    let v = DEFAULTS[row.key];
    const seen = new Set();
    for (let i = 0; i < 8; i++) { seen.add(JSON.stringify(v)); v = nextValue(row, v); assert.ok(formatValue(row, v).length > 0); }
    assert.ok(seen.size >= 2, `${row.key} cambia al pulsar`);
    assert.equal(sanitize({ [row.key]: v })[row.key], v, `${row.key}: el valor recorrido es válido`);
  }
  for (const key of ['volume', 'musicVolume', 'sfxVolume']) {
    const row = OPTION_TABS[0].rows.find((r) => r.key === key);
    assert.ok(row.values.includes(DEFAULTS[key]), `${key}: el valor por defecto debe ser uno de los pasos (si no, el primer clic salta a silencio)`);
  }
  const row = OPTION_TABS[0].rows[1];
  assert.equal(nextValue(row, 0.7), 1, 'un valor entre pasos avanza desde el paso más cercano (0.75 → 1)');
  const vol = OPTION_TABS[0].rows[0];
  assert.deepEqual([0, 0.25, 0.5, 0.75, 1].map((v) => formatValue(vol, v)), ['SILENCIO', '25%', '50%', '75%', '100%']);
  assert.equal(nextValue(vol, 1), 0, 'cíclico');
  assert.ok(keys.includes('touchControls'), 'el joystick tiene un ajuste visible');
  assert.equal(sanitize({ touchControls: false }).touchControls, false, 'el joystick se puede ocultar en PC');
});

/* ------------------------------ Calidad ------------------------------ */

test('Calidad gráfica: baja < media < alta y nunca deja de emitir', () => {
  assert.ok(QUALITY.low.effects < QUALITY.medium.effects && QUALITY.medium.effects < QUALITY.high.effects);
  assert.ok(QUALITY.low.ambient < QUALITY.high.ambient);
  assert.equal(scaledCount(40, 1), 40);
  assert.equal(scaledCount(40, 0.4), 16);
  assert.equal(scaledCount(2, 0.4), 1, 'al menos 1');
  assert.equal(scaledCount(0), 0);
});

/* ------------------------------ Controles ------------------------------ */

const keys = (...down) => Object.fromEntries(['up', 'down', 'left', 'right', 'up2', 'down2', 'left2', 'right2'].map((k) => [k, { isDown: down.includes(k) }]));

test('Controles: esquemas WASD / flechas / ambos y diagonales sin ventaja', () => {
  assert.deepEqual(movementAxis(keys('right'), 'both'), { x: 1, y: 0 });
  assert.deepEqual(movementAxis(keys('right2'), 'both'), { x: 1, y: 0 });
  assert.deepEqual(movementAxis(keys('right2'), 'wasd'), { x: 0, y: 0 }, 'solo WASD ignora las flechas');
  assert.deepEqual(movementAxis(keys('right'), 'arrows'), { x: 0, y: 0 }, 'solo flechas ignora WASD');
  assert.deepEqual(movementAxis(keys('left', 'right'), 'both'), { x: 0, y: 0 }, 'se anulan');
  const d = movementAxis(keys('up', 'right'), 'both');
  assert.ok(Math.abs(Math.hypot(d.x, d.y) - 1) < 1e-9, 'la diagonal mide 1');
});

test('Controles: la palanca táctil (zona muerta, escala y límite) y la prioridad del teclado', () => {
  assert.deepEqual(joystickVector(0, 0), { x: 0, y: 0 });
  assert.deepEqual(joystickVector(5, 0, 60), { x: 0, y: 0 }, 'dentro de la zona muerta');
  const full = joystickVector(200, 0, 60);
  assert.ok(Math.abs(full.x - 1) < 1e-9 && full.y === 0, 'más allá del radio = máxima velocidad');
  const half = joystickVector(0, 36, 60);
  assert.ok(half.y > 0 && half.y < 1, 'arrastre parcial = velocidad parcial');
  const diag = joystickVector(300, 300, 60);
  assert.ok(Math.hypot(diag.x, diag.y) <= 1 + 1e-9);
  assert.deepEqual(movementAxis(keys(), 'both', { x: 0.5, y: 0 }), { x: 0.5, y: 0 }, 'sin teclas se usa la palanca');
  assert.deepEqual(movementAxis(keys('left'), 'both', { x: 1, y: 0 }), { x: -1, y: 0 }, 'el teclado manda sobre la palanca');
});

/* ------------------------------ Tutorial ------------------------------ */

test('Tutorial: todas las páginas caben y no se sale ningún texto', () => {
  assert.ok(TUTORIAL_PAGES.length >= 5);
  for (const page of TUTORIAL_PAGES) {
    const lay = layoutPage(page);
    assert.ok(lay.fits, `no cabe: ${page.title}`);
    for (const it of lay.items.filter((i) => i.kind !== 'bullet')) {
      const left = it.kind === 'text' ? it.x : it.x - it.width / 2;
      assert.ok(left >= HOWTO_PANEL.x + 8 && left + it.width <= HOWTO_PANEL.x + HOWTO_PANEL.w - 8, `se sale del panel: ${it.text}`);
    }
  }
});

test('Tutorial: las cifras coinciden con la configuración real del juego', () => {
  const all = JSON.stringify(TUTORIAL_PAGES);
  assert.ok(all.includes(`Cada ${Math.round(BOSS_INTERVAL_MS / 60000)} minutos`), 'intervalo de jefes');
  assert.ok(all.includes(`hasta ${WEAPON_SLOTS} armas`), 'ranuras de armas');
  const topics = ['MOVIMIENTO', 'EXPERIENCIA', 'ARMAS', 'OLEADAS', 'JEFES', 'OBJETIVO'];
  for (const t of topics) assert.ok(TUTORIAL_PAGES.some((p) => p.title.includes(t)), `falta el tema ${t}`);
});

/* ------------------------------ Escenas y audio ------------------------------ */

test('Escenas: cada escena existe, está registrada y el menú las abre', () => {
  const main = read('src/main.js');
  const fileOf = { MENU: 'MenuScene', BOOT: 'BootScene', GAME: 'GameScene', PAUSE: 'PauseScene', LEVEL_UP: 'LevelUpScene', GAME_OVER: 'GameOverScene', VICTORY: 'VictoryScene', CREDITS: 'CreditsScene', OPTIONS: 'OptionsScene', HOWTO: 'HowToScene' };
  for (const [key, cls] of Object.entries(fileOf)) {
    assert.ok(SCENES[key], `SCENES.${key}`);
    assert.ok(SRC.includes(`src/game/scenes/${cls}.js`), `archivo ${cls}`);
    assert.ok(main.includes(cls), `${cls} registrada en main.js`);
  }
  assert.deepEqual(Object.keys(SCENES).sort(), Object.keys(fileOf).sort(), 'no hay escenas sin comprobar');
  const menu = read('src/game/scenes/MenuScene.js');
  for (const s of ['HOWTO', 'OPTIONS', 'CREDITS']) assert.ok(menu.includes(`SCENES.${s}`), `el menú abre ${s}`);
  assert.ok(menu.includes("Music.start('menu')"), 'música del menú');
  assert.ok(/tutorialSeen/.test(menu), 'el tutorial se ofrece solo la primera vez');
  const pause = read('src/game/scenes/PauseScene.js');
  for (const label of ['Continuar', 'Reiniciar', 'Configuración', 'Menú principal']) assert.ok(pause.includes(`'${label}'`), `pausa: ${label}`);
});

test('Audio: todo sonido que se pide existe y hay música para menú, dimensiones y jefes', () => {
  const names = new Set(Sfx.names);
  const asked = new Set();
  for (const f of SRC) for (const m of read(f).matchAll(/Sfx\.play\('([A-Za-z]+)'/g)) asked.add(m[1]);
  for (const n of asked) assert.ok(names.has(n), `Sfx.play('${n}') no existe`);
  for (const n of ['click', 'hover', 'select', 'swing', 'hit', 'xp', 'levelUp', 'evolve', 'bossAlert', 'slam', 'portal', 'victory', 'gameOver', 'heal']) assert.ok(names.has(n), `falta el sonido ${n}`);
  for (const m of ['menu', 'boss', ...Object.values(DIMENSIONS).map((d) => d.music)]) assert.ok(MOODS[m], `falta música: ${m}`);
  // Las músicas que se piden por nombre existen
  for (const f of SRC) for (const m of read(f).matchAll(/Music\.start\('([a-z]+)'\)/g)) assert.ok(MOODS[m[1]], `Music.start('${m[1]}')`);
});

/* ------------------------------ Estabilidad ------------------------------ */

test('Fugas: los listeners globales y temporizadores se limpian siempre', () => {
  for (const f of SRC.filter((x) => x !== 'src/main.js')) {
    const code = read(f);
    for (const [on, off] of [['game.events.on(', 'game.events.off('], ['scale.on(', 'scale.off('], ['addEventListener(', 'removeEventListener(']]) {
      const ons = code.split(on).length - 1;
      const offs = code.split(off).length - 1;
      assert.ok(offs >= ons, `${f}: ${ons}× ${on} y ${offs}× ${off}`);
    }
    if (code.includes('setInterval(')) assert.ok(code.includes('clearInterval('), `${f}: setInterval sin clearInterval`);
  }
});

test('Fugas: el bus de cada partida se vacía al salir y la música no deja temporizadores', () => {
  const game = read('src/game/scenes/GameScene.js');
  assert.ok(game.includes('this.bus.removeAllListeners()'), 'bus limpio al cerrar la partida');
  assert.ok(game.includes('Music.stop()'), 'música detenida al cerrar la partida');
  const touch = read('src/game/ui/TouchControls.js');
  for (const e of ['pointerdown', 'pointermove', 'pointerup']) assert.ok(touch.includes(`off('${e}'`), `la palanca quita ${e}`);
});

/* ------------------------------ Pantallas finales ------------------------------ */

test('Pantallas finales: estadísticas de combate y formato', () => {
  assert.equal(formatNumber(1234567), '1,234,567');
  assert.equal(formatNumber(NaN), '0');
  const rows = combatRows({ damageDealt: 12500, damageTaken: 340, biggestHit: 88, healed: 120 });
  assert.deepEqual(rows.map((r) => r[0]), ['Daño infligido', 'Daño recibido', 'Golpe más fuerte', 'Vida recuperada']);
  assert.deepEqual(rows.map((r) => r[1]), ['12,500', '340', '88', '120']);
  assert.equal(combatRows(undefined)[0][1], '0', 'sin datos no falla');
  const game = read('src/game/scenes/GameScene.js');
  for (const k of ['damageDealt', 'damageTaken', 'biggestHit', 'healed']) assert.ok(game.includes(k), `GameScene registra ${k}`);
  assert.ok(read('src/game/scenes/GameOverScene.js').includes('combatRows') && read('src/game/scenes/VictoryScene.js').includes('combatRows'));
});

test('README: toda ruta, comando y escena que menciona existe de verdad', () => {
  const readme = read('README.md');
  const pkg = JSON.parse(read('package.json'));
  // Rutas de la sección "Estructura del proyecto"
  const block = readme.split('## Estructura del proyecto')[1].split('```')[1];
  for (const line of block.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const path = line.split(/\s{2,}/)[0];
    assert.ok(SRC.some((f) => f.startsWith(path.replace(/\/$/, ''))) || ['tests/', 'public/assets/', 'public/icons/'].includes(path) || statSync(join(ROOT, path)).isFile(), `ruta inexistente: ${path}`);
  }
  // Comandos npm
  for (const m of readme.matchAll(/npm (?:run )?(dev|build|preview|test)\b/g)) assert.ok(pkg.scripts[m[1]], `script npm inexistente: ${m[1]}`);
  // Versión
  assert.ok(readme.includes(`v${pkg.version}`), 'el README indica la versión actual');
  // Los archivos de datos que recomienda editar existen
  for (const f of ['enemies', 'weapons', 'bosses', 'dimensions', 'tutorial', 'credits']) assert.ok(SRC.includes(`src/game/data/${f}.js`), `data/${f}.js`);
  // Solo hay iconos locales de la PWA; no hay imágenes ni audio externos.
  const assets = walk('public').filter((f) => /\.(png|jpe?g|gif|webp|mp3|ogg|wav)$/i.test(f));
  assert.deepEqual(assets.sort(), ['public/icons/icon-192.png', 'public/icons/icon-512.png']);
  for (const name of ['Brandon Ulises Meléndrez Angulo', 'Jonathan Eduardo López Leal', 'Jacobo Gaxiola Montoya', 'CECyTE BROTHERS']) assert.ok(readme.includes(name), `créditos: ${name}`);
});

done();
