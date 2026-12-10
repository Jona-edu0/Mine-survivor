import Zombie from '../entities/Zombie.js';
import Spider from '../entities/Spider.js';
import Skeleton from '../entities/Skeleton.js';
import Creeper from '../entities/Creeper.js';
import Piglin from '../entities/Piglin.js';
import Blaze from '../entities/Blaze.js';
import Ghast from '../entities/Ghast.js';
import { MagmaCube, MagmaCubeSmall } from '../entities/MagmaCube.js';
import Enderman from '../entities/Enderman.js';
import Shulker from '../entities/Shulker.js';
import { TYPE_CAPS } from '../data/waves.js';
import Warden from '../entities/bosses/Warden.js';
import Wither from '../entities/bosses/Wither.js';
import EnderDragon from '../entities/bosses/EnderDragon.js';

/** Registro de tipos: añade aquí los enemigos futuros. */
export const ENEMY_TYPES = {
  zombie: Zombie,
  spider: Spider,
  skeleton: Skeleton,
  creeper: Creeper,
  piglin: Piglin,
  blaze: Blaze,
  ghast: Ghast,
  magma_cube: MagmaCube,
  magma_cube_small: MagmaCubeSmall,
  enderman: Enderman,
  shulker: Shulker,
  warden: Warden,
  wither: Wither,
  ender_dragon: EnderDragon,
};

/**
 * Administra el pool de enemigos: reutiliza los inactivos en vez de crear
 * objetos nuevos, para soportar grandes cantidades sin recolección de basura.
 */
export default class EnemyManager {
  constructor(scene, maxEnemies = 300) {
    this.scene = scene;
    this.maxEnemies = maxEnemies;
    this.ctx = { enemies: this }; // sistemas compartidos con los enemigos (los completa setContext)
    this.queued = []; // apariciones diferidas (crías de Magma Cube)
    this.group = scene.physics.add.group({ collideWorldBounds: true });
    // Separación suave entre zombies para que no se apilen en un punto
    scene.physics.add.collider(this.group, this.group);
  }

  /** Entrega a los enemigos acceso a los sistemas que necesitan (efectos, combate, proyectiles, bus). */
  setContext(ctx) {
    Object.assign(this.ctx, ctx);
  }

  spawn(typeId, x, y, mods) {
    const Type = ENEMY_TYPES[typeId];
    if (!Type) throw new Error(`Tipo de enemigo desconocido: ${typeId}`);

    const list = this.group.getChildren();
    let enemy = null;
    for (let i = 0; i < list.length; i++) {
      if (!list[i].active && list[i].typeId === typeId) {
        enemy = list[i];
        break;
      }
    }
    if (!enemy) {
      if (list.length >= this.maxEnemies) return null;
      enemy = new Type(this.scene);
      enemy.ctx = this.ctx;
      this.group.add(enemy);
    }
    return enemy.spawn(x, y, mods);
  }

  /** Aparición diferida: se procesa al inicio del siguiente update (no durante un golpe en curso). */
  queueSpawn(typeId, x, y, mods) {
    this.queued.push({ typeId, x, y, mods });
  }

  /** Retira a todos los enemigos normales (al llegar un jefe). Los jefes se respetan. */
  despawnAll() {
    this.queued.length = 0;
    const list = this.group.getChildren();
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.active || e.isBoss) continue;
      this.ctx.effects?.deathGhost(e);
      e.despawn();
      this.ctx.bus?.emit('enemy-removed', e);
    }
  }

  countActiveByType(typeId) {
    const list = this.group.getChildren();
    let n = 0;
    for (let i = 0; i < list.length; i++) if (list[i].active && list[i].typeId === typeId) n++;
    return n;
  }

  /** Élites vivos (para respetar el tope de élites del SpawnDirector). */
  countElite() {
    const list = this.group.getChildren();
    let n = 0;
    for (let i = 0; i < list.length; i++) if (list[i].active && list[i].isElite) n++;
    return n;
  }

  get activeCount() {
    return this.group.countActive(true);
  }

  update(time, target, delta) {
    while (this.queued.length) {
      const q = this.queued.pop();
      if (this.countActiveByType(q.typeId) >= (TYPE_CAPS[q.typeId] ?? Infinity)) continue; // las crías respetan el tope
      this.spawn(q.typeId, q.x, q.y, q.mods);
    }
    const list = this.group.getChildren();
    for (let i = 0; i < list.length; i++) {
      if (list[i].active) list[i].tick(time, target, delta);
    }
  }
}
