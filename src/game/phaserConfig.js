import Phaser from 'phaser';
import { GAME } from './config.js';

/** Configuración de Phaser (separada de config.js para mantener éste libre de dependencias). */
export function buildPhaserConfig(scenes, parent = 'game-container') {
  const debug = new URLSearchParams(window.location.search).has('debug'); // ?debug muestra hitboxes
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
      // FIT preserves the whole playfield across viewport sizes without cropping.
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: { gravity: { x: 0, y: 0 }, debug },
    },
    scene: scenes,
  };
}
