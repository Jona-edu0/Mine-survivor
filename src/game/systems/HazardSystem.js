import { PLAYER } from '../config.js';

/** Peligros del suelo (lava): daño periódico al jugador mientras está dentro. */
export default class HazardSystem {
  constructor({ player, combat, hazards = [], damage = 6, tickMs = 450 }) {
    this.player = player;
    this.combat = combat;
    this.hazards = hazards; // círculos { x, y, r } (lista compartida: se rellena al construir el mundo)
    this.damage = damage;
    this.tickMs = tickMs;
    this.cooldown = 0;
    this.inside = false;
  }

  update(delta) {
    this.cooldown = Math.max(0, this.cooldown - delta);
    const c = this.player.body.center;
    this.inside = false;
    for (const h of this.hazards) {
      const dx = c.x - h.x;
      const dy = c.y - h.y;
      const reach = h.r + PLAYER.hitRadius * 0.4;
      if (dx * dx + dy * dy <= reach * reach) {
        this.inside = true;
        break;
      }
    }
    if (this.inside && this.cooldown <= 0) {
      this.combat.damagePlayer(this.damage);
      this.cooldown = this.tickMs;
    }
  }
}
