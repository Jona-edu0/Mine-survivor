import { DEPTH, COLORS } from '../config.js';
import { BOSSES } from '../data/bosses.js';
import { createText, drawPanel } from './UIKit.js';
import PixelButton from './PixelButton.js';
import WeaponInventory from './WeaponInventory.js';
import { formatTime } from '../utils/format.js';
import { Settings } from '../utils/Settings.js';
import { getViewport, onViewportResize } from './viewport.js';

const BAR = { x: 50, y: 46, w: 200, h: 18 };
const SLOT = { x: 14, y: 88, size: 30, gap: 4 };

/**
 * Interfaz de la partida. Todo está fijo a la pantalla (scrollFactor 0) y
 * solo se redibuja cuando cambia el valor mostrado.
 */
export default class HUD {
  constructor(scene, { player, weapons, progression, upgrades, waves, bosses, dimensions, onPause }) {
    this.scene = scene;
    this.player = player;
    this.weapons = weapons;
    this.progression = progression;
    this.upgrades = upgrades;
    this.waves = waves;
    this.bosses = bosses;
    this.dimensions = dimensions;
    this.viewport = getViewport(scene);
    this.xpRect = { x: 386, y: this.viewport.height - 32, w: this.viewport.width - 406, h: 14 };
    this.cache = { hp: -1, max: -1, seconds: -1, kills: -1, weaponsVersion: -1, xp: -1, required: -1, level: -1, wave: '', dim: '', timer: '', boss: '' };
    const { width: W, height: H } = this.viewport;

    // Paneles de fondo
    this.panels = scene.add.graphics();
    this.drawPanels();

    this.nameText = createText(scene, 26, 30, this.player.displayName.toUpperCase(), 12).setOrigin(0, 0.5);
    this.heartIcon = scene.add.image(34, 55, 'heart_icon');
    this.bar = scene.add.graphics();
    this.hpText = createText(scene, BAR.x + BAR.w / 2, BAR.y + BAR.h / 2 + 1, '', 9);

    this.timeText = createText(scene, W / 2, 36, '00:00', 20);
    this.skullIcon = scene.add.image(W / 2 - 30, 62, 'skull_icon');
    this.killsText = createText(scene, W / 2 - 14, 63, '0', 12).setOrigin(0, 0.5);

    // Inventario de armas (compacto): iconos, niveles y evoluciones
    this.inventory = new WeaponInventory(scene, { x: 18, y: H - 66, slots: weapons.slots });

    // Experiencia (abajo, al estilo de la barra de Minecraft)
    this.xpBar = scene.add.graphics();
    this.levelText = createText(scene, 346, H - 25, 'Nv.1', 12, '#80ff20');
    this.xpText = createText(scene, this.xpRect.x + this.xpRect.w / 2, this.xpRect.y + this.xpRect.h / 2 + 1, '', 8);

    // Mejoras adquiridas (iconos bajo el panel del personaje)
    this.slotGfx = scene.add.graphics();
    this.slots = upgrades.defs.map(() => ({
      icon: scene.add.image(0, 0, 'icon_damage').setScale(2).setVisible(false),
      label: createText(scene, 0, 0, '', 8, COLORS.yellow).setOrigin(1, 1).setVisible(false),
    }));

    // Oleada: número, temporizador, enemigos restantes y próxima oleada
    this.wavePanel = { x: W - 342, y: 12, w: 262, h: 66 };
    this.waveTitle = createText(scene, this.wavePanel.x + 12, 30, 'OLEADA 1', 12, COLORS.yellow).setOrigin(0, 0.5);
    this.waveTimer = createText(scene, this.wavePanel.x + 250, 30, '', 12, COLORS.text).setOrigin(1, 0.5);
    this.waveInfo = createText(scene, this.wavePanel.x + 12, 50, '', 9, COLORS.text).setOrigin(0, 0.5);
    this.waveNext = createText(scene, this.wavePanel.x + 250, 50, '', 9, COLORS.gray).setOrigin(1, 0.5);
    this.waveBar = scene.add.graphics();
    this.waveBanner = createText(scene, W / 2, H / 2 - 92, '', 26, COLORS.gold, { stroke: '#2a1400', strokeThickness: 5 }).setAlpha(0);
    this.waveSub = createText(scene, W / 2, H / 2 - 58, '', 11, COLORS.text).setAlpha(0);

    // Dimensión y cuenta atrás del jefe (bajo el tiempo); se sustituye por la barra del jefe durante el combate
    this.dimGfx = scene.add.graphics();
    drawPanel(this.dimGfx, W / 2 - 90, 82, 180, 38);
    this.dimText = createText(scene, W / 2, 95, '', 9, COLORS.gold);
    this.bossTimerText = createText(scene, W / 2, 110, '', 9, COLORS.text);

    // Barra de vida del jefe: nombre, fase y vida con marcas en cada cambio de fase
    this.bossGfx = scene.add.graphics().setVisible(false);
    this.bossName = createText(scene, W / 2 - 222, 100, '', 11, COLORS.gold).setOrigin(0, 0.5).setVisible(false);
    this.bossPhase = createText(scene, W / 2 + 222, 100, '', 9, COLORS.text).setOrigin(1, 0.5).setVisible(false);
    this.bossShown = false;

    this.levelBanner = createText(scene, W / 2, H / 2 - 140, '', 22, '#80ff20', { stroke: '#0a2a00', strokeThickness: 4 }).setAlpha(0);

    // Contador de FPS / zombies activos (Opciones > Mostrar FPS, o ?debug en la URL)
    this.showFps = Settings.get('showFps') || new URLSearchParams(window.location.search).has('debug');
    this.fpsTimer = 0;
    this.fpsText = this.showFps ? createText(scene, W - 14, 80, '', 9, COLORS.gray).setOrigin(1, 0.5) : null;

    this.pauseButton = new PixelButton(scene, W - 38, 38, 'II', onPause, { width: 46, height: 46, fontSize: 14 });

    const fixed = [this.panels, this.nameText, this.heartIcon, this.bar, this.hpText, this.timeText, this.skullIcon,
      this.killsText, ...this.inventory.objects, this.xpBar, this.levelText, this.xpText,
      this.slotGfx, this.levelBanner, this.pauseButton, this.waveTitle, this.waveTimer, this.waveInfo,
      this.waveNext, this.waveBar, this.waveBanner, this.waveSub,
      this.dimGfx, this.dimText, this.bossTimerText, this.bossGfx, this.bossName, this.bossPhase];
    this.slots.forEach((s) => fixed.push(s.icon, s.label));
    if (this.fpsText) fixed.push(this.fpsText);
    fixed.forEach((o) => o.setScrollFactor(0).setDepth(DEPTH.HUD));
    onViewportResize(scene, (width, height) => this.resize(width, height));
  }

  drawPanels() {
    const { width, height } = this.viewport;
    this.panels.clear();
    drawPanel(this.panels, 12, 12, 250, 66);
    drawPanel(this.panels, width / 2 - 90, 12, 180, 66);
    drawPanel(this.panels, width - 342, 12, 262, 66);
    drawPanel(this.panels, 12, height - 72, 300, 60);
  }

  resize(width, height) {
    this.viewport = { width, height };
    const xpWidth = width - 406;
    this.xpRect = { x: 386, y: height - 32, w: xpWidth, h: 14 };
    this.drawPanels();
    this.timeText.setPosition(width / 2, 36);
    this.skullIcon.setPosition(width / 2 - 30, 62);
    this.killsText.setPosition(width / 2 - 14, 63);
    this.inventory.x = 18;
    this.inventory.y = height - 66;
    this.inventory.title.setPosition(this.inventory.x + this.inventory.slots * 50 + 6, this.inventory.y + 10);
    this.inventory.count.setPosition(this.inventory.x + this.inventory.slots * 50 + 6, this.inventory.y + 30);
    this.inventory.refresh(this.weapons.snapshot());
    this.levelText.setPosition(346, height - 25);
    this.xpText.setPosition(this.xpRect.x + this.xpRect.w / 2, this.xpRect.y + this.xpRect.h / 2 + 1);
    this.wavePanel.x = width - 342;
    this.waveTitle.setPosition(this.wavePanel.x + 12, 30);
    this.waveTimer.setPosition(this.wavePanel.x + 250, 30);
    this.waveInfo.setPosition(this.wavePanel.x + 12, 50);
    this.waveNext.setPosition(this.wavePanel.x + 250, 50);
    this.waveBanner.setPosition(width / 2, height / 2 - 92);
    this.waveSub.setPosition(width / 2, height / 2 - 58);
    this.dimGfx.clear();
    drawPanel(this.dimGfx, width / 2 - 90, 82, 180, 38);
    this.dimText.setPosition(width / 2, 95);
    this.bossTimerText.setPosition(width / 2, 110);
    this.bossName.setPosition(width / 2 - 222, 100);
    this.bossPhase.setPosition(width / 2 + 222, 100);
    this.levelBanner.setPosition(width / 2, height / 2 - 140);
    this.pauseButton.setPosition(width - 38, 38);
    this.fpsText?.setPosition(width - 14, 80);
    this.drawXp();
    const secLeft = Math.ceil(this.waves.timeLeftMs / 1000);
    this.drawWave(secLeft);
    this.updateBoss();
  }

  update(stats, delta = 0) {
    const c = this.cache;
    const { current, max } = this.player.health;
    const hp = Math.ceil(current);
    if (hp !== c.hp || max !== c.max) {
      c.hp = hp;
      c.max = max;
      this.drawHealth(hp, max);
    }

    const seconds = Math.floor(stats.timeMs / 1000);
    if (seconds !== c.seconds) {
      c.seconds = seconds;
      this.timeText.setText(formatTime(stats.timeMs));
    }

    if (stats.kills !== c.kills) {
      c.kills = stats.kills;
      this.killsText.setText(String(stats.kills));
    }

    const p = this.progression;
    const xp = Math.floor(p.xp);
    if (xp !== c.xp || p.required !== c.required) {
      c.xp = xp;
      c.required = p.required;
      this.drawXp();
      this.xpText.setText(`${xp}/${p.required}`);
    }
    if (p.level !== c.level) {
      c.level = p.level;
      this.levelText.setText(`Nv.${p.level}`);
    }

    const w = this.waves;
    const secLeft = Math.ceil(w.timeLeftMs / 1000);
    const waveKey = `${w.state}|${w.number}|${w.remaining}|${secLeft}|${w.surgePhase ?? ''}`;
    if (waveKey !== c.wave) {
      c.wave = waveKey;
      this.drawWave(secLeft);
    }

    this.updateBoss();

    if (this.fpsText) {
      this.fpsTimer -= delta;
      if (this.fpsTimer <= 0) {
        this.fpsTimer = 500;
        this.fpsText.setText(`${Math.round(this.scene.game.loop.actualFps)} FPS  ${stats.enemies} Z`);
      }
    }

    if (this.weapons.version !== c.weaponsVersion) {
      c.weaponsVersion = this.weapons.version;
      this.inventory.refresh(this.weapons.snapshot());
    }
  }

  drawHealth(hp, max) {
    const ratio = Math.max(0, hp / max);
    const g = this.bar;
    g.clear();
    g.fillStyle(0x000000, 1).fillRect(BAR.x - 2, BAR.y - 2, BAR.w + 4, BAR.h + 4);
    g.fillStyle(0x3a0a0a, 1).fillRect(BAR.x, BAR.y, BAR.w, BAR.h);
    const fillW = Math.round(BAR.w * ratio);
    if (fillW > 0) {
      const low = ratio < 0.3;
      g.fillStyle(low ? 0xc42020 : 0xe83030, 1).fillRect(BAR.x, BAR.y, fillW, BAR.h);
      g.fillStyle(0xff8a8a, 0.55).fillRect(BAR.x, BAR.y, fillW, 4);
    }
    g.fillStyle(0x000000, 0.35);
    for (let i = 1; i < 10; i++) g.fillRect(BAR.x + Math.round((BAR.w * i) / 10) - 1, BAR.y, 2, BAR.h);
    this.hpText.setText(`${hp}/${max}`);
  }

  drawXp() {
    const g = this.xpBar;
    const { x, y, w, h } = this.xpRect ?? { x: 386, y: this.viewport.height - 32, w: this.viewport.width - 406, h: 14 };
    g.clear();
    g.fillStyle(0x000000, 1).fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle(0x2b2b2b, 1).fillRect(x, y, w, h);
    const fillW = Math.round(w * this.progression.ratio);
    if (fillW > 0) {
      g.fillStyle(0x6fcc1a, 1).fillRect(x, y, fillW, h);
      g.fillStyle(0xc8ff90, 0.7).fillRect(x, y, fillW, 4);
      g.fillStyle(0x3f8a10, 0.8).fillRect(x, y + h - 3, fillW, 3);
    }
    g.fillStyle(0x000000, 0.35);
    for (let i = 1; i < 20; i++) g.fillRect(x + Math.round((w * i) / 20) - 1, y, 2, h);
  }

  drawWave(secLeft) {
    const w = this.waves;
    let timer = '';
    let timerColor = COLORS.text;
    let info = '';
    let next = '';
    let barColor = 0xe86a20;

    if (w.mode === 'continuous' && w.state === 'active') {
      // Aparición continua: el reloj cuenta hasta la siguiente oleada y se muestra cuántos enemigos hay vivos
      timer = formatTime(w.timeLeftMs);
      info = w.surgePhase === 'active' ? '¡HORDA!' : w.surgePhase === 'warning' ? '¡HORDA INMINENTE!' : `Enemigos: ${w.remaining}`;
      next = `Sig: ${w.nextNumber}`;
      if (w.surgePhase !== 'none') {
        timerColor = COLORS.red;
        barColor = 0xff3322;
      }
    } else if (w.state === 'active') {
      timer = formatTime(w.timeLeftMs);
      if (secLeft <= 10) timerColor = COLORS.red;
      info = `Quedan ${w.remaining}`;
      next = `Sig: ${w.nextNumber}`;
    } else if (w.state === 'rest') {
      timer = '¡SUPERADA!';
      timerColor = COLORS.green;
      info = `Próxima oleada: ${secLeft}s`;
      barColor = 0x55cc33;
    } else {
      info = `Comienza en ${secLeft}s`;
    }

    this.waveTitle.setText(`OLEADA ${w.state === 'intro' ? 1 : w.number}`);
    this.waveTimer.setText(timer).setColor(timerColor);
    this.waveInfo.setText(info);
    this.waveNext.setText(next);

    const g = this.waveBar;
    g.clear();
    const x = this.wavePanel.x + 12;
    const barWidth = this.wavePanel.w - 24;
    g.fillStyle(0x000000, 1).fillRect(x - 1, 62, barWidth + 2, 8);
    g.fillStyle(0x3a2a1a, 1).fillRect(x, 63, barWidth, 6);
    const fill = Math.round(barWidth * w.progress);
    if (fill > 0) g.fillStyle(barColor, 1).fillRect(x, 63, fill, 6);
  }

  /** Mensaje grande al empezar / superar una oleada. */
  showWaveBanner(title, subtitle, color = COLORS.gold) {
    const t = this.scene.tweens;
    t.killTweensOf([this.waveBanner, this.waveSub]);
    this.waveBanner.setText(title).setColor(color).setAlpha(1).setScale(0.5).setY(this.viewport.height / 2 - 92);
    this.waveSub.setText(subtitle).setAlpha(1);
    t.add({ targets: this.waveBanner, scale: 1, duration: 260, ease: 'Back.easeOut' });
    t.add({ targets: [this.waveBanner, this.waveSub], alpha: 0, delay: 1700, duration: 600 });
  }

  /** Dimensión + cuenta atrás del jefe, o la barra de vida del jefe durante el combate. */
  updateBoss() {
    const b = this.bosses;
    const boss = b.state === 'fight' && b.boss && b.boss.active ? b.boss : null;
    const c = this.cache;

    if (!!boss !== this.bossShown) {
      this.bossShown = !!boss;
      for (const o of [this.bossGfx, this.bossName, this.bossPhase]) o.setVisible(!!boss);
      for (const o of [this.dimGfx, this.dimText, this.bossTimerText]) o.setVisible(!boss);
      c.boss = '';
    }

    if (boss) {
      const def = BOSSES[b.bossId];
      const ratio = Math.max(0, boss.health.current / boss.health.max);
      const phase = boss.controller ? boss.controller.phaseNumber : 1;
      const key = `${Math.round(ratio * 200)}|${phase}`;
      if (key !== c.boss) {
        c.boss = key;
        this.drawBoss(def, ratio, phase);
      }
      return;
    }

    const dim = this.dimensions.config.name;
    if (dim !== c.dim) {
      c.dim = dim;
      this.dimText.setText(dim.toUpperCase());
    }
    let timer = '';
    let color = COLORS.text;
    if (b.state === 'idle') timer = `JEFE EN ${formatTime(b.timeLeftMs)}`;
    else if (b.state === 'alert') [timer, color] = ['¡JEFE!', COLORS.red];
    else if (b.state === 'defeated') [timer, color] = ['JEFE DERROTADO', COLORS.green];
    if (timer !== c.timer) {
      c.timer = timer;
      this.bossTimerText.setText(timer).setColor(color);
    }
  }

  drawBoss(def, ratio, phase) {
    const g = this.bossGfx;
    const bar = { x: this.viewport.width / 2 - 222, y: 110, w: 444, h: 12 };
    g.clear();
    drawPanel(g, this.viewport.width / 2 - 240, 84, 480, 44);
    g.fillStyle(0x000000, 1).fillRect(bar.x - 2, bar.y - 2, bar.w + 4, bar.h + 4);
    g.fillStyle(0x2a0a0a, 1).fillRect(bar.x, bar.y, bar.w, bar.h);
    const fill = Math.round(bar.w * ratio);
    if (fill > 0) {
      g.fillStyle(def.barColor, 1).fillRect(bar.x, bar.y, fill, bar.h);
      g.fillStyle(0xffffff, 0.3).fillRect(bar.x, bar.y, fill, 3);
    }
    g.fillStyle(0x000000, 0.8);
    for (let i = 1; i < def.phases.length; i++) g.fillRect(bar.x + Math.round(bar.w * def.phases[i].from) - 1, bar.y, 2, bar.h);
    this.bossName.setText(def.name.toUpperCase());
    this.bossPhase.setText(`FASE ${phase}/${def.phases.length}`);
  }

  /** Mensaje dorado al desbloquear una evolución. */
  showEvolution(evolution) {
    this.showWaveBanner('¡EVOLUCIÓN!', `${evolution.name}: ${evolution.message}`, '#ffd24a');
  }

  /** Redibuja la fila de iconos de mejoras (llamar al elegir una). */
  refreshUpgrades() {
    const list = this.upgrades.acquired();
    const g = this.slotGfx;
    g.clear();
    this.slots.forEach((slot, i) => {
      const entry = list[i];
      if (!entry) {
        slot.icon.setVisible(false);
        slot.label.setVisible(false);
        return;
      }
      const x = SLOT.x + i * (SLOT.size + SLOT.gap);
      const y = SLOT.y;
      g.fillStyle(0x000000, 1).fillRect(x, y, SLOT.size, SLOT.size);
      g.fillStyle(0x4a4a4a, 1).fillRect(x + 2, y + 2, SLOT.size - 4, SLOT.size - 4);
      slot.icon.setTexture(entry.def.icon).setPosition(x + SLOT.size / 2, y + SLOT.size / 2).setVisible(true);
      slot.label.setText(String(entry.level)).setPosition(x + SLOT.size - 2, y + SLOT.size - 1).setVisible(true);
    });
  }

  /** Aviso y pulso al subir de nivel (se anima al reanudarse la partida). */
  showLevelUp(level) {
    const t = this.scene.tweens;
    t.killTweensOf(this.levelBanner);
    this.levelBanner.setText(`¡NIVEL ${level}!`).setAlpha(1).setScale(0.6).setY(this.viewport.height / 2 - 140);
    t.add({ targets: this.levelBanner, scale: 1, duration: 220, ease: 'Back.easeOut' });
    t.add({ targets: this.levelBanner, alpha: 0, y: 104, delay: 900, duration: 500 });
    t.add({ targets: this.levelText, scale: { from: 1.7, to: 1 }, duration: 350, ease: 'Back.easeOut' });
  }
}
