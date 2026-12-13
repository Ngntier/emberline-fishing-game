// lake-data.js — the lake itself as data: the day's phases and their light,
// the three fishing spots, every species that swims here, and the gear shop.
// Nothing in this file draws or decides; it only describes.

export const VIEW = { w: 1280, h: 720, surface: 408, bed: 700 };

// The day runs 06:00 to 20:00. Each phase carries the light the renderer
// blends between, plus how boldly fish feed (biteMul) in that light.
export const PHASES = [
  { id: 'dawn',   name: 'Dawn',        from: 360,  biteMul: 1.35,
    sky: ['#2e3a5c', '#7d6a8a', '#e8a37c'], sun: '#ffd9a0', sunY: 0.86,
    water: ['#3d5a73', '#22384c'], hill: '#3a4666', hillFar: '#55648a', glow: 0.55 },
  { id: 'morning', name: 'Morning',    from: 510,  biteMul: 1.1,
    sky: ['#5f93c4', '#a8c8e0', '#e8ecd8'], sun: '#fff3c8', sunY: 0.45,
    water: ['#4d84a0', '#274b63'], hill: '#4a6a58', hillFar: '#7d9a86', glow: 0.25 },
  { id: 'noon',   name: 'Midday',      from: 720,  biteMul: 0.8,
    sky: ['#4a8fd0', '#9fd0ee', '#eaf6f2'], sun: '#fffbe8', sunY: 0.14,
    water: ['#55a0b8', '#2a5d78'], hill: '#527a5e', hillFar: '#8aab90', glow: 0.12 },
  { id: 'afternoon', name: 'Afternoon', from: 930, biteMul: 1.0,
    sky: ['#5d8fc0', '#c4c4a0', '#f2d9a4'], sun: '#ffe9b0', sunY: 0.5,
    water: ['#4d8aa0', '#2a5268'], hill: '#4e7052', hillFar: '#82987e', glow: 0.3 },
  { id: 'golden', name: 'Golden hour', from: 1080, biteMul: 1.45,
    sky: ['#4a4a7d', '#c46a6a', '#ffb36b'], sun: '#ffb36b', sunY: 0.8,
    water: ['#7d6a7d', '#33355c'], hill: '#3d3a5c', hillFar: '#6a5a7d', glow: 0.8 },
  { id: 'dusk',   name: 'Dusk',        from: 1170, biteMul: 1.25,
    sky: ['#1c2440', '#4a3a5e', '#c46a5a'], sun: '#ff9a6b', sunY: 0.97,
    water: ['#3a4468', '#1c2438'], hill: '#232a44', hillFar: '#3a3f5e', glow: 1.0 },
];
export const DAY_START = 360;
export const DAY_END = 1200;

export function phaseAt(minutes) {
  let cur = PHASES[0];
  for (const p of PHASES) if (minutes >= p.from) cur = p;
  return cur;
}
export function phaseBlend(minutes) {
  // Returns [phaseA, phaseB, t] so the renderer can melt one light into the next.
  for (let i = 0; i < PHASES.length - 1; i++) {
    const a = PHASES[i], b = PHASES[i + 1];
    if (minutes >= a.from && minutes < b.from) {
      const span = b.from - a.from;
      const edge = Math.min(45, span * 0.4);
      const t = minutes > b.from - edge ? (minutes - (b.from - edge)) / edge : 0;
      return [a, b, t];
    }
  }
  return [PHASES[PHASES.length - 1], PHASES[PHASES.length - 1], 0];
}

// Three spots on the same lake. Depth, cover and the crowd of species differ,
// so where you stand matters as much as when.
export const SPOTS = [
  { id: 'reeds', name: 'Reed Shallows', depth: 'shallow', tint: '#7db86a',
    blurb: 'Warm, weedy, generous. Small fish, quick bites.',
    species: { bluegill: 5, crappie: 3, bass: 2, trout: 0.4, catfish: 0.6, pike: 0.5, koi: 0.15, eel: 0 } },
  { id: 'pier', name: 'Old Pier', depth: 'mid', tint: '#d8a45c',
    blurb: 'Posts, shade and dropped sandwiches. A bit of everything.',
    species: { bluegill: 3, crappie: 3, bass: 3, trout: 1.2, catfish: 1.6, pike: 1, koi: 0.3, eel: 0.2 } },
  { id: 'channel', name: 'Deep Channel', depth: 'deep', tint: '#6a9fd8',
    blurb: 'Cold dark water. Slow bites, serious fish.',
    species: { bluegill: 0.7, crappie: 1, bass: 2, trout: 3, catfish: 3, pike: 2.4, koi: 0.5, eel: 0.8 } },
];

// Cast distance zones: how far the bobber lands changes who can reach it.
export const ZONES = [
  { id: 'near', name: 'the shallows', mul: { bluegill: 1.6, crappie: 1.3, bass: 0.8, trout: 0.4, catfish: 0.5, pike: 0.6, koi: 0.7, eel: 0.2 } },
  { id: 'mid', name: 'the drop-off', mul: { bluegill: 1, crappie: 1, bass: 1.3, trout: 1, catfish: 1, pike: 1.2, koi: 1, eel: 0.8 } },
  { id: 'far', name: 'open water', mul: { bluegill: 0.4, crappie: 0.6, bass: 1, trout: 1.5, catfish: 1.4, pike: 1.4, koi: 1.3, eel: 1.6 } },
];

// Eight species. `hours` is how keen each is per phase; `fight` is how it
// behaves on the line — strength pulls, temper decides how often it runs,
// leap is how gladly it jumps and shakes the hook.
export const SPECIES = [
  { id: 'bluegill', name: 'Bluegill', cm: [14, 24], coinsPerKg: 26, rare: 0,
    hours: { dawn: 1.2, morning: 1.3, noon: 1.2, afternoon: 1.2, golden: 1, dusk: 0.5 },
    fight: { strength: 0.35, temper: 0.4, leap: 0.1 },
    look: { body: '#5d8f6a', belly: '#e8d98a', fin: '#3d6a4a', cheek: '#3d5a8a', pattern: 'bars', deep: 0.62 },
    note: 'A pocketful of pond sunshine.' },
  { id: 'crappie', name: 'Speckled Crappie', cm: [20, 34], coinsPerKg: 34, rare: 0,
    hours: { dawn: 1.3, morning: 1, noon: 0.7, afternoon: 1, golden: 1.3, dusk: 0.9 },
    fight: { strength: 0.5, temper: 0.55, leap: 0.2 },
    look: { body: '#9ab8a4', belly: '#eef2e2', fin: '#6a8a76', cheek: '#5d7a68', pattern: 'speckle', deep: 0.55 },
    note: 'Polka dots, paper mouth. Reel gentle.' },
  { id: 'trout', name: 'Rainbow Trout', cm: [28, 52], coinsPerKg: 52, rare: 1,
    hours: { dawn: 1.5, morning: 1.2, noon: 0.6, afternoon: 0.9, golden: 1.4, dusk: 0.8 },
    fight: { strength: 0.8, temper: 0.85, leap: 0.9 },
    look: { body: '#7d9a8a', belly: '#f2e4d8', fin: '#c46a7d', cheek: '#d88a9a', pattern: 'rainbow', deep: 0.38 },
    note: 'Runs, leaps, shows off. Worth every second.' },
  { id: 'bass', name: 'Largemouth Bass', cm: [32, 58], coinsPerKg: 48, rare: 1,
    hours: { dawn: 1.4, morning: 1, noon: 0.7, afternoon: 1.1, golden: 1.5, dusk: 1 },
    fight: { strength: 1.05, temper: 0.75, leap: 0.65 },
    look: { body: '#5d7d4a', belly: '#e6e8c8', fin: '#445e34', cheek: '#4a6a3d', pattern: 'stripe', deep: 0.45 },
    note: 'The lake bully. All mouth, all muscle.' },
  { id: 'catfish', name: 'Whisker Catfish', cm: [45, 85], coinsPerKg: 38, rare: 1,
    hours: { dawn: 0.8, morning: 0.6, noon: 0.5, afternoon: 0.8, golden: 1.2, dusk: 1.7 },
    fight: { strength: 1.3, temper: 0.35, leap: 0.05 },
    look: { body: '#5a5e72', belly: '#c8c4b8', fin: '#43465a', cheek: '#4c5064', pattern: 'plain', deep: 0.4, whiskers: true },
    note: 'A slow, heavy argument with the lakebed.' },
  { id: 'pike', name: 'Northern Pike', cm: [55, 95], coinsPerKg: 58, rare: 2,
    hours: { dawn: 1.2, morning: 1.1, noon: 0.8, afternoon: 1, golden: 1.3, dusk: 0.7 },
    fight: { strength: 1.25, temper: 1.0, leap: 0.45 },
    look: { body: '#6a7d4e', belly: '#e8ecc8', fin: '#8a5a3d', cheek: '#5d6e42', pattern: 'beans', deep: 0.3, snout: true },
    note: 'A green torpedo with opinions.' },
  { id: 'eel', name: 'Ember Eel', cm: [60, 105], coinsPerKg: 72, rare: 2,
    hours: { dawn: 0.4, morning: 0.2, noon: 0.1, afternoon: 0.3, golden: 0.9, dusk: 2.2 },
    fight: { strength: 1.15, temper: 0.9, leap: 0.25 },
    look: { body: '#7d4a3d', belly: '#e8a37c', fin: '#5e352a', cheek: '#a35a3d', pattern: 'ember', deep: 0.22, eel: true },
    note: 'Only wakes when the lanterns do.' },
  { id: 'koi', name: 'Golden Koi', cm: [40, 70], coinsPerKg: 130, rare: 3,
    hours: { dawn: 0.7, morning: 0.4, noon: 0.3, afternoon: 0.5, golden: 1.6, dusk: 1.1 },
    fight: { strength: 0.95, temper: 0.7, leap: 0.8 },
    look: { body: '#e8a83d', belly: '#fbe8b8', fin: '#f2c46a', cheek: '#d88a2e', pattern: 'koi', deep: 0.42, whiskers: true },
    note: 'The lake keeps one secret. This is it.' },
];
export const speciesById = (id) => SPECIES.find((s) => s.id === id);

// Four gear tracks, three tiers each. Every tier changes how the cast, the
// hook or the fight actually plays — no decorative upgrades.
export const GEAR = [
  { id: 'rod', name: 'Rod', icon: 'rod', tiers: [
    { name: 'Willow Switch', price: 0, hookWindow: 0.85, reel: 1.0, cast: 1.0, blurb: 'Bent by grandad. Still bends.' },
    { name: 'Carbon Flick', price: 55, hookWindow: 1.05, reel: 1.18, cast: 1.12, blurb: 'Longer casts, surer hooks.' },
    { name: 'Emberglass Pro', price: 140, hookWindow: 1.3, reel: 1.38, cast: 1.25, blurb: 'Reads a bite before you do.' },
  ] },
  { id: 'line', name: 'Line', icon: 'line', tiers: [
    { name: 'Old Mono', price: 0, strain: 1.0, blurb: 'Snaps if you bully it.' },
    { name: 'Braided Silk', price: 45, strain: 1.55, blurb: 'Forgives a heavy hand.' },
    { name: 'Ghostwire', price: 120, strain: 2.3, blurb: 'Nearly a rumour. Nearly unbreakable.' },
  ] },
  { id: 'lure', name: 'Lure', icon: 'lure', tiers: [
    { name: 'Garden Worm', price: 0, bite: 1.0, rare: 1.0, blurb: 'Honest. Slow. Works.' },
    { name: 'Copper Spinner', price: 50, bite: 1.35, rare: 1.5, blurb: 'Flashes like a dropped coin.' },
    { name: 'Moon Moth', price: 135, bite: 1.7, rare: 2.4, blurb: 'Rare fish cannot look away.' },
  ] },
  { id: 'lantern', name: 'Lantern', icon: 'lantern', tiers: [
    { name: 'No Lantern', price: 0, duskValue: 1.0, blurb: 'Dusk is just dark.' },
    { name: 'Tin Lantern', price: 40, duskValue: 1.25, blurb: 'Golden-hour fish pay 25% more.' },
    { name: 'Harbour Lamp', price: 110, duskValue: 1.5, blurb: 'The whole lake glows. +50% at dusk.' },
  ] },
];

export const GRADES = [
  { min: 900, title: 'Legend of Emberline' },
  { min: 600, title: 'Master of the Lake' },
  { min: 400, title: 'Old Hand' },
  { min: 250, title: 'Steady Angler' },
  { min: 120, title: 'Promising Beginner' },
  { min: 0, title: 'Fed the Fish' },
];
