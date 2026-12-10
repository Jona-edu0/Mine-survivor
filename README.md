# Minecraft Survivors  ·  v0.8.0

Videojuego web de supervivencia por hordas, en vista 2D desde arriba y con estética pixel art inspirada en Minecraft. Sobrevives a oleadas de enemigos, subes de nivel, combinas armas y habilidades, derrotas a un jefe en cada dimensión y viajas del **Overworld** al **Nether** y a **The End** para vencer al **Ender Dragon**.

Desarrollado por **CECITE BROTHERS** (ver [Créditos](#créditos)).

> Proyecto inspirado en Minecraft y en Vampire Survivors. No está afiliado ni respaldado por Mojang, Microsoft ni los autores de esos juegos. Todos los gráficos y sonidos son originales (ver [Recursos](#recursos-utilizados)).

## Ejecutar

Requisitos: [Node.js](https://nodejs.org) 18 o superior y un navegador moderno (Chrome, Edge, Firefox).

```bash
npm install        # solo la primera vez
npm run dev        # abre http://localhost:5173
npm run build      # genera la versión publicable en dist/
npm run preview    # prueba la versión de dist/
npm test           # ejecuta las pruebas de lógica
```

La carpeta `dist/` generada por `npm run build` es un sitio estático (usa rutas relativas): se puede subir tal cual a GitHub Pages, Netlify, itch.io o cualquier servidor web.

La fuente pixel (Press Start 2P) se descarga de Google Fonts; sin conexión el juego usa una fuente monoespaciada de respaldo y sigue funcionando.

## Instalar y jugar sin conexión

El sitio es una PWA: publícalo en HTTPS (o pruébalo en `localhost`) y usa **Instalar aplicación** en el menú de Chrome o Edge. En Android también se puede añadir a la pantalla de inicio. Después de la primera visita en línea, el juego y sus recursos del mismo sitio quedan en caché para jugar sin conexión. La app instalada solicita orientación horizontal y se actualiza automáticamente cuando hay una nueva versión.

## Controles

| Acción | Teclado | Pantalla táctil |
|---|---|---|
| Moverte | WASD o flechas (configurable en Opciones) | Arrastrar el joystick virtual de la izquierda |
| Atacar | Automático (las armas apuntan solas) | Automático |
| Pausa | ESC o P (también al cambiar de pestaña) | Botón **II** |
| Elegir mejora o recompensa | Clic / toque en la tarjeta | Toca una tarjeta |
| Tutorial por páginas | Flechas ← → o ENTER | Botones |

## Cómo se juega

- **Experiencia y niveles:** los enemigos sueltan orbes de experiencia. Al subir de nivel eliges 1 de 3 mejoras: armas nuevas, mejoras de arma o habilidades pasivas.
- **Armas:** hasta 4 a la vez entre 6 (Espada, Arco, Hacha, Tridente, TNT y Disco), cada una con 5 niveles. Con una pasiva concreta, un arma al máximo **evoluciona** (hay 5 evoluciones).
- **Enemigos y oleadas:** aparecen de forma **continua** (Zombie, Araña, Esqueleto, Creeper; Piglin, Blaze, Ghast, Magma Cube; Enderman, Shulker). Cada 40 s empieza una oleada más fuerte, con enemigos nuevos, y cada 3 oleadas llega una **horda**. Algunos enemigos son **variantes** de color (Resistente, Veloz, Salvaje, Sabio) o **élites** doradas con mucha más experiencia.
- **Dificultad adaptativa:** además del tiempo, los enemigos se endurecen según tu poder (nivel, daño, armas, mejoras, vida y defensa), con rendimientos decrecientes y topes para que nunca sea imposible. El máximo de enemigos a la vez baja con la calidad gráfica.
- **Jefes:** cada 5 minutos en una dimensión aparece uno (Warden, Wither, Ender Dragon), con 3 fases y ataques que se anuncian en el suelo. Al vencerlo eliges una recompensa (incluye reliquias) y viajas por un portal a la siguiente dimensión.
- **Objetivo final:** derrotar al Ender Dragon en The End.
- **Récords:** el mejor tiempo y la victoria más rápida se guardan en el navegador (`localStorage`).

Para probar rápido (solo desarrollo): añade a la URL `?boss=20` (el jefe aparece a los 20 s), `?dim=nether` o `?dim=end` (empezar en esa dimensión), `?waves=classic` (oleadas clásicas en lugar de aparición continua), `?touch` (mostrar la palanca táctil) o `?debug`.

## Opciones

Menú principal → **Opciones**, o **Configuración** desde la pausa. Se guardan automáticamente y se conservan al cerrar el navegador.

- **Audio:** volumen general, de música y de efectos.
- **Gráficos:** calidad (Baja/Media/Alta, controla la cantidad de partículas), partículas ambientales, sacudida de pantalla, números de daño, contador de FPS y pantalla completa.
- **Controles:** WASD + flechas, solo WASD o solo flechas. Botón **Restablecer** (conserva los récords).
- **Móvil:** juega con el teléfono en horizontal; en vertical aparece un aviso para girarlo. El juego se escala para mostrar el campo completo en el navegador sin recortar los bordes; en pantallas con otra proporción puede dejar márgenes. El joystick táctil se puede ocultar desde **Opciones → Controles**; WASD y flechas siguen disponibles.

## Sonido

No se usa ningún archivo de audio: todos los efectos y la música se **sintetizan en tiempo real** con la Web Audio API (`utils/Sfx.js`, `utils/Music.js`). Hay música distinta para el menú, el Overworld, el Nether, The End y los combates contra jefes. Los navegadores bloquean el audio hasta el primer clic o tecla: es normal.

## Estructura del proyecto

```
src/main.js                      Arranque, escenas y registro de la PWA
src/game/config.js               Constantes globales (tamaño, versión, escenas, colores, capas)
src/game/phaserConfig.js         Configuración de Phaser (escalado FIT, físicas)
src/game/scenes/                 Pantallas: Boot, Menu, HowTo, Options, Credits, Game, Pause, LevelUp, GameOver, Victory
src/game/entities/               Jugador, enemigos y jefes (entities/bosses/)
src/game/systems/                Combate, oleadas, armas, mejoras, jefes, dimensiones, efectos, mundo...
src/game/ai/                     Comportamiento de enemigos (brains.js) y fases de jefes (bossController.js), sin Phaser
src/game/weapons/                Una clase por arma
src/game/components/             Vida, estadísticas del jugador, progresión
src/game/data/                   Datos configurables: enemigos, oleadas, aparición continua (spawning.js), armas, mejoras, jefes, dimensiones, tutorial, créditos
src/game/ui/                     HUD, botones, paneles, fondo animado, controles táctiles y diseños de texto
src/game/utils/                  Audio (Sfx, Music), ajustes, calidad gráfica, texturas y sprites generados por código
tests/                           Pruebas automáticas (Node, sin navegador)
public/assets/                   Carpeta para recursos estáticos adicionales
public/icons/                    Iconos de instalación PWA
```

Para añadir contenido casi siempre basta con editar `src/game/data/`: un enemigo nuevo (`enemies.js`), un arma (`weapons.js`), un jefe (`bosses.js`), una dimensión (`dimensions.js`), una página del tutorial (`tutorial.js`) o los créditos (`credits.js`).

## Pruebas

`npm test` ejecuta 7 suites con Node (sin navegador): lógica general, oleadas y enemigos, armas y evoluciones, jefes y dimensiones, créditos, acabado final (ajustes, calidad, controles, tutorial, sonidos y auditoría de fugas) y aparición continua (ritmo, hordas, variantes, escalado y topes, con simulaciones de partidas de 20 minutos). Comprueban reglas, balance, que los esquemas de datos sean coherentes y que cada pantalla quepa en 960×540.

Importante: son pruebas de **lógica**. La experiencia real (fluidez, sensación de combate, aspecto con la fuente pixel y los controles táctiles en un móvil) hay que probarla jugando en el navegador.

## Créditos

**CECITE BROTHERS**

- **Desarrolladores:** Brandon Ulises Meléndrez Angulo y Jonathan Eduardo López Leal
- **Docente organizador del concurso:** Jacobo Gaxiola Montoya
- **Institución educativa:** CECyTE Alhuey (Colegio de Estudios Científicos y Tecnológicos del Estado de Sinaloa)

Se ven dentro del juego en Menú → **Créditos** (se editan en `src/game/data/credits.js`).

## Recursos utilizados

| Recurso | Origen | Licencia |
|---|---|---|
| Gráficos y sprites | Dibujados por código (`utils/spriteData.js`, `utils/TextureFactory.js`); no hay imágenes externas | Originales del proyecto |
| Efectos de sonido y música | Sintetizados por código con Web Audio; no hay archivos de audio | Originales del proyecto |
| [Phaser 3](https://phaser.io) | Motor de juego | MIT |
| [Vite](https://vitejs.dev) | Herramienta de desarrollo y empaquetado | MIT |
| [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) | Fuente de Google Fonts | SIL Open Font License 1.1 |

Los nombres de criaturas y dimensiones (Zombie, Creeper, Nether, Ender Dragon...) son un homenaje a Minecraft; no se usa ningún recurso oficial de Mojang ni de Microsoft.

## Declaración de uso de Inteligencia Artificial

Este proyecto se desarrolló con la **asistencia de una herramienta de Inteligencia Artificial** (Claude, de Anthropic) que generó y revisó código, pruebas y documentación a partir de las instrucciones del equipo. Los gráficos y sonidos no proceden de generadores de imágenes ni de audio: los crea el propio código del juego.

> Equipo: confirmen y ajusten este apartado a las reglas del concurso (por ejemplo, qué partes dirigieron, revisaron o modificaron ustedes) antes de entregarlo.

## Limitaciones conocidas

- No hay sistema de guardado de partidas (solo se guardan ajustes y récords), por eso el menú no tiene "Continuar".
- Las teclas se pueden elegir entre tres esquemas, pero no reasignar una a una.
- Los controles táctiles están implementados y probados con simulaciones, pero no en un dispositivo real.
- Sin conexión a internet la fuente pixel se sustituye por una monoespaciada.

## Versiones

Consulta [CHANGELOG.md](CHANGELOG.md).
