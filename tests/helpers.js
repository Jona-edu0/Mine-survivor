// Ayudantes compartidos por las pruebas: ejecutor mínimo y objetos falsos (sin Phaser).

export function createRunner(label) {
  let passed = 0;
  return {
    test(name, fn) {
      try {
        fn();
        passed++;
        console.log(`  ok  ${name}`);
      } catch (err) {
        console.error(`FAIL  ${name}\n${err.stack}`);
        process.exitCode = 1;
      }
    },
    done() {
      console.log(`\n${passed} pruebas OK (${label})${process.exitCode ? ' — con fallos' : ''}`);
    },
  };
}

/** Emisor de eventos mínimo con la misma interfaz que usa el juego. */
export function makeBus() {
  const handlers = {};
  const log = [];
  return {
    log,
    on(name, fn, ctx) { (handlers[name] ??= []).push([fn, ctx]); },
    emit(name, ...args) {
      log.push([name, ...args]);
      (handlers[name] ?? []).forEach(([fn, ctx]) => fn.apply(ctx, args));
    },
    count(name) { return log.filter((e) => e[0] === name).length; },
  };
}

/** Imagen falsa con todos los métodos encadenables que usan los sistemas. */
export function fakeImage() {
  const o = {
    active: true, visible: true, x: 0, y: 0, scale: 1, alpha: 1, rotation: 0, tint: null, texture: { key: 'x' }, width: 60, height: 16,
    setOrigin() { return this; },
    destroy() {},
    setDepth() { return this; },
    setActive(v) { this.active = v; return this; },
    setVisible(v) { this.visible = v; return this; },
    setScale(v) { this.scale = v; return this; },
    setAlpha(v) { this.alpha = v; return this; },
    setRotation(v) { this.rotation = v; return this; },
    setPosition(x, y) { this.x = x; this.y = y; return this; },
    setTint(t) { this.tint = t; return this; },
    clearTint() { this.tint = null; return this; },
    setTexture(k) { this.texture = { key: k }; return this; },
    setFlipX() { return this; },
  };
  return o;
}

export const fakeScene = () => ({ add: { image: () => fakeImage() } });
