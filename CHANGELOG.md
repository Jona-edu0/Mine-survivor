# Historial de versiones

Formato de identificador: `vMAYOR.MENOR.PARCHE`. Cada entrega se empaqueta como
`minecraft-survivors-vX.Y.Z.zip` y la versión se muestra en el menú del juego.
La versión vive en `package.json` y en `GAME.VERSION` (`src/game/config.js`);
`npm test` comprueba que coincidan y que exista su entrada en este archivo.

## [v0.8.0] - Enemigos: aparición continua, escalado adaptativo y variantes
(Bloque 1 del Prompt 5. La economía de esmeraldas llega en la v0.9.0 y las armas nuevas en la v1.0.0.)
- **Aparición continua** (`systems/SpawnDirector.js`): los enemigos aparecen sin parar con un ritmo que crece con la partida (de ~0,5 a ~2,6 por segundo, con tope absoluto). Cada 40 s empieza una "oleada" (etapa) que sube la dificultad y puede traer enemigos nuevos (garantizados al empezar). Las oleadas clásicas siguen disponibles con `?waves=classic` en la URL.
- **Hordas:** cada 3 etapas hay un momento de mayor intensidad (aviso, ritmo doble, más élites). El HUD muestra "¡HORDA INMINENTE!" y "¡HORDA!".
- **Direcciones:** los enemigos llegan dispersos, en chorro, desde dos lados o rodeando al jugador, y el patrón cambia cada pocos segundos.
- **Escalado adaptativo** (`PlayerPower`, `Difficulty`): vida, daño, velocidad y ritmo de aparición dependen del tiempo, la dimensión y el poder del jugador (nivel, daño, velocidad de ataque, armas, mejoras, vida y defensa), con rendimientos decrecientes y topes duros. La experiencia que da cada enemigo NO depende del poder del jugador.
- **Variantes** (`data/spawning.js`): Resistente, Veloz, Salvaje y Sabio, más **Élite** (dorado, grande, resistente, mucha XP). Cada una tiene su color y tamaño. Tienen recompensa de esmeraldas preparada para la v0.9.0.
- **Rendimiento:** tope de enemigos vivos (hasta 113, 140 como máximo absoluto) que baja con la calidad gráfica (70 % en Baja, 85 % en Media); si un tipo está al tope se prueba con otros, y si no se puede aparecer no se acumulan ráfagas.
- **Experiencia para partidas largas:** a partir del nivel 15 cada nivel exige algo más (los primeros niveles no cambian). Cuando no quedan mejoras normales siguen saliendo tres opciones útiles (Festín, Vigor y Piedra de afilar).
- Tutorial actualizado. Nueva suite `tests/spawning.test.js` (23 pruebas).

## [v0.6.0] - Acabado final: interfaz, audio, efectos y estabilidad
**Interfaz**
- Menú principal rediseñado: entrada animada del título y los botones, efecto al pasar el cursor (todos los botones), récords visibles y música propia. El fondo animado se comparte entre pantallas (`ui/Backdrop.js`).
- Nueva pantalla de **Opciones** con pestañas (Audio, Gráficos, Controles), accesible desde el menú y desde la pausa: volumen general, de música y de efectos, calidad gráfica, partículas ambientales, sacudida, números de daño, FPS, pantalla completa y esquema de teclas (WASD + flechas / solo WASD / solo flechas). Todo se guarda en el navegador.
- Nuevo **Cómo jugar** por páginas (`data/tutorial.js`) y tutorial opcional la primera vez que se pulsa Jugar (se puede saltar y no se repite).
- Pausa con **Configuración**: abre Opciones encima sin reanudar la partida.
- Game Over y Victoria: estadísticas de combate (daño infligido y recibido, golpe más fuerte, vida recuperada), armas usadas y animación de entrada.

**Jugador y efectos**
- Flecha de dirección, pulso al atacar y efecto de curación (cruces, número verde y sonido).
- Calidad gráfica Baja/Media/Alta: controla la cantidad de partículas de efectos y del ambiente desde un único punto.
- El Overworld tiene ahora luz cálida y hojas flotando (antes no tenía ambiente).
- Controles táctiles: palanca virtual en pantallas táctiles (`?touch` en la URL para probarla en PC).

**Audio**
- Volúmenes separados (general × música × efectos). Música propia para el menú y para los combates contra jefes, además de la de cada dimensión. Sonido de curación.
- Corrección: la música sonaba muy baja y la del Nether usaba notas casi inaudibles en altavoces pequeños; el audio se reanuda con el primer clic o tecla.

**Estabilidad**
- Corrección: el volumen de música por defecto no coincidía con ningún paso del selector y el primer clic la silenciaba.
- Nueva suite `tests/polish.test.js` (ajustes, calidad, controles, tutorial, escenas, sonidos y auditoría de fugas de listeners/temporizadores).
- README completo para el concurso.

## [v0.5.2] - Pantalla de Créditos
- Nueva escena de Créditos (`CreditsScene`) con el título CECITE BROTHERS, desarrolladores, docente organizador e institución, en estilo pixel art de Minecraft y con animación de aparición.
- Botón "Créditos" en el menú principal y botón "Volver al menú" (también con ESC, ENTER o Retroceso).
- Contenido editable en `data/credits.js`; el diseño se calcula en `ui/creditsLayout.js` (probado para que todo quepa en 960×540 y se adapte a cualquier pantalla con el escalado existente).
- No cambia ninguna mecánica, arma ni sistema.

## [v0.5.1] - Corrección de audio
- La música ambiental sonaba muy baja (unos 14 dB por debajo de los efectos): se sube su volumen y el de cada capa.
- La música del Nether usaba notas de 55-82 Hz, casi inaudibles en altavoces de portátil: ahora suena una octava más alta.
- El audio se reanuda con el primer clic, toque o tecla (`Sfx.unlock` / `Music.unlock`), aunque el navegador lo haya bloqueado al cargar.

## [v0.5.0] - Jefes, dimensiones y progresión del mundo
- Progresión Overworld → Nether → The End, cada dimensión con mapa, enemigos, ambiente, música y jefe propios (`data/dimensions.js`, `DimensionSystem`).
- Jefes: Warden, Wither y Ender Dragon con fases, ataques en patrón con aviso previo y barra de vida (`data/bosses.js`, `BossController`, `BossSystem`).
- Temporizador de jefe configurable (`BOSS_INTERVAL_MS`: 5 min por defecto), reinicio por dimensión y parada mientras hay jefe.
- Nuevos enemigos: Piglin, Blaze, Ghast, Magma Cube (se divide), Enderman (teletransporte) y Shulker.
- Recompensas de jefe configurables (experiencia, curación, nivel de arma, evolución y reliquias exclusivas).
- Transiciones con portal que conservan todo el progreso del jugador; pantalla de victoria final.
- Dificultad con multiplicador por dimensión; lava como peligro en el Nether.

## [v0.4.0] - Armas, habilidades y evoluciones
- Sistema de armas modular (`WeaponSystem`): hasta 4 armas equipadas a la vez de 6 disponibles: Espada, Arco, Hacha, Tridente, TNT y Disco.
- Cada arma tiene 5 niveles definidos como datos (`data/weapons.js`); el menú de nivel ofrece armas nuevas, mejoras de arma, pasivas y evoluciones (solo opciones aplicables).
- Pasivas nuevas: Fortuna, Llama (fuego), Multidisparo, Conductor (rayos) y Perforación; se integran en el mismo `PlayerStats`.
- Evoluciones (`data/evolutions.js`, `EvolutionSystem`): Espada de fuego, Arco multishot, Tridente de tormenta, Disco perforador y Hacha devastadora.
- Efectos al golpear centralizados en `CombatSystem` (fuego, rayos en cadena, aturdimiento); proyectiles del jugador reciclados (`PlayerProjectiles`).
- Inventario: compacto en el HUD (iconos, niveles, evoluciones) y detallado en la pausa.
- La antigua mejora "Nivel de espada" se absorbe en el sistema general de niveles de arma.

## [v0.3.0] - Oleadas, enemigos y dificultad progresiva
- Sistema de oleadas (`WaveSystem`): intro, oleada activa con tiempo límite y descanso entre oleadas.
- Spawner independiente (`EnemySpawner`): topes totales y por tipo, posición fuera de la zona del jugador y de los obstáculos, indicador de aparición.
- Nuevos enemigos: **Spider** (rápida, zigzag y embestida), **Skeleton** (mantiene distancia, apunta y dispara flechas) y **Creeper** (mecha, zona de explosión visible y daño en área esquivable).
- Proyectiles con colisión contra el jugador y los obstáculos (`ProjectileSystem`).
- Dificultad centralizada (`Difficulty.js`) y configuración en `data/waves.js` y `data/enemies.js`.
- HUD: número de oleada, enemigos restantes, temporizador, próxima oleada y mensajes al empezar/superar.
- Efectos: marca de aparición, restos al morir, explosión, mensajes de oleada y sonidos nuevos.
- Experiencia distinta por tipo de enemigo. Game Over muestra la oleada alcanzada.
- Se elimina el spawner antiguo (`SpawnSystem`), sustituido por oleadas + spawner.

## [v0.2.0] - Experiencia, niveles y mejoras
- Orbes de experiencia, barra de XP y niveles; menú de 3 mejoras al subir de nivel (8 mejoras con varios niveles).
- Enemigos que se fortalecen con el tiempo; Game Over con nivel alcanzado.

## [v0.1.1] - Pulido
- Sonidos sintetizados, volumen en Opciones, viñeta de daño, polvo al caminar, contador de FPS.
- Pausa automática al perder el foco; ajustes de balance.

## [v0.1.0] - Base
- Menú, jugador, zombie, espada automática, vida, cámara, pausa y Game Over.
