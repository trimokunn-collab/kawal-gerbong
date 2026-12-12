// The card pool: ~30 distinct cards across attack / skill / power, three rarities, each with
// an upgraded "+" form. Effects are data, executed by combat.js — a card is a list of ops so
// the same interpreter powers cards, potions and enemy moves.
//
// Op vocabulary (target: 'enemy' | 'allEnemies' | 'self' | 'randomEnemy'):
//   damage {amount, times?}  block {amount}  draw {amount}  energy {amount}
//   strength {amount}  weak {amount}  vulnerable {amount}  poison {amount}
//   heal {amount}  gold {amount}  thorns {amount}  regen {amount}
//   exhaustSelf  retainHand (power flag)  platedArmor {amount}
export const CARD_TYPES = { ATTACK: 'attack', SKILL: 'skill', POWER: 'power' };

function card(id, name, type, rarity, cost, text, ops, opts = {}) {
  return { id, name, type, rarity, cost, text, ops, target: opts.target ?? (type === 'attack' ? 'enemy' : 'self'), exhaust: !!opts.exhaust, unlock: opts.unlock ?? null };
}

export const CARDS = [
  // ---- Starter / common attacks ----
  card('pukulan-lentera', 'Pukulan Lentera', 'attack', 'common', 1, 'Serang 6.', [{ op: 'damage', amount: 6 }]),
  card('sabetan-rel', 'Sabetan Rel', 'attack', 'common', 1, 'Serang 8. Buang 1 kartu acak.', [{ op: 'damage', amount: 8 }, { op: 'discardRandom', amount: 1 }]),
  card('tusukan-karcis', 'Tusukan Karcis', 'attack', 'common', 0, 'Serang 4. Ambil 1 kartu.', [{ op: 'damage', amount: 4 }, { op: 'draw', amount: 1 }]),
  card('hantaman-gerbong', 'Hantaman Gerbong', 'attack', 'common', 2, 'Serang 14.', [{ op: 'damage', amount: 14 }]),
  card('lemparan-batu-bara', 'Lemparan Batu Bara', 'attack', 'common', 1, 'Serang 5 dua kali.', [{ op: 'damage', amount: 5, times: 2 }]),
  card('semprotan-uap', 'Semprotan Uap', 'attack', 'common', 1, 'Serang SEMUA musuh 4.', [{ op: 'damage', amount: 4, target: 'allEnemies' }], { target: 'allEnemies' }),
  // ---- Common skills ----
  card('tahan-pintu', 'Tahan Pintu', 'skill', 'common', 1, 'Dapat 5 Blok.', [{ op: 'block', amount: 5 }]),
  card('perisai-koper', 'Perisai Koper', 'skill', 'common', 1, 'Dapat 8 Blok. Buang 1 kartu.', [{ op: 'block', amount: 8 }, { op: 'discardChoose', amount: 1 }]),
  card('istirahat-singkat', 'Istirahat Singkat', 'skill', 'common', 1, 'Ambil 2 kartu.', [{ op: 'draw', amount: 2 }]),
  card('lonceng-peringatan', 'Lonceng Peringatan', 'skill', 'common', 1, 'Musuh Lemah 2.', [{ op: 'weak', amount: 2 }]),
  card('tinta-penanda', 'Tinta Penanda', 'skill', 'common', 1, 'Musuh Rentan 2.', [{ op: 'vulnerable', amount: 2 }]),
  card('obat-sederhana', 'Obat Sederhana', 'skill', 'common', 1, 'Pulih 4 HP. Habis pakai.', [{ op: 'heal', amount: 4 }], { exhaust: true }),
  // ---- Uncommon ----
  card('palu-masinis', 'Palu Masinis', 'attack', 'uncommon', 2, 'Serang 10. Musuh Rentan 2.', [{ op: 'damage', amount: 10 }, { op: 'vulnerable', amount: 2 }]),
  card('rantai-pengait', 'Rantai Pengait', 'attack', 'uncommon', 1, 'Serang 7. Musuh Lemah 1.', [{ op: 'damage', amount: 7 }, { op: 'weak', amount: 1 }]),
  card('bidikan-sinyal', 'Bidikan Sinyal', 'attack', 'uncommon', 1, 'Serang 9. Jika musuh Rentan, ambil 1 kartu.', [{ op: 'damage', amount: 9 }, { op: 'drawIfVulnerable', amount: 1 }]),
  card('ledakan-tungku', 'Ledakan Tungku', 'attack', 'uncommon', 2, 'Serang SEMUA musuh 9. Habis pakai.', [{ op: 'damage', amount: 9, target: 'allEnemies' }], { target: 'allEnemies', exhaust: true }),
  card('pagar-besi', 'Pagar Besi', 'skill', 'uncommon', 2, 'Dapat 12 Blok.', [{ op: 'block', amount: 12 }]),
  card('jadwal-rapi', 'Jadwal Rapi', 'skill', 'uncommon', 0, 'Dapat 1 Energi. Habis pakai.', [{ op: 'energy', amount: 1 }], { exhaust: true }),
  card('senter-besar', 'Senter Besar', 'skill', 'uncommon', 1, 'SEMUA musuh Lemah 1 dan Rentan 1.', [{ op: 'weak', amount: 1, target: 'allEnemies' }, { op: 'vulnerable', amount: 1, target: 'allEnemies' }], { target: 'allEnemies' }),
  card('kopi-pahit', 'Kopi Pahit', 'skill', 'uncommon', 1, 'Ambil 3 kartu. Buang 1 kartu.', [{ op: 'draw', amount: 3 }, { op: 'discardChoose', amount: 1 }]),
  card('racun-rel', 'Racun Rel', 'skill', 'uncommon', 1, 'Musuh Beracun 5.', [{ op: 'poison', amount: 5 }]),
  card('mantel-tebal', 'Mantel Tebal', 'power', 'uncommon', 1, 'Duri 3.', [{ op: 'thorns', amount: 3 }]),
  card('tangan-kuat', 'Tangan Kuat', 'power', 'uncommon', 1, 'Kekuatan +2.', [{ op: 'strength', amount: 2 }]),
  // ---- Rare ----
  card('tabrakan-akhir', 'Tabrakan Akhir', 'attack', 'rare', 3, 'Serang 24. Habis pakai.', [{ op: 'damage', amount: 24 }], { exhaust: true }),
  card('hujan-paku', 'Hujan Paku', 'attack', 'rare', 2, 'Serang musuh acak 3 sebanyak 5 kali.', [{ op: 'damage', amount: 3, times: 5, target: 'randomEnemy' }], { target: 'randomEnemy' }),
  card('pisau-potong-tiket', 'Pisau Potong Tiket', 'attack', 'rare', 1, 'Serang 6. Jika membunuh, dapat 15 Emas.', [{ op: 'damage', amount: 6 }, { op: 'goldOnKill', amount: 15 }]),
  card('gerbong-benteng', 'Gerbong Benteng', 'skill', 'rare', 2, 'Dapat 16 Blok. Ambil 1 kartu.', [{ op: 'block', amount: 16 }, { op: 'draw', amount: 1 }]),
  card('pintu-terkunci', 'Pintu Terkunci', 'skill', 'rare', 1, 'Dapat 6 Blok. Musuh Lemah 3.', [{ op: 'block', amount: 6 }, { op: 'weak', amount: 3 }]),
  card('mesin-uap-abadi', 'Mesin Uap Abadi', 'power', 'rare', 2, 'Awal giliran: dapat 4 Blok.', [{ op: 'platedArmor', amount: 4 }]),
  card('irama-roda', 'Irama Roda', 'power', 'rare', 1, 'Setiap 3 serangan dimainkan: ambil 1 kartu.', [{ op: 'rhythm', amount: 3 }]),
  // ---- Meta-unlock cards (enter the pool via Buku Perjalanan milestones) ----
  card('peluit-keramat', 'Peluit Keramat', 'skill', 'uncommon', 1, 'SEMUA musuh Rentan 2. Ambil 1 kartu.', [{ op: 'vulnerable', amount: 2, target: 'allEnemies' }, { op: 'draw', amount: 1 }], { target: 'allEnemies', unlock: 'peluit' }),
  card('gerbong-hantu', 'Gerbong Hantu', 'attack', 'rare', 2, 'Serang 12. Dapat Blok sebesar kerusakan.', [{ op: 'damage', amount: 12 }, { op: 'blockFromDamage' }], { unlock: 'gerbong-hantu' }),
  card('napas-fajar', 'Napas Fajar', 'power', 'rare', 1, 'Regenerasi 3.', [{ op: 'regen', amount: 3 }], { unlock: 'napas-fajar' }),
];

export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));

export const STARTER_DECK = [
  'pukulan-lentera', 'pukulan-lentera', 'pukulan-lentera', 'pukulan-lentera',
  'tahan-pintu', 'tahan-pintu', 'tahan-pintu', 'tahan-pintu',
  'tusukan-karcis', 'lonceng-peringatan',
];

// Upgrade rule: numeric ops grow, costs sometimes drop; text is regenerated with "+" name.
const UPGRADE_BONUS = { damage: 3, block: 3, heal: 2, poison: 2, weak: 1, vulnerable: 1, draw: 1, thorns: 1, strength: 1, regen: 1, platedArmor: 2 };

export function upgradeCard(instance) {
  if (instance.upgraded) return instance;
  const base = CARD_BY_ID.get(instance.id);
  const ops = base.ops.map((o) => ({ ...o, amount: o.amount != null ? o.amount + (UPGRADE_BONUS[o.op] ?? 0) : o.amount }));
  return { ...instance, upgraded: true, ops, name: `${base.name}+`, cost: base.cost >= 3 ? base.cost - 1 : base.cost };
}

export function cardView(instance) {
  const base = CARD_BY_ID.get(instance.id);
  if (!instance.upgraded) return { ...base, upgraded: false };
  const up = upgradeCard({ ...instance, upgraded: false });
  return { ...base, ...up, upgraded: true };
}

let uidCounter = 1;
export function makeCardInstance(id) {
  uidCounter += 1;
  return { uid: uidCounter, id, upgraded: false };
}

export function rewardPool(unlocks) {
  return CARDS.filter((c) => !STARTER_DECK.includes(c.id) && (c.unlock === null || unlocks.has(c.unlock)));
}

export function rollCardRewards(rng, unlocks, count) {
  const pool = rewardPool(unlocks);
  const picks = [];
  const used = new Set();
  while (picks.length < count) {
    const rarity = rng.weighted([
      { item: 'common', weight: 55 },
      { item: 'uncommon', weight: 33 },
      { item: 'rare', weight: 12 },
    ]);
    const ofRarity = pool.filter((c) => c.rarity === rarity && !used.has(c.id));
    const c = ofRarity.length ? rng.pick(ofRarity) : rng.pick(pool.filter((x) => !used.has(x.id)));
    if (!c) break;
    used.add(c.id);
    picks.push(c);
  }
  return picks;
}
