// The route map: a branching train line of 15 station rows. Each row holds 2–4 stations
// (nodes) linked forward to the next row; the player picks a path, so routing around elites
// or toward rests/shops is a real decision, especially as Korupsi Rel rises.
import { RUN, STATION_NAMES } from './config.js';

export const NODE = {
  START: 'start',
  BATTLE: 'battle',
  ELITE: 'elite',
  REST: 'rest',
  SHOP: 'shop',
  EVENT: 'event',
  BOSS: 'boss',
};

export const NODE_LABEL = {
  start: 'Stasiun Awal',
  battle: 'Pertarungan',
  elite: 'Elite',
  rest: 'Istirahat',
  shop: 'Toko',
  event: 'Peristiwa',
  boss: 'Masinis Terakhir',
};

export const NODE_ICON = {
  start: 'flag',
  battle: 'sword',
  elite: 'skull',
  rest: 'fire',
  shop: 'coin',
  event: 'question',
  boss: 'boss',
};

function nodeTypeFor(rng, floor) {
  if (floor === RUN.floors - 1) return NODE.BOSS;
  if (floor === RUN.floors - 2) return NODE.REST;
  if (floor === 0) return NODE.BATTLE;
  if (floor === 8) return NODE.SHOP;
  const roll = rng.float();
  if (floor >= 5 && roll < 0.14) return NODE.ELITE;
  if (roll < 0.24) return NODE.EVENT;
  if (roll < 0.34) return NODE.REST;
  if (roll < 0.42) return NODE.SHOP;
  return NODE.BATTLE;
}

export function generateMap(rng) {
  const rows = [];
  const start = { id: 'start', floor: -1, col: 3, type: NODE.START, name: 'Depo Pemberangkatan', next: [], visited: true };
  for (let floor = 0; floor < RUN.floors; floor += 1) {
    const count = floor === RUN.floors - 1 ? 1 : rng.int(2, 4);
    const cols = new Set();
    while (cols.size < count) cols.add(rng.int(0, RUN.columns - 1));
    const row = [...cols].sort((a, b) => a - b).map((col, i) => ({
      id: `f${floor}c${col}`,
      floor,
      col,
      type: floor === RUN.floors - 1 ? NODE.BOSS : nodeTypeFor(rng, floor),
      name: STATION_NAMES[floor % STATION_NAMES.length] + (count > 1 ? ` ${String.fromCharCode(65 + i)}` : ''),
      next: [],
      visited: false,
    }));
    rows.push(row);
  }
  // Link each node to 1–2 nodes in the next row, preferring nearby columns; guarantee every
  // next-row node has at least one incoming edge so no station is stranded.
  const link = (from, to) => {
    if (!from.next.includes(to.id)) from.next.push(to.id);
  };
  const linkRows = (fromRow, toRow) => {
    for (const from of fromRow) {
      const sorted = toRow.slice().sort((a, b) => Math.abs(a.col - from.col) - Math.abs(b.col - from.col));
      link(from, sorted[0]);
      if (sorted.length > 1 && rng.chance(0.55)) link(from, sorted[1]);
    }
    for (const to of toRow) {
      const hasIncoming = fromRow.some((f) => f.next.includes(to.id));
      if (!hasIncoming) {
        const nearest = fromRow.slice().sort((a, b) => Math.abs(a.col - to.col) - Math.abs(b.col - to.col))[0];
        link(nearest, to);
      }
    }
  };
  linkRows([start], rows[0]);
  for (let floor = 0; floor < RUN.floors - 1; floor += 1) linkRows(rows[floor], rows[floor + 1]);

  const byId = new Map();
  byId.set(start.id, start);
  for (const row of rows) for (const n of row) byId.set(n.id, n);
  return { rows, start, byId };
}

export function reachableNodes(state) {
  const current = state.currentNode;
  return current.next.map((id) => state.map.byId.get(id)).filter(Boolean);
}

export function nodePosition(node, view) {
  // Left strip is reserved for the legend; rows are spaced so node circles (r ≤ 22)
  // never touch: 15 floors over y 150–648 ≈ 35.6px apart.
  const marginX = 310;
  const top = 144;
  const bottom = view.height - 72;
  const x = marginX + (node.col / (RUN.columns - 1)) * (view.width - marginX * 2);
  const y = node.floor === -1 ? bottom + 40 : bottom - (node.floor / (RUN.floors - 1)) * (bottom - top);
  return { x, y };
}
