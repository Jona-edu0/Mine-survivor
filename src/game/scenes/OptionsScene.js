import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { buildBackdrop } from '../ui/Backdrop.js';
import { OPTION_TABS, formatValue, nextValue } from '../ui/optionsConfig.js';
import { Settings } from '../utils/Settings.js';
import { Sfx } from '../utils/Sfx.js';
import { changeScene } from '../utils/SceneTransitions.js';
import { getViewport, onViewportResize } from '../ui/viewport.js';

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
    this.viewport = getViewport(this);
    this.backdrop = null;
    if (this.origin === 'menu') {
      this.cameras.main.fadeIn(250, 0, 0, 0);
      this.backdrop = buildBackdrop(this, { cloudCount: 4, cloudMaxY: 90 });
    } else {
      this.overlay = this.add.rectangle(0, 0, this.viewport.width, this.viewport.height, 0x000000, 0.85).setOrigin(0).setDepth(1);
    }

    this.title = createText(this, this.viewport.width / 2, 42, 'OPCIONES', 26, COLORS.yellow, { stroke: '#1a1a1a', strokeThickness: 6 }).setDepth(30);
    this.panel = this.add.graphics().setDepth(10);

    this.tabButtons = OPTION_TABS.map((tab, i) =>
      new PixelButton(this, this.viewport.width / 2 + (i - 1) * 220, 90, tab.label, () => this.selectTab(i), { width: 204, height: 36, fontSize: 11 }).setDepth(30));

    const panelWidth = Math.min(1100, Math.max(700, this.viewport.width - 260));
    const offsetY = Math.max(0, (this.viewport.height - GAME.HEIGHT) / 2);
    this.panelRect = { x: (this.viewport.width - panelWidth) / 2, y: 116 + offsetY, w: panelWidth, h: 340 };
    this.rowObjects = []; // por pestaña: { labels, buttons, info }
    OPTION_TABS.forEach((tab, ti) => this.rowObjects.push(this.buildTab(tab, ti)));

    this.backButton = new PixelButton(this, this.viewport.width / 2 - 170, 498, 'Volver', () => this.close(), { width: 280, height: 44 }).setDepth(30);
    this.resetButton = new PixelButton(this, this.viewport.width / 2 + 170, 498, 'Restablecer', () => this.resetAll(), { width: 280, height: 44, fontSize: 14 }).setDepth(30);
    this.layoutViewport();
    onViewportResize(this, (width, height) => this.layoutViewport(width, height));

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
      const panel = this.panelRect;
      const y = panel.y + 56 + i * 46;
      labels.push(createText(this, panel.x + 30, y, row.label, 12).setOrigin(0, 0.5).setDepth(30));
      buttons.push(new PixelButton(this, panel.x + panel.w - 140, y, '', () => this.activate(row), { width: 220, height: 38, fontSize: 12 }).setDepth(30));
    });
    const info = (tab.info ?? []).map((line, i) => createText(this, this.panelRect.x + 30, this.panelRect.y + 150 + i * 28, line, 11, COLORS.gray).setOrigin(0, 0.5).setDepth(30));
    return { tab, labels, buttons, info };
  }

  layoutViewport(width = this.viewport.width, height = this.viewport.height) {
    this.viewport = { width, height };
    const offsetY = Math.max(0, (height - GAME.HEIGHT) / 2);
    const panelWidth = Math.min(1100, Math.max(700, width - 260));
    this.panelRect = { x: (width - panelWidth) / 2, y: 116 + offsetY, w: panelWidth, h: 340 };
    drawPanel(this.panel.clear(), this.panelRect.x, this.panelRect.y, this.panelRect.w, this.panelRect.h, { fill: 0x202020, alpha: 0.95 });
    this.overlay?.setSize(width, height);
    this.title.setPosition(width / 2, 42 + offsetY);
    this.tabButtons.forEach((button, i) => button.setPosition(width / 2 + (i - 1) * 220, 90 + offsetY));
    this.rowObjects.forEach(({ tab, labels, buttons, info }) => {
      tab.rows.forEach((row, i) => {
        const y = this.panelRect.y + 56 + i * 46;
        labels[i].setPosition(this.panelRect.x + 30, y);
        buttons[i].setPosition(this.panelRect.x + this.panelRect.w - 140, y);
      });
      info.forEach((text, i) => text.setPosition(this.panelRect.x + 30, this.panelRect.y + 150 + i * 28));
    });
    this.backButton.setPosition(width / 2 - 170, height - 42);
    this.resetButton.setPosition(width / 2 + 170, height - 42);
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
