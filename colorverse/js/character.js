// Whole-body sprite agents for Characterverse.
// Locomotion is one transform around the feet and the center of balance.
// The draw loop already walks a layer list so a later rig can swap the
// full-body image for aligned parts without a new placement system.
// See assets/CHARACTER_RIG.md.

import { createRng } from './seed.js';
import { musicalClock } from './sound.js';
import { CHARACTER_LIMITS, prefersReducedMotion, state } from './state.js';

export const SPRITE_URL = 'assets/Nexivixen.png';

const TAU = Math.PI * 2;

let sheet = null;
let sheetState = 'loading';
let nextId = 1;
let nextOrder = 1;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function mixAngle(from, toward, amount) {
  const weight = clamp(amount, 0, 1);
  const x = Math.cos(from) * (1 - weight) + Math.cos(toward) * weight;
  const y = Math.sin(from) * (1 - weight) + Math.sin(toward) * weight;
  return Math.atan2(y, x);
}

export function spriteStatus() {
  return sheetState;
}

export function spriteSheet() {
  return sheet;
}

function spriteNote(text) {
  const note = document.getElementById('sprite-note');
  if (note && text) note.textContent = text;
}

export function markSpriteMissing() {
  sheet = null;
  sheetState = 'missing';
  const root = document.documentElement;
  root.dataset.sprite = 'missing';
  root.dataset.spriteSize = '';
  spriteNote('The character file assets/Nexivixen.png did not load.');
}

function measureSheet(image) {
  image.loadPixels();
  const pixels = image.pixels;
  const width = image.width;
  const height = image.height;
  if (!pixels || !width || !height) return null;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let sumX = 0;
  let sumY = 0;
  let count = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const alpha = pixels[(y * width + x) * 4 + 3];
      if (alpha < 16) continue;
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      sumX += x;
      sumY += y;
      count += 1;
    }
  }
  if (!count || maxY < minY) return null;

  const opaqueHeight = maxY - minY + 1;
  const footBand = Math.max(2, Math.round(opaqueHeight * 0.045));
  const footTop = maxY - footBand;
  let footX = 0;
  let footCount = 0;
  for (let y = footTop; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const alpha = pixels[(y * width + x) * 4 + 3];
      if (alpha < 16) continue;
      footX += x;
      footCount += 1;
    }
  }

  const anchorX = (footCount ? footX / footCount : (minX + maxX) / 2) / width;
  const anchorY = (maxY + 1) / height;
  const centroidY = (sumY / count) / height;
  const balanceY = clamp(Math.min(anchorY - 0.12, centroidY), 0.3, anchorY - 0.08);

  return {
    anchorX: clamp(anchorX, 0.05, 0.95),
    anchorY: clamp(anchorY, 0.5, 1),
    balanceY,
    opaque: {
      left: minX / width,
      top: minY / height,
      right: (maxX + 1) / width,
      bottom: (maxY + 1) / height,
    },
  };
}

export function registerSprite(image) {
  if (!image || !image.width || !image.height) {
    markSpriteMissing();
    return;
  }
  let measured = null;
  try {
    measured = measureSheet(image);
  } catch (error) {
    console.warn('Characterverse could not measure the sprite.', error);
  }
  if (!measured) {
    markSpriteMissing();
    return;
  }
  sheet = {
    image,
    width: image.width,
    height: image.height,
    ...measured,
  };
  sheetState = 'ready';
  const root = document.documentElement;
  root.dataset.sprite = 'ready';
  root.dataset.spriteSize = `${image.width}x${image.height}`;
  root.dataset.anchor = `${sheet.anchorX.toFixed(3)},${sheet.anchorY.toFixed(3)},${sheet.balanceY.toFixed(3)}`;
}

function drive() {
  const motion = 0.35 + state.character.intensity * 0.9;
  const pointer = 0.85 + Math.min(1, state.pointerEnergy) * 0.55;
  let pace = state.speed * motion * pointer;
  if (prefersReducedMotion()) pace *= 0.6;
  return clamp(pace, 0.12, 2.4);
}

function frameScale(dt) {
  return clamp(dt || 1, 0.25, 2.5);
}

export function fittedSprite(surface, instanceScale = 1) {
  if (!sheet || !surface) return { w: 1, h: 1 };
  const aspect = sheet.width / Math.max(1, sheet.height);
  const byHeight = surface.height * 0.46;
  const byWidth = (surface.width * 0.46) / aspect;
  const h = Math.min(byHeight, byWidth) * state.character.scale * instanceScale;
  return { w: h * aspect, h };
}

function stageLimits(surface, instanceScale = 1) {
  const view = surface || { width: state.view.width, height: state.view.height };
  const size = fittedSprite(view, instanceScale);
  const width = Math.max(1, view.width);
  const height = Math.max(1, view.height);
  let top = (8 + sheet.anchorY * size.h) / height;
  let bottom = 1 - Math.max(8, size.h * 0.02) / height;
  let left = (sheet.anchorX * size.w) / width + 0.015;
  let right = 1 - ((1 - sheet.anchorX) * size.w) / width - 0.015;
  if (top > bottom - 0.02) {
    const mid = clamp((top + bottom) / 2, 0.2, 0.92);
    top = mid - 0.01;
    bottom = mid + 0.01;
  }
  if (left > right - 0.02) {
    left = 0.2;
    right = 0.8;
  }
  return {
    top: clamp(top, 0.05, 0.98),
    bottom: clamp(bottom, 0.08, 0.99),
    left: clamp(left, 0.02, 0.9),
    right: clamp(right, 0.1, 0.98),
  };
}

function contain(agent, limits, dt) {
  const margin = 0.07;
  const nudge = 0.00018 * dt;
  if (agent.nx < limits.left + margin) agent.vx += nudge;
  else if (agent.nx > limits.right - margin) agent.vx -= nudge;
  if (agent.ny < limits.top + margin) agent.vy += nudge;
  else if (agent.ny > limits.bottom - margin) agent.vy -= nudge;
  agent.nx = clamp(agent.nx, limits.left, limits.right);
  agent.ny = clamp(agent.ny, limits.top, limits.bottom);
}

export function makeCharacter(source, rng) {
  const random = rng || Math.random;
  const id = nextId;
  nextId += 1;
  const order = nextOrder;
  nextOrder += 1;
  return {
    id,
    order,
    kind: 'character',
    nx: source.nx,
    ny: source.ny,
    vx: 0,
    vy: 0,
    scale: 1,
    instanceScale: 0.96 + random() * 0.08,
    rotation: 0,
    bounce: 0,
    breathe: 1,
    phase: random() * TAU,
    freq: 0.75 + random() * 0.7,
    orbitRadius: 0.1 + random() * 0.1,
    orbitSpeed: 0.22 + random() * 0.18,
    energy: 0.2,
    slot: source.slot ?? (id - 1),
    voice: ['keys', 'mallet', 'bass', 'percussion'][(source.slot ?? (id - 1)) % 4],
    echoes: [],
    introduced: true,
    mirror: false,
    depth: 0,
    recipe: 0,
  };
}

function spread(index, count, rng) {
  const nx = count === 1 ? 0.5 : 0.2 + (index / (count - 1)) * 0.6;
  const ny = 0.8 + ((index % 3) - 1) * 0.035;
  return {
    nx: clamp(nx + (rng() - 0.5) * 0.03, 0.16, 0.84),
    ny: clamp(ny + (rng() - 0.5) * 0.03, 0.68, 0.94),
    slot: index,
  };
}

export function spawnCharacters(seed, count) {
  nextId = 1;
  nextOrder = 1;
  const total = clamp(Math.round(count) || CHARACTER_LIMITS.min, CHARACTER_LIMITS.min, CHARACTER_LIMITS.max);
  const rng = createRng(seed >>> 0);
  const list = [];
  for (let index = 0; index < total; index += 1) {
    list.push(makeCharacter(spread(index, total, rng), rng));
  }
  return list;
}

export function fitCharacters(agents, count, seed) {
  const total = clamp(Math.round(count) || CHARACTER_LIMITS.min, CHARACTER_LIMITS.min, CHARACTER_LIMITS.max);
  while (agents.length > total) agents.pop();
  let index = agents.length;
  while (agents.length < total) {
    const rng = createRng((seed ^ Math.imul(index + 3, 0x9e3779b9)) >>> 0);
    agents.push(makeCharacter(spread(index, total, rng), rng));
    index += 1;
  }
}

function poseOf(agent, surface, bounce, rotation, breathe) {
  const size = fittedSprite(surface, agent.instanceScale || 1);
  const hop = (bounce || 0) * size.h;
  return {
    feetX: agent.nx * surface.width,
    feetY: agent.ny * surface.height - hop,
    w: size.w,
    h: size.h,
    balanceFromFeet: (sheet.anchorY - sheet.balanceY) * size.h,
    rotation: rotation || 0,
    breathe: breathe || 1,
  };
}

function bodyLayers() {
  return [{
    id: 'body',
    image: sheet.image,
    pivotX: sheet.anchorX,
    pivotY: sheet.balanceY,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
  }];
}

function drawLayers(surface, pose, alpha) {
  surface.push();
  surface.translate(pose.feetX, pose.feetY);
  surface.scale(pose.breathe);
  surface.translate(0, -pose.balanceFromFeet);
  surface.rotate(pose.rotation);
  if (alpha < 254) surface.tint(255, alpha);
  else surface.noTint();
  surface.imageMode(surface.CORNER);
  surface.blendMode(surface.BLEND);
  const layers = bodyLayers();
  for (let index = 0; index < layers.length; index += 1) {
    const layer = layers[index];
    surface.push();
    surface.translate(layer.offsetX * pose.w, layer.offsetY * pose.h);
    surface.rotate(layer.rotation);
    surface.image(
      layer.image,
      -layer.pivotX * pose.w,
      -layer.pivotY * pose.h,
      pose.w,
      pose.h,
    );
    surface.pop();
  }
  surface.noTint();
  surface.pop();
}

function crisp(surface) {
  if (typeof surface.noSmooth === 'function') surface.noSmooth();
  const context = surface.drawingContext;
  if (context) context.imageSmoothingEnabled = false;
}

function soften(surface) {
  if (typeof surface.smooth === 'function') surface.smooth();
}

export function paintCharacters(surface, agents, options = {}) {
  if (!surface) return;
  if (!sheet) {
    if (options.trail) return;
    noteMissing(surface);
    return;
  }
  crisp(surface);
  const echoes = options.echoes !== false && !options.trail;
  for (let index = 0; index < agents.length; index += 1) {
    const agent = agents[index];
    if (echoes && state.character.intensity > 0.12) {
      const ghosts = agent.echoes || [];
      for (let ghost = 0; ghost < ghosts.length; ghost += 1) {
        const sample = ghosts[ghost];
        const dist = Math.hypot(sample.nx - agent.nx, sample.ny - agent.ny);
        if (dist < 0.004 && Math.abs(sample.rotation - agent.rotation) < 0.01) continue;
        const pose = poseOf(agent, surface, sample.bounce, sample.rotation, sample.breathe);
        pose.feetX = sample.nx * surface.width;
        pose.feetY = sample.ny * surface.height - sample.bounce * pose.h;
        const alpha = 22 + ghost * 16;
        drawLayers(surface, pose, alpha);
      }
    }
    const pose = poseOf(agent, surface, agent.bounce, agent.rotation, agent.breathe);
    const alpha = options.alpha == null ? 255 : options.alpha;
    drawLayers(surface, pose, alpha);
  }
  soften(surface);
  if (options.hits) publishHits(agents, surface);
}

function noteMissing(surface) {
  const width = Math.min(460, Math.max(180, surface.width - 48));
  surface.push();
  surface.noStroke();
  surface.fill(8, 16, 18, 176);
  surface.rect(20, surface.height - 72, width, 44, 8);
  surface.fill(244, 247, 245);
  surface.textSize(13);
  surface.textAlign(surface.LEFT, surface.CENTER);
  surface.text('Add assets/Nexivixen.png to show the character.', 34, surface.height - 50);
  surface.pop();
}

function publishHits(agents, surface) {
  const hits = [];
  for (let index = 0; index < agents.length; index += 1) {
    const agent = agents[index];
    const pose = poseOf(agent, surface, agent.bounce, agent.rotation, agent.breathe);
    hits.push(`${agent.id},${Math.round(pose.feetX)},${Math.round(pose.feetY - pose.balanceFromFeet)}`);
  }
  document.documentElement.dataset.hits = hits.join('|');
  const size = agents[0] ? fittedSprite(surface, agents[0].instanceScale || 1) : null;
  document.documentElement.dataset.drawn = size ? `${Math.round(size.w)}x${Math.round(size.h)}` : '';
}

export function characterAt(agents, nx, ny, view) {
  if (!sheet || !agents.length) return null;
  const width = Math.max(1, view.width);
  const height = Math.max(1, view.height);
  const px = nx * width;
  const py = ny * height;
  for (let index = agents.length - 1; index >= 0; index -= 1) {
    const agent = agents[index];
    if (pointInSprite(agent, px, py, { width, height })) return agent;
  }
  return null;
}

function pointInSprite(agent, px, py, view) {
  const pose = poseOf(agent, view, agent.bounce, agent.rotation, agent.breathe);
  const dx = (px - pose.feetX) / pose.breathe;
  const dy = (py - pose.feetY) / pose.breathe + pose.balanceFromFeet;
  const cos = Math.cos(pose.rotation);
  const sin = Math.sin(pose.rotation);
  const lx = dx * cos + dy * sin;
  const ly = -dx * sin + dy * cos;
  const ix = (lx + sheet.anchorX * pose.w) / pose.w;
  const iy = (ly + sheet.balanceY * pose.h) / pose.h;
  const box = sheet.opaque;
  return ix >= box.left && ix <= box.right && iy >= box.top && iy <= box.bottom;
}

export function bringToFront(agents, id) {
  const index = agents.findIndex((agent) => agent.id === id);
  if (index < 0) return null;
  const agent = agents[index];
  if (index !== agents.length - 1) {
    agents.splice(index, 1);
    nextOrder += 1;
    agent.order = nextOrder;
    agents.push(agent);
  }
  return agent;
}

function rememberEcho(agent) {
  agent.echoes.push({
    nx: agent.nx,
    ny: agent.ny,
    rotation: agent.rotation,
    bounce: agent.bounce,
    breathe: agent.breathe,
  });
  if (agent.echoes.length > 3) agent.echoes.shift();
}

function applyDrag(agent, limits) {
  agent.nx = state.pointer.nx;
  agent.ny = state.pointer.ny;
  agent.vx = state.pointerVelocity.x * 0.85;
  agent.vy = state.pointerVelocity.y * 0.85;
  agent.nx = clamp(agent.nx, limits.left, limits.right);
  agent.ny = clamp(agent.ny, limits.top, limits.bottom);
}

function accelerate(agent, ax, ay, dt, cap) {
  agent.vx += ax * dt;
  agent.vy += ay * dt;
  const drag = Math.pow(0.9, dt);
  agent.vx *= drag;
  agent.vy *= drag;
  const speed = Math.hypot(agent.vx, agent.vy);
  if (speed > cap) {
    agent.vx = (agent.vx / speed) * cap;
    agent.vy = (agent.vy / speed) * cap;
  }
  agent.nx += agent.vx * dt;
  agent.ny += agent.vy * dt;
}

function driftForce(agent, p, pace) {
  const time = performance.now() / 1000;
  const headingNoise = p.noise(agent.nx * 1.6, agent.ny * 1.6, time * 0.07) * TAU;
  let heading = headingNoise;
  if (state.pointerEnergy > 0.02) {
    const pull = Math.atan2(state.pointer.ny - agent.ny, state.pointer.nx - agent.nx);
    heading = mixAngle(headingNoise, pull, 0.18 + state.pointerEnergy * 0.5);
  }
  const speed = 0.00026 * pace;
  return {
    ax: (Math.cos(heading) * speed - agent.vx) * 0.08,
    ay: (Math.sin(heading) * speed - agent.vy) * 0.08,
  };
}

function orbitForce(agent, pace, limits) {
  const time = performance.now() / 1000;
  const centerX = clamp(0.5 + Math.sin(time * 0.05 + agent.slot) * 0.035, limits.left, limits.right);
  const centerY = clamp((limits.top + limits.bottom) * 0.5 + 0.04, limits.top, limits.bottom);
  const radius = agent.orbitRadius * (0.86 + 0.14 * Math.sin(time * 0.31 + agent.phase));
  const angle = agent.phase + time * agent.orbitSpeed * (0.75 + pace * 0.35);
  const tx = clamp(centerX + Math.cos(angle) * radius, limits.left, limits.right);
  const ty = clamp(centerY + Math.sin(angle) * radius * 0.62, limits.top, limits.bottom);
  const stiffness = 0.0015 * pace;
  return {
    ax: (tx - agent.nx) * stiffness,
    ay: (ty - agent.ny) * stiffness,
  };
}

function gatherForce(agent, agents, pace, limits) {
  const view = { width: state.view.width, height: state.view.height };
  const size = fittedSprite(view, agent.instanceScale || 1);
  const sep = Math.max(0.075, (size.w / Math.max(1, view.width)) * 0.72);
  const reach = Math.max(sep + 0.08, (size.w / Math.max(1, view.width)) * 2.6);
  let ax = 0;
  let ay = 0;
  let neighbors = 0;
  for (let index = 0; index < agents.length; index += 1) {
    const other = agents[index];
    if (other.id === agent.id) continue;
    const dx = other.nx - agent.nx;
    const dy = other.ny - agent.ny;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.0008) {
      ax -= 0.0004;
      continue;
    }
    if (dist < sep) {
      const push = (sep - dist) / sep;
      ax -= (dx / dist) * push * 0.0014 * pace;
      ay -= (dy / dist) * push * 0.0014 * pace;
      neighbors += 1;
    } else if (dist < reach) {
      ax += (dx / dist) * 0.00022 * pace;
      ay += (dy / dist) * 0.00022 * pace;
      neighbors += 1;
    }
  }
  if (!neighbors) {
    const homeY = clamp((limits.top + limits.bottom) * 0.55, limits.top, limits.bottom);
    ax += (0.5 - agent.nx) * 0.00012 * pace;
    ay += (homeY - agent.ny) * 0.00012 * pace;
  }
  return { ax, ay };
}

function swayTranslation(agent, pace) {
  const speed = 0.00008 * pace;
  const time = performance.now() / 1000;
  const heading = agent.phase + time * 0.15;
  return {
    ax: (Math.cos(heading) * speed - agent.vx) * 0.06,
    ay: (Math.sin(heading) * speed * 0.35 - agent.vy) * 0.06,
  };
}

function updatePose(agent, behavior, pace, reduced) {
  const time = performance.now() / 1000;
  const amp = behavior === 'sway'
    ? 0.045 + state.character.intensity * 0.1
    : 0.012 * state.character.intensity;
  const sway = Math.sin(time * (0.65 + agent.freq * 0.35) + agent.phase) * amp;
  const lean = clamp(agent.vx * 26, -0.07, 0.07);
  let target = sway + lean;
  if (reduced) target *= 0.3;
  const follow = 0.08;
  agent.rotation = clamp(agent.rotation + (target - agent.rotation) * follow, -0.22, 0.22);

  if (behavior === 'bounce') {
    const hop = Math.cos(musicalClock().phase * TAU);
    const up = hop > 0 ? hop * hop : 0;
    const height = (0.028 + state.character.intensity * 0.04) * (reduced ? 0.28 : 1);
    agent.bounce = up * height;
  } else {
    agent.bounce += (0 - agent.bounce) * 0.14;
  }

  const breathAmp = reduced ? 0 : 0.018 * state.character.intensity;
  agent.breathe = 1 + Math.sin(time * 0.55 * agent.freq + agent.phase) * breathAmp;
}

function overlapAmount(agents) {
  if (!sheet || agents.length < 2) return { amount: 0, pair: null };
  const view = { width: Math.max(1, state.view.width), height: Math.max(1, state.view.height) };
  let amount = 0;
  let pair = null;
  for (let i = 0; i < agents.length; i += 1) {
    for (let j = i + 1; j < agents.length; j += 1) {
      const a = bodySpan(agents[i], view);
      const b = bodySpan(agents[j], view);
      const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (overlapX <= 0 || overlapY <= 0) continue;
      const score = (overlapX * overlapY) / Math.max(0.0001, a.width * a.height);
      if (score > amount) {
        amount = score;
        pair = [agents[i], agents[j]];
      }
    }
  }
  return { amount: clamp(amount, 0, 1), pair };
}

function bodySpan(agent, view) {
  const size = fittedSprite(view, agent.instanceScale || 1);
  const box = sheet.opaque;
  const w = (size.w * (box.right - box.left)) / view.width;
  const h = (size.h * (box.bottom - box.top)) / view.height;
  const left = agent.nx - sheet.anchorX * (size.w / view.width) + box.left * (size.w / view.width);
  const top = agent.ny - sheet.anchorY * (size.h / view.height) + box.top * (size.h / view.height);
  return { left, top, right: left + w, bottom: top + h, width: w, height: h };
}

let overlapAt = 0;

export function stepCharacters(p, agents, frozen) {
  const events = [];
  if (!agents.length) return events;
  const dt = frameScale((p.deltaTime || 16.67) / 16.67);
  const pace = drive();
  const reduced = prefersReducedMotion();
  const behavior = state.character.behavior;
  const limitsFor = (agent) => (sheet
    ? stageLimits({ width: state.view.width, height: state.view.height }, agent.instanceScale || 1)
    : { top: 0.2, bottom: 0.94, left: 0.12, right: 0.88 });

  let motion = 0;
  let sway = 0;
  for (let index = 0; index < agents.length; index += 1) {
    const agent = agents[index];
    const limits = limitsFor(agent);
    const dragged = state.dragCharacterId === agent.id;
    if (dragged) {
      applyDrag(agent, limits);
      updatePose(agent, behavior, pace, reduced);
      agent.bounce = 0;
    } else if (!frozen) {
      let force = { ax: 0, ay: 0 };
      if (behavior === 'orbit') force = orbitForce(agent, pace, limits);
      else if (behavior === 'gather') force = gatherForce(agent, agents, pace, limits);
      else if (behavior === 'sway') force = swayTranslation(agent, pace);
      else if (behavior === 'bounce') force = driftForce(agent, p, pace * 0.28);
      else force = driftForce(agent, p, pace);

      if (state.dragForce && !dragged) {
        const dx = state.dragForce.nx - agent.nx;
        const dy = state.dragForce.ny - agent.ny;
        const dist = Math.hypot(dx, dy) + 0.08;
        force.ax += (dx / dist) * 0.00048 * pace;
        force.ay += (dy / dist) * 0.00048 * pace;
      }
      const cap = 0.00115 * Math.max(0.45, pace);
      accelerate(agent, force.ax, force.ay, dt, cap);
      contain(agent, limits, dt);
      updatePose(agent, behavior, pace, reduced);
      if (p.frameCount % 8 === 0) rememberEcho(agent);
    }
    const speed = Math.hypot(agent.vx, agent.vy);
    const targetEnergy = clamp(speed / 0.0012, 0, 1);
    agent.energy += (targetEnergy - agent.energy) * 0.08;
    motion += agent.energy;
    sway += Math.abs(agent.rotation);
  }

  const count = agents.length;
  state.fieldSound.motion = motion / count;
  state.fieldSound.sway = sway / count;
  const overlap = overlapAmount(agents);
  state.fieldSound.overlap = overlap.amount;
  state.fieldSound.cast = agents.map((agent) => ({
    nx: agent.nx,
    ny: agent.ny,
    slot: agent.slot,
    scale: agent.instanceScale || 1,
    voice: agent.voice,
    energy: agent.energy,
  }));
  const tempoTarget = state.sound.setting === 'experimental' ? 1 + state.pointerEnergy * 0.06 : 1;
  state.fieldSound.tempo += (tempoTarget - (state.fieldSound.tempo || 1)) * 0.03;

  const now = performance.now() / 1000;
  if (!frozen && overlap.pair && overlap.amount > 0.18 && now - overlapAt > 0.85) {
    overlapAt = now;
    const [first, second] = overlap.pair;
    events.push({
      type: 'overlap',
      nx: (first.nx + second.nx) / 2,
      ny: (first.ny + second.ny) / 2,
      scale: Math.max(first.instanceScale || 1, second.instanceScale || 1),
      slot: first.slot,
      voice: first.voice,
    });
  }
  return events;
}

export function clampCharacterPoint(nx, ny) {
  if (!sheet) return { nx, ny };
  const limits = stageLimits({
    width: Math.max(1, state.view.width),
    height: Math.max(1, state.view.height),
  }, 1);
  return {
    nx: clamp(nx, limits.left, limits.right),
    ny: clamp(ny, limits.top, limits.bottom),
  };
}
