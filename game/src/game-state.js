// game-state.js — one day's state and the rules of the purse: what a fish
// is worth, what the shop charges, how the log adds up, and how a new day
// begins with yesterday's gear still in the bag.

import { DAY_START, GEAR, GRADES, SPOTS, SPECIES, ZONES, phaseAt } from './lake-data.js';

// A small seeded generator so screenshot scenes and replays are stable;
// ordinary play seeds it from the clock.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function newGame(seed = Date.now() % 2147483647) {
  return {
    mode: 'title',           // title | idle | charging | casting | waiting | bite | fight | caught | summary
    minutes: DAY_START,
    day: 1,
    coins: 25,
    gear: { rod: 0, line: 0, lure: 0, lantern: 0 },
    spotIdx: 1,
    log: [],                 // today's catch, newest last
    totalCaught: 0,
    panel: null,             // null | 'shop' | 'log'
    power: 0, powerDir: 1,
    castX: 820, zoneIdx: 1,
    bobber: { x: 420, y: 300, t: 0, fromX: 420, fromY: 300, dip: 0 },
    waitT: 0, nibbleAt: [], nibbleDip: 0, biteT: 0,
    visitor: null,           // the fish circling the bobber
    fight: null,             // the fish on the line
    card: null,              // the catch card being shown
    message: null,           // { text, sub, t }
    particles: [], ripples: [], floaters: [],
    ambient: [],             // background fish just living their lives
    buttons: [],
    mouse: { x: 640, y: 360, down: false },
    keys: new Set(),
    reelSpin: 0, rodBend: 0, lean: 0, shake: 0,
    t: 0, frozen: false, hinted: {},
    rng: makeRng(seed),
  };
}

export const spotOf = (g) => SPOTS[g.spotIdx];
export const gearTier = (g, id) => GEAR.find((t) => t.id === id).tiers[g.gear[id]];
export const phaseOf = (g) => phaseAt(g.minutes);

export function say(g, text, sub = '', seconds = 2.6) {
  g.message = { text, sub, t: seconds };
}

// Who bites: the spot's crowd, the cast zone, the hour's appetite and the
// lure's shine all vote. Rare fish need the right water at the right time.
export function pickSpecies(g) {
  const spot = spotOf(g);
  const zone = ZONES[g.zoneIdx];
  const phase = phaseOf(g).id;
  const lure = gearTier(g, 'lure');
  let total = 0;
  const weights = SPECIES.map((sp) => {
    let w = (spot.species[sp.id] || 0) * (zone.mul[sp.id] || 1) * (sp.hours[phase] || 0.5);
    if (sp.rare >= 2) w *= lure.rare;
    if (sp.rare === 3 && g.gear.lantern === 2) w *= 1.5;
    total += w;
    return w;
  });
  let roll = g.rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

// Size skews small with a long tail of trophies; weight follows the cube.
export function rollFish(g, sp) {
  const [lo, hi] = sp.cm;
  const skew = Math.pow(g.rng(), 1.45);
  const cm = Math.round(lo + (hi - lo) * skew);
  const kg = Math.max(0.08, 1.28e-5 * cm * cm * cm * (0.85 + g.rng() * 0.35));
  const phase = phaseOf(g).id;
  const duskMul = (phase === 'golden' || phase === 'dusk') ? gearTier(g, 'lantern').duskValue : 1;
  const trophy = skew > 0.86;
  const value = Math.max(3, Math.round(kg * sp.coinsPerKg * duskMul * (trophy ? 1.35 : 1)));
  return { species: sp, cm, kg, value, trophy, duskMul };
}

export function recordCatch(g, fish) {
  const entry = {
    id: fish.species.id, name: fish.species.name, cm: fish.cm,
    kg: fish.kg, value: fish.value, trophy: fish.trophy,
    phase: phaseOf(g).name, spot: spotOf(g).name,
  };
  g.log.push(entry);
  g.totalCaught += 1;
  g.coins += fish.value;
  return entry;
}

export const dayValue = (g) => g.log.reduce((sum, e) => sum + e.value, 0);
export const dayWeight = (g) => g.log.reduce((sum, e) => sum + e.kg, 0);
export function bestOfDay(g) {
  return g.log.reduce((best, e) => (!best || e.value > best.value ? e : best), null);
}
export function gradeFor(value) {
  return GRADES.find((gr) => value >= gr.min).title;
}

// Buying is one step up a track; returns a sentence for the message line.
export function buyGear(g, trackId) {
  const track = GEAR.find((t) => t.id === trackId);
  const next = track.tiers[g.gear[trackId] + 1];
  if (!next) return { ok: false, text: `Your ${track.name.toLowerCase()} is already the best on the lake.` };
  if (g.coins < next.price) return { ok: false, text: `${next.name} costs ${next.price} coins — you have ${g.coins}.` };
  g.coins -= next.price;
  g.gear[trackId] += 1;
  return { ok: true, text: `${next.name} is yours. ${next.blurb}` };
}

// Dawn again: coins, gear and spot carry over; the log starts fresh.
export function nextDay(g) {
  g.day += 1;
  g.minutes = DAY_START;
  g.log = [];
  g.mode = 'idle';
  g.panel = null;
  g.fight = null; g.visitor = null; g.card = null;
  say(g, `Day ${g.day} on Emberline`, 'The lake is awake. Cast when ready.', 3.2);
}

export function splash(g, x, y, count, power = 1) {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (g.rng() - 0.5) * 1.7;
    const sp = (60 + g.rng() * 190) * power;
    g.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.45 + g.rng() * 0.5, t: 0, r: 1.6 + g.rng() * 2.6,
    });
  }
  g.ripples.push({ x, y, age: 0, strength: Math.min(1.4, power) });
}

export function floater(g, x, y, text, color = '#ffd678') {
  g.floaters.push({ x, y, text, color, t: 0 });
}
