import Phaser from 'phaser';
import { GAME } from '../config.js';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;

/**
 * Fondo animado de las pantallas de menú (suelo que se desplaza, cielo del atardecer, nubes,
 * árboles y brasas). Lo comparten Menú, Créditos, Opciones y Cómo jugar.
 * Devuelve { ground, clouds, update(delta) }; la escena llama a update() desde su update().
 */
export function buildBackdrop(scene, { cloudCount = 6, cloudMaxY = 190, emberFrequency = 90 } = {}) {
  const ground = scene.add.tileSprite(0, 0, W, H, 'ground').setOrigin(0).setDepth(0);

  // Cielo del atardecer (bandas, estilo pixel art)
  const sky = scene.add.graphics().setDepth(1);
  const bands = 9;
  for (let i = 0; i < bands; i++) {
    sky.fillStyle(0x2b0a24, 0.78 * (1 - i / bands));
    sky.fillRect(0, i * (H / bands), W, H / bands + 1);
  }

  const clouds = [];
  for (let i = 0; i < cloudCount; i++) {
    const cloud = scene.add.image(Phaser.Math.Between(0, W), Phaser.Math.Between(20, cloudMaxY), 'cloud').setAlpha(0.65).setDepth(2);
    cloud.speed = Phaser.Math.Between(8, 22);
    clouds.push(cloud);
  }

  // Árboles de primer plano enmarcando la pantalla
  scene.add.image(40, H + 30, 'tree_oak').setOrigin(0.5, 1).setScale(2.5).setDepth(5);
  scene.add.image(W - 40, H + 30, 'tree_dark').setOrigin(0.5, 1).setScale(2.5).setDepth(5);

  // Brasas (la cantidad máxima la limita la calidad gráfica elegida en Opciones)
  scene.add
    .particles(0, 0, 'px_ember', {
      x: { min: 0, max: W },
      y: H + 10,
      lifespan: { min: 3000, max: 6000 },
      speedY: { min: -70, max: -25 },
      speedX: { min: -15, max: 15 },
      scale: { start: 1.6, end: 0 },
      alpha: { start: 1, end: 0 },
      frequency: emberFrequency,
      maxAliveParticles: 50,
      blendMode: 'ADD',
    })
    .setDepth(7);

  return {
    ground,
    clouds,
    update(delta) {
      ground.tilePositionX += delta * 0.03;
      ground.tilePositionY += delta * 0.012;
      for (const c of clouds) {
        c.x += c.speed * delta * 0.001;
        if (c.x > W + 120) c.x = -120;
      }
    },
  };
}
