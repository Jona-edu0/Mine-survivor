import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { buildBackdrop } from '../ui/Backdrop.js';
import { Settings } from '../utils/Settings.js';
import { Music } from '../utils/Music.js';
import { formatTime } from '../utils/format.js';
import { changeScene } from '../utils/SceneTransitions.js';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;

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
    this.cameras.main.fadeIn(300, 0, 0, 0);
    Music.start('menu'); // música del menú (se cambia sola al empezar la partida)

    this.backdrop = buildBackdrop(this, { cloudCount: 6, cloudMaxY: 190 });
    this.buildRunners();
    const heading = this.buildTitle();

    this.mainButtons = [
      new PixelButton(this, W / 2, 250, 'Jugar', () => this.startGame(), { width: 300, height: 46 }),
      new PixelButton(this, W / 2, 306, 'Cómo jugar', () => this.open(SCENES.HOWTO), { width: 300, height: 46 }),
      new PixelButton(this, W / 2, 362, 'Opciones', () => this.open(SCENES.OPTIONS, { from: 'menu' }), { width: 300, height: 46 }),
      new PixelButton(this, W / 2, 418, 'Créditos', () => this.open(SCENES.CREDITS), { width: 300, height: 46 }),
    ];
    this.mainButtons.forEach((b) => b.setDepth(50));

    this.buildFooter();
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
    if (rearmost > W + 120) {
      for (const r of this.runners) r.x -= W + 900;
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
    const steve = this.add.sprite(W * 0.55, 500, 'player_idle').setScale(2).setDepth(6);
    steve.play('player-walk');
    this.runners.push(steve);
    [-140, -250, -380].forEach((dx, i) => {
      const z = this.add.sprite(W * 0.55 + dx, 500 + (i % 2) * 10, 'zombie_0').setScale(2).setDepth(6);
      z.play({ key: 'zombie-walk', startFrame: i % 2 });
      this.runners.push(z);
    });
  }

  buildTitle() {
    const title = createText(this, W / 2, 84, 'MINECRAFT', 56, '#d0d0d0', { stroke: '#1a1a1a', strokeThickness: 10 });
    const sub = createText(this, W / 2, 146, 'SURVIVORS', 40, '#ff7a2f', { stroke: '#3a1500', strokeThickness: 8 });
    const splash = createText(this, W / 2 + 250, 138, '¡Sobrevive a la horda!', 14, COLORS.yellow).setRotation(-0.22);
    [title, sub, splash].forEach((t) => t.setDepth(51));
    return { title, sub, splash };
  }

  buildFooter() {
    createText(this, W - 12, H - 14, `v${GAME.VERSION}`, 10, COLORS.gray).setOrigin(1, 0.5).setDepth(50);
    createText(this, 12, H - 14, 'WASD / Flechas: mover  ·  ESC: pausa', 10, COLORS.gray).setOrigin(0, 0.5).setDepth(50);

    // Récords (se guardan en este navegador)
    const best = Settings.get('bestTimeMs');
    const win = Settings.get('bestWinMs');
    const parts = [];
    if (best > 0) parts.push(`Mejor tiempo ${formatTime(best)}`);
    if (win > 0) parts.push(`Victoria en ${formatTime(win)}`);
    if (parts.length) createText(this, W / 2, 458, parts.join('  ·  '), 10, COLORS.gold).setDepth(50);
  }

  /** Entrada: el título cae con rebote, los botones entran escalonados y luego todo flota. */
  playIntro({ title, sub, splash }) {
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
