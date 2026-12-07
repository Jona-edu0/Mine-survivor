/**
 * Datos de los sprites provisionales (pixel art por filas).
 * '.' = transparente. Cada carácter se mapea a un color de la paleta.
 * Más adelante pueden sustituirse por PNGs en public/assets/sprites.
 */

const PLAYER_PALETTE = {
  H: '#3b2314', // pelo
  S: '#c68a5f', // piel
  W: '#ffffff', // ojo (blanco)
  P: '#4b2f8f', // ojo (iris)
  M: '#6b4226', // barba
  B: '#2db4b4', // camiseta
  L: '#3b3b9e', // pantalón
  F: '#707070', // zapatos
};

const PLAYER_TOP = [
  '..HHHHHHHH..',
  '..HHHHHHHH..',
  '..HSSSSSSH..',
  '..SSSSSSSS..',
  '..SWPSSPWS..',
  '..SSSMMSSS..',
  '..SSMMMMSS..',
  '...SSSSSS...',
  '.SSBBBBBBSS.',
  '.SSBBBBBBSS.',
  '.SSBBBBBBSS.',
  '.SSBBBBBBSS.',
];

const ZOMBIE_PALETTE = {
  G: '#5f9b45',
  g: '#477a33',
  K: '#1c1c1c',
  B: '#2aa3a3',
  b: '#1f7f80',
  L: '#40409a',
  F: '#555555',
};

const ZOMBIE_TOP = [
  '..gggggggg..',
  '..gGGGGGGg..',
  '..GGGGGGGG..',
  '..GKKGGKKG..',
  '..GGGGGGGG..',
  '..GGKKKKGG..',
  '..GGGGGGGG..',
  'GG.gGGGGg.GG', // brazos extendidos hacia delante
  'GGBBBBBBBBGG',
  'GGBBBBBBBBGG',
  '..BBBBBBBB..',
  '..BBbBBbBB..',
];

const FLOWER_ROWS = ['.PPP.', 'PPYPP', '.PPP.', '..G..', '.GG..', '..G..'];
const flowerPalette = (petal, center) => ({ P: petal, Y: center, G: '#2e7d32' });

const SKELETON_PALETTE = {
  w: '#bdbdbd',
  W: '#e6e6e6',
  K: '#1c1c1c',
  g: '#a8a8a8',
  B: '#8a5a2b', // arco
};

const SKELETON_TOP = [
  '..wwwwwwww..',
  '..wWWWWWWw..',
  '..WWWWWWWW..',
  '..WKKWWKKW..',
  '..WKKWWKKW..',
  '..WWWKKWWW..',
  '..WWKWKWKW..',
  '...WWWWWW...',
  'BW.gggggg.W.',
  'BW.gKgKgK.W.',
  'BW.gggggg.W.',
  'BW.gKgKgK.W.',
];

const CREEPER_PALETTE = { G: '#5fb04a', g: '#4a9a3a', D: '#3a7a2e', K: '#1a1a1a' };

const CREEPER_TOP = [
  '..GGgGGgGG..',
  '..gGGGGGGg..',
  '..GGGGGGGG..',
  '..GKKGGKKG..',
  '..GKKGGKKG..',
  '..GGGKKGGG..',
  '..GGKKKKGG..',
  '..GGKKKKGG..',
  '..GGgGGgGG..',
  '..gGGGGGGg..',
  '..GGGgGGGG..',
  '..GgGGGGgG..',
  '..GGGGGGGG..',
  '..GGGGGGGG..',
];

const SPIDER_PALETTE = { B: '#4a3030', b: '#2e1c1c', H: '#6a4a4a', R: '#e02020', L: '#5a4040' };


/** Refleja cada fila (se define solo la mitad izquierda de los sprites simétricos). */
const sym = (rows) => rows.map((r) => r + [...r].reverse().join(''));

const PIGLIN_PALETTE = { P: '#e8a090', p: '#c47a6c', S: '#f4c4b8', K: '#1c1c1c', W: '#ffffff', G: '#d4a017', g: '#a67c00', B: '#7a4a2a', L: '#6a3a2a' };
const PIGLIN_TOP = ['..pppp', '..PPPP', 'pPPPPP', 'pPKKPP', '..PPPP', '..SSSS', '..SKSS', '...WGG', '.GGGGG', 'PGGgGG', 'PGGGgG', 'pGGGGG', '..BBBB'];

const BLAZE_PALETTE = { Y: '#ffd23f', O: '#e08a00', D: '#8a4a00', K: '#1c1c1c', R: '#ff7a1a' };
const BLAZE_HEAD = ['..OOOO', '..YYYY', '..YKYY', '..YYYY', '..OOOO'];

const GHAST_PALETTE = { W: '#f4f4f4', w: '#d4d4d4', K: '#3a3a3a' };
const GHAST_BODY = ['.wWWWWWW', 'wWWWWWWW', 'wWWWWWWW', 'wWWWWWWW', 'wWKKWWWW', 'wWWWWWWW', 'wWWWWWWW', 'wWWWWKKK', 'wWWWWKKK', 'wWWWWWWW', 'wWWWWWWW', 'wWWWWWWW'];

const MAGMA_PALETTE = { R: '#5a1a1a', O: '#e8561a', Y: '#ffd23f' };
const ENDERMAN_PALETTE = { K: '#181818', k: '#2a2a2a', E: '#d96bff' };
const ENDERMAN_TOP = ['..kkkk', '..KKKK', '..KKKK', '..KEEK', '..KKKK', '..kkkk', '....KK', '..KKKK', '..K.KK', '..K.KK', '..K.KK', '..K.KK', '..K.KK'];
const SHULKER_PALETTE = { P: '#9a6cb8', p: '#7a4c98', D: '#5a3478', Y: '#f0e08a', K: '#1c1c1c' };
const SHULKER_LID = ['..pppp', '.pPPPP', 'pPPPPP', 'pPPPPP'];

const WARDEN_PALETTE = { B: '#1d3a4a', b: '#13242e', C: '#2f6a78', G: '#46d6c8', L: '#6fffe8' };
const WARDEN_TOP = ['....bbbb', '...bBBBB', '.GbBBCCC', '.GbBBCBB', '..bBBCBB', '..bBBBBB', '...bBBBB', '.bbBBBBB', 'bBBBBCCC', 'bBBCBBGG', 'bBBCBBGL', 'bBBCBBGL', 'bBBBBBGG', 'bBBBBBBB', '.bBBBBBB', 'bBBbBBBB', 'bBBb.BBB', 'bBBb.BBB'];

const WITHER_PALETTE = { S: '#3a3a3a', D: '#1a1a1a', G: '#5a5a5a', E: '#e8e8e8', R: '#8a1f1f', B: '#cfcfcf' };
const WITHER_HEADS = ['......SSS', '..SSS.SGG', '.SGGGSSEG', '.SEGESSGG', '.SGGGSSSG', '..SSS.DDD', '......DBD'];

const DRAGON_PALETTE = { K: '#150a1f', P: '#3a1a5a', M: '#e040ff', W: '#7a4c98', B: '#241238', L: '#b36cff' };
const DRAGON_HEAD = ['............KK', '...........KPP', '..........KKMP', '..........KPPP'];
const DRAGON_TAIL = ['.........KKPLP', '..........KKPP', '...........KPP', '............KK'];

export const SPRITES = {
  player_idle: {
    scale: 3,
    palette: PLAYER_PALETTE,
    rows: [...PLAYER_TOP, '...LLLLLL...', '...LLLLLL...', '...FFFFFF...', '............'],
  },
  player_0: {
    scale: 3,
    palette: PLAYER_PALETTE,
    rows: [...PLAYER_TOP, '...LLLLLL...', '...LLLLLL...', '...LLLFFF...', '...FFF......'],
  },
  player_1: {
    scale: 3,
    palette: PLAYER_PALETTE,
    rows: [...PLAYER_TOP, '...LLLLLL...', '...LLLLLL...', '...FFFLLL...', '......FFF...'],
  },
  zombie_0: {
    scale: 3,
    palette: ZOMBIE_PALETTE,
    rows: [...ZOMBIE_TOP, '...LLLLLL...', '...LLLLLL...', '...LLLFFF...', '...FFF......'],
  },
  zombie_1: {
    scale: 3,
    palette: ZOMBIE_PALETTE,
    rows: [...ZOMBIE_TOP, '...LLLLLL...', '...LLLLLL...', '...FFFLLL...', '......FFF...'],
  },
  // Espada de hierro horizontal (apunta a +X): la rotación la aporta el código.
  sword_blade: {
    scale: 3,
    palette: { G: '#5a5a5a', B: '#7a4f2a', L: '#ececec', d: '#b0b0b0' },
    rows: [
      '.....G..............',
      '.BBBBGLLLLLLLLLLLL..',
      'BBBBBGLLLLLLLLLLLLLL',
      '.BBBBGddddddddddddd.',
      '.....G..............',
    ],
  },
  heart_icon: {
    scale: 2,
    palette: { R: '#e22222', H: '#ff9a9a' },
    rows: [
      '..RR.RR..',
      '.RHRRRRR.',
      'RRRRRRRRR',
      'RRRRRRRRR',
      '.RRRRRRR.',
      '..RRRRR..',
      '...RRR...',
      '....R....',
    ],
  },
  skull_icon: {
    scale: 2,
    palette: { w: '#e6e6e6', K: '#222222' },
    rows: [
      '.wwwwww.',
      'wwwwwwww',
      'wKKwwKKw',
      'wKKwwKKw',
      'wwwKKwww',
      '.wwwwww.',
      '.wwwwww.',
      '.w.ww.w.',
    ],
  },
  cloud: {
    scale: 8,
    palette: { W: '#ffffff' },
    rows: ['....WWWW......', '..WWWWWWWW.WW.', 'WWWWWWWWWWWWWW', '.WWWWWWWWWWWW.'],
  },
  flower_red: { scale: 3, palette: flowerPalette('#d62828', '#ffd23f'), rows: FLOWER_ROWS },
  flower_yellow: { scale: 3, palette: flowerPalette('#ffd23f', '#c07b00'), rows: FLOWER_ROWS },
  flower_blue: { scale: 3, palette: flowerPalette('#3a7bd5', '#ffffff'), rows: FLOWER_ROWS },
  flower_white: { scale: 3, palette: flowerPalette('#f4f4f4', '#ffd23f'), rows: FLOWER_ROWS },

  // Orbe de experiencia: base clara para que el tinte (verde-amarillo pulsante) se vea bien.
  xp_orb: {
    scale: 2,
    palette: { w: '#e6e6e6', W: '#ffffff', d: '#9a9a9a' },
    rows: [
      '..wwww..',
      '.wWWwww.',
      'wWWwwwww',
      'wWwwwwwd',
      'wwwwwwdd',
      'wwwwwddd',
      '.wwdddd.',
      '..dddd..',
    ],
  },

  // Iconos de mejoras (12x12). En el HUD se ven a x2 y en las tarjetas a x5.
  icon_damage: {
    scale: 1,
    palette: { G: '#8a5a2b', W: '#cfe8ff', R: '#d62828', H: '#ff9a9a' },
    rows: [
      '....GGGG....',
      '.....GG.....',
      '.....WW.....',
      '....WRRW....',
      '...WRRRRW...',
      '..WRRRRRRW..',
      '..WRRHRRRW..',
      '..WRRRRRRW..',
      '..WRRRRRRW..',
      '...WRRRRW...',
      '....WWWW....',
      '............',
    ],
  },
  icon_attack_speed: {
    scale: 1,
    palette: { Y: '#ffe14d', O: '#e08a00' },
    rows: [
      '......YYYY..',
      '.....YYYY...',
      '....YYYY....',
      '...YYYYYYY..',
      '.....YYYY...',
      '....YYYY....',
      '...YYYO.....',
      '..YYYO......',
      '..YYO.......',
      '.YYO........',
      '.YO.........',
      '............',
    ],
  },
  icon_move_speed: {
    scale: 1,
    palette: { G: '#9a9a9a', B: '#8a5a2b', D: '#4a2f14' },
    rows: [
      '...GGGGG....',
      '...BBBBB....',
      '...BBBBB....',
      '...BBBBB....',
      '...BBBBB....',
      '...BBBBBBB..',
      '...BBBBBBBB.',
      '..BBBBBBBBB.',
      '..DDDDDDDDD.',
      '............',
      '............',
      '............',
    ],
  },
  icon_health: {
    scale: 1,
    palette: { R: '#e22222', H: '#ff9a9a', D: '#8f1212' },
    rows: [
      '..RRR..RRR..',
      '.RHHRRRRRRR.',
      'RHHRRRRRRRRR',
      'RHRRRRRRRRRR',
      'RRRRRRRRRRRR',
      'RRRRRRRRRRRD',
      '.RRRRRRRRRD.',
      '..RRRRRRRD..',
      '...RRRRRD...',
      '....RRRD....',
      '.....RD.....',
      '............',
    ],
  },
  icon_magnet: {
    scale: 1,
    palette: { S: '#d8d8d8', R: '#d62828' },
    rows: [
      '.SS......SS.',
      '.SS......SS.',
      '.RR......RR.',
      '.RR......RR.',
      '.RR......RR.',
      '.RR......RR.',
      '.RRR....RRR.',
      '..RRR..RRR..',
      '...RRRRRR...',
      '....RRRR....',
      '............',
      '............',
    ],
  },
  icon_xp: {
    scale: 1,
    palette: { G: '#7fe21c', L: '#eaff9a', D: '#3f8a10' },
    rows: [
      '....GGGG....',
      '..GGLLGGGG..',
      '.GGLLGGGGGG.',
      '.GLLGGGGGGG.',
      'GGGGGGGGGGGD',
      'GGGGGGGGGGGD',
      'GGGGGGGGGGDD',
      'GGGGGGGGGDDD',
      '.GGGGGGGGDD.',
      '.GGGGGGDDDD.',
      '..GGGDDDDD..',
      '....DDDD....',
    ],
  },
  icon_defense: {
    scale: 1,
    palette: { S: '#8f8f8f', L: '#d4d4d4', B: '#3a5fcd' },
    rows: [
      'SSSSSSSSSSSS',
      'SLLLLBBLLLLS',
      'SLLLLBBLLLLS',
      'SLLLLBBLLLLS',
      'SLLLLBBLLLLS',
      '.SLLLBBLLLS.',
      '.SLLLBBLLLS.',
      '..SLLBBLLS..',
      '...SLBBLS...',
      '....SBBS....',
      '.....BB.....',
      '............',
    ],
  },

  // ---------------- Esqueleto (con arco en la mano izquierda) ----------------
  skeleton_0: {
    scale: 3,
    palette: SKELETON_PALETTE,
    rows: [...SKELETON_TOP, '...gggggg...', '...WW..WW...', '...WW..WW...', '...WW.......'],
  },
  skeleton_1: {
    scale: 3,
    palette: SKELETON_PALETTE,
    rows: [...SKELETON_TOP, '...gggggg...', '...WW..WW...', '...WW..WW...', '.......WW...'],
  },

  // ---------------- Creeper ----------------
  creeper_0: {
    scale: 3,
    palette: CREEPER_PALETTE,
    rows: [...CREEPER_TOP, '.GGGG..GGGG.', '.DDDD..DDDD.'],
  },
  creeper_1: {
    scale: 3,
    palette: CREEPER_PALETTE,
    rows: [...CREEPER_TOP, '..GGG..GGG..', '..DDD..DDD..'],
  },

  // ---------------- Araña (vista desde arriba, 16x10) ----------------
  spider_0: {
    scale: 3,
    palette: SPIDER_PALETTE,
    rows: [
      'L..L........L..L',
      '.L..L.bbbb.L..L.',
      '..LL.bBBBBb.LL..',
      'LL.LbBBBBBBbL.LL',
      '..LLBBHBBHBBLL..',
      'LL.LBBBBBBBBL.LL',
      '..LLBRBBBBRBLL..',
      'L..L.bBBBBb.L..L',
      '.L...bbBBbb...L.',
      'L..............L',
    ],
  },
  spider_1: {
    scale: 3,
    palette: SPIDER_PALETTE,
    rows: [
      '.L..L......L..L.',
      'L..L..bbbb..L..L',
      '.LL..bBBBBb..LL.',
      'L.LLbBBBBBBbLL.L',
      'LL..BBHBBHBB..LL',
      'L.LLBBBBBBBBLL.L',
      '.LL.BRBBBBRB.LL.',
      '..L..bBBBBb..L..',
      'L....bbBBbb....L',
      '.L............L.',
    ],
  },

  // Flecha horizontal (apunta a +X); el código la rota hacia su destino.
  arrow: {
    scale: 2,
    palette: { F: '#e8e8e8', B: '#8a5a2b', G: '#9a9a9a', K: '#7a7a7a' },
    rows: ['F.........K.', 'BBBBBBBBBGGG', 'F.........K.'],
  },

  // ---------------- Iconos de armas (12x12) ----------------
  icon_w_sword: {
    scale: 1,
    palette: { C: '#ececec', D: '#9a9a9a', G: '#5a5a5a', B: '#8a5a2b' },
    rows: [
      '..........CC',
      '.........CCD',
      '........CCD.',
      '.......CCD..',
      '......CCD...',
      '.....CCD....',
      '..G.CCD.....',
      '...GCD......',
      '..GGG.......',
      '.BB.G.......',
      'BB..........',
      'B...........',
    ],
  },
  icon_w_bow: {
    scale: 1,
    palette: { B: '#8a5a2b', S: '#e8e8e8', A: '#c9a36a', H: '#9a9a9a' },
    rows: [
      '..BBS.......',
      '.B..S.......',
      '.B..S.......',
      'B...S.......',
      'B...S.......',
      'B...SAAAAAAH',
      'B...S.......',
      'B...S.......',
      '.B..S.......',
      '.B..S.......',
      '..BBS.......',
      '............',
    ],
  },
  icon_w_axe: {
    scale: 1,
    palette: { G: '#8f8f8f', W: '#d8d8d8', B: '#8a5a2b' },
    rows: [
      '...GGGGBB...',
      '..GWWWGBB...',
      '.GWWWGGBB...',
      '.GWWGGGBB...',
      '..GGGGGBB...',
      '....GGGBB...',
      '.......BB...',
      '.......BB...',
      '.......BB...',
      '.......BB...',
      '.......BB...',
      '......BBBB..',
    ],
  },
  icon_w_trident: {
    scale: 1,
    palette: { T: '#7fffe0', S: '#2fa7a0' },
    rows: [
      '..T..T..T...',
      '..T..T..T...',
      '..TTTTTTT...',
      '.....T......',
      '.....S......',
      '.....S......',
      '.....S......',
      '.....S......',
      '.....S......',
      '.....S......',
      '.....S......',
      '.....S......',
    ],
  },
  icon_w_tnt: {
    scale: 1,
    palette: { Y: '#ffd23f', B: '#8a5a2b', R: '#d62828', W: '#f4f4f4', K: '#2a2a2a', D: '#8f1a1a' },
    rows: [
      '......YY....',
      '.....B......',
      'RRRRRRRRRRRR',
      'RRRRRRRRRRRR',
      'WWWWWWWWWWWW',
      'WKKWWKKWWKKW',
      'WWKWWWKWWWKW',
      'WWWWWWWWWWWW',
      'RRRRRRRRRRRD',
      'RRRRRRRRRRRD',
      'DDDDDDDDDDDD',
      '............',
    ],
  },
  icon_w_disc: {
    scale: 1,
    palette: { G: '#6f6f6f', W: '#cfcfcf', D: '#2a2a2a' },
    rows: [
      '...GGGGGG...',
      '..GWWWWWWG..',
      '.GWWWWWWWWG.',
      'GWWWWWWWWWWG',
      'GWWWWWWWWWWG',
      'GWWWWDDWWWWG',
      'GWWWWDDWWWWG',
      'GWWWWWWWWWWG',
      'GWWWWWWWWWWG',
      '.GWWWWWWWWG.',
      '..GWWWWWWG..',
      '...GGGGGG...',
    ],
  },

  // ---------------- Iconos de pasivas nuevas ----------------
  icon_fortune: {
    scale: 1,
    palette: { G: '#b8860b', Y: '#ffd84a', H: '#fff3a0' },
    rows: [
      '...GGGGGG...',
      '..GYYYYYYG..',
      '.GYHHYYYYYG.',
      'GYHYYYYYYYYG',
      'GYYYYYYYYYYG',
      'GYYYYGGYYYYG',
      'GYYYYGGYYYYG',
      'GYYYYYYYYYYG',
      'GYYYYYYYYYYG',
      '.GYYYYYYYYG.',
      '..GYYYYYYG..',
      '...GGGGGG...',
    ],
  },
  icon_fire: {
    scale: 1,
    palette: { R: '#d62828', O: '#ff8a1f', Y: '#ffe14d' },
    rows: [
      '......R.....',
      '.....RR.....',
      '.....RRO.R..',
      '....RROOR...',
      '...RROOOOR..',
      '..RROOYYOOR.',
      '..ROOYYYYOR.',
      '..ROOYYYYOR.',
      '..RROOYYOOR.',
      '...RROOOOR..',
      '....RRRRR...',
      '............',
    ],
  },
  icon_multishot: {
    scale: 1,
    palette: { A: '#c9a36a', H: '#9a9a9a', F: '#e8e8e8' },
    rows: [
      '............',
      'F...........',
      'AAAAAAAAAH..',
      'F...........',
      '.F..........',
      '.AAAAAAAAAAH',
      '.F..........',
      'F...........',
      'AAAAAAAAAH..',
      'F...........',
      '............',
      '............',
    ],
  },
  icon_electric: {
    scale: 1,
    palette: { Y: '#7fe8ff', O: '#2a8fd6' },
    rows: [
      '......YYYY..',
      '.....YYYY...',
      '....YYYY....',
      '...YYYYYYY..',
      '.....YYYY...',
      '....YYYY....',
      '...YYYO.....',
      '..YYYO......',
      '..YYO.......',
      '.YYO........',
      '.YO.........',
      '............',
    ],
  },
  icon_pierce: {
    scale: 1,
    palette: { S: '#8f8f8f', A: '#c9a36a', H: '#d8d8d8', F: '#e8e8e8' },
    rows: [
      '............',
      '....SSSS....',
      '....SSSS....',
      '....SSSS....',
      'F...SSSS....',
      'AAAAAAAAAAAH',
      'F...SSSS....',
      '....SSSS....',
      '....SSSS....',
      '............',
      '............',
      '............',
    ],
  },
  icon_evolved: {
    scale: 2,
    palette: { Y: '#ffd24a' },
    rows: [
      '...YY...',
      '...YY...',
      'YYYYYYYY',
      '.YYYYYY.',
      '..YYYY..',
      '.YYYYYY.',
      '.YY..YY.',
      'Y......Y',
    ],
  },

  // ---------------- Sprites de armas en el mundo (apuntan a +X) ----------------
  axe: {
    scale: 3,
    palette: { B: '#8a5a2b', G: '#9a9a9a', W: '#e0e0e0' },
    rows: [
      '...........GG...',
      '..........GGGG..',
      '..........GWGGG.',
      'BBBBBBBBBBGWGGGG',
      'BBBBBBBBBBGWGGGG',
      'BBBBBBBBBBGWGGG.',
      '..........GGGG..',
      '...........GG...',
    ],
  },
  trident: {
    scale: 3,
    palette: { S: '#2fa7a0', D: '#1b6d68', T: '#7fffe0' },
    rows: [
      '................',
      '..........DTTT..',
      '..........D.....',
      'SSSSSSSSSSDTTTTT',
      '..........D.....',
      '..........DTTT..',
      '................',
    ],
  },
  disc: {
    scale: 3,
    palette: { G: '#6f6f6f', W: '#cfcfcf' },
    rows: [
      '...GGGG...',
      '..GWWWWG..',
      '.GWWGGWWG.',
      'GWWG..GWWG',
      'GWG....GWG',
      'GWG....GWG',
      'GWWG..GWWG',
      '.GWWGGWWG.',
      '..GWWWWG..',
      '...GGGG...',
    ],
  },
  tnt_block: {
    scale: 3,
    palette: { Y: '#ffd23f', B: '#8a5a2b', R: '#d62828', W: '#f4f4f4', K: '#2a2a2a', D: '#8f1a1a' },
    rows: [
      '......YY....',
      '.....B......',
      'RRRRRRRRRRRR',
      'RRRRRRRRRRRR',
      'WWWWWWWWWWWW',
      'WKKWWKKWWKKW',
      'WWKWWWKWWWKW',
      'WWWWWWWWWWWW',
      'RRRRRRRRRRRD',
      'RRRRRRRRRRRD',
      'DDDDDDDDDDDD',
      '............',
    ],
  },

  // ======================= NETHER =======================
  piglin_0: { scale: 3, palette: PIGLIN_PALETTE, rows: sym([...PIGLIN_TOP, '..LL..', '..LL..', '..LL..']) },
  piglin_1: { scale: 3, palette: PIGLIN_PALETTE, rows: sym([...PIGLIN_TOP, '..LL..', '..LL..', '......']) },

  blaze_0: {
    scale: 3,
    palette: BLAZE_PALETTE,
    rows: sym([...BLAZE_HEAD, 'Y..DDD', '.Y.DDO', '..YDOO', 'Y..DDD', '.Y.DDO', '..YDOO', '...DDD', '....DD', '.....D', '......', '......']),
  },
  blaze_1: {
    scale: 3,
    palette: BLAZE_PALETTE,
    rows: sym([...BLAZE_HEAD, '..YDDD', 'Y..DDO', '.Y.DOO', '..YDDD', 'Y..DDO', '.Y.DOO', '...DDD', '....DD', '.....D', '......', '......']),
  },

  ghast_0: { scale: 4, palette: GHAST_PALETTE, rows: sym([...GHAST_BODY, 'wW.WW.WW', 'wW.WW.WW', 'w..W...W', 'w..W....']) },
  ghast_1: { scale: 4, palette: GHAST_PALETTE, rows: sym([...GHAST_BODY, 'wW.WW.WW', '...W..W.', '...W....', '........']) },

  magma_cube_0: { scale: 4, palette: MAGMA_PALETTE, rows: sym(['..RRRR', '.RRRRR', 'RROORR', 'ROYYOR', 'ROYYOR', 'ROOOOR', 'RRROOR', 'RRRRRR', '.RRRRR', '..RRRR']) },
  magma_cube_1: { scale: 4, palette: MAGMA_PALETTE, rows: sym(['......', '..RRRR', '.RRRRR', 'RROORR', 'ROYYOR', 'ROYYOR', 'ROOOOR', 'RRROOR', 'RRRRRR', 'RRRRRR']) },
  magma_cube_small_0: { scale: 4, palette: MAGMA_PALETTE, rows: sym(['..RR', '.RRR', 'ROYR', 'ROYR', 'ROOR', 'RRRR', '.RRR']) },
  magma_cube_small_1: { scale: 4, palette: MAGMA_PALETTE, rows: sym(['....', '..RR', '.RRR', 'ROYR', 'ROYR', 'ROOR', 'RRRR']) },

  // ======================= THE END =======================
  enderman_0: { scale: 3, palette: ENDERMAN_PALETTE, rows: sym([...ENDERMAN_TOP, '....K.', '....K.', '....K.']) },
  enderman_1: { scale: 3, palette: ENDERMAN_PALETTE, rows: sym([...ENDERMAN_TOP, '....K.', '....K.', '......']) },
  shulker_0: { scale: 4, palette: SHULKER_PALETTE, rows: sym([...SHULKER_LID, 'pPPPPP', 'DDDDDD', 'pPPPPP', 'pPPPPP', 'pPPPPP', 'pPPPPP', '.pPPPP', '..pppp']) },
  shulker_1: { scale: 4, palette: SHULKER_PALETTE, rows: sym([...SHULKER_LID, 'DDDDDD', '.KKKYY', '.KKKYY', 'DDDDDD', 'pPPPPP', 'pPPPPP', '.pPPPP', '..pppp']) },

  // ======================= JEFES =======================
  warden_0: { scale: 6, palette: WARDEN_PALETTE, rows: sym([...WARDEN_TOP, 'bCCb.BBB', 'bbbb.bbb']) },
  warden_1: { scale: 6, palette: WARDEN_PALETTE, rows: sym([...WARDEN_TOP, 'bCCb.bBB', 'bbbb..bb']) },
  wither_0: { scale: 6, palette: WITHER_PALETTE, rows: sym([...WITHER_HEADS, '....BBDBB', '...BBBDRB', '....BBDBB', '......DBD', '.......D.']) },
  wither_1: { scale: 6, palette: WITHER_PALETTE, rows: sym([...WITHER_HEADS, '...BBBDBB', '...BBBDRB', '...BBBDBB', '......DBD', '.......D.']) },
  dragon_0: {
    scale: 5,
    palette: DRAGON_PALETTE,
    rows: sym([...DRAGON_HEAD, '....BB....KPLL', '..BBWWB...KPLL', '.BWWWWWBB.KPLL', 'BWWWWWWWBBKPLL', 'BWWWWWWWWWBPLL', '.BWWWWWWWWBPLL', '..BWWWWWWBKPLL', '...BBWWWBBKPLL', '.....BBBB.KPLL', '..........KPLL', ...DRAGON_TAIL]),
  },
  dragon_1: {
    scale: 5,
    palette: DRAGON_PALETTE,
    rows: sym([...DRAGON_HEAD, '..........KPLL', '....BB....KPLL', '..BBWWB...KPLL', '.BWWWWWBB.KPLL', 'BWWWWWWWBBKPLL', 'BWWWWWWWWWBPLL', '.BWWWWWWWWBPLL', '..BWWWWWWBKPLL', '...BBWWWBBKPLL', '.....BBBB.KPLL', ...DRAGON_TAIL]),
  },

  // ======================= PROYECTILES ENEMIGOS =======================
  fireball: { scale: 2, palette: { R: '#d62828', O: '#ff8a1f', Y: '#ffe14d' }, rows: sym(['..OO', '.OOY', 'OOYY', 'OYYY', 'OYYY', 'OOYY', '.OOY', '..OO']) },
  ghast_ball: { scale: 2, palette: { W: '#e8e8e8', O: '#ff8a1f', Y: '#ffe14d' }, rows: sym(['...WW', '..WWW', '.WWOO', 'WWOOY', 'WWOYY', 'WWOYY', 'WWOOY', '.WWOO', '..WWW', '...WW']) },
  shulker_bullet: { scale: 2, palette: { Y: '#f0e08a', W: '#ffffff', P: '#b36cff' }, rows: sym(['.PP', 'PYY', 'PYW', 'PYW', 'PYY', '.PP']) },
  sonic_wave: {
    scale: 3,
    palette: { C: '#46d6c8', W: '#d8fffa' },
    rows: ['......CC..', '....CCCW..', '..CCC.CCW.', '.CC....CCW', '.CC....CCW', '..CCC.CCW.', '....CCCW..', '......CC..'],
  },
  wither_skull: { scale: 2, palette: { S: '#2a2a2a', G: '#555555', E: '#e8e8e8' }, rows: sym(['..SS', '.SGG', 'SGGG', 'SEGG', 'SGGG', '.SGG', '..SG', '...S']) },
  dragon_ball: { scale: 2, palette: { M: '#c23bff', P: '#7a1fd0', W: '#ffd0ff' }, rows: sym(['...PP', '..PMM', '.PMMM', 'PMMWW', 'PMWWW', 'PMWWW', 'PMMWW', '.PMMM', '..PMM', '...PP']) },

  // ======================= DECORACIÓN =======================
  ember_flower: { scale: 3, palette: { O: '#ff8a1f', Y: '#ffe14d', R: '#d62828' }, rows: ['..O..', '.OYO.', '.OYO.', 'ORYRO', '.RRR.', '..R..'] },
  end_rod: { scale: 3, palette: { W: '#ffffff', Y: '#fff2a0' }, rows: ['.W.', '.W.', '.W.', '.W.', '.Y.', '.Y.', 'YYY'] },
};
