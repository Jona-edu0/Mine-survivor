import { WORLD, DEPTH } from '../config.js';
import { generateLayout } from './WorldLayout.js';
import { mulberry32 } from '../utils/math.js';

/**
 * Construye (y reconstruye) el mapa de una dimensión: suelo, decoración, colisiones y peligros.
 * Los objetos `bounds`, `obstacleRects` y `hazards` conservan su identidad al reconstruir, así
 * los demás sistemas (que guardan la referencia) ven siempre el mundo actual.
 */
export default class WorldGenerator {
  constructor(scene) {
    this.scene = scene;
    this.obstacles = scene.physics.add.staticGroup();
    this.obstacleRects = []; // { x, y, w, h } centrados: para flechas y para elegir dónde aparecen enemigos
    this.hazards = []; // círculos { x, y, r } (lava)
    this.bounds = { width: WORLD.width, height: WORLD.height };
    this.cameraBounds = { x: 0, y: 0, width: WORLD.width, height: WORLD.height };
    this.objects = [];
  }

  track(obj) {
    this.objects.push(obj);
    return obj;
  }

  /** `cfg` = configuración de mundo de la dimensión (data/dimensions.js → world). */
  build(start, cfg = WORLD) {
    const { scene } = this;
    this.bounds.width = cfg.width;
    this.bounds.height = cfg.height;
    const pad = cfg.void ? cfg.padding ?? 400 : 0;
    this.cameraBounds = { x: -pad, y: -pad, width: cfg.width + pad * 2, height: cfg.height + pad * 2 };

    this.track(
      scene.add.tileSprite(0, 0, cfg.width, cfg.height, cfg.groundTexture ?? 'ground').setOrigin(0).setDepth(DEPTH.GROUND),
    );

    const seed = cfg.seed ?? Math.floor(Math.random() * 1e9);
    const rng = mulberry32(seed);
    if (cfg.void) this.buildVoid(cfg, pad, rng);

    for (const item of generateLayout(rng, cfg, start)) {
      switch (item.type) {
        case 'dirt':
        case 'stone':
          this.track(scene.add.image(item.x, item.y, item.key).setDepth(DEPTH.DECAL));
          break;
        case 'lava':
          this.track(scene.add.image(item.x, item.y, item.key).setDepth(DEPTH.DECAL));
          this.hazards.push({ x: item.x, y: item.y, r: item.r });
          break;
        case 'flower':
          this.track(scene.add.image(item.x, item.y, item.key).setOrigin(0.5, 1).setDepth(DEPTH.DECAL + 1));
          break;
        case 'bush':
          this.track(scene.add.image(item.x, item.y, item.key).setOrigin(0.5, 1).setDepth(item.y)); // sin colisión
          break;
        default:
          this.addSolid(cfg, item);
      }
    }
    return this;
  }

  /** El End: fragmentos de isla flotando en el vacío alrededor del mapa (solo decoración). */
  buildVoid(cfg, pad, rng) {
    for (let i = 0; i < 24; i++) {
      let x;
      let y;
      do {
        x = -pad + rng() * (cfg.width + pad * 2);
        y = -pad + rng() * (cfg.height + pad * 2);
      } while (x > -40 && y > -40 && x < cfg.width + 40 && y < cfg.height + 40);
      this.track(
        this.scene.add.image(x, y, 'island_chunk').setScale(0.7 + rng() * 1.1).setAlpha(0.9).setDepth(DEPTH.GROUND + 1),
      );
    }
  }

  /** Árbol, roca o mineral: sprite ordenado por Y + hitbox pequeña en la base. */
  addSolid(cfg, { type, key, x, y }) {
    const { scene } = this;
    this.track(scene.add.image(x, y, key).setOrigin(0.5, 1).setDepth(y));
    const c = (cfg.colliders ?? WORLD.colliders)[type];
    const zone = scene.add.zone(x, y - c.lift, c.w, c.h);
    scene.physics.add.existing(zone, true);
    this.obstacles.add(zone);
    this.obstacleRects.push({ x, y: y - c.lift, w: c.w, h: c.h });
  }

  /** Elimina todo el mapa actual (sin tocar los sistemas que lo referencian). */
  destroy() {
    for (const o of this.objects) o.destroy();
    this.objects = [];
    this.obstacles.clear(true, true);
    this.obstacleRects.length = 0;
    this.hazards.length = 0;
  }

  rebuild(start, cfg) {
    this.destroy();
    return this.build(start, cfg);
  }
}
