// QUADSMITH data tables: wheel kinds, forge items, racers, circuits, cups, feats.
// The whole game turns on one rule: every item box reforges ONE of your four
// wheels, and your kart handles like the four wheels it currently has.

export const CORNERS = ['FL', 'FR', 'RL', 'RR'];
export const CORNER_NAMES = { FL: 'front-left', FR: 'front-right', RL: 'rear-left', RR: 'rear-right' };

// grip: lateral bite. top/accel: speed. turn: steering rate. offroad: pace off
// the racing surface. drift: how fast a drift charges. pull: yaw bias weight
// when this wheel sits on one side only. affinity: surface multipliers.
export const WHEEL_KINDS = {
  slick:   { name: 'SLICK',   glyph: '●', color: '#2b2f36', rim: '#c8ccd4', grip: 1.00, top: 1.00, accel: 1.00, turn: 1.00, offroad: 0.55, drift: 1.00, pull: 0.0,
             blurb: 'the honest stock tyre', affinity: {} },
  skate:   { name: 'SKATE',   glyph: '⛸', color: '#37c8e8', rim: '#eafcff', grip: 0.62, top: 1.07, accel: 0.96, turn: 1.12, offroad: 0.35, drift: 1.55, pull: 1.0,
             blurb: 'ice blade: slides far, fast drift', affinity: { ice: 1.35, mud: 0.6 } },
  spike:   { name: 'SPIKE',   glyph: '✳', color: '#8a93a3', rim: '#f2f4f8', grip: 1.28, top: 0.96, accel: 1.02, turn: 0.96, offroad: 1.05, drift: 0.8, pull: 0.8,
             blurb: 'studded iron: bites every surface', affinity: { ice: 1.1, mud: 1.05, grass: 1.0 } },
  balloon: { name: 'BALLOON', glyph: '◍', color: '#ff7ab8', rim: '#ffe3f0', grip: 0.85, top: 0.99, accel: 0.94, turn: 1.05, offroad: 1.0, drift: 0.9, pull: 0.6,
             blurb: 'floats mud, bounces off rivals', affinity: { mud: 1.3, water: 1.3, ice: 0.8 } },
  magnet:  { name: 'MAGNET',  glyph: '🧲', color: '#9b5de5', rim: '#e9dcff', grip: 1.02, top: 1.01, accel: 1.0, turn: 1.0, offroad: 0.6, drift: 1.0, pull: 0.7,
             blurb: 'tugs boxes and rivals closer', affinity: {} },
  saw:     { name: 'SAW',     glyph: '⚙', color: '#ff9f1c', rim: '#fff1d6', grip: 1.15, top: 1.0, accel: 1.03, turn: 0.98, offroad: 0.8, drift: 0.85, pull: 0.9,
             blurb: 'contact makes rivals wobble', affinity: { grass: 0.95 } },
  spring:  { name: 'SPRING',  glyph: '∿', color: '#3ddc84', rim: '#e2fff0', grip: 0.95, top: 1.0, accel: 1.05, turn: 1.18, offroad: 0.75, drift: 1.1, pull: 0.5,
             blurb: 'sharper turns, higher hops', affinity: {} },
  honey:   { name: 'HONEY',   glyph: '⬢', color: '#f4b41a', rim: '#fff3cf', grip: 1.45, top: 0.92, accel: 0.95, turn: 0.9, offroad: 0.7, drift: 0.6, pull: 1.1,
             blurb: 'huge grip, drips slow patches', affinity: { ice: 1.2 } },
  rocket:  { name: 'ROCKET',  glyph: '▲', color: '#ef476f', rim: '#ffe0e8', grip: 0.8, top: 1.12, accel: 1.14, turn: 0.94, offroad: 0.45, drift: 1.2, pull: 1.0,
             blurb: 'a thruster with a tyre around it', affinity: {} },
};
export const WHEEL_IDS = Object.keys(WHEEL_KINDS);
// Weighted forge table: stock slicks come back rarely, the wild ones often.
export const FORGE_TABLE = ['skate','spike','balloon','magnet','saw','spring','honey','rocket',
  'skate','spike','balloon','spring','rocket','magnet','saw','honey','slick'];

export const ITEM_KINDS = {
  rocket:  { name: 'ROCKET BOOST', glyph: '🚀', color: '#ef476f', blurb: 'two seconds of fire' },
  oil:     { name: 'OIL SLICK',    glyph: '🛢', color: '#3a3f4a', blurb: 'drop it where they brake' },
  bubble:  { name: 'BUBBLE',       glyph: '🫧', color: '#7fe7ff', blurb: 'one hit pops the bubble, not you' },
  hook:    { name: 'MAGNET HOOK',  glyph: '🪝', color: '#9b5de5', blurb: 'latch the kart ahead, reel yourself in' },
  spring:  { name: 'SPRING HOP',   glyph: '🌀', color: '#3ddc84', blurb: 'leap the puddle, land with boost' },
  honey:   { name: 'HONEY BOMB',   glyph: '🍯', color: '#f4b41a', blurb: 'a sticky patch nobody enjoys' },
};
export const ITEM_IDS = Object.keys(ITEM_KINDS);
// The wheel you just forged decides the item it hands you.
export const WHEEL_ITEM = { slick: 'rocket', skate: 'spring', spike: 'oil', balloon: 'bubble',
  magnet: 'hook', saw: 'oil', spring: 'spring', honey: 'honey', rocket: 'rocket' };

export const RACERS = [
  { name: 'PIP',   color: '#ffd23f', suit: '#1d3557', skill: 0.92, aggression: 0.4, lane: 0.0,  motto: 'four wheels, four opinions' },
  { name: 'MARA',  color: '#ef476f', suit: '#3a0ca3', skill: 0.97, aggression: 0.7, lane: -0.4, motto: 'brakes are a rumour' },
  { name: 'BOLT',  color: '#06d6a0', suit: '#073b4c', skill: 0.94, aggression: 0.5, lane: 0.4,  motto: 'charged and dangerous' },
  { name: 'INES',  color: '#118ab2', suit: '#f4f1de', skill: 0.96, aggression: 0.3, lane: -0.2, motto: 'the line is a promise' },
  { name: 'KAITO', color: '#9b5de5', suit: '#10002b', skill: 0.95, aggression: 0.6, lane: 0.2,  motto: 'drift first, ask later' },
  { name: 'ROSA',  color: '#ff7b54', suit: '#590d22', skill: 0.93, aggression: 0.8, lane: -0.5, motto: 'elbows out, always' },
  { name: 'FINN',  color: '#4cc9f0', suit: '#14213d', skill: 0.91, aggression: 0.35, lane: 0.5, motto: 'steady wins the cup' },
  { name: 'BRAM',  color: '#a7c957', suit: '#283618', skill: 0.90, aggression: 0.65, lane: 0.0, motto: 'heavy kart, heavy heart' },
];

export const MODES = [
  { id: 'gp',       name: 'GRAND PRIX', blurb: 'a 3-race cup, points carry over' },
  { id: 'knockout', name: 'KNOCKOUT',   blurb: 'last place is eliminated every 25s' },
  { id: 'trial',    name: 'TIME TRIAL', blurb: 'you, the clock, your own ghost' },
];

// Twelve circuits. Shape comes from seeded polar harmonics (lobes/amp/stretch),
// so every circuit is a real distinct loop, not a recolour. zones are surface
// patches placed by lap fraction: [from, to, lateral(-1..1), kind].
export const TRACKS = [
  { name: 'Cloverfield Loop', cup: 'SPROCKET CUP', seed: 11, laps: 3, width: 196, lobes: 3, amp: 0.16, stretch: 1.25, rot: 0.2,
    theme: { ground: '#57a773', ground2: '#4c9867', road: '#4a4e57', edge: '#f4f1de', accent: '#ffd23f', sky: '#bfe8ff', decor: 'tree' },
    zones: [[0.30, 0.36, 0.4, 'mud'], [0.62, 0.66, -0.3, 'boost'], [0.85, 0.90, 0.2, 'mud']] },
  { name: 'Dune Serpent', cup: 'SPROCKET CUP', seed: 23, laps: 3, width: 188, lobes: 5, amp: 0.20, stretch: 1.35, rot: 1.1,
    theme: { ground: '#e9c46a', ground2: '#dfb657', road: '#8d6e63', edge: '#fff3d6', accent: '#e76f51', sky: '#ffe8c2', decor: 'cactus' },
    zones: [[0.18, 0.24, -0.4, 'mud'], [0.48, 0.52, 0.3, 'boost'], [0.74, 0.80, 0.0, 'mud']] },
  { name: 'Frostbite Ring', cup: 'SPROCKET CUP', seed: 37, laps: 3, width: 200, lobes: 4, amp: 0.13, stretch: 1.1, rot: 2.0,
    theme: { ground: '#dff3fb', ground2: '#cdeaf6', road: '#5b7a99', edge: '#ffffff', accent: '#37c8e8', sky: '#eaf7ff', decor: 'pine' },
    zones: [[0.12, 0.22, 0.0, 'ice'], [0.45, 0.55, -0.2, 'ice'], [0.78, 0.84, 0.3, 'boost']] },
  { name: 'Neon Harbor', cup: 'ANVIL CUP', seed: 41, laps: 3, width: 192, lobes: 4, amp: 0.19, stretch: 1.4, rot: 0.6,
    theme: { ground: '#14213d', ground2: '#101b33', road: '#2b2d42', edge: '#4cc9f0', accent: '#f72585', sky: '#0b1026', decor: 'lamp' },
    zones: [[0.25, 0.29, 0.4, 'boost'], [0.55, 0.61, -0.4, 'water'], [0.88, 0.92, 0.0, 'boost']] },
  { name: 'Ember Caldera', cup: 'ANVIL CUP', seed: 53, laps: 3, width: 184, lobes: 3, amp: 0.22, stretch: 1.15, rot: 2.8,
    theme: { ground: '#3d2c29', ground2: '#33241f', road: '#57534e', edge: '#ffb703', accent: '#fb8500', sky: '#2b1a12', decor: 'rock' },
    zones: [[0.20, 0.25, 0.3, 'boost'], [0.50, 0.56, -0.3, 'mud'], [0.80, 0.85, 0.2, 'boost']] },
  { name: 'Candy Spiral', cup: 'ANVIL CUP', seed: 67, laps: 3, width: 190, lobes: 6, amp: 0.15, stretch: 1.05, rot: 1.7,
    theme: { ground: '#ffd6e8', ground2: '#ffc2dc', road: '#8e6cc8', edge: '#ffffff', accent: '#ff5d8f', sky: '#fff0f7', decor: 'lollipop' },
    zones: [[0.15, 0.20, -0.3, 'honey'], [0.42, 0.46, 0.3, 'boost'], [0.70, 0.76, 0.0, 'honey']] },
  { name: 'Pinewood GP', cup: 'BELLOWS CUP', seed: 71, laps: 3, width: 186, lobes: 5, amp: 0.18, stretch: 1.3, rot: 0.9,
    theme: { ground: '#2d6a4f', ground2: '#265c43', road: '#495057', edge: '#d8f3dc', accent: '#ffd23f', sky: '#cfe8d8', decor: 'pine' },
    zones: [[0.22, 0.28, 0.4, 'mud'], [0.58, 0.62, -0.3, 'boost'], [0.84, 0.89, -0.2, 'mud']] },
  { name: 'Canyon Switchback', cup: 'BELLOWS CUP', seed: 83, laps: 3, width: 180, lobes: 7, amp: 0.17, stretch: 1.45, rot: 2.4,
    theme: { ground: '#cb997e', ground2: '#bd8a6d', road: '#6d6875', edge: '#ffe5d9', accent: '#e63946', sky: '#ffe8d6', decor: 'rock' },
    zones: [[0.10, 0.14, 0.3, 'boost'], [0.40, 0.46, -0.4, 'mud'], [0.66, 0.70, 0.2, 'boost'], [0.90, 0.95, 0.0, 'mud']] },
  { name: 'Aurora Bowl', cup: 'BELLOWS CUP', seed: 97, laps: 3, width: 198, lobes: 4, amp: 0.14, stretch: 1.2, rot: 3.4,
    theme: { ground: '#1b263b', ground2: '#16202f', road: '#415a77', edge: '#a7f3d0', accent: '#34d399', sky: '#0d1b2a', decor: 'pine' },
    zones: [[0.16, 0.26, 0.0, 'ice'], [0.52, 0.56, 0.3, 'boost'], [0.76, 0.86, -0.2, 'ice']] },
  { name: 'Tidal Causeway', cup: 'STARFORGE CUP', seed: 103, laps: 3, width: 194, lobes: 3, amp: 0.24, stretch: 1.5, rot: 1.3,
    theme: { ground: '#48cae4', ground2: '#3db9d6', road: '#6c757d', edge: '#caf0f8', accent: '#ffd23f', sky: '#caf0f8', decor: 'buoy' },
    zones: [[0.20, 0.28, -0.3, 'water'], [0.48, 0.52, 0.3, 'boost'], [0.72, 0.80, 0.2, 'water']] },
  { name: 'Clockwork Yard', cup: 'STARFORGE CUP', seed: 113, laps: 3, width: 188, lobes: 6, amp: 0.16, stretch: 1.15, rot: 0.4,
    theme: { ground: '#6a6f7a', ground2: '#5d626d', road: '#343a40', edge: '#ffd23f', accent: '#f4b41a', sky: '#dfe3ea', decor: 'gear' },
    zones: [[0.14, 0.18, -0.3, 'boost'], [0.38, 0.43, 0.4, 'honey'], [0.64, 0.68, 0.0, 'boost'], [0.86, 0.91, -0.2, 'honey']] },
  { name: 'Starforge Summit', cup: 'STARFORGE CUP', seed: 127, laps: 3, width: 192, lobes: 5, amp: 0.21, stretch: 1.3, rot: 2.1,
    theme: { ground: '#241b3a', ground2: '#1d1630', road: '#3c3663', edge: '#e0aaff', accent: '#ffd23f', sky: '#120e24', decor: 'lamp' },
    zones: [[0.12, 0.17, 0.3, 'ice'], [0.36, 0.40, -0.3, 'boost'], [0.60, 0.66, 0.2, 'ice'], [0.84, 0.88, 0.0, 'boost']] },
];
export const CUPS = ['SPROCKET CUP', 'ANVIL CUP', 'BELLOWS CUP', 'STARFORGE CUP'];
export const CUP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

// 24 feats, each a real check against race statistics.
export const FEATS = [
  { id: 'first-forge',   name: 'First Forging',    desc: 'reforge any wheel',            test: s => s.forges >= 1 },
  { id: 'forge-10',      name: 'Busy Smith',       desc: 'reforge 10 wheels in a race', test: s => s.forges >= 10 },
  { id: 'forge-25',      name: 'Master Smith',     desc: 'reforge 25 wheels in a race', test: s => s.forges >= 25 },
  { id: 'all-kinds',     name: 'Full Rack',        desc: 'wear all 9 wheel kinds in a race', test: s => s.kindsWorn >= 9 },
  { id: 'quad-match',    name: 'Matched Set',      desc: 'all four wheels the same kind', test: s => s.matchedSet },
  { id: 'lopsided',      name: 'Lopsided Legend',  desc: 'win a lap with 4 different wheels', test: s => s.lopsidedLap },
  { id: 'drift-1',       name: 'First Drift',      desc: 'release a charged drift boost', test: s => s.driftBoosts >= 1 },
  { id: 'drift-10',      name: 'Drift Habit',      desc: '10 drift boosts in a race',   test: s => s.driftBoosts >= 10 },
  { id: 'drift-3',       name: 'Purple Fire',      desc: 'release a tier-3 drift',      test: s => s.tier3Drifts >= 1 },
  { id: 'item-5',        name: 'Generous Host',    desc: 'use 5 items in a race',       test: s => s.itemsUsed >= 5 },
  { id: 'oil-hit',       name: 'Slip Artist',      desc: 'a rival spins on your oil',   test: s => s.oilHits >= 1 },
  { id: 'hook',          name: 'Reeled In',        desc: 'gain a place with the magnet hook', test: s => s.hookGains >= 1 },
  { id: 'saw-contact',   name: 'Sawdust',          desc: 'wobble a rival with a saw wheel', test: s => s.sawHits >= 1 },
  { id: 'bubble-save',   name: 'Pop Goes Nothing', desc: 'a bubble saves you from a spin', test: s => s.bubbleSaves >= 1 },
  { id: 'comeback',      name: 'From The Back',    desc: 'finish top 3 after running 8th', test: s => s.comeback },
  { id: 'wire',          name: 'Wire To Wire',     desc: 'lead every lap and win',      test: s => s.wireToWire },
  { id: 'photo',         name: 'Photo Finish',     desc: 'win by under half a second',  test: s => s.photoFinish },
  { id: 'clean',         name: 'Clean Sheet',      desc: 'finish without spinning',     test: s => s.cleanRace },
  { id: 'podium',        name: 'On The Box',       desc: 'finish on the podium',        test: s => s.podiums >= 1 },
  { id: 'win',           name: 'First Trophy',     desc: 'win a race',                  test: s => s.wins >= 1 },
  { id: 'cup',           name: 'Cup Bearer',       desc: 'win a Grand Prix cup',        test: s => s.cups >= 1 },
  { id: 'knockout',      name: 'Last Kart Standing', desc: 'win a Knockout',            test: s => s.knockoutWins >= 1 },
  { id: 'ghost',         name: 'Ghost Buster',     desc: 'beat your own ghost lap',     test: s => s.ghostBeats >= 1 },
  { id: 'tourist',       name: 'Grand Tourist',    desc: 'race on all 12 circuits',     test: s => s.tracksRaced >= 12 },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function formatTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.---';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function angleWrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
