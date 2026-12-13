// lake-ui.js — everything the player reads: the top bar with the clock,
// coins and catch count, spot tabs, the power and tension meters, the
// catch card, the shop and log panels, and the title and day-end screens.
// It registers clickable buttons on the state for main.js to dispatch.

import { GEAR, SPOTS, SPECIES, VIEW, speciesById } from './lake-data.js';
import { bestOfDay, dayValue, dayWeight, gearTier, gradeFor, phaseOf, spotOf } from './game-state.js';
import { drawFish } from './lake-art.js';
import { isMuted } from './sound.js';

const { w: W, h: H } = VIEW;
const INK = '#f4ecd8';
const DIM = 'rgba(244,236,216,0.72)';
const GOLD = '#ffd678';
const PANEL = 'rgba(16,24,38,0.88)';
const EDGE = 'rgba(255,214,120,0.35)';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill = PANEL) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 16);
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}
function text(ctx, str, x, y, { size = 17, color = INK, align = 'left', weight = 600, font = 'system-ui, sans-serif', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}
function button(g, ctx, x, y, w, h, label, action, { active = false, gold = false, size = 16 } = {}) {
  const hover = g.mouse.x >= x && g.mouse.x <= x + w && g.mouse.y >= y && g.mouse.y <= y + h;
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = gold ? (hover ? '#ffca4e' : '#f2b83d') : active ? 'rgba(255,214,120,0.92)' : hover ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.11)';
  ctx.fill();
  ctx.strokeStyle = active || gold ? 'rgba(120,80,20,0.5)' : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, {
    size, align: 'center', weight: 750,
    color: gold || active ? '#33270e' : INK,
  });
  g.buttons.push({ x, y, w, h, action });
  return hover;
}
export function clockLabel(minutes) {
  const m = Math.floor(minutes);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
function coinIcon(ctx, x, y, r = 9) {
  ctx.fillStyle = '#f2b83d';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b8821e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r - 2.6, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'c', x, y + 1, { size: r * 1.15, align: 'center', weight: 800, color: '#8a5f10' });
}

export function drawTopBar(g, ctx) {
  panel(ctx, 14, 12, W - 28, 58, 'rgba(13,20,34,0.82)');
  // Clock, phase and the sun's little arc across the day.
  text(ctx, clockLabel(g.minutes), 34, 34, { size: 27, weight: 800 });
  text(ctx, `${phaseOf(g).name} · Day ${g.day}`, 34, 57, { size: 13, color: DIM, weight: 600 });
  const arcX = 206, arcY = 54, arcR = 27;
  ctx.strokeStyle = 'rgba(255,214,120,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(arcX, arcY, arcR, Math.PI, Math.PI * 2); ctx.stroke();
  const dayT = Math.min(1, Math.max(0, (g.minutes - 360) / 840));
  const a = Math.PI + dayT * Math.PI;
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(arcX + Math.cos(a) * arcR, arcY + Math.sin(a) * arcR, 5.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'dawn', arcX - arcR, arcY + 10, { size: 9.5, color: DIM, align: 'center' });
  text(ctx, 'dusk', arcX + arcR, arcY + 10, { size: 9.5, color: DIM, align: 'center' });

  // Spot tabs: where you stand changes who bites.
  SPOTS.forEach((spot, i) => {
    button(g, ctx, 252 + i * 168, 22, 158, 38, `${i + 1} · ${spot.name}`, `spot:${i}`, {
      active: g.spotIdx === i, size: 15.5,
    });
  });

  // The day's numbers, always in sight.
  coinIcon(ctx, 796, 32, 10);
  text(ctx, `${g.coins}`, 812, 33, { size: 22, weight: 800, color: GOLD });
  text(ctx, 'coins', 812, 55, { size: 12, color: DIM });
  text(ctx, `🐟 ${g.log.length} caught`, 892, 33, { size: 19, weight: 750 });
  text(ctx, `worth ${dayValue(g)}c`, 892, 55, { size: 12.5, color: DIM });
  button(g, ctx, 1036, 22, 88, 38, '🛒 Shop', 'panel:shop', { active: g.panel === 'shop', size: 15.5 });
  button(g, ctx, 1132, 22, 74, 38, '📖 Log', 'panel:log', { active: g.panel === 'log', size: 15.5 });
  button(g, ctx, 1212, 22, 42, 38, isMuted() ? '🔇' : '🔊', 'sound', { size: 16 });
}

const PROMPTS = {
  idle: ['Hold SPACE or mouse to charge your cast', '1/2/3 change spot · B shop · L log · M mute'],
  charging: ['Release to cast!', 'Farther casts reach deeper, rarer fish'],
  casting: ['Away she goes…', ''],
  waiting: ['Wait for it… nibbles are lies', 'Strike only when the bobber plunges'],
  bite: ['STRIKE! SPACE or click — NOW!', ''],
  fight: ['Hold to reel · release when it runs', 'Red tension snaps line · slack shakes the hook'],
  caught: ['SPACE or click to cast again', 'B opens the shop — spend the day well'],
};

export function drawPrompt(g, ctx) {
  const p = PROMPTS[g.mode];
  if (!p || g.panel) return;
  const urgent = g.mode === 'bite';
  const w = urgent ? 470 : 520;
  const x = W / 2 - w / 2, y = H - 74;
  panel(ctx, x, y, w, p[1] ? 56 : 44, urgent ? 'rgba(146,42,26,0.92)' : 'rgba(13,20,34,0.8)');
  const pulse = urgent ? 1 + Math.sin(g.t * 18) * 0.04 : 1;
  text(ctx, p[0], W / 2, y + (p[1] ? 19 : 23), { size: (urgent ? 25 : 19) * pulse, align: 'center', weight: 800, color: urgent ? '#ffe9c8' : INK });
  if (p[1]) text(ctx, p[1], W / 2, y + 42, { size: 13.5, align: 'center', color: DIM, weight: 550 });
}

export function drawMessage(g, ctx) {
  if (!g.message) return;
  if (g.panel) {
    // With a panel open the headline becomes a pill under it, so shop
    // feedback ("Braided Silk is yours") is never hidden behind the panel.
    const w = Math.min(860, 60 + g.message.text.length * 9.5);
    panel(ctx, W / 2 - w / 2, H - 58, w, 44, 'rgba(13,20,34,0.92)');
    text(ctx, g.message.text, W / 2, H - 35, { size: 16.5, align: 'center', weight: 750, color: GOLD });
    return;
  }
  const alpha = Math.min(1, g.message.t / 0.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  text(ctx, g.message.text, W / 2, 108, {
    size: 27, align: 'center', weight: 800, font: 'Georgia, serif',
  });
  if (g.message.sub) text(ctx, g.message.sub, W / 2, 136, { size: 15.5, align: 'center', color: 'rgba(244,236,216,0.9)' });
  ctx.restore();
  // Soft shadow pass behind the headline for legibility over bright sky.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.restore();
}

export function drawPowerMeter(g, ctx) {
  if (g.mode !== 'charging') return;
  const x = W / 2 - 210, y = H - 148, w = 420, h = 26;
  panel(ctx, x - 14, y - 34, w + 28, h + 52, 'rgba(13,20,34,0.85)');
  text(ctx, 'CAST POWER', x, y - 16, { size: 13, weight: 800, color: DIM });
  const rod = gearTier(g, 'rod');
  const landX = Math.min(1175, 435 + (g.power / 100) * 685 * rod.cast);
  const zone = landX < 650 ? 'the shallows' : landX < 920 ? 'the drop-off' : 'open water';
  text(ctx, `→ ${zone}`, x + w, y - 16, { size: 14.5, weight: 750, color: GOLD, align: 'right' });
  rr(ctx, x, y, w, h, 9);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#7db86a'); grad.addColorStop(0.55, '#f2b83d'); grad.addColorStop(1, '#d8442e');
  rr(ctx, x, y, Math.max(10, (w * g.power) / 100), h, 9);
  ctx.fillStyle = grad;
  ctx.fill();
  for (const zx of [0.31, 0.71]) {
    ctx.fillStyle = 'rgba(10,16,26,0.65)';
    ctx.fillRect(x + w * zx - 1.5, y + 2, 3, h - 4);
  }
}

export function drawFightMeters(g, ctx) {
  const f = g.fight;
  if (!f || g.mode !== 'fight') return;
  // The meters live in the sky, never over the water or the fish.
  const x = W / 2 - 250, y = 188, w = 500;
  panel(ctx, x - 16, y - 40, w + 32, 104, 'rgba(13,20,34,0.86)');
  const stateLabel = f.jumpT >= 0 ? 'LEAPING!' : { calm: 'steady', windup: 'turning…', run: 'RUNNING!', rest: 'resting' }[f.state];
  text(ctx, `${f.species.name} · ${f.cm} cm`, x, y - 20, { size: 18, weight: 800 });
  text(ctx, stateLabel, x + w, y - 20, {
    size: 17, align: 'right', weight: 800,
    color: f.state === 'run' || f.jumpT >= 0 ? '#ff9a7d' : f.state === 'rest' ? '#a8e29a' : GOLD,
  });
  // Tension bar: green safe, amber careful, red is where line dies.
  text(ctx, 'TENSION', x, y + 2, { size: 11.5, weight: 800, color: DIM });
  const barY = y + 12, barH = 20;
  const zones = [[0, 0.55, '#5da85e'], [0.55, 0.72, '#c8c84e'], [0.72, 0.86, '#e08a3d'], [0.86, 1, '#d8442e']];
  for (const [a, b, color] of zones) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.4;
    ctx.fillRect(x + w * a, barY, w * (b - a), barH);
    ctx.globalAlpha = 1;
  }
  const fill = Math.min(1, f.tension / 120);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#8ad87d'); grad.addColorStop(0.6, '#f2d84e'); grad.addColorStop(0.85, '#f28a3d'); grad.addColorStop(1, '#ff4a2e');
  rr(ctx, x, barY, Math.max(8, w * fill), barH, 6);
  ctx.fillStyle = grad;
  ctx.fill();
  rr(ctx, x, barY, w, barH, 6);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  // Strain cracks creep in from the right as the line nears snapping.
  if (f.strain > 0.04) {
    ctx.strokeStyle = '#ff5a3d';
    ctx.lineWidth = 2.4;
    const cracks = Math.floor(f.strain * 9);
    for (let i = 0; i < cracks; i++) {
      const cx = x + w - 8 - i * 17;
      ctx.beginPath();
      ctx.moveTo(cx, barY + 2);
      ctx.lineTo(cx - 5, barY + barH / 2);
      ctx.lineTo(cx + 2, barY + barH - 2);
      ctx.stroke();
    }
    text(ctx, 'LINE STRAINING!', x + w / 2, barY + barH / 2 + 1, { size: 14, align: 'center', weight: 850, color: '#fff0e0' });
  }
  if (f.slack > 0.7) {
    text(ctx, 'TOO SLACK — hook loosening!', x + w / 2, barY + barH / 2 + 1, { size: 14, align: 'center', weight: 850, color: '#cfe8ff' });
  }
  // Distance: the fish dot swimming home toward the pier icon.
  const dy = barY + barH + 17;
  text(ctx, '🏠 pier', x, dy, { size: 12.5, color: DIM });
  text(ctx, 'open water', x + w, dy, { size: 12.5, color: DIM, align: 'right' });
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 62, dy); ctx.lineTo(x + w - 92, dy); ctx.stroke();
  const fx = x + 62 + f.dist * (w - 154);
  drawFish(ctx, f.species, fx, dy, 34, g.t * 9, -1);
  // The tell: what the fish just telegraphed.
  if (g.fightTell) {
    const urgent = g.fightTell.state === 'run' || g.fightTell.state === 'jump';
    text(ctx, g.fightTell.text, W / 2, y + 92, {
      size: urgent ? 30 : 23, align: 'center', weight: 850, font: 'Georgia, serif',
      color: urgent ? '#ffb59a' : '#cfe8b8',
    });
  }
}

export function drawCatchCard(g, ctx) {
  const c = g.card;
  if (!c || g.mode !== 'caught') return;
  const slide = Math.min(1, c.t * 3.2);
  const ease = 1 - Math.pow(1 - slide, 3);
  const x = W - 356 + (1 - ease) * 380, y = 92, w = 332, h = 330;
  panel(ctx, x, y, w, h);
  const stars = '★'.repeat(c.species.rare) + '☆'.repeat(3 - c.species.rare);
  text(ctx, c.trophy ? '🏆 TROPHY CATCH!' : 'CAUGHT!', x + w / 2, y + 32, {
    size: 26, align: 'center', weight: 850, font: 'Georgia, serif', color: GOLD,
  });
  text(ctx, stars, x + w / 2, y + 60, { size: 17, align: 'center', color: GOLD });
  // The fish itself, big and proud, in a pool of light.
  const pool = ctx.createRadialGradient(x + w / 2, y + 138, 8, x + w / 2, y + 138, 130);
  pool.addColorStop(0, 'rgba(140,200,220,0.4)');
  pool.addColorStop(1, 'rgba(140,200,220,0)');
  ctx.fillStyle = pool;
  ctx.beginPath(); ctx.ellipse(x + w / 2, y + 138, 148, 74, 0, 0, Math.PI * 2); ctx.fill();
  drawFish(ctx, c.species, x + w / 2, y + 138, Math.min(252, 120 + c.cm * 1.7), g.t * 6, 1);
  text(ctx, c.species.name, x + w / 2, y + 222, { size: 27, align: 'center', weight: 800, font: 'Georgia, serif' });
  text(ctx, `${c.cm} cm · ${c.kg.toFixed(2)} kg`, x + w / 2, y + 250, { size: 17, align: 'center', color: DIM, weight: 650 });
  coinIcon(ctx, x + w / 2 - 92, y + 282, 11);
  text(ctx, `+${c.value} coins`, x + w / 2 - 74, y + 283, { size: 21, weight: 850, color: GOLD });
  if (c.duskMul > 1) text(ctx, `(lantern ×${c.duskMul})`, x + w / 2 + 44, y + 283, { size: 13, color: DIM });
  text(ctx, c.species.note, x + w / 2, y + 308, { size: 13.5, align: 'center', color: DIM, weight: 550 });
}

const GEAR_ICONS = { rod: '🪵', line: '🧵', lure: '🪱', lantern: '🏮' };

export function drawShop(g, ctx) {
  if (g.panel !== 'shop' && g.panel !== 'both') return;
  // With the log open too, the shop steps left so both fit the frame.
  const x = g.panel === 'both' ? 272 : W - 476, y = 84, w = 452, h = 516;
  panel(ctx, x, y, w, h);
  text(ctx, '🛒 Tackle Shop', x + 24, y + 36, { size: 27, weight: 850, font: 'Georgia, serif' });
  coinIcon(ctx, x + w - 108, y + 34, 11);
  text(ctx, `${g.coins}`, x + w - 90, y + 35, { size: 22, weight: 850, color: GOLD });
  button(g, ctx, x + w - 46, y + 16, 34, 34, '✕', 'panel:close', { size: 15 });
  text(ctx, 'Gear changes the cast, the hook and the fight itself.', x + 24, y + 66, { size: 13.5, color: DIM, weight: 550 });
  GEAR.forEach((track, i) => {
    const ry = y + 92 + i * 104;
    const tier = g.gear[track.id];
    const cur = track.tiers[tier];
    const next = track.tiers[tier + 1];
    rr(ctx, x + 16, ry, w - 32, 94, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    text(ctx, `${GEAR_ICONS[track.id]} ${track.name}`, x + 32, ry + 24, { size: 18, weight: 800 });
    // Tier pips.
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p <= tier ? GOLD : 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.arc(x + 176 + p * 20, ry + 24, 6.5, 0, Math.PI * 2); ctx.fill();
    }
    text(ctx, cur.name, x + 32, ry + 50, { size: 15.5, color: GOLD, weight: 700 });
    text(ctx, next ? `Next: ${next.name} — ${next.blurb}` : 'The best on the lake. Nothing left to buy.', x + 32, ry + 74, { size: 13, color: DIM, weight: 550 });
    if (next) {
      const afford = g.coins >= next.price;
      button(g, ctx, x + w - 138, ry + 26, 108, 42, `Buy · ${next.price}c`, `buy:${track.id}`, { gold: afford, size: 16 });
      if (!afford) text(ctx, `need ${next.price - g.coins} more`, x + w - 84, ry + 82, { size: 12, color: '#ff9a7d', align: 'center' });
    } else {
      text(ctx, 'MAX', x + w - 84, ry + 47, { size: 18, weight: 850, color: GOLD, align: 'center' });
    }
  });
}

export function drawLog(g, ctx) {
  if (g.panel !== 'log' && g.panel !== 'both') return;
  const x = W - 446, y = 84, w = 422, h = 516;
  panel(ctx, x, y, w, h);
  text(ctx, `📖 Day ${g.day} Catch Log`, x + 24, y + 36, { size: 26, weight: 850, font: 'Georgia, serif' });
  button(g, ctx, x + w - 46, y + 16, 34, 34, '✕', 'panel:close', { size: 15 });
  const best = bestOfDay(g);
  // The day's worth, up top where the judge in you can see it.
  rr(ctx, x + 16, y + 60, w - 32, 64, 12);
  ctx.fillStyle = 'rgba(255,214,120,0.13)';
  ctx.fill();
  text(ctx, `${g.log.length} fish`, x + 36, y + 84, { size: 21, weight: 850 });
  text(ctx, `${dayWeight(g).toFixed(1)} kg total`, x + 36, y + 108, { size: 13.5, color: DIM });
  coinIcon(ctx, x + w - 176, y + 84, 12);
  text(ctx, `${dayValue(g)} coins`, x + w - 156, y + 85, { size: 24, weight: 850, color: GOLD });
  text(ctx, best ? `best: ${best.name} · ${best.value}c` : 'nothing yet — the lake awaits', x + w - 196, y + 109, { size: 13, color: DIM });
  const rows = g.log.slice(-8).reverse();
  if (!rows.length) {
    text(ctx, 'No catches yet today.', x + w / 2, y + 220, { size: 17, align: 'center', color: DIM });
    text(ctx, 'Dawn and golden hour bite hardest.', x + w / 2, y + 250, { size: 14, align: 'center', color: DIM });
  }
  rows.forEach((e, i) => {
    const ry = y + 146 + i * 44;
    if (i % 2 === 0) {
      rr(ctx, x + 14, ry - 19, w - 28, 40, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fill();
    }
    drawFish(ctx, speciesById(e.id), x + 58, ry + 1, 62, g.t * 5 + i, 1);
    text(ctx, `${e.trophy ? '🏆 ' : ''}${e.name}`, x + 102, ry - 6, { size: 16, weight: 750 });
    text(ctx, `${e.cm} cm · ${e.kg.toFixed(2)} kg · ${e.phase}, ${e.spot}`, x + 102, ry + 13, { size: 12, color: DIM, weight: 550 });
    text(ctx, `${e.value}c`, x + w - 30, ry + 1, { size: 17, weight: 800, color: GOLD, align: 'right' });
  });
  if (g.log.length > 8) text(ctx, `…and ${g.log.length - 8} earlier fish`, x + w / 2, y + h - 22, { size: 13, align: 'center', color: DIM });
}

export function drawTitle(g, ctx) {
  if (g.mode !== 'title') return;
  ctx.fillStyle = 'rgba(10,16,28,0.42)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 380, y = 96, w = 760, h = 470;
  panel(ctx, x, y, w, h, 'rgba(13,20,34,0.9)');
  text(ctx, 'EMBERLINE', W / 2, y + 66, { size: 74, align: 'center', weight: 850, font: 'Georgia, serif', color: GOLD });
  text(ctx, 'One day on the lake · dawn to dusk · eight species, three spots', W / 2, y + 112, { size: 17.5, align: 'center', color: DIM, weight: 600 });
  // A parade of the lake's residents.
  SPECIES.forEach((sp, i) => {
    const fx = x + 92 + i * 84;
    drawFish(ctx, sp, fx, y + 168 + Math.sin(g.t * 2 + i * 1.4) * 5, 74, g.t * 6 + i * 2, 1);
  });
  const lines = [
    ['🎯  CAST', 'Hold SPACE / mouse to charge, release to cast. Farther = deeper, rarer.'],
    ['👀  WAIT', 'Nibbles are lies. Strike the instant the bobber plunges.'],
    ['💪  FIGHT', 'Hold to reel, release when it runs. Red tension snaps; slack slips.'],
    ['🛒  SPEND', 'Sell the day, buy rod, line, lure and lantern. Dusk pays best.'],
  ];
  lines.forEach(([head, body], i) => {
    const ly = y + 224 + i * 40;
    text(ctx, head, x + 56, ly, { size: 17, weight: 850, color: GOLD });
    text(ctx, body, x + 176, ly, { size: 16, weight: 580 });
  });
  button(g, ctx, W / 2 - 150, y + h - 74, 300, 54, '▶  Start fishing', 'start', { gold: true, size: 21 });
  text(ctx, 'Keys 1/2/3 spots · B shop · L log · M mute', W / 2, y + h - 92, { size: 13, align: 'center', color: DIM });
}

export function drawSummary(g, ctx) {
  if (g.mode !== 'summary') return;
  ctx.fillStyle = 'rgba(8,12,22,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = W / 2 - 340, y = 78, w = 680, h = 520;
  panel(ctx, x, y, w, h, 'rgba(13,20,34,0.93)');
  const value = dayValue(g);
  const best = bestOfDay(g);
  text(ctx, `🌅 Day ${g.day} is done`, W / 2, y + 48, { size: 40, align: 'center', weight: 850, font: 'Georgia, serif', color: GOLD });
  text(ctx, gradeFor(value), W / 2, y + 90, { size: 21, align: 'center', color: INK, weight: 700 });
  coinIcon(ctx, W / 2 - 118, y + 142, 15);
  text(ctx, `${value} coins of fish`, W / 2 - 92, y + 143, { size: 34, weight: 850, color: GOLD });
  text(ctx, `${g.log.length} fish caught · ${dayWeight(g).toFixed(1)} kg · purse now ${g.coins}c`, W / 2, y + 184, { size: 17, align: 'center', color: DIM, weight: 620 });
  if (best) {
    text(ctx, 'Best of the day', W / 2, y + 228, { size: 14, align: 'center', color: DIM, weight: 800 });
    drawFish(ctx, speciesById(best.id), W / 2, y + 292, 230, g.t * 5, 1);
    text(ctx, `${best.name} — ${best.cm} cm, ${best.kg.toFixed(2)} kg, ${best.value}c`, W / 2, y + 352, { size: 19, align: 'center', weight: 750 });
    text(ctx, `caught at ${best.spot} in the ${best.phase.toLowerCase()}`, W / 2, y + 378, { size: 14, align: 'center', color: DIM });
  } else {
    text(ctx, 'The fish kept their secrets today.', W / 2, y + 290, { size: 20, align: 'center', color: DIM });
    text(ctx, 'Try dawn at the reeds, or golden hour in the channel.', W / 2, y + 322, { size: 15, align: 'center', color: DIM });
  }
  // Species tally chips.
  const tally = {};
  for (const e of g.log) tally[e.id] = (tally[e.id] || 0) + 1;
  const chips = Object.entries(tally);
  chips.forEach(([id, n], i) => {
    const cx = W / 2 + (i - (chips.length - 1) / 2) * 118;
    drawFish(ctx, speciesById(id), cx - 22, y + 424, 52, g.t * 5 + i, 1);
    text(ctx, `×${n}`, cx + 16, y + 425, { size: 16, weight: 800, color: GOLD });
  });
  button(g, ctx, W / 2 - 170, y + h - 66, 340, 52, `▶  Fish day ${g.day + 1} (gear & coins keep)`, 'nextday', { gold: true, size: 18 });
}

export function drawFloaters(g, ctx) {
  for (const fl of g.floaters) {
    const alpha = Math.max(0, 1 - fl.t / 1.6);
    text(ctx, fl.text, fl.x, fl.y - fl.t * 46, { size: 21, weight: 850, color: fl.color, alpha });
  }
}

// The day so far, pinned bottom-left while you fish: how many, how much,
// and the best of them — the log's headline without opening the log.
export function drawDayChip(g, ctx) {
  if (g.panel || g.mode === 'title' || g.mode === 'summary') return;
  const best = bestOfDay(g);
  const x = 16, y = H - 66, w = 344, h = 52;
  panel(ctx, x, y, w, h, 'rgba(13,20,34,0.82)');
  text(ctx, '📖 Today', x + 16, y + 17, { size: 13, weight: 800, color: DIM });
  text(ctx, `${g.log.length} fish · worth ${dayValue(g)}c`, x + 16, y + 38, { size: 17.5, weight: 800, color: GOLD });
  if (best) {
    drawFish(ctx, speciesById(best.id), x + w - 128, y + 27, 54, g.t * 5, 1);
    text(ctx, `best ${best.value}c`, x + w - 14, y + 27, { size: 14, weight: 750, align: 'right' });
  }
}

export function spotBlurb(g, ctx) {
  if (g.mode !== 'idle' || g.panel) return;
  const spot = spotOf(g);
  text(ctx, `📍 ${spot.name} — ${spot.blurb}`, 26, H - 86, { size: 14.5, color: 'rgba(244,236,216,0.92)', weight: 650 });
}
