/**
 * Cambia de escena con un fundido. Evita dobles clics con `scene.transitioning`
 * (cada escena lo reinicia a false en su create()).
 */
export function changeScene(scene, key, data, { alsoStop = null, duration = 250 } = {}) {
  if (scene.transitioning) return;
  scene.transitioning = true;
  const cam = scene.cameras.main;
  cam.once('camerafadeoutcomplete', () => {
    if (alsoStop) scene.scene.stop(alsoStop);
    scene.scene.start(key, data);
  });
  cam.fadeOut(duration, 0, 0, 0);
}
