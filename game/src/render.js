// Glimmerwood renderer: everything the player sees. The ground is pre-rendered once per
// world (grass, flowers, pond, logs) onto an offscreen canvas; each frame draws the camera
// slice of it, then trees, creatures, structures and the player sorted by depth, then the
// day/night lighting, then the HUD. Nothing here loads a file — all art is drawn in code.

import { VIEW, WORLD, FONT, PHASE, DAY_LENGTH, RECIPES, INVENTORY, ITEM_NAMES, NEEDS } from './config.js';
import { darknessAt, phaseAt } from './world.js';

const TAU = Math.PI * 2;

/** Pre-render the static ground layer for a world (grass, dirt, flowers, pond, logs). */
export function buildGround(world) {
  const t = world.theme;
  const c = document.createElement('canvas');
  c.width = WORLD.width;
  c.height = WORLD.height;
  const g = c.getContext('2d');
  g.fillStyle = t.ground;
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  // Large soft blotches so the ground is never a flat slab of colour.
  for (let i = 0; i < 260; i += 1) {
    const x = Math.random() * WORLD.width;
    const y = Math.random() * WORLD.height;
    const r = 30 + Math.random() * 90;
    g.fillStyle = Math.random() < 0.5 ? t.groundDark : t.groundLight;
    g.globalAlpha = 0.10 + Math.random() * 0.12;
    g.beginPath();
    g.ellipse(x, y, r, r * 0.6, Math.random() * TAU, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  for (const p of world.decor.patches) {
    g.fillStyle = t.dirt;
    g.globalAlpha = p.a;
    g.beginPath();
    g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  // The pond, with a sandy shore ring and a deep centre.
  const pond = world.decor.pond;
  g.fillStyle = '#c9b078';
  g.beginPath();
  g.ellipse(pond.x, pond.y, pond.rx + 16, pond.ry + 12, 0, 0, TAU);
  g.fill();
  g.fillStyle = t.pondDeep;
  g.beginPath();
  g.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, TAU);
  g.fill();
  g.fillStyle = t.pond;
  g.beginPath();
  g.ellipse(pond.x, pond.y, pond.rx - 26, pond.ry - 18, 0, 0, TAU);
  g.fill();
  // Lily pads on the water.
  for (const lily of world.decor.lilies) {
    g.fillStyle = '#3f7a34';
    g.beginPath();
    g.arc(lily.x, lily.y, lily.r, lily.a, lily.a + TAU * 0.85);
    g.closePath();
    g.fill();
    g.fillStyle = '#e87ea1';
    g.beginPath();
    g.arc(lily.x + 3, lily.y - 2, 3, 0, TAU);
    g.fill();
  }
  // Reeds around the pond edge.
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * TAU;
    const x = pond.x + Math.cos(a) * (pond.rx + 6);
    const y = pond.y + Math.sin(a) * (pond.ry + 5);
    g.strokeStyle = '#3f7a34';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (Math.random() - 0.5) * 8, y - 16 - Math.random() * 10);
    g.stroke();
  }
  // Fallen logs and stumps.
  for (const log of world.decor.logs) {
    g.save();
    g.translate(log.x, log.y);
    g.rotate(log.angle);
    g.fillStyle = '#6b4a2c';
    g.fillRect(-log.len / 2, -7, log.len, 14);
    g.fillStyle = '#8a6a42';
    g.beginPath();
    g.ellipse(-log.len / 2, 0, 4, 7, 0, 0, TAU);
    g.fill();
    g.restore();
  }
  for (const s of world.decor.stumps) {
    g.fillStyle = '#5d4126';
    g.beginPath();
    g.arc(s.x, s.y, s.r, 0, TAU);
    g.fill();
    g.fillStyle = '#a9805a';
    g.beginPath();
    g.arc(s.x, s.y, s.r - 3, 0, TAU);
    g.fill();
    g.strokeStyle = '#7a5c38';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(s.x, s.y, s.r - 7, 0, TAU);
    g.stroke();
  }
  // Grass tufts and flowers — the dense, alive carpet.
  for (const tuft of world.decor.tufts) {
    g.strokeStyle = tuft.hue < 0.5 ? t.grass : t.groundLight;
    g.lineWidth = 1.6;
    g.beginPath();
    for (let b = -1; b <= 1; b += 1) {
      g.moveTo(tuft.x + b * 3, tuft.y);
      g.lineTo(tuft.x + b * 4, tuft.y - 7 * tuft.s);
    }
    g.stroke();
  }
  for (const f of world.decor.flowers) {
    g.fillStyle = t.flower[f.c];
    g.beginPath();
    g.arc(f.x, f.y, 3.2 * f.s, 0, TAU);
    g.fill();
    g.fillStyle = '#ffd23e';
    g.beginPath();
    g.arc(f.x, f.y, 1.3 * f.s, 0, TAU);
    g.fill();
  }
  world.groundCanvas = c;
}

/** Where the camera sits, following the player and clamped to the world. */
export function cameraFor(world) {
  const p = world.player;
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2)),
  };
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function ellipse(g, x, y, rx, ry) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.fill();
}

/** The whole frame: world, lighting, HUD, and the title / over / win screens. */
export function render(g, world) {
  const t = world.theme;
  const cam = cameraFor(world);
  g.clearRect(0, 0, VIEW.width, VIEW.height);
  // Ground slice.
  if (world.groundCanvas) {
    g.drawImage(world.groundCanvas, cam.x, cam.y, VIEW.width, VIEW.height, 0, 0, VIEW.width, VIEW.height);
  } else {
    g.fillStyle = t.ground;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  drawPondShimmer(g, world, cam);
  drawDucks(g, world, cam);
  // Everything that stands on the ground, sorted by depth so near things overlap far ones.
  const drawables = [];
  for (const node of world.nodes) drawables.push({ y: node.y, kind: 'node', node });
  for (const s of world.structures) drawables.push({ y: s.y, kind: 'structure', s });
  for (const a of world.animals) drawables.push({ y: a.y, kind: 'animal', a });
  for (const w of world.wolves) drawables.push({ y: w.y, kind: 'wolf', w });
  drawables.push({ y: world.player.y, kind: 'player' });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) {
    if (d.kind === 'node') drawNode(g, world, d.node, cam);
    else if (d.kind === 'structure') drawStructure(g, world, d.s, cam);
    else if (d.kind === 'animal') drawAnimal(g, world, d.a, cam);
    else if (d.kind === 'wolf') drawWolf(g, world, d.w, cam);
    else drawPlayer(g, world, cam);
  }
  drawParticles(g, world, cam);
  drawRain(g, world, cam);
  drawLighting(g, world, cam);
  drawHud(g, world, cam);
  if (world.screen === 'title') drawTitle(g, world);
  if (world.screen === 'over') drawEnd(g, world, false);
  if (world.screen === 'win') drawEnd(g, world, true);
  // Hurt flash and low-health pulse.
  const p = world.player;
  if (p.hurtT > 0) {
    g.fillStyle = `rgba(229, 83, 75, ${Math.min(0.35, p.hurtT * 0.5)})`;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (world.hp > 0 && world.hp < 28 && world.screen === 'play') {
    const pulse = 0.10 + 0.08 * Math.sin(world.time * 5);
    g.fillStyle = `rgba(180, 20, 20, ${pulse})`;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function drawDucks(g, world, cam) {
  for (const d of world.decor.ducks) {
    const x = d.x - cam.x;
    const y = d.y - cam.y;
    if (x < -30 || x > VIEW.width + 30 || y < -30 || y > VIEW.height + 30) continue;
    const flip = Math.cos(d.dir) < 0 ? -1 : 1;
    const bob = Math.sin(world.time * 2 + d.phase) * 1.5;
    g.fillStyle = 'rgba(255,255,255,0.2)';
    g.beginPath();
    g.ellipse(x, y + 5, 12, 3, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#8a6a42';
    g.beginPath();
    g.ellipse(x, y + bob * 0.4, 11, 7, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#5d8a3a';
    g.beginPath();
    g.arc(x + 9 * flip, y - 5 + bob * 0.4, 5, 0, TAU);
    g.fill();
    g.fillStyle = '#ff9a2e';
    g.beginPath();
    g.moveTo(x + 13 * flip, y - 5 + bob * 0.4);
    g.lineTo(x + 17 * flip, y - 3 + bob * 0.4);
    g.lineTo(x + 13 * flip, y - 2 + bob * 0.4);
    g.closePath();
    g.fill();
    g.fillStyle = '#1a1a1a';
    g.beginPath();
    g.arc(x + 10 * flip, y - 6 + bob * 0.4, 1.2, 0, TAU);
    g.fill();
  }
}

function drawPondShimmer(g, world, cam) {
  const pond = world.decor.pond;
  const px = pond.x - cam.x;
  const py = pond.y - cam.y;
  if (px < -pond.rx - 40 || px > VIEW.width + pond.rx + 40 || py < -pond.ry - 40 || py > VIEW.height + pond.ry + 40) return;
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 3; i += 1) {
    const w = 40 + ((world.time * 14 + i * 47) % 150);
    g.globalAlpha = Math.max(0, 0.35 - w / 500);
    g.beginPath();
    g.ellipse(px, py, w, w * 0.55, 0, 0, TAU);
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** Trees, rocks, bushes and mushrooms — each with a shadow, a sway, and a damage bar. */
function drawNode(g, world, node, cam) {
  const t = world.theme;
  const x = node.x - cam.x;
  const y = node.y - cam.y;
  if (x < -90 || x > VIEW.width + 90 || y < -120 || y > VIEW.height + 90) return;
  const sway = Math.sin(world.time * node.swaySpeed + node.sway) * 2.5;
  const s = node.size;
  if (node.kind === 'tree') {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(g, x, y + 4, 26 * s, 9 * s);
    g.fillStyle = t.treeTrunk;
    g.fillRect(x - 5 * s, y - 34 * s, 10 * s, 38 * s);
    const cols = t.canopy;
    g.fillStyle = cols[node.canopy % 3];
    ellipse(g, x - 16 * s + sway, y - 52 * s, 24 * s, 20 * s);
    ellipse(g, x + 16 * s + sway, y - 52 * s, 24 * s, 20 * s);
    ellipse(g, x + sway, y - 66 * s, 26 * s, 22 * s);
    g.fillStyle = t.canopyLight;
    ellipse(g, x - 8 * s + sway, y - 72 * s, 13 * s, 9 * s);
  } else if (node.kind === 'pine') {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(g, x, y + 4, 22 * s, 8 * s);
    g.fillStyle = t.treeTrunk;
    g.fillRect(x - 4 * s, y - 20 * s, 8 * s, 24 * s);
    g.fillStyle = t.pine;
    for (let i = 0; i < 3; i += 1) {
      const w = (30 - i * 8) * s;
      const ty = y - (18 + i * 20) * s;
      g.beginPath();
      g.moveTo(x - w + sway, ty);
      g.lineTo(x + sway, ty - 26 * s);
      g.lineTo(x + w + sway, ty);
      g.closePath();
      g.fill();
    }
    g.fillStyle = t.pineLight;
    g.beginPath();
    g.moveTo(x - 10 * s + sway, y - 62 * s);
    g.lineTo(x + sway, y - 84 * s);
    g.lineTo(x + 10 * s + sway, y - 62 * s);
    g.closePath();
    g.fill();
  } else if (node.kind === 'rock') {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(g, x, y + 6, 26 * s, 8 * s);
    g.fillStyle = t.rockDark;
    g.beginPath();
    g.moveTo(x - 26 * s, y + 4);
    g.lineTo(x - 14 * s, y - 20 * s);
    g.lineTo(x + 10 * s, y - 24 * s);
    g.lineTo(x + 26 * s, y + 2);
    g.closePath();
    g.fill();
    g.fillStyle = t.rock;
    g.beginPath();
    g.moveTo(x - 20 * s, y + 2);
    g.lineTo(x - 10 * s, y - 16 * s);
    g.lineTo(x + 8 * s, y - 18 * s);
    g.lineTo(x + 18 * s, y + 2);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.moveTo(x - 10 * s, y - 14 * s);
    g.lineTo(x + 2 * s, y - 17 * s);
    g.lineTo(x + 6 * s, y - 6 * s);
    g.closePath();
    g.fill();
  } else if (node.kind === 'berryBush' || node.kind === 'fiberBush') {
    g.fillStyle = 'rgba(0,0,0,0.22)';
    ellipse(g, x, y + 4, 20 * s, 7 * s);
    g.fillStyle = node.kind === 'berryBush' ? '#2f6b2a' : '#7a8a3a';
    ellipse(g, x - 10 * s + sway, y - 8 * s, 14 * s, 11 * s);
    ellipse(g, x + 10 * s + sway, y - 8 * s, 14 * s, 11 * s);
    ellipse(g, x + sway, y - 14 * s, 15 * s, 12 * s);
    if (node.kind === 'berryBush') {
      g.fillStyle = '#e84a6a';
      for (let i = 0; i < 5; i += 1) {
        const bx = x + Math.cos(node.sway + i * 1.3) * 12 * s;
        const by = y - 8 * s + Math.sin(node.sway + i * 2.1) * 6 * s;
        g.beginPath();
        g.arc(bx, by, 3.4 * s, 0, TAU);
        g.fill();
      }
    } else {
      g.strokeStyle = '#d8c98a';
      g.lineWidth = 1.6;
      for (let i = 0; i < 4; i += 1) {
        g.beginPath();
        g.moveTo(x - 10 * s + i * 6 * s, y - 4 * s);
        g.lineTo(x - 12 * s + i * 7 * s, y - 18 * s);
        g.stroke();
      }
    }
  } else if (node.kind === 'mushroom') {
    const glow = world.phase === 'night' ? 0.5 + 0.5 * Math.sin(world.time * 3 + node.sway) : 0;
    if (glow > 0) {
      g.fillStyle = `rgba(201, 157, 242, ${glow * 0.25})`;
      ellipse(g, x, y - 8, 22, 16);
    }
    g.fillStyle = '#e8dcc8';
    g.fillRect(x - 2.5 * s, y - 8 * s, 5 * s, 10 * s);
    g.fillStyle = node.canopy === 0 ? '#c95f4a' : node.canopy === 1 ? '#e8a13c' : '#c99df2';
    g.beginPath();
    g.arc(x, y - 8 * s, 9 * s, Math.PI, 0);
    g.closePath();
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(x - 3 * s, y - 12 * s, 1.6 * s, 0, TAU);
    g.arc(x + 3 * s, y - 10 * s, 1.3 * s, 0, TAU);
    g.fill();
  }
  // Damage pips and the gather progress ring, so work on a node reads instantly.
  if (node.hp < node.maxHp) {
    const w = 30;
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(x - w / 2, y - 92 * s, w, 5);
    g.fillStyle = '#ffd23e';
    g.fillRect(x - w / 2, y - 92 * s, w * (node.hp / node.maxHp), 5);
  }
  const p = world.player;
  if (p.gatherTarget === node && p.gatherT > 0) {
    g.strokeStyle = '#ffd23e';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y - 30, 20, -Math.PI / 2, -Math.PI / 2 + TAU * (p.gatherT / 0.55));
    g.stroke();
  }
}

/** Campfires, torches, spike walls and shelters. */
function drawStructure(g, world, s, cam) {
  const t = world.theme;
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
  const flick = Math.sin(world.time * 11 + s.x) * 0.5 + Math.sin(world.time * 23 + s.y) * 0.5;
  if (s.kind === 'campfire') {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(g, x, y + 6, 30, 10);
    // Stone ring.
    g.fillStyle = t.rock;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU;
      g.beginPath();
      g.arc(x + Math.cos(a) * 24, y + Math.sin(a) * 10, 6, 0, TAU);
      g.fill();
    }
    // Log teepee.
    g.strokeStyle = '#5d4126';
    g.lineWidth = 4;
    for (const a of [-0.5, 0, 0.5]) {
      g.beginPath();
      g.moveTo(x + Math.sin(a) * 14, y + 6);
      g.lineTo(x - Math.sin(a) * 4, y - 14);
      g.stroke();
    }
    if (s.lit && s.fuel > 0) {
      g.fillStyle = t.fire;
      g.beginPath();
      g.moveTo(x - 10, y);
      g.quadraticCurveTo(x - 12, y - 22 - flick * 3, x, y - 30 - flick * 4);
      g.quadraticCurveTo(x + 12, y - 22 - flick * 3, x + 10, y);
      g.closePath();
      g.fill();
      g.fillStyle = t.fireCore;
      g.beginPath();
      g.moveTo(x - 5, y);
      g.quadraticCurveTo(x - 6, y - 12 - flick * 2, x, y - 18 - flick * 3);
      g.quadraticCurveTo(x + 6, y - 12 - flick * 2, x + 5, y);
      g.closePath();
      g.fill();
    } else {
      g.fillStyle = '#3a3a3a';
      g.beginPath();
      g.arc(x, y - 4, 7, 0, TAU);
      g.fill();
    }
    // Fuel bar when the fire is burning low.
    if (s.lit && s.fuel < 90) {
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(x - 20, y - 46, 40, 5);
      g.fillStyle = s.fuel < 30 ? '#e5534b' : '#ff9a2e';
      g.fillRect(x - 20, y - 46, 40 * (s.fuel / 240), 5);
    }
  } else if (s.kind === 'torch') {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(g, x, y + 3, 10, 4);
    g.fillStyle = '#5d4126';
    g.fillRect(x - 2.5, y - 26, 5, 28);
    g.fillStyle = t.fire;
    g.beginPath();
    g.moveTo(x - 5, y - 24);
    g.quadraticCurveTo(x - 6, y - 36 - flick * 2, x, y - 40 - flick * 3);
    g.quadraticCurveTo(x + 6, y - 36 - flick * 2, x + 5, y - 24);
    g.closePath();
    g.fill();
  } else if (s.kind === 'wall') {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(g, x, y + 8, 26, 7);
    g.fillStyle = '#7a5c38';
    for (let i = -1; i <= 1; i += 1) {
      g.beginPath();
      g.moveTo(x + i * 16 - 6, y + 8);
      g.lineTo(x + i * 16, y - 34 - (i === 0 ? 6 : 0));
      g.lineTo(x + i * 16 + 6, y + 8);
      g.closePath();
      g.fill();
    }
    g.strokeStyle = '#5d4126';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x - 26, y - 2);
    g.lineTo(x + 26, y - 2);
    g.stroke();
    if (s.hp < s.maxHp) {
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(x - 18, y - 48, 36, 4);
      g.fillStyle = '#ffd23e';
      g.fillRect(x - 18, y - 48, 36 * (s.hp / s.maxHp), 4);
    }
  } else if (s.kind === 'shelter') {
    g.fillStyle = 'rgba(0,0,0,0.25)';
    ellipse(g, x, y + 6, 42, 11);
    g.fillStyle = '#8a6a42';
    g.beginPath();
    g.moveTo(x - 42, y + 4);
    g.lineTo(x, y - 44);
    g.lineTo(x + 42, y + 4);
    g.closePath();
    g.fill();
    g.fillStyle = '#a9805a';
    g.beginPath();
    g.moveTo(x - 30, y + 4);
    g.lineTo(x, y - 30);
    g.lineTo(x + 30, y + 4);
    g.closePath();
    g.fill();
    g.fillStyle = '#2a1c10';
    g.beginPath();
    g.moveTo(x - 12, y + 4);
    g.lineTo(x, y - 18);
    g.lineTo(x + 12, y + 4);
    g.closePath();
    g.fill();
    if (world.shelterNear) {
      g.fillStyle = 'rgba(255, 210, 62, 0.9)';
      g.font = 'bold 12px ' + FONT;
      g.textAlign = 'center';
      g.fillText('RESTING +HP', x, y - 52);
    }
  }
}

/** Deer and rabbits, grazing, fleeing, hopping. */
function drawAnimal(g, world, a, cam) {
  const t = world.theme;
  const x = a.x - cam.x;
  const y = a.y - cam.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  const bob = Math.sin(a.bob) * 2;
  const flip = Math.cos(a.dir) < 0 ? -1 : 1;
  g.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(g, x, y + 6, 16, 5);
  if (a.kind === 'deer') {
    g.fillStyle = t.deer;
    ellipse(g, x, y - 8 + bob * 0.3, 20, 11);
    g.fillStyle = t.deer;
    ellipse(g, x + 18 * flip, y - 18 + bob * 0.3, 7, 7);
    g.strokeStyle = '#6b4a2c';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(x + 16 * flip, y - 22);
    g.lineTo(x + 20 * flip, y - 32);
    g.moveTo(x + 20 * flip, y - 22);
    g.lineTo(x + 24 * flip, y - 32);
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(x + 26 * flip, y - 16, 5, 0, TAU);
    g.fill();
    g.fillStyle = '#f2e394';
    g.beginPath();
    g.arc(x + 26 * flip, y - 16, 3, 0, TAU);
    g.fill();
    g.fillStyle = '#2a1c10';
    g.beginPath();
    g.arc(x + 21 * flip, y - 19, 1.6, 0, TAU);
    g.fill();
    g.strokeStyle = t.deer;
    g.lineWidth = 3;
    for (const lx of [-12, -4, 6, 13]) {
      g.beginPath();
      g.moveTo(x + lx, y);
      g.lineTo(x + lx + Math.sin(a.bob * 2 + lx) * 2, y + 8);
      g.stroke();
    }
  } else {
    g.fillStyle = t.rabbit;
    ellipse(g, x, y - 4 + bob * 0.5, 11, 8);
    g.beginPath();
    g.arc(x + 9 * flip, y - 10 + bob * 0.5, 5.5, 0, TAU);
    g.fill();
    g.strokeStyle = t.rabbit;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + 7 * flip, y - 14);
    g.lineTo(x + 5 * flip, y - 24);
    g.moveTo(x + 11 * flip, y - 14);
    g.lineTo(x + 11 * flip, y - 24);
    g.stroke();
    g.fillStyle = '#2a1c10';
    g.beginPath();
    g.arc(x + 11 * flip, y - 11, 1.4, 0, TAU);
    g.fill();
  }
}

/** Wolves, the dire alpha, and ember imps — the threats on screen. */
function drawWolf(g, world, w, cam) {
  const t = world.theme;
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
  const run = Math.sin(w.phase) * 3;
  const p = world.player;
  const flip = p.x < w.x ? -1 : 1;
  const night = world.phase === 'night' || world.phase === 'dusk';
  g.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(g, x, y + 8, 20, 6);
  if (w.kind === 'imp') {
    // A small ember creature: a burning coal with horns, hunting the fire.
    // It glows, so it reads at night instead of vanishing into the dark.
    const glow = 0.6 + 0.4 * Math.sin(world.time * 9 + w.phase);
    g.fillStyle = `rgba(255, 122, 30, ${0.35 * glow})`;
    ellipse(g, x, y - 8, 30, 26);
    g.fillStyle = '#6b2f16';
    g.beginPath();
    g.arc(x, y - 8, 13, 0, TAU);
    g.fill();
    g.fillStyle = '#ff8a2e';
    g.beginPath();
    g.arc(x, y - 8, 9, 0, TAU);
    g.fill();
    g.fillStyle = '#ffd23e';
    g.beginPath();
    g.arc(x - 5, y - 10, 3.4, 0, TAU);
    g.arc(x + 5, y - 10, 3.4, 0, TAU);
    g.fill();
    g.fillStyle = `rgba(255, 210, 62, ${0.5 * glow})`;
    g.beginPath();
    g.arc(x - 5, y - 10, 6, 0, TAU);
    g.arc(x + 5, y - 10, 6, 0, TAU);
    g.fill();
    g.strokeStyle = '#ffd23e';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - 9, y - 18);
    g.lineTo(x - 13, y - 28);
    g.moveTo(x + 9, y - 18);
    g.lineTo(x + 13, y - 28);
    g.stroke();
    g.fillStyle = '#ffd23e';
    g.beginPath();
    g.moveTo(x - 4, y + 2);
    g.lineTo(x, y + 8);
    g.lineTo(x + 4, y + 2);
    g.closePath();
    g.fill();
    return;
  }
  const big = w.kind === 'dire';
  const body = big ? '#3a3a44' : t.wolf;
  const dark = big ? '#23232c' : t.wolfDark;
  g.fillStyle = body;
  ellipse(g, x, y - 6, big ? 26 : 20, big ? 13 : 10);
  // Tail.
  g.strokeStyle = dark;
  g.lineWidth = big ? 6 : 5;
  g.beginPath();
  g.moveTo(x - 18 * flip, y - 8);
  g.quadraticCurveTo(x - 30 * flip, y - 12 + run, x - 26 * flip, y - 2 + run);
  g.stroke();
  // Legs.
  g.strokeStyle = dark;
  g.lineWidth = 4;
  for (const lx of [-10, -2, 6, 13]) {
    g.beginPath();
    g.moveTo(x + lx, y + 2);
    g.lineTo(x + lx + Math.sin(w.phase + lx) * 3, y + 10);
    g.stroke();
  }
  // Head, ears, snout.
  g.fillStyle = body;
  g.beginPath();
  g.arc(x + 18 * flip, y - 14, big ? 11 : 9, 0, TAU);
  g.fill();
  g.fillStyle = dark;
  g.beginPath();
  g.moveTo(x + 12 * flip, y - 20);
  g.lineTo(x + 14 * flip, y - 30);
  g.lineTo(x + 19 * flip, y - 20);
  g.closePath();
  g.fill();
  g.fillStyle = '#d8d8d8';
  g.beginPath();
  g.arc(x + 25 * flip, y - 12, 5, 0, TAU);
  g.fill();
  g.fillStyle = '#1a1a1a';
  g.beginPath();
  g.arc(x + 28 * flip, y - 13, 2, 0, TAU);
  g.fill();
  // Eyes: red at night, amber by day — with a glow, so a wolf reads in the dark.
  if (night) {
    g.fillStyle = 'rgba(255, 59, 48, 0.4)';
    g.beginPath();
    g.arc(x + 18 * flip, y - 16, 6, 0, TAU);
    g.fill();
  }
  g.fillStyle = night ? '#ff3b30' : '#ffd23e';
  g.beginPath();
  g.arc(x + 18 * flip, y - 16, 3.2, 0, TAU);
  g.fill();
  if (big) {
    g.strokeStyle = '#8a8a9a';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - 8, y - 16);
    g.lineTo(x - 4, y - 26);
    g.moveTo(x + 2, y - 17);
    g.lineTo(x + 6, y - 27);
    g.stroke();
  }
  if (w.hp < (big ? 6 : 3)) {
    const max = big ? 6 : 3;
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(x - 16, y - 40, 32, 4);
    g.fillStyle = '#e5534b';
    g.fillRect(x - 16, y - 40, 32 * (w.hp / max), 4);
  }
}

/** Wren, the hooded forager: cloak, lantern, and an axe that swings. */
function drawPlayer(g, world, cam) {
  const p = world.player;
  if (p.dead) return;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.bob) * 2 : Math.sin(world.time * 2) * 0.8;
  const flip = p.dirX < 0 ? -1 : 1;
  const blink = p.invuln > 0 && Math.floor(world.time * 14) % 2 === 0;
  g.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(g, x, y + 12, 16, 5);
  if (blink) g.globalAlpha = 0.45;
  // Cloak.
  g.fillStyle = '#3a6b4f';
  g.beginPath();
  g.moveTo(x - 13, y + 10);
  g.quadraticCurveTo(x - 15, y - 12, x, y - 16);
  g.quadraticCurveTo(x + 15, y - 12, x + 13, y + 10);
  g.closePath();
  g.fill();
  g.fillStyle = '#2c5340';
  g.beginPath();
  g.moveTo(x - 13, y + 10);
  g.quadraticCurveTo(x, y + 2, x + 13, y + 10);
  g.lineTo(x + 13, y + 10);
  g.closePath();
  g.fill();
  // Hood and face.
  g.fillStyle = '#3a6b4f';
  g.beginPath();
  g.arc(x, y - 16 + bob * 0.4, 10, 0, TAU);
  g.fill();
  g.fillStyle = '#f2c9a0';
  g.beginPath();
  g.arc(x + 3 * flip, y - 15 + bob * 0.4, 6, 0, TAU);
  g.fill();
  g.fillStyle = '#2a1c10';
  g.beginPath();
  g.arc(x + 5 * flip, y - 16 + bob * 0.4, 1.4, 0, TAU);
  g.fill();
  // Lantern in the off hand — it glows at night.
  const lx = x - 14 * flip;
  const ly = y - 2 + bob * 0.4;
  g.strokeStyle = '#5d4126';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(x - 8 * flip, y - 4);
  g.lineTo(lx, ly);
  g.stroke();
  g.fillStyle = '#2a2a2a';
  g.fillRect(lx - 3, ly - 6, 6, 9);
  g.fillStyle = '#ffd23e';
  g.fillRect(lx - 1.5, ly - 4, 3, 5);
  // The axe: carried low, swung wide on Space.
  const ax = x + 12 * flip;
  const ay = y - 2 + bob * 0.4;
  if (p.swingT > 0) {
    const prog = 1 - p.swingT / 0.28;
    const ang = Math.atan2(p.dirY, p.dirX) + (-1.4 + prog * 2.8);
    const hx = x + Math.cos(ang) * 30;
    const hy = y - 6 + Math.sin(ang) * 30;
    g.strokeStyle = 'rgba(255, 210, 62, 0.5)';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(x, y - 6, 30, ang - 0.9, ang + 0.2);
    g.stroke();
    g.strokeStyle = '#5d4126';
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(x, y - 4);
    g.lineTo(hx, hy);
    g.stroke();
    g.fillStyle = '#c8ccd4';
    g.beginPath();
    g.arc(hx, hy, 7, 0, TAU);
    g.fill();
  } else {
    g.strokeStyle = '#5d4126';
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(ax, ay + 8);
    g.lineTo(ax + 3 * flip, ay - 12);
    g.stroke();
    g.fillStyle = '#c8ccd4';
    g.beginPath();
    g.arc(ax + 4 * flip, ay - 13, 6, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  // Gathering: a small progress ring above the forager.
  if (p.gatherT > 0) {
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(x - 22, y - 44, 44, 6);
    g.fillStyle = '#7ddc7d';
    g.fillRect(x - 22, y - 44, 44 * (p.gatherT / 0.55), 6);
  }
}

/** Chips, embers, leaves, smoke and floating text. */
function drawParticles(g, world, cam) {
  const t = world.theme;
  for (const pt of world.particles) {
    const x = pt.x - cam.x;
    const y = pt.y - cam.y;
    if (x < -30 || x > VIEW.width + 30 || y < -30 || y > VIEW.height + 30) continue;
    const a = Math.max(0, pt.life / pt.maxLife);
    if (pt.kind === 'text') {
      g.globalAlpha = a;
      g.font = 'bold 15px ' + FONT;
      g.textAlign = 'center';
      g.fillStyle = pt.color;
      g.fillText(pt.text, x, y);
      g.globalAlpha = 1;
    } else if (pt.kind === 'ember') {
      g.globalAlpha = a;
      g.fillStyle = pt.color;
      g.beginPath();
      g.arc(x, y, pt.size * a, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
    } else if (pt.kind === 'smoke') {
      g.globalAlpha = a * 0.5;
      g.fillStyle = pt.color;
      g.beginPath();
      g.arc(x, y, pt.size * (1.6 - a * 0.6), 0, TAU);
      g.fill();
      g.globalAlpha = 1;
    } else if (pt.kind === 'leaf') {
      g.globalAlpha = 0.8 * a;
      g.fillStyle = pt.color;
      g.save();
      g.translate(x, y);
      g.rotate(pt.life * 2);
      g.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
      g.restore();
      g.globalAlpha = 1;
    } else if (pt.kind === 'sparkle') {
      g.globalAlpha = a;
      g.fillStyle = pt.color;
      g.save();
      g.translate(x, y);
      g.rotate(pt.life * 4);
      g.fillRect(-pt.size / 2, -1, pt.size, 2);
      g.fillRect(-1, -pt.size / 2, 2, pt.size);
      g.restore();
      g.globalAlpha = 1;
    } else {
      g.globalAlpha = a;
      g.fillStyle = pt.color;
      g.fillRect(x - pt.size / 2, y - pt.size / 2, pt.size, pt.size);
      g.globalAlpha = 1;
    }
  }
  // Fireflies wake at night and drift between the trees.
  if (world.phase === 'night' || world.phase === 'dusk') {
    for (const f of world.fireflies) {
      const x = f.x + Math.sin(world.time * f.speed + f.phase) * 24 - cam.x;
      const y = f.y + Math.cos(world.time * f.speed * 0.8 + f.phase) * 16 - cam.y;
      if (x < 0 || x > VIEW.width || y < 0 || y > VIEW.height) continue;
      const glow = 0.35 + 0.65 * Math.max(0, Math.sin(world.time * 2 + f.phase * 3));
      g.fillStyle = t.firefly;
      g.globalAlpha = glow;
      g.beginPath();
      g.arc(x, y, 2.4, 0, TAU);
      g.fill();
      g.globalAlpha = glow * 0.25;
      g.beginPath();
      g.arc(x, y, 7, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  // Birds cross the sky by day.
  if (world.phase === 'day' || world.phase === 'dawn') {
    g.strokeStyle = 'rgba(40,40,50,0.7)';
    g.lineWidth = 2;
    for (const b of world.birds) {
      const x = b.x - cam.x;
      const y = b.y - cam.y + Math.sin(b.phase) * 6;
      if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) continue;
      const flap = Math.sin(b.phase) * 4;
      g.beginPath();
      g.moveTo(x - 8, y + flap);
      g.quadraticCurveTo(x, y - 3, x + 8, y + flap);
      g.stroke();
    }
  }
}

/** Rain streaks in screen space when a shower is on. */
function drawRain(g, world) {
  if (world.weather.rain <= 0) return;
  g.strokeStyle = 'rgba(180, 200, 230, 0.35)';
  g.lineWidth = 1.5;
  g.beginPath();
  for (let i = 0; i < 90; i += 1) {
    const x = (i * 137 + world.time * 320) % (VIEW.width + 40) - 20;
    const y = (i * 89 + world.time * 520) % (VIEW.height + 40) - 20;
    g.moveTo(x, y);
    g.lineTo(x - 6, y + 18);
  }
  g.stroke();
}

/** The day/night lighting: a dark wash, then warm pools of light. */
function drawLighting(g, world, cam) {
  const t = world.theme;
  const dark = darknessAt(world.dayTime);
  const dusk = world.phase === 'dusk' ? 0.5 : 0;
  if (dark <= 0.01 && dusk <= 0) return;
  g.fillStyle = world.phase === 'dusk' ? t.duskTint : t.nightTint;
  g.globalAlpha = world.phase === 'dusk' ? 1 : Math.min(1, dark + 0.15);
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.globalAlpha = 1;
  if (dark > 0.05) {
    g.globalCompositeOperation = 'lighter';
    const lights = [];
    // Moon glow, top of the frame.
    lights.push({ x: VIEW.width * 0.78, y: 70, r: 190, a: 0.10, c: '190, 200, 230' });
    // The player's lantern.
    const p = world.player;
    if (!p.dead) lights.push({ x: p.x - cam.x, y: p.y - cam.y, r: 130, a: 0.16, c: '255, 210, 110' });
    for (const s of world.structures) {
      const sx = s.x - cam.x;
      const sy = s.y - cam.y;
      if (sx < -320 || sx > VIEW.width + 320 || sy < -320 || sy > VIEW.height + 320) continue;
      if (s.kind === 'campfire' && s.lit && s.fuel > 0) {
        const flick = 1 + Math.sin(world.time * 11 + s.x) * 0.06;
        const r = (world.weather.rain > 0 ? 210 : 280) * flick;
        lights.push({ x: sx, y: sy - 6, r, a: 0.34, c: '255, 150, 50' });
      } else if (s.kind === 'torch') {
        lights.push({ x: sx, y: sy - 20, r: 130, a: 0.22, c: '255, 170, 60' });
      }
    }
    for (const L of lights) {
      const grad = g.createRadialGradient(L.x, L.y, 8, L.x, L.y, L.r);
      grad.addColorStop(0, `rgba(${L.c}, ${L.a})`);
      grad.addColorStop(1, `rgba(${L.c}, 0)`);
      g.fillStyle = grad;
      g.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
    }
    g.globalCompositeOperation = 'source-over';
  }
  // A soft vignette, so the frame reads like a lantern-lit clearing.
  const vg = g.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  g.fillStyle = vg;
  g.fillRect(0, 0, VIEW.width, VIEW.height);
}

/** Tiny vector icons, drawn in the HUD's own art style. */
function drawIcon(g, kind, x, y, s) {
  g.save();
  g.translate(x, y);
  g.scale(s / 16, s / 16);
  if (kind === 'heart') {
    g.fillStyle = '#ff5a5a';
    g.beginPath();
    g.moveTo(0, 5);
    g.bezierCurveTo(-9, -3, -6, -11, 0, -5);
    g.bezierCurveTo(6, -11, 9, -3, 0, 5);
    g.fill();
  } else if (kind === 'hunger') {
    g.fillStyle = '#ffb35c';
    g.beginPath();
    g.arc(-2, -2, 6, 0, TAU);
    g.fill();
    g.strokeStyle = '#f2ead8';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(3, 3);
    g.lineTo(8, 8);
    g.stroke();
    g.fillStyle = '#f2ead8';
    g.beginPath();
    g.arc(9, 7, 2, 0, TAU);
    g.arc(7, 9, 2, 0, TAU);
    g.fill();
  } else if (kind === 'wood') {
    g.fillStyle = '#8a6a42';
    g.fillRect(-8, -4, 16, 8);
    g.fillStyle = '#c9a06a';
    g.beginPath();
    g.arc(8, 0, 4, 0, TAU);
    g.fill();
    g.strokeStyle = '#6b4a2c';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(8, 0, 2, 0, TAU);
    g.stroke();
  } else if (kind === 'stone') {
    g.fillStyle = '#9a9aa2';
    g.beginPath();
    g.moveTo(-7, 5);
    g.lineTo(-4, -6);
    g.lineTo(5, -5);
    g.lineTo(8, 4);
    g.closePath();
    g.fill();
  } else if (kind === 'fiber') {
    g.strokeStyle = '#d8c98a';
    g.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      g.beginPath();
      g.moveTo(i * 5 - 2, 7);
      g.quadraticCurveTo(i * 5, -2, i * 5 + 2, -7);
      g.stroke();
    }
  } else if (kind === 'berry') {
    g.fillStyle = '#e84a6a';
    g.beginPath();
    g.arc(-3, 2, 4, 0, TAU);
    g.arc(4, 3, 4, 0, TAU);
    g.arc(1, -4, 4, 0, TAU);
    g.fill();
  } else if (kind === 'mushroom') {
    g.fillStyle = '#e8dcc8';
    g.fillRect(-2, 0, 4, 7);
    g.fillStyle = '#c95f4a';
    g.beginPath();
    g.arc(0, 0, 7, Math.PI, 0);
    g.closePath();
    g.fill();
  } else if (kind === 'meat') {
    g.fillStyle = '#c95f4a';
    g.beginPath();
    g.arc(-2, -2, 6, 0, TAU);
    g.fill();
    g.strokeStyle = '#f2ead8';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(3, 3);
    g.lineTo(8, 8);
    g.stroke();
  } else if (kind === 'torch') {
    g.fillStyle = '#5d4126';
    g.fillRect(-2, 0, 4, 9);
    g.fillStyle = '#ff9a2e';
    g.beginPath();
    g.moveTo(-4, 0);
    g.quadraticCurveTo(-5, -8, 0, -11);
    g.quadraticCurveTo(5, -8, 4, 0);
    g.closePath();
    g.fill();
  } else if (kind === 'bandage') {
    g.fillStyle = '#f2ead8';
    g.fillRect(-8, -4, 16, 8);
    g.fillStyle = '#e5534b';
    g.fillRect(-1.5, -3, 3, 6);
    g.fillRect(-3, -1.5, 6, 3);
  }
  g.restore();
}

function bar(g, x, y, w, h, frac, fill, empty) {
  g.fillStyle = empty;
  roundRect(g, x, y, w, h, h / 2);
  g.fill();
  if (frac > 0) {
    g.fillStyle = fill;
    roundRect(g, x, y, Math.max(h, w * frac), h, h / 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = 1.5;
  roundRect(g, x, y, w, h, h / 2);
  g.stroke();
}

/** The HUD: health, hunger, day dial, score, objectives, inventory, crafting. */
function drawHud(g, world) {
  if (world.screen === 'title') return;
  const t = world.theme;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  // ---- top-left: vitals ----
  g.fillStyle = 'rgba(12, 20, 16, 0.62)';
  roundRect(g, 14, 12, 250, 64, 12);
  g.fill();
  drawIcon(g, 'heart', 34, 30, 18);
  bar(g, 48, 21, 196, 15, world.hp / NEEDS.healthMax, '#ff5a5a', 'rgba(255,255,255,0.14)');
  g.fillStyle = '#fff';
  g.font = 'bold 12px ' + FONT;
  g.fillText(`${Math.ceil(world.hp)}`, 250 - 4, 29);
  drawIcon(g, 'hunger', 34, 58, 18);
  bar(g, 48, 49, 196, 15, world.hunger / NEEDS.hungerMax, '#ff9a2e', 'rgba(255,255,255,0.14)');
  g.fillText(`${Math.ceil(world.hunger)}`, 250 - 4, 57);
  // ---- top-centre: day and the sun/moon dial ----
  const cx = VIEW.width / 2;
  g.fillStyle = 'rgba(12, 20, 16, 0.62)';
  roundRect(g, cx - 120, 12, 240, 64, 12);
  g.fill();
  g.fillStyle = '#fff';
  g.font = 'bold 17px ' + FONT;
  g.textAlign = 'center';
  g.fillText(`DAY ${world.day} — ${world.phase.toUpperCase()}`, cx, 30);
  // Dial: an arc that fills with the day, sun by day, moon by night.
  const dx = cx - 92;
  const dy = 56;
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.lineWidth = 4;
  g.beginPath();
  g.arc(dx, dy, 10, 0, TAU);
  g.stroke();
  const frac = world.dayTime / DAY_LENGTH;
  g.strokeStyle = world.phase === 'night' ? '#c9d4f2' : '#ffd23e';
  g.beginPath();
  g.arc(dx, dy, 10, -Math.PI / 2, -Math.PI / 2 + TAU * frac);
  g.stroke();
  g.fillStyle = world.phase === 'night' ? '#f4ead0' : '#ffd23e';
  g.beginPath();
  g.arc(dx + 78, dy, 8, 0, TAU);
  g.fill();
  g.fillStyle = '#fff';
  g.font = '12px ' + FONT;
  g.textAlign = 'left';
  const label = world.phase === 'night' ? 'wolves hunt' : world.phase === 'dusk' ? 'night is coming' : world.phase === 'dawn' ? 'a new day' : 'gather & build';
  g.fillText(label, dx + 92, dy);
  // ---- top-right: score and the objective ----
  g.textAlign = 'right';
  g.fillStyle = 'rgba(12, 20, 16, 0.62)';
  roundRect(g, VIEW.width - 274, 12, 260, 64, 12);
  g.fill();
  g.fillStyle = '#ffd23e';
  g.font = 'bold 17px ' + FONT;
  g.fillText(`SCORE ${world.score}`, VIEW.width - 28, 30);
  g.fillStyle = '#fff';
  g.font = '12px ' + FONT;
  const obj = world.mode === 'siege'
    ? (world.phase === 'night' ? 'Defend the campfire!' : 'Build up — imps come at night')
    : (world.phase === 'night' ? 'Stay in the firelight!' : 'Gather, build a campfire, survive');
  g.fillText(obj, VIEW.width - 28, 54);
  g.fillText(`Kills ${world.kills}  •  Gathered ${world.gathered}`, VIEW.width - 28, 68);
  // ---- right: the crafting panel ----
  const panelY = 92;
  g.fillStyle = 'rgba(12, 20, 16, 0.58)';
  roundRect(g, VIEW.width - 214, panelY, 200, 138, 12);
  g.fill();
  g.textAlign = 'left';
  g.fillStyle = '#ffd23e';
  g.font = 'bold 13px ' + FONT;
  g.fillText('CRAFT  &  BUILD', VIEW.width - 200, panelY + 16);
  let ry = panelY + 36;
  g.font = '12px ' + FONT;
  for (const [id, r] of Object.entries(RECIPES)) {
    const afford = id === 'bandage' ? true : true;
    const costText = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    const ok = canAffordText(world, r.cost);
    g.fillStyle = ok ? '#fff' : 'rgba(255,255,255,0.45)';
    g.fillText(`[${r.key}] ${r.name}`, VIEW.width - 200, ry);
    g.textAlign = 'right';
    g.fillText(costText, VIEW.width - 28, ry);
    g.textAlign = 'left';
    ry += 19;
  }
  g.fillStyle = 'rgba(255,255,255,0.65)';
  g.font = '11px ' + FONT;
  g.fillText('E gather  •  Space chop / fight', VIEW.width - 200, ry + 2);
  g.fillText('X eat food  •  Shift sprint', VIEW.width - 200, ry + 17);
  // ---- bottom-centre: the inventory ----
  const slot = 52;
  const gap = 6;
  const total = INVENTORY.length * slot + (INVENTORY.length - 1) * gap;
  let ix = (VIEW.width - total) / 2;
  const iy = VIEW.height - slot - 12;
  for (const key of INVENTORY) {
    const n = world.inventory[key] || 0;
    g.fillStyle = n > 0 ? 'rgba(12, 20, 16, 0.72)' : 'rgba(12, 20, 16, 0.45)';
    roundRect(g, ix, iy, slot, slot, 10);
    g.fill();
    g.strokeStyle = n > 0 ? 'rgba(255, 210, 62, 0.7)' : 'rgba(255,255,255,0.18)';
    g.lineWidth = 1.5;
    roundRect(g, ix, iy, slot, slot, 10);
    g.stroke();
    drawIcon(g, key, ix + slot / 2, iy + 20, 22);
    g.fillStyle = n > 0 ? '#fff' : 'rgba(255,255,255,0.4)';
    g.font = 'bold 14px ' + FONT;
    g.textAlign = 'center';
    g.fillText(String(n), ix + slot / 2, iy + 43);
    ix += slot + gap;
  }
  // ---- toasts and the banner ----
  g.textAlign = 'center';
  let ty = 96;
  for (const toast of world.toasts) {
    g.globalAlpha = Math.min(1, toast.t);
    g.fillStyle = 'rgba(12, 20, 16, 0.72)';
    const w = g.measureText(toast.text).width + 28;
    roundRect(g, cx - w / 2, ty - 13, w, 26, 13);
    g.fill();
    g.fillStyle = '#ffe9a8';
    g.font = '13px ' + FONT;
    g.fillText(toast.text, cx, ty + 1);
    g.globalAlpha = 1;
    ty += 32;
  }
  if (world.banner) {
    const a = Math.min(1, world.banner.t);
    g.globalAlpha = a;
    g.fillStyle = 'rgba(12, 20, 16, 0.55)';
    g.fillRect(0, VIEW.height * 0.30 - 34, VIEW.width, 76);
    g.fillStyle = '#ffd23e';
    g.font = 'bold 34px ' + FONT;
    g.fillText(world.banner.text, cx, VIEW.height * 0.30 - 4);
    g.fillStyle = '#fff';
    g.font = '16px ' + FONT;
    g.fillText(world.banner.sub, cx, VIEW.height * 0.30 + 26);
    g.globalAlpha = 1;
  }
}

function canAffordText(world, cost) {
  for (const key of Object.keys(cost)) {
    if ((world.inventory[key] || 0) < cost[key]) return false;
  }
  return true;
}

/** Title screen over a living, dimmed forest. */
function drawTitle(g, world) {
  const cx = VIEW.width / 2;
  g.fillStyle = 'rgba(8, 14, 10, 0.62)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.textAlign = 'center';
  g.fillStyle = '#ffd23e';
  g.font = 'bold 72px ' + FONT;
  g.fillText('GLIMMERWOOD', cx, 218);
  g.fillStyle = '#fff';
  g.font = '28px ' + FONT;
  g.fillText('Survive the Long Night', cx, 262);
  g.font = '16px ' + FONT;
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillText('Gather wood, stone and berries by day. Build a campfire before dark.', cx, 316);
  g.fillText('Wolves hunt at night — stay in the firelight, swing your axe, live to dawn.', cx, 340);
  g.fillText(`Survive ${3} nights and the forest lets you go.`, cx, 364);
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 3);
  g.globalAlpha = pulse;
  g.fillStyle = '#ffd23e';
  g.font = 'bold 22px ' + FONT;
  g.fillText('—  PRESS ENTER TO PLAY  —', cx, 428);
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.font = '14px ' + FONT;
  g.fillText('WASD move  •  E gather  •  Space chop & fight  •  1–5 craft  •  X eat  •  Shift sprint  •  P pause', cx, 480);
  if (world.best > 0) {
    g.fillStyle = '#ffd23e';
    g.font = 'bold 15px ' + FONT;
    g.fillText(`Best score: ${world.best}`, cx, 514);
  }
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.font = '13px ' + FONT;
  g.fillText('An original game — art, code and sounds made for this bounty.', cx, 690);
}

/** Game-over and victory screens with the run's numbers. */
function drawEnd(g, world, won) {
  const cx = VIEW.width / 2;
  g.fillStyle = won ? 'rgba(10, 30, 16, 0.72)' : 'rgba(20, 8, 10, 0.72)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  g.textAlign = 'center';
  g.fillStyle = won ? '#7ddc7d' : '#ff7a7a';
  g.font = 'bold 54px ' + FONT;
  g.fillText(won ? 'YOU SURVIVED!' : 'THE FOREST CLAIMS YOU', cx, 250);
  g.fillStyle = '#fff';
  g.font = '20px ' + FONT;
  g.fillText(
    won
      ? `Three nights in the Glimmerwood, and dawn breaks on a forager still standing.`
      : `Night ${world.day} was the last. The wolves eat well tonight.`,
    cx, 300,
  );
  g.font = '17px ' + FONT;
  g.fillStyle = '#ffe9a8';
  g.fillText(`Score ${world.score}   •   Days ${world.day}   •   Kills ${world.kills}   •   Gathered ${world.gathered}   •   Built ${world.built}`, cx, 352);
  if (world.best > 0) {
    g.fillStyle = '#ffd23e';
    g.font = 'bold 15px ' + FONT;
    g.fillText(`Best score: ${world.best}`, cx, 388);
  }
  const pulse = 0.65 + 0.35 * Math.sin(world.time * 3);
  g.globalAlpha = pulse;
  g.fillStyle = '#fff';
  g.font = 'bold 20px ' + FONT;
  g.fillText('—  PRESS R TO PLAY AGAIN  —', cx, 448);
  g.globalAlpha = 1;
}
