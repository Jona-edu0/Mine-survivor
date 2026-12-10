import { SWORD, GAME } from '../config.js';
import { ENEMIES } from '../data/enemies.js';
import { SPRITES } from './spriteData.js';
import { createPixelTexture, createCanvasTexture } from './PixelArt.js';
import { mulberry32, pick } from './math.js';

const U = 4; // tamaño de un "píxel" del mundo (px)

const unit = (ctx, color, c, r) => {
  ctx.fillStyle = color;
  ctx.fillRect(c * U, r * U, U, U);
};

/* ----------------------------- Terreno ----------------------------- */

function drawGround(ctx, rng, greens = ['#5c9a38', '#64a53f', '#6aae44', '#559034']) {
  const tile = 32;
  for (let ty = 0; ty < 512 / tile; ty++) {
    for (let tx = 0; tx < 512 / tile; tx++) {
      const shift = Math.floor(rng() * 3);
      for (let r = 0; r < tile / U; r++) {
        for (let c = 0; c < tile / U; c++) {
          let idx = shift;
          if (rng() < 0.3) idx += rng() < 0.5 ? -1 : 1;
          idx = Math.max(0, Math.min(3, idx));
          unit(ctx, greens[idx], tx * (tile / U) + c, ty * (tile / U) + r);
        }
      }
    }
  }
}

function drawNetherrack(ctx, rng) {
  const reds = ['#6b2323', '#7a2b2b', '#5a1c1c', '#8a3636'];
  for (let r = 0; r < 32; r++) {
    for (let c = 0; c < 32; c++) {
      unit(ctx, pick(rng, reds), c, r);
      if (rng() < 0.012) unit(ctx, '#d9c3a0', c, r); // vetas de cuarzo
    }
  }
}

function drawPatch(ctx, rng, w, h, colors) {
  const cols = w / U;
  const rows = h / U;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nx = (c + 0.5 - cols / 2) / (cols / 2);
      const ny = (r + 0.5 - rows / 2) / (rows / 2);
      if (nx * nx + ny * ny > 0.95 + (rng() - 0.5) * 0.35) continue;
      unit(ctx, pick(rng, colors), c, r);
    }
  }
}

/* ----------------------------- Decoración ----------------------------- */

function drawTree(ctx, rng, { leaves, trunk }) {
  // Tronco (visible en la base): 16 px de ancho, de y=44 a y=80
  for (let y = 44; y < 80; y += U) {
    for (let x = 24; x < 40; x += U) {
      ctx.fillStyle = x === 24 ? trunk[0] : pick(rng, trunk);
      ctx.fillRect(x, y, U, U);
    }
  }
  // Copa: elipse de bloques de 4px con ruido de hojas
  const cols = 16;
  const rows = 13;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nx = (c + 0.5 - cols / 2) / (cols / 2);
      const ny = (r + 0.5 - rows / 2) / (rows / 2);
      if (nx * nx + ny * ny > 1.0 + (rng() - 0.5) * 0.3) continue;
      if (rng() < 0.06) continue; // huecos entre hojas
      const shade = Math.min(leaves.length - 1, Math.floor(rng() * 3) + (r > rows - 3 ? 1 : 0));
      unit(ctx, leaves[shade], c, r);
    }
  }
}

function drawRock(ctx, rng, w, h, ore, shades = ['#9a9a9a', '#8b8b8b', '#7c7c7c', '#6e6e6e']) {
  const cols = w / U;
  const rows = h / U;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const nx = (c + 0.5 - cols / 2) / (cols / 2);
      const ny = (r + 0.5 - rows / 2) / (rows / 2);
      if (nx * nx + ny * ny > 1.0 + (rng() - 0.5) * 0.25) continue;
      const s = Math.floor(rng() * 3) + (r > rows * 0.6 ? 1 : 0);
      unit(ctx, shades[Math.min(3, s)], c, r);
    }
  }
  if (ore) {
    for (let i = 0; i < 5; i++) {
      const c = 2 + Math.floor(rng() * (cols - 4));
      const r = 1 + Math.floor(rng() * (rows - 3));
      unit(ctx, ore, c, r);
      if (rng() < 0.5) unit(ctx, ore, c + 1, r);
    }
  }
}

function drawSlashArc(ctx, size, arcRad) {
  const c = size / 2;
  const outer = 78;
  const inner = 52;
  for (let y = 0; y < size / U; y++) {
    for (let x = 0; x < size / U; x++) {
      const px = x * U + U / 2 - c;
      const py = y * U + U / 2 - c;
      const r = Math.hypot(px, py);
      const ang = Math.atan2(py, px);
      const taper = Math.abs(ang) / (arcRad / 2);
      if (taper > 1 || r > outer) continue;
      const innerEff = inner + (outer - inner) * 0.75 * taper * taper; // media luna
      if (r < innerEff) continue;
      const t = (r - innerEff) / (outer - innerEff);
      unit(ctx, t > 0.75 ? '#ffffff' : t > 0.4 ? '#d8f3ff' : '#9fd8ff', x, y);
    }
  }
}


/** Disco / anillo pixelado (zonas de explosión y marcas de aparición). */
function drawBlock(ctx, size, rings) {
  const c = size / 2;
  for (let y = 0; y < size / U; y++) {
    for (let x = 0; x < size / U; x++) {
      const r = Math.hypot(x * U + U / 2 - c, y * U + U / 2 - c);
      for (const [min, max, color] of rings) {
        if (r >= min && r <= max) {
          ctx.fillStyle = color;
          ctx.fillRect(x * U, y * U, U, U);
          break;
        }
      }
    }
  }
}


/** Pilar de obsidiana con un cristal del End encima (64x80, tronco colisionable en la base). */
function drawPillar(ctx, rng) {
  const dark = ['#1a0f2a', '#241438', '#120a1e'];
  for (let y = 32; y < 80; y += U) {
    for (let x = 20; x < 44; x += U) {
      ctx.fillStyle = x === 20 ? dark[2] : dark[Math.floor(rng() * 2)];
      ctx.fillRect(x, y, U, U);
    }
  }
  // cristal: rombo de bloques
  const pink = ['#ff6ad5', '#ff9aea', '#c03aa0'];
  for (let r = 0; r < 8; r++) {
    const half = r < 4 ? r : 7 - r;
    for (let c = -half - 1; c <= half; c++) {
      ctx.fillStyle = pink[Math.floor(rng() * 3)];
      ctx.fillRect(28 + c * U, 4 + r * U, U, U);
    }
  }
}

/** Fragmento de isla flotante (decoración más allá de los bordes del End). */
function drawIsland(ctx, rng) {
  const top = ['#4a3a5a', '#3a2a4a', '#5a4a6a'];
  const under = ['#241438', '#1a0f2a', '#2e1a46'];
  for (let r = 0; r < 24; r++) {
    for (let c = 0; c < 32; c++) {
      const nx = (c + 0.5 - 16) / 16;
      const ny = (r + 0.5 - 8) / 8;
      if (r < 10 && nx * nx + ny * ny <= 1) {
        ctx.fillStyle = top[Math.floor(rng() * 3)];
        ctx.fillRect(c * U, r * U, U, U);
      } else if (r >= 8) {
        const taper = (r - 8) / 16; // la parte inferior se estrecha
        if (Math.abs(nx) <= 0.9 - taper * 0.85 + (rng() - 0.5) * 0.12) {
          ctx.fillStyle = under[Math.floor(rng() * 3)];
          ctx.fillRect(c * U, r * U, U, U);
        }
      }
    }
  }
}

/* ----------------------------- API pública ----------------------------- */

export function generateTextures(scene) {
  const rng = mulberry32(20240607);

  Object.entries(SPRITES).forEach(([key, def]) => createPixelTexture(scene, key, def));
  generateOverlays(scene);

  // Efectos de combate: zona de explosión (telégrafo), onda expansiva y marca de aparición
  createCanvasTexture(scene, 'blast_zone', 128, 128, (ctx) =>
    drawBlock(ctx, 128, [[54, 60, 'rgba(255,120,80,0.85)'], [0, 54, 'rgba(230,40,30,0.32)']]));
  createCanvasTexture(scene, 'blast_ring', 128, 128, (ctx) =>
    drawBlock(ctx, 128, [[50, 60, 'rgba(255,255,255,0.95)'], [42, 50, 'rgba(255,190,90,0.6)']]));
  createCanvasTexture(scene, 'spawn_ring', 64, 64, (ctx) =>
    drawBlock(ctx, 64, [[26, 32, 'rgba(190,120,255,0.95)'], [18, 26, 'rgba(120,60,200,0.45)']]));

  createCanvasTexture(scene, 'ground', 512, 512, (ctx) => drawGround(ctx, rng));
  createCanvasTexture(scene, 'netherrack', 128, 128, (ctx) => drawNetherrack(ctx, rng));

  // Telégrafo de embestidas: franja roja que apunta a +X (se escala a su largo y ancho)
  createCanvasTexture(scene, 'telegraph_line', 64, 16, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(230,40,30,0.32)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,120,80,0.85)';
    ctx.fillRect(0, 0, w, 3);
    ctx.fillRect(0, h - 3, w, 3);
  });

  // ---------- Nether ----------
  createCanvasTexture(scene, 'ground_nether', 512, 512, (ctx) =>
    drawGround(ctx, rng, ['#6b2323', '#7a2b2b', '#5a1c1c', '#8a3636']));
  const fungi = {
    fungus_crimson: { leaves: ['#a02a2a', '#b83a3a', '#8a2020', '#6e1818'], trunk: ['#4a2a3a', '#5a3448', '#3a2030'] },
    fungus_warped: { leaves: ['#1fa89a', '#2cc4b4', '#168a7e', '#0f6e64'], trunk: ['#2a4a5a', '#345a6a', '#203a48'] },
  };
  Object.entries(fungi).forEach(([key, palette]) => createCanvasTexture(scene, key, 64, 80, (ctx) => drawTree(ctx, rng, palette)));
  const blackstone = ['#4a4a52', '#3e3e46', '#32323a', '#26262e'];
  createCanvasTexture(scene, 'rock_blackstone_a', 32, 24, (ctx) => drawRock(ctx, rng, 32, 24, null, blackstone));
  createCanvasTexture(scene, 'rock_blackstone_b', 32, 24, (ctx) => drawRock(ctx, rng, 32, 24, null, blackstone));
  [['ore_quartz', '#f0ead8'], ['ore_nether_gold', '#ffd23f'], ['ore_debris', '#a0522d']].forEach(([key, color]) =>
    createCanvasTexture(scene, key, 32, 24, (ctx) => drawRock(ctx, rng, 32, 24, color, blackstone)));
  createCanvasTexture(scene, 'nether_wart', 32, 20, (ctx) => drawPatch(ctx, rng, 32, 20, ['#7a1c1c', '#9a2a2a', '#5a1414', '#c04040']));
  createCanvasTexture(scene, 'soul_patch', 64, 48, (ctx) => drawPatch(ctx, rng, 64, 48, ['#5a4a3a', '#4a3c30', '#6a5a48']));
  createCanvasTexture(scene, 'basalt_patch', 64, 48, (ctx) => drawPatch(ctx, rng, 64, 48, ['#3a3a42', '#2e2e36', '#44444c']));
  createCanvasTexture(scene, 'lava_pool', 72, 56, (ctx) => drawPatch(ctx, rng, 72, 56, ['#e8561a', '#ff7a1a', '#ffb02a', '#c03a10']));

  // ---------- The End ----------
  createCanvasTexture(scene, 'ground_end', 512, 512, (ctx) =>
    drawGround(ctx, rng, ['#241a36', '#2b2040', '#1d142c', '#33274a']));
  createCanvasTexture(scene, 'pillar_obsidian', 64, 80, (ctx) => drawPillar(ctx, rng));
  const endstone = ['#6a5a7a', '#5a4a6a', '#4a3a5a', '#3a2a4a'];
  createCanvasTexture(scene, 'rock_end_a', 32, 24, (ctx) => drawRock(ctx, rng, 32, 24, null, endstone));
  createCanvasTexture(scene, 'rock_end_b', 32, 24, (ctx) => drawRock(ctx, rng, 32, 24, null, endstone));
  createCanvasTexture(scene, 'crystal_end', 32, 24, (ctx) => drawRock(ctx, rng, 32, 24, '#ff6ad5', ['#2a1840', '#241438', '#1a0f2a', '#120a1e']));
  createCanvasTexture(scene, 'chorus_plant', 32, 20, (ctx) => drawPatch(ctx, rng, 32, 20, ['#8a5aa8', '#a070c0', '#6a4088']));
  createCanvasTexture(scene, 'void_patch', 64, 48, (ctx) => drawPatch(ctx, rng, 64, 48, ['#0d0618', '#150a24', '#1d1030']));
  createCanvasTexture(scene, 'endstone_patch', 64, 48, (ctx) => drawPatch(ctx, rng, 64, 48, ['#5a4a6a', '#4a3a5a', '#6a5a7a']));
  createCanvasTexture(scene, 'island_chunk', 128, 96, (ctx) => drawIsland(ctx, rng));
  createCanvasTexture(scene, 'dirt_patch', 64, 48, (ctx) =>
    drawPatch(ctx, rng, 64, 48, ['#7a5230', '#6b4527', '#8a5e38']));
  createCanvasTexture(scene, 'stone_patch', 64, 48, (ctx) =>
    drawPatch(ctx, rng, 64, 48, ['#8a8a8a', '#7c7c7c', '#6e6e6e']));

  const trees = {
    tree_oak: { leaves: ['#3f8f2f', '#4aa338', '#357a28', '#2c6a22'], trunk: ['#4a3118', '#5b3d1f', '#6b4a26'] },
    tree_dark: { leaves: ['#2a5f2a', '#337033', '#235023', '#1c431c'], trunk: ['#33220f', '#40290f', '#4a3118'] },
    tree_birch: { leaves: ['#7fb83f', '#8cc84a', '#6fa536', '#5f922d'], trunk: ['#c9c4b4', '#e6e2d3', '#b3ae9c'] },
  };
  Object.entries(trees).forEach(([key, palette]) =>
    createCanvasTexture(scene, key, 64, 80, (ctx) => drawTree(ctx, rng, palette)));

  createCanvasTexture(scene, 'bush', 32, 20, (ctx) =>
    drawPatch(ctx, rng, 32, 20, ['#1f5a1c', '#2c7a2a', '#3f9a38', '#174a16']));

  createCanvasTexture(scene, 'rock_a', 32, 24, (ctx) => drawRock(ctx, rng, 32, 24, null));
  createCanvasTexture(scene, 'rock_b', 32, 24, (ctx) => drawRock(ctx, rng, 32, 24, null));
  const ores = {
    ore_coal: '#1e1e1e',
    ore_iron: '#d8af93',
    ore_gold: '#fcee4b',
    ore_redstone: '#ff2a2a',
    ore_diamond: '#4aedd9',
    ore_lapis: '#2a4fc8',
  };
  Object.entries(ores).forEach(([key, color]) =>
    createCanvasTexture(scene, key, 32, 24, (ctx) => drawRock(ctx, rng, 32, 24, color)));

  createCanvasTexture(scene, 'slash_arc', 160, 160, (ctx) =>
    drawSlashArc(ctx, 160, (SWORD.arcDeg * Math.PI) / 180));

  // Indicador de dirección del jugador (apunta a la derecha; se rota por código)
  createCanvasTexture(scene, 'dir_arrow', 10, 10, (ctx) => {
    const rows = ['0010000000', '0011000000', '0011100000', '0011110000', '0011111000', '0011110000', '0011100000', '0011000000', '0010000000', '0000000000'];
    rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === '1') { ctx.fillStyle = x <= 2 ? '#7a4a00' : '#ffd24a'; ctx.fillRect(x, y, 1, 1); }
    }));
  });
  // Cruz de curación
  createCanvasTexture(scene, 'heal_plus', 9, 9, (ctx) => {
    ctx.fillStyle = '#1f6b2a'; ctx.fillRect(2, 0, 5, 9); ctx.fillRect(0, 2, 9, 5);
    ctx.fillStyle = '#5dff7a'; ctx.fillRect(3, 1, 3, 7); ctx.fillRect(1, 3, 7, 3);
  });

  [['px_white', '#ffffff'], ['px_green', '#6aa84f'], ['px_ember', '#ff8a1f'], ['px_dirt', '#8a6a43'], ['px_xp', '#b6ff3a'], ['px_portal', '#b36cff'], ['px_smoke', '#7a7a7a'], ['px_water', '#4aa8ff']].forEach(([key, color]) =>
    createCanvasTexture(scene, key, 4, 4, (ctx) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 4, 4);
    }));
}

export function generateOverlays(scene) {
  // Viñeta roja (daño / poca vida): transparente al centro, intensa en los bordes.
  createCanvasTexture(scene, 'vignette', GAME.WIDTH, GAME.HEIGHT, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62);
    g.addColorStop(0, 'rgba(200,0,0,0)');
    g.addColorStop(1, 'rgba(200,0,0,0.9)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

export function generateAnimations(scene) {
  const anims = scene.anims;
  if (!anims.exists('player-walk')) {
    anims.create({ key: 'player-walk', frames: [{ key: 'player_0' }, { key: 'player_1' }], frameRate: 7, repeat: -1 });
  }
  // Una animación por tipo de enemigo, tomada de data/enemies.js
  for (const def of Object.values(ENEMIES)) {
    if (anims.exists(def.walkAnim)) continue;
    anims.create({ key: def.walkAnim, frames: def.frames.map((key) => ({ key })), frameRate: def.frameRate, repeat: -1 });
  }
}
