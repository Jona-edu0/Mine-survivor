import Phaser from 'phaser';
import { registerSW } from 'virtual:pwa-register';
import './styles/style.css';
import { buildPhaserConfig } from './game/phaserConfig.js';
import BootScene from './game/scenes/BootScene.js';
import MenuScene from './game/scenes/MenuScene.js';
import GameScene from './game/scenes/GameScene.js';
import PauseScene from './game/scenes/PauseScene.js';
import GameOverScene from './game/scenes/GameOverScene.js';
import LevelUpScene from './game/scenes/LevelUpScene.js';
import VictoryScene from './game/scenes/VictoryScene.js';
import CreditsScene from './game/scenes/CreditsScene.js';
import OptionsScene from './game/scenes/OptionsScene.js';
import HowToScene from './game/scenes/HowToScene.js';
import { Sfx } from './game/utils/Sfx.js';
import { Music } from './game/utils/Music.js';

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    document.getElementById('pwa-update').hidden = false;
  },
  onRegisterError(error) {
    console.error('No se pudo registrar la aplicación sin conexión.', error);
  },
});
document.getElementById('pwa-update-button').addEventListener('click', () => updateSW(true));

// Muestra los errores en pantalla (además de la consola) para facilitar el diagnóstico.
function showError(message, stack) {
  let box = document.getElementById('error-overlay');
  if (!box) {
    box = document.createElement('pre');
    box.id = 'error-overlay';
    box.style.cssText =
      'position:fixed;left:0;right:0;bottom:0;max-height:45vh;overflow:auto;margin:0;padding:12px;' +
      'background:rgba(120,0,0,.92);color:#fff;font:12px/1.4 Consolas,monospace;white-space:pre-wrap;z-index:9999;';
    document.body.appendChild(box);
  }
  box.textContent += `${message}\n${stack ? String(stack).split('\n').slice(0, 6).join('\n') : ''}\n\n`;
}
window.addEventListener('error', (e) => showError(e.message, e.error && e.error.stack));
window.addEventListener('unhandledrejection', (e) => showError(String(e.reason), e.reason && e.reason.stack));

// Los navegadores bloquean el audio hasta el primer gesto: cada clic, toque o tecla lo reanuda si hace falta.
for (const type of ['pointerdown', 'touchend', 'keydown']) {
  window.addEventListener(type, () => {
    Sfx.unlock();
    Music.unlock();
  }, { passive: true });
}

const scenes = [BootScene, MenuScene, GameScene, PauseScene, LevelUpScene, GameOverScene, VictoryScene, CreditsScene, OptionsScene, HowToScene];

// Espera (máx. 1.5 s) a la fuente pixel para que el primer texto no salga con otra tipografía.
const fontReady = document.fonts
  ? document.fonts.load('16px "Press Start 2P"').catch(() => {})
  : Promise.resolve();
const timeout = new Promise((resolve) => setTimeout(resolve, 1500));

Promise.race([fontReady, timeout]).then(() => {
  window.game = new Phaser.Game(buildPhaserConfig(scenes));
});
