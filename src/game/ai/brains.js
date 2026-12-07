import { clamp } from '../utils/math.js';

/**
 * "Cerebros" de los enemigos: lógica de comportamiento SIN Phaser.
 * Cada `step(dt, dx, dy, dist)` recibe el tiempo (ms) y el vector hacia el
 * jugador, y devuelve la velocidad deseada en múltiplos de la velocidad base
 * del enemigo ({ vx, vy }) más información de estado para efectos visuales.
 */

const between = (rng, [min, max]) => min + (max - min) * rng();

/** Araña: zigzag lateral constante + embestidas rectas ocasionales. */
export class SpiderBrain {
  constructor(cfg, rng = Math.random) {
    this.cfg = cfg;
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.t = this.rng() * 10;
    this.lunge = 0;
    this.cooldown = between(this.rng, this.cfg.lungeCooldownMs) * 0.5;
  }

  get lunging() {
    return this.lunge > 0;
  }

  step(dt, dx, dy, dist) {
    if (dist < 1) return { vx: 0, vy: 0, lunging: false };
    const cfg = this.cfg;
    this.t += dt / 1000;
    const ux = dx / dist;
    const uy = dy / dist;

    let lunging = this.lunge > 0;
    if (lunging) {
      this.lunge -= dt;
    } else {
      this.cooldown -= dt;
      if (this.cooldown <= 0 && dist <= cfg.lungeRange) {
        this.lunge = cfg.lungeMs; // la embestida empieza en este mismo instante
        this.cooldown = between(this.rng, cfg.lungeCooldownMs);
        lunging = true;
      }
    }

    // Embestida: recta y más rápida. Si no, zigzag lateral.
    const mult = lunging ? cfg.lungeSpeedMult : 1;
    const weave = lunging ? 0 : Math.sin(this.t * Math.PI * 2 * cfg.weaveHz) * cfg.weaveAmp;
    // Perpendicular normalizada: el zigzag no aumenta la velocidad total
    const norm = mult / Math.sqrt(1 + weave * weave);
    return { vx: (ux - uy * weave) * norm, vy: (uy + ux * weave) * norm, lunging };
  }
}

/** Esqueleto: mantiene la distancia, se detiene a apuntar y dispara. */
export class SkeletonBrain {
  constructor(cfg, rng = Math.random) {
    this.cfg = cfg;
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.cooldown = this.cfg.cooldownMs * (0.3 + 0.5 * this.rng());
    this.aimLeft = 0;
    this.strafeDir = this.rng() < 0.5 ? -1 : 1;
    this.strafeLeft = 1500 + this.rng() * 1500;
  }

  get aiming() {
    return this.aimLeft > 0;
  }

  step(dt, dx, dy, dist) {
    const cfg = this.cfg;
    this.cooldown = Math.max(0, this.cooldown - dt);

    // Apuntando: quieto. Al terminar, dispara (la dirección se toma en ese instante).
    if (this.aimLeft > 0) {
      this.aimLeft -= dt;
      if (this.aimLeft <= 0) {
        this.cooldown = cfg.cooldownMs * (0.85 + 0.3 * this.rng());
        return { vx: 0, vy: 0, aiming: false, shoot: true };
      }
      return { vx: 0, vy: 0, aiming: true, shoot: false };
    }

    const d = dist || 1;
    const ux = dx / d;
    const uy = dy / d;
    let vx = 0;
    let vy = 0;
    if (dist < cfg.keepMin) {
      vx = -ux; // demasiado cerca: retrocede
      vy = -uy;
    } else if (dist > cfg.keepMax) {
      vx = ux; // demasiado lejos: se acerca
      vy = uy;
    } else {
      this.strafeLeft -= dt; // a buena distancia: se desplaza de lado
      if (this.strafeLeft <= 0) {
        this.strafeDir = -this.strafeDir;
        this.strafeLeft = 1500 + this.rng() * 1500;
      }
      vx = -uy * this.strafeDir * cfg.strafeMult;
      vy = ux * this.strafeDir * cfg.strafeMult;
    }

    if (this.cooldown <= 0 && dist <= cfg.shootRange) {
      this.aimLeft = cfg.windupMs; // se detiene en este mismo instante
      return { vx: 0, vy: 0, aiming: true, shoot: false };
    }
    return { vx, vy, aiming: false, shoot: false };
  }
}

/** Creeper: se acerca; cerca del jugador enciende la mecha y explota. */
export class CreeperBrain {
  constructor(cfg) {
    this.cfg = cfg;
    this.reset();
  }

  reset() {
    this.fuse = 0;
    this.fusing = false;
  }

  get fuseRatio() {
    return this.fusing ? Math.min(1, this.fuse / this.cfg.fuseMs) : 0;
  }

  step(dt, dx, dy, dist) {
    const cfg = this.cfg;
    if (!this.fusing) {
      if (dist > cfg.triggerRange) {
        const d = dist || 1;
        return { vx: dx / d, vy: dy / d, fusing: false, fuseRatio: 0, explode: false, aborted: false };
      }
      this.fusing = true;
      this.fuse = 0;
    }

    // Si el jugador se aleja lo suficiente, la mecha se apaga
    if (dist > cfg.abortRange) {
      this.reset();
      return { vx: 0, vy: 0, fusing: false, fuseRatio: 0, explode: false, aborted: true };
    }

    this.fuse += dt;
    if (this.fuse >= cfg.fuseMs) {
      this.reset();
      return { vx: 0, vy: 0, fusing: false, fuseRatio: 1, explode: true, aborted: false };
    }
    return { vx: 0, vy: 0, fusing: true, fuseRatio: this.fuseRatio, explode: false, aborted: false };
  }
}

/** Daño de la explosión a distancia `dist` del centro (0 si está fuera del radio). */
export function explosionDamage(dist, cfg, targetRadius = 0) {
  if (dist - targetRadius > cfg.radius) return 0;
  const t = clamp(dist / cfg.radius, 0, 1);
  return cfg.damage * (1 - cfg.falloff * t);
}

/** Cuerpo a cuerpo con golpe PREPARADO: se detiene, avisa y golpea si el jugador sigue a tu alcance. */
export class MeleeBrain {
  constructor(cfg, rng = Math.random) {
    this.cfg = cfg;
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.cooldown = this.cfg.cooldownMs * (0.3 + 0.4 * this.rng());
    this.windup = 0;
  }

  get winding() {
    return this.windup > 0;
  }

  step(dt, dx, dy, dist) {
    const cfg = this.cfg;
    this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.windup > 0) {
      this.windup -= dt;
      if (this.windup <= 0) {
        this.cooldown = cfg.cooldownMs;
        // El golpe solo alcanza si el jugador sigue dentro de `reach` en ese instante (se puede esquivar)
        return { vx: 0, vy: 0, winding: false, strike: true, hit: dist <= cfg.reach };
      }
      return { vx: 0, vy: 0, winding: true, strike: false, hit: false };
    }

    if (dist <= cfg.attackRange && this.cooldown <= 0) {
      this.windup = cfg.windupMs;
      return { vx: 0, vy: 0, winding: true, strike: false, hit: false };
    }
    const d = dist || 1;
    return { vx: dx / d, vy: dy / d, winding: false, strike: false, hit: false };
  }
}

/** Avanza a saltos: una pausa y un salto rápido hacia el jugador. */
export class HopBrain {
  constructor(cfg, rng = Math.random) {
    this.cfg = cfg;
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.t = this.rng() * (this.cfg.pauseMs + this.cfg.hopMs);
  }

  get hopping() {
    return this.t % (this.cfg.pauseMs + this.cfg.hopMs) >= this.cfg.pauseMs;
  }

  step(dt, dx, dy, dist) {
    this.t += dt;
    const hopping = this.hopping;
    if (!hopping || dist < 1) return { vx: 0, vy: 0, hopping };
    return { vx: (dx / dist) * this.cfg.hopMult, vy: (dy / dist) * this.cfg.hopMult, hopping };
  }
}

/** Enderman: golpe preparado + teletransporte con aviso junto al jugador. */
export class EndermanBrain {
  constructor(cfg, rng = Math.random) {
    this.cfg = cfg;
    this.rng = rng;
    this.melee = new MeleeBrain(cfg, rng);
    this.reset();
  }

  reset() {
    this.melee.reset();
    this.tpLeft = this.cfg.teleportMinMs + this.rng() * (this.cfg.teleportMaxMs - this.cfg.teleportMinMs);
    this.telegraph = 0;
    this.dest = null; // destino relativo al jugador { ox, oy }
  }

  get teleporting() {
    return this.telegraph > 0;
  }

  step(dt, dx, dy, dist) {
    const cfg = this.cfg;
    if (this.telegraph > 0) {
      this.telegraph -= dt;
      if (this.telegraph <= 0) {
        const dest = this.dest;
        this.dest = null;
        this.tpLeft = cfg.teleportMinMs + this.rng() * (cfg.teleportMaxMs - cfg.teleportMinMs);
        return { vx: 0, vy: 0, winding: false, strike: false, hit: false, teleportTo: dest, telegraph: false };
      }
      return { vx: 0, vy: 0, winding: false, strike: false, hit: false, teleportTo: null, telegraph: true, dest: this.dest };
    }

    const out = this.melee.step(dt, dx, dy, dist);
    this.tpLeft -= dt;
    if (this.tpLeft <= 0 && dist > cfg.teleportMinDist && !this.melee.winding) {
      const a = this.rng() * Math.PI * 2;
      const r = cfg.teleportDist[0] + this.rng() * (cfg.teleportDist[1] - cfg.teleportDist[0]);
      this.dest = { ox: Math.cos(a) * r, oy: Math.sin(a) * r };
      this.telegraph = cfg.telegraphMs;
      return { vx: 0, vy: 0, winding: false, strike: false, hit: false, teleportTo: null, telegraph: true, dest: this.dest };
    }
    return { ...out, teleportTo: null, telegraph: false };
  }
}
