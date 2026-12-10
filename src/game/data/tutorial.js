import { BOSS_INTERVAL_MS } from './bosses.js';
import { WEAPON_SLOTS } from './weapons.js';
import { CONTINUOUS } from './spawning.js';

/**
 * Páginas del tutorial / "Cómo jugar". Solo datos: para cambiar el texto no hace falta tocar
 * código. Las cifras se toman de la configuración real del juego.
 */
const BOSS_MIN = Math.round(BOSS_INTERVAL_MS / 60000);

export const TUTORIAL_PAGES = [
  {
    title: 'MOVIMIENTO Y ATAQUE',
    lines: [
      'Muévete con WASD o las flechas; en móvil, arrastra el joystick de la izquierda.',
      'Tus armas atacan solas al enemigo más cercano: tú solo tienes que esquivar.',
      'La flecha amarilla junto a tu personaje indica hacia dónde caminas.',
    ],
    tip: 'Quedarte quieto es peligroso: sigue moviéndote.',
  },
  {
    title: 'EXPERIENCIA Y NIVELES',
    lines: [
      'Los enemigos sueltan orbes verdes de experiencia. Acércate para recogerlos.',
      'Al llenar la barra de experiencia subes de nivel y el juego se detiene un momento.',
      'Elige 1 de 3 mejoras: armas nuevas, mejoras de arma o habilidades pasivas.',
    ],
    tip: 'Las pasivas (daño, velocidad, vida...) ayudan a todas tus armas.',
  },
  {
    title: 'ARMAS Y EVOLUCIONES',
    lines: [
      `Puedes llevar hasta ${WEAPON_SLOTS} armas a la vez: espada, arco, hacha, tridente, TNT y disco.`,
      'Cada arma sube hasta el nivel 5 si vuelves a elegirla en el menú de nivel.',
      'Un arma en nivel máximo evoluciona si tienes la pasiva que necesita: la tarjeta te lo indica.',
    ],
    tip: 'Tus armas se ven abajo a la izquierda y en la pausa.',
  },
  {
    title: 'OLEADAS',
    lines: [
      `Los enemigos aparecen sin parar y cada ${CONTINUOUS.stageMs / 1000} segundos empieza una oleada nueva: más fuertes y con tipos nuevos.`,
      'Arriba a la derecha ves la oleada, cuántos enemigos hay y el tiempo para la siguiente.',
      'Cada pocas oleadas llega una horda (con aviso). Los enemigos de color son variantes y los dorados son élites: dan mucha más experiencia.',
    ],
    tip: 'Cuanto más fuerte eres, más duros se vuelven. ¡Mantén la distancia!',
  },
  {
    title: 'JEFES Y DIMENSIONES',
    lines: [
      `Cada ${BOSS_MIN} minutos en una dimensión aparece un jefe: Warden, Wither y Ender Dragon.`,
      'Sus ataques se anuncian con círculos y franjas en el suelo: sal de esas zonas a tiempo.',
      'Al vencerlo eliges una recompensa y viajas por un portal: Overworld, Nether y The End.',
    ],
    tip: 'Tu progreso (armas, nivel y mejoras) viaja contigo.',
  },
  {
    title: 'OBJETIVO FINAL',
    lines: [
      'Derrota al Ender Dragon en The End para ganar la partida.',
      'Pausa con ESC o P (también se pausa sola si cambias de pestaña). Desde ahí puedes cambiar las opciones.',
      'Tu mejor tiempo se guarda en este navegador.',
    ],
    tip: '¡Mucha suerte, superviviente!',
  },
];
