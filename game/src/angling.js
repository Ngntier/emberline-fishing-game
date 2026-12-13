// angling.js — the fishing itself: charging and releasing the cast, the
// wait and the nibble and the bite, and the fight, where the fish runs,
// rests and leaps and you must read it rather than mash. Tension is the
// whole game: reel into a run and the line strains toward snapping; give
// too much slack and the hook works loose.

import { VIEW, ZONES } from './lake-data.js';
import { gearTier, pickSpecies, recordCatch, rollFish, say, splash, floater, phaseOf } from './game-state.js';
import { sfx } from './sound.js';

const SURF = VIEW.surface;
export const ROD_TIP = { x: 398, y: 232 };
const LAND_X = 372; // where a landed fish arrives, beside the pier

export function zoneForX(x) {
  return x < 650 ? 0 : x < 920 ? 1 : 2;
}

export function beginCharge(g) {
  if (g.mode !== 'idle' || g.panel) return;
  g.mode = 'charging';
  g.power = 0;
  g.powerDir = 1;
}

export function releaseCast(g) {
  if (g.mode !== 'charging') return;
  const rod = gearTier(g, 'rod');
  g.castX = Math.min(1175, 435 + (g.power / 100) * 685 * rod.cast);
  g.zoneIdx = zoneForX(g.castX);
  g.mode = 'casting';
  g.bobber = { x: ROD_TIP.x, y: ROD_TIP.y, t: 0, fromX: ROD_TIP.x, fromY: ROD_TIP.y, dip: 0, dur: 0.62 + g.power * 0.004 };
  g.minutes += 3;
  sfx.cast();
}

function landBobber(g) {
  g.mode = 'waiting';
  g.bobber.x = g.castX;
  g.bobber.y = SURF;
  splash(g, g.castX, SURF, 14, 0.7);
  sfx.plop();
  const phase = phaseOf(g);
  const lure = gearTier(g, 'lure');
  const wait = (3.2 + g.rng() * 4.2) / (phase.biteMul * lure.bite);
  g.waitT = wait;
  // A few false nibbles on the way to the real bite.
  g.nibbleAt = [];
  const nibbles = Math.floor(g.rng() * 3.4);
  for (let i = 0; i < nibbles; i++) g.nibbleAt.push(wait * (0.3 + g.rng() * 0.55));
  g.nibbleAt.sort((a, b) => a - b);
  g.nibbleDip = 0;
  // The visitor is chosen now, so its shadow can circle the bobber.
  const sp = pickSpecies(g);
  g.visitor = {
    species: sp, x: g.castX + (g.rng() > 0.5 ? 190 : -190),
    y: SURF + 78 + g.rng() * 90, wag: g.rng() * 9, dir: 1, shy: 0,
  };
  say(g, `Bobber down in ${ZONES[g.zoneIdx].name}.`, 'Wait for the real bite — nibbles are lies.', 2.2);
}

// The strike: right on the bite hooks the fish; on a nibble it scares it;
// with nothing happening it simply reels the cast back in.
export function strike(g) {
  if (g.mode === 'bite') {
    const fish = rollFish(g, g.visitor.species);
    const dist = Math.max(0.3, Math.min(1, (g.castX - LAND_X) / 780));
    g.fight = {
      ...fish, dist, tension: 46, strain: 0, slack: 0,
      state: 'calm', stateT: 1.4 + g.rng() * 1.2,
      x: g.castX, y: SURF + 70, dir: -1, wag: 0, jumpT: -1, jumpCd: 2.5,
      len: 74 + fish.cm * 1.55,
    };
    g.visitor = null;
    g.mode = 'fight';
    g.shake = Math.max(g.shake, 0.25);
    splash(g, g.castX, SURF, 26, 1);
    sfx.hook(); sfx.splash();
    say(g, `Hooked! A ${fish.species.name}!`, 'Hold to reel. Ease off when it runs.', 2.4);
  } else if (g.mode === 'waiting') {
    if (g.nibbleDip > 0.35) {
      splash(g, g.castX, SURF, 18, 0.8);
      sfx.splash();
      say(g, 'Too soon — that was only a nibble.', 'The fish bolts. Cast again.', 2.4);
    } else {
      say(g, 'Reeled in.', 'Pick a new spot or a longer cast.', 1.6);
    }
    g.visitor = null;
    g.mode = 'idle';
  }
}

function loseFish(g, how) {
  const name = g.fight.species.name;
  if (how === 'snap') {
    sfx.snap(); sfx.splash(true);
    g.shake = 0.6;
    say(g, `The line snaps! The ${name} is gone.`, 'Ease off during its runs — or buy stronger line.', 3);
  } else {
    sfx.slip(); sfx.splash();
    say(g, `The hook slips free. The ${name} drifts away.`, 'Keep some tension on — slack loses fish.', 3);
  }
  splash(g, g.fight.x, SURF, 30, 1.1);
  g.fight = null;
  g.mode = 'idle';
  g.minutes += 4;
}

function landFish(g) {
  const f = g.fight;
  const entry = recordCatch(g, f);
  g.card = { ...f, entry, t: 0 };
  g.fight = null;
  g.mode = 'caught';
  g.minutes += 5;
  splash(g, LAND_X + 26, SURF, 44, 1.35);
  g.shake = Math.max(g.shake, 0.35);
  sfx.splash(true);
  sfx.catchJingle(f.species.rare);
  floater(g, LAND_X + 60, SURF - 120, `+${f.value} coins`);
  if (f.trophy) say(g, 'A trophy! The lake outdid itself.', '', 2.6);
}

const FIGHT_TELLS = {
  windup: 'It turns — a run is coming…',
  run: 'RUN! Ease off the reel!',
  rest: 'It rests — reel now, reel hard!',
  jump: 'It leaps! Let the line breathe!',
};

function nextFightState(g, f) {
  const temper = f.species.fight.temper;
  const r = g.rng();
  if (f.state === 'calm') {
    if (r < 0.34 + temper * 0.4) { f.state = 'windup'; f.stateT = 0.55; }
    else if (r < 0.62) { f.state = 'rest'; f.stateT = 1.5 + g.rng() * 1.1; }
    else { f.state = 'calm'; f.stateT = 1.3 + g.rng() * 1.6; }
  } else if (f.state === 'windup') {
    f.state = 'run'; f.stateT = 1.05 + g.rng() * 1.05 * temper;
    sfx.splash();
    splash(g, f.x, SURF, 16, 0.9);
  } else if (f.state === 'run') {
    if (r < 0.55) { f.state = 'rest'; f.stateT = 1.6 + g.rng() * 1.2; }
    else { f.state = 'calm'; f.stateT = 1.2 + g.rng() * 1.4; }
  } else {
    f.state = r < 0.4 + temper * 0.3 ? 'windup' : 'calm';
    f.stateT = f.state === 'windup' ? 0.55 : 1.4 + g.rng() * 1.5;
  }
  if (FIGHT_TELLS[f.state] && !g.frozen) {
    g.fightTell = { text: FIGHT_TELLS[f.state], t: 1.15, state: f.state };
  }
}

export function updateFight(g, dt, reeling) {
  const f = g.fight;
  if (!f) return;
  const fight = f.species.fight;
  const rod = gearTier(g, 'rod');
  const line = gearTier(g, 'line');

  f.stateT -= dt;
  if (f.stateT <= 0) nextFightState(g, f);
  f.jumpCd -= dt;

  // A leap, when the fish is close and feeling theatrical.
  if (f.jumpT < 0 && f.dist < 0.52 && f.jumpCd <= 0 && g.rng() < fight.leap * dt * 0.55) {
    f.jumpT = 0;
    f.jumpCd = 3.2 + g.rng() * 2.4;
    sfx.jump();
    splash(g, f.x, SURF, 22, 1);
    g.fightTell = { text: FIGHT_TELLS.jump, t: 1.15, state: 'jump' };
  }
  const jumping = f.jumpT >= 0;
  if (jumping) {
    f.jumpT += dt / 0.85;
    if (f.jumpT >= 1) {
      f.jumpT = -1;
      splash(g, f.x, SURF, 30, 1.15);
      sfx.splash(true);
      f.tension = Math.max(16, f.tension - 26);
    }
  }

  // Distance: reeling gains line, a run takes it back.
  const reelRate = 0.062 * rod.reel * (1.25 - fight.strength * 0.32);
  if (reeling && !jumping) {
    const gain = f.state === 'rest' ? reelRate * 1.65
      : f.state === 'run' ? reelRate * 0.14
      : f.state === 'windup' ? reelRate * 0.55
      : reelRate;
    f.dist -= gain * dt;
    g.reelSpin += dt * 14;
    if (g.rng() < dt * 9) sfx.reelClick();
  }
  if (f.state === 'run' && !jumping) {
    f.dist += (reeling ? 0.006 : 0.05 * fight.strength) * dt;
  }
  f.dist = Math.max(0, Math.min(1.04, f.dist));

  // Tension chases a target set by the fish's mood and your hand.
  let target;
  if (jumping) target = reeling ? 104 : 34;
  else if (f.state === 'run') target = reeling ? 116 : 58 + fight.strength * 10;
  else if (f.state === 'windup') target = reeling ? 82 : 40;
  else if (f.state === 'rest') target = reeling ? 42 : 12;
  else target = reeling ? 52 + fight.strength * 17 : 17;
  const chase = target > f.tension ? 95 : 130;
  f.tension += Math.max(-chase * dt, Math.min(chase * dt, target - f.tension));
  f.tension = Math.max(0, Math.min(120, f.tension));

  // Strain builds in the red and heals in the green; slack loosens the hook.
  if (f.tension > 86) f.strain += ((f.tension - 86) / 26) * dt / line.strain;
  else if (f.tension < 68) f.strain = Math.max(0, f.strain - dt * 0.22);
  if (f.tension < 15 && !jumping) f.slack += dt;
  else f.slack = Math.max(0, f.slack - dt * 2.4);

  if (f.strain >= 1) return loseFish(g, 'snap');
  if (f.slack > 2.3) return loseFish(g, 'slip');
  if (f.dist <= 0.028) return landFish(g);

  // Where the fish is: nearer the pier as you win, deeper when it runs,
  // at the surface when it rests, in the air when it leaps.
  const targetX = LAND_X + f.dist * 780;
  const depthY = f.state === 'run' ? SURF + 168
    : f.state === 'rest' ? SURF + 52
    : f.state === 'windup' ? SURF + 96
    : SURF + 108;
  f.x += (targetX - f.x) * Math.min(1, dt * 3.2);
  if (jumping) {
    const u = Math.min(1, f.jumpT);
    f.y = SURF + 30 - Math.sin(u * Math.PI) * 148;
    f.dir = -1;
  } else {
    f.y += (depthY + Math.sin(g.t * 2.1) * 7 - f.y) * Math.min(1, dt * 2.6);
    f.dir = (f.state === 'run' || f.state === 'windup') ? 1 : -1;
  }
  const wagSpeed = f.state === 'run' ? 17 : f.state === 'windup' ? 13 : f.state === 'rest' ? 4.5 : 8.5;
  f.wag += dt * wagSpeed;
  if (f.y < SURF + 46 && g.rng() < dt * 3.2) splash(g, f.x, SURF, 5, 0.55);
}

export function updateAngling(g, dt, reeling) {
  if (g.mode === 'charging') {
    g.power += g.powerDir * dt * 82;
    if (g.power >= 100) { g.power = 100; g.powerDir = -1; }
    if (g.power <= 0) { g.power = 0; g.powerDir = 1; }
  } else if (g.mode === 'casting') {
    const b = g.bobber;
    b.t += dt / b.dur;
    const u = Math.min(1, b.t);
    b.x = b.fromX + (g.castX - b.fromX) * u;
    const peak = 150 + (g.castX - b.fromX) * 0.24;
    b.y = b.fromY + (SURF - b.fromY) * u - Math.sin(u * Math.PI) * peak;
    if (b.t >= 1) landBobber(g);
  } else if (g.mode === 'waiting') {
    const v = g.visitor;
    g.waitT -= dt;
    // The visitor circles in toward the bobber, bold or shy by species.
    if (v) {
      const orbit = Math.max(46, Math.abs(v.x - g.castX) - dt * 46);
      const side = Math.sin(g.t * 0.55) > 0 ? 1 : -1;
      const tx = g.castX + side * orbit * 0.7;
      v.dir = tx > v.x ? 1 : -1;
      v.x += (tx - v.x) * Math.min(1, dt * 1.5);
      v.y += ((SURF + 62 + Math.sin(g.t * 1.3) * 16) - v.y) * Math.min(1, dt * 1.6);
      v.wag += dt * 7;
    }
    if (g.nibbleAt.length && g.waitT <= g.nibbleAt[g.nibbleAt.length - 1]) {
      g.nibbleAt.pop();
      g.nibbleDip = 1;
      sfx.nibble();
      splash(g, g.castX, SURF, 4, 0.4);
    }
    g.nibbleDip = Math.max(0, g.nibbleDip - dt * 2.6);
    g.bobber.dip = Math.sin(Math.min(1, g.nibbleDip) * Math.PI) * 7;
    if (g.waitT <= 0) {
      g.mode = 'bite';
      g.biteT = gearTier(g, 'rod').hookWindow;
      g.bobber.dip = 17;
      splash(g, g.castX, SURF, 24, 1);
      g.shake = Math.max(g.shake, 0.18);
      sfx.bite();
    }
  } else if (g.mode === 'bite') {
    g.biteT -= dt;
    g.bobber.dip = 15 + Math.sin(g.t * 26) * 3;
    if (g.visitor) {
      g.visitor.x += (g.castX - g.visitor.x) * Math.min(1, dt * 5);
      g.visitor.y += (SURF + 44 - g.visitor.y) * Math.min(1, dt * 5);
      g.visitor.wag += dt * 15;
    }
    if (g.biteT <= 0) {
      say(g, 'It spat the hook and left.', 'Strike the moment the bobber plunges.', 2.4);
      splash(g, g.castX, SURF, 16, 0.8);
      sfx.splash();
      g.visitor = null;
      g.mode = 'idle';
      g.minutes += 3;
    }
  } else if (g.mode === 'fight') {
    updateFight(g, dt, reeling);
  } else if (g.mode === 'caught') {
    if (g.card) g.card.t += dt;
  }
  if (g.fightTell) {
    g.fightTell.t -= dt;
    if (g.fightTell.t <= 0) g.fightTell = null;
  }
}
