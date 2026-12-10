import Phaser from 'phaser';
import { SCENES, GAME, COLORS } from '../config.js';
import { createText, drawPanel } from '../ui/UIKit.js';
import PixelButton from '../ui/PixelButton.js';
import { buildBackdrop } from '../ui/Backdrop.js';
import { TUTORIAL_PAGES } from '../data/tutorial.js';
import { HOWTO_PANEL, layoutPage } from '../ui/howToLayout.js';
import { Settings } from '../utils/Settings.js';
import { Sfx } from '../utils/Sfx.js';
import { changeScene } from '../utils/SceneTransitions.js';
import { getViewport, onViewportResize } from '../ui/viewport.js';

/**
 * "Cómo jugar" por páginas. Se abre desde el menú o, la primera vez que se pulsa Jugar,
 * como tutorial opcional (data.first = true): se puede saltar y no vuelve a aparecer solo.
 */
export default class HowToScene extends Phaser.Scene {
  constructor() {
    super(SCENES.HOWTO);
  }

  init(data) {
    this.first = !!data?.first;
    this.page = 0;
  }

  create() {
    this.transitioning = false;
    this.viewport = getViewport(this);
    this.cameras.main.fadeIn(250, 0, 0, 0);
    if (this.first) Settings.set('tutorialSeen', true); // se ofrece una sola vez

    this.backdrop = buildBackdrop(this, { cloudCount: 4, cloudMaxY: 80 });
    this.title = createText(this, this.viewport.width / 2, 46, 'CÓMO JUGAR', 26, COLORS.yellow, { stroke: '#1a1a1a', strokeThickness: 6 }).setDepth(30);
    this.panel = this.add.graphics().setDepth(10);
    this.panelRect = { ...HOWTO_PANEL };

    this.pageObjects = [];
    this.dots = this.add.graphics().setDepth(30);

    this.prevButton = new PixelButton(this, 210, 486, 'Anterior', () => this.go(-1), { width: 240, height: 44 }).setDepth(30);
    this.nextButton = new PixelButton(this, this.viewport.width - 210, 486, 'Siguiente', () => this.go(1), { width: 240, height: 44 }).setDepth(30);
    if (this.first) {
      this.closeButton = new PixelButton(this, this.viewport.width / 2, 486, 'Saltar', () => this.finish(), { width: 200, height: 44 }).setDepth(30);
    } else {
      this.closeButton = new PixelButton(this, this.viewport.width / 2, 486, 'Cerrar', () => this.finish(), { width: 200, height: 44 }).setDepth(30);
    }

    this.input.keyboard.on('keydown-LEFT', () => this.go(-1));
    this.input.keyboard.on('keydown-RIGHT', () => this.go(1));
    this.input.keyboard.on('keydown-ENTER', () => this.go(1));
    this.input.keyboard.on('keydown-ESC', () => this.finish());

    this.layoutViewport();
    onViewportResize(this, (width, height) => this.layoutViewport(width, height));
    this.showPage(0);
  }

  update(time, delta) {
    this.backdrop.update(delta);
  }

  go(step) {
    if (this.transitioning) return;
    const next = this.page + step;
    if (next < 0) return;
    if (next >= TUTORIAL_PAGES.length) {
      this.finish();
      return;
    }
    Sfx.play('hover');
    this.showPage(next);
  }

  showPage(index) {
    this.page = index;
    this.pageObjects.forEach((o) => o.destroy());
    this.pageObjects = [];

    const layout = layoutPage(TUTORIAL_PAGES[index], this.panelRect);
    for (const it of layout.items) {
      let obj;
      if (it.kind === 'bullet') {
        obj = this.add.rectangle(it.x, it.y, 8, 8, 0xffff55).setStrokeStyle(2, 0x000000).setDepth(30);
      } else {
        const align = it.kind === 'text' ? 0 : 0.5;
        obj = createText(this, it.x, it.y, it.text, it.size, it.color, it.kind === 'title' ? { stroke: '#3a1500', strokeThickness: 5 } : {}).setOrigin(align, 0.5).setDepth(30);
      }
      this.pageObjects.push(obj);
    }

    // Indicador de página: cuadritos (el actual en amarillo)
    const total = TUTORIAL_PAGES.length;
    this.dots.clear();
    for (let i = 0; i < total; i++) {
      const px = this.viewport.width / 2 + (i - (total - 1) / 2) * 22;
      const y = this.panelRect.y + this.panelRect.h + 13;
      this.dots.fillStyle(0x000000, 1).fillRect(px - 7, y, 14, 14);
      this.dots.fillStyle(i === index ? 0xffff55 : 0x6f6f6f, 1).fillRect(px - 5, y + 2, 10, 10);
    }

    this.prevButton.setEnabled(index > 0);
    const last = index === total - 1;
    this.nextButton.setLabel(last ? (this.first ? '¡A jugar!' : 'Listo') : 'Siguiente');
  }

  layoutViewport(width = this.viewport.width, height = this.viewport.height) {
    this.viewport = { width, height };
    const offsetY = Math.max(0, (height - GAME.HEIGHT) / 2);
    const panelWidth = Math.min(1100, width - 160);
    this.panelRect = {
      x: (width - panelWidth) / 2,
      y: HOWTO_PANEL.y + offsetY,
      w: panelWidth,
      h: HOWTO_PANEL.h,
    };
    this.title.setPosition(width / 2, 46 + offsetY);
    drawPanel(this.panel.clear(), this.panelRect.x, this.panelRect.y, this.panelRect.w, this.panelRect.h, { fill: 0x202020, alpha: 0.95 });
    this.prevButton.setPosition(width / 2 - 270, height - 54);
    this.nextButton.setPosition(width / 2 + 270, height - 54);
    this.closeButton.setPosition(width / 2, height - 54);
    if (this.pageObjects.length) this.showPage(this.page);
  }

  /** Sale del tutorial: a la partida si era la primera vez, y al menú en cualquier otro caso. */
  finish() {
    changeScene(this, this.first ? SCENES.GAME : SCENES.MENU);
  }
}
