// Glimmerwood entry point: the loop, the screens, and the screenshot mode.
// Played live it runs the title screen, then the game; with ?shot=day|night|build|fight
// (and ?theme=ember for the ember theme, ?seed=N for a different forest) it stages that
// scene and holds it, so a screenshot is a real frame of the real game.

import { VIEW, STEP, BEST_KEY, DEFAULT_THEME } from './config.js';
import { createWorld, step, resetWorld, EVENT_OVER, EVENT_WIN, toast, banner } from './world.js';
import { render, buildGround } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';
import { sfx, setMuted, isMuted, fireAmbience, unlockAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const themeId = params.get('theme') || DEFAULT_THEME;
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const world = createWorld(seed, themeId);
try {
  world.best = Number(localStorage.getItem(BEST_KEY) || 0);
} catch {
  world.best = 0;
}
buildGround(world);

const input = createInput();
let paused = false;
let last = performance.now();
let acc = 0;

if (shotName) {
  stageShot(shotName, world);
  world.screen = 'play';
  render(ctx, world);
  document.title = `Glimmerwood — shot ${shotName} (${world.theme.label})`;
} else {
  world.screen = 'title';
  toast(world, 'Press Enter — the forest is waiting');
  requestAnimationFrame(frame);
}

function saveBest() {
  if (world.score > world.best) {
    world.best = world.score;
    try { localStorage.setItem(BEST_KEY, String(world.best)); } catch { /* private mode */ }
  }
}

function announce() {
  const p = world.player;
  statusEl.textContent = world.screen === 'title'
    ? 'Glimmerwood title screen. Press Enter to play.'
    : `Day ${world.day}, ${world.phase}. Health ${Math.ceil(world.hp)}, hunger ${Math.ceil(world.hunger)}, score ${world.score}.`;
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  // Mute and pause are global, whatever the screen.
  if (input.mute) { setMuted(!isMuted()); }
  if (input.pause && world.screen === 'play') {
    paused = !paused;
    toast(world, paused ? 'Paused — press P to resume' : 'Back to the forest');
  }
  if (world.screen === 'title') {
    world.time += dt;
    if (input.start) {
      unlockAudio();
      world.screen = 'play';
      world.time = 0;
      banner(world, 'Day 1 — gather before dark', 'Chop trees (E), mine stone, pick berries. Build a campfire with 1.');
      sfx.dawn();
    }
    render(ctx, world);
    input.consume();
    return;
  }
  if (world.screen === 'over' || world.screen === 'win') {
    world.time += dt;
    if (input.restart) {
      resetWorld(world);
      buildGround(world);
      world.screen = 'play';
      banner(world, 'Day 1 — gather before dark', 'Chop trees (E), mine stone, pick berries. Build a campfire with 1.');
    }
    render(ctx, world);
    input.consume();
    return;
  }
  if (paused) {
    render(ctx, world);
    ctx.fillStyle = 'rgba(8, 14, 10, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    input.consume();
    return;
  }
  // Fixed-step simulation, then one render.
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 8) {
    const prevPhase = world.phase;
    const event = step(world, STEP, input);
    acc -= STEP;
    guard += 1;
    if (world.phase !== prevPhase) {
      if (world.phase === 'night') sfx.night();
      else if (world.phase === 'dawn') sfx.dawn();
      else if (world.phase === 'dusk') sfx.growl();
    }
    if (event === EVENT_OVER) { saveBest(); sfx.lose(); break; }
    if (event === EVENT_WIN) { saveBest(); sfx.win(); break; }
  }
  fireAmbience(world.fireNear && world.screen === 'play', dt);
  render(ctx, world);
  announce();
  input.consume();
}
