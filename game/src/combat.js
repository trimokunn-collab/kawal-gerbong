// Combat engine: turns, piles, energy, status effects, enemy intents (including reactive
// intent rewrites), Korupsi Rel modifiers, and the shared op interpreter used by cards,
// potions and enemy moves. Rendering and input live elsewhere; this module only mutates
// state and emits floaters/sounds through callbacks the state carries.
import { PLAYER, CORRUPTION, GOLD_REWARD } from './config.js';
import { cardView, rollCardRewards } from './cards.js';
import { ENEMY_BY_ID, MODIFIERS, rollEncounter } from './enemies.js';
import { POTION_BY_ID, rollPotion } from './relics.js';
import { addFloater, corruptionTier, gainCorruption, gainGold, healPlayer, say } from './state.js';
import { playSound } from './audio.js';

export function makeCombatant(enemyId, rng, state, tier) {
  const base = ENEMY_BY_ID.get(enemyId);
  const hp = rng.int(base.hp[0], base.hp[1]);
  const c = {
    enemyId,
    name: base.name,
    art: base.art,
    tier: base.tier,
    flavor: base.flavor,
    hp,
    maxHp: hp,
    block: 0,
    strength: 0,
    weak: 0,
    vulnerable: 0,
    poison: 0,
    thorns: 0,
    regen: 0,
    platedArmor: 0,
    modifiers: [],
    intent: null,
    lastMoveId: null,
    flash: 0,
    lunge: 0,
    dead: false,
    x: 0,
    y: 0,
  };
  // Elites always carry 1–2 named modifiers; the boss carries 2.
  if (tier === 'elite' || tier === 'boss') {
    const keys = Object.keys(MODIFIERS);
    const count = tier === 'boss' ? 2 : rng.int(1, 2);
    for (let i = 0; i < count; i += 1) applyModifier(c, MODIFIERS[rng.pick(keys)]);
  }
  // Korupsi Rel thresholds buff everyone.
  const ct = corruptionTier(state);
  if (ct >= 1) c.strength += 1;
  if (ct >= 2) c.thorns += 1;
  if (ct >= 3) c.regen += 2;
  if (ct >= 4) c.strength += 2;
  return c;
}

function applyModifier(c, mod) {
  if (c.modifiers.some((m) => m.id === mod.id)) return;
  c.modifiers.push(mod);
  if (mod.strength) c.strength += mod.strength;
  if (mod.thorns) c.thorns += mod.thorns;
  if (mod.regen) c.regen += mod.regen;
  if (mod.platedArmor) c.platedArmor += mod.platedArmor;
}

export function startCombat(state, node) {
  const tier = node.type === 'boss' ? 'boss' : node.type === 'elite' ? 'elite' : 'battle';
  const ids = rollEncounter(state.rng, tier, node.floor);
  const enemies = ids.map((id) => makeCombatant(id, state.rng, state, tier));
  const combat = {
    tier,
    node,
    enemies,
    turn: 0,
    energy: PLAYER.energyPerTurn,
    maxEnergy: PLAYER.energyPerTurn,
    drawPile: state.rng.shuffle(state.player.deck.map((c) => ({ ...c }))),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    playerBlock: 0,
    playerStrength: 0,
    playerWeak: 0,
    playerVulnerable: 0,
    playerPoison: 0,
    playerThorns: 0,
    playerRegen: 0,
    playerPlated: 0,
    attacksThisTurn: 0,
    attacksTotal: 0,
    firstAttackDone: false,
    selectedCard: -1,
    targetMode: false,
    pendingDiscard: 0,
    over: false,
    won: false,
    anim: [],
  };
  state.combat = combat;
  // Relic combat-start hooks.
  let extraDraw = 0;
  for (const relic of state.player.relics) {
    if (relic.hook !== 'combatStart') continue;
    if (relic.draw) extraDraw += relic.draw;
    if (relic.strength) combat.playerStrength += relic.strength;
    if (relic.block) combat.playerBlock += relic.block;
    if (relic.thorns) combat.playerThorns += relic.thorns;
    if (relic.enemyVulnerable) for (const e of enemies) e.vulnerable += relic.enemyVulnerable;
  }
  layoutEnemies(combat);
  for (const e of enemies) chooseIntent(state, combat, e, true);
  beginPlayerTurn(state, combat, extraDraw);
  say(state, tier === 'boss' ? 'Masinis Terakhir menghadang di gerbong depan!' : tier === 'elite' ? 'Elite menghadang! Perhatikan modifier-nya.' : 'Penumpang hantu muncul!', 2.8);
  return combat;
}

export function layoutEnemies(combat) {
  const alive = combat.enemies;
  const spacing = alive.length <= 1 ? 0 : 230;
  alive.forEach((e, i) => {
    e.x = 880 + (i - (alive.length - 1) / 2) * spacing;
    e.y = 330;
  });
}

export function chooseIntent(state, combat, enemy, first = false) {
  const base = ENEMY_BY_ID.get(enemy.enemyId);
  // Reactive rules first: if the player's last turn tripped one, the intent is rewritten.
  for (const rule of base.reactive) {
    if (rule.when === 'playerBlockAtLeast' && combat.playerBlock >= rule.amount) {
      enemy.intent = { ...rule.move, reactive: true };
      return;
    }
    if (rule.when === 'playerAttacksAtLeast' && combat.attacksThisTurn >= rule.amount) {
      enemy.intent = { ...rule.move, reactive: true };
      return;
    }
  }
  let moves = base.moves;
  if (!first && enemy.lastMoveId && moves.length > 1) {
    const filtered = moves.filter((m) => m.id !== enemy.lastMoveId);
    if (filtered.length) moves = filtered;
  }
  const move = state.rng.weighted(moves.map((m) => ({ item: m, weight: m.weight })));
  enemy.intent = { ...move, reactive: false };
}

export function beginPlayerTurn(state, combat, extraDraw = 0) {
  combat.turn += 1;
  state.stats.turnsTaken += 1;
  combat.energy = combat.maxEnergy;
  combat.attacksThisTurn = 0;
  combat.firstAttackDone = false;
  combat.selectedCard = -1;
  combat.targetMode = false;
  // Player block expires at turn start, then plated armor / relics refill it.
  combat.playerBlock = combat.playerPlated;
  for (const relic of state.player.relics) {
    if (relic.hook === 'turnStart' && combat.turn % relic.everyN === 0) combat.energy += relic.energy;
  }
  if (combat.playerRegen > 0) healPlayer(state, combat.playerRegen);
  if (combat.playerPoison > 0) {
    damagePlayer(state, combat, combat.playerPoison, null, true);
    combat.playerPoison = Math.max(0, combat.playerPoison - 1);
  }
  drawCards(state, combat, PLAYER.handSize + extraDraw);
}

export function drawCards(state, combat, count) {
  for (let i = 0; i < count; i += 1) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = state.rng.shuffle(combat.discardPile);
      combat.discardPile = [];
    }
    const c = combat.drawPile.pop();
    c.drawnAt = state.time;
    combat.hand.push(c);
  }
  playSound('draw');
}

export function effectiveDamage(combat, amount, attackerIsPlayer, target) {
  let dmg = amount;
  if (attackerIsPlayer) {
    dmg += combat.playerStrength;
    if (combat.playerWeak > 0) dmg = Math.floor(dmg * 0.75);
  }
  if (target && target.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

export function damageEnemy(state, combat, enemy, amount, opts = {}) {
  if (enemy.dead) return 0;
  let dmg = opts.raw ? amount : effectiveDamage(combat, amount, true, enemy);
  if (opts.pierce) {
    // Pierce ignores half the block.
    const through = Math.floor(enemy.block / 2);
    enemy.block -= through;
    dmg += through;
  }
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const dealt = dmg - blocked;
  enemy.hp -= dealt;
  enemy.flash = 1;
  state.stats.damageDealt += dealt;
  addFloater(state, enemy.x, enemy.y - 120, dealt > 0 ? `-${dealt}` : 'Blok!', dealt > 0 ? '#ffd166' : '#9fd8ff', dealt >= 12);
  if (blocked > 0 && dealt > 0) addFloater(state, enemy.x + 40, enemy.y - 90, `(${blocked} diblokir)`, '#9fd8ff');
  playSound(dealt > 0 ? 'hit' : 'block');
  if (enemy.thorns > 0 && dealt > 0 && !opts.noThorns) {
    damagePlayer(state, combat, enemy.thorns, enemy, true);
    addFloater(state, 300, 250, `Duri -${enemy.thorns}`, '#a8e063');
  }
  if (enemy.hp <= 0) killEnemy(state, combat, enemy);
  checkCombatEnd(state, combat);
  return dealt;
}

export function damagePlayer(state, combat, amount, source, raw = false) {
  let dmg = amount;
  if (source && !raw) {
    dmg += source.strength;
    if (source.weak > 0) dmg = Math.floor(dmg * 0.75);
    if (combat.playerVulnerable > 0) dmg = Math.floor(dmg * 1.5);
  }
  const blocked = Math.min(combat.playerBlock, dmg);
  combat.playerBlock -= blocked;
  const dealt = dmg - blocked;
  state.player.hp -= dealt;
  state.shake = Math.min(1, state.shake + (dealt >= 10 ? 0.7 : 0.35));
  addFloater(state, 300, 250, dealt > 0 ? `-${dealt}` : 'Blok!', dealt > 0 ? '#ff7b6b' : '#9fd8ff', dealt >= 12);
  playSound(dealt > 0 ? 'hurt' : 'block');
  if (combat.playerThorns > 0 && source && dealt > 0) {
    damageEnemy(state, combat, source, combat.playerThorns, { raw: true, noThorns: true });
  }
  if (state.player.hp <= 0) {
    const save = state.player.relics.find((r) => r.hook === 'deathSave');
    if (save && !state.player.deathSaveUsed) {
      state.player.deathSaveUsed = true;
      state.player.hp = save.hp;
      say(state, 'Roda Cadangan menyelamatkanmu! HP 10.', 3);
    } else {
      state.player.hp = 0;
      combat.over = true;
      combat.won = false;
    }
  }
  return dealt;
}

function killEnemy(state, combat, enemy) {
  enemy.dead = true;
  enemy.hp = 0;
  addFloater(state, enemy.x, enemy.y - 150, 'MUSNAH!', '#ffe9a3', true);
  playSound('kill');
  if (enemy.tier === 'elite') state.stats.elitesSlain += 1;
}

export function checkCombatEnd(state, combat) {
  if (combat.over) return;
  if (combat.enemies.every((e) => e.dead)) {
    combat.over = true;
    combat.won = true;
  }
}

// The shared op interpreter. ctx: { source: 'player'|enemy, targetEnemy }
export function applyOps(state, combat, ops, ctx) {
  let lastDamage = 0;
  for (const op of ops) {
    const targetKind = op.target ?? ctx.targetKind ?? 'enemy';
    const targets = resolveTargets(state, combat, targetKind, ctx);
    switch (op.op) {
      case 'damage': {
        const times = op.times ?? 1;
        for (let t = 0; t < times; t += 1) {
          const liveTargets = targetKind === 'randomEnemy' ? resolveTargets(state, combat, targetKind, ctx) : targets;
          for (const target of liveTargets) {
            if (ctx.source === 'player') {
              let amount = op.amount;
              const furnace = state.player.relics.find((r) => r.hook === 'firstAttack');
              if (furnace && !combat.firstAttackDone && ctx.cardType === 'attack') amount += furnace.bonus;
              lastDamage = damageEnemy(state, combat, target, amount, { pierce: op.pierce });
            } else {
              lastDamage = damagePlayer(state, combat, op.amount, ctx.sourceEnemy);
            }
          }
          if (ctx.source === 'player' && ctx.cardType === 'attack') combat.firstAttackDone = true;
        }
        break;
      }
      case 'block':
        if (ctx.source === 'player') { combat.playerBlock += op.amount; addFloater(state, 300, 290, `+${op.amount} Blok`, '#9fd8ff'); playSound('block'); }
        else { ctx.sourceEnemy.block += op.amount; addFloater(state, ctx.sourceEnemy.x, ctx.sourceEnemy.y - 110, `+${op.amount} Blok`, '#9fd8ff'); }
        break;
      case 'blockFromDamage':
        combat.playerBlock += lastDamage;
        addFloater(state, 300, 290, `+${lastDamage} Blok`, '#9fd8ff');
        break;
      case 'draw': drawCards(state, combat, op.amount); break;
      case 'drawIfVulnerable':
        if (ctx.targetEnemy && ctx.targetEnemy.vulnerable > 0) drawCards(state, combat, op.amount);
        break;
      case 'energy': combat.energy += op.amount; addFloater(state, 180, 620, `+${op.amount} Energi`, '#ffd166'); break;
      case 'strength':
        if (ctx.source === 'player') combat.playerStrength += op.amount;
        else ctx.sourceEnemy.strength += op.amount;
        break;
      case 'weak':
        for (const t of targets) { if (t === 'player') combat.playerWeak += op.amount; else t.weak += op.amount; }
        break;
      case 'vulnerable':
        for (const t of targets) { if (t === 'player') combat.playerVulnerable += op.amount; else t.vulnerable += op.amount; }
        break;
      case 'poison':
        for (const t of targets) { if (t === 'player') combat.playerPoison += op.amount; else t.poison += op.amount; }
        break;
      case 'heal': healPlayer(state, op.amount); addFloater(state, 300, 270, `+${op.amount} HP`, '#7be382'); playSound('heal'); break;
      case 'thorns': combat.playerThorns += op.amount; break;
      case 'regen':
        if (ctx.source === 'player') combat.playerRegen += op.amount;
        else ctx.sourceEnemy.regen += op.amount;
        break;
      case 'platedArmor': combat.playerPlated += op.amount; combat.playerBlock += op.amount; break;
      case 'rhythm': combat.rhythm = op.amount; break;
      case 'discardRandom': {
        for (let i = 0; i < op.amount && combat.hand.length; i += 1) {
          const idx = state.rng.int(0, combat.hand.length - 1);
          combat.discardPile.push(combat.hand.splice(idx, 1)[0]);
        }
        break;
      }
      case 'discardChoose': combat.pendingDiscard += op.amount; break;
      case 'goldOnKill': combat.goldOnKill = op.amount; break;
      case 'summon': {
        const summoned = makeCombatant(op.enemy, state.rng, state, 'battle');
        combat.enemies.push(summoned);
        layoutEnemies(combat);
        chooseIntent(state, combat, summoned, true);
        addFloater(state, summoned.x, summoned.y - 130, 'Muncul!', '#c8a2ff', true);
        break;
      }
      default: break;
    }
    if (combat.over) return;
  }
}

function resolveTargets(state, combat, targetKind, ctx) {
  const alive = combat.enemies.filter((e) => !e.dead);
  switch (targetKind) {
    case 'allEnemies': return alive;
    case 'randomEnemy': return alive.length ? [state.rng.pick(alive)] : [];
    case 'self': return ctx.source === 'player' ? [] : [ctx.sourceEnemy];
    case 'enemy': return ctx.source === 'player' ? (ctx.targetEnemy ? [ctx.targetEnemy] : []) : ['player'];
    default: return [];
  }
}

export function canPlayCard(state, combat, index) {
  const inst = combat.hand[index];
  if (!inst || combat.over) return false;
  return cardView(inst).cost <= combat.energy;
}

export function playCard(state, combat, index, targetEnemy) {
  const inst = combat.hand[index];
  if (!inst) return false;
  const view = cardView(inst);
  if (view.cost > combat.energy) { say(state, 'Energi tidak cukup!'); return false; }
  if (view.target === 'enemy' && (!targetEnemy || targetEnemy.dead)) return false;
  combat.energy -= view.cost;
  combat.hand.splice(index, 1);
  combat.selectedCard = -1;
  combat.targetMode = false;
  state.stats.cardsPlayed += 1;
  if (view.type === 'attack') {
    combat.attacksThisTurn += 1;
    combat.attacksTotal += 1;
    if (combat.rhythm && combat.attacksTotal % combat.rhythm === 0) drawCards(state, combat, 1);
  }
  const wasAlive = targetEnemy ? !targetEnemy.dead : false;
  applyOps(state, combat, view.ops, { source: 'player', targetEnemy, targetKind: view.target, cardType: view.type });
  if (combat.goldOnKill && targetEnemy && wasAlive && targetEnemy.dead) {
    const g = gainGold(state, combat.goldOnKill);
    addFloater(state, targetEnemy.x, targetEnemy.y - 180, `+${g} Emas`, '#ffd166', true);
  }
  combat.goldOnKill = 0;
  if (view.exhaust) combat.exhaustPile.push(inst);
  else if (view.type !== 'power') combat.discardPile.push(inst);
  playSound(view.type === 'attack' ? 'swing' : 'card');
  // Reactive intents re-evaluate immediately so the player sees the rewrite happen.
  for (const e of combat.enemies) if (!e.dead) chooseIntent(state, combat, e);
  checkCombatEnd(state, combat);
  return true;
}

export function discardChosen(state, combat, index) {
  if (combat.pendingDiscard <= 0) return false;
  const inst = combat.hand[index];
  if (!inst) return false;
  combat.hand.splice(index, 1);
  combat.discardPile.push(inst);
  combat.pendingDiscard -= 1;
  return true;
}

export function usePotion(state, combat, potionIndex, targetEnemy) {
  const potionId = state.player.potions[potionIndex];
  if (!potionId || combat.over) return false;
  const potion = POTION_BY_ID.get(potionId);
  if (potion.target === 'enemy' && (!targetEnemy || targetEnemy.dead)) return false;
  state.player.potions.splice(potionIndex, 1);
  applyOps(state, combat, potion.ops, { source: 'player', targetEnemy, targetKind: potion.target, cardType: 'skill' });
  playSound('potion');
  checkCombatEnd(state, combat);
  return true;
}

export function endPlayerTurn(state, combat) {
  if (combat.over) return;
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  // Enemy phase: poison ticks, regen, then each living enemy executes its shown intent.
  for (const enemy of combat.enemies) {
    if (enemy.dead || combat.over) continue;
    enemy.block = enemy.platedArmor;
    if (enemy.poison > 0) {
      enemy.hp -= enemy.poison;
      addFloater(state, enemy.x, enemy.y - 120, `Racun -${enemy.poison}`, '#a8e063');
      enemy.poison = Math.max(0, enemy.poison - 1);
      if (enemy.hp <= 0) { killEnemy(state, combat, enemy); checkCombatEnd(state, combat); continue; }
    }
    if (enemy.regen > 0) enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.regen);
    enemy.lunge = 1;
    const intent = enemy.intent;
    enemy.lastMoveId = intent.id;
    applyOps(state, combat, intent.ops, { source: 'enemy', sourceEnemy: enemy, targetKind: 'enemy' });
    if (combat.over) return;
    enemy.weak = Math.max(0, enemy.weak - 1);
    enemy.vulnerable = Math.max(0, enemy.vulnerable - 1);
  }
  if (combat.over) return;
  combat.playerWeak = Math.max(0, combat.playerWeak - 1);
  combat.playerVulnerable = Math.max(0, combat.playerVulnerable - 1);
  for (const e of combat.enemies) if (!e.dead) chooseIntent(state, combat, e);
  beginPlayerTurn(state, combat);
}

export function combatRewards(state, combat) {
  const range = GOLD_REWARD[combat.tier] ?? GOLD_REWARD.battle;
  const gold = gainGold(state, state.rng.int(range[0], range[1]));
  const choices = 3 + (state.player.relics.some((r) => r.id === 'buku-jadwal') ? 1 : 0);
  const cards = rollCardRewards(state.rng, state.unlocks, choices);
  let potion = null;
  if (state.rng.chance(0.35) && state.player.potions.length < PLAYER.potionSlots) potion = rollPotion(state.rng);
  gainCorruption(state, combat.tier === 'elite' ? CORRUPTION.perElite : combat.tier === 'boss' ? CORRUPTION.perBoss : CORRUPTION.perRoom);
  state.stats.roomsCleared += 1;
  return { gold, cards, potion };
}

export function intentSummary(enemy) {
  const intent = enemy.intent;
  if (!intent) return { icon: 'unknown', text: '?' };
  return { icon: intent.kind, text: intent.label, reactive: !!intent.reactive };
}
