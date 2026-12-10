import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { buildBackdrop } from '../ui/Backdrop.js';
import { OPTION_TABS, formatValue, nextValue } from '../ui/optionsConfig.js';
import { Settings } from '../utils/Settings.js';
import { Sfx } from '../utils/Sfx.js';
import { changeScene } from '../utils/SceneTransitions.js';

const W = GAME.WIDTH;
const H = GAME.HEIGHT;
const PANEL = { x: 130, y: 116, w: 700, h: 340 };

/**
 * Opciones con pestañas (Audio / Gráficos / Controles). Se abre desde el menú principal
 * (data.from = 'menu') o desde la pausa (data.from = 'pause', como capa sobre la pausa).
 * Qué opciones hay se define en ui/optionsConfig.js; los valores se guardan en Settings.
 */
export default class OptionsScene extends Phaser.Scene {
  constructor() {
    super(SCENES.OPTIONS);
  }

  init(data) {
    this.origin = data?.from === 'pause' ? 'pause' : 'menu';
    this.tabIndex = 0;
  }

  create() {
    this.transitioning = false;
    this.backdrop = null;
    if (this.origin === 'menu') {
      this.cameras.main.fadeIn(250, 0, 0, 0);
      this.backdrop = buildBackdrop(this, { cloudCount: 4, cloudMaxY: 90 });
    } else {
      this.add.rectangle(0, 0, W, H, 0x000000, 0.85).setOrigin(0).setDepth(1);
    }

    createText(this, W / 2, 42, 'OPCIONES', 26, COLORS.yellow, { stroke: '#1a1a1a', strokeThickness: 6 }).setDepth(30);
    const panel = this.add.graphics().setDepth(10);
    drawPanel(panel, PANEL.x, PANEL.y, PANEL.w, PANEL.h, { fill: 0x202020, alpha: 0.95 });

    this.tabButtons = OPTION_TABS.map((tab, i) =>
      new PixelButton(this, W / 2 + (i - 1) * 220, 90, tab.label, () => this.selectTab(i), { width: 204, height: 36, fontSize: 11 }).setDepth(30));

    this.rowObjects = []; // por pestaña: { labels, buttons, info }
    OPTION_TABS.forEach((tab, ti) => this.rowObjects.push(this.buildTab(tab, ti)));

    this.backButton = new PixelButton(this, W / 2 - 170, 498, 'Volver', () => this.close(), { width: 280, height: 44 }).setDepth(30);
    this.resetButton = new PixelButton(this, W / 2 + 170, 498, 'Restablecer', () => this.resetAll(), { width: 280, height: 44, fontSize: 14 }).setDepth(30);

    // El navegador confirma el cambio de pantalla completa de forma asíncrona
    const refresh = () => this.refresh();
    this.scale.on('enterfullscreen', refresh);
    this.scale.on('leavefullscreen', refresh);
    this.events.once('shutdown', () => {
      this.scale.off('enterfullscreen', refresh);
      this.scale.off('leavefullscreen', refresh);
    });

    // Pequeño retraso para no reaccionar a la misma pulsación que abrió esta pantalla
    this.time.delayedCall(150, () => this.input.keyboard.on('keydown-ESC', () => this.close()));

    this.selectTab(0);
  }

  update(time, delta) {
    this.backdrop?.update(delta);
  }

  buildTab(tab) {
    const labels = [];
    const buttons = [];
    tab.rows.forEach((row, i) => {
      const y = PANEL.y + 56 + i * 46;
      labels.push(createText(this, PANEL.x + 30, y, row.label, 12).setOrigin(0, 0.5).setDepth(30));
      buttons.push(new PixelButton(this, PANEL.x + PANEL.w - 140, y, '', () => this.activate(row), { width: 220, height: 38, fontSize: 12 }).setDepth(30));
    });
    const info = (tab.info ?? []).map((line, i) => createText(this, PANEL.x + 30, PANEL.y + 150 + i * 28, line, 11, COLORS.gray).setOrigin(0, 0.5).setDepth(30));
    return { tab, labels, buttons, info };
  }

  /** Texto actual del botón de una fila. */
  valueText(row) {
    if (row.kind === 'fullscreen') {
      if (!this.scale.fullscreen.available) return 'NO DISPONIBLE';
      return this.scale.isFullscreen ? 'SÍ' : 'NO';
    }
    return formatValue(row, Settings.get(row.key));
  }

  activate(row) {
    if (row.kind === 'fullscreen') {
      this.scale.toggleFullscreen();
    } else {
      Settings.set(row.key, nextValue(row, Settings.get(row.key)));
      if (row.key === 'sfxVolume' || row.key === 'volume') Sfx.play('select'); // para oír el nuevo nivel
    }
    this.refresh();
  }

  refresh() {
    this.rowObjects.forEach(({ tab, buttons }) => {
      tab.rows.forEach((row, i) => {
        buttons[i].setLabel(this.valueText(row));
        if (row.kind === 'fullscreen') buttons[i].setEnabled(this.scale.fullscreen.available && this.tabIndex === OPTION_TABS.indexOf(tab));
      });
    });
  }

  selectTab(index) {
    this.tabIndex = index;
    this.rowObjects.forEach(({ labels, buttons, info }, ti) => {
      const visible = ti === index;
      labels.forEach((l) => l.setVisible(visible));
      info.forEach((l) => l.setVisible(visible));
      buttons.forEach((b) => {
        b.setVisible(visible);
        b.setEnabled(visible);
      });
    });
    this.tabButtons.forEach((b, i) => b.setLabel(i === index ? `> ${OPTION_TABS[i].label} <` : OPTION_TABS[i].label));
    this.refresh();
  }

  resetAll() {
    Settings.resetPreferences();
    Sfx.play('select');
    this.refresh();
  }

  close() {
    if (this.transitioning) return;
    if (this.origin === 'pause') {
      this.transitioning = true;
      this.scene.resume(SCENES.PAUSE);
      this.scene.stop();
      return;
    }
    changeScene(this, SCENES.MENU);
  }
}
