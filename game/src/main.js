// KAWAL GERBONG — main loop and action routing. Owns the canvas, the fixed-timestep update,
// screen transitions (map travel, combat resolution, shop/rest/event flows), and run
// start/finish bookkeeping into Buku Perjalanan.
import { VIEW, RUN, PRICES, PLAYER } from './config.js';
import { SCREEN, newRun, say, gainGold, healPlayer } from './state.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { startCombat, playCard, endPlayerTurn, combatRewards, usePotion, discardChosen, canPlayCard } from './combat.js';
import { cardView, makeCardInstance, upgradeCard, rollCardRewards } from './cards.js';
import { rollRelic, rollPotion } from './relics.js';
import { rollEvent, applyEventChoice } from './events.js';
import { loadMeta, recordRun } from './meta.js';
import { NODE } from './map.js';
import { playSound, startRumble, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed'));

let state;
if (shotName) {
  state = stageShot(shotName, Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 7);
  state.shotMode = true;
} else {
  state = freshTitleState();
}

function freshTitleState() {
  const s = newRun(Math.floor(Math.random() * 1e9));
  s.screen = SCREEN.TITLE;
  s.meta = loadMeta();
  return s;
}

function startNewRun() {
  const seed = Math.floor(Math.random() * 1e9);
  state = newRun(seed);
  state.screen = SCREEN.MAP;
  say(state, 'Kereta berangkat. Pilih stasiun pertamamu, Kondektur.', 3.4);
  playSound('whistle');
  startRumble();
}

function finishRun(victory) {
  const fresh = recordRun(state.meta, state, victory);
  state.freshUnlocks = fresh;
  state.screen = victory ? SCREEN.VICTORY : SCREEN.OVER;
  playSound(victory ? 'victory' : 'defeat');
  statusEl.textContent = victory ? 'Kemenangan! Kereta tiba di fajar.' : 'Run berakhir. Kondektur tumbang.';
}

function enterNode(node) {
  state.currentNode = node;
  node.visited = true;
  playSound('click');
  switch (node.type) {
    case NODE.BATTLE:
    case NODE.ELITE:
    case NODE.BOSS:
      startCombat(state, node);
      state.screen = SCREEN.COMBAT;
      break;
    case NODE.SHOP:
      state.shop = buildShop(state);
      state.screen = SCREEN.SHOP;
      break;
    case NODE.REST:
      state.restUpgrading = false;
      state.screen = SCREEN.REST;
      break;
    case NODE.EVENT:
      state.event = { current: rollEvent(state.rng), result: null };
      state.screen = SCREEN.EVENT;
      break;
    default:
      state.screen = SCREEN.MAP;
      break;
  }
}

function buildShop(s) {
  const price = (range) => s.rng.int(range[0], range[1]);
  const cards = rollCardRewards(s.rng, s.unlocks, 3).map((card) => ({
    card,
    price: price(card.rarity === 'rare' ? PRICES.cardRare : card.rarity === 'uncommon' ? PRICES.cardUncommon : PRICES.cardCommon),
    sold: false,
  }));
  const relicItem = rollRelic(s.rng, new Set(s.player.relics.map((r) => r.id)), s.unlocks);
  return {
    cards,
    relic: relicItem ? { item: relicItem, price: price(PRICES.relic), sold: false } : null,
    potions: [0, 1].map(() => ({ item: rollPotion(s.rng), price: price(PRICES.potion), sold: false })),
    removing: false,
  };
}

function gainRelic(relic) {
  state.player.relics.push(relic);
  if (relic.hook === 'onGain' && relic.maxHp) {
    state.player.maxHp += relic.maxHp;
    healPlayer(state, relic.maxHp);
  }
  say(state, `Relic didapat: ${relic.name} — ${relic.text}`, 3.4);
}

function resolveCombatEnd() {
  const combat = state.combat;
  if (!combat || !combat.over) return;
  if (!combat.won) {
    finishRun(false);
    return;
  }
  if (combat.tier === 'boss') {
    finishRun(true);
    return;
  }
  const reward = combatRewards(state, combat);
  if (combat.tier === 'elite') {
    const relic = rollRelic(state.rng, new Set(state.player.relics.map((r) => r.id)), state.unlocks);
    if (relic) {
      reward.relic = relic;
      gainRelic(relic);
    }
  }
  if (reward.potion) state.player.potions.push(reward.potion.id);
  state.reward = reward;
  state.screen = SCREEN.REWARD;
  playSound('coin');
}

function afterReward() {
  state.reward = null;
  state.combat = null;
  state.screen = SCREEN.MAP;
  say(state, 'Pilih stasiun berikutnya.', 2.4);
}

function tryPlayHandCard(index) {
  const combat = state.combat;
  if (!combat || combat.over) return;
  if (combat.pendingDiscard > 0) {
    discardChosen(state, combat, index);
    return;
  }
  const inst = combat.hand[index];
  if (!inst) return;
  const view = cardView(inst);
  if (!canPlayCard(state, combat, index)) {
    say(state, 'Energi tidak cukup untuk kartu itu.');
    return;
  }
  if (view.target === 'enemy') {
    const alive = combat.enemies.filter((e) => !e.dead);
    if (alive.length === 1) {
      playCard(state, combat, index, alive[0]);
    } else {
      combat.selectedCard = index;
      combat.targetMode = true;
      playSound('click');
      return;
    }
  } else {
    playCard(state, combat, index, null);
  }
  resolveCombatEnd();
}

const actions = {
  onRegion(r) {
    if (state.shotMode) return;
    switch (r.id) {
      case 'startRun': startNewRun(); break;
      case 'openMeta': state.metaReturn = state.screen; state.screen = SCREEN.META; break;
      case 'closeMeta': state.screen = state.metaReturn === SCREEN.META || !state.metaReturn ? SCREEN.TITLE : state.metaReturn; break;
      case 'openHelp': state.overlay = 'help'; break;
      case 'closeOverlay': state.overlay = null; state.deckMode = 'view'; break;
      case 'openDeck': state.overlay = 'deck'; state.deckMode = state.shop?.removing ? 'remove' : state.restUpgrading ? 'upgrade' : 'view'; break;
      case 'drawPile': state.overlay = 'pile'; state.pileView = 'drawPile'; break;
      case 'discardPile': state.overlay = 'pile'; state.pileView = 'discardPile'; break;
      case 'exhaustPile': state.overlay = 'pile'; state.pileView = 'exhaustPile'; break;
      case 'node': enterNode(r.data.node); break;
      case 'card': tryPlayHandCard(r.data.index); break;
      case 'enemy': {
        const combat = state.combat;
        if (combat && combat.targetMode && combat.selectedCard >= 0) {
          playCard(state, combat, combat.selectedCard, r.data.enemy);
          resolveCombatEnd();
        } else if (state.pendingPotion != null) {
          usePotion(state, combat, state.pendingPotion, r.data.enemy);
          state.pendingPotion = null;
          resolveCombatEnd();
        }
        break;
      }
      case 'endTurn': {
        endPlayerTurn(state, state.combat);
        resolveCombatEnd();
        break;
      }
      case 'potion': {
        const combat = state.combat;
        if (!combat) { say(state, 'Ramuan hanya bisa dipakai saat bertarung.'); break; }
        const alive = combat.enemies.filter((e) => !e.dead);
        if (alive.length === 1) { usePotion(state, combat, r.data.index, alive[0]); resolveCombatEnd(); }
        else { state.pendingPotion = r.data.index; say(state, 'Klik musuh sasaran ramuan.'); }
        break;
      }
      case 'rewardCard': {
        const c = state.reward.cards[r.data.index];
        state.player.deck.push(makeCardInstance(c.id));
        say(state, `${c.name} masuk dekmu.`, 2.6);
        playSound('card');
        afterReward();
        break;
      }
      case 'skipReward': {
        const g = gainGold(state, RUN.skipRewardGold);
        say(state, `Kartu dilewati. Emas +${g}.`, 2.6);
        playSound('coin');
        afterReward();
        break;
      }
      case 'shopCard': {
        const item = state.shop.cards[r.data.index];
        if (state.player.gold >= item.price && !item.sold) {
          state.player.gold -= item.price;
          item.sold = true;
          state.player.deck.push(makeCardInstance(item.card.id));
          say(state, `${item.card.name} dibeli.`, 2.4);
          playSound('coin');
        } else say(state, 'Emas tidak cukup.');
        break;
      }
      case 'shopRelic': {
        const item = state.shop.relic;
        if (item && state.player.gold >= item.price && !item.sold) {
          state.player.gold -= item.price;
          item.sold = true;
          gainRelic(item.item);
          playSound('coin');
        } else say(state, 'Emas tidak cukup.');
        break;
      }
      case 'shopPotion': {
        const item = state.shop.potions[r.data.index];
        if (state.player.potions.length >= PLAYER.potionSlots) { say(state, 'Tas ramuan penuh (maks 3).'); break; }
        if (state.player.gold >= item.price && !item.sold) {
          state.player.gold -= item.price;
          item.sold = true;
          state.player.potions.push(item.item.id);
          say(state, `${item.item.name} dibeli.`, 2.4);
          playSound('coin');
        } else say(state, 'Emas tidak cukup.');
        break;
      }
      case 'shopRemove': {
        if (state.player.gold >= state.player.removeCost) {
          state.shop.removing = true;
          state.overlay = 'deck';
          state.deckMode = 'remove';
        }
        break;
      }
      case 'leaveShop': state.shop = null; state.screen = SCREEN.MAP; break;
      case 'restHeal': {
        healPlayer(state, Math.floor(state.player.maxHp * RUN.restHealFraction));
        playSound('heal');
        say(state, 'Kamu tidur nyenyak di gerbong istirahat.', 2.6);
        state.screen = SCREEN.MAP;
        break;
      }
      case 'restUpgrade': {
        state.restUpgrading = true;
        state.overlay = 'deck';
        state.deckMode = 'upgrade';
        break;
      }
      case 'deckCard': {
        const idx = r.data.index;
        if (state.deckMode === 'upgrade') {
          const inst = state.player.deck[idx];
          if (inst.upgraded) { say(state, 'Kartu itu sudah versi +.'); break; }
          state.player.deck[idx] = upgradeCard(inst);
          say(state, `${cardView(state.player.deck[idx]).name} diasah!`, 2.8);
          playSound('card');
          state.overlay = null;
          state.restUpgrading = false;
          state.screen = SCREEN.MAP;
        } else if (state.deckMode === 'remove') {
          const inst = state.player.deck[idx];
          state.player.gold -= state.player.removeCost;
          state.player.removeCost += RUN.removeCardCostGrowth;
          state.player.deck.splice(idx, 1);
          say(state, `${cardView(inst).name} dibuang dari dek.`, 2.8);
          state.overlay = null;
          state.shop.removing = false;
        }
        break;
      }
      case 'eventChoice': {
        state.event.result = applyEventChoice(state, state.event.current, r.data.index);
        break;
      }
      case 'eventDone': state.event = null; state.screen = SCREEN.MAP; break;
      case 'relic': break;
      default: break;
    }
  },
  onEmptyClick() {
    if (state.combat && state.combat.targetMode) {
      state.combat.targetMode = false;
      state.combat.selectedCard = -1;
    }
    state.pendingPotion = null;
  },
  onNumber(index) {
    if (state.screen === SCREEN.COMBAT) tryPlayHandCard(index);
    else if (state.screen === SCREEN.REWARD && state.reward.cards[index]) actions.onRegion({ id: 'rewardCard', data: { index } });
    else if (state.screen === SCREEN.EVENT && !state.event.result && state.event.current.choices[index]) actions.onRegion({ id: 'eventChoice', data: { index } });
  },
  onSpace() {
    if (state.screen === SCREEN.COMBAT && !state.overlay) {
      endPlayerTurn(state, state.combat);
      resolveCombatEnd();
    }
  },
  onEscape() {
    if (state.overlay) { state.overlay = null; state.deckMode = 'view'; return; }
    if (state.combat && state.combat.targetMode) { state.combat.targetMode = false; state.combat.selectedCard = -1; return; }
    if (state.screen === SCREEN.SHOP) { state.shop = null; state.screen = SCREEN.MAP; return; }
    if (state.screen === SCREEN.META) { state.screen = state.metaReturn && state.metaReturn !== SCREEN.META ? state.metaReturn : SCREEN.TITLE; }
  },
  onDeckKey() {
    if (state.screen === SCREEN.TITLE) return;
    state.overlay = state.overlay === 'deck' ? null : 'deck';
    state.deckMode = state.shop?.removing ? 'remove' : state.restUpgrading ? 'upgrade' : 'view';
  },
  onHelpKey() {
    state.overlay = state.overlay === 'help' ? null : 'help';
  },
  onMuteKey() {
    const muted = toggleMute();
    say(state, muted ? 'Suara dimatikan.' : 'Suara dinyalakan.', 1.6);
  },
  onEnter() {
    if (state.screen === SCREEN.TITLE) startNewRun();
  },
};

attachInput(canvas, () => state, actions);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.shotMode) {
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt * 2.2);
    state.floaters = state.floaters.filter((f) => state.time - f.born < f.life);
    if (state.combat) {
      for (const e of state.combat.enemies) {
        e.flash = Math.max(0, e.flash - dt * 3);
        e.lunge = Math.max(0, e.lunge - dt * 3.5);
      }
    }
  }
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

statusEl.textContent = 'KAWAL GERBONG siap. Tekan Enter atau klik Berangkat untuk memulai run.';
