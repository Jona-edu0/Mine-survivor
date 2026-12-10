/**
 * Dimensiones (solo datos): mapa, enemigos, ambiente, música y transición de cada una.
 * Para añadir una dimensión: una entrada aquí, sus texturas en utils/TextureFactory.js
 * y su posición en DIMENSION_ORDER. El sistema de dimensiones no conoce a los jefes:
 * solo guarda el id del jefe (`boss`) que usa BossSystem.
 */
import { WORLD } from '../config.js';
import { SPAWN_TABLE } from './waves.js';
import { BOSS_INTERVAL_MS } from './bosses.js';

export const DIMENSION_ORDER = ['overworld', 'nether', 'end'];

export const DIMENSIONS = {
  overworld: {
    id: 'overworld',
    name: 'Overworld',
    boss: 'warden',
    bossAfterMs: BOSS_INTERVAL_MS,
    world: { ...WORLD, groundTexture: 'ground', hazardRadius: 0 },
    spawnTable: SPAWN_TABLE,
    // Luz cálida de día y hojas que flotan despacio (pocas: es el ambiente más tranquilo)
    ambient: {
      background: '#4a7f2e', tint: 0xfff1b0, alpha: 0.07,
      particles: { texture: 'px_green', speedY: [-8, 22], blend: 'NORMAL', frequency: 420 },
    },
    music: 'overworld',
    transition: null,
  },

  nether: {
    id: 'nether',
    name: 'Nether',
    boss: 'wither',
    bossAfterMs: BOSS_INTERVAL_MS,
    world: {
      ...WORLD,
      groundTexture: 'ground_nether',
      art: {
        trees: ['fungus_crimson', 'fungus_crimson', 'fungus_warped'],
        rocks: ['rock_blackstone_a', 'rock_blackstone_b'],
        ores: ['ore_quartz', 'ore_nether_gold', 'ore_debris'],
        bushes: ['nether_wart'],
        flowers: ['ember_flower'],
        dirt: ['soul_patch'],
        stone: ['basalt_patch'],
        lava: ['lava_pool'],
      },
      counts: { groves: 12, trees: 120, rocks: 60, ores: 30, bushes: 80, flowers: 200, dirt: 20, stone: 16, lava: 16 },
      spacing: { ...WORLD.spacing, lava: 170 },
      hazardRadius: 34,
    },
    spawnTable: [
      { fromWave: 1, weights: { piglin: 1 } },
      { fromWave: 2, weights: { piglin: 4, magma_cube: 2 } },
      { fromWave: 3, weights: { piglin: 4, magma_cube: 2, blaze: 2 } },
      { fromWave: 5, weights: { piglin: 4, magma_cube: 2, blaze: 2, ghast: 1 } },
      { fromWave: 8, weights: { piglin: 3, magma_cube: 3, blaze: 3, ghast: 2 } },
    ],
    ambient: {
      background: '#2a0808', tint: 0xff3a1a, alpha: 0.16,
      particles: { texture: 'px_ember', speedY: [-70, -25], blend: 'ADD', frequency: 140 },
    },
    music: 'nether',
    transition: { color: 0x5a0a00, portal: 0xff7a2a, message: 'Entrando al Nether' },
  },

  end: {
    id: 'end',
    name: 'The End',
    boss: 'ender_dragon',
    bossAfterMs: BOSS_INTERVAL_MS,
    world: {
      ...WORLD,
      width: 2400,
      height: 2400,
      groundTexture: 'ground_end',
      void: true, // el mapa es una isla rodeada de vacío (se ve más allá de sus bordes)
      padding: 420,
      art: {
        trees: ['pillar_obsidian', 'pillar_obsidian'],
        rocks: ['rock_end_a', 'rock_end_b'],
        ores: ['crystal_end'],
        bushes: ['chorus_plant'],
        flowers: ['end_rod'],
        dirt: ['void_patch'],
        stone: ['endstone_patch'],
        lava: [],
      },
      counts: { groves: 8, trees: 46, rocks: 40, ores: 30, bushes: 60, flowers: 120, dirt: 14, stone: 14, lava: 0 },
      hazardRadius: 0,
    },
    spawnTable: [
      { fromWave: 1, weights: { enderman: 1 } },
      { fromWave: 2, weights: { enderman: 4, shulker: 1 } },
      { fromWave: 4, weights: { enderman: 3, shulker: 2 } },
      { fromWave: 7, weights: { enderman: 3, shulker: 3 } },
    ],
    ambient: {
      background: '#05020b', tint: 0x7a2cff, alpha: 0.14,
      particles: { texture: 'px_portal', speedY: [-30, 30], blend: 'ADD', frequency: 160 },
    },
    music: 'end',
    transition: { color: 0x1a0033, portal: 0xb36cff, message: 'Entrando al End' },
  },
};
