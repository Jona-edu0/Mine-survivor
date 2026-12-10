import Phaser from 'phaser';
import { SCENES, GAME, COLORS, DEPTH } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { buildInventoryPanel } from '../ui/InventoryPanel.js';
import { changeScene } from '../utils/SceneTransitions.js';
import { getViewport, onViewportResize } from '../ui/viewport.js';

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
    this.viewport = getViewport(this);

    this.overlay = this.add.rectangle(0, 0, this.viewport.width, this.viewport.height, 0x000000, 0.6).setOrigin(0).setDepth(DEPTH.HUD);
    this.panel = this.add.graphics().setDepth(DEPTH.HUD);
    this.title = createText(this, 730, 142, 'PAUSA', 28, COLORS.yellow).setDepth(DEPTH.HUD);

    const opts = { width: 300, height: 46 };
    this.buttons = [
      new PixelButton(this, 730, 206, 'Continuar', () => this.resumeGame(), opts),
      new PixelButton(this, 730, 266, 'Reiniciar', () => changeScene(this, SCENES.GAME, undefined, { alsoStop: SCENES.GAME }), opts),
      new PixelButton(this, 730, 326, 'Configuración', () => this.openOptions(), opts),
      new PixelButton(this, 730, 386, 'Menú principal', () => changeScene(this, SCENES.MENU, undefined, { alsoStop: SCENES.GAME }), opts),
    ];
    this.buttons.forEach((b) => b.setDepth(DEPTH.HUD + 1));
    this.layoutViewport();
    onViewportResize(this, (width, height) => this.layoutViewport(width, height));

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

  layoutViewport(width = this.viewport.width, height = this.viewport.height) {
    this.viewport = { width, height };
    const offsetY = Math.max(0, (height - GAME.HEIGHT) / 2);
    const groupX = (width - 912) / 2;
    this.overlay.setSize(width, height);
    drawPanel(this.panel.clear(), groupX + 506, 96 + offsetY, 400, 360, { fill: 0x202020, alpha: 0.96 });
    this.title.setPosition(groupX + 706, 142 + offsetY);
    this.buttons.forEach((button, i) => button.setPosition(groupX + 706, 206 + offsetY + i * 60));
    this.inventoryObjects?.forEach((object) => object.destroy());
    this.inventoryObjects = this.inventory
      ? buildInventoryPanel(this, groupX, 40 + offsetY, 484, 460, this.inventory, DEPTH.HUD + 1)
      : [];
  }
}
