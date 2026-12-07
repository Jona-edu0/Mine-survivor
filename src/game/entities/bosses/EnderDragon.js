import Boss from './Boss.js';
import { BOSSES } from '../../data/bosses.js';

/** Jefe de su dimensión: todo su comportamiento está en data/bosses.js (BossController). */
export default class EnderDragon extends Boss {
  constructor(scene) {
    super(scene, BOSSES.ender_dragon);
  }
}
