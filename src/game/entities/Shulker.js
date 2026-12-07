import RangedEnemy from './RangedEnemy.js';
import { ENEMIES } from '../data/enemies.js';

export default class Shulker extends RangedEnemy {
  constructor(scene) {
    super(scene, ENEMIES.shulker, 0xffffff);
  }
}
