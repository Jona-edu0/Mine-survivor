import RangedEnemy from './RangedEnemy.js';
import { ENEMIES } from '../data/enemies.js';

export default class Ghast extends RangedEnemy {
  constructor(scene) {
    super(scene, ENEMIES.ghast, 0xff6a6a);
  }
}
