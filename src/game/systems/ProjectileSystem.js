import { DEPTH, PLAYER, WORLD } from '../config.js';
import { Sfx } from '../utils/Sfx.js';

const DEFAULT_RADIUS = 3;
const SUBSTEP_PX = 6; // evita que un proyectil rápido atraviese un obstáculo fino

/**
 * Proyectiles enemigos (flechas, bolas de fuego, cráneos...). Colisionan con el jugador
 * (daño) y con los obstáculos del mapa (árboles y rocas dan cobertura). Los explosivos
 * (`explode`) detonan al impactar o al agotar su alcance y dañan en área. Se reciclan (pool
 * con límite) y usan geometría simple en vez de cuerpos de física.
 */
export default class ProjectileSystem {
  constructor(scene, { player, combat, effects, obstacles = [], bounds = WORLD, max = 60 }) {
    this.scene = scene;
    this.player = player;
    this.combat = combat;
    this.effects = effects;
    this.obstacles = obstacles; // rectángulos centrados: { x, y, w, h } (lista compartida)
    this.bounds = bounds; // límites del mundo actual (objeto compartido)
    this.max = max;
    this.pool = [];
    this.active = 0;
  }

  /** Dispara un proyectil. Devuelve null si se alcanzó el límite del pool. */
  fire({ x, y, angle, speed, damage, range, texture = 'arrow', radius = DEFAULT_RADIUS, explode = null }) {
    let a = this.pool.find((p) => !p.active);
    if (!a) {
      if (this.pool.length >= this.max) return null;
      a = this.scene.add.image(0, 0, 'arrow').setDepth(DEPTH.EFFECTS - 100).setActive(false).setVisible(false);
      this.pool.push(a);
    }
    a.setTexture(texture).setActive(true).setVisible(true).setPosition(x, y).setRotation(angle);
    a.px = x;
    a.py = y;
    a.vx = Math.cos(angle) * speed;
    a.vy = Math.sin(angle) * speed;
    a.speed = speed;
    a.damage = damage;
    a.travel = 0;
    a.maxTravel = range;
    a.reach = radius;
    a.explode = explode;
    this.active += 1;
    if (texture === 'arrow') Sfx.play('arrow');
    return a;
  }

  update(delta) {
    if (this.active === 0) return;
    const dt = delta / 1000;
    for (const a of this.pool) {
      if (!a.active) continue;

      const step = a.speed * dt;
      const n = Math.max(1, Math.ceil(step / SUBSTEP_PX));
      let done = false;
      for (let i = 0; i < n && !done; i++) {
        a.px += (a.vx * dt) / n;
        a.py += (a.vy * dt) / n;
        done = this.checkCollisions(a);
      }
      if (done) continue;

      a.travel += step;
      const outOfWorld = a.px < 0 || a.py < 0 || a.px > this.bounds.width || a.py > this.bounds.height;
      if (a.travel >= a.maxTravel || outOfWorld) {
        if (a.explode && !outOfWorld) this.detonate(a);
        this.remove(a);
        continue;
      }
      a.setPosition(a.px, a.py);
    }
  }

  /** Devuelve true si el proyectil impactó (y ya fue retirado). */
  checkCollisions(a) {
    for (const o of this.obstacles) {
      if (Math.abs(a.px - o.x) <= o.w / 2 + a.reach && Math.abs(a.py - o.y) <= o.h / 2 + a.reach) {
        this.effects.impact(a.px, a.py);
        if (a.explode) this.detonate(a);
        this.remove(a);
        return true;
      }
    }
    const c = this.player.body.center;
    const reach = PLAYER.hitRadius + a.reach;
    const dx = a.px - c.x;
    const dy = a.py - c.y;
    if (dx * dx + dy * dy <= reach * reach) {
      if (a.explode) this.detonate(a);
      else this.combat.damagePlayer(a.damage, c.x, c.y - 30); // si es invulnerable no hace daño, pero se consume
      this.effects.impact(a.px, a.py);
      this.remove(a);
      return true;
    }
    return false;
  }

  /** Explosión en área: daña al jugador si está dentro del radio. */
  detonate(a) {
    const { radius, damage } = a.explode;
    this.effects.explosion(a.px, a.py, radius);
    const c = this.player.body.center;
    const d = Math.hypot(c.x - a.px, c.y - a.py);
    if (d <= radius + PLAYER.hitRadius) this.combat.damagePlayer(damage, c.x, c.y - 30);
  }

  remove(a) {
    a.setActive(false).setVisible(false);
    this.active -= 1;
  }

  clear() {
    for (const a of this.pool) if (a.active) this.remove(a);
  }
}
