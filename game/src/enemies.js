// Enemy roster: 8 normal hauntings, 2 elites, 1 boss. Each enemy is a small intent machine:
// a weighted move list plus optional REACTIVE rules that rewrite the next intent when the
// player does something specific (gains block, plays many attacks) — the intent icon above
// the enemy always shows the move it will actually take, so reactions are readable, not cheap.
//
// Move ops reuse the card vocabulary: damage/block/strength/weak/vulnerable/poison/summon.
// Intent kinds rendered above enemies: attack, attackMulti, defend, buff, debuff, summon, unknown.
export const MODIFIERS = {
  kuat: { id: 'kuat', label: 'Kuat', text: 'Kekuatan +2', strength: 2 },
  duri: { id: 'duri', label: 'Berduri', text: 'Duri 2', thorns: 2 },
  tumbuh: { id: 'tumbuh', label: 'Tumbuh', text: 'Regenerasi 3', regen: 3 },
  lapis: { id: 'lapis', label: 'Berlapis', text: 'Awal giliran Blok 4', platedArmor: 4 },
  licik: { id: 'licik', label: 'Licik', text: 'Serangan pertama musuh ini tidak bisa diblokir penuh', pierce: true },
};

function enemy(id, name, hp, tier, moves, opts = {}) {
  return { id, name, hp, tier, moves, art: opts.art ?? 'ghost', reactive: opts.reactive ?? [], flavor: opts.flavor ?? '' };
}

export const ENEMIES = [
  enemy('penumpang-tanpa-wajah', 'Penumpang Tanpa Wajah', [28, 34], 'normal', [
    { id: 'cekik', kind: 'attack', weight: 3, ops: [{ op: 'damage', amount: 7 }], label: 'Serang 7' },
    { id: 'bisik', kind: 'debuff', weight: 1, ops: [{ op: 'weak', amount: 1 }], label: 'Lemah 1' },
  ], { art: 'faceless', flavor: 'Kursinya selalu kosong, tapi bayangannya tidak.' }),
  enemy('kondektur-palsu', 'Kondektur Palsu', [38, 44], 'normal', [
    { id: 'pukul', kind: 'attack', weight: 2, ops: [{ op: 'damage', amount: 9 }], label: 'Serang 9' },
    { id: 'periksa', kind: 'buff', weight: 1, ops: [{ op: 'strength', amount: 2 }], label: 'Kekuatan +2' },
    { id: 'denda', kind: 'attackMulti', weight: 1, ops: [{ op: 'damage', amount: 4, times: 2 }], label: 'Serang 4×2' },
  ], { art: 'conductor', flavor: 'Karcismu selalu kurang satu stempel.' }),
  enemy('bayangan-peron', 'Bayangan Peron', [24, 30], 'normal', [
    { id: 'sabet', kind: 'attack', weight: 3, ops: [{ op: 'damage', amount: 6 }], label: 'Serang 6' },
    { id: 'menghilang', kind: 'defend', weight: 1, ops: [{ op: 'block', amount: 8 }], label: 'Blok 8' },
  ], {
    art: 'shade',
    flavor: 'Ia berlari sejajar kereta, tak pernah tertinggal.',
    reactive: [{ when: 'playerBlockAtLeast', amount: 10, move: { id: 'tembus', kind: 'attack', ops: [{ op: 'damage', amount: 9, pierce: true }], label: 'Tembus 9' } }],
  }),
  enemy('anak-koper', 'Anak Koper', [32, 38], 'normal', [
    { id: 'lempar', kind: 'attack', weight: 2, ops: [{ op: 'damage', amount: 5, times: 2 }], label: 'Serang 5×2' },
    { id: 'sembunyi', kind: 'defend', weight: 1, ops: [{ op: 'block', amount: 6 }, { op: 'strength', amount: 1 }], label: 'Blok 6, Kuat +1' },
  ], { art: 'child', flavor: 'Kopernya lebih besar dari badannya. Isinya bergerak.' }),
  enemy('nenek-rajut', 'Nenek Rajut', [40, 48], 'normal', [
    { id: 'jarum', kind: 'attack', weight: 2, ops: [{ op: 'damage', amount: 6 }, { op: 'poison', amount: 2 }], label: 'Serang 6, Racun 2' },
    { id: 'rajut', kind: 'buff', weight: 1, ops: [{ op: 'regen', amount: 3 }], label: 'Regenerasi 3' },
  ], { art: 'granny', flavor: 'Rajutannya tak pernah selesai. Polanya wajahmu.' }),
  enemy('masinis-bayangan', 'Masinis Bayangan', [46, 54], 'normal', [
    { id: 'tabrak', kind: 'attack', weight: 2, ops: [{ op: 'damage', amount: 12 }], label: 'Serang 12' },
    { id: 'uap', kind: 'debuff', weight: 1, ops: [{ op: 'vulnerable', amount: 2 }], label: 'Rentan 2' },
  ], {
    art: 'driver',
    flavor: 'Ia menarik tuas yang tidak ada.',
    reactive: [{ when: 'playerAttacksAtLeast', amount: 3, move: { id: 'murka', kind: 'buff', ops: [{ op: 'strength', amount: 3 }], label: 'Murka: Kuat +3' } }],
  }),
  enemy('pelayan-gerbong', 'Pelayan Gerbong Makan', [36, 42], 'normal', [
    { id: 'siram', kind: 'attack', weight: 2, ops: [{ op: 'damage', amount: 8 }], label: 'Serang 8' },
    { id: 'hidang', kind: 'summon', weight: 1, ops: [{ op: 'summon', enemy: 'bayangan-peron' }], label: 'Panggil Bayangan' },
  ], { art: 'waiter', flavor: 'Menu hari ini: namamu, ditulis tangan.' }),
  enemy('penjaga-sinyal', 'Penjaga Sinyal', [44, 52], 'normal', [
    { id: 'lampu-merah', kind: 'debuff', weight: 1, ops: [{ op: 'weak', amount: 2 }], label: 'Lemah 2' },
    { id: 'pukul-lampu', kind: 'attack', weight: 2, ops: [{ op: 'damage', amount: 10 }], label: 'Serang 10' },
    { id: 'tahan', kind: 'defend', weight: 1, ops: [{ op: 'block', amount: 10 }], label: 'Blok 10' },
  ], { art: 'signal', flavor: 'Lampunya selalu merah saat kau lewat.' }),
  // ---- Elites: always carry 1–2 named modifiers (see combat spawn) ----
  enemy('kepala-stasiun', 'Kepala Stasiun Terlantar', [92, 104], 'elite', [
    { id: 'vonis', kind: 'attack', weight: 2, ops: [{ op: 'damage', amount: 13 }], label: 'Serang 13' },
    { id: 'jadwal-mati', kind: 'debuff', weight: 1, ops: [{ op: 'vulnerable', amount: 2 }, { op: 'weak', amount: 1 }], label: 'Rentan 2, Lemah 1' },
    { id: 'gerbang', kind: 'defend', weight: 1, ops: [{ op: 'block', amount: 14 }], label: 'Blok 14' },
  ], {
    art: 'stationmaster',
    flavor: 'Stasiunnya sudah dibongkar 40 tahun lalu. Ia masih bertugas.',
    reactive: [{ when: 'playerBlockAtLeast', amount: 12, move: { id: 'bongkar', kind: 'attack', ops: [{ op: 'damage', amount: 11, pierce: true }], label: 'Bongkar 11' } }],
  }),
  enemy('kembar-karcis', 'Si Kembar Karcis', [78, 88], 'elite', [
    { id: 'gunting', kind: 'attackMulti', weight: 2, ops: [{ op: 'damage', amount: 5, times: 3 }], label: 'Serang 5×3' },
    { id: 'tukar', kind: 'buff', weight: 1, ops: [{ op: 'strength', amount: 2 }, { op: 'block', amount: 8 }], label: 'Kuat +2, Blok 8' },
    { id: 'robek', kind: 'attack', weight: 1, ops: [{ op: 'damage', amount: 9 }, { op: 'weak', amount: 1 }], label: 'Serang 9, Lemah 1' },
  ], {
    art: 'twins',
    flavor: 'Satu memotong karcis. Satu memotong yang lain.',
    reactive: [{ when: 'playerAttacksAtLeast', amount: 3, move: { id: 'saling-kuat', kind: 'buff', ops: [{ op: 'strength', amount: 2 }, { op: 'regen', amount: 2 }], label: 'Kuat +2, Regen 2' } }],
  }),
  // ---- Boss ----
  enemy('masinis-terakhir', 'Masinis Terakhir', [168, 186], 'boss', [
    { id: 'laju-penuh', kind: 'attack', weight: 2, ops: [{ op: 'damage', amount: 16 }], label: 'Serang 16' },
    { id: 'rel-bergetar', kind: 'attackMulti', weight: 1, ops: [{ op: 'damage', amount: 6, times: 3 }], label: 'Serang 6×3' },
    { id: 'kabut-rel', kind: 'debuff', weight: 1, ops: [{ op: 'weak', amount: 2 }, { op: 'poison', amount: 3 }], label: 'Lemah 2, Racun 3' },
    { id: 'panggil', kind: 'summon', weight: 1, ops: [{ op: 'summon', enemy: 'penumpang-tanpa-wajah' }], label: 'Panggil Penumpang' },
    { id: 'perisai-baja', kind: 'defend', weight: 1, ops: [{ op: 'block', amount: 18 }, { op: 'strength', amount: 1 }], label: 'Blok 18, Kuat +1' },
  ], {
    art: 'boss',
    flavor: 'Ia mengemudikan kereta ini ke stasiun yang tidak ada di peta mana pun.',
    reactive: [
      { when: 'playerBlockAtLeast', amount: 14, move: { id: 'tabrak-tembus', kind: 'attack', ops: [{ op: 'damage', amount: 14, pierce: true }], label: 'Tembus 14' } },
      { when: 'playerAttacksAtLeast', amount: 4, move: { id: 'kecepatan-murka', kind: 'buff', ops: [{ op: 'strength', amount: 3 }], label: 'Murka: Kuat +3' } },
    ],
  }),
];

export const ENEMY_BY_ID = new Map(ENEMIES.map((e) => [e.id, e]));

export function enemiesOfTier(tier) {
  return ENEMIES.filter((e) => e.tier === tier);
}

// Encounter tables by run depth: early rooms are single normals, later rooms pair up.
export function rollEncounter(rng, tier, floor) {
  if (tier === 'boss') return ['masinis-terakhir'];
  if (tier === 'elite') {
    const elite = rng.pick(enemiesOfTier('elite'));
    return floor >= 9 && rng.chance(0.5) ? [elite.id, rng.pick(enemiesOfTier('normal')).id] : [elite.id];
  }
  const normals = enemiesOfTier('normal');
  if (floor <= 2) return [rng.pick(normals.slice(0, 4)).id];
  if (floor <= 6) return rng.chance(0.45) ? [rng.pick(normals).id, rng.pick(normals).id] : [rng.pick(normals).id];
  return rng.chance(0.65) ? [rng.pick(normals).id, rng.pick(normals).id] : [rng.pick(normals).id];
}
