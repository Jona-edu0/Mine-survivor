import { DEPTH } from '../config.js';
import { joystickVector } from '../utils/controls.js';
import { getViewport, onViewportResize } from './viewport.js';

const RADIUS = 60;

/**
 * Palanca virtual para pantallas táctiles: se arrastra con un dedo en la mitad izquierda de la
 * pantalla (debajo del HUD) y escribe un vector -1..1 en `vector` (player.touchInput).
 * Los botones del juego siguen funcionando con otros dedos (se añade un puntero extra).
 */
export default class TouchControls {
  static isSupported(scene) {
    return !!scene.sys.game.device.input.touch;
  }

  constructor(scene, vector) {
    this.scene = scene;
    this.vector = vector;
    this.viewport = getViewport(scene);
    this.rest = { x: 120, y: this.viewport.height - 180 };
    this.pointer = null;
    this.origin = { ...this.rest };

    scene.input.addPointer(1);
    this.base = scene.add.circle(this.rest.x, this.rest.y, RADIUS, 0xffffff, 0.35).setStrokeStyle(3, 0xffffff, 0.55).setScrollFactor(0).setDepth(DEPTH.HUD - 1);
    this.knob = scene.add.circle(this.rest.x, this.rest.y, 26, 0xffffff, 0.5).setScrollFactor(0).setDepth(DEPTH.HUD - 1);
    onViewportResize(scene, (width, height) => this.resize(width, height));

    this.onDown = (p) => {
      if (this.pointer || p.x > this.viewport.width * 0.62 || p.y < 100) return;
      this.pointer = p;
      this.origin = { x: p.x, y: p.y };
      this.base.setPosition(p.x, p.y).setAlpha(1);
      this.move(p);
    };
    this.onMove = (p) => p === this.pointer && this.move(p);
    this.onUp = (p) => p === this.pointer && this.reset();
    scene.input.on('pointerdown', this.onDown);
    scene.input.on('pointermove', this.onMove);
    scene.input.on('pointerup', this.onUp);
    scene.events.once('shutdown', () => this.destroy());
  }

  move(p) {
    const v = joystickVector(p.x - this.origin.x, p.y - this.origin.y, RADIUS);
    this.vector.x = v.x;
    this.vector.y = v.y;
    const kx = Math.max(-RADIUS, Math.min(RADIUS, p.x - this.origin.x));
    const ky = Math.max(-RADIUS, Math.min(RADIUS, p.y - this.origin.y));
    this.knob.setPosition(this.origin.x + kx, this.origin.y + ky);
  }

  /** Suelta la palanca (también se llama al reanudar tras una pausa, por si se perdió el "pointerup"). */
  reset() {
    this.pointer = null;
    this.vector.x = 0;
    this.vector.y = 0;
    this.origin = { ...this.rest };
    this.base.setPosition(this.rest.x, this.rest.y).setAlpha(0.35);
    this.knob.setPosition(this.rest.x, this.rest.y);
  }

  resize(width, height) {
    this.viewport = { width, height };
    this.rest = { x: 120, y: height - 180 };
    this.reset();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    const { input } = this.scene;
    input.off('pointerdown', this.onDown);
    input.off('pointermove', this.onMove);
    input.off('pointerup', this.onUp);
    this.reset();
    this.base.destroy();
    this.knob.destroy();
  }
}
