/**
 * Evoluciones de armas (solo datos). Una evolución se ofrece al subir de nivel
 * cuando el arma está en su NIVEL MÁXIMO y el jugador tiene la pasiva requerida.
 * Mejora mucho el arma y cambia su comportamiento (cada arma lee su bandera).
 *
 *  weapon    arma que evoluciona
 *  requires  { passive, level }: pasiva necesaria (ver data/upgrades.js)
 *  effects   efectos que se suman a las estadísticas locales del arma
 *  visual    estilo visual que usa el arma evolucionada
 *  lines     hasta 3 líneas (≤ 22 caracteres) que se muestran en la tarjeta
 */
const fx = (stat, value) => ({ stat, value });

export const EVOLUTIONS = [
  {
    id: 'sword_fire',
    weapon: 'sword',
    requires: { passive: 'fire', level: 1 },
    name: 'Espada de fuego',
    description: 'La espada arde: golpea más fuerte, más lejos y prende fuego.',
    effects: [fx('damagePct', 0.4), fx('rangePct', 0.25), fx('burnDps', 8)],
    visual: 'fire',
    lines: ['+40% Daño', '+25% Alcance', 'Prende fuego (8/s)'],
    message: '¡La espada arde en llamas!',
  },
  {
    id: 'bow_multishot',
    weapon: 'bow',
    requires: { passive: 'multishot', level: 1 },
    name: 'Arco multishot',
    description: 'Dispara abanicos de flechas y cada 4 disparos, un anillo completo.',
    effects: [fx('countAdd', 2), fx('damagePct', 0.3), fx('ring', 1)],
    visual: 'gold',
    lines: ['+2 flechas por salva', '+30% Daño', 'Anillo cada 4 salvas'],
    message: '¡Lluvia de flechas!',
  },
  {
    id: 'trident_storm',
    weapon: 'trident',
    requires: { passive: 'electric', level: 2 },
    name: 'Tridente de tormenta',
    description: 'Lanza dos tridentes y cada golpe descarga rayos en cadena.',
    effects: [fx('countAdd', 1), fx('chainChance', 0.6), fx('chainTargets', 2), fx('damagePct', 0.3)],
    visual: 'storm',
    lines: ['2 tridentes', 'Rayos siempre activos', '+2 saltos de rayo'],
    message: '¡La tormenta responde!',
  },
  {
    id: 'disc_piercing',
    weapon: 'disc',
    requires: { passive: 'pierce', level: 1 },
    name: 'Disco perforador',
    description: 'Un disco enorme que sigue cortando mientras toca a los enemigos.',
    effects: [fx('countAdd', 1), fx('damagePct', 0.5), fx('sizePct', 0.6), fx('rangePct', 0.3), fx('rehit', 1)],
    visual: 'saw',
    lines: ['+1 disco', '+50% Daño', 'Corta sin parar'],
    message: '¡Sierra imparable!',
  },
  {
    id: 'axe_devastating',
    weapon: 'axe',
    requires: { passive: 'damage', level: 2 },
    name: 'Hacha devastadora',
    description: 'Cada golpe provoca una segunda onda sísmica mucho mayor.',
    effects: [fx('damagePct', 0.6), fx('radiusPct', 0.5), fx('quake', 1)],
    visual: 'quake',
    lines: ['+60% Daño', '+50% Área', 'Segunda onda sísmica'],
    message: '¡La tierra tiembla!',
  },
];
