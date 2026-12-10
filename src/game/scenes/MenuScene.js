import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { buildBackdrop } from '../ui/Backdrop.js';
import { Settings } from '../utils/Settings.js';
import { Music } from '../utils/Music.js';
import { formatTime } from '../utils/format.js';
import { changeScene } from '../utils/SceneTransitions.js';
import { getViewport, onViewportResize } from '../ui/viewport.js';

/**
 * Menú principal: Jugar, Cómo jugar, Opciones y Créditos. Cada opción abre su propia escena.
 * No hay "Continuar" porque el juego no tiene sistema de guardado de partidas (solo récords).
 */
export default class MenuScene extends Phaser.Scene {
  constructor() {
    super(SCENES.MENU);
  }

  create() {
    this.transitioning = false;
    this.viewport = getViewport(this);
    this.cameras.main.fadeIn(300, 0, 0, 0);
    Music.start('menu'); // música del menú (se cambia sola al empezar la partida)

    this.backdrop = buildBackdrop(this, { cloudCount: 6, cloudMaxY: 190 });
    this.buildRunners();
    const heading = this.buildTitle();

    this.mainButtons = [
      new PixelButton(this, this.viewport.width / 2, 250, 'Jugar', () => this.startGame(), { width: 300, height: 46 }),
      new PixelButton(this, this.viewport.width / 2, 306, 'Cómo jugar', () => this.open(SCENES.HOWTO), { width: 300, height: 46 }),
      new PixelButton(this, this.viewport.width / 2, 362, 'Opciones', () => this.open(SCENES.OPTIONS, { from: 'menu' }), { width: 300, height: 46 }),
      new PixelButton(this, this.viewport.width / 2, 418, 'Créditos', () => this.open(SCENES.CREDITS), { width: 300, height: 46 }),
    ];
    this.mainButtons.forEach((b) => b.setDepth(50));

    this.buildFooter();
    this.layoutViewport();
    onViewportResize(this, (width, height) => this.layoutViewport(width, height));
    this.playIntro(heading);

    this.input.keyboard.on('keydown-ENTER', () => this.startGame());
  }

  update(time, delta) {
    this.backdrop.update(delta);
    // El grupo (Steve + zombies) avanza unido y reaparece por la izquierda
    // solo cuando TODOS han salido de la pantalla, sin saltos visibles.
    let rearmost = Infinity;
    for (const r of this.runners) {
      r.x += 130 * delta * 0.001;
      if (r.x < rearmost) rearmost = r.x;
    }
    if (rearmost > this.viewport.width + 120) {
      for (const r of this.runners) r.x -= this.viewport.width + 900;
    }
  }

  /* ----------------------------- Navegación ----------------------------- */

  /** La primera vez se ofrece el tutorial (se puede saltar); después se entra directo a jugar. */
  startGame() {
    if (this.transitioning) return;
    if (!Settings.get('tutorialSeen')) {
      changeScene(this, SCENES.HOWTO, { first: true });
      return;
    }
    changeScene(this, SCENES.GAME);
  }

  open(scene, data) {
    changeScene(this, scene, data);
  }

  /* ----------------------------- Elementos ----------------------------- */

  /** Steve huyendo de la horda, en la parte baja. */
  buildRunners() {
    this.runners = [];
    const { width, height } = this.viewport;
    const steve = this.add.sprite(width * 0.55, height - 40, 'player_idle').setScale(2).setDepth(6);
    steve.play('player-walk');
    this.runners.push(steve);
    [-140, -250, -380].forEach((dx, i) => {
      const z = this.add.sprite(width * 0.55 + dx, height - 40 + (i % 2) * 10, 'zombie_0').setScale(2).setDepth(6);
      z.play({ key: 'zombie-walk', startFrame: i % 2 });
      this.runners.push(z);
    });
  }

  buildTitle() {
    const { width, height } = this.viewport;
    const offsetY = Math.max(0, (height - GAME.HEIGHT) / 2);
    const title = createText(this, width / 2, offsetY + 84, 'MINECRAFT', 56, '#d0d0d0', { stroke: '#1a1a1a', strokeThickness: 10 });
    const sub = createText(this, width / 2, offsetY + 146, 'SURVIVORS', 40, '#ff7a2f', { stroke: '#3a1500', strokeThickness: 8 });
    const splash = createText(this, width / 2 + 250, offsetY + 138, '¡Sobrevive a la horda!', 14, COLORS.yellow).setRotation(-0.22);
    [title, sub, splash].forEach((t) => t.setDepth(51));
    return { title, sub, splash };
  }

  buildFooter() {
    this.versionText = createText(this, 0, 0, `v${GAME.VERSION}`, 10, COLORS.gray).setOrigin(1, 0.5).setDepth(50);
    this.controlsText = createText(this, 12, 0, 'WASD / Flechas: mover  ·  ESC: pausa', 10, COLORS.gray).setOrigin(0, 0.5).setDepth(50);

    // Récords (se guardan en este navegador)
    const best = Settings.get('bestTimeMs');
    const win = Settings.get('bestWinMs');
    const parts = [];
    if (best > 0) parts.push(`Mejor tiempo ${formatTime(best)}`);
    if (win > 0) parts.push(`Victoria en ${formatTime(win)}`);
    this.recordText = parts.length ? createText(this, 0, 0, parts.join('  ·  '), 10, COLORS.gold).setDepth(50) : null;
  }

  layoutViewport(width = this.viewport.width, height = this.viewport.height) {
    const previousWidth = this.viewport.width;
    this.viewport = { width, height };
    const offsetY = Math.max(0, (height - GAME.HEIGHT) / 2);
    if (this.heading) {
      this.heading.title.setPosition(width / 2, offsetY + 84);
      this.heading.sub.setPosition(width / 2, offsetY + 146);
      this.heading.splash.setPosition(width / 2 + 250, offsetY + 138);
    }
    this.mainButtons?.forEach((button, i) => button.setPosition(width / 2, offsetY + 250 + i * 56));
    this.runners?.forEach((runner, i) => {
      runner.x += (width - previousWidth) * 0.55;
      runner.y = height - 40 + (i % 2) * 10;
    });
    this.versionText?.setPosition(width - 12, height - 14);
    this.controlsText?.setY(height - 14);
    this.recordText?.setPosition(width / 2, height - 82);
    if (this.heading) {
      this.tweens.killTweensOf([this.heading.title, this.heading.sub, this.heading.splash, ...this.mainButtons]);
      [this.heading.title, this.heading.sub, this.heading.splash, ...this.mainButtons].forEach((object) => object.setAlpha(1).setScale(1));
    }
  }

  /** Entrada: el título cae con rebote, los botones entran escalonados y luego todo flota. */
  playIntro({ title, sub, splash }) {
    this.heading = { title, sub, splash };
    const targets = [title, sub];
    const baseY = targets.map((t) => t.y);
    targets.forEach((t) => {
      t.y -= 90;
      t.setAlpha(0);
    });
    this.tweens.add({
      targets,
      y: (target, key, value, index) => baseY[index],
      alpha: 1,
      duration: 700,
      ease: 'Bounce.out',
      onComplete: () => this.tweens.add({ targets, y: '+=6', duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' }),
    });
    this.tweens.add({ targets: splash, scale: 1.12, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.mainButtons.forEach((b, i) => {
      const x = b.x;
      b.setAlpha(0);
      b.x = x + (i % 2 ? 60 : -60);
      this.tweens.add({ targets: b, alpha: 1, x, duration: 380, delay: 350 + i * 110, ease: 'Sine.out' });
    });
  }
}
