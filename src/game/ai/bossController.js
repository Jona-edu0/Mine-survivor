import { TAU } from '../utils/math.js';

/** Máximo de proyectiles de una sola salva (los jefes no inundan la pantalla). */
export const MAX_VOLLEY = 12;
const GOLDEN_ANGLE = 2.399963;

/**
 * Cerebro de un jefe, SIN Phaser (se puede probar por completo). Controla:
 *  - estados: entrada (invulnerable) → combate → muerte
 *  - FASES según la vida (cada una con su patrón de ataques, ritmo y velocidad)
 *  - ATAQUES como patrones deterministas: aviso (telégrafo) → ejecución → recuperación
 *  - movimiento ('chase' | 'orbit' | 'fly')
 *
 * `update(dt, c)` recibe el contexto { bx, by, px, py, cx, cy, healthRatio } y devuelve
 * { vx, vy, events }. La entidad solo traduce los eventos a efectos, daño y proyectiles:
 *   fightStart · phase · telegraph · strike · dash · volley · cancel · dying · dead
 */
export default class BossController {
  constructor(def, rng = Math.random) {
    this.def = def;
    this.rng = rng;
    this.state = 'entrance';
    this.stateT = 0;
    this.phaseIndex = 0;
    this.patternIndex = 0;
    this.restLeft = 0;
    this.attack = null;
    this.dash = null;
    this.theta = rng() * TAU; // posición angular durante el vuelo
    this.nextId = 1;
  }

  get phase() {
    return this.def.phases[this.phaseIndex];
  }

  get phaseNumber() {
    return this.phaseIndex + 1;
  }

  /** El jefe no recibe daño durante la entrada ni la muerte. */
  get invulnerable() {
    return this.state !== 'fight';
  }

  get dashing() {
    return this.dash !== null;
  }

  get attackId() {
    return this.attack ? this.attack.id : null;
  }

  update(dt, c) {
    const events = [];
    let vx = 0;
    let vy = 0;

    if (this.state === 'entrance') {
      this.stateT += dt;
      if (this.stateT >= this.def.entranceMs) {
        this.state = 'fight';
        this.stateT = 0;
        this.restLeft = this.phase.restMs;
        events.push({ type: 'fightStart' });
        events.push({ type: 'phase', index: 0, number: 1, phase: this.phase });
      }
    } else if (this.state === 'fight') {
      if (c.healthRatio <= 0) return this.beginDeath(events);
      this.checkPhases(c, events);
      if (this.attack) {
        ({ vx, vy } = this.updateAttack(dt, c, events));
      } else {
        ({ vx, vy } = this.movement(dt, c));
        this.restLeft -= dt;
        if (this.restLeft <= 0) this.nextAction(c, events);
      }
    } else if (this.state === 'dying') {
      this.stateT += dt;
      if (this.stateT >= this.def.deathMs) {
        this.state = 'dead';
        events.push({ type: 'dead' });
      }
    }
    return { vx, vy, events };
  }

  /* ----------------------------- Fases ----------------------------- */

  checkPhases(c, events) {
    const phases = this.def.phases;
    while (this.phaseIndex + 1 < phases.length && c.healthRatio <= phases[this.phaseIndex + 1].from) {
      this.phaseIndex += 1;
      this.patternIndex = 0;
      if (this.attack) events.push({ type: 'cancel' });
      this.attack = null;
      this.dash = null;
      this.restLeft = this.def.phaseChangeMs; // respiro al cambiar de fase
      events.push({ type: 'phase', index: this.phaseIndex, number: this.phaseIndex + 1, phase: this.phase });
    }
  }

  beginDeath(events) {
    this.state = 'dying';
    this.stateT = 0;
    this.attack = null;
    this.dash = null;
    events.push({ type: 'cancel' });
    events.push({ type: 'dying' });
    return { vx: 0, vy: 0, events };
  }

  /* ----------------------------- Ataques ----------------------------- */

  nextAction(c, events) {
    const pattern = this.phase.pattern;
    const id = pattern[this.patternIndex % pattern.length];
    this.patternIndex += 1;
    if (id === 'rest') {
      this.restLeft = this.phase.restMs;
      return;
    }
    this.startAttack(id, c, events);
  }

  startAttack(id, c, events) {
    const a = this.def.attacks[id];
    const aid = this.nextId++;
    const at = { id, aid, def: a, t: 0, stage: 'windup', x: c.bx, y: c.by, angle: 0, zones: null };
    this.attack = at;

    if (a.kind === 'slam') {
      at.x = a.center === 'player' ? c.px : c.bx;
      at.y = a.center === 'player' ? c.py : c.by;
      events.push({ type: 'telegraph', aid, shape: 'circle', x: at.x, y: at.y, radius: a.radius, ms: a.windupMs, attack: id });
    } else if (a.kind === 'charge') {
      at.angle = Math.atan2(c.py - c.by, c.px - c.bx); // la dirección se FIJA aquí: se puede esquivar de lado
      const length = (a.speed * a.durationMs) / 1000;
      events.push({ type: 'telegraph', aid, shape: 'line', x: c.bx, y: c.by, angle: at.angle, length, width: a.width, ms: a.windupMs, attack: id });
    } else if (a.kind === 'volley') {
      events.push({ type: 'telegraph', aid, shape: 'aura', ms: a.windupMs, attack: id });
    } else if (a.kind === 'barrage') {
      // Zonas repartidas alrededor de la posición del jugador (la primera, justo encima): explotan en secuencia
      at.zones = [];
      for (let i = 0; i < a.count; i++) {
        const r = i === 0 ? 0 : a.spread * Math.sqrt(i / a.count);
        const ang = i * GOLDEN_ANGLE;
        const zone = { x: c.px + Math.cos(ang) * r, y: c.py + Math.sin(ang) * r, at: a.windupMs + i * a.stagger, done: false };
        at.zones.push(zone);
        events.push({ type: 'telegraph', aid: this.nextId++, shape: 'circle', x: zone.x, y: zone.y, radius: a.radius, ms: zone.at, attack: id });
      }
    }
  }

  updateAttack(dt, c, events) {
    const at = this.attack;
    const a = at.def;
    at.t += dt;
    let vx = 0;
    let vy = 0;
    // Mientras avisa una embestida se queda QUIETO: así el aviso dibujado coincide con el recorrido real
    const holdStill = a.kind === 'charge' && at.stage === 'windup';
    if (this.def.moveWhileAttacking && at.stage !== 'dash' && !holdStill) ({ vx, vy } = this.movement(dt, c));

    if (at.stage === 'windup') {
      if (a.kind === 'barrage') {
        for (const z of at.zones) {
          if (!z.done && at.t >= z.at) {
            z.done = true;
            events.push({ type: 'strike', attack: at.id, shape: 'circle', x: z.x, y: z.y, radius: a.radius, damage: a.damage });
          }
        }
        if (at.zones.every((z) => z.done)) this.enterRecover(at);
      } else if (at.t >= a.windupMs) {
        this.execute(at, c, events);
      }
    } else if (at.stage === 'dash') {
      vx = this.dash.dx * this.dash.speed;
      vy = this.dash.dy * this.dash.speed;
      this.dash.left -= dt;
      if (this.dash.left <= 0) {
        this.dash = null;
        this.enterRecover(at);
      }
    } else if (at.t >= (a.recoverMs ?? 400)) {
      this.attack = null;
      this.restLeft = 250;
    }
    return { vx, vy };
  }

  enterRecover(at) {
    at.stage = 'recover';
    at.t = 0;
  }

  execute(at, c, events) {
    const a = at.def;
    if (a.kind === 'slam') {
      events.push({ type: 'strike', attack: at.id, shape: 'circle', x: at.x, y: at.y, radius: a.radius, damage: a.damage });
      this.enterRecover(at);
    } else if (a.kind === 'charge') {
      at.stage = 'dash';
      this.dash = { dx: Math.cos(at.angle), dy: Math.sin(at.angle), speed: a.speed, left: a.durationMs, damage: a.damage };
      events.push({ type: 'dash', attack: at.id, angle: at.angle, speed: a.speed, ms: a.durationMs, damage: a.damage });
    } else if (a.kind === 'volley') {
      events.push({ type: 'volley', x: c.bx, y: c.by, projectiles: this.buildVolley(a, c) });
      this.enterRecover(at);
    }
  }

  buildVolley(a, c) {
    const base = Math.atan2(c.py - c.by, c.px - c.bx);
    const n = Math.min(MAX_VOLLEY, a.count);
    const list = [];
    for (let i = 0; i < n; i++) {
      const angle = a.ring ? base + (i / n) * TAU : base + (i - (n - 1) / 2) * ((a.spreadDeg * Math.PI) / 180);
      list.push({ angle, speed: a.speed, damage: a.damage, texture: a.texture, radius: a.radius, range: a.range, explode: a.explode ?? null });
    }
    return list;
  }

  /* ----------------------------- Movimiento ----------------------------- */

  movement(dt, c) {
    const def = this.def;
    const speed = def.speed * this.phase.speedMult;
    const dx = c.px - c.bx;
    const dy = c.py - c.by;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;

    if (def.moveMode === 'chase') {
      if (dist <= def.hitRadius + 24) return { vx: 0, vy: 0 };
      return { vx: ux * speed, vy: uy * speed };
    }
    if (def.moveMode === 'orbit') {
      if (dist < def.keepMin) return { vx: -ux * speed, vy: -uy * speed };
      if (dist > def.keepMax) return { vx: ux * speed, vy: uy * speed };
      return { vx: -uy * speed * 0.7, vy: ux * speed * 0.7 }; // se desplaza en círculo alrededor del jugador
    }
    // 'fly': recorre una órbita alrededor del centro de la arena
    this.theta += (def.flyOmega * this.phase.speedMult * dt) / 1000;
    const ex = c.cx + Math.cos(this.theta) * def.flyRadius - c.bx;
    const ey = c.cy + Math.sin(this.theta) * def.flyRadius - c.by;
    const d = Math.hypot(ex, ey) || 1;
    const s = Math.min(speed, d * 3);
    return { vx: (ex / d) * s, vy: (ey / d) * s };
  }
}
