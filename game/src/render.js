// All canvas drawing. One 1280×720 logical stage, scaled to the window. Every frame rebuilds
// a list of clickable regions (buttons/cards/nodes) that input.js hit-tests, so what you see
// is exactly what you can click. Art is procedural: the night train, its ghost passengers and
// the cards are drawn with shapes, gradients and text — no image assets, fully offline.
import { VIEW, COLORS, CORRUPTION } from './config.js';
import { SCREEN, corruptionTier } from './state.js';
import { cardView } from './cards.js';
import { intentSummary } from './combat.js';
import { NODE, NODE_LABEL, nodePosition, reachableNodes } from './map.js';
import { MILESTONES, milestoneProgress } from './meta.js';
import { isMuted } from './audio.js';

export const regions = [];

function region(id, x, y, w, h, data = {}) {
  regions.push({ id, x, y, w, h, data });
}

export function clearRegions() {
  regions.length = 0;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, { size = 16, color = COLORS.textMain, align = 'left', weight = 'normal', font = 'Georgia, serif' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, lineHeight, opts = {}) {
  // Measure with the same font the lines will be drawn in, or wrapping is wrong.
  ctx.font = `${opts.weight ?? 'normal'} ${opts.size ?? 16}px ${opts.font ?? 'Georgia, serif'}`;
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      text(ctx, line, x, cy, opts);
      line = word;
      cy += lineHeight;
    } else line = test;
  }
  if (line) text(ctx, line, x, cy, opts);
  return cy;
}

function button(ctx, state, id, x, y, w, h, label, { color = COLORS.brass, textColor = '#1c1607', size = 17, disabled = false } = {}) {
  const hovered = state.hover && state.hover.id === id;
  ctx.save();
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = disabled ? '#3a3f55' : hovered ? '#f0c56a' : color;
  ctx.fill();
  ctx.strokeStyle = disabled ? '#555c78' : COLORS.brassDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, { size, color: disabled ? '#9aa0b8' : textColor, align: 'center', weight: 'bold' });
  ctx.restore();
  if (!disabled) region(id, x, y, w, h);
}

function panel(ctx, x, y, w, h, fill = COLORS.bgPanel) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = '#39406b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// ---------- background: night train interior ----------
function drawBackground(ctx, state, variant = 'carriage') {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#0a0d1a');
  g.addColorStop(0.55, '#141a30');
  g.addColorStop(1, '#0d1020');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Moonlit windows with passing silhouettes (skipped on the map so nodes/title stay clean).
  if (variant !== 'map') {
    for (let i = 0; i < 5; i += 1) {
      const wx = 90 + i * 250;
      const wy = 70;
      const ww = 170;
      const wh = 120;
      ctx.save();
      rr(ctx, wx, wy, ww, wh, 40);
      ctx.clip(); // everything scenic stays inside the rounded frame
      const wg = ctx.createLinearGradient(0, wy, 0, wy + wh);
      wg.addColorStop(0, '#22325e');
      wg.addColorStop(0.7, '#16224a');
      wg.addColorStop(1, '#0e1730');
      ctx.fillStyle = wg;
      ctx.fillRect(wx, wy, ww, wh);
      // Moon with a soft halo.
      const mg = ctx.createRadialGradient(wx + 120, wy + 34, 4, wx + 120, wy + 34, 34);
      mg.addColorStop(0, 'rgba(232,228,200,0.5)');
      mg.addColorStop(1, 'rgba(232,228,200,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(wx + 80, wy, 80, 76);
      ctx.fillStyle = '#e8e4c8';
      ctx.beginPath();
      ctx.arc(wx + 120, wy + 34, 13, 0, Math.PI * 2);
      ctx.fill();
      // Passing scenery: a rolling hill band plus telegraph poles sliding by.
      const off = (state.time * 55 + i * 90) % 240;
      ctx.fillStyle = 'rgba(8,11,24,0.9)';
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      ctx.lineTo(wx, wy + 88);
      ctx.quadraticCurveTo(wx + 50 - off * 0.4, wy + 74, wx + 110 - off * 0.4, wy + 86);
      ctx.quadraticCurveTo(wx + 160 - off * 0.4, wy + 96, wx + ww, wy + 84);
      ctx.lineTo(wx + ww, wy + wh);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(wx + ww - off, wy + 52, 5, 44);
      ctx.fillRect(wx + ww - off - 9, wy + 58, 23, 4);
      ctx.fillRect(wx + ww - off + 120, wy + 58, 5, 38);
      ctx.fillRect(wx + ww - off + 111, wy + 64, 23, 4);
      ctx.restore();
      // Frame: brass rim + inner shade line so the window reads as a fitted carriage window.
      rr(ctx, wx, wy, ww, wh, 40);
      ctx.strokeStyle = COLORS.brassDark;
      ctx.lineWidth = 4;
      ctx.stroke();
      rr(ctx, wx + 5, wy + 5, ww - 10, wh - 10, 36);
      ctx.strokeStyle = 'rgba(216,168,78,0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  // Corruption tint creeps in from the edges as Korupsi Rel rises.
  const tier = corruptionTier(state);
  if (tier > 0) {
    const cg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 300, VIEW.width / 2, VIEW.height / 2, 760);
    cg.addColorStop(0, 'rgba(127,224,138,0)');
    cg.addColorStop(1, `rgba(90,200,110,${0.05 + tier * 0.045})`);
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  // Floor boards.
  ctx.fillStyle = '#191233';
  ctx.fillRect(0, 520, VIEW.width, 200);
  ctx.strokeStyle = 'rgba(216,168,78,0.12)';
  for (let i = 0; i < 14; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 100, 520);
    ctx.lineTo(i * 100 - 60, 720);
    ctx.stroke();
  }
  if (variant === 'map') {
    ctx.fillStyle = 'rgba(10,13,26,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

// ---------- top HUD ----------
function drawHud(ctx, state) {
  panel(ctx, 12, 10, 1256, 52);
  const p = state.player;
  text(ctx, `♥ ${p.hp}/${p.maxHp}`, 30, 37, { size: 19, color: p.hp <= p.maxHp * 0.3 ? '#ff7b6b' : COLORS.textMain, weight: 'bold' });
  text(ctx, `🪙 ${p.gold}`, 165, 37, { size: 18, color: COLORS.brass, weight: 'bold' });
  text(ctx, `Dek: ${p.deck.length}`, 265, 37, { size: 16, color: COLORS.textDim });
  // Corruption meter with threshold ticks.
  const cx = 430;
  const cw = 300;
  text(ctx, 'Korupsi Rel', cx, 24, { size: 13, color: COLORS.corruption, weight: 'bold' });
  rr(ctx, cx, 34, cw, 14, 7);
  ctx.fillStyle = '#0d1428';
  ctx.fill();
  const frac = state.corruption / CORRUPTION.max;
  if (frac > 0) {
    rr(ctx, cx, 34, cw * frac, 14, 7);
    ctx.fillStyle = corruptionTier(state) >= 3 ? COLORS.corruptionHot : COLORS.corruption;
    ctx.fill();
  }
  for (const t of CORRUPTION.thresholds) {
    const tx = cx + (t.at / CORRUPTION.max) * cw;
    ctx.strokeStyle = state.corruption >= t.at ? COLORS.corruptionHot : '#39406b';
    ctx.beginPath();
    ctx.moveTo(tx, 32);
    ctx.lineTo(tx, 50);
    ctx.stroke();
  }
  text(ctx, `${state.corruption}`, cx + cw + 12, 42, { size: 16, color: COLORS.corruption, weight: 'bold' });
  const tier = corruptionTier(state);
  if (tier > 0) {
    // Shortened + right-aligned into the free slot before the potion icons (x 782–872).
    const label = CORRUPTION.thresholds[tier - 1].text.replace('Semua musuh', 'Musuh');
    text(ctx, label, 872, 42, { size: 11, color: COLORS.textDim, align: 'right' });
  }
  // Relic icons.
  let rx = 1020;
  for (const relic of p.relics) {
    rr(ctx, rx, 18, 36, 36, 8);
    ctx.fillStyle = '#232a4d';
    ctx.fill();
    ctx.strokeStyle = COLORS.brass;
    ctx.stroke();
    drawIcon(ctx, relic.icon, rx + 18, 36, 11, COLORS.brass);
    region('relic', rx, 18, 36, 36, { relic });
    rx += 42;
  }
  // Potions.
  let px = 880;
  p.potions.forEach((potionId, i) => {
    rr(ctx, px, 18, 36, 36, 8);
    ctx.fillStyle = '#2a1d3d';
    ctx.fill();
    ctx.strokeStyle = COLORS.purple;
    ctx.stroke();
    drawIcon(ctx, 'flask', px + 18, 36, 11, COLORS.purple);
    region('potion', px, 18, 36, 36, { index: i });
    px += 42;
  });
  button(ctx, state, 'openDeck', 1160, 16, 96, 40, 'Dek [D]', { size: 14 });
  text(ctx, `Seed ${state.seed}`, 1245, 76, { size: 12, color: COLORS.textDim, align: 'right' });
}

// Small procedural icons drawn from primitives.
function drawIcon(ctx, icon, x, y, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.translate(x, y);
  switch (icon) {
    case 'sword': ctx.beginPath(); ctx.moveTo(-s, s); ctx.lineTo(s, -s); ctx.moveTo(s * 0.4, -s * 0.2); ctx.lineTo(s * 0.2, s * 0.4); ctx.stroke(); break;
    case 'skull': ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#141a30'; ctx.fillRect(-s * 0.5, s * 0.3, s, s * 0.4); break;
    case 'fire': ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s, 0, 0, s); ctx.quadraticCurveTo(-s, 0, 0, -s); ctx.fill(); break;
    case 'coin': ctx.beginPath(); ctx.arc(0, 0, s * 0.85, 0, Math.PI * 2); ctx.stroke(); text(ctx, 'G', 0, 1, { size: s, color, align: 'center', weight: 'bold' }); break;
    case 'question': text(ctx, '?', 0, 1, { size: s * 2, color, align: 'center', weight: 'bold' }); break;
    case 'boss': ctx.beginPath(); ctx.arc(0, 0, s, 0, Math.PI * 2); ctx.stroke(); text(ctx, '!', 0, 1, { size: s * 1.6, color, align: 'center', weight: 'bold' }); break;
    case 'flag': ctx.beginPath(); ctx.moveTo(-s * 0.6, s); ctx.lineTo(-s * 0.6, -s); ctx.lineTo(s * 0.8, -s * 0.4); ctx.lineTo(-s * 0.6, s * 0.2); ctx.fill(); break;
    case 'flask': ctx.beginPath(); ctx.moveTo(-s * 0.3, -s); ctx.lineTo(s * 0.3, -s); ctx.lineTo(s * 0.7, s * 0.6); ctx.lineTo(-s * 0.7, s * 0.6); ctx.closePath(); ctx.fill(); break;
    case 'shield': ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.8, -s * 0.4); ctx.lineTo(s * 0.6, s * 0.6); ctx.lineTo(0, s); ctx.lineTo(-s * 0.6, s * 0.6); ctx.lineTo(-s * 0.8, -s * 0.4); ctx.closePath(); ctx.fill(); break;
    case 'bolt': ctx.beginPath(); ctx.moveTo(s * 0.2, -s); ctx.lineTo(-s * 0.5, s * 0.1); ctx.lineTo(0, s * 0.1); ctx.lineTo(-s * 0.2, s); ctx.lineTo(s * 0.5, -s * 0.1); ctx.lineTo(0, -s * 0.1); ctx.closePath(); ctx.fill(); break;
    case 'lamp': ctx.beginPath(); ctx.arc(0, 0, s * 0.7, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, -s * 0.7); ctx.stroke(); break;
    case 'wrench': ctx.beginPath(); ctx.moveTo(-s * 0.7, s * 0.7); ctx.lineTo(s * 0.5, -s * 0.5); ctx.stroke(); ctx.beginPath(); ctx.arc(s * 0.5, -s * 0.5, s * 0.4, 0, Math.PI * 2); ctx.stroke(); break;
    case 'ticket': rr(ctx, -s, -s * 0.6, s * 2, s * 1.2, 3); ctx.stroke(); break;
    case 'boot': ctx.beginPath(); ctx.moveTo(-s * 0.5, -s); ctx.lineTo(s * 0.2, -s); ctx.lineTo(s * 0.2, s * 0.3); ctx.lineTo(s * 0.9, s * 0.3); ctx.lineTo(s * 0.9, s); ctx.lineTo(-s * 0.5, s); ctx.closePath(); ctx.fill(); break;
    case 'clock': ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.6); ctx.moveTo(0, 0); ctx.lineTo(s * 0.4, s * 0.2); ctx.stroke(); break;
    case 'case': rr(ctx, -s, -s * 0.7, s * 2, s * 1.4, 3); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.7); ctx.lineTo(-s * 0.3, -s); ctx.lineTo(s * 0.3, -s); ctx.lineTo(s * 0.3, -s * 0.7); ctx.stroke(); break;
    case 'whistle': ctx.beginPath(); ctx.arc(-s * 0.3, s * 0.2, s * 0.5, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(-s * 0.3, -s * 0.3, s * 1.1, s * 0.35); break;
    case 'coat': ctx.beginPath(); ctx.moveTo(-s * 0.4, -s); ctx.lineTo(s * 0.4, -s); ctx.lineTo(s * 0.8, s); ctx.lineTo(-s * 0.8, s); ctx.closePath(); ctx.fill(); break;
    case 'book': rr(ctx, -s * 0.8, -s, s * 1.6, s * 2, 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s); ctx.stroke(); break;
    case 'wheel': ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2); ctx.stroke(); break;
    case 'furnace': rr(ctx, -s * 0.8, -s * 0.8, s * 1.6, s * 1.6, 3); ctx.stroke(); drawIcon(ctx, 'fire', 0, s * 0.2, s * 0.5, color); break;
    case 'map': ctx.beginPath(); ctx.moveTo(-s, -s * 0.6); ctx.lineTo(-s * 0.3, -s); ctx.lineTo(s * 0.4, -s * 0.6); ctx.lineTo(s, -s); ctx.lineTo(s, s * 0.6); ctx.lineTo(s * 0.4, s); ctx.lineTo(-s * 0.3, s * 0.6); ctx.lineTo(-s, s); ctx.closePath(); ctx.stroke(); break;
    case 'flame': drawIcon(ctx, 'fire', 0, 0, s, color); break;
    default: ctx.beginPath(); ctx.arc(0, 0, s * 0.7, 0, Math.PI * 2); ctx.fill(); break;
  }
  ctx.restore();
}

// ---------- character art (procedural silhouettes) ----------
function drawConductor(ctx, x, y, scale, flash) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Coat
  ctx.fillStyle = flash > 0.5 ? '#7a4a3a' : '#2c3a6e';
  ctx.beginPath();
  ctx.moveTo(-34, 90);
  ctx.lineTo(-26, -10);
  ctx.lineTo(26, -10);
  ctx.lineTo(34, 90);
  ctx.closePath();
  ctx.fill();
  // Brass buttons
  ctx.fillStyle = COLORS.brass;
  for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.arc(0, 10 + i * 22, 3.5, 0, Math.PI * 2); ctx.fill(); }
  // Head + cap
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(0, -32, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d2545';
  ctx.fillRect(-24, -58, 48, 14);
  ctx.fillRect(-28, -46, 56, 6);
  ctx.fillStyle = COLORS.brass;
  ctx.fillRect(-24, -46, 48, 3);
  // Lantern in hand
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(28, 20); ctx.lineTo(52, 34); ctx.stroke();
  const lg = ctx.createRadialGradient(58, 48, 2, 58, 48, 30);
  lg.addColorStop(0, 'rgba(255,214,120,0.95)');
  lg.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(58, 48, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9a3';
  ctx.fillRect(50, 38, 16, 20);
  ctx.restore();
}

function enemyScale(enemy) {
  return enemy.tier === 'boss' ? 1.5 : enemy.tier === 'elite' ? 1.15 : 1;
}

// Render-side view of an enemy: sprite + name/HP/badge stack raised so the whole stack
// (status chips end at ey + 74*s + 90 <= 466) stays above the fanned hand's top edge (~480).
function enemyView(enemy) {
  const s = enemyScale(enemy);
  const ey = Math.min(enemy.y - 40, 376 - 74 * s);
  return { ...enemy, y: ey };
}

function drawEnemyArt(ctx, enemy, time) {
  const bob = Math.sin(time * 2 + enemy.x) * 4;
  const lungeX = enemy.lunge > 0 ? -enemy.lunge * 34 : 0;
  ctx.save();
  ctx.translate(enemy.x + lungeX, enemy.y + bob);
  const flash = enemy.flash > 0.4;
  const boss = enemy.tier === 'boss';
  const ghost = flash ? '#ffd9d0' : boss ? 'rgba(242,216,167,0.95)' : 'rgba(200,210,240,0.92)';
  const dark = flash ? '#a33' : '#232a4d';
  const s = enemyScale(enemy);
  ctx.scale(s, s);
  // Ghost body: rounded head, wavy hem.
  ctx.fillStyle = ghost;
  ctx.beginPath();
  ctx.arc(0, -40, 34, Math.PI, 0);
  ctx.lineTo(34, 60);
  for (let i = 0; i < 4; i += 1) ctx.quadraticCurveTo(34 - i * 17 - 8, 74, 34 - (i + 1) * 17, 60);
  ctx.closePath();
  ctx.fill();
  if (boss) { ctx.strokeStyle = '#8a6a2f'; ctx.lineWidth = 2.5; ctx.stroke(); }
  // Eyes (boss: bigger, with angry brows).
  ctx.fillStyle = dark;
  const ew = boss ? 6.5 : 5;
  const eh = boss ? 10 : 8;
  ctx.beginPath(); ctx.ellipse(-12, -38, ew, eh, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(12, -38, ew, eh, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -16, 6, 9, 0, 0, Math.PI * 2); ctx.fill();
  if (boss) {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-20, -54); ctx.lineTo(-5, -47); ctx.moveTo(20, -54); ctx.lineTo(5, -47); ctx.stroke();
  }
  // Per-art props.
  ctx.fillStyle = dark;
  switch (enemy.art) {
    case 'conductor': ctx.fillRect(-26, -82, 52, 12); ctx.fillRect(-30, -72, 60, 5); break;
    case 'driver': case 'boss': ctx.fillRect(-28, -84, 56, 14); ctx.fillStyle = COLORS.brass; ctx.fillRect(-28, -72, 56, 3); break;
    case 'stationmaster': ctx.fillRect(-24, -86, 48, 16); ctx.fillStyle = COLORS.brass; ctx.beginPath(); ctx.arc(0, -78, 5, 0, Math.PI * 2); ctx.fill(); break;
    case 'child': ctx.strokeStyle = dark; ctx.lineWidth = 4; ctx.strokeRect(20, 30, 34, 26); break;
    case 'granny': ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-30, 20); ctx.lineTo(-52, 44); ctx.moveTo(-30, 26); ctx.lineTo(-54, 30); ctx.stroke(); break;
    case 'waiter': ctx.fillStyle = COLORS.parchment; ctx.fillRect(-46, 6, 30, 6); ctx.beginPath(); ctx.arc(-31, 2, 10, Math.PI, 0); ctx.fill(); break;
    case 'signal': ctx.fillStyle = '#e2543e'; ctx.beginPath(); ctx.arc(38, -30, 8, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = dark; ctx.beginPath(); ctx.moveTo(38, -22); ctx.lineTo(38, 40); ctx.stroke(); break;
    case 'twins': ctx.fillStyle = ghost; ctx.beginPath(); ctx.arc(30, -30, 22, Math.PI, 0); ctx.lineTo(52, 50); ctx.lineTo(8, 50); ctx.closePath(); ctx.fill(); ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(24, -28, 3.5, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.ellipse(38, -28, 3.5, 6, 0, 0, Math.PI * 2); ctx.fill(); break;
    case 'faceless': ctx.fillStyle = ghost; ctx.beginPath(); ctx.arc(0, -38, 24, 0, Math.PI * 2); ctx.fill(); break;
    default: break;
  }
  if (boss) {
    // The Last Engineer: smokestack with drifting steam, cap badge, riveted hem.
    ctx.fillStyle = '#232a4d';
    ctx.fillRect(20, -96, 15, 30);
    ctx.fillStyle = COLORS.brass;
    ctx.fillRect(17, -100, 21, 6);
    for (let i = 0; i < 3; i += 1) {
      const rise = (time * 16 + i * 18) % 42;
      ctx.fillStyle = `rgba(230,235,250,${0.5 - rise / 90})`;
      ctx.beginPath(); ctx.arc(27 + Math.sin(time * 2 + i) * 3, -106 - rise, 5 + rise * 0.16, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = COLORS.brass;
    ctx.beginPath(); ctx.arc(0, -78, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1607';
    ctx.beginPath(); ctx.arc(0, -78, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a2f';
    for (let rx = -24; rx <= 24; rx += 12) { ctx.beginPath(); ctx.arc(rx, 50, 2.6, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

// ---------- cards ----------
const CARD_W = 148;
const CARD_H = 204;

function cardColor(view) {
  if (view.type === 'attack') return COLORS.cardAttack;
  if (view.type === 'skill') return COLORS.cardSkill;
  return COLORS.cardPower;
}

function rarityColor(rarity) {
  return rarity === 'rare' ? '#ffd166' : rarity === 'uncommon' ? '#9fd8ff' : '#c9c2a8';
}

export function drawCard(ctx, state, inst, x, y, { scale = 1, selected = false, affordable = true, angle = 0 } = {}) {
  const view = cardView(inst);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  const w = CARD_W;
  const h = CARD_H;
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = selected ? 22 : 10;
  ctx.shadowOffsetY = 6;
  rr(ctx, -w / 2, -h / 2, w, h, 12);
  ctx.fillStyle = COLORS.parchment;
  ctx.fill();
  // Kill the drop shadow completely — leaving shadowOffsetY set ghosts every text below.
  ctx.shadowColor = 'rgba(0,0,0,0)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = selected ? '#ffd166' : rarityColor(view.rarity);
  ctx.lineWidth = selected ? 4 : 2.5;
  ctx.stroke();
  // Header band by type.
  rr(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, 44, 8);
  ctx.fillStyle = cardColor(view);
  ctx.fill();
  // Cost orb.
  ctx.beginPath();
  ctx.arc(-w / 2 + 22, -h / 2 + 22, 15, 0, Math.PI * 2);
  ctx.fillStyle = affordable ? COLORS.brass : '#8a8a8a';
  ctx.fill();
  ctx.strokeStyle = '#5d4517';
  ctx.stroke();
  text(ctx, `${view.cost}`, -w / 2 + 22, -h / 2 + 23, { size: 18, color: '#1c1607', align: 'center', weight: 'bold' });
  wrapText(ctx, view.name, -w / 2 + 42, -h / 2 + 19, w - 52, 15, { size: 13.5, color: '#fff6dd', weight: 'bold' });
  text(ctx, view.type === 'attack' ? 'SERANGAN' : view.type === 'skill' ? 'KEAHLIAN' : 'KEKUATAN', 0, -h / 2 + 59, { size: 10, color: '#6b5d3f', align: 'center', weight: 'bold' });
  // Art window: simple emblem per type.
  rr(ctx, -w / 2 + 12, -h / 2 + 68, w - 24, 50, 8);
  ctx.fillStyle = '#2a2140';
  ctx.fill();
  drawIcon(ctx, view.type === 'attack' ? 'sword' : view.type === 'skill' ? 'shield' : 'bolt', 0, -h / 2 + 93, 16, rarityColor(view.rarity));
  // Rules text.
  wrapText(ctx, view.text, -w / 2 + 12, -h / 2 + 134, w - 24, 16, { size: 12.5, color: COLORS.ink });
  if (view.exhaust) text(ctx, 'Habis pakai', 0, h / 2 - 12, { size: 10.5, color: '#8e3b2f', align: 'center', weight: 'bold' });
  if (!affordable) {
    rr(ctx, -w / 2, -h / 2, w, h, 12);
    ctx.fillStyle = 'rgba(20,20,30,0.45)';
    ctx.fill();
  }
  ctx.restore();
}

// ---------- combat screen ----------
function statusChips(ctx, x, y, list) {
  let cx = x;
  for (const [label, value, color] of list) {
    if (!value) continue;
    const labelText = `${label} ${value}`;
    ctx.font = 'bold 12px Georgia, serif';
    const w = ctx.measureText(labelText).width + 14;
    rr(ctx, cx, y, w, 20, 10);
    ctx.fillStyle = 'rgba(20,26,48,0.9)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.stroke();
    text(ctx, labelText, cx + w / 2, y + 11, { size: 12, color, align: 'center', weight: 'bold' });
    cx += w + 5;
  }
}

function drawIntent(ctx, state, enemy) {
  const intent = intentSummary(enemy);
  const x = enemy.x;
  const y = enemy.y - 165;
  const colors = { attack: '#ff7b6b', attackMulti: '#ff7b6b', defend: '#9fd8ff', buff: '#ffd166', debuff: '#c8a2ff', summon: '#7be382', unknown: '#aaa' };
  const color = colors[intent.icon] ?? '#aaa';
  const pulse = intent.reactive ? 1 + Math.sin(state.time * 6) * 0.06 : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  // Badge sized to its text: icon zone (34) + measured label + padding, so nothing clips.
  ctx.font = 'bold 15px Georgia, serif';
  const labelW = ctx.measureText(intent.text).width;
  const bw = Math.max(112, 34 + labelW + 20);
  rr(ctx, -bw / 2, -20, bw, 40, 10);
  ctx.fillStyle = 'rgba(13,17,34,0.92)';
  ctx.fill();
  ctx.strokeStyle = intent.reactive ? '#ff4d6d' : color;
  ctx.lineWidth = intent.reactive ? 3 : 2;
  ctx.stroke();
  drawIcon(ctx, intent.icon === 'attack' || intent.icon === 'attackMulti' ? 'sword' : intent.icon === 'defend' ? 'shield' : intent.icon === 'buff' ? 'bolt' : intent.icon === 'debuff' ? 'skull' : 'question', -bw / 2 + 19, 0, 12, color);
  text(ctx, intent.text, -bw / 2 + 34, 1, { size: 15, color: '#fff', align: 'left', weight: 'bold' });
  if (intent.reactive) text(ctx, 'REAKTIF!', 0, -30, { size: 11, color: '#ff4d6d', align: 'center', weight: 'bold' });
  ctx.restore();
}

function drawCombat(ctx, state) {
  const combat = state.combat;
  drawBackground(ctx, state);
  drawHud(ctx, state);
  // Player. Raised so name/HP bar clear the fanned hand's top edge.
  const playerFlash = state.shake > 0.4 ? 1 : 0;
  drawConductor(ctx, 300, 330, 1.25, playerFlash);
  text(ctx, 'KONDEKTUR', 300, 444, { size: 14, color: COLORS.textDim, align: 'center', weight: 'bold' });
  // Player HP bar + block.
  rr(ctx, 200, 456, 200, 20, 6);
  ctx.fillStyle = '#3a1522';
  ctx.fill();
  rr(ctx, 200, 456, 200 * Math.max(0, state.player.hp / state.player.maxHp), 20, 6);
  ctx.fillStyle = '#e2543e';
  ctx.fill();
  text(ctx, `${state.player.hp}/${state.player.maxHp}`, 300, 467, { size: 14, color: '#fff', align: 'center', weight: 'bold' });
  if (combat.playerBlock > 0) {
    drawIcon(ctx, 'shield', 212, 434, 12, '#9fd8ff');
    text(ctx, `${combat.playerBlock}`, 232, 435, { size: 17, color: '#9fd8ff', weight: 'bold' });
  }
  statusChips(ctx, 150, 484, [
    ['Kuat', combat.playerStrength, '#ffd166'],
    ['Lemah', combat.playerWeak, '#c8a2ff'],
    ['Rentan', combat.playerVulnerable, '#ff9d76'],
    ['Racun', combat.playerPoison, '#a8e063'],
    ['Duri', combat.playerThorns, '#7be382'],
    ['Regen', combat.playerRegen, '#7be382'],
    ['Lapis', combat.playerPlated, '#9fd8ff'],
  ]);
  // Enemies. Sprite + stack use the raised view; the intent badge is drawn later,
  // after the floaters, so it always stays topmost and readable.
  for (const enemy of combat.enemies) {
    if (enemy.dead) continue;
    const view = enemyView(enemy);
    const base = view.y + 74 * enemyScale(enemy); // sprite hem
    drawEnemyArt(ctx, view, state.time);
    text(ctx, enemy.name, enemy.x, base + 14, { size: 15, color: COLORS.textMain, align: 'center', weight: 'bold' });
    // HP bar.
    rr(ctx, enemy.x - 70, base + 24, 140, 16, 5);
    ctx.fillStyle = '#3a1522';
    ctx.fill();
    rr(ctx, enemy.x - 70, base + 24, 140 * Math.max(0, enemy.hp / enemy.maxHp), 16, 5);
    ctx.fillStyle = '#e2543e';
    ctx.fill();
    text(ctx, `${Math.max(0, enemy.hp)}/${enemy.maxHp}`, enemy.x, base + 33, { size: 12.5, color: '#fff', align: 'center', weight: 'bold' });
    if (enemy.block > 0) {
      drawIcon(ctx, 'shield', enemy.x - 86, base + 16, 11, '#9fd8ff');
      text(ctx, `${enemy.block}`, enemy.x - 68, base + 17, { size: 15, color: '#9fd8ff', weight: 'bold' });
    }
    // Modifier badges (elites + corruption).
    let mx = enemy.x - 70;
    for (const mod of enemy.modifiers) {
      ctx.font = 'bold 11px Georgia, serif';
      const w = ctx.measureText(mod.label).width + 12;
      rr(ctx, mx, base + 46, w, 18, 9);
      ctx.fillStyle = 'rgba(60,30,80,0.9)';
      ctx.fill();
      ctx.strokeStyle = COLORS.purple;
      ctx.stroke();
      text(ctx, mod.label, mx + w / 2, base + 56, { size: 11, color: '#e6d6ff', align: 'center', weight: 'bold' });
      mx += w + 4;
    }
    statusChips(ctx, enemy.x - 70, base + 70, [
      ['Kuat', enemy.strength, '#ffd166'],
      ['Lemah', enemy.weak, '#c8a2ff'],
      ['Rentan', enemy.vulnerable, '#ff9d76'],
      ['Racun', enemy.poison, '#a8e063'],
      ['Duri', enemy.thorns, '#7be382'],
      ['Regen', enemy.regen, '#7be382'],
    ]);
    region('enemy', enemy.x - 80, view.y - 190, 160, base + 92 - (view.y - 190), { enemy });
  }
  // Turn + energy. Turn label sits below the windows (they end at y 190), clear of the art.
  if (!combat.targetMode && !(combat.pendingDiscard > 0)) {
    text(ctx, `Giliran ${combat.turn}`, 640, 208, { size: 16, color: COLORS.textDim, align: 'center', weight: 'bold' });
  }
  const pipCount = Math.max(combat.maxEnergy, combat.energy);
  for (let i = 0; i < pipCount; i += 1) {
    const filled = i < combat.energy;
    ctx.beginPath();
    ctx.arc(120 + i * 34, 600, 14, 0, Math.PI * 2);
    ctx.fillStyle = filled ? COLORS.brass : 'rgba(216,168,78,0.18)';
    ctx.fill();
    ctx.strokeStyle = COLORS.brassDark;
    ctx.stroke();
  }
  text(ctx, `Energi ${combat.energy}/${combat.maxEnergy}`, 120, 632, { size: 15, color: COLORS.brass, weight: 'bold' });
  // Piles.
  pile(ctx, state, 60, 660, 'Ambil', combat.drawPile.length, 'drawPile');
  pile(ctx, state, 1160, 660, 'Buang', combat.discardPile.length, 'discardPile');
  pile(ctx, state, 1160, 580, 'Habis', combat.exhaustPile.length, 'exhaustPile');
  // End turn.
  button(ctx, state, 'endTurn', 1050, 500, 170, 52, 'Akhiri Giliran [Spasi]', { size: 15 });
  // Hand: fanned cards along the bottom. Center y 600 keeps the full card (bottom 702)
  // and its key number (712) on stage; spacing fits a 5-card hand without clipping.
  const hand = combat.hand;
  const n = hand.length;
  const spacing = n <= 1 ? 0 : Math.min(144, 700 / (n - 1));
  const startX = 640 - ((n - 1) * spacing) / 2;
  hand.forEach((inst, i) => {
    const view = cardView(inst);
    const hovered = state.hover && state.hover.id === 'card' && state.hover.data.index === i;
    const selected = combat.selectedCard === i;
    const lift = selected ? 46 : hovered ? 30 : 0;
    const age = Math.min(1, (state.time - (inst.drawnAt ?? 0)) * 3);
    const x = startX + i * spacing;
    const y = 600 - lift - (1 - age) * 18;
    const angle = (i - (n - 1) / 2) * 0.04;
    drawCard(ctx, state, inst, x, y, { selected, affordable: view.cost <= combat.energy, angle });
    text(ctx, `${i + 1}`, x, 712, { size: 12, color: COLORS.textDim, align: 'center', weight: 'bold' });
    region('card', x - CARD_W / 2, y - CARD_H / 2, CARD_W, CARD_H, { index: i });
  });
  if (combat.targetMode) {
    text(ctx, 'Pilih musuh sasaran (klik musuh, Esc batal)', 640, 208, { size: 18, color: '#ffd166', align: 'center', weight: 'bold' });
  }
  if (combat.pendingDiscard > 0) {
    text(ctx, `Pilih ${combat.pendingDiscard} kartu untuk dibuang`, 640, 208, { size: 18, color: '#ffd166', align: 'center', weight: 'bold' });
  }
  drawLog(ctx, state);
}

function pile(ctx, state, x, y, label, count, id) {
  rr(ctx, x, y, 64, 46, 8);
  ctx.fillStyle = '#232a4d';
  ctx.fill();
  ctx.strokeStyle = COLORS.brassDark;
  ctx.stroke();
  text(ctx, `${count}`, x + 32, y + 17, { size: 18, color: '#fff', align: 'center', weight: 'bold' });
  text(ctx, label, x + 32, y + 36, { size: 11, color: COLORS.textDim, align: 'center' });
  region(id, x, y, 64, 46);
}

function drawLog(ctx, state) {
  // The mid-stage message band already shows state.message — never repeat it as a log line.
  const bandActive = state.message && state.time <= state.messageUntil;
  const lines = state.log.slice(-3).filter((line) => !(bandActive && line === state.message));
  lines.forEach((line, i) => {
    text(ctx, line, 640, 284 + i * 18, { size: 13, color: 'rgba(242,234,210,0.75)', align: 'center' });
  });
}

// ---------- map screen ----------
function drawMap(ctx, state) {
  drawBackground(ctx, state, 'map');
  drawHud(ctx, state);
  // Clean header band under the HUD — the title never sits on window art.
  panel(ctx, 330, 70, 620, 56, 'rgba(16,21,42,0.95)');
  text(ctx, 'PETA RUTE — Kereta Malam menuju Stasiun Fajar', 640, 90, { size: 20, color: COLORS.textMain, align: 'center', weight: 'bold' });
  text(ctx, 'Pilih stasiun berikutnya. Elite memberi relic, Istirahat memulihkan, Toko menjual kartu.', 640, 112, { size: 13, color: COLORS.textDim, align: 'center' });
  const reachable = new Set(reachableNodes(state).map((n) => n.id));
  // Route lines first: smooth horizontal-exit curves under the nodes.
  for (const node of state.map.byId.values()) {
    const from = nodePosition(node, VIEW);
    for (const nextId of node.next) {
      const toNode = state.map.byId.get(nextId);
      const to = nodePosition(toNode, VIEW);
      const active = node.id === state.currentNode.id;
      ctx.strokeStyle = active ? COLORS.brass : node.visited ? 'rgba(216,168,78,0.4)' : 'rgba(120,128,170,0.28)';
      ctx.lineWidth = active ? 3 : 2;
      ctx.setLineDash(active ? [] : [6, 6]);
      const midX = (from.x + to.x) / 2;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.bezierCurveTo(midX, from.y, midX, to.y, to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Nodes.
  for (const node of state.map.byId.values()) {
    const pos = nodePosition(node, VIEW);
    const isCurrent = node.id === state.currentNode.id;
    const isReachable = reachable.has(node.id);
    const r = node.type === NODE.BOSS ? 19 : 16;
    const pulse = isReachable ? 1 + Math.sin(state.time * 4) * 0.08 : 1;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = isCurrent ? COLORS.brass : node.visited ? '#3d4a7a' : isReachable ? '#2c3a6e' : '#1a2038';
    ctx.fill();
    ctx.strokeStyle = isReachable ? '#ffd166' : node.type === NODE.ELITE ? '#ff7b6b' : node.type === NODE.BOSS ? '#ff4d6d' : '#39406b';
    ctx.lineWidth = isReachable ? 3 : 2;
    ctx.stroke();
    const iconColor = isCurrent ? '#1c1607' : node.type === NODE.ELITE ? '#ff9d76' : COLORS.textMain;
    drawIcon(ctx, node.type === NODE.BATTLE ? 'sword' : node.type === NODE.ELITE ? 'skull' : node.type === NODE.REST ? 'fire' : node.type === NODE.SHOP ? 'coin' : node.type === NODE.EVENT ? 'question' : node.type === NODE.BOSS ? 'boss' : 'flag', 0, 0, 9.5, iconColor);
    ctx.restore();
    if (isReachable || node.type === NODE.BOSS) {
      // Label beside the node — below it would collide with the next row down.
      const label = NODE_LABEL[node.type];
      ctx.font = 'bold 12px Georgia, serif';
      const lw = ctx.measureText(label).width + 12;
      const lx = pos.x + r + 6;
      rr(ctx, lx, pos.y - 10, lw, 20, 6);
      ctx.fillStyle = 'rgba(10,13,26,0.85)';
      ctx.fill();
      text(ctx, label, lx + 6, pos.y + 1, { size: 12, color: isReachable ? '#ffd166' : COLORS.textDim, weight: 'bold' });
    }
    if (isReachable) region('node', pos.x - r - 6, pos.y - r - 6, (r + 6) * 2, (r + 6) * 2, { node });
  }
  // Legend in the reserved left strip, clear of every node column.
  panel(ctx, 24, 150, 250, 150);
  text(ctx, 'Keterangan', 40, 172, { size: 15, color: COLORS.brass, weight: 'bold' });
  const legend = [['sword', 'Pertarungan — emas + kartu'], ['skull', 'Elite — relic, lebih keras'], ['fire', 'Istirahat — pulih / tingkatkan'], ['coin', 'Toko — beli & buang kartu'], ['question', 'Peristiwa — pilihan berisiko']];
  legend.forEach(([icon, label], i) => {
    drawIcon(ctx, icon, 52, 200 + i * 20, 8, COLORS.textMain);
    text(ctx, label, 68, 201 + i * 20, { size: 12.5, color: COLORS.textDim });
  });
  drawLog(ctx, state);
}

// ---------- reward screen ----------
function drawReward(ctx, state) {
  drawBackground(ctx, state);
  drawHud(ctx, state);
  const reward = state.reward;
  panel(ctx, 190, 110, 900, 500);
  text(ctx, 'KEMENANGAN!', 640, 160, { size: 34, color: COLORS.brass, align: 'center', weight: 'bold' });
  text(ctx, `Emas +${reward.gold}${reward.potion ? ` · Ramuan: ${reward.potion.name}` : ''}${reward.relic ? ` · Relic: ${reward.relic.name}` : ''}`, 640, 198, { size: 17, color: COLORS.textMain, align: 'center' });
  text(ctx, 'Pilih 1 kartu untuk dekmu:', 640, 238, { size: 18, color: COLORS.textDim, align: 'center' });
  const n = reward.cards.length;
  const spacing = 190;
  const startX = 640 - ((n - 1) * spacing) / 2;
  reward.cards.forEach((c, i) => {
    const hovered = state.hover && state.hover.id === 'rewardCard' && state.hover.data.index === i;
    const x = startX + i * spacing;
    const y = 380 - (hovered ? 12 : 0);
    drawCard(ctx, state, { id: c.id, upgraded: false }, x, y, { scale: hovered ? 1.06 : 1 });
    text(ctx, `${i + 1}`, x, y + CARD_H / 2 + 18, { size: 14, color: COLORS.textDim, align: 'center', weight: 'bold' });
    region('rewardCard', x - CARD_W / 2, y - CARD_H / 2, CARD_W, CARD_H, { index: i });
  });
  button(ctx, state, 'skipReward', 490, 540, 300, 48, `Lewati (+${25} emas)`);
}

// ---------- shop screen ----------
function drawShop(ctx, state) {
  drawBackground(ctx, state);
  drawHud(ctx, state);
  const shop = state.shop;
  panel(ctx, 90, 96, 1100, 560);
  text(ctx, 'TOKO GERBONG — Penjual Berkerudung', 640, 132, { size: 24, color: COLORS.brass, align: 'center', weight: 'bold' });
  text(ctx, `"Karcis, ramuan, dan barang-barang yang tidak tercatat di manifes…"  Emasmu: ${state.player.gold}`, 640, 160, { size: 15, color: COLORS.textDim, align: 'center' });
  // Cards for sale.
  shop.cards.forEach((item, i) => {
    const x = 250 + i * 200;
    const y = 300;
    if (item.sold) {
      text(ctx, 'TERJUAL', x, y, { size: 18, color: '#555c78', align: 'center', weight: 'bold' });
      return;
    }
    drawCard(ctx, state, { id: item.card.id, upgraded: false }, x, y, { scale: 0.92, affordable: state.player.gold >= item.price });
    text(ctx, `🪙 ${item.price}`, x, y + 112, { size: 16, color: state.player.gold >= item.price ? COLORS.brass : '#ff7b6b', align: 'center', weight: 'bold' });
    region('shopCard', x - CARD_W / 2, y - CARD_H / 2, CARD_W, CARD_H + 30, { index: i });
  });
  // Relic + potions row.
  if (shop.relic && !shop.relic.sold) {
    panel(ctx, 140, 470, 300, 90, '#1d2545');
    drawIcon(ctx, shop.relic.item.icon, 180, 515, 16, COLORS.brass);
    text(ctx, shop.relic.item.name, 210, 500, { size: 16, color: COLORS.textMain, weight: 'bold' });
    wrapText(ctx, shop.relic.item.text, 210, 522, 220, 15, { size: 12, color: COLORS.textDim });
    text(ctx, `🪙 ${shop.relic.price}`, 400, 500, { size: 15, color: COLORS.brass, align: 'right', weight: 'bold' });
    region('shopRelic', 140, 470, 300, 90);
  }
  shop.potions.forEach((item, i) => {
    if (item.sold) return;
    const x = 480 + i * 170;
    panel(ctx, x, 470, 160, 90, '#241a38');
    drawIcon(ctx, 'flask', x + 30, 515, 14, COLORS.purple);
    wrapText(ctx, item.item.name, x + 52, 500, 104, 15, { size: 12.5, color: COLORS.textMain, weight: 'bold' });
    text(ctx, `🪙 ${item.price}`, x + 148, 548, { size: 14, color: COLORS.brass, align: 'right', weight: 'bold' });
    region('shopPotion', x, 470, 160, 90, { index: i });
  });
  button(ctx, state, 'shopRemove', 140, 585, 330, 46, `Buang 1 kartu dari dek (🪙 ${state.player.removeCost})`, { size: 14, disabled: state.player.gold < state.player.removeCost });
  button(ctx, state, 'leaveShop', 900, 585, 220, 46, 'Pergi [Esc]');
  if (shop.removing) text(ctx, 'Pilih kartu di dek untuk dibuang (klik Dek untuk melihat, lalu klik kartu)', 640, 190, { size: 15, color: '#ffd166', align: 'center', weight: 'bold' });
}

// ---------- rest screen ----------
function drawRest(ctx, state) {
  drawBackground(ctx, state);
  drawHud(ctx, state);
  panel(ctx, 240, 140, 800, 420);
  text(ctx, 'GERBONG ISTIRAHAT', 640, 190, { size: 28, color: COLORS.brass, align: 'center', weight: 'bold' });
  drawIcon(ctx, 'fire', 640, 270, 34, '#ffb35c');
  text(ctx, 'Api kecil menyala di tungku. Kereta melambat. Kamu punya waktu untuk satu hal.', 640, 330, { size: 16, color: COLORS.textDim, align: 'center' });
  const heal = Math.floor(state.player.maxHp * 0.3);
  button(ctx, state, 'restHeal', 320, 380, 280, 60, `Tidur (pulih ${heal} HP)`, { size: 16 });
  button(ctx, state, 'restUpgrade', 680, 380, 280, 60, 'Asah Kartu (tingkatkan 1)', { size: 16 });
  if (state.restUpgrading) text(ctx, 'Klik Dek [D], lalu klik kartu yang ingin ditingkatkan menjadi versi +', 640, 480, { size: 15, color: '#ffd166', align: 'center' });
}

// ---------- event screen ----------
function drawEvent(ctx, state) {
  drawBackground(ctx, state);
  drawHud(ctx, state);
  const ev = state.event.current;
  panel(ctx, 240, 110, 800, 500);
  text(ctx, ev.title.toUpperCase(), 640, 160, { size: 26, color: COLORS.brass, align: 'center', weight: 'bold' });
  ctx.font = '16px Georgia, serif';
  wrapText(ctx, ev.text, 300, 210, 680, 24, { size: 16, color: COLORS.textMain });
  if (state.event.result) {
    panel(ctx, 300, 320, 680, 110, '#1d2545');
    wrapText(ctx, state.event.result, 330, 355, 620, 22, { size: 16, color: '#ffe9a3' });
    button(ctx, state, 'eventDone', 500, 470, 280, 52, 'Lanjut Perjalanan');
  } else {
    ev.choices.forEach((choice, i) => {
      const y = 340 + i * 110;
      panel(ctx, 300, y, 680, 92, '#1d2545');
      text(ctx, `${i + 1}. ${choice.label}`, 330, y + 30, { size: 17, color: COLORS.textMain, weight: 'bold' });
      wrapText(ctx, choice.text, 330, y + 58, 620, 18, { size: 13.5, color: COLORS.textDim });
      region('eventChoice', 300, y, 680, 92, { index: i });
    });
  }
}

// ---------- title / meta / end screens ----------
function drawTitle(ctx, state) {
  drawBackground(ctx, state);
  drawConductor(ctx, 640, 300, 1.5, 0);
  text(ctx, 'KAWAL GERBONG', 640, 120, { size: 64, color: COLORS.brass, align: 'center', weight: 'bold' });
  text(ctx, 'Roguelike Deckbuilder — jaga kereta malam dari penumpang yang tidak terdaftar', 640, 162, { size: 17, color: COLORS.textDim, align: 'center' });
  button(ctx, state, 'startRun', 490, 470, 300, 56, 'Berangkat (Run Baru)', { size: 19 });
  button(ctx, state, 'openMeta', 490, 540, 300, 48, 'Buku Perjalanan', { size: 16 });
  button(ctx, state, 'openHelp', 490, 600, 300, 48, 'Cara Bermain [H]', { size: 16 });
  text(ctx, `Run selesai: ${state.meta.totals.runsFinished} · Kemenangan: ${state.meta.totals.victories} · Stasiun terjauh: ${state.meta.bestFloor + 1}`, 640, 680, { size: 14, color: COLORS.textDim, align: 'center' });
}

function drawMeta(ctx, state) {
  drawBackground(ctx, state, 'map');
  panel(ctx, 140, 60, 1000, 600);
  text(ctx, 'BUKU PERJALANAN', 640, 105, { size: 30, color: COLORS.brass, align: 'center', weight: 'bold' });
  text(ctx, 'Pencapaian antar-run membuka kartu, relic, dan bonus awal untuk perjalanan berikutnya.', 640, 138, { size: 15, color: COLORS.textDim, align: 'center' });
  MILESTONES.forEach((m, i) => {
    const prog = milestoneProgress(state.meta, m);
    const y = 180 + i * 72;
    panel(ctx, 190, y, 900, 60, prog.done ? '#1e3a2a' : '#1d2545');
    text(ctx, prog.done ? '✓' : '○', 225, y + 31, { size: 22, color: prog.done ? '#7be382' : COLORS.textDim, align: 'center', weight: 'bold' });
    text(ctx, `${m.name} — ${m.kind}`, 255, y + 20, { size: 16, color: COLORS.textMain, weight: 'bold' });
    text(ctx, m.text, 255, y + 42, { size: 13, color: COLORS.textDim });
    // Progress bar.
    rr(ctx, 800, y + 22, 200, 14, 7);
    ctx.fillStyle = '#0d1428';
    ctx.fill();
    rr(ctx, 800, y + 22, 200 * Math.min(1, prog.have / prog.need), 14, 7);
    ctx.fillStyle = prog.done ? '#7be382' : COLORS.brass;
    ctx.fill();
    text(ctx, `${prog.have}/${prog.need}`, 900, y + 50, { size: 12, color: COLORS.textDim, align: 'center' });
    text(ctx, m.goalText, 795, y + 50, { size: 11, color: COLORS.textDim, align: 'right' });
  });
  const t = state.meta.totals;
  text(ctx, `Total: ${t.roomsCleared} ruangan · ${t.damageDealt} kerusakan · ${t.cardsPlayed} kartu dimainkan · ${t.elitesSlain} elite · ${t.goldEarned} emas`, 640, 622, { size: 14, color: COLORS.textDim, align: 'center' });
  button(ctx, state, 'closeMeta', 540, 640, 200, 44, 'Kembali [Esc]');
}

function drawEnd(ctx, state, victory) {
  drawBackground(ctx, state);
  panel(ctx, 290, 110, 700, 500);
  text(ctx, victory ? 'KERETA TIBA DI FAJAR!' : 'KONDEKTUR TUMBANG', 640, 175, { size: 36, color: victory ? '#7be382' : '#ff7b6b', align: 'center', weight: 'bold' });
  text(ctx, victory ? 'Masinis Terakhir musnah. Penumpang fajar naik dengan karcis yang sah.' : 'Kereta melanjutkan perjalanan tanpamu. Buku perjalananmu tetap tercatat.', 640, 215, { size: 15, color: COLORS.textDim, align: 'center' });
  const s = state.stats;
  const rows = [
    ['Ruangan diselesaikan', s.roomsCleared],
    ['Elite dikalahkan', s.elitesSlain],
    ['Total kerusakan diberikan', s.damageDealt],
    ['Kartu dimainkan', s.cardsPlayed],
    ['Emas diperoleh', s.goldEarned],
    ['Giliran bertarung', s.turnsTaken],
    ['Korupsi Rel akhir', state.corruption],
    ['Ukuran dek akhir', state.player.deck.length],
  ];
  rows.forEach(([label, value], i) => {
    const y = 265 + i * 32;
    text(ctx, label, 400, y, { size: 16, color: COLORS.textDim });
    text(ctx, `${value}`, 880, y, { size: 16, color: COLORS.textMain, align: 'right', weight: 'bold' });
  });
  if (state.freshUnlocks && state.freshUnlocks.length) {
    text(ctx, `Terbuka di Buku Perjalanan: ${state.freshUnlocks.join(', ')}`, 640, 535, { size: 15, color: '#7be382', align: 'center', weight: 'bold' });
  }
  button(ctx, state, 'startRun', 400, 555, 220, 48, 'Run Baru');
  button(ctx, state, 'openMeta', 660, 555, 220, 48, 'Buku Perjalanan');
}

// ---------- overlays ----------
function drawDeckOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(5,7,16,0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 90, 70, 1100, 580);
  text(ctx, `DEKMU — ${state.player.deck.length} kartu`, 640, 108, { size: 24, color: COLORS.brass, align: 'center', weight: 'bold' });
  const mode = state.deckMode ?? 'view';
  if (mode === 'upgrade') text(ctx, 'Klik kartu untuk meningkatkannya menjadi versi +', 640, 136, { size: 15, color: '#ffd166', align: 'center' });
  if (mode === 'remove') text(ctx, 'Klik kartu untuk membuangnya permanen dari dek', 640, 136, { size: 15, color: '#ff9d76', align: 'center' });
  const perRow = 7;
  state.player.deck.forEach((inst, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const x = 200 + col * 150;
    const y = 250 + row * 190;
    if (y > 620) return;
    drawCard(ctx, state, inst, x, y, { scale: 0.78 });
    region('deckCard', x - 58, y - 80, 116, 160, { index: i });
  });
  button(ctx, state, 'closeOverlay', 540, 610, 200, 42, 'Tutup [Esc]');
}

function drawPileOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(5,7,16,0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 90, 70, 1100, 580);
  const pileName = state.pileView;
  const combat = state.combat;
  const pile = pileName === 'drawPile' ? combat.drawPile : pileName === 'discardPile' ? combat.discardPile : combat.exhaustPile;
  const title = pileName === 'drawPile' ? 'TUMPUKAN AMBIL' : pileName === 'discardPile' ? 'TUMPUKAN BUANG' : 'KARTU HABIS PAKAI';
  text(ctx, `${title} — ${pile.length} kartu`, 640, 108, { size: 24, color: COLORS.brass, align: 'center', weight: 'bold' });
  if (pileName === 'drawPile') text(ctx, '(urutan tidak ditampilkan)', 640, 136, { size: 13, color: COLORS.textDim, align: 'center' });
  const perRow = 7;
  pile.forEach((inst, i) => {
    const col = i % perRow;
    const row = Math.floor(i / perRow);
    const x = 200 + col * 150;
    const y = 250 + row * 190;
    if (y > 620) return;
    drawCard(ctx, state, inst, x, y, { scale: 0.78 });
  });
  button(ctx, state, 'closeOverlay', 540, 610, 200, 42, 'Tutup [Esc]');
}

function drawHelpOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(5,7,16,0.85)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 190, 60, 900, 600);
  text(ctx, 'CARA BERMAIN — KAWAL GERBONG', 640, 100, { size: 26, color: COLORS.brass, align: 'center', weight: 'bold' });
  const lines = [
    'Tujuan: antar kereta malam sampai Stasiun Fajar dan kalahkan Masinis Terakhir.',
    '',
    'PERTARUNGAN',
    '• Setiap giliran: Energi 3, ambil 5 kartu. Klik kartu (atau tombol 1–9) untuk memainkannya.',
    '• Kartu Serangan butuh sasaran: klik kartu, lalu klik musuh. Spasi = akhiri giliran.',
    '• Ikon di atas musuh adalah NIAT-nya: serangan (angka = kerusakan), blok, buff, debuff.',
    '• Niat REAKTIF berubah karena aksimu — menumpuk Blok memancing serangan tembus;',
    '  memainkan 3+ serangan memancing murka. Perhatikan label merah REAKTIF!',
    '• Blok hilang di awal giliranmu. Lemah: kerusakan −25%. Rentan: menerima +50%. Racun: luka tiap giliran.',
    '',
    'PERJALANAN',
    '• Peta rute bercabang: pilih stasiun berikutnya. Elite = relic tapi keras. Istirahat = pulih/tingkatkan kartu.',
    '• Korupsi Rel naik tiap ruangan: di 25/50/75/100 semua musuh mendapat bonus permanen. Rute cepat = korupsi rendah.',
    '• Menang pertarungan: emas + pilih 1 dari 3 kartu (atau lewati untuk emas). Ramuan dipakai dari HUD atas.',
    '• Buku Perjalanan: pencapaian antar-run membuka kartu/relic/bonus baru.',
    '',
    'TOMBOL: 1–9 mainkan kartu · Spasi akhiri giliran · D dek · H bantuan · M bisu · Esc batal/tutup',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, 240, 140 + i * 23, { size: 14.5, color: line === line.toUpperCase() && line.length > 3 ? COLORS.brass : COLORS.textMain, weight: line === line.toUpperCase() && line.length > 3 ? 'bold' : 'normal' });
  });
  button(ctx, state, 'closeOverlay', 540, 610, 200, 42, 'Tutup [Esc]');
}

function drawRelicTooltip(ctx, state) {
  const hover = state.hover;
  if (!hover || hover.id !== 'relic') return;
  const relic = hover.data.relic;
  panel(ctx, hover.x - 120, 66, 280, 84, '#1d2545');
  text(ctx, relic.name, hover.x - 100, 92, { size: 15, color: COLORS.brass, weight: 'bold' });
  wrapText(ctx, relic.text, hover.x - 100, 116, 240, 16, { size: 12.5, color: COLORS.textMain });
}

function intentBadgeRect(ctx, enemy) {
  const view = enemyView(enemy);
  ctx.font = 'bold 15px Georgia, serif';
  const bw = Math.max(112, 34 + ctx.measureText(intentSummary(enemy).text).width + 20);
  return { x: view.x - bw / 2, y: view.y - 185, w: bw, h: 40 };
}

function drawFloaters(ctx, state) {
  // Intent badges are keep-out zones: floater pills get pushed beside them, never inside.
  const badges = state.combat.enemies.filter((e) => !e.dead).map((e) => intentBadgeRect(ctx, e));
  const seen = [];
  state.floaters.forEach((f) => {
    const age = (state.time - f.born) / f.life;
    if (age >= 1) return;
    // Lane = how many live floaters already sit near this x; stagger 38px per lane, cap 4.
    const lane = seen.filter((g) => Math.abs(g.x - f.x) < 110).length;
    seen.push(f);
    if (lane >= 4) return;
    const size = f.big ? 26 : 17;
    ctx.font = `bold ${size}px Georgia, serif`;
    const w = ctx.measureText(f.text).width + 18;
    const h = size * 1.5;
    let x = f.x + (lane === 1 ? 18 : lane === 2 ? -18 : lane === 3 ? 30 : 0);
    const y = f.y - age * 46 - lane * 38;
    for (const b of badges) {
      const overlap = x - w / 2 < b.x + b.w + 6 && x + w / 2 > b.x - 6 && y - h / 2 < b.y + b.h + 6 && y + h / 2 > b.y - 6;
      if (overlap) {
        x = b.x + b.w + w / 2 + 10;
        if (x + w / 2 > VIEW.width - 8) x = b.x - w / 2 - 10;
      }
    }
    ctx.globalAlpha = 1 - age * age;
    rr(ctx, x - w / 2, y - h / 2, w, h, 8);
    ctx.fillStyle = 'rgba(10,13,26,0.85)';
    ctx.fill();
    text(ctx, f.text, x, y, { size, color: f.color, align: 'center', weight: 'bold' });
    ctx.globalAlpha = 1;
  });
}

function drawIntents(ctx, state) {
  for (const enemy of state.combat.enemies) {
    if (!enemy.dead) drawIntent(ctx, state, enemyView(enemy));
  }
}

function drawMessage(ctx, state) {
  if (state.time > state.messageUntil || !state.message) return;
  // Mid-stage band under the windows — never over the hand at the bottom.
  panel(ctx, 340, 224, 600, 40, 'rgba(20,26,48,0.95)');
  text(ctx, state.message, 640, 245, { size: 15, color: '#ffe9a3', align: 'center' });
}

// ---------- master render ----------
export function render(ctx, state) {
  clearRegions();
  ctx.save();
  if (state.shake > 0.02) {
    const s = state.shake * 10;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  switch (state.screen) {
    case SCREEN.TITLE: drawTitle(ctx, state); break;
    case SCREEN.MAP: drawMap(ctx, state); break;
    case SCREEN.COMBAT: drawCombat(ctx, state); break;
    case SCREEN.REWARD: drawReward(ctx, state); break;
    case SCREEN.SHOP: drawShop(ctx, state); break;
    case SCREEN.REST: drawRest(ctx, state); break;
    case SCREEN.EVENT: drawEvent(ctx, state); break;
    case SCREEN.META: drawMeta(ctx, state); break;
    case SCREEN.OVER: drawEnd(ctx, state, false); break;
    case SCREEN.VICTORY: drawEnd(ctx, state, true); break;
    default: drawTitle(ctx, state); break;
  }
  if (state.overlay === 'deck') drawDeckOverlay(ctx, state);
  if (state.overlay === 'pile') drawPileOverlay(ctx, state);
  if (state.overlay === 'help') drawHelpOverlay(ctx, state);
  drawRelicTooltip(ctx, state);
  // Combat floaters belong to the fight — don't let them bleed onto reward/other screens.
  // Intent badges draw after the floaters so they always read cleanly on top.
  if (state.screen === SCREEN.COMBAT) { drawFloaters(ctx, state); drawIntents(ctx, state); }
  drawMessage(ctx, state);
  if (isMuted()) text(ctx, '🔇', 30, 700, { size: 18, color: COLORS.textDim });
  ctx.restore();
}
