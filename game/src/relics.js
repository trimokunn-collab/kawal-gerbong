// Relics (passive run-long bonuses, shown as an icon row with tooltips) and potions
// (one-shot combat items). Relic hooks are read by combat.js at fixed moments:
// combatStart, turnStart, onCardPlayed, onKill, onRoomEnter, shopPrice.
export const RELICS = [
  { id: 'lentera-kuningan', name: 'Lentera Kuningan', icon: 'lamp', text: 'Awal pertarungan: ambil 1 kartu tambahan.', hook: 'combatStart', draw: 1 },
  { id: 'kunci-inggris', name: 'Kunci Inggris', icon: 'wrench', text: 'Awal pertarungan: Kekuatan +1.', hook: 'combatStart', strength: 1 },
  { id: 'karcis-emas', name: 'Karcis Emas', icon: 'ticket', text: 'Emas dari pertarungan +50%.', hook: 'goldBonus', factor: 1.5 },
  { id: 'sepatu-rel', name: 'Sepatu Rel', icon: 'boot', text: 'Awal pertarungan: Blok 6.', hook: 'combatStart', block: 6 },
  { id: 'jam-saku', name: 'Jam Saku Retak', icon: 'clock', text: 'Setiap giliran ke-3: Energi +1.', hook: 'turnStart', everyN: 3, energy: 1 },
  { id: 'koper-besi', name: 'Koper Besi', icon: 'case', text: 'HP Maks +10. Pulih 10 saat didapat.', hook: 'onGain', maxHp: 10 },
  { id: 'peluit-perak', name: 'Peluit Perak', icon: 'whistle', text: 'Musuh mulai Rentan 1.', hook: 'combatStart', enemyVulnerable: 1 },
  { id: 'mantel-masinis', name: 'Mantel Masinis', icon: 'coat', text: 'Duri 2 permanen.', hook: 'combatStart', thorns: 2 },
  { id: 'buku-jadwal', name: 'Buku Jadwal', icon: 'book', text: 'Pilihan hadiah kartu +1 (jadi 4).', hook: 'rewardChoices', bonus: 1 },
  { id: 'roda-cadangan', name: 'Roda Cadangan', icon: 'wheel', text: 'Sekali per run: selamat dari kematian dengan 10 HP.', hook: 'deathSave', hp: 10 },
  { id: 'tungku-kecil', name: 'Tungku Kecil', icon: 'furnace', text: 'Serangan pertamamu tiap giliran +3 kerusakan.', hook: 'firstAttack', bonus: 3, unlock: 'tungku' },
  { id: 'peta-lama', name: 'Peta Rute Lama', icon: 'map', text: 'Korupsi Rel naik 2 lebih lambat per ruangan.', hook: 'corruptionSlow', amount: 2, unlock: 'peta' },
];

export const RELIC_BY_ID = new Map(RELICS.map((r) => [r.id, r]));

export const POTIONS = [
  { id: 'ramuan-api', name: 'Ramuan Api Tungku', icon: 'flame', text: 'Serang musuh 12.', ops: [{ op: 'damage', amount: 12 }], target: 'enemy' },
  { id: 'ramuan-besi', name: 'Ramuan Besi', icon: 'shield', text: 'Dapat 12 Blok.', ops: [{ op: 'block', amount: 12 }], target: 'self' },
  { id: 'ramuan-energi', name: 'Ramuan Energi Uap', icon: 'bolt', text: 'Energi +2. Ambil 1 kartu.', ops: [{ op: 'energy', amount: 2 }, { op: 'draw', amount: 1 }], target: 'self' },
];

export const POTION_BY_ID = new Map(POTIONS.map((p) => [p.id, p]));

export function rollRelic(rng, owned, unlocks) {
  const pool = RELICS.filter((r) => !owned.has(r.id) && (!r.unlock || unlocks.has(r.unlock)));
  return pool.length ? rng.pick(pool) : null;
}

export function rollPotion(rng) {
  return rng.pick(POTIONS);
}
