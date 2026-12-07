import Enemy from './Enemy.js';
import { ENEMIES } from '../data/enemies.js';

/** Zombie: lento, resistente y persigue en línea recta (comportamiento base). */
export default class Zombie extends Enemy {
  constructor(scene) {
    super(scene, ENEMIES.zombie);
  }
}
