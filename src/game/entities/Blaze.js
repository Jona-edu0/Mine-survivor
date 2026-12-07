import RangedEnemy from './RangedEnemy.js';
import { ENEMIES } from '../data/enemies.js';

export default class Blaze extends RangedEnemy {
  constructor(scene) {
    super(scene, ENEMIES.blaze, 0xff9a3c);
  }
}
