// The screenshot scenes behind ?shot=day|night|build|fight. Each one sets up a real game
// state — a stocked inventory, a lit campfire, wolves on the hunt, a forager mid-chop —
// then plays the real rules forward for a couple of seconds, so the frame is what the
// game genuinely looks like at that moment. The phase is set directly (no transition
// triggers), the threats are placed at fixed offsets, and the seed is fixed, so the same
// shot always renders the same frame.

import { STEP, NEEDS } from './config.js';
import { step, phaseAt, addItem } from './world.js';

const IDLE = { x: 0, y: 0, sprint: false, gather: false, swing: false, eat: false, recipe: null, pause: false, mute: false, start: false, restart: false };

function run(world, seconds, input) {
  const frames = Math.round(seconds / STEP);
  for (let i = 0; i < frames; i += 1) step(world, STEP, input || IDLE);
}

function setClock(world, dayTime, day) {
  world.dayTime = dayTime;
  world.day = day || 1;
  world.phase = phaseAt(dayTime);
}

function stock(world, items) {
  for (const [k, v] of Object.entries(items)) world.inventory[k] = v;
}

function placePlayer(world, x, y, dirX, dirY) {
  world.player.x = x;
  world.player.y = y;
  world.player.dirX = dirX;
  world.player.dirY = dirY;
}

function buildFire(world, x, y, fuel) {
  world.structures.push({ kind: 'campfire', x, y, hp: 100, maxHp: 100, lit: true, fuel: fuel || 220, born: world.time });
}

function buildTorch(world, x, y) {
  world.structures.push({ kind: 'torch', x, y, hp: 100, maxHp: 100, lit: true, fuel: 0, born: world.time });
}

function buildWall(world, x, y) {
  world.structures.push({ kind: 'wall', x, y, hp: 40, maxHp: 40, lit: false, fuel: 0, born: world.time });
}

function buildShelter(world, x, y) {
  world.structures.push({ kind: 'shelter', x, y, hp: 100, maxHp: 100, lit: false, fuel: 0, born: world.time });
}

function spawnWolf(world, x, y, kind) {
  const dire = kind === 'dire';
  world.wolves.push({
    kind: kind || 'wolf', x, y,
    hp: dire ? 6 : 3, biteCd: 0, stagger: 0, phase: 1.3, target: 'player',
  });
}

function spawnImp(world, x, y) {
  world.wolves.push({ kind: 'imp', x, y, hp: 2, biteCd: 0, stagger: 0, phase: 2.1, target: 'fire' });
}

function clean(world) {
  world.toasts = [];
  world.banner = null;
  world.weather.rain = 0;
  world.weather.rainT = 0;
}

/**
 * Find a clearing near (cx, cy): a point with no tree, rock or bush within `r`, clear
 * of the pond, so staged scenes are never half-hidden behind a canopy.
 */
function findClearing(world, cx, cy, r) {
  const pond = world.decor.pond;
  for (let ring = 0; ring < 10; ring += 1) {
    for (let a = 0; a < 8; a += 1) {
      const ang = (a / 8) * Math.PI * 2 + ring * 0.4;
      const x = cx + Math.cos(ang) * ring * 55;
      const y = cy + Math.sin(ang) * ring * 55;
      if (x < 120 || y < 120 || x > 2440 || y > 1480) continue;
      const pdx = (x - pond.x) / (pond.rx + 60);
      const pdy = (y - pond.y) / (pond.ry + 60);
      if (pdx * pdx + pdy * pdy < 1) continue;
      let clear = true;
      for (const node of world.nodes) {
        const dx = node.x - x;
        const dy = node.y - y;
        if (dx * dx + dy * dy < r * r) { clear = false; break; }
      }
      if (clear) return { x, y };
    }
  }
  return { x: cx, y: cy };
}

/**
 * Stage the named scene on `world` and return the screen to draw ('play').
 * day: mid-day gathering by the pond. night: deep night at the campfire with wolves
 * closing in. build: dusk, a camp taking shape — fire, walls, shelter, torch.
 * fight: night combat, axe mid-swing, a dire wolf behind.
 */
export function stageShot(name, world) {
  world.screen = 'play';
  const siege = world.mode === 'siege';
  if (name === 'night') {
    setClock(world, 150, 1);
    world.hp = 78;
    world.hunger = 64;
    world.score = 342;
    world.kills = 2;
    world.gathered = 41;
    world.built = 3;
    stock(world, { wood: 8, stone: 5, fiber: 6, berry: 4, mushroom: 2, meat: 1, torch: 2, bandage: 1 });
    const c = findClearing(world, 1420, 920, 170);
    placePlayer(world, c.x - 70, c.y + 60, -0.6, -0.8);
    buildFire(world, c.x + 40, c.y - 20, 210);
    buildTorch(world, c.x - 170, c.y - 90);
    buildTorch(world, c.x + 180, c.y + 120);
    if (siege) {
      spawnImp(world, c.x - 290, c.y - 160);
      spawnImp(world, c.x + 300, c.y + 170);
      spawnWolf(world, c.x - 240, c.y + 210);
    } else {
      spawnWolf(world, c.x - 290, c.y - 160);
      spawnWolf(world, c.x + 300, c.y + 170);
      spawnWolf(world, c.x - 240, c.y + 210);
    }
    clean(world);
    run(world, 0.9);
    return 'play';
  }
  if (name === 'build') {
    setClock(world, 114, 1);
    world.hp = 92;
    world.hunger = 71;
    world.score = 268;
    world.kills = 1;
    world.gathered = 58;
    world.built = 5;
    stock(world, { wood: 11, stone: 6, fiber: 5, berry: 6, mushroom: 1, meat: 0, torch: 3, bandage: 2 });
    const c = findClearing(world, 900, 1000, 190);
    placePlayer(world, c.x + 60, c.y + 100, -0.8, -0.6);
    buildFire(world, c.x - 30, c.y - 40, 230);
    buildTorch(world, c.x - 130, c.y - 110);
    buildWall(world, c.x + 110, c.y - 60);
    buildWall(world, c.x + 130, c.y + 40);
    buildShelter(world, c.x - 110, c.y + 90);
    clean(world);
    run(world, 1.4);
    return 'play';
  }
  if (name === 'fight') {
    setClock(world, 152, 2);
    world.hp = 42;
    world.hunger = 48;
    world.score = 615;
    world.kills = 5;
    world.gathered = 63;
    world.built = 4;
    stock(world, { wood: 4, stone: 2, fiber: 3, berry: 2, mushroom: 0, meat: 2, torch: 1, bandage: 1 });
    const c = findClearing(world, 1420, 920, 190);
    placePlayer(world, c.x, c.y, 0.9, 0.3);
    buildFire(world, c.x - 190, c.y + 150, 180);
    buildTorch(world, c.x + 230, c.y - 150);
    if (siege) {
      spawnImp(world, c.x + 74, c.y + 26);
      spawnImp(world, c.x - 270, c.y - 180);
      spawnWolf(world, c.x + 300, c.y + 190, 'dire');
      spawnWolf(world, c.x + 210, c.y - 230);
    } else {
      spawnWolf(world, c.x + 74, c.y + 26);
      spawnWolf(world, c.x - 270, c.y - 180);
      spawnWolf(world, c.x + 300, c.y + 190, 'dire');
      spawnWolf(world, c.x + 210, c.y - 230);
    }
    // The closest wolf is one hit from death, so the swing finishes it — and
    // three threats are still on screen after the kill.
    world.wolves[0].hp = 1;
    clean(world);
    run(world, 0.12, { ...IDLE, swing: true });
    run(world, 0.1);
    return 'play';
  }
  // day (default): mid-morning gathering in the deep forest, axe in a tree.
  setClock(world, 62, 1);
  world.hp = 100;
  world.hunger = 82;
  world.score = 148;
  world.kills = 0;
  world.gathered = 24;
  world.built = 0;
  stock(world, { wood: 6, stone: 4, fiber: 3, berry: 5, mushroom: 1, meat: 0, torch: 0, bandage: 0 });
  // Stand beside the nearest tree to a dense patch of forest and chop it for real.
  let tree = null;
  let best = Infinity;
  for (const node of world.nodes) {
    if (node.kind !== 'tree' && node.kind !== 'pine') continue;
    const d = (node.x - 1500) * (node.x - 1500) + (node.y - 1050) * (node.y - 1050);
    if (d < best) { best = d; tree = node; }
  }
  if (tree) {
    placePlayer(world, tree.x + 48, tree.y + 28, -0.9, -0.4);
    world.player.gatherTarget = tree;
  } else {
    placePlayer(world, 1500, 1050, -0.9, -0.4);
  }
  clean(world);
  run(world, 1.6, { ...IDLE, gather: true });
  return 'play';
}
