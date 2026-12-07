import { DEPTH, WORLD } from '../config.js';
import { MAX_PLAYER_PROJECTILES } from '../data/weapons.js';

const TEXTURES = { arrow: 'arrow', trident: 'trident', disc: 'disc', tnt: 'tnt_block' };
const HIT_RADIUS = { arrow: 6, trident: 9, disc: 13, tnt: 0 }; // px (se multiplica por el tamaño)
const SUBSTEP_PX = 10; // evita atravesar enemigos a gran velocidad
const TRAIL_EVERY_MS = 45;
const DISC_RETURN_MULT = 1.15; // el disco vuelve algo más rápido
const DISC_CATCH_RADIUS = 22;
const DISC_MAX_AGE_MS = 7000; // seguro: un disco nunca queda "perdido"
const TNT_MAX_TARGETS = 30; // límite de enemigos afectados por explosión

/**
 * Proyectiles de las armas del jugador. Tipos:
 *   arrow / trident  vuelo recto; atraviesan `pierce` enemigos y caducan al llegar a su alcance
 *   disc             va hasta su alcance, regresa al jugador y golpea a todos los que cruza
 *   tnt              se lanza, queda con una mecha y explota en área
 * Se reciclan (pool con límite) y usan geometría simple: no hay objetos nuevos por disparo.
 * Los enemigos se obtienen de CombatSystem; todo el daño pasa por CombatSystem.damageEnemy.
 */
export default class PlayerProjectiles {
  constructor(scene, { owner, combat, effects, bounds = WORLD, max = MAX_PLAYER_PROJECTILES }) {
    this.scene = scene;
    this.owner = owner;
    this.combat = combat;
    this.effects = effects;
    this.bounds = bounds;
    this.max = max;
    this.pool = [];
    this.active = 0;
  }

  activeOfKind(kind) {
    let n = 0;
    for (const img of this.pool) if (img.active && img.proj.kind === kind) n += 1;
    return n;
  }

  /** Dispara un proyectil. Devuelve null si se alcanzó el límite del pool. */
  fire(spec) {
    let img = this.pool.find((p) => !p.active);
    if (!img) {
      if (this.pool.length >= this.max) return null;
      img = this.scene.add.image(0, 0, 'arrow').setActive(false).setVisible(false);
      img.proj = { hitTimes: new Map() };
      this.pool.push(img);
    }
    const s = img.proj;
    const kind = spec.kind;
    const dir = spec.angle ?? 0;
    const size = spec.size ?? 1;

    s.kind = kind;
    s.px = spec.x;
    s.py = spec.y;
    s.dir = dir;
    s.speed = spec.speed ?? 0;
    s.vx = Math.cos(dir) * s.speed;
    s.vy = Math.sin(dir) * s.speed;
    s.damage = spec.damage;
    s.range = spec.range ?? 0;
    s.travel = 0;
    s.pierceLeft = spec.pierce ?? 0;
    s.opts = spec.opts ?? null;
    s.hitRadius = HIT_RADIUS[kind] * size;
    s.phase = kind === 'tnt' ? 'throw' : 'out';
    s.age = 0;
    s.rehitMs = spec.rehitMs ?? 0;
    s.trail = spec.trail ?? null;
    s.trailT = 0;
    s.hitTimes.clear();
    if (kind === 'tnt') {
      Object.assign(s, { sx: spec.x, sy: spec.y, tx: spec.tx, ty: spec.ty, throwMs: spec.throwMs, fuseMs: spec.fuseMs,
        radius: spec.radius, knockback: spec.knockback ?? 300, fuseT: 0 });
    }

    img.setTexture(TEXTURES[kind]).setActive(true).setVisible(true).setScale(size).setDepth(DEPTH.EFFECTS - 90);
    if (spec.tint !== undefined && spec.tint !== null) img.setTint(spec.tint);
    else img.clearTint();
    img.setPosition(s.px, s.py).setRotation(kind === 'tnt' ? 0 : dir);
    this.active += 1;
    return img;
  }

  update(delta) {
    if (this.active === 0) return;
    const dt = delta / 1000;
    const enemies = this.combat.enemyList();

    for (const img of this.pool) {
      if (!img.active) continue;
      const s = img.proj;
      s.age += delta;

      let alive;
      if (s.kind === 'disc') alive = this.updateDisc(s, dt, enemies);
      else if (s.kind === 'tnt') alive = this.updateTnt(s, delta);
      else alive = this.updateLinear(s, dt, enemies);

      if (!alive) {
        this.remove(img);
        continue;
      }
      this.updateVisual(img, s, delta);
    }
  }

  /* ----------------------------- Comportamientos ----------------------------- */

  updateLinear(s, dt, enemies) {
    const step = s.speed * dt;
    const n = Math.max(1, Math.ceil(step / SUBSTEP_PX));
    for (let i = 0; i < n; i++) {
      s.px += (s.vx * dt) / n;
      s.py += (s.vy * dt) / n;
      if (this.hitEnemies(s, enemies)) return false; // se agotó su perforación
    }
    s.travel += step;
    return s.travel < s.range && !this.outOfWorld(s);
  }

  updateDisc(s, dt, enemies) {
    if (s.age > DISC_MAX_AGE_MS) return false;

    if (s.phase === 'out') {
      s.px += s.vx * dt;
      s.py += s.vy * dt;
      s.travel += s.speed * dt;
      if (s.travel >= s.range || this.outOfWorld(s)) {
        s.phase = 'back';
        s.hitTimes.clear(); // en el regreso vuelve a golpear a todos
      }
    } else {
      const c = this.owner.body.center;
      const dx = c.x - s.px;
      const dy = c.y - s.py;
      const dist = Math.hypot(dx, dy);
      const step = s.speed * DISC_RETURN_MULT * dt;
      if (dist <= DISC_CATCH_RADIUS || step >= dist) return false; // el jugador lo recoge
      s.px += (dx / dist) * step;
      s.py += (dy / dist) * step;
      s.vx = (dx / dist) * s.speed;
      s.vy = (dy / dist) * s.speed;
    }
    this.hitEnemies(s, enemies); // el disco nunca se "gasta" al golpear
    return true;
  }

  updateTnt(s, delta) {
    if (s.phase === 'throw') {
      const t = Math.min(1, s.age / s.throwMs);
      s.px = s.sx + (s.tx - s.sx) * t;
      s.py = s.sy + (s.ty - s.sy) * t;
      if (t >= 1) s.phase = 'fuse';
      return true;
    }
    s.fuseT += delta;
    if (s.fuseT < s.fuseMs) return true;

    this.combat.damageInRadius(s.px, s.py, s.radius, s.damage, s.knockback, s.opts, TNT_MAX_TARGETS);
    this.effects.explosion(s.px, s.py, s.radius);
    return false;
  }

  /* ----------------------------- Impactos ----------------------------- */

  canHit(s, enemy) {
    const last = s.hitTimes.get(enemy);
    if (last === undefined) return true;
    return s.rehitMs > 0 && s.age - last >= s.rehitMs;
  }

  /** Golpea a los enemigos que toca. Devuelve true si el proyectil quedó "gastado". */
  hitEnemies(s, enemies) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.active) continue;
      const c = e.body.center;
      const dx = c.x - s.px;
      const dy = c.y - s.py;
      const reach = s.hitRadius + e.stats.hitRadius;
      if (dx * dx + dy * dy > reach * reach || !this.canHit(s, e)) continue;

      s.hitTimes.set(e, s.age);
      const len = Math.hypot(s.vx, s.vy) || 1;
      const kb = s.opts?.knockback ?? 120;
      this.combat.damageEnemy(e, s.damage, (s.vx / len) * kb, (s.vy / len) * kb, s.opts);

      if (s.kind === 'arrow' || s.kind === 'trident') {
        s.pierceLeft -= 1;
        if (s.pierceLeft < 0) return true;
      }
    }
    return false;
  }

  outOfWorld(s) {
    return s.px < 0 || s.py < 0 || s.px > this.bounds.width || s.py > this.bounds.height;
  }

  /* ----------------------------- Visual ----------------------------- */

  updateVisual(img, s, delta) {
    if (s.kind === 'tnt') {
      if (s.phase === 'throw') {
        const t = Math.min(1, s.age / s.throwMs);
        img.setPosition(s.px, s.py - 4 * 46 * t * (1 - t)); // arco de lanzamiento
        img.setRotation(t * 6);
      } else {
        // La mecha: parpadeo cada vez más rápido y el bloque se hincha
        const ratio = Math.min(1, s.fuseT / s.fuseMs);
        const period = 220 - 150 * ratio;
        if (Math.floor(s.fuseT / period) % 2) img.setTint(0xffffff);
        else img.clearTint();
        img.setPosition(s.px, s.py).setRotation(0).setScale(1 + 0.25 * ratio);
      }
      return;
    }

    img.setPosition(s.px, s.py);
    if (s.kind === 'disc') img.setRotation(img.rotation + 0.02 * delta);
    else if (s.kind === 'trident') img.setRotation(s.dir);

    if (s.trail) {
      s.trailT += delta;
      if (s.trailT >= TRAIL_EVERY_MS) {
        s.trailT = 0;
        this.effects.weaponTrail(s.px, s.py, s.trail);
      }
    }
  }

  remove(img) {
    img.setActive(false).setVisible(false);
    this.active -= 1;
  }

  clear() {
    for (const img of this.pool) if (img.active) this.remove(img);
  }
}
