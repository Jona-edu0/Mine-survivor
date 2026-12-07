import Phaser from 'phaser';
import { SCENES, GAME, COLORS, DEPTH } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { Settings } from '../utils/Settings.js';
import { changeScene } from '../utils/SceneTransitions.js';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;

const HELP_TEXT = [
  'OBJETIVO',
  'Sobrevive el mayor tiempo posible y derrota a los zombies que te rodean.',
  '',
  'CONTROLES',
  'WASD o Flechas ... Moverte',
  'Joystick táctil ... Moverte en teléfono',
  'ESC, P o II ....... Pausa',
  '',
  'COMBATE',
  'Tu espada ataca sola al enemigo más cercano. Sigue moviéndote para esquivar.',
  '',
  'PELIGROS',
  'Los zombies te dañan al tocarte. Tras un golpe tienes un instante de invulnerabilidad.',
].join('\n');

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super(SCENES.MENU);
  }

  create() {
    this.transitioning = false;
    this.modalOpen = false;
    this.cameras.main.fadeIn(300, 0, 0, 0);

    this.buildBackground();
    this.buildTitle();

    this.mainButtons = [
      new PixelButton(this, W / 2, 270, 'Jugar', () => this.startGame(), { width: 300, height: 48 }),
      new PixelButton(this, W / 2, 332, 'Cómo jugar', () => this.openModal(this.helpPanel), { width: 300, height: 48 }),
      new PixelButton(this, W / 2, 394, 'Opciones', () => this.openModal(this.optionsPanel), { width: 300, height: 48 }),
      new PixelButton(this, W / 2, 456, 'Créditos', () => this.openCredits(), { width: 300, height: 48 }),
    ];
    this.mainButtons.forEach((b) => b.setDepth(50));

    createText(this, W - 12, H - 14, `v${GAME.VERSION}`, 10, COLORS.gray).setOrigin(1, 0.5).setDepth(50);
    const touch = this.sys.game.device.input.touch
      || navigator.maxTouchPoints > 0
      || window.matchMedia('(pointer: coarse)').matches;
    const controls = touch ? 'Joystick táctil: mover  ·  II: pausa' : 'WASD / Flechas: mover  ·  ESC: pausa';
    createText(this, 12, H - 14, controls, 10, COLORS.gray).setOrigin(0, 0.5).setDepth(50);

    this.helpPanel = this.buildHelpPanel();
    this.optionsPanel = this.buildOptionsPanel();

    this.input.keyboard.on('keydown-ENTER', () => !this.modalOpen && this.startGame());
    this.input.keyboard.on('keydown-ESC', () => this.modalOpen && this.closeModal());
  }

  update(time, delta) {
    this.ground.tilePositionX += delta * 0.03;
    this.ground.tilePositionY += delta * 0.012;

    for (const c of this.clouds) {
      c.x += c.speed * delta * 0.001;
      if (c.x > W + 120) c.x = -120;
    }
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

  /* ----------------------------- Fondo ----------------------------- */

  buildBackground() {
    this.ground = this.add.tileSprite(0, 0, W, H, 'ground').setOrigin(0).setDepth(0);

    // Cielo del atardecer (bandas, estilo pixel art)
    const sky = this.add.graphics().setDepth(1);
    const bands = 9;
    for (let i = 0; i < bands; i++) {
      sky.fillStyle(0x2b0a24, 0.78 * (1 - i / bands));
      sky.fillRect(0, i * (H / bands), W, H / bands + 1);
    }

    this.clouds = [];
    for (let i = 0; i < 6; i++) {
      const cloud = this.add
        .image(Phaser.Math.Between(0, W), Phaser.Math.Between(20, 190), 'cloud')
        .setAlpha(0.7)
        .setDepth(2);
      cloud.speed = Phaser.Math.Between(8, 22);
      this.clouds.push(cloud);
    }

    // Árboles de primer plano enmarcando la pantalla
    this.add.image(40, H + 30, 'tree_oak').setOrigin(0.5, 1).setScale(2.5).setDepth(5);
    this.add.image(W - 40, H + 30, 'tree_dark').setOrigin(0.5, 1).setScale(2.5).setDepth(5);

    // Steve huyendo de la horda
    this.runners = [];
    const steve = this.add.sprite(W * 0.55, 470, 'player_idle').setScale(2).setDepth(6);
    steve.play('player-walk');
    this.runners.push(steve);
    [-140, -250, -380].forEach((dx, i) => {
      const z = this.add.sprite(W * 0.55 + dx, 470 + (i % 2) * 14, 'zombie_0').setScale(2).setDepth(6);
      z.play({ key: 'zombie-walk', startFrame: i % 2 });
      this.runners.push(z);
    });

    // Brasas del Nether
    this.add
      .particles(0, 0, 'px_ember', {
        x: { min: 0, max: W },
        y: H + 10,
        lifespan: { min: 3000, max: 6000 },
        speedY: { min: -70, max: -25 },
        speedX: { min: -15, max: 15 },
        scale: { start: 1.6, end: 0 },
        alpha: { start: 1, end: 0 },
        frequency: 90,
        blendMode: 'ADD',
      })
      .setDepth(7);
  }

  buildTitle() {
    const title = createText(this, W / 2, 96, 'MINECRAFT', 56, '#d0d0d0', { stroke: '#1a1a1a', strokeThickness: 10 });
    const sub = createText(this, W / 2, 158, 'SURVIVORS', 40, '#ff7a2f', { stroke: '#3a1500', strokeThickness: 8 });
    [title, sub].forEach((t) => t.setDepth(50));
    this.tweens.add({ targets: [title, sub], y: '+=6', duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    const splash = createText(this, W / 2 + 250, 150, '¡Sobrevive a la horda!', 14, COLORS.yellow)
      .setRotation(-0.22)
      .setDepth(51);
    this.tweens.add({ targets: splash, scale: 1.12, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /* ----------------------------- Modales ----------------------------- */

  openModal(panel) {
    if (this.modalOpen || this.transitioning) return;
    this.modalOpen = true;
    this.mainButtons.forEach((b) => b.setEnabled(false));
    panel.setVisible(true);
  }

  closeModal() {
    this.modalOpen = false;
    this.helpPanel.setVisible(false);
    this.optionsPanel.setVisible(false);
    this.mainButtons.forEach((b) => b.setEnabled(true));
  }

  buildModal(title, height) {
    const container = this.add.container(0, 0).setDepth(DEPTH.HUD).setVisible(false);
    const dim = this.add.rectangle(0, 0, W, H, 0x000000, 0.65).setOrigin(0);
    const g = this.add.graphics();
    const x = W / 2 - 330;
    const y = (H - height) / 2;
    drawPanel(g, x, y, 660, height, { fill: 0x202020, alpha: 0.96 });
    const heading = createText(this, W / 2, y + 36, title, 22, COLORS.yellow);
    container.add([dim, g, heading]);
    return { container, top: y, bottom: y + height };
  }

  buildHelpPanel() {
    const { container, bottom } = this.buildModal('CÓMO JUGAR', 440);
    const body = createText(this, W / 2 - 300, 120, HELP_TEXT, 11, COLORS.text, {
      align: 'left',
      wordWrap: { width: 600 },
      lineSpacing: 8,
    }).setOrigin(0, 0);
    const close = new PixelButton(this, W / 2, bottom - 40, 'Cerrar', () => this.closeModal(), { width: 200, height: 42 });
    container.add([body, close]);
    return container;
  }

  buildOptionsPanel() {
    const { container, bottom, top } = this.buildModal('OPCIONES', 520);
    const VOLUME_STEPS = [0, 0.25, 0.5, 0.75, 1];
    const onOff = (key) => ({ get: () => (Settings.get(key) ? 'SÍ' : 'NO'), act: () => Settings.toggle(key) });
    const fsAvailable = this.scale.fullscreen.available;

    const rows = [
      {
        label: 'Volumen',
        get: () => {
          const v = Settings.get('volume');
          return v <= 0 ? 'SILENCIO' : `${Math.round(v * 100)}%`;
        },
        act: () => {
          const i = VOLUME_STEPS.findIndex((s) => Math.abs(s - Settings.get('volume')) < 0.01);
          Settings.set('volume', VOLUME_STEPS[(i + 1) % VOLUME_STEPS.length]);
        },
      },
      { label: 'Música', ...onOff('music') },
      { label: 'Sacudida de pantalla', ...onOff('screenShake') },
      { label: 'Números de daño', ...onOff('damageNumbers') },
      { label: 'Mostrar FPS', ...onOff('showFps') },
      { label: 'Ocultar joystick en PC', ...onOff('hideJoystickOnDesktop') },
      {
        label: 'Pantalla completa',
        get: () => (!fsAvailable ? 'NO DISPONIBLE' : this.scale.isFullscreen ? 'SÍ' : 'NO'),
        act: () => this.scale.toggleFullscreen(),
        disabled: !fsAvailable,
      },
    ];

    const buttons = [];
    const refresh = () => rows.forEach((r, i) => buttons[i].setLabel(r.get()));
    rows.forEach((r, i) => {
      const y = top + 96 + i * 54;
      const label = createText(this, W / 2 - 290, y, r.label, 12).setOrigin(0, 0.5);
      const btn = new PixelButton(this, W / 2 + 190, y, r.get(), () => { r.act(); refresh(); }, { width: 220, height: 42, fontSize: 12 });
      if (r.disabled) btn.setEnabled(false);
      buttons.push(btn);
      container.add([label, btn]);
    });

    // El navegador confirma el cambio de pantalla completa de forma asíncrona
    this.scale.on('enterfullscreen', refresh);
    this.scale.on('leavefullscreen', refresh);
    this.events.once('shutdown', () => {
      this.scale.off('enterfullscreen', refresh);
      this.scale.off('leavefullscreen', refresh);
    });

    const close = new PixelButton(this, W / 2, bottom - 40, 'Cerrar', () => this.closeModal(), { width: 200, height: 42 });
    container.add(close);
    return container;
  }

  startGame() {
    changeScene(this, SCENES.GAME);
  }

  openCredits() {
    if (this.modalOpen) return;
    changeScene(this, SCENES.CREDITS);
  }
}
