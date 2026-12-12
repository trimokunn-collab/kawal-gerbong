// Run state: one object the whole game reads and mutates. Screens are string constants;
// render.js draws state.screen, input.js routes clicks/keys into the action handlers in
// main.js, and combat.js owns the fight sub-state.
import { PLAYER, RUN } from './config.js';
import { Rng } from './random.js';
import { STARTER_DECK, makeCardInstance } from './cards.js';
import { generateMap } from './map.js';
import { loadMeta } from './meta.js';

export const SCREEN = {
  TITLE: 'title',
  MAP: 'map',
  COMBAT: 'combat',
  REWARD: 'reward',
  SHOP: 'shop',
  REST: 'rest',
  EVENT: 'event',
  META: 'meta',
  OVER: 'over',
  VICTORY: 'victory',
};

export function newRun(seed) {
  const rng = new Rng(seed);
  const meta = loadMeta();
  const unlocks = new Set(meta.unlocks);
  const deck = STARTER_DECK.map((id) => makeCardInstance(id));
  if (unlocks.has('awal-kuat')) deck.push(makeCardInstance('hantaman-gerbong'));
  const state = {
    seed,
    rng,
    screen: SCREEN.MAP,
    meta,
    unlocks,
    player: {
      hp: PLAYER.maxHp + (unlocks.has('awal-kuat') ? 5 : 0),
      maxHp: PLAYER.maxHp + (unlocks.has('awal-kuat') ? 5 : 0),
      gold: PLAYER.startGold,
      deck,
      relics: [],
      potions: [],
      removeCost: RUN.removeCardBaseCost,
      deathSaveUsed: false,
    },
    map: generateMap(rng),
    currentNode: null,
    corruption: 0,
    stats: { roomsCleared: 0, damageDealt: 0, cardsPlayed: 0, elitesSlain: 0, goldEarned: 0, turnsTaken: 0 },
    combat: null,
    reward: null,
    shop: null,
    event: null,
    message: '',
    messageUntil: 0,
    overlay: null, // 'help' | 'deck' | 'relic' | null
    hover: null,
    time: 0,
    shake: 0,
    floaters: [],
    log: [],
  };
  state.currentNode = state.map.start;
  return state;
}

export function say(state, text, seconds = 2.6) {
  state.message = text;
  state.messageUntil = state.time + seconds;
  state.log.push(text);
  if (state.log.length > 8) state.log.shift();
}

export function addFloater(state, x, y, text, color, big = false) {
  state.floaters.push({ x, y, text, color, born: state.time, life: big ? 1.3 : 0.95, big });
}

export function corruptionTier(state) {
  if (state.corruption >= 100) return 4;
  if (state.corruption >= 75) return 3;
  if (state.corruption >= 50) return 2;
  if (state.corruption >= 25) return 1;
  return 0;
}

export function gainCorruption(state, amount) {
  const slow = state.player.relics.some((r) => r.id === 'peta-lama') ? 2 : 0;
  const before = corruptionTier(state);
  state.corruption = Math.min(100, state.corruption + Math.max(1, amount - slow));
  const after = corruptionTier(state);
  if (after > before) {
    say(state, `Korupsi Rel mencapai ambang baru! Musuh makin kuat.`, 3.4);
  }
}

export function healPlayer(state, amount) {
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + amount);
}

export function gainGold(state, amount) {
  const bonus = state.player.relics.some((r) => r.id === 'karcis-emas') ? 1.5 : 1;
  const gained = Math.round(amount * bonus);
  state.player.gold += gained;
  state.stats.goldEarned += gained;
  return gained;
}
