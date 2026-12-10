import Phaser from 'phaser';
import { GAME } from './config.js';

/** Configuración de Phaser (separada de config.js para mantener éste libre de dependencias). */
export function buildPhaserConfig(scenes, parent = 'game-container') {
  const debug = new URLSearchParams(window.location.search).has('debug'); // ?debug muestra hitboxes
  const isTouchDevice = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  return {
    type: Phaser.AUTO,
    parent,
    width: GAME.WIDTH,
    height: GAME.HEIGHT,
    backgroundColor: '#1a1a1a',
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    disableContextMenu: true,
    scale: {
      // FIT keeps the full playfield visible on touchscreens with wide landscape ratios.
      mode: isTouchDevice ? Phaser.Scale.FIT : Phaser.Scale.ENVELOP,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: { gravity: { x: 0, y: 0 }, debug },
    },
    scene: scenes,
  };
}
