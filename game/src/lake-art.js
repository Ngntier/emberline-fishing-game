// lake-art.js — everything painted on the canvas: the day's light, sky and
// hills, the cutaway water with its bed and reeds, the pier and the angler,
// and each species drawn from its own colours and markings. Pure drawing:
// functions take the context and plain numbers, and keep no state.

import { VIEW, phaseBlend } from './lake-data.js';

const { w: W, h: H, surface: SURF } = VIEW;

export function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
export function withAlpha(hex, alpha) {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

// The blended light for a moment of the day.
export function lightAt(minutes) {
  const [a, b, t] = phaseBlend(minutes);
  return {
    sky: a.sky.map((c, i) => mix(c, b.sky[i], t)),
    sun: mix(a.sun, b.sun, t),
    sunY: a.sunY + (b.sunY - a.sunY) * t,
    water: a.water.map((c, i) => mix(c, b.water[i], t)),
    hill: mix(a.hill, b.hill, t),
    hillFar: mix(a.hillFar, b.hillFar, t),
    glow: a.glow + (b.glow - a.glow) * t,
    phase: t > 0.5 ? b : a,
  };
}

function ridge(ctx, baseY, amp, seed, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, SURF + 2);
  for (let x = 0; x <= W; x += 16) {
    const y = baseY
      - Math.abs(Math.sin(x * 0.004 + seed)) * amp
      - Math.sin(x * 0.013 + seed * 2) * amp * 0.28;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, SURF + 2);
  ctx.closePath();
  ctx.fill();
}

function pine(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - 1.5 * s, y - 6 * s, 3 * s, 6 * s);
  for (let i = 0; i < 3; i++) {
    const wHalf = (11 - i * 3) * s, top = y - (10 + i * 8) * s;
    ctx.beginPath();
    ctx.moveTo(x - wHalf, top + 9 * s);
    ctx.lineTo(x, top);
    ctx.lineTo(x + wHalf, top + 9 * s);
    ctx.closePath();
    ctx.fill();
  }
}

// Deterministic scatter so the shoreline never shimmers between frames.
function seeded(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

export function drawSky(ctx, light, minutes, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, SURF);
  grad.addColorStop(0, light.sky[0]);
  grad.addColorStop(0.62, light.sky[1]);
  grad.addColorStop(1, light.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, SURF + 2);

  // Stars fade in as the glow of dusk deepens.
  if (light.glow > 0.45) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 70; i++) {
      const x = seeded(i) * W, y = seeded(i + 90) * 240;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + i));
      ctx.globalAlpha = (light.glow - 0.45) * 1.6 * tw;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // The sun rides its arc; its reflection is drawn by the water.
  const dayT = Math.min(1, Math.max(0, (minutes - 360) / 840));
  const sunX = 140 + dayT * (W - 280);
  const sunY = 46 + light.sunY * (SURF - 110);
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  halo.addColorStop(0, withAlpha('#ffffff', 0.5));
  halo.addColorStop(0.25, light.sun);
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(sunX, sunY, 150, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = light.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 22, 0, Math.PI * 2); ctx.fill();

  // Slow clouds, tinted by the hour.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 6; i++) {
    const cx = ((seeded(i + 40) * 1400 + t * (4 + i)) % 1500) - 110;
    const cy = 52 + seeded(i + 60) * 130;
    const s = 0.7 + seeded(i + 80) * 0.9;
    ctx.globalAlpha = 0.34 - light.glow * 0.14;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -12, 24]]) {
      ctx.beginPath(); ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Birds cross in the morning and come home at dusk.
  if (minutes < 620 || minutes > 1060) {
    ctx.strokeStyle = 'rgba(30,36,54,0.75)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = ((t * 26 + i * 64) % 1500) - 110;
      const by = 96 + i * 17 + Math.sin(t * 2 + i * 2) * 5;
      const flap = Math.sin(t * 9 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by - flap);
      ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
      ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
      ctx.stroke();
    }
  }

  ridge(ctx, SURF - 58, 74, 1.7, light.hillFar);
  ridge(ctx, SURF - 16, 46, 4.2, light.hill);
  for (let i = 0; i < 26; i++) {
    const x = 30 + seeded(i + 200) * (W - 60);
    const y = SURF - 20 - Math.abs(Math.sin(x * 0.004 + 4.2)) * 40 + seeded(i + 260) * 14;
    pine(ctx, x, y + 16, 0.75 + seeded(i + 300) * 0.8, light.hill);
  }
  return { sunX, sunY };
}

export function drawWater(ctx, light, t, sunX, spotId) {
  const grad = ctx.createLinearGradient(0, SURF, 0, H);
  grad.addColorStop(0, light.water[0]);
  grad.addColorStop(1, light.water[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, SURF, W, H - SURF);

  // God-rays slanting down from the sun side.
  ctx.save();
  ctx.beginPath(); ctx.rect(0, SURF, W, H - SURF); ctx.clip();
  ctx.globalAlpha = 0.1 + light.glow * 0.08;
  ctx.fillStyle = '#fff6d8';
  for (let i = 0; i < 7; i++) {
    const x = sunX - 320 + i * 105 + Math.sin(t * 0.35 + i) * 14;
    ctx.beginPath();
    ctx.moveTo(x, SURF);
    ctx.lineTo(x + 42, SURF);
    ctx.lineTo(x + 130, H);
    ctx.lineTo(x + 60, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Drifting motes and rising bubbles give the water body.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 46; i++) {
    const x = (seeded(i + 500) * W + Math.sin(t * 0.4 + i) * 9 + W) % W;
    const y = SURF + 16 + seeded(i + 560) * (H - SURF - 60);
    ctx.globalAlpha = 0.1 + seeded(i + 620) * 0.22;
    ctx.beginPath(); ctx.arc(x, y, 1.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 16; i++) {
    const x = 340 + seeded(i + 700) * 880;
    const y = H - 26 - ((t * (9 + seeded(i + 760) * 12) + seeded(i + 820) * 280) % 280);
    ctx.beginPath(); ctx.arc(x, y, 1.8 + seeded(i + 880) * 2.2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();

  drawBed(ctx, light, spotId);
  drawSurface(ctx, light, t, sunX);
}

function drawBed(ctx, light, spotId) {
  const bedY = spotId === 'channel' ? 694 : spotId === 'pier' ? 678 : 660;
  ctx.fillStyle = mix('#4a4234', light.water[1], 0.45);
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 32) {
    const slope = spotId === 'reeds' ? -x * 0.012 : spotId === 'channel' ? x * 0.008 : 0;
    ctx.lineTo(x, bedY + slope + Math.sin(x * 0.02) * 5 + seeded(x) * 4);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  // Stones and a sunken log.
  ctx.fillStyle = mix('#5e5a52', light.water[1], 0.35);
  for (let i = 0; i < 22; i++) {
    const x = 300 + seeded(i + 900) * 940;
    const y = bedY + 8 + seeded(i + 960) * 26;
    ctx.beginPath(); ctx.ellipse(x, y, 8 + seeded(i + 990) * 16, 5 + seeded(i + 1010) * 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (spotId !== 'reeds') {
    ctx.save();
    ctx.translate(1010, bedY + 6); ctx.rotate(-0.05);
    ctx.fillStyle = mix('#5a4632', light.water[1], 0.4);
    ctx.fillRect(-95, -11, 190, 22);
    ctx.fillStyle = mix('#7d6244', light.water[1], 0.4);
    ctx.beginPath(); ctx.ellipse(-95, 0, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawSurface(ctx, light, t, sunX) {
  // The bright skin of the lake, with the sun's glitter path on it.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 14) {
    const y = SURF + Math.sin(x * 0.045 + t * 2.2) * 1.7 + Math.sin(x * 0.011 - t * 1.1) * 1.3;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.lineCap = 'round';
  for (let i = 0; i < 42; i++) {
    const spread = 26 + seeded(i + 1100) * 150;
    const x = sunX + (seeded(i + 1160) - 0.5) * spread * 2.4 + Math.sin(t * 1.6 + i * 2.4) * 7;
    const y = SURF + 5 + seeded(i + 1220) * 42;
    const len = 7 + seeded(i + 1280) * 22 * (1 - (y - SURF) / 60);
    ctx.strokeStyle = `rgba(255,244,200,${0.22 + seeded(i + 1340) * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - len / 2, y); ctx.lineTo(x + len / 2, y); ctx.stroke();
  }
  // Lazy wavelets everywhere else.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  for (let i = 0; i < 26; i++) {
    const x = (seeded(i + 1400) * W + t * 12) % W;
    const y = SURF + 14 + seeded(i + 1460) * 120;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26 + seeded(i + 1520) * 30, y); ctx.stroke();
  }
}

// Reeds and lilies for the shallows; posts for the pier; a buoy for the channel.
export function drawSpotDressing(ctx, spotId, t, light) {
  if (spotId === 'reeds') {
    for (let i = 0; i < 34; i++) {
      const x = 330 + seeded(i + 1600) * 920;
      const tall = 66 + seeded(i + 1660) * 92;
      const sway = Math.sin(t * 1.1 + i * 1.3) * 5;
      ctx.strokeStyle = mix('#4a7d4e', light.hill, 0.35);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, SURF + 66);
      ctx.quadraticCurveTo(x + sway * 0.4, SURF - tall * 0.4, x + sway, SURF - tall);
      ctx.stroke();
      if (seeded(i + 1720) > 0.55) {
        ctx.fillStyle = '#6a4a2e';
        ctx.beginPath(); ctx.ellipse(x + sway, SURF - tall - 9, 4, 13, sway * 0.02, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = 420 + seeded(i + 1780) * 780;
      const y = SURF + 4 + Math.sin(t * 1.6 + i * 2) * 1.6;
      ctx.fillStyle = mix('#4e8a52', light.hill, 0.25);
      ctx.beginPath(); ctx.ellipse(x, y, 25, 6, 0, 0.25, Math.PI * 2 - 0.25); ctx.fill();
      if (i % 3 === 0) {
        ctx.fillStyle = '#f2b8c8';
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 6, y - 5 + Math.sin(a) * 3, 5, 3.4, a, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#f7d774';
        ctx.beginPath(); ctx.arc(x, y - 5, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (spotId === 'pier') {
    for (const px of [392, 560, 742, 940, 1130]) {
      ctx.fillStyle = mix('#5a4632', light.hill, 0.3);
      ctx.fillRect(px, SURF - 4, 13, 210);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(px + 9, SURF - 4, 4, 210);
    }
    // A moored rowboat, bobbing at the far post.
    const bx = 1028, by = SURF + Math.sin(t * 1.3) * 3;
    ctx.fillStyle = '#8a4a3d';
    ctx.beginPath();
    ctx.moveTo(bx - 74, by - 8); ctx.lineTo(bx + 78, by - 8);
    ctx.lineTo(bx + 52, by + 22); ctx.lineTo(bx - 48, by + 22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a35a48'; ctx.fillRect(bx - 78, by - 15, 160, 9);
    ctx.fillStyle = '#6a3a2e'; ctx.fillRect(bx - 40, by - 6, 80, 6);
    ctx.strokeStyle = 'rgba(40,30,20,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx - 70, by - 12); ctx.quadraticCurveTo(960, SURF - 26, 946, SURF - 4); ctx.stroke();
  } else {
    // Channel marker buoy, lantern lit.
    const bx = 1096, by = SURF + Math.sin(t * 1.5) * 4;
    ctx.fillStyle = '#c4503d';
    ctx.beginPath();
    ctx.moveTo(bx - 22, by + 14); ctx.lineTo(bx + 22, by + 14); ctx.lineTo(bx + 12, by - 16); ctx.lineTo(bx - 12, by - 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2ead8'; ctx.fillRect(bx - 17, by - 2, 34, 8);
    ctx.fillStyle = '#3d3a34'; ctx.fillRect(bx - 2, by - 44, 4, 30);
    const lamp = ctx.createRadialGradient(bx, by - 50, 1, bx, by - 50, 34);
    lamp.addColorStop(0, 'rgba(255,214,120,0.95)');
    lamp.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = lamp;
    ctx.beginPath(); ctx.arc(bx, by - 50, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd678';
    ctx.beginPath(); ctx.arc(bx, by - 50, 5.5, 0, Math.PI * 2); ctx.fill();
  }
}

// The home pier the angler stands on, with bucket, crate and lantern post.
export function drawHomePier(ctx, t, light, lanternTier) {
  const deckY = SURF - 26;
  ctx.fillStyle = mix('#6a5138', light.hill, 0.22);
  ctx.fillRect(0, deckY, 318, 13);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let x = 8; x < 318; x += 34) ctx.fillRect(x, deckY, 3, 13);
  ctx.fillStyle = mix('#54402c', light.hill, 0.3);
  for (const px of [26, 150, 282]) ctx.fillRect(px, deckY + 10, 15, 190);
  // Bucket with yesterday's optimism in it.
  ctx.fillStyle = '#7d8894';
  ctx.beginPath();
  ctx.moveTo(96, deckY - 30); ctx.lineTo(134, deckY - 30); ctx.lineTo(129, deckY); ctx.lineTo(101, deckY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9aa6b2'; ctx.fillRect(94, deckY - 34, 42, 6);
  ctx.strokeStyle = 'rgba(200,230,240,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(115, deckY - 30, 15, 3.4, 0, 0, Math.PI * 2); ctx.stroke();
  // Crate and coiled rope.
  ctx.fillStyle = mix('#8a6a44', light.hill, 0.2);
  ctx.fillRect(238, deckY - 34, 46, 34);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
  ctx.strokeRect(240, deckY - 32, 42, 30);
  ctx.beginPath(); ctx.moveTo(240, deckY - 32); ctx.lineTo(282, deckY - 2); ctx.stroke();
  ctx.strokeStyle = '#c8b088'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(206, deckY - 3, 20, 5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(206, deckY - 7, 14, 4, 0, 0, Math.PI * 2); ctx.stroke();
  // Lantern post: lit once you own one, brighter as the light fails.
  ctx.fillStyle = mix('#4a3a2a', light.hill, 0.3);
  ctx.fillRect(44, deckY - 128, 7, 128);
  ctx.fillRect(44, deckY - 128, 34, 6);
  const lx = 72, ly = deckY - 108 + Math.sin(t * 1.7) * 1.6;
  if (lanternTier > 0) {
    const glowR = (lanternTier === 2 ? 120 : 80) * (0.35 + light.glow);
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, glowR);
    glow.addColorStop(0, 'rgba(255,206,110,0.75)');
    glow.addColorStop(1, 'rgba(255,206,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, glowR, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#2e2a24'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(lx, deckY - 122); ctx.lineTo(lx, ly - 13); ctx.stroke();
  ctx.fillStyle = '#33302a';
  ctx.fillRect(lx - 10, ly - 14, 20, 5);
  ctx.fillRect(lx - 10, ly + 11, 20, 5);
  ctx.fillStyle = lanternTier > 0 ? '#ffd678' : 'rgba(180,190,200,0.5)';
  ctx.fillRect(lx - 7, ly - 9, 14, 20);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(lx - 4, ly - 6, 3, 14);
}

// The angler: hat, coat, arms on the rod. `bend` curves the rod under load,
// `lean` rocks the body, `reelSpin` turns the reel handle.
export function drawAngler(ctx, t, { bend = 0, lean = 0, reelSpin = 0, lanternTier = 0 } = {}) {
  const deckY = SURF - 26;
  const hipX = 168, hipY = deckY - 62;
  const shX = hipX + 10 + lean * 16, shY = hipY - 52;
  ctx.lineCap = 'round';
  // Legs and boots.
  ctx.strokeStyle = '#3d4a5e'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(hipX - 4, hipY); ctx.lineTo(hipX - 16, deckY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipX + 8, hipY); ctx.lineTo(hipX + 30, deckY - 4); ctx.stroke();
  ctx.fillStyle = '#2e2a24';
  ctx.fillRect(hipX - 30, deckY - 7, 24, 7);
  ctx.fillRect(hipX + 18, deckY - 7, 26, 7);
  // Coat.
  ctx.fillStyle = '#b85c38';
  ctx.beginPath();
  ctx.moveTo(hipX - 20, hipY + 16);
  ctx.quadraticCurveTo(shX - 22, shY + 8, shX - 8, shY - 8);
  ctx.lineTo(shX + 16, shY - 6);
  ctx.quadraticCurveTo(hipX + 26, hipY - 6, hipX + 22, hipY + 16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9a4a2c';
  ctx.fillRect(hipX - 20, hipY + 8, 44, 8);
  // Head and hat.
  const headX = shX + 6, headY = shY - 26;
  ctx.fillStyle = '#e8b088';
  ctx.beginPath(); ctx.arc(headX, headY, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5e4632';
  ctx.beginPath(); ctx.arc(headX + 3, headY + 7, 10, 0.15, Math.PI - 0.4); ctx.fill(); // beard
  ctx.fillStyle = '#d8a45c';
  ctx.beginPath(); ctx.ellipse(headX, headY - 11, 27, 6, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(headX - 1, headY - 16, 15, 10, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b85c38'; ctx.fillRect(headX - 16, headY - 15, 30, 5);
  ctx.fillStyle = '#2e2a24';
  ctx.beginPath(); ctx.arc(headX + 8, headY - 2, 2.2, 0, Math.PI * 2); ctx.fill();
  // Arms reaching to the rod grip.
  const gripX = shX + 44, gripY = shY + 26;
  ctx.strokeStyle = '#a34f30'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(shX + 8, shY + 6); ctx.quadraticCurveTo(shX + 30, shY + 26, gripX, gripY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shX + 2, shY + 14); ctx.quadraticCurveTo(shX + 22, shY + 40, gripX - 12, gripY + 12); ctx.stroke();
  ctx.fillStyle = '#e8b088';
  ctx.beginPath(); ctx.arc(gripX, gripY, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX - 12, gripY + 12, 6, 0, Math.PI * 2); ctx.fill();
  // The rod: a quadratic whose tip bows toward the fish under load.
  const baseX = gripX - 26, baseY = gripY + 22;
  const tipX = gripX + 168 - bend * 66;
  const tipY = gripY - 118 + bend * 88;
  const ctrlX = gripX + 96 - bend * 10;
  const ctrlY = gripY - 96 + bend * 26;
  ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(gripX + 16, gripY - 8); ctx.stroke();
  ctx.strokeStyle = lanternTier === 2 ? '#8a5a3d' : '#6a5138'; ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(gripX + 10, gripY - 4);
  ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
  ctx.stroke();
  // Guides along the blank.
  ctx.fillStyle = '#c8ccd2';
  for (const u of [0.3, 0.55, 0.8, 1]) {
    const px = (1 - u) * (1 - u) * (gripX + 10) + 2 * (1 - u) * u * ctrlX + u * u * tipX;
    const py = (1 - u) * (1 - u) * (gripY - 4) + 2 * (1 - u) * u * ctrlY + u * u * tipY;
    ctx.beginPath(); ctx.arc(px, py + 4, 3, 0, Math.PI * 2); ctx.fill();
  }
  // Reel with a spinning handle while you wind.
  const reelX = gripX + 2, reelY = gripY + 16;
  ctx.fillStyle = '#333a44';
  ctx.beginPath(); ctx.arc(reelX, reelY, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath(); ctx.arc(reelX, reelY, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c8ccd2'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(reelX, reelY);
  ctx.lineTo(reelX + Math.cos(reelSpin) * 15, reelY + Math.sin(reelSpin) * 15);
  ctx.stroke();
  ctx.fillStyle = '#b85c38';
  ctx.beginPath(); ctx.arc(reelX + Math.cos(reelSpin) * 16, reelY + Math.sin(reelSpin) * 16, 4, 0, Math.PI * 2); ctx.fill();
  return { tipX, tipY, gripX, gripY };
}

// One fish, drawn from its species' colours. `len` is nose-to-tail pixels,
// `wag` the tail-beat phase, `dir` +1 facing right. Patterns: bars, speckle,
// rainbow, stripe, beans, ember, koi, plain.
export function drawFish(ctx, sp, x, y, len, wag, dir = 1, alpha = 1) {
  const look = sp.look;
  const deep = len * look.deep * 0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const tailSway = Math.sin(wag) * len * 0.09;
  const bodySway = Math.sin(wag - 0.7) * len * 0.03;

  // Tail fin, forked, sweeping with the beat.
  ctx.fillStyle = look.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.38, 0);
  ctx.quadraticCurveTo(-len * 0.56, -deep * 0.9 + tailSway, -len * 0.62, -deep * 1.15 + tailSway);
  ctx.quadraticCurveTo(-len * 0.52, tailSway * 0.7, -len * 0.62, deep * 1.15 + tailSway);
  ctx.quadraticCurveTo(-len * 0.56, deep * 0.9 + tailSway, -len * 0.38, 0);
  ctx.closePath(); ctx.fill();

  // Body silhouette: blunt head or pike snout, eel ribbon if asked.
  const snout = look.snout ? len * 0.58 : len * 0.5;
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(snout, bodySway * 0.4);
    ctx.quadraticCurveTo(len * 0.28, -deep * 1.05, -len * 0.05, -deep * 0.92 + bodySway);
    ctx.quadraticCurveTo(-len * 0.34, -deep * 0.7 + bodySway, -len * 0.42, bodySway);
    ctx.quadraticCurveTo(-len * 0.34, deep * 0.7 + bodySway, -len * 0.05, deep * 0.92 + bodySway);
    ctx.quadraticCurveTo(len * 0.28, deep * 1.02, snout, bodySway * 0.4);
    ctx.closePath();
  };
  const grad = ctx.createLinearGradient(0, -deep, 0, deep);
  grad.addColorStop(0, look.body);
  grad.addColorStop(0.55, mix(look.body, look.belly, 0.45));
  grad.addColorStop(1, look.belly);
  bodyPath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Markings, clipped to the body.
  ctx.save();
  bodyPath(); ctx.clip();
  if (look.pattern === 'bars') {
    ctx.fillStyle = 'rgba(30,50,40,0.35)';
    for (let i = 0; i < 5; i++) ctx.fillRect(-len * 0.3 + i * len * 0.15, -deep, len * 0.06, deep * 2);
  } else if (look.pattern === 'stripe') {
    ctx.fillStyle = 'rgba(34,52,28,0.55)';
    ctx.beginPath();
    ctx.moveTo(-len * 0.44, bodySway);
    for (let i = 0; i <= 6; i++) ctx.lineTo(-len * 0.44 + i * len * 0.16, bodySway + Math.sin(i * 2.1) * deep * 0.22);
    ctx.lineTo(snout, deep * 0.34); ctx.lineTo(-len * 0.44, deep * 0.34);
    ctx.closePath(); ctx.fill();
  } else if (look.pattern === 'rainbow') {
    const band = ctx.createLinearGradient(-len * 0.4, 0, len * 0.4, 0);
    band.addColorStop(0, 'rgba(217,106,138,0)');
    band.addColorStop(0.5, 'rgba(217,106,138,0.75)');
    band.addColorStop(1, 'rgba(217,106,138,0.1)');
    ctx.fillStyle = band;
    ctx.fillRect(-len * 0.45, -deep * 0.28, len, deep * 0.56);
    ctx.fillStyle = 'rgba(40,44,40,0.6)';
    for (let i = 0; i < 26; i++) {
      const sx = -len * 0.4 + seeded(i * 3 + len) * len * 0.85;
      const sy = -deep * 0.8 + seeded(i * 7 + len) * deep * 1.5;
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.2, len * 0.016), 0, Math.PI * 2); ctx.fill();
    }
  } else if (look.pattern === 'speckle' || look.pattern === 'beans') {
    ctx.fillStyle = look.pattern === 'beans' ? 'rgba(232,236,200,0.75)' : 'rgba(52,72,60,0.55)';
    for (let i = 0; i < 30; i++) {
      const sx = -len * 0.42 + seeded(i * 5 + len * 2) * len * 0.88;
      const sy = -deep * 0.85 + seeded(i * 11 + len) * deep * 1.6;
      ctx.beginPath();
      ctx.ellipse(sx, sy, len * 0.028, len * 0.016, seeded(i) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (look.pattern === 'koi') {
    ctx.fillStyle = 'rgba(255,248,224,0.85)';
    for (const [fx, fy, fr] of [[0.24, -0.3, 0.16], [-0.08, 0.25, 0.2], [-0.3, -0.35, 0.13], [0.05, -0.55, 0.11]]) {
      ctx.beginPath(); ctx.ellipse(len * fx, deep * fy, len * fr, deep * fr * 1.7, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(196,74,42,0.8)';
    ctx.beginPath(); ctx.ellipse(len * 0.36, -deep * 0.15, len * 0.07, deep * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  } else if (look.pattern === 'ember') {
    ctx.strokeStyle = 'rgba(255,166,88,0.9)';
    ctx.lineWidth = Math.max(1.6, len * 0.02);
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const sx = -len * 0.44 + i * len * 0.094;
      const sy = bodySway + Math.sin(i * 1.6 + wag * 0.6) * deep * 0.3;
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,196,110,0.9)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(-len * 0.36 + i * len * 0.13, bodySway + Math.sin(i * 2.2) * deep * 0.42, Math.max(1.4, len * 0.018), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Gill curve and cheek patch.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = Math.max(1.4, len * 0.014);
  ctx.beginPath();
  ctx.arc(len * 0.3, bodySway * 0.4, deep * 0.78, -1.15, 1.15);
  ctx.stroke();
  ctx.fillStyle = withAlpha(look.cheek, 0.55);
  ctx.beginPath(); ctx.ellipse(len * 0.34, deep * 0.1, len * 0.07, deep * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Dorsal and pectoral fins.
  ctx.fillStyle = withAlpha(look.fin, 0.9);
  ctx.beginPath();
  ctx.moveTo(len * 0.16, -deep * 0.88);
  ctx.quadraticCurveTo(-len * 0.05, -deep * 1.5, -len * 0.3, -deep * 0.72 + bodySway);
  ctx.quadraticCurveTo(-len * 0.05, -deep * 0.95, len * 0.16, -deep * 0.88);
  ctx.closePath(); ctx.fill();
  const flap = Math.sin(wag * 1.6) * 0.35;
  ctx.save();
  ctx.translate(len * 0.2, deep * 0.42);
  ctx.rotate(0.7 + flap);
  ctx.beginPath(); ctx.ellipse(len * 0.09, 0, len * 0.1, deep * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Whiskers for catfish and koi.
  if (look.whiskers) {
    ctx.strokeStyle = 'rgba(40,38,34,0.8)';
    ctx.lineWidth = Math.max(1.3, len * 0.012);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(snout - len * 0.03, deep * 0.12 * s);
      ctx.quadraticCurveTo(snout + len * 0.1, deep * 0.3 * s, snout + len * 0.16, deep * 0.55 * s + Math.sin(wag + s) * 2);
      ctx.stroke();
    }
  }
  // Eye and mouth.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(len * 0.38, -deep * 0.24, Math.max(2.4, len * 0.035), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1c1e24';
  ctx.beginPath(); ctx.arc(len * 0.395, -deep * 0.24, Math.max(1.4, len * 0.02), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,26,22,0.65)';
  ctx.lineWidth = Math.max(1.3, len * 0.012);
  ctx.beginPath();
  ctx.arc(snout - len * 0.035, bodySway * 0.4 + deep * 0.06, len * 0.035, -0.7, 1.2);
  ctx.stroke();
  ctx.restore();
}

// The red-and-white bobber, riding the surface chop.
export function drawBobber(ctx, x, y, dip = 0) {
  ctx.save();
  ctx.translate(x, y + dip);
  ctx.fillStyle = '#f2ead8';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8442e';
  ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-1.6, -19, 3.2, 11);
  ctx.fillStyle = '#f7d774';
  ctx.beginPath(); ctx.arc(0, -20, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Expanding ripple rings where something touched the surface.
export function drawRipple(ctx, x, y, age, strength = 1) {
  for (let i = 0; i < 3; i++) {
    const r = 8 + age * 46 - i * 13;
    if (r <= 2) continue;
    ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.55 * strength - age * 0.4 - i * 0.12)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.24, 0, 0, Math.PI * 2); ctx.stroke();
  }
}
