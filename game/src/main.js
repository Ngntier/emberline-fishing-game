// main.js — Emberline's conductor: canvas and clock, keyboard and mouse,
// the order everything is painted in, and the demo scenes (?shot=…) that
// set up real game states so screenshots can be taken of them.

import { DAY_END, SPOTS, SPECIES, VIEW, speciesById } from './lake-data.js';
import { buyGear, dayValue, gearTier, newGame, nextDay, say, spotOf } from './game-state.js';
import { beginCharge, releaseCast, strike, updateAngling, zoneForX } from './angling.js';
import {
  drawAngler, drawBobber, drawFish, drawHomePier, drawRipple,
  drawSky, drawSpotDressing, drawWater, lightAt,
} from './lake-art.js';
import {
  drawCatchCard, drawDayChip, drawFightMeters, drawFloaters, drawLog, drawMessage,
  drawPowerMeter, drawPrompt, drawShop, drawSummary, drawTitle,
  drawTopBar, spotBlurb,
} from './lake-ui.js';
import { sfx, toggleMute, wakeAudio } from './sound.js';

const { w: W, h: H, surface: SURF } = VIEW;
const canvas = document.getElementById('lake');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const g = newGame(params.has('seed') ? Number(params.get('seed')) : undefined);

// Background fish, just living in the lake whether you fish or not.
function seedAmbient() {
  g.ambient = [];
  for (let i = 0; i < 7; i++) {
    const sp = SPECIES[Math.floor(g.rng() * 6)];
    g.ambient.push({
      species: sp, x: 380 + g.rng() * 820, y: SURF + 70 + g.rng() * 190,
      dir: g.rng() > 0.5 ? 1 : -1, speed: 14 + g.rng() * 26,
      len: 44 + g.rng() * 46, wag: g.rng() * 9,
    });
  }
}
seedAmbient();

function fakeEntry(id, cm, kg, value, phase, spot, trophy = false) {
  return { id, name: speciesById(id).name, cm, kg, value, phase, spot, trophy };
}

// Demo scenes for screenshots: genuine states of the real game, frozen at
// the moment worth photographing. ?shot=cover|cast|catch|shop
function setupShot(name) {
  g.frozen = true;
  if (name === 'cover') {
    g.minutes = 1112; g.spotIdx = 2; g.coins = 148;
    g.gear = { rod: 1, line: 1, lure: 1, lantern: 1 };
    g.log = [
      fakeEntry('bluegill', 21, 0.12, 4, 'Dawn', 'Reed Shallows'),
      fakeEntry('trout', 44, 1.08, 56, 'Morning', 'Deep Channel'),
      fakeEntry('bass', 47, 1.42, 68, 'Afternoon', 'Old Pier'),
      fakeEntry('crappie', 29, 0.31, 11, 'Afternoon', 'Old Pier'),
      fakeEntry('pike', 63, 2.4, 139, 'Golden hour', 'Deep Channel'),
      fakeEntry('bass', 52, 1.83, 88, 'Golden hour', 'Deep Channel'),
    ];
    g.mode = 'fight';
    g.castX = 980;
    const sp = speciesById('pike');
    g.fight = {
      species: sp, cm: 81, kg: 4.6, value: 267, trophy: true,
      dist: 0.42, tension: 81, strain: 0.34, slack: 0,
      state: 'run', stateT: 9, x: 716, y: SURF + 86, dir: 1,
      wag: 2.2, jumpT: -1, jumpCd: 9, len: 214,
    };
    g.ripples.push({ x: 716, y: SURF + 4, age: 0.35, strength: 1.3 });
    g.ripples.push({ x: 640, y: SURF + 4, age: 0.8, strength: 0.9 });
    g.fightTell = { text: 'RUN! Ease off the reel!', t: 99, state: 'run' };
    say(g, 'Golden hour in the Deep Channel', 'A trophy pike is taking line…', 99);
  } else if (name === 'cast') {
    g.minutes = 402; g.spotIdx = 0; g.coins = 61;
    g.log = [
      fakeEntry('bluegill', 19, 0.09, 3, 'Dawn', 'Reed Shallows'),
      fakeEntry('crappie', 27, 0.25, 9, 'Dawn', 'Reed Shallows'),
    ];
    g.mode = 'bite';
    g.castX = 760;
    g.bobber = { x: 760, y: SURF, t: 1, dip: 16 };
    g.visitor = { species: speciesById('trout'), x: 742, y: SURF + 48, wag: 1.4, dir: 1, shy: 0 };
    say(g, 'Dawn at the Reed Shallows', 'Something bold just took the lure…', 99);
  } else if (name === 'catch') {
    g.minutes = 1186; g.spotIdx = 1; g.coins = 412;
    g.gear = { rod: 1, line: 1, lure: 2, lantern: 1 };
    g.log = [
      fakeEntry('bass', 49, 1.6, 77, 'Golden hour', 'Old Pier'),
      fakeEntry('catfish', 68, 4.0, 152, 'Golden hour', 'Old Pier'),
      fakeEntry('koi', 63, 3.2, 520, 'Dusk', 'Old Pier', true),
    ];
    const sp = speciesById('koi');
    g.mode = 'caught';
    g.card = { species: sp, cm: 63, kg: 3.2, value: 520, trophy: true, duskMul: 1.25, t: 2 };
    say(g, 'The lake kept one secret.', 'And tonight, it told you.', 99);
  } else if (name === 'shop') {
    g.minutes = 768; g.spotIdx = 1; g.coins = 186;
    g.gear = { rod: 1, line: 0, lure: 1, lantern: 0 };
    g.log = [
      fakeEntry('bluegill', 22, 0.13, 4, 'Dawn', 'Reed Shallows'),
      fakeEntry('trout', 41, 0.88, 46, 'Morning', 'Deep Channel'),
      fakeEntry('bass', 45, 1.28, 61, 'Morning', 'Old Pier'),
      fakeEntry('crappie', 31, 0.37, 13, 'Midday', 'Old Pier'),
      fakeEntry('pike', 58, 1.9, 110, 'Midday', 'Deep Channel'),
      fakeEntry('bass', 38, 0.78, 37, 'Midday', 'Old Pier'),
      fakeEntry('catfish', 57, 2.36, 90, 'Midday', 'Old Pier'),
    ];
    g.mode = 'idle';
    g.panel = 'both';
    say(g, 'Midday at the Old Pier', 'Sell the morning, gear up for golden hour.', 99);
  }
}
if (params.has('shot')) setupShot(params.get('shot'));

// ---- input ---------------------------------------------------------------

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}

function pressAction() {
  wakeAudio();
  if (g.mode === 'idle') beginCharge(g);
  else if (g.mode === 'waiting' || g.mode === 'bite') strike(g);
  else if (g.mode === 'caught') { g.mode = 'idle'; g.card = null; }
}
function releaseAction() {
  if (g.mode === 'charging') releaseCast(g);
}

function togglePanel(which) {
  if (g.panel === which) g.panel = null;
  else if (g.panel && g.panel !== 'both') g.panel = 'both';
  else if (g.panel === 'both') g.panel = which === 'shop' ? 'log' : 'shop';
  else g.panel = which;
}

function doAction(action) {
  wakeAudio();
  if (action === 'start') {
    g.mode = 'idle';
    say(g, 'Dawn on Emberline', 'Hold SPACE or the mouse to charge your first cast.', 3.4);
  } else if (action === 'nextday') {
    nextDay(g);
    sfx.dayEnd();
  } else if (action === 'sound') {
    say(g, toggleMute() ? 'Sound off' : 'Sound on', '', 1.2);
  } else if (action === 'panel:shop') togglePanel('shop');
  else if (action === 'panel:log') togglePanel('log');
  else if (action === 'panel:close') g.panel = null;
  else if (action.startsWith('spot:')) setSpot(Number(action.slice(5)));
  else if (action.startsWith('buy:')) {
    const result = buyGear(g, action.slice(4));
    say(g, result.text, '', 2.6);
    if (result.ok) sfx.buy(); else sfx.denied();
  }
}

function setSpot(idx) {
  if (idx === g.spotIdx) return;
  if (!['idle', 'caught', 'title'].includes(g.mode)) {
    say(g, 'Finish this cast first.', 'You cannot stroll mid-fight.', 1.8);
    return;
  }
  g.spotIdx = idx;
  g.minutes += 6;
  seedAmbient();
  say(g, `📍 ${SPOTS[idx].name}`, SPOTS[idx].blurb, 2.8);
}

canvas.addEventListener('mousedown', (e) => {
  const p = canvasPos(e);
  g.mouse = { ...p, down: true };
  const hit = [...g.buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { doAction(hit.action); return; }
  if (!g.panel) pressAction();
});
window.addEventListener('mouseup', () => {
  g.mouse.down = false;
  releaseAction();
});
canvas.addEventListener('mousemove', (e) => {
  const p = canvasPos(e);
  g.mouse.x = p.x; g.mouse.y = p.y;
});
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  g.keys.add(key);
  if (key === ' ') {
    e.preventDefault();
    if (!g.panel && g.mode !== 'title' && g.mode !== 'summary') pressAction();
  } else if (key === '1' || key === '2' || key === '3') setSpot(Number(key) - 1);
  else if (key === 'b') togglePanel('shop');
  else if (key === 'l') togglePanel('log');
  else if (key === 'm') doAction('sound');
  else if (key === 'escape') g.panel = null;
  else if (key === 'enter') {
    if (g.mode === 'title') doAction('start');
    else if (g.mode === 'summary') doAction('nextday');
  }
});
window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  g.keys.delete(key);
  if (key === ' ') releaseAction();
});

// ---- simulation ----------------------------------------------------------

function update(dt) {
  g.t += dt;
  const reeling = g.mouse.down || g.keys.has(' ');

  if (!g.frozen) {
    if (!['title', 'summary'].includes(g.mode) && !g.panel) {
      g.minutes = Math.min(DAY_END, g.minutes + dt / 0.75);
    }
    if (!g.panel) updateAngling(g, dt, reeling);
    if (g.minutes >= DAY_END && g.mode === 'idle') {
      g.mode = 'summary';
      g.panel = null;
      sfx.dayEnd();
    }
    if (g.message) {
      g.message.t -= dt;
      if (g.message.t <= 0) g.message = null;
    }
  } else {
    // Frozen demo scenes still breathe: tails wag, the card stays up.
    if (g.fight) g.fight.wag += dt * 13;
    if (g.visitor) g.visitor.wag += dt * 13;
  }

  for (const fish of g.ambient) {
    fish.x += fish.dir * fish.speed * dt;
    fish.wag += dt * 6;
    if (fish.x > 1230) fish.dir = -1;
    if (fish.x < 350) fish.dir = 1;
  }
  g.particles = g.particles.filter((p) => {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 620 * dt;
    return p.t < p.life && p.y < SURF + 26;
  });
  if (!g.frozen) g.ripples = g.ripples.filter((r) => (r.age += dt) < 1.6);
  g.floaters = g.floaters.filter((f) => (f.t += dt) < 1.7);
  g.shake = Math.max(0, g.shake - dt * 1.8);

  // Rod bend and body lean follow the load on the line.
  let bendTarget = 0.06;
  if (g.mode === 'charging') bendTarget = 0.1 + g.power / 260;
  else if (g.mode === 'bite') bendTarget = 0.42;
  else if (g.mode === 'waiting') bendTarget = 0.1 + g.nibbleDip * 0.16;
  else if (g.mode === 'fight' && g.fight) bendTarget = 0.18 + (g.fight.tension / 120) * 0.82;
  g.rodBend += (bendTarget - g.rodBend) * Math.min(1, dt * 7);
  g.lean += ((g.mode === 'fight' ? g.rodBend * 0.7 : 0) - g.lean) * Math.min(1, dt * 5);

  const label = `${g.mode}, ${g.log.length} fish caught, day worth ${dayValue(g)} coins`;
  if (statusEl.textContent !== label) statusEl.textContent = label;
}

// ---- painting ------------------------------------------------------------

function drawLine(tip) {
  let end = null;
  let tension = 20;
  if (g.mode === 'casting' || g.mode === 'waiting' || g.mode === 'bite') {
    end = { x: g.bobber.x, y: g.bobber.y + (g.bobber.dip || 0) - 8 };
    tension = g.mode === 'bite' ? 72 : 24;
  } else if (g.mode === 'fight' && g.fight) {
    const f = g.fight;
    end = { x: f.x + f.dir * f.len * 0.48, y: f.y };
    tension = f.tension;
  } else if (g.mode === 'idle' || g.mode === 'charging' || g.mode === 'title') {
    end = { x: tip.x + 14 + Math.sin(g.t * 1.8) * 4, y: tip.y + 74 };
    tension = 6;
  }
  if (!end) return;
  const sag = Math.max(2, 64 - tension * 0.55);
  const ctrlX = (tip.x + end.x) / 2;
  const ctrlY = Math.max(tip.y, end.y) + sag;
  const hot = tension > 86;
  ctx.strokeStyle = hot ? 'rgba(255,110,80,0.95)' : tension > 55 ? 'rgba(255,230,170,0.9)' : 'rgba(240,244,248,0.75)';
  ctx.lineWidth = hot ? 2.6 : 1.8;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(ctrlX, ctrlY, end.x, end.y);
  ctx.stroke();
  if (g.mode === 'idle' || g.mode === 'charging' || g.mode === 'title') {
    drawBobber(ctx, end.x, end.y + 6, 0);
  }
  return end;
}

function drawCastPreview() {
  if (g.mode !== 'charging') return;
  const rod = gearTier(g, 'rod');
  const landX = Math.min(1175, 435 + (g.power / 100) * 685 * rod.cast);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 1; i <= 14; i++) {
    const u = i / 15;
    const x = 398 + (landX - 398) * u;
    const peak = 150 + (landX - 398) * 0.24;
    const y = 232 + (SURF - 232) * u - Math.sin(u * Math.PI) * peak;
    ctx.globalAlpha = 0.25 + u * 0.6;
    ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const pulse = 1 + Math.sin(g.t * 7) * 0.12;
  ctx.strokeStyle = 'rgba(255,214,120,0.95)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(landX, SURF + 3, 34 * pulse, 8 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,214,120,0.25)';
  ctx.beginPath(); ctx.ellipse(landX, SURF + 3, 34 * pulse, 8 * pulse, 0, 0, Math.PI * 2); ctx.fill();
}

function drawBiteMarker() {
  if (g.mode !== 'bite') return;
  const x = g.castX, y = SURF - 64 + Math.sin(g.t * 16) * 5;
  ctx.fillStyle = '#d8442e';
  ctx.beginPath(); ctx.arc(x, y, 21, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff0e0'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '850 30px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('!', x, y + 2);
}

function render() {
  g.buttons = [];
  const light = lightAt(g.minutes);
  ctx.save();
  if (g.shake > 0.01) {
    ctx.translate((Math.random() - 0.5) * g.shake * 13, (Math.random() - 0.5) * g.shake * 9);
  }
  const { sunX } = drawSky(ctx, light, g.minutes, g.t);
  drawWater(ctx, light, g.t, sunX, spotOf(g).id);

  for (const fish of g.ambient) {
    drawFish(ctx, fish.species, fish.x, fish.y + Math.sin(g.t * 1.4 + fish.wag) * 4, fish.len, fish.wag, fish.dir, 0.42);
  }
  if (g.visitor && (g.mode === 'waiting' || g.mode === 'bite')) {
    const v = g.visitor;
    drawFish(ctx, v.species, v.x, v.y, 122, v.wag, v.dir, 0.92);
  }
  if (g.fight && g.mode === 'fight') {
    const f = g.fight;
    // A soft shadow under the fish sells its weight near the surface.
    if (f.y < SURF + 90) {
      ctx.fillStyle = 'rgba(10,20,30,0.3)';
      ctx.beginPath(); ctx.ellipse(f.x, SURF + 14, f.len * 0.42, 8, 0, 0, Math.PI * 2); ctx.fill();
    }
    drawFish(ctx, f.species, f.x, f.y, f.len, f.wag, f.dir);
  }

  drawSpotDressing(ctx, spotOf(g).id, g.t, light);
  drawHomePier(ctx, g.t, light, g.gear.lantern);
  const tip = drawAngler(ctx, g.t, {
    bend: g.rodBend, lean: g.lean, reelSpin: g.reelSpin, lanternTier: g.gear.lantern,
  });
  drawCastPreview();
  drawLine(tip);
  if (g.mode === 'casting') drawBobber(ctx, g.bobber.x, g.bobber.y, 0);
  if (g.mode === 'waiting' || g.mode === 'bite') {
    drawBobber(ctx, g.castX, SURF + Math.sin(g.t * 2.4) * 1.8, g.bobber.dip || 0);
  }
  drawBiteMarker();

  for (const r of g.ripples) drawRipple(ctx, r.x, r.y, r.age, r.strength);
  ctx.fillStyle = 'rgba(240,250,255,0.9)';
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawTopBar(g, ctx);
  drawMessage(g, ctx);
  drawPowerMeter(g, ctx);
  drawFightMeters(g, ctx);
  drawCatchCard(g, ctx);
  drawShop(g, ctx);
  drawLog(g, ctx);
  drawPrompt(g, ctx);
  drawDayChip(g, ctx);
  spotBlurb(g, ctx);
  drawFloaters(g, ctx);
  drawTitle(g, ctx);
  drawSummary(g, ctx);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
