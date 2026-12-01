// Glimmerwood: Survive the Long Night — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical view; the camera follows the player across a
// 2560x1600 hand-grown forest. Two themes ship in one engine: "glimmer" (lush green forest,
// balanced forage survival) and "ember" (autumn ember-wood, siege nights where ember imps
// hunt your campfire). The theme is picked by ?theme=ember, default glimmer.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day, in seconds: dawn 15, day 90, dusk 20, night 45, then dawn again. */
export const DAY_LENGTH = 170;
export const PHASE = { dawn: [0, 15], day: [15, 105], dusk: [105, 125], night: [125, 170] };

export const PLAYER = {
  radius: 16,
  walkSpeed: 205,
  sprintSpeed: 300,
  swingRange: 78,
  swingArc: 1.9,
  swingCooldown: 0.42,
  axeDamage: 1,
  gatherRange: 64,
  gatherTime: 0.55,
  invulnerable: 0.9,
};

export const NEEDS = {
  healthMax: 100,
  hungerMax: 100,
  hungerDrain: 0.38, // per second, walking; sprinting multiplies it
  sprintHungerMult: 1.9,
  starveDamage: 2.2, // hp per second while hunger is 0
  fireRegen: 2.4, // hp per second near a lit campfire while fed
  shelterRegen: 4.5, // hp per second inside a shelter while fed
  berryFood: 18,
  mushroomFood: 12,
  meatFood: 22,
  berryHeal: 4,
  meatHeal: 0,
  bandageHeal: 30,
};

export const WOLF = {
  radius: 15,
  speed: 165,
  nightSpeed: 195,
  hp: 3,
  biteDamage: 12,
  biteCooldown: 1.1,
  score: 15,
  meatDrop: 1,
};

export const DIRE_WOLF = {
  radius: 21,
  speed: 205,
  hp: 6,
  biteDamage: 18,
  biteCooldown: 0.9,
  score: 40,
  meatDrop: 2,
};

export const IMP = {
  radius: 13,
  speed: 150,
  hp: 2,
  biteDamage: 8,
  biteCooldown: 1.0,
  fireDamage: 6, // damage it deals to the campfire per bite
  score: 12,
};

/** What a chop/mine/gather yields, and how many hits a node takes. */
export const NODE = {
  tree: { hits: 3, yield: { wood: 3 }, name: 'oak' },
  pine: { hits: 3, yield: { wood: 3 }, name: 'pine' },
  rock: { hits: 3, yield: { stone: 3 }, name: 'stone' },
  berryBush: { hits: 2, yield: { berry: 3 }, name: 'berries' },
  fiberBush: { hits: 2, yield: { fiber: 3 }, name: 'fiber' },
  mushroom: { hits: 1, yield: { mushroom: 2 }, name: 'mushroom' },
};

/** Build and craft recipes: key, cost, what it makes. */
export const RECIPES = {
  campfire: { key: '1', cost: { wood: 5, stone: 3 }, name: 'Campfire', blurb: 'light + warmth, wolves keep their distance' },
  torch: { key: '2', cost: { wood: 2, fiber: 1 }, name: 'Torch', blurb: 'a small standing light' },
  wall: { key: '3', cost: { wood: 4 }, name: 'Spike wall', blurb: 'blocks wolves, 40 hp' },
  shelter: { key: '4', cost: { wood: 8, fiber: 4 }, name: 'Shelter', blurb: 'rest inside: fast healing, hunger pauses' },
  bandage: { key: '5', cost: { fiber: 2, berry: 1 }, name: 'Bandage', blurb: 'heals 30 right away' },
};

export const SCORE = { day: 100, gather: 2, kill: 15, build: 20, craft: 8 };

/** Survive this many nights, then dawn of the next day is victory. */
export const NIGHTS_TO_WIN = 3;

/** Inventory slots, in HUD order. */
export const INVENTORY = ['wood', 'stone', 'fiber', 'berry', 'mushroom', 'meat', 'torch', 'bandage'];

export const ITEM_NAMES = {
  wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berry: 'Berry',
  mushroom: 'Mushroom', meat: 'Meat', torch: 'Torch', bandage: 'Bandage',
};

/**
 * Two visual/gameplay themes. Every colour the renderer uses comes from here, so a theme
 * swap is a whole different mood: glimmer is a lush green forest at golden day and deep
 * blue night; ember is an autumn wood of rust and ash, where nights are siege nights and
 * the imps come for the fire itself.
 */
export const THEMES = {
  glimmer: {
    id: 'glimmer',
    label: 'Glimmerwood',
    mode: 'forage',
    sky: { dawn: '#f7c98b', day: '#8fc7e8', dusk: '#e8875a', night: '#0d1b33' },
    ground: '#4d7a3a',
    groundDark: '#3d6130',
    groundLight: '#5d8f45',
    dirt: '#7a5c38',
    grass: '#6da34c',
    flower: ['#f2e394', '#e87ea1', '#ffffff', '#c99df2'],
    treeTrunk: '#5d4126',
    canopy: ['#2f6b2a', '#3a7d33', '#2a5e26'],
    canopyLight: '#57a047',
    pine: '#26532e',
    pineLight: '#3a7a44',
    rock: '#8d8d94',
    rockDark: '#6e6e76',
    pond: '#3f8fb5',
    pondDeep: '#2a6d8f',
    fire: '#ff9a2e',
    fireCore: '#ffd23e',
    wolf: '#7d838e',
    wolfDark: '#5b6069',
    deer: '#a9805a',
    rabbit: '#cfc4b4',
    nightTint: 'rgba(10, 18, 46, 0.55)',
    duskTint: 'rgba(70, 30, 60, 0.22)',
    moon: '#f4ead0',
    firefly: '#d8f79a',
  },
  ember: {
    id: 'ember',
    label: 'Emberwood',
    mode: 'siege',
    sky: { dawn: '#e8a06a', day: '#c98d5f', dusk: '#b4502e', night: '#160d1e' },
    ground: '#6b4a2e',
    groundDark: '#54381f',
    groundLight: '#7d5a38',
    dirt: '#4a3220',
    grass: '#a8763e',
    flower: ['#ff9a3c', '#e85d3c', '#ffd23e', '#c96a2e'],
    treeTrunk: '#3d2417',
    canopy: ['#8a3d1e', '#a34d22', '#74331a'],
    canopyLight: '#c96a2e',
    pine: '#4a1f16',
    pineLight: '#7a2f1e',
    rock: '#6e5a50',
    rockDark: '#55443c',
    pond: '#7a4a3a',
    pondDeep: '#5d3628',
    fire: '#ff7a1e',
    fireCore: '#ffcf3e',
    wolf: '#4a3a4a',
    wolfDark: '#332833',
    deer: '#8a5a3a',
    rabbit: '#a88a76',
    nightTint: 'rgba(22, 8, 30, 0.58)',
    duskTint: 'rgba(90, 20, 20, 0.28)',
    moon: '#ffb38a',
    firefly: '#ffb35c',
  },
};

export const DEFAULT_THEME = 'glimmer';

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'glimmerwood.best.v2';
