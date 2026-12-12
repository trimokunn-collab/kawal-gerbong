// KAWAL GERBONG — central tuning constants. Every number the balance leans on lives here so
// the rest of the modules read as systems, not magic numbers.
export const VIEW = { width: 1280, height: 720 };

export const PLAYER = {
  maxHp: 72,
  energyPerTurn: 3,
  handSize: 5,
  startGold: 99,
  potionSlots: 3,
};

export const RUN = {
  floors: 15, // station rows on the route map, boss on the last row
  columns: 7,
  restHealFraction: 0.3,
  cardRewardChoices: 3,
  skipRewardGold: 25,
  removeCardBaseCost: 75,
  removeCardCostGrowth: 25,
};

// Korupsi Rel (rail corruption): the run's second pressure layer. It rises as rooms are
// cleared and as elites/boss are fought; crossing a threshold permanently buffs every enemy
// for the rest of the run. The meter is always on screen so the player can route around it.
export const CORRUPTION = {
  max: 100,
  perRoom: 4,
  perElite: 7,
  perBoss: 10,
  perEventChoice: 2,
  thresholds: [
    { at: 25, id: 'kuat', label: 'Rel Menguat', text: 'Semua musuh +1 Kekuatan' },
    { at: 50, id: 'duri', label: 'Rel Berduri', text: 'Semua musuh punya Duri 1' },
    { at: 75, id: 'tumbuh', label: 'Rel Tumbuh', text: 'Semua musuh Regenerasi 2' },
    { at: 100, id: 'murka', label: 'Rel Murka', text: 'Semua musuh +2 Kekuatan lagi' },
  ],
};

export const PRICES = {
  cardCommon: [45, 55],
  cardUncommon: [68, 82],
  cardRare: [145, 165],
  relic: [140, 170],
  potion: [48, 55],
};

export const GOLD_REWARD = {
  battle: [10, 20],
  elite: [25, 35],
  boss: [90, 110],
};

export const COLORS = {
  bgDeep: '#0a0d1a',
  bgPanel: '#141a30',
  bgPanelLight: '#1d2545',
  brass: '#d8a84e',
  brassDark: '#9a742f',
  parchment: '#efe3c2',
  ink: '#23203a',
  red: '#e2543e',
  green: '#5fc26a',
  blue: '#5aa7e8',
  purple: '#a86fe0',
  corruption: '#7fe08a',
  corruptionHot: '#c8ff4d',
  textMain: '#f2ead2',
  textDim: '#a89f83',
  cardAttack: '#8e3b2f',
  cardSkill: '#2f5d8e',
  cardPower: '#5d3b8e',
  cardCurse: '#3a3a3a',
};

export const STATION_NAMES = [
  'Stasiun Senja', 'Peron Kabut', 'Jembatan Besi', 'Terowongan Arang', 'Stasiun Lonceng',
  'Peron Terlantar', 'Gudang Kargo', 'Sinyal Merah', 'Stasiun Purnama', 'Peron Bisik',
  'Jembatan Sungai', 'Stasiun Terakhir', 'Peron Bayangan', 'Depo Tua', 'Stasiun Fajar',
];
