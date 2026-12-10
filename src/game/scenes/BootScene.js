import Phaser from 'phaser';
import { SCENES, FONT } from '../config.js';
import { generateTextures, generateAnimations } from '../utils/TextureFactory.js';
import { Sfx } from '../utils/Sfx.js';
import { Music } from '../utils/Music.js';
import { getViewport, onViewportResize } from '../ui/viewport.js';

/**
 * Prepara los recursos. Hoy todo se genera por código; cuando existan PNGs/audio
 * en public/assets, se cargan en preload() y el resto del juego no cambia.
 */
export default class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create() {
    const loading = this.add
      .text(0, 0, 'Cargando...', { fontFamily: FONT, fontSize: '16px', color: '#ffffff' })
      .setOrigin(0.5);
    const center = () => {
      const { width, height } = getViewport(this);
      loading.setPosition(width / 2, height / 2);
    };
    center();
    onViewportResize(this, center);

    generateTextures(this);
    generateAnimations(this);
    Sfx.init(this.sound);
    Music.init(this.sound);
    this.scene.start(SCENES.MENU);
  }
}
