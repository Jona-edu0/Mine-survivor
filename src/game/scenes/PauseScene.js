import Phaser from 'phaser';
import { SCENES, GAME, COLORS, DEPTH } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { buildInventoryPanel } from '../ui/InventoryPanel.js';
import { changeScene } from '../utils/SceneTransitions.js';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;

/**
 * Se lanza ENCIMA de GameScene (que queda pausada). Es una escena aparte
 * porque una escena pausada no recibe input.
 */
export default class PauseScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PAUSE);
  }

  init(data) {
    this.inventory = data?.inventory ?? null;
  }

  create() {
    this.transitioning = false;
    this.closing = false;

    this.add.rectangle(0, 0, W, H, 0x000000, 0.6).setOrigin(0).setDepth(DEPTH.HUD);
    const g = this.add.graphics().setDepth(DEPTH.HUD);
    drawPanel(g, 530, 96, 400, 360, { fill: 0x202020, alpha: 0.96 });
    createText(this, 730, 142, 'PAUSA', 28, COLORS.yellow).setDepth(DEPTH.HUD);
    if (this.inventory) buildInventoryPanel(this, 24, 40, 484, 460, this.inventory, DEPTH.HUD + 1);

    const opts = { width: 300, height: 46 };
    [
      new PixelButton(this, 730, 206, 'Continuar', () => this.resumeGame(), opts),
      new PixelButton(this, 730, 266, 'Reiniciar', () => changeScene(this, SCENES.GAME, undefined, { alsoStop: SCENES.GAME }), opts),
      new PixelButton(this, 730, 326, 'Configuración', () => this.openOptions(), opts),
      new PixelButton(this, 730, 386, 'Menú principal', () => changeScene(this, SCENES.MENU, undefined, { alsoStop: SCENES.GAME }), opts),
    ].forEach((b) => b.setDepth(DEPTH.HUD + 1));

    // Al volver de Opciones se ignoran las teclas un instante (el mismo ESC que cierra Opciones no debe reanudar la partida)
    this.optionsOpen = false;
    this.keyGuardUntil = 0;
    this.events.on(Phaser.Scenes.Events.RESUME, () => {
      this.optionsOpen = false;
      this.keyGuardUntil = performance.now() + 300;
    });

    // Pequeño retraso para no reaccionar a la misma pulsación que abrió la pausa
    this.time.delayedCall(200, () => {
      const onKey = (event) => !event.repeat && !this.optionsOpen && performance.now() >= this.keyGuardUntil && this.resumeGame();
      this.input.keyboard.on('keydown-ESC', onKey);
      this.input.keyboard.on('keydown-P', onKey);
    });
  }

  /** Abre Opciones encima: la pausa queda en espera (una escena pausada no recibe clics). */
  openOptions() {
    if (this.optionsOpen || this.closing || this.transitioning) return;
    this.optionsOpen = true;
    this.scene.launch(SCENES.OPTIONS, { from: 'pause' });
    this.scene.pause();
  }

  resumeGame() {
    if (this.closing || this.transitioning) return;
    this.closing = true;
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }
}
