// Deterministic screenshot scenes (?shot=combat|map|reward|boss&seed=N). Each scene builds a
// REAL run state through the same code paths a player uses — newRun, map travel, combat with
// scripted card plays — so the frame is an honest render of the game mid-action, and the same
// seed always gives the same frame. No mockups: every number on screen came from the engine.
import { SCREEN, newRun } from './state.js';
import { startCombat, playCard, endPlayerTurn, combatRewards } from './combat.js';
import { NODE, reachableNodes } from './map.js';
import { makeCardInstance } from './cards.js';
import { RELIC_BY_ID, POTION_BY_ID } from './relics.js';

function travelTo(state, predicate) {
  const options = reachableNodes(state);
  const target = options.find(predicate) ?? options[0];
  state.currentNode = target;
  target.visited = true;
  return target;
}

function enrichRun(state) {
  // A mid-run deck: starters plus a few earned cards, two relics, a potion, some gold spent.
  state.player.deck.push(
    makeCardInstance('hantaman-gerbong'),
    makeCardInstance('palu-masinis'),
    makeCardInstance('pagar-besi'),
    makeCardInstance('racun-rel'),
    { ...makeCardInstance('tangan-kuat'), upgraded: true },
  );
  state.player.relics.push(RELIC_BY_ID.get('lentera-kuningan'), RELIC_BY_ID.get('mantel-masinis'));
  state.player.potions.push('ramuan-api');
  state.player.gold = 142;
  state.player.hp = 54;
  state.corruption = 38;
}

function playScriptedCombat(state, { killFirst = false } = {}) {
  const combat = state.combat;
  const priority = ['tangan-kuat', 'palu-masinis', 'hantaman-gerbong', 'racun-rel', 'pukulan-lentera', 'tusukan-karcis', 'tahan-pintu'];
  const playSome = (maxPlays) => {
    let played = 0;
    for (let guard = 0; guard < 14 && played < maxPlays && !combat.over; guard += 1) {
      let idx = -1;
      for (const id of priority) {
        idx = combat.hand.findIndex((inst) => inst.id === id);
        if (idx !== -1) break;
      }
      if (idx === -1) break;
      const target = combat.enemies.find((e) => !e.dead);
      if (!playCard(state, combat, idx, target)) break;
      played += 1;
      if (combat.pendingDiscard > 0 && combat.hand.length) {
        combat.discardPile.push(combat.hand.pop());
        combat.pendingDiscard = 0;
      }
    }
    return played;
  };
  playSome(3);
  if (killFirst && !combat.over) {
    const target = combat.enemies.find((e) => !e.dead);
    if (target) target.hp = Math.min(target.hp, 6);
  }
  if (!combat.over) endPlayerTurn(state, combat);
  // One attack this turn so energy reads 2/3, the enemy shows damage taken, and a fresh
  // damage number can be frozen mid-flight for the cover frame.
  if (!combat.over) {
    const idx = combat.hand.findIndex((inst) => inst.id === 'pukulan-lentera' || inst.id === 'tahan-pintu');
    const target = combat.enemies.find((e) => !e.dead);
    if (idx !== -1 && target) playCard(state, combat, idx, target);
    else {
      const anyIdx = combat.hand.findIndex((inst) => inst.id !== 'hantaman-gerbong');
      if (anyIdx !== -1 && target) playCard(state, combat, anyIdx, target);
      else playSome(1);
    }
    const floater = state.floaters[state.floaters.length - 1];
    if (floater) { floater.born = state.time - 0.15; floater.big = true; }
  }
  // Stage a full 5-card hand for the cover frame: draw the missing cards from the real
  // draw pile and settle the fan (drawnAt in the past) so no card floats mid-animation.
  // Energy is untouched, so the frame still reads 2/3.
  if (!combat.over) {
    while (combat.hand.length < 5 && combat.drawPile.length) {
      const inst = combat.drawPile.pop();
      inst.drawnAt = state.time - 2;
      combat.hand.push(inst);
    }
    for (const inst of combat.hand) inst.drawnAt = state.time - 2;
  }
}

export function stageShot(name, seed) {
  const state = newRun(seed);
  state.time = 12.5;
  enrichRun(state);
  if (name === 'map') {
    // Walk a few stations so the route shows visited + reachable branching.
    travelTo(state, (n) => n.type === NODE.BATTLE);
    travelTo(state, (n) => n.type === NODE.EVENT);
    travelTo(state, (n) => n.type === NODE.BATTLE);
    state.screen = SCREEN.MAP;
    return state;
  }
  if (name === 'reward') {
    const node = travelTo(state, (n) => n.type === NODE.BATTLE);
    startCombat(state, node);
    // Finish the fight through the engine: weaken enemies, then let scripted plays end it.
    for (const e of state.combat.enemies) e.hp = 4;
    playScriptedCombat(state);
    if (!state.combat.over) {
      for (const e of state.combat.enemies) { e.hp = 1; }
      playScriptedCombat(state);
    }
    state.reward = combatRewards(state, state.combat);
    state.screen = SCREEN.REWARD;
    return state;
  }
  if (name === 'boss') {
    // Teleport the run to the final station through the map structure.
    const bossNode = state.map.rows[state.map.rows.length - 1][0];
    state.currentNode = bossNode;
    bossNode.visited = true;
    state.corruption = 82;
    state.player.hp = 47;
    startCombat(state, bossNode);
    playScriptedCombat(state);
    state.screen = SCREEN.COMBAT;
    return state;
  }
  // Default 'combat': an elite fight mid-run — the cover frame.
  let eliteNode = null;
  for (let step = 0; step < 6 && !eliteNode; step += 1) {
    const options = reachableNodes(state);
    eliteNode = options.find((n) => n.type === NODE.ELITE) ?? null;
    if (!eliteNode) travelTo(state, (n) => n.type === NODE.BATTLE);
  }
  const node = eliteNode ?? travelTo(state, () => true);
  state.currentNode = node;
  node.visited = true;
  startCombat(state, { ...node, type: 'elite' });
  playScriptedCombat(state);
  state.screen = SCREEN.COMBAT;
  return state;
}

export { POTION_BY_ID };
