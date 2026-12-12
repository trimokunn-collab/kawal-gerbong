// Buku Perjalanan (meta-progression): milestones earned across runs unlock new cards, relics
// and starting bonuses for future runs. Persisted in localStorage; shown on its own screen
// from the title and after every run ends.
const KEY = 'kawal-gerbong-meta-v1';

export const MILESTONES = [
  { id: 'peluit', name: 'Peluit Keramat', kind: 'Kartu baru', text: 'Kartu "Peluit Keramat" masuk kolam hadiah.', goal: { stat: 'roomsCleared', amount: 5 }, goalText: 'Selesaikan 5 ruangan (total semua run)' },
  { id: 'tungku', name: 'Tungku Kecil', kind: 'Relic baru', text: 'Relic "Tungku Kecil" masuk kolam relic.', goal: { stat: 'damageDealt', amount: 400 }, goalText: 'Total 400 kerusakan diberikan' },
  { id: 'peta', name: 'Peta Rute Lama', kind: 'Relic baru', text: 'Relic "Peta Rute Lama" masuk kolam relic.', goal: { stat: 'elitesSlain', amount: 2 }, goalText: 'Kalahkan 2 Elite (total semua run)' },
  { id: 'gerbong-hantu', name: 'Gerbong Hantu', kind: 'Kartu baru', text: 'Kartu "Gerbong Hantu" masuk kolam hadiah.', goal: { stat: 'cardsPlayed', amount: 150 }, goalText: 'Mainkan 150 kartu (total semua run)' },
  { id: 'napas-fajar', name: 'Napas Fajar', kind: 'Kartu baru', text: 'Kartu "Napas Fajar" masuk kolam hadiah.', goal: { stat: 'runsFinished', amount: 3 }, goalText: 'Selesaikan 3 run (menang atau kalah)' },
  { id: 'awal-kuat', name: 'Berangkat Kuat', kind: 'Bonus awal', text: 'Run baru mulai dengan +5 HP Maks dan kartu "Hantaman Gerbong".', goal: { stat: 'victories', amount: 1 }, goalText: 'Menangkan 1 run (kalahkan Masinis Terakhir)' },
];

export function emptyMeta() {
  return {
    unlocks: [],
    totals: { roomsCleared: 0, damageDealt: 0, cardsPlayed: 0, elitesSlain: 0, goldEarned: 0, runsFinished: 0, victories: 0 },
    bestFloor: 0,
  };
}

export function loadMeta() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyMeta();
    const parsed = JSON.parse(raw);
    const base = emptyMeta();
    return { ...base, ...parsed, totals: { ...base.totals, ...(parsed.totals ?? {}) } };
  } catch {
    return emptyMeta();
  }
}

export function saveMeta(meta) {
  try {
    localStorage.setItem(KEY, JSON.stringify(meta));
  } catch {
    // Storage may be unavailable (private mode); meta simply will not persist.
  }
}

// Fold a finished run into the meta record; returns newly unlocked milestone ids.
export function recordRun(meta, state, victory) {
  meta.totals.roomsCleared += state.stats.roomsCleared;
  meta.totals.damageDealt += state.stats.damageDealt;
  meta.totals.cardsPlayed += state.stats.cardsPlayed;
  meta.totals.elitesSlain += state.stats.elitesSlain;
  meta.totals.goldEarned += state.stats.goldEarned;
  meta.totals.runsFinished += 1;
  if (victory) meta.totals.victories += 1;
  meta.bestFloor = Math.max(meta.bestFloor, state.currentNode?.floor ?? 0);
  const fresh = [];
  for (const m of MILESTONES) {
    if (meta.unlocks.includes(m.id)) continue;
    if (meta.totals[m.goal.stat] >= m.goal.amount) {
      meta.unlocks.push(m.id);
      fresh.push(m.id);
    }
  }
  saveMeta(meta);
  return fresh;
}

export function milestoneProgress(meta, milestone) {
  const have = meta.totals[milestone.goal.stat] ?? 0;
  return { have, need: milestone.goal.amount, done: meta.unlocks.includes(milestone.id) };
}
