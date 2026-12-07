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
    drawPanel(g, 530, 110, 400, 320, { fill: 0x202020, alpha: 0.96 });
    createText(this, 730, 160, 'PAUSA', 28, COLORS.yellow).setDepth(DEPTH.HUD);
    if (this.inventory) buildInventoryPanel(this, 24, 40, 484, 460, this.inventory, DEPTH.HUD + 1);

    const opts = { width: 300, height: 46 };
    [
      new PixelButton(this, 730, 230, 'Continuar', () => this.resumeGame(), opts),
      new PixelButton(this, 730, 292, 'Reiniciar', () => changeScene(this, SCENES.GAME, undefined, { alsoStop: SCENES.GAME }), opts),
      new PixelButton(this, 730, 354, 'Menú principal', () => changeScene(this, SCENES.MENU, undefined, { alsoStop: SCENES.GAME }), opts),
    ].forEach((b) => b.setDepth(DEPTH.HUD + 1));

    // Pequeño retraso para no reaccionar a la misma pulsación que abrió la pausa
    this.time.delayedCall(200, () => {
      const onKey = (event) => !event.repeat && this.resumeGame();
      this.input.keyboard.on('keydown-ESC', onKey);
      this.input.keyboard.on('keydown-P', onKey);
    });
  }

  resumeGame() {
    if (this.closing || this.transitioning) return;
    this.closing = true;
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }
}
