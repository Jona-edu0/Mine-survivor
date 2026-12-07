# Minecraft Survivors  ·  v0.5.2 (jefes, dimensiones y créditos)

Survival por hordas en vista cenital con estética pixel art inspirada en Minecraft.
Hecho con **Phaser 3 + Vite**. Todos los gráficos son provisionales y se generan por código.

## Ejecutar
```bash
npm install
npm run dev      # abre http://localhost:5173
npm test         # pruebas de la lógica pura (sin navegador)
npm run build    # build de producción en dist/
```
Añade `?debug` a la URL para ver las hitboxes de física y el contador de FPS / zombies.

## Instalar como aplicación (PWA)
Abre el sitio con una conexión segura (GitHub Pages usa HTTPS) y elige **Instalar aplicación** en el menú del navegador. En iPhone o iPad, usa Safari → **Compartir** → **Añadir a pantalla de inicio**. Tras la primera carga, el juego puede abrirse sin conexión; las actualizaciones esperan a que pulses **Actualizar** para no interrumpir una partida.

## Controles
WASD / Flechas: mover · ESC o P: pausa · Enter: jugar (menú) · R: reintentar (Game Over). En teléfono, juega en horizontal: mueve el joystick táctil y toca una tarjeta para elegir una mejora.

## Opciones (menú > Opciones)
Volumen (0-100%), sacudida de pantalla, números de daño, mostrar FPS, ocultar el joystick en PC y pantalla completa. Se guardan en `localStorage`.

## Sonido y efectos
Los sonidos se sintetizan con Web Audio (`utils/Sfx.js`), sin archivos de audio: espada, golpe, muerte de zombie, daño, game over, clics del menú y gruñidos ocasionales. El navegador exige un clic antes de reproducir audio, por lo que el primer sonido tras abrir la página puede tardar un instante. Viñeta roja al recibir daño y latido con poca vida, polvo al caminar. El juego se pausa solo si la ventana pierde el foco.

## Balance
Todo está en `config.js` (`PLAYER`, `ZOMBIE`, `SWORD`, `SPAWN`, `FEEDBACK`). `npm test` incluye comprobaciones de la curva de dificultad (`spawnProfile`) para detectar ajustes que rompan el equilibrio.

## Versiones
Cada entrega tiene un identificador `vMAYOR.MENOR.PARCHE` (ZIP `minecraft-survivors-vX.Y.Z.zip`, pie del menú y `package.json`). El historial está en `CHANGELOG.md`.

## Créditos (v0.5.2)
Menú principal → **Créditos**. Pantalla de estilo Minecraft con el título CECITE BROTHERS, desarrolladores, docente organizador e institución; los textos aparecen con una animación. Se vuelve con el botón "Volver al menú" (o ESC / ENTER / Retroceso). Para editar nombres: `src/game/data/credits.js` (el diseño se recalcula solo; `npm test` comprueba que todo quepa en pantalla). Escena: `scenes/CreditsScene.js`.

## Jefes y dimensiones (v0.5.0)
**Overworld → Nether → The End.** Cada dimensión tiene mapa, enemigos, ambiente, música y jefe propios. El jefe aparece a los **5 minutos** de estar en la dimensión (`BOSS_INTERVAL_MS` en `data/bosses.js`; cámbialo a `10 * 60 * 1000` para 10 min). Derrotarlo da una recompensa especial y abre el portal a la siguiente; derrotar al Ender Dragon muestra la pantalla de victoria.

- **Temporizador** (`BossSystem`): cuenta atrás con `delta` (se detiene solo con la pausa y los menús), aviso de 2,6 s al llegar, un único jefe a la vez, se para mientras hay jefe y se reinicia al entrar en otra dimensión. El HUD muestra el tiempo hasta el jefe y, en combate, su barra de vida con la fase.
- **Jefes** (`data/bosses.js` + `ai/bossController.js`): Warden (cuerpo a cuerpo y ondas), Wither (a distancia, cráneos y explosiones) y Ender Dragon (vuelo, embestidas y lluvia de meteoros). Cada uno tiene 3 fases según su vida; los ataques siguen un **patrón fijo** y avisan antes (círculo o franja en el suelo), así que se pueden esquivar. Las pruebas lo comprueban con un simulador.
- **Enemigos nuevos:** Piglin, Blaze, Ghast, Magma Cube (se divide), Enderman (se teletransporta con aviso) y Shulker (torreta). Lava en el Nether (daña por ticks).
- **Recompensas** (`data/bosses.js` → `rewards`, `RewardSystem`): experiencia, curación, nivel de arma, evolución si está disponible y una **reliquia** a elegir entre 3.
- **Transición** (`TransitionSystem`): fundido con portal, cambio de mapa con la pantalla tapada y mensaje "Entrando al ...". Se conserva todo el progreso del jugador.
- **Música ambiental procedural** por dimensión (`utils/Music.js`), con opción en Ajustes.
- **Probar rápido:** añade a la URL `?boss=20` (el jefe aparece a los 20 s) y/o `?dim=nether` / `?dim=end` (empezar en esa dimensión).
- **Añadir un jefe o una dimensión:** una entrada en `data/bosses.js` / `data/dimensions.js` (más su sprite, su clase y su textura).

## Armas, habilidades y evoluciones (v0.4.0)
- **6 armas, 4 ranuras:** Espada (barrido cercano), Arco (flechas), Hacha (golpe pesado en área con aturdimiento), Tridente (atraviesa enemigos, rayos), TNT (mecha y explosión en área) y Disco (va y vuelve). Cada partida combina armas distintas.
- **Niveles de arma** (`data/weapons.js`): 5 por arma, definidos como datos (`levels: [{ text, effects }]`). Cada arma lleva sus modificadores en un `PlayerStats` local y lee los globales (Fuerza, Prisa...) del mismo `PlayerStats` que las pasivas: no hay variables paralelas.
- **Menú de nivel:** ofrece arma nueva, mejora de arma, pasivas y evoluciones, filtrando lo que no se puede aplicar (ranuras llenas, armas al máximo, pasivas sin arma compatible). Una evolución disponible se ofrece siempre.
- **Pasivas** (`data/upgrades.js`): Fuerza, Prisa, Botas veloces, Vitalidad, Imán de XP, Sabiduría, Armadura, **Fortuna** (orbes de XP triples), **Llama** (fuego), **Multidisparo**, **Conductor** (rayos) y **Perforación**.
- **Evoluciones** (`data/evolutions.js`): arma al nivel máximo + pasiva requerida. Espada de fuego (Llama), Arco multishot (Multidisparo), Tridente de tormenta (Conductor Nv.2), Disco perforador (Perforación) y Hacha devastadora (Fuerza Nv.2).
- **Efectos al golpear** centralizados en `CombatSystem.damageEnemy` (fuego, rayos en cadena, aturdimiento): valen para cualquier arma.
- **Inventario:** compacto en el HUD (iconos, nivel, estrella dorada si evolucionó, contador de armas) y detallado en la pausa (nombres, niveles, habilidades y evoluciones).
- **Añadir un arma:** definición en `data/weapons.js`, sprite en `utils/spriteData.js`, clase que extienda `Weapon` y registro en `weapons/index.js`. **Añadir una evolución:** una entrada en `data/evolutions.js`.

## Oleadas y enemigos (v0.3.0)
- **Oleadas** (`systems/WaveSystem.js`): intro → oleada activa (con tiempo límite) → descanso → siguiente. Termina al eliminar a todos o al agotarse el tiempo. El HUD muestra número, enemigos restantes, temporizador y próxima oleada.
- **Aparición** (`systems/EnemySpawner.js`): topes totales y por tipo, anillo alrededor del jugador (nunca encima), fuera de obstáculos, con marca de aparición.
- **Enemigos** (`data/enemies.js` + `ai/brains.js`): Zombie (persigue), Spider (rápida, zigzag y embestida), Skeleton (mantiene distancia, apunta y dispara flechas que chocan con obstáculos), Creeper (mecha, zona de explosión visible, esquivable).
- **Dificultad central** (`systems/Difficulty.js` + `data/waves.js`): vida, daño, velocidad, tamaño de tanda y límite de enemigos según oleada y tiempo. Para ajustar el ritmo basta con editar `data/waves.js`.

## Progresión (etapa 2)
Derrotar zombies → los orbes de experiencia caen donde mueren → al acercarte vuelan hacia ti → al llenar la barra subes de nivel → la partida se pausa y eliges 1 de 3 mejoras.

- **Requisito de nivel:** `base + linear·n + curve·n^exponent` (`XP` en `config.js`): 15, 26, 39, 52, 67... Subir varios niveles de golpe es posible; se resuelven de uno en uno sin perder experiencia.
- **Mejoras** (`src/game/data/upgrades.js`, solo datos): Fuerza, Prisa, Botas veloces, Vitalidad, Imán de XP, Sabiduría, Armadura (requiere nivel 2) y Nivel de espada (requiere nivel 3). Cada una tiene varios niveles.
- **Añadir una mejora:** agrega un objeto a `UPGRADES` (id, nombre, icono, tipo, descripción, `levels`, requisitos). El menú, el HUD y las estadísticas la soportan sin tocar más código. Si es una estadística nueva, regístrala en `STAT_INFO` y léela donde corresponda (`PlayerStats`).
- **Enemigos más fuertes:** su vida (+12%/min) y velocidad (+5%/min, tope +30%) crecen con el tiempo (`SPAWN`).
- Durante el menú se pausan enemigos, ataques, tiempo y daño (la escena de juego queda pausada y visible detrás).

## Estructura
```
src/main.js                 arranque (espera a la fuente y crea Phaser.Game)
src/game/config.js          TODAS las constantes ajustables (jugador, zombie, espada, spawn, mundo)
src/game/phaserConfig.js    configuración de Phaser (escalado FIT 16:9, físicas)
src/game/scenes/            Boot, Menu, Game, Pause, LevelUp (menú de mejoras), GameOver
src/game/entities/          Player, Enemy (base compartida), Zombie
src/game/weapons/           Weapon (base), Sword, Bow, Axe, Trident, Tnt, Disc, index.js (registro)
src/game/systems/           Combat, Spawn, Effects, Experience (orbes), Upgrade, Weapon, Evolution, PlayerProjectiles, Inventory, EnemyManager (pool), WorldLayout (puro), WorldGenerator
src/game/data/              upgrades.js (definición de mejoras)
src/game/ui/                HUD, WeaponInventory, InventoryPanel, UpgradeCard, PixelButton, UIKit, FloatingTextPool
src/game/components/        Health, PlayerStats (modificadores), Progression (nivel/XP)
src/game/utils/             texturas por código, ajustes (localStorage), transiciones, matemáticas
public/assets/              images/ sprites/ audio/ (vacíos; Vite sirve public/ en /assets/...)
tests/logic.test.js         pruebas de lógica
```

## Cómo extender
- **Nuevo enemigo**: añade sus stats en `data/enemies.js`, su comportamiento en `ai/brains.js` (si es distinto), una clase que extienda `Enemy`, regístrala en `ENEMY_TYPES` (`EnemyManager.js`) e inclúyelo en `SPAWN_TABLE` (`data/waves.js`).
- **Nueva arma**: ver la sección «Armas, habilidades y evoluciones». `CombatSystem` ofrece búsqueda de objetivos, daño en arco/radio y efectos al golpear; `PlayerProjectiles` gestiona proyectiles.
- **Experiencia**: `CombatSystem` emite `enemy-killed` con `enemy.stats.xp`; solo falta un sistema que lo escuche.
- **Sprites reales**: cárgalos en `BootScene.preload()` con las mismas claves (`player_0`, `zombie_0`, ...).
