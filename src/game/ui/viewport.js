import Phaser from 'phaser';
import { GAME } from '../config.js';

export function getViewport(scene) {
  return {
    width: Math.max(GAME.WIDTH, Math.ceil(scene.scale.width)),
    height: Math.max(GAME.HEIGHT, Math.ceil(scene.scale.height)),
  };
}

export function onViewportResize(scene, callback) {
  const resize = () => {
    const { width, height } = getViewport(scene);
    callback(width, height);
  };
  scene.scale.on(Phaser.Scale.Events.RESIZE, resize);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, resize);
  });
  return resize;
}
