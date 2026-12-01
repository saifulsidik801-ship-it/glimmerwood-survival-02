// Glimmerwood world: generation, simulation, rules. One file owns the state and the step:
// the day/night clock, hunger and health, gathering, building, crafting, wolves and imps,
// ambient animals, particles and the win/lose conditions. The renderer only draws it.

import { DAY_LENGTH, PHASE, PLAYER, NEEDS, WOLF, DIRE_WOLF, IMP, NODE, RECIPES, SCORE, NIGHTS_TO_WIN, WORLD, THEMES, INVENTORY } from './config.js';
import { mulberry32, range, rangeInt, pick, shuffle } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_WIN = 2;

const TAU = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** A fresh, empty inventory. */
export function emptyInventory() {
  const inv = {};
  for (const key of INVENTORY) inv[key] = 0;
  return inv;
}

/** Build a world from a seed and a theme id. Everything the renderer needs lives here. */
export function createWorld(seed, themeId) {
  const theme = THEMES[themeId] || THEMES.glimmer;
  const rng = mulberry32(seed);
  const world = {
    seed,
    theme,
    mode: theme.mode,
    rng,
    dayTime: 20, // mid-morning of day 1
    day: 1,
    phase: 'day',
    screen: 'title',
    over: false,
    win: false,
    hp: NEEDS.healthMax,
    hunger: 82,
    score: 0,
    kills: 0,
    gathered: 0,
    built: 0,
    nightsSurvived: 0,
    wolvesSpawnedTonight: 0,
    impsSpawnedTonight: 0,
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2 + 60,
      dirX: 0, dirY: 1, moving: false, sprint: false,
      swingT: 0, swingCd: 0, gatherT: 0, gatherTarget: null,
      hurtT: 0, invuln: 0, bob: 0, dead: false,
    },
    inventory: emptyInventory(),
    nodes: [],
    structures: [],
    wolves: [],
    animals: [],
    birds: [],
    particles: [],
    pickups: [],
    fireflies: [],
    toasts: [],
    banner: null,
    weather: { rain: 0, rainT: 0, nextRoll: 40 },
    fireNear: false,
    shelterNear: false,
    time: 0,
    best: 0,
    stats: { chops: 0, crafts: 0, nights: 0 },
    decor: { tufts: [], flowers: [], patches: [], stumps: [], pond: null, logs: [], lilies: [], ducks: [] },
    groundSeed: seed,
  };
  generate(world, rng);
  return world;
}

function farFromCentre(x, y, min) {
  const dx = x - WORLD.width / 2;
  const dy = y - (WORLD.height / 2 + 60);
  return dx * dx + dy * dy > min * min;
}

function generate(world, rng) {
  const ember = world.mode === 'siege';
  // The pond: a calm ellipse off-centre, ringed with reeds and stones.
  world.decor.pond = { x: WORLD.width * 0.32, y: WORLD.height * 0.30, rx: 210, ry: 130 };
  const pond = world.decor.pond;
  const inPond = (x, y) => {
    const dx = (x - pond.x) / (pond.rx + 40);
    const dy = (y - pond.y) / (pond.ry + 40);
    return dx * dx + dy * dy < 1;
  };

  // Trees: the forest itself. Dense on purpose — no empty ground anywhere.
  const treeCount = ember ? 112 : 124;
  for (let i = 0; i < treeCount; i += 1) {
    const x = range(rng, 70, WORLD.width - 70);
    const y = range(rng, 90, WORLD.height - 70);
    if (inPond(x, y) || !farFromCentre(x, y, 150)) continue;
    const kind = rng() < 0.42 ? 'pine' : 'tree';
    world.nodes.push({
      kind, x, y, hp: NODE[kind].hits, maxHp: NODE[kind].hits,
      size: range(rng, 0.85, 1.3), sway: rng() * TAU, swaySpeed: range(rng, 0.5, 1.1),
      canopy: rangeInt(rng, 0, 2),
    });
  }
  // Rocks to mine.
  for (let i = 0; i < 26; i += 1) {
    const x = range(rng, 70, WORLD.width - 70);
    const y = range(rng, 90, WORLD.height - 70);
    if (inPond(x, y) || !farFromCentre(x, y, 130)) continue;
    world.nodes.push({ kind: 'rock', x, y, hp: NODE.rock.hits, maxHp: NODE.rock.hits, size: range(rng, 0.8, 1.35), sway: 0, swaySpeed: 0, canopy: 0 });
  }
  // Bushes: berries to eat, fiber to weave.
  for (let i = 0; i < 42; i += 1) {
    const x = range(rng, 60, WORLD.width - 60);
    const y = range(rng, 90, WORLD.height - 60);
    if (inPond(x, y) || !farFromCentre(x, y, 110)) continue;
    const kind = rng() < 0.5 ? 'berryBush' : 'fiberBush';
    world.nodes.push({ kind, x, y, hp: NODE[kind].hits, maxHp: NODE[kind].hits, size: range(rng, 0.85, 1.25), sway: rng() * TAU, swaySpeed: range(rng, 0.8, 1.6), canopy: rangeInt(rng, 0, 2) });
  }
  // Mushrooms glow at night; a few are up by day too.
  for (let i = 0; i < 16; i += 1) {
    const x = range(rng, 60, WORLD.width - 60);
    const y = range(rng, 90, WORLD.height - 60);
    if (inPond(x, y)) continue;
    world.nodes.push({ kind: 'mushroom', x, y, hp: 1, maxHp: 1, size: range(rng, 0.8, 1.2), sway: 0, swaySpeed: 0, canopy: rangeInt(rng, 0, 2) });
  }
  // Fallen logs and stumps: ground detail the player can walk past.
  for (let i = 0; i < 10; i += 1) {
    const x = range(rng, 80, WORLD.width - 80);
    const y = range(rng, 100, WORLD.height - 80);
    if (inPond(x, y)) continue;
    world.decor.logs.push({ x, y, angle: rng() * TAU, len: range(rng, 40, 70) });
  }
  for (let i = 0; i < 8; i += 1) {
    const x = range(rng, 80, WORLD.width - 80);
    const y = range(rng, 100, WORLD.height - 80);
    if (inPond(x, y)) continue;
    world.decor.stumps.push({ x, y, r: range(rng, 12, 18) });
  }
  // Ground dressing: grass tufts, flowers, dirt patches — the anti-empty layer.
  for (let i = 0; i < 420; i += 1) {
    const x = range(rng, 20, WORLD.width - 20);
    const y = range(rng, 30, WORLD.height - 20);
    if (inPond(x, y)) continue;
    world.decor.tufts.push({ x, y, s: range(rng, 0.7, 1.4), hue: rng() });
  }
  for (let i = 0; i < 130; i += 1) {
    const x = range(rng, 30, WORLD.width - 30);
    const y = range(rng, 40, WORLD.height - 30);
    if (inPond(x, y)) continue;
    world.decor.flowers.push({ x, y, c: rangeInt(rng, 0, 3), s: range(rng, 0.7, 1.2) });
  }
  for (let i = 0; i < 46; i += 1) {
    const x = range(rng, 40, WORLD.width - 40);
    const y = range(rng, 50, WORLD.height - 40);
    if (inPond(x, y)) continue;
    world.decor.patches.push({ x, y, rx: range(rng, 26, 70), ry: range(rng, 16, 44), a: range(rng, 0.10, 0.22) });
  }
  // Lily pads and ducks, so the pond is a place, not an empty blue slab.
  for (let i = 0; i < 7; i += 1) {
    const a = rng() * TAU;
    const rr = Math.sqrt(rng()) * 0.7;
    world.decor.lilies.push({
      x: pond.x + Math.cos(a) * pond.rx * rr,
      y: pond.y + Math.sin(a) * pond.ry * rr,
      r: range(rng, 10, 18), a: rng() * TAU,
    });
  }
  for (let i = 0; i < 2; i += 1) {
    world.decor.ducks.push({
      x: pond.x + range(rng, -80, 80), y: pond.y + range(rng, -40, 40),
      dir: rng() * TAU, phase: rng() * TAU, speed: range(rng, 6, 12),
    });
  }
  // Ambient animals: deer and rabbits that graze and flee.
  for (let i = 0; i < 5; i += 1) {
    world.animals.push({ kind: 'deer', x: range(rng, 200, WORLD.width - 200), y: range(rng, 200, WORLD.height - 200), vx: 0, vy: 0, dir: rng() * TAU, graze: rng() * 3, flee: 0, bob: rng() * TAU });
  }
  for (let i = 0; i < 7; i += 1) {
    world.animals.push({ kind: 'rabbit', x: range(rng, 200, WORLD.width - 200), y: range(rng, 200, WORLD.height - 200), vx: 0, vy: 0, dir: rng() * TAU, graze: rng() * 3, flee: 0, bob: rng() * TAU });
  }
  for (let i = 0; i < 6; i += 1) {
    world.birds.push({ x: range(rng, 0, WORLD.width), y: range(rng, 60, 420), vx: range(rng, 30, 70) * (rng() < 0.5 ? -1 : 1), phase: rng() * TAU });
  }
  // Fireflies sleep by day and wake at night.
  for (let i = 0; i < 40; i += 1) {
    world.fireflies.push({ x: range(rng, 60, WORLD.width - 60), y: range(rng, 80, WORLD.height - 60), phase: rng() * TAU, speed: range(rng, 0.4, 1.0) });
  }
  shuffle(rng, world.nodes);
}

/** Which phase of the day the clock is in. */
export function phaseAt(dayTime) {
  if (dayTime < PHASE.dawn[1]) return 'dawn';
  if (dayTime < PHASE.day[1]) return 'day';
  if (dayTime < PHASE.dusk[1]) return 'dusk';
  return 'night';
}

/** 0 = full day, 1 = deepest night. Drives the lighting. */
export function darknessAt(dayTime) {
  if (dayTime < PHASE.dawn[1]) return 0.55 * (1 - dayTime / PHASE.dawn[1]) + 0.1;
  if (dayTime < PHASE.day[1]) return 0;
  if (dayTime < PHASE.dusk[1]) return ((dayTime - PHASE.dusk[0]) / (PHASE.dusk[1] - PHASE.dusk[0])) * 0.75;
  const t = (dayTime - PHASE.night[0]) / (PHASE.night[1] - PHASE.night[0]);
  return 0.75 + Math.sin(Math.min(1, t) * Math.PI) * 0.25;
}

/** A short toast line above the HUD. */
export function toast(world, text) {
  world.toasts.push({ text, t: 3.2 });
  if (world.toasts.length > 3) world.toasts.shift();
}

export function banner(world, text, sub) {
  world.banner = { text, sub: sub || '', t: 3.4 };
}

export function addItem(world, kind, n) {
  world.inventory[kind] = (world.inventory[kind] || 0) + n;
}

export function canAfford(world, cost) {
  for (const key of Object.keys(cost)) {
    if ((world.inventory[key] || 0) < cost[key]) return false;
  }
  return true;
}

export function spend(world, cost) {
  for (const key of Object.keys(cost)) world.inventory[key] -= cost[key];
}

function floatText(world, x, y, text, color) {
  world.particles.push({ kind: 'text', x, y, vx: 0, vy: -34, life: 1.1, maxLife: 1.1, size: 15, color, text });
}

function burst(world, x, y, n, color, kind, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * TAU;
    const s = (speed || 90) * (0.4 + Math.random() * 0.8);
    world.particles.push({
      kind: kind || 'chip', x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30,
      life: 0.6 + Math.random() * 0.5, maxLife: 1.1,
      size: 3 + Math.random() * 4, color,
    });
  }
}

function nodeRadius(node) {
  if (node.kind === 'tree' || node.kind === 'pine') return 20 * node.size;
  if (node.kind === 'rock') return 26 * node.size;
  if (node.kind === 'berryBush' || node.kind === 'fiberBush') return 20 * node.size;
  return 12;
}

function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const node of world.nodes) {
    const d = dist2(x, y, node.x, node.y);
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

function nearestStructure(world, x, y, maxDist, kind) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const s of world.structures) {
    if (kind && s.kind !== kind) continue;
    const d = dist2(x, y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

function spotFree(world, x, y, r) {
  if (x < 60 || y < 70 || x > WORLD.width - 60 || y > WORLD.height - 60) return false;
  const pond = world.decor.pond;
  const dx = (x - pond.x) / (pond.rx + 30);
  const dy = (y - pond.y) / (pond.ry + 30);
  if (dx * dx + dy * dy < 1) return false;
  for (const node of world.nodes) {
    if (dist2(x, y, node.x, node.y) < (r + nodeRadius(node)) * (r + nodeRadius(node))) return false;
  }
  for (const s of world.structures) {
    if (dist2(x, y, s.x, s.y) < (r + (s.kind === 'wall' ? 26 : 30)) * (r + (s.kind === 'wall' ? 26 : 30))) return false;
  }
  return true;
}

/** Try to build/craft a recipe at the player's feet. Returns true when it worked. */
export function tryRecipe(world, id) {
  const recipe = RECIPES[id];
  if (!recipe) return false;
  const p = world.player;
  if (id === 'bandage') {
    if (!canAfford(world, recipe.cost)) { toast(world, 'Need 2 fiber + 1 berry for a bandage'); return false; }
    if (world.hp >= NEEDS.healthMax) { toast(world, 'Already at full health'); return false; }
    spend(world, recipe.cost);
    world.hp = Math.min(NEEDS.healthMax, world.hp + NEEDS.bandageHeal);
    world.stats.crafts += 1;
    world.score += SCORE.craft;
    burst(world, p.x, p.y - 20, 8, '#7ddc7d', 'sparkle', 60);
    floatText(world, p.x, p.y - 44, '+30 HP', '#7ddc7d');
    return true;
  }
  if (!canAfford(world, recipe.cost)) {
    const missing = Object.keys(recipe.cost).filter((k) => (world.inventory[k] || 0) < recipe.cost[k])
      .map((k) => `${recipe.cost[k] - (world.inventory[k] || 0)} ${k}`).join(', ');
    toast(world, `Need ${missing} for ${recipe.name}`);
    return false;
  }
  const px = p.x + p.dirX * 46;
  const py = p.y + p.dirY * 46;
  const radius = id === 'wall' ? 24 : 28;
  if (!spotFree(world, px, py, radius)) {
    toast(world, 'No room here — step somewhere clear');
    return false;
  }
  spend(world, recipe.cost);
  const structure = { kind: id, x: px, y: py, hp: id === 'wall' ? 40 : 100, maxHp: id === 'wall' ? 40 : 100, lit: id === 'campfire' || id === 'torch', fuel: id === 'campfire' ? 240 : 0, born: world.time };
  world.structures.push(structure);
  world.built += 1;
  world.stats.crafts += 1;
  world.score += SCORE.build;
  burst(world, px, py, 14, '#ffd23e', 'sparkle', 80);
  floatText(world, px, py - 30, `${recipe.name} built!`, '#ffd23e');
  return true;
}

/** Eat the best food on hand. */
export function eatFood(world) {
  const inv = world.inventory;
  if (inv.meat > 0) {
    inv.meat -= 1;
    world.hunger = Math.min(NEEDS.hungerMax, world.hunger + NEEDS.meatFood);
    floatText(world, world.player.x, world.player.y - 44, `+${NEEDS.meatFood} hunger`, '#ffb35c');
    return true;
  }
  if (inv.berry > 0) {
    inv.berry -= 1;
    world.hunger = Math.min(NEEDS.hungerMax, world.hunger + NEEDS.berryFood);
    world.hp = Math.min(NEEDS.healthMax, world.hp + NEEDS.berryHeal);
    floatText(world, world.player.x, world.player.y - 44, `+${NEEDS.berryFood} hunger`, '#e87ea1');
    return true;
  }
  if (inv.mushroom > 0) {
    inv.mushroom -= 1;
    world.hunger = Math.min(NEEDS.hungerMax, world.hunger + NEEDS.mushroomFood);
    floatText(world, world.player.x, world.player.y - 44, `+${NEEDS.mushroomFood} hunger`, '#c99df2');
    return true;
  }
  toast(world, 'No food — gather berries or hunt wolves');
  return false;
}

/** Resolve one simulation step. `input` is {x, y, sprint, gather, swing, eat, recipe, pause}. */
export function step(world, dt, input) {
  if (world.screen !== 'play' || world.over || world.win) return 0;
  world.time += dt;
  const p = world.player;
  const prevPhase = world.phase;

  // ---- clock ----
  world.dayTime += dt;
  if (world.dayTime >= DAY_LENGTH) {
    world.dayTime -= DAY_LENGTH;
    world.day += 1;
    world.nightsSurvived += 1;
    world.wolvesSpawnedTonight = 0;
    world.impsSpawnedTonight = 0;
    if (world.day > NIGHTS_TO_WIN + 1) {
      world.win = true;
      world.screen = 'win';
      return EVENT_WIN;
    }
    world.score += SCORE.day;
    banner(world, `Day ${world.day} — you survived the night`, `+${SCORE.day} score`);
  }
  world.phase = phaseAt(world.dayTime);

  // ---- phase transitions: dusk brings the hunt, night brings the siege ----
  if (world.phase !== prevPhase) {
    if (world.phase === 'dusk') {
      banner(world, 'Dusk — the wolves are waking', 'Build a campfire or ready your axe');
      spawnWave(world);
    } else if (world.phase === 'night') {
      banner(world, `Night ${world.day} — stay in the light`, world.mode === 'siege' ? 'The imps are coming for your fire!' : 'Wolves hunt in the dark');
      spawnWave(world);
    } else if (world.phase === 'dawn') {
      banner(world, `Dawn of day ${world.day}`, 'The forest breathes again');
    }
  }

  // ---- weather: an occasional rain shower ----
  world.weather.nextRoll -= dt;
  if (world.weather.nextRoll <= 0) {
    world.weather.nextRoll = 45 + Math.random() * 50;
    if (Math.random() < 0.35 && world.phase !== 'night') {
      world.weather.rain = 1;
      world.weather.rainT = 8 + Math.random() * 8;
      toast(world, 'Rain — the fire sputters, keep it fed');
    }
  }
  if (world.weather.rainT > 0) {
    world.weather.rainT -= dt;
    if (world.weather.rainT <= 0) world.weather.rain = 0;
  }

  // ---- player movement ----
  const moving = input.x !== 0 || input.y !== 0;
  p.moving = moving;
  const speed = (input.sprint && world.hunger > 0 ? PLAYER.sprintSpeed : PLAYER.walkSpeed);
  p.sprint = input.sprint && moving;
  if (moving) {
    const len = Math.hypot(input.x, input.y) || 1;
    p.dirX = input.x / len;
    p.dirY = input.y / len;
    p.x += (input.x / len) * speed * dt;
    p.y += (input.y / len) * speed * dt;
    p.bob += dt * (p.sprint ? 13 : 10);
  }
  p.x = clamp(p.x, 40, WORLD.width - 40);
  p.y = clamp(p.y, 56, WORLD.height - 40);
  // Collide with nodes and walls: push the player out of solid circles.
  for (const node of world.nodes) {
    const r = nodeRadius(node) * 0.8 + PLAYER.radius;
    const d2 = dist2(p.x, p.y, node.x, node.y);
    if (d2 < r * r && d2 > 0.01) {
      const d = Math.sqrt(d2);
      p.x = node.x + ((p.x - node.x) / d) * r;
      p.y = node.y + ((p.y - node.y) / d) * r;
    }
  }
  for (const s of world.structures) {
    if (s.kind !== 'wall' && s.kind !== 'shelter') continue;
    const r = (s.kind === 'wall' ? 24 : 44) + PLAYER.radius - 6;
    const d2 = dist2(p.x, p.y, s.x, s.y);
    if (d2 < r * r && d2 > 0.01) {
      const d = Math.sqrt(d2);
      p.x = s.x + ((p.x - s.x) / d) * r;
      p.y = s.y + ((p.y - s.y) / d) * r;
    }
  }
  if (p.invuln > 0) p.invuln -= dt;
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.swingT > 0) p.swingT -= dt;

  // ---- needs: hunger drains, starvation bites, fire and shelter heal ----
  world.hunger = Math.max(0, world.hunger - NEEDS.hungerDrain * (p.sprint ? NEEDS.sprintHungerMult : 1) * dt);
  const nearFire = nearestStructure(world, p.x, p.y, 150, 'campfire');
  const nearLitFire = nearFire && nearFire.lit && nearFire.fuel > 0;
  world.fireNear = !!nearLitFire;
  const inShelter = nearestStructure(world, p.x, p.y, 52, 'shelter');
  world.shelterNear = !!inShelter;
  if (world.hunger <= 0) {
    world.hp -= NEEDS.starveDamage * dt;
    if (Math.random() < dt * 0.5) toast(world, 'Starving! Eat something — press X');
  } else if (nearLitFire) {
    world.hp = Math.min(NEEDS.healthMax, world.hp + NEEDS.fireRegen * dt);
  }
  if (inShelter && world.hunger > 0) {
    world.hp = Math.min(NEEDS.healthMax, world.hp + NEEDS.shelterRegen * dt);
    world.hunger = Math.max(0, world.hunger - NEEDS.hungerDrain * 0.25 * dt);
  }

  // ---- gathering: hold E by a node; the axe (Space) chops trees and rocks too ----
  const target = nearestNode(world, p.x, p.y, PLAYER.gatherRange + 14);
  p.gatherTarget = target;
  if (input.gather && target && p.swingT <= 0) {
    p.gatherT += dt;
    if (Math.random() < dt * 8) {
      const col = target.kind === 'rock' ? '#b9b9c0' : target.kind === 'berryBush' ? '#e87ea1' : '#d8a05c';
      burst(world, target.x, target.y - 10, 1, col, 'chip', 60);
    }
    if (p.gatherT >= PLAYER.gatherTime) {
      p.gatherT = 0;
      harvestNode(world, target);
    }
  } else {
    p.gatherT = Math.max(0, p.gatherT - dt * 2);
  }

  // ---- axe swing: hits nodes and threats in front of the player ----
  if (input.swing && p.swingCd <= 0) {
    p.swingCd = PLAYER.swingCooldown;
    p.swingT = 0.28;
    swingHit(world);
  }

  // ---- eat / build ----
  if (input.eat) eatFood(world);
  if (input.recipe) tryRecipe(world, input.recipe);

  // ---- campfire fuel burns down; feed it with E when close ----
  for (const s of world.structures) {
    if (s.kind === 'campfire' && s.lit && s.fuel > 0) {
      s.fuel -= dt * (world.weather.rain > 0 ? 1.6 : 1);
      if (Math.random() < dt * 8) {
        world.particles.push({
          kind: 'ember', x: s.x + (Math.random() - 0.5) * 18, y: s.y - 8,
          vx: (Math.random() - 0.5) * 12, vy: -40 - Math.random() * 30,
          life: 0.7 + Math.random() * 0.6, maxLife: 1.3, size: 2 + Math.random() * 3, color: Math.random() < 0.5 ? '#ff9a2e' : '#ffd23e',
        });
      }
      if (Math.random() < dt * 2) {
        world.particles.push({
          kind: 'smoke', x: s.x + (Math.random() - 0.5) * 10, y: s.y - 14,
          vx: (Math.random() - 0.5) * 8, vy: -26,
          life: 1.6, maxLife: 1.6, size: 5 + Math.random() * 4, color: 'rgba(120,120,130,0.35)',
        });
      }
      if (s.fuel <= 0) {
        s.lit = false;
        toast(world, 'Your campfire burned out! Feed it wood (E) to relight');
      }
    }
  }
  if (input.gather) {
    const fire = nearestStructure(world, p.x, p.y, 70, 'campfire');
    if (fire && !fire.lit && world.inventory.wood >= 1) {
      world.inventory.wood -= 1;
      fire.lit = true;
      fire.fuel = 120;
      burst(world, fire.x, fire.y, 10, '#ff9a2e', 'ember', 70);
      toast(world, 'Campfire relit');
    } else if (fire && fire.lit && fire.fuel < 200 && world.inventory.wood >= 1) {
      world.inventory.wood -= 1;
      fire.fuel = Math.min(240, fire.fuel + 60);
      floatText(world, fire.x, fire.y - 30, '+fuel', '#ff9a2e');
    }
  }

  // ---- threats: wolves and imps think and move ----
  updateThreats(world, dt);

  // ---- ambient animals graze and flee ----
  updateAnimals(world, dt);

  // ---- particles and floating text age out ----
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const pt = world.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) { world.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.kind === 'ember') pt.vy -= 12 * dt;
    if (pt.kind === 'leaf') { pt.vx += Math.sin(world.time * 2 + pt.life * 6) * 6 * dt; pt.vy = Math.abs(pt.vy) * 0.4 + 12; }
  }
  // Leaves drift down in the day, embers rise at night — ambient life in every frame.
  if (Math.random() < dt * (world.phase === 'night' ? 2 : 7)) {
    const cx = p.x + (Math.random() - 0.5) * 900;
    const cy = p.y - 360 + Math.random() * 120;
    world.particles.push({
      kind: 'leaf', x: clamp(cx, 20, WORLD.width - 20), y: clamp(cy, 30, WORLD.height - 20),
      vx: (Math.random() - 0.5) * 14, vy: 18 + Math.random() * 14,
      life: 5, maxLife: 5, size: 4 + Math.random() * 3,
      color: world.mode === 'siege' ? '#c96a2e' : '#7fae4e',
    });
  }

  // ---- toasts and banners age out ----
  for (let i = world.toasts.length - 1; i >= 0; i -= 1) {
    world.toasts[i].t -= dt;
    if (world.toasts[i].t <= 0) world.toasts.splice(i, 1);
  }
  if (world.banner) {
    world.banner.t -= dt;
    if (world.banner.t <= 0) world.banner = null;
  }

  // ---- death ----
  if (world.hp <= 0 && !world.over) {
    world.hp = 0;
    world.over = true;
    world.screen = 'over';
    world.player.dead = true;
    return EVENT_OVER;
  }
  return 0;
}

function harvestNode(world, node) {
  const spec = NODE[node.kind];
  node.hp -= 1;
  world.stats.chops += 1;
  burst(world, node.x, node.y - 12, 8, node.kind === 'rock' ? '#b9b9c0' : '#d8a05c', 'chip', 110);
  for (const [kind, n] of Object.entries(spec.yield)) {
    addItem(world, kind, n);
    world.gathered += n;
    world.score += SCORE.gather * n;
    floatText(world, node.x + (Math.random() - 0.5) * 30, node.y - 34, `+${n} ${kind}`, '#ffe9a8');
  }
  if (node.hp <= 0) {
    const idx = world.nodes.indexOf(node);
    if (idx >= 0) world.nodes.splice(idx, 1);
    if (node.kind === 'tree' || node.kind === 'pine') {
      world.decor.stumps.push({ x: node.x, y: node.y, r: 12 });
      burst(world, node.x, node.y - 20, 16, '#8a6a42', 'chip', 140);
    }
  }
}

function swingHit(world) {
  const p = world.player;
  const reach = PLAYER.swingRange;
  // Nodes: chop trees and crack rocks with the axe.
  const node = nearestNode(world, p.x + p.dirX * 40, p.y + p.dirY * 40, reach);
  if (node && (node.kind === 'tree' || node.kind === 'pine' || node.kind === 'rock')) {
    harvestNode(world, node);
  }
  // Threats: anything in the swing arc takes a hit.
  for (const w of world.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d > reach + w.radius) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x) - Math.atan2(p.dirY, p.dirX);
    const norm = Math.atan2(Math.sin(ang), Math.cos(ang));
    if (Math.abs(norm) > PLAYER.swingArc) continue;
    w.hp -= PLAYER.axeDamage;
    w.x += Math.cos(Math.atan2(w.y - p.y, w.x - p.x)) * 26;
    w.y += Math.sin(Math.atan2(w.y - p.y, w.x - p.x)) * 26;
    w.stagger = 0.35;
    burst(world, w.x, w.y, 8, '#e5534b', 'hit', 120);
    if (w.hp <= 0) killThreat(world, w);
  }
}

function killThreat(world, w) {
  const idx = world.wolves.indexOf(w);
  if (idx >= 0) world.wolves.splice(idx, 1);
  const spec = w.kind === 'dire' ? DIRE_WOLF : w.kind === 'imp' ? IMP : WOLF;
  world.kills += 1;
  world.score += spec.score;
  burst(world, w.x, w.y, 16, w.kind === 'imp' ? '#ff7a1e' : '#9aa0ab', 'hit', 150);
  floatText(world, w.x, w.y - 26, `+${spec.score}`, '#ffe9a8');
  if (spec.meatDrop) {
    addItem(world, 'meat', spec.meatDrop);
    floatText(world, w.x, w.y - 46, `+${spec.meatDrop} meat`, '#ffb35c');
  }
  if (w.kind === 'dire') toast(world, 'Dire wolf slain! The forest fears you a little');
}

/** How many threats the night should hold, by night number and mode. */
function waveSize(world) {
  if (world.mode === 'siege') return Math.min(3 + world.day, 7);
  return Math.min(2 + world.day, 6);
}

function spawnOne(world) {
  const p = world.player;
  const a = Math.random() * TAU;
  const r = 520 + Math.random() * 260;
  const x = clamp(p.x + Math.cos(a) * r, 60, WORLD.width - 60);
  const y = clamp(p.y + Math.sin(a) * r, 80, WORLD.height - 60);
  if (world.mode === 'siege') {
    world.wolves.push({ kind: 'imp', x, y, hp: IMP.hp, biteCd: 0, stagger: 0, phase: Math.random() * TAU, target: 'fire' });
    world.impsSpawnedTonight += 1;
  } else {
    world.wolves.push({ kind: 'wolf', x, y, hp: WOLF.hp, biteCd: 0, stagger: 0, phase: Math.random() * TAU, target: 'player' });
    world.wolvesSpawnedTonight += 1;
  }
}

function spawnWave(world) {
  const p = world.player;
  const count = waveSize(world);
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * TAU;
    const r = 520 + Math.random() * 260;
    const x = clamp(p.x + Math.cos(a) * r, 60, WORLD.width - 60);
    const y = clamp(p.y + Math.sin(a) * r, 80, WORLD.height - 60);
    if (world.mode === 'siege') {
      world.wolves.push({ kind: 'imp', x, y, hp: IMP.hp, biteCd: 0, stagger: 0, phase: Math.random() * TAU, target: 'fire' });
      world.impsSpawnedTonight += 1;
    } else {
      const dire = world.day >= 3 && i === 0;
      const spec = dire ? DIRE_WOLF : WOLF;
      world.wolves.push({ kind: dire ? 'dire' : 'wolf', x, y, hp: spec.hp, biteCd: 0, stagger: 0, phase: Math.random() * TAU, target: 'player' });
      world.wolvesSpawnedTonight += 1;
    }
  }
}

function updateThreats(world, dt) {
  const p = world.player;
  // One more trickles in while the night is young — never a whole wave at once.
  if (world.phase === 'night' && world.wolves.length < waveSize(world) && Math.random() < dt * 0.25) {
    spawnOne(world);
  }
  const litFires = world.structures.filter((s) => s.kind === 'campfire' && s.lit && s.fuel > 0);
  for (let i = world.wolves.length - 1; i >= 0; i -= 1) {
    const w = world.wolves[i];
    const spec = w.kind === 'dire' ? DIRE_WOLF : w.kind === 'imp' ? IMP : WOLF;
    if (w.stagger > 0) { w.stagger -= dt; continue; }
    if (w.biteCd > 0) w.biteCd -= dt;
    // Imps hunt the campfire; wolves hunt the player, but keep out of the firelight.
    let tx = p.x;
    let ty = p.y;
    if (w.kind === 'imp') {
      const fire = litFires[0];
      if (fire && Math.hypot(p.x - w.x, p.y - w.y) > 130) { tx = fire.x; ty = fire.y; }
    }
    const d = Math.hypot(tx - w.x, ty - w.y);
    const speed = spec.speed * (world.phase === 'night' ? 1.15 : 1);
    if (d > 4) {
      w.x += ((tx - w.x) / d) * speed * dt;
      w.y += ((ty - w.y) / d) * speed * dt;
    }
    w.phase += dt * 6;
    // Firelight repels wolves (not the dire alpha, not imps — they want the fire).
    if (w.kind === 'wolf') {
      for (const fire of litFires) {
        const fd = Math.hypot(fire.x - w.x, fire.y - w.y);
        if (fd < 120 && fd > 1) {
          w.x += ((w.x - fire.x) / fd) * 90 * dt;
          w.y += ((w.y - fire.y) / fd) * 90 * dt;
        }
      }
    }
    // Walls block threats: push them out of the wall circle.
    for (const s of world.structures) {
      if (s.kind !== 'wall') continue;
      const r = 26 + w.radius;
      const dd = Math.hypot(w.x - s.x, w.y - s.y);
      if (dd < r && dd > 0.01) {
        w.x = s.x + ((w.x - s.x) / dd) * r;
        w.y = s.y + ((w.y - s.y) / dd) * r;
        if (w.biteCd <= 0) {
          w.biteCd = 1.0;
          s.hp -= 8;
          burst(world, s.x, s.y, 6, '#d8a05c', 'chip', 90);
          if (s.hp <= 0) {
            world.structures.splice(world.structures.indexOf(s), 1);
            burst(world, s.x, s.y, 14, '#8a6a42', 'chip', 130);
          }
        }
      }
    }
    // Bite the player on contact.
    const pd = Math.hypot(p.x - w.x, p.y - w.y);
    if (pd < w.radius + PLAYER.radius + 4 && p.invuln <= 0 && w.biteCd <= 0) {
      w.biteCd = spec.biteCooldown;
      world.hp -= spec.biteDamage;
      p.invuln = PLAYER.invulnerable;
      p.hurtT = 0.5;
      burst(world, p.x, p.y, 10, '#e5534b', 'hit', 130);
      floatText(world, p.x, p.y - 44, `-${spec.biteDamage}`, '#ff7a7a');
      if (Math.random() < 0.5) toast(world, w.kind === 'imp' ? 'An ember imp bit you!' : 'A wolf bit you! Get to the fire!');
    }
    // Imps chew the campfire itself.
    if (w.kind === 'imp') {
      for (const fire of litFires) {
        const fd = Math.hypot(fire.x - w.x, fire.y - w.y);
        if (fd < 40 && w.biteCd <= 0) {
          w.biteCd = IMP.biteCooldown;
          fire.hp -= IMP.fireDamage;
          fire.fuel = Math.max(0, fire.fuel - 25);
          burst(world, fire.x, fire.y, 8, '#ff7a1e', 'ember', 100);
          if (fire.hp <= 0 || fire.fuel <= 0) {
            fire.lit = false;
            toast(world, 'An imp smothered your campfire! Relight it — press E by the stones');
          }
        }
      }
    }
    // Threats that wander too far off at dawn slink away.
    if (world.phase === 'day' && Math.random() < dt * 0.05) {
      world.wolves.splice(i, 1);
    }
  }
}

function updateAnimals(world, dt) {
  const p = world.player;
  for (const a of world.animals) {
    a.bob += dt * 6;
    const pd = Math.hypot(p.x - a.x, p.y - a.y);
    if (pd < 130 || a.flee > 0) {
      a.flee = 1.2;
      const fleeA = Math.atan2(a.y - p.y, a.x - p.x);
      const speed = a.kind === 'rabbit' ? 190 : 150;
      a.x += Math.cos(fleeA) * speed * dt;
      a.y += Math.sin(fleeA) * speed * dt;
      a.dir = fleeA;
    } else {
      a.graze -= dt;
      if (a.graze <= 0) {
        a.graze = 2 + Math.random() * 4;
        a.dir = Math.random() * TAU;
      }
      const speed = a.kind === 'rabbit' ? 26 : 18;
      a.x += Math.cos(a.dir) * speed * dt;
      a.y += Math.sin(a.dir) * speed * dt;
    }
    if (a.flee > 0) a.flee -= dt;
    a.x = clamp(a.x, 50, WORLD.width - 50);
    a.y = clamp(a.y, 60, WORLD.height - 50);
  }
  for (const b of world.birds) {
    b.x += b.vx * dt;
    b.phase += dt * 8;
    if (b.x < -40) { b.x = WORLD.width + 30; b.y = 60 + Math.random() * 360; }
    if (b.x > WORLD.width + 40) { b.x = -30; b.y = 60 + Math.random() * 360; }
  }
  // Ducks drift slowly around the pond, turning now and then.
  const pond = world.decor.pond;
  for (const d of world.decor.ducks) {
    d.phase += dt * 0.5;
    if (Math.random() < dt * 0.2) d.dir += (Math.random() - 0.5) * 1.6;
    d.x += Math.cos(d.dir) * d.speed * dt;
    d.y += Math.sin(d.dir) * d.speed * dt;
    const px = (d.x - pond.x) / (pond.rx - 20);
    const py = (d.y - pond.y) / (pond.ry - 16);
    if (px * px + py * py > 1) d.dir += Math.PI * 0.9;
  }
}

/** Reset a world to a fresh day-1 run (same seed, same forest). */
export function resetWorld(world) {
  const fresh = createWorld(world.seed, world.theme.id);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  world.screen = 'play';
}
