import { DEPTH } from '../config.js';
import { Settings } from '../utils/Settings.js';
import { currentQuality } from '../utils/Quality.js';
import { getViewport, onViewportResize } from '../ui/viewport.js';

/**
 * Ambiente visual de la dimensión: velo de color (iluminación), color de fondo y partículas
 * ambientales (limitadas). Se reconfigura con `apply()` al cambiar de dimensión.
 */
export default class AmbienceSystem {
  constructor(scene) {
    this.scene = scene;
    this.viewport = getViewport(scene);
    // Velo de color a pantalla completa (se tiñe y se ajusta su transparencia)
    this.overlay = scene.add
      .image(this.viewport.width / 2, this.viewport.height / 2, 'px_white')
      .setScale(this.viewport.width / 4, this.viewport.height / 4)
      .setScrollFactor(0)
      .setDepth(DEPTH.HUD - 2)
      .setAlpha(0);
    this.emitter = null;
    this.current = null;
    onViewportResize(scene, (width, height) => {
      this.viewport = { width, height };
      this.overlay.setPosition(width / 2, height / 2).setScale(width / 4, height / 4);
      this.refresh();
    });
  }

  /** Vuelve a aplicar el ambiente (tras cambiar la calidad o las partículas en Opciones). */
  refresh() {
    if (this.current) this.apply(this.current);
  }

  apply(ambient) {
    const { scene } = this;
    this.current = ambient;
    scene.cameras.main.setBackgroundColor(ambient.background);
    this.overlay.setTint(ambient.tint).setAlpha(ambient.alpha);
    if (this.emitter) {
      this.emitter.destroy();
      this.emitter = null;
    }
    const p = ambient.particles;
    const density = currentQuality().ambient;
    if (!p || !Settings.get('ambientParticles') || density <= 0) return;
    const fromBottom = p.speedY[1] < 0;
    this.emitter = scene.add
      .particles(0, 0, p.texture, {
        x: { min: 0, max: this.viewport.width },
        y: fromBottom ? this.viewport.height + 10 : { min: 0, max: this.viewport.height },
        lifespan: { min: 3000, max: 6000 },
        speedY: { min: p.speedY[0], max: p.speedY[1] },
        speedX: { min: -15, max: 15 },
        scale: { start: 1.6, end: 0 },
        alpha: { start: 0.9, end: 0 },
        frequency: p.frequency / density, // menos calidad = más separadas
        maxAliveParticles: Math.max(4, Math.round(60 * density)), // límite de partículas simultáneas
        blendMode: p.blend,
      })
      .setScrollFactor(0)
      .setDepth(DEPTH.HUD - 3);
  }
}
