import Phaser from 'phaser';
import { getViewport, onViewportResize } from './viewport.js';

/**
 * Fondo animado de las pantallas de menú (suelo que se desplaza, cielo del atardecer, nubes,
 * árboles y brasas). Lo comparten Menú, Créditos, Opciones y Cómo jugar.
 * Devuelve { ground, clouds, update(delta) }; la escena llama a update() desde su update().
 */
export function buildBackdrop(scene, { cloudCount = 6, cloudMaxY = 190, emberFrequency = 90 } = {}) {
  const { width: initialWidth, height: initialHeight } = getViewport(scene);
  const ground = scene.add.tileSprite(0, 0, initialWidth, initialHeight, 'ground').setOrigin(0).setDepth(0);

  const sky = scene.add.graphics().setDepth(1);
  const drawSky = (width, height) => {
    sky.clear();
    for (let i = 0; i < 9; i++) {
      sky.fillStyle(0x2b0a24, 0.78 * (1 - i / 9));
      sky.fillRect(0, i * (height / 9), width, height / 9 + 1);
    }
  };
  drawSky(initialWidth, initialHeight);
  const clouds = [];
  for (let i = 0; i < cloudCount; i++) {
    const cloud = scene.add.image(Phaser.Math.Between(0, initialWidth), Phaser.Math.Between(20, cloudMaxY), 'cloud').setAlpha(0.65).setDepth(2);
    cloud.speed = Phaser.Math.Between(8, 22);
    clouds.push(cloud);
  }

  const trees = [
    scene.add.image(40, initialHeight + 30, 'tree_oak').setOrigin(0.5, 1).setScale(2.5).setDepth(5),
    scene.add.image(initialWidth - 40, initialHeight + 30, 'tree_dark').setOrigin(0.5, 1).setScale(2.5).setDepth(5),
  ];

  let emberEmitter;
  const createEmbers = (width, height) => {
    emberEmitter?.destroy();
    emberEmitter = scene.add.particles(0, 0, 'px_ember', {
      x: { min: 0, max: width },
      y: height + 10,
      lifespan: { min: 3000, max: 6000 },
      speedY: { min: -70, max: -25 },
      speedX: { min: -15, max: 15 },
      scale: { start: 1.6, end: 0 },
      alpha: { start: 1, end: 0 },
      frequency: emberFrequency,
      maxAliveParticles: 50,
      blendMode: 'ADD',
    }).setDepth(7);
  };

  let width = initialWidth;
  let height = initialHeight;
  const resize = (nextWidth, nextHeight) => {
    const ratio = nextWidth / width;
    width = nextWidth;
    height = nextHeight;
    ground.setSize(width, height);
    drawSky(width, height);
    clouds.forEach((cloud) => { cloud.x *= ratio; });
    trees[0].setPosition(40, height + 30);
    trees[1].setPosition(width - 40, height + 30);
    createEmbers(width, height);
  };

  createEmbers(width, height);
  onViewportResize(scene, resize);

  return {
    ground,
    clouds,
    resize,
    update(delta) {
      ground.tilePositionX += delta * 0.03;
      ground.tilePositionY += delta * 0.012;
      for (const c of clouds) {
        c.x += c.speed * delta * 0.001;
        if (c.x > width + 120) c.x = -120;
      }
    },
  };
}
