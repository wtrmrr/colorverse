import { applyAttract, drawForces } from './algorithms/attract.js';
import { applyFlow } from './algorithms/flow.js';
import { colorShift } from './algorithms/oscillate.js';
import { applyRecurse } from './algorithms/recurse.js';
import {
  bringToFront,
  characterAt,
  clampCharacterPoint,
  fitCharacters,
  makeCharacter,
  paintCharacters,
  spawnCharacters,
  stepCharacters,
} from './character.js';
import { createRng } from './seed.js';
import { paintAgent, setStrokeScale } from './shapes.js';
import { state } from './state.js';

let agents = [];
let step = 0;
let trail = null;
let live = null;
let bufferWidth = 0;
let bufferHeight = 0;
let needsCapture = true;

function wrap01(value) {
  const wrapped = value % 1;
  return wrapped < 0 ? wrapped + 1 : wrapped;
}

function spawn(seed) {
  if (state.mode === 'character') return spawnCharacters(seed, state.character.count);
  const rng = createRng(seed);
  const next = [];
  for (let index = 0; index < 8; index += 1) {
    const nx = 0.08 + rng() * 0.36;
    const ny = 0.1 + rng() * 0.8;
    rng();
    rng();
    rng();
    rng();
    rng();
    const phase = rng() * Math.PI * 2;
    const freq = 0.55 + rng() * 1.35;
    rng();
    next.push({
      nx,
      ny,
      recipe: index,
      scale: 1,
      mirror: true,
      phase,
      freq,
      depth: 0,
      introduced: false,
      vx: 0,
      vy: 0,
    });
  }
  return next;
}

function publishMotion() {
  const living = livingAgents();
  const meanScale = living.length
    ? living.reduce((sum, agent) => sum + (agent.scale || 1), 0) / living.length
    : 1;
  state.fieldSound.count = living.length;
  state.fieldSound.meanScale = meanScale;
  const root = document.documentElement;
  root.dataset.step = String(step);
  root.dataset.agents = String(agents.length);
  if (state.mode === 'character') {
    root.dataset.behavior = state.character.behavior;
    root.dataset.order = agents.map((agent) => agent.id).join(',');
    root.dataset.characters = String(agents.length);
    return;
  }
  state.fieldSound.cast = [];
  root.dataset.behavior = '';
  root.dataset.order = '';
  root.dataset.characters = '';
}

function publishSeed() {
  const root = document.documentElement;
  root.dataset.seed = String(state.seed);
  root.dataset.spawn = agents.slice(0, 4).map((agent) => agent.nx.toFixed(4)).join(',');
  publishMotion();
}

export function pickCharacter(nx, ny) {
  if (state.mode !== 'character') return null;
  return characterAt(agents, nx, ny, state.view);
}

export function promoteCharacter(id) {
  if (state.mode !== 'character') return null;
  const agent = bringToFront(agents, id);
  publishMotion();
  return agent;
}

export function cueCharacter(event) {
  cue(event);
}

export function fieldOpen() {
  return state.mode !== 'legacy';
}

function prime(surface, p, palette) {
  surface.colorMode(p.RGB, 255);
  surface.ellipseMode(p.CENTER);
  surface.rectMode(p.CORNER);
  surface.background(palette.ground[0], palette.ground[1], palette.ground[2]);
}

function wipe(surface) {
  const context = surface.drawingContext;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = 'copy';
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  context.restore();
}

function cover(p, palette) {
  const context = p.drawingContext;
  const ground = palette.ground;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = 'source-over';
  context.globalAlpha = 1;
  context.fillStyle = `rgb(${ground[0]}, ${ground[1]}, ${ground[2]})`;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  context.restore();
}

function ensureTrail(p, palette) {
  const mismatch = !trail || bufferWidth !== p.width || bufferHeight !== p.height;
  if (!mismatch) {
    if (needsCapture) {
      prime(trail, p, palette);
      trail.image(p.get(), 0, 0, p.width, p.height);
      needsCapture = false;
    }
    return;
  }
  const shot = p.get();
  if (trail && trail.remove) trail.remove();
  if (live && live.remove) live.remove();
  trail = p.createGraphics(p.width, p.height);
  live = p.createGraphics(p.width, p.height);
  bufferWidth = p.width;
  bufferHeight = p.height;
  prime(trail, p, palette);
  prime(live, p, palette);
  trail.image(shot, 0, 0, p.width, p.height);
  needsCapture = false;
}

export function memorySurface() {
  return fieldOpen() && trail ? trail : null;
}

export function clearMemory(palette) {
  needsCapture = !fieldOpen();
  if (!trail || !palette) return;
  trail.background(palette.ground[0], palette.ground[1], palette.ground[2]);
}

export function resetField(p) {
  step = 0;
  state.forces.length = 0;
  document.documentElement.dataset.forces = '0';
  document.documentElement.dataset.force = '';
  state.pointerEnergy = 0;
  state.dragCharacterId = null;
  state.pointerVelocity.x = 0;
  state.pointerVelocity.y = 0;
  agents = spawn(state.seed >>> 0);
  fitDensity();
  state.soundEvents.length = 0;
  earCooldown = 0;
  touchCooldown = 0;
  gestureHeard = false;
  if (p) {
    p.noiseSeed(state.seed >>> 0);
    p.noiseDetail(3, 0.45);
  }
  publishSeed();
}

function extraAgent(index) {
  const rng = createRng((state.seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0);
  return {
    nx: 0.12 + rng() * 0.76,
    ny: 0.1 + rng() * 0.8,
    recipe: index % 10,
    scale: 1,
    mirror: true,
    phase: rng() * Math.PI * 2,
    freq: 0.55 + rng() * 1.35,
    depth: 0,
    introduced: false,
    vx: 0,
    vy: 0,
  };
}

export function fitDensity() {
  if (state.mode === 'character') {
    fitCharacters(agents, state.character.count, state.seed >>> 0);
    publishMotion();
    return;
  }
  const cap = state.density;
  while (agents.length > cap) agents.pop();
  while (agents.length < cap) agents.push(extraAgent(agents.length));
  publishMotion();
}

function settle() {
  for (const agent of agents) {
    agent.vx *= 0.94;
    agent.vy *= 0.94;
  }
}

function integrate() {
  const maxSpeed = 0.0072;
  for (const agent of agents) {
    const speed = Math.hypot(agent.vx, agent.vy);
    if (speed > maxSpeed) {
      agent.vx = (agent.vx / speed) * maxSpeed;
      agent.vy = (agent.vy / speed) * maxSpeed;
    }
    const pace = state.speed;
    agent.nx = wrap01(agent.nx + agent.vx * pace);
    agent.ny = wrap01(agent.ny + agent.vy * pace);
  }
}

function livingAgents() {
  if (state.mode === 'autonomous' || state.mode === 'character') return agents;
  return agents.filter((agent) => agent.introduced);
}

function paintAgents(surface, palette, list) {
  const shifting = state.mode === 'autonomous' && state.algorithms.oscillate;
  surface.rectMode(surface.CORNER);
  for (const agent of list) {
    paintAgent(surface, state.mode, palette, state.pointer, agent, colorShift(agent, step, shifting));
  }
}

function rememberShape(point, recipe) {
  if (state.mode === 'character') {
    const placed = clampCharacterPoint(point.nx, point.ny);
    const rng = createRng((state.seed ^ Math.imul(agents.length + 11, 0x85ebca6b)) >>> 0);
    const agent = makeCharacter({ ...placed, slot: agents.length }, rng);
    agents.push(agent);
    while (agents.length > state.character.count) agents.shift();
    cue({
      type: 'create',
      nx: agent.nx,
      ny: agent.ny,
      scale: agent.instanceScale,
      slot: agent.slot,
      voice: agent.voice,
    });
    return agent;
  }
  const agent = {
    nx: point.nx,
    ny: point.ny,
    recipe,
    scale: 1,
    mirror: true,
    phase: Math.PI * (point.nx + point.ny),
    freq: 0.9,
    depth: 0,
    introduced: true,
    vx: 0,
    vy: 0,
  };
  agents.push(agent);
  while (agents.length > state.density) agents.shift();
  cue({ type: 'create', nx: agent.nx, ny: agent.ny, scale: agent.scale });
  return agent;
}

let earCooldown = 0;
let touchCooldown = 0;
let gestureHeard = false;

const EVENT_QUEUE = 12;

function cue(event) {
  if (state.soundEvents.length >= EVENT_QUEUE) state.soundEvents.shift();
  state.soundEvents.push(event);
}

function listen(list) {
  if (earCooldown > 0) earCooldown -= 1;
  if (touchCooldown > 0) touchCooldown -= 1;

  for (const agent of list) {
    const speed = Math.hypot(agent.vx, agent.vy);
    if (speed < 0.00015) continue;
    const heading = Math.atan2(agent.vy, agent.vx);
    if (agent.ear == null) {
      agent.ear = heading;
      continue;
    }
    if (state.sound.setting === 'ambient') continue;
    const delta = Math.abs(Math.atan2(Math.sin(heading - agent.ear), Math.cos(heading - agent.ear)));
    if (earCooldown === 0 && delta > 1.2) {
      agent.ear = heading;
      earCooldown = 70;
      cue({ type: 'turn', nx: agent.nx, ny: agent.ny, scale: agent.scale || 1 });
      break;
    }
  }

  if (touchCooldown > 0 || state.sound.setting === 'ambient') return;
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const distance = Math.hypot(list[i].nx - list[j].nx, list[i].ny - list[j].ny);
      if (distance > 0.05) continue;
      const merge = distance < 0.02 && state.algorithms.attract;
      cue({
        type: merge ? 'merge' : 'collide',
        nx: (list[i].nx + list[j].nx) / 2,
        ny: (list[i].ny + list[j].ny) / 2,
        scale: Math.max(list[i].scale || 1, list[j].scale || 1),
      });
      touchCooldown = merge ? 90 : 50;
      return;
    }
  }
}

function paintPending() {
  while (state.pendingShapes.length) {
    const point = state.pendingShapes.shift();
    rememberShape(point, agents.length % 10);
  }
}

function stampGesture(palette) {
  paintAgent(trail, state.mode, palette, state.pointer, {
    nx: state.pointer.nx,
    ny: state.pointer.ny,
    recipe: state.gestureRecipe,
    scale: 1,
    mirror: true,
    phase: 0,
    freq: 1,
    depth: 0,
  }, 0);
}

function runCharacters(p) {
  if (state.paused) {
    paintPending();
    stepCharacters(p, agents, true);
    publishMotion();
    return;
  }

  step += 1;
  const events = stepCharacters(p, agents, false);
  for (let index = 0; index < events.length; index += 1) cue(events[index]);
  state.pointerEnergy *= 0.9;
  state.pointerVelocity.x *= 0.82;
  state.pointerVelocity.y *= 0.82;
  paintPending();
  if (state.drawing && !gestureHeard) {
    gestureHeard = true;
    cue({
      type: 'create',
      nx: state.pointer.nx,
      ny: state.pointer.ny,
      scale: 1,
      slot: 0,
      voice: 'keys',
    });
  }
  if (!state.drawing) gestureHeard = false;
  if (state.trail > 0.08 && step % 12 === 0) {
    paintCharacters(trail, agents, { alpha: 14 + state.trail * 20, echoes: false, trail: true });
  }
  publishMotion();
}

export function stepField(p, palette) {
  if (!fieldOpen()) {
    needsCapture = true;
    return;
  }
  state.view.width = p.width;
  state.view.height = p.height;
  ensureTrail(p, palette);
  if (state.mode === 'character') {
    runCharacters(p);
    return;
  }
  if (state.paused) {
    paintPending();
    if (state.drawing) stampGesture(palette);
    publishMotion();
    return;
  }

  const flags = state.algorithms;
  const autonomous = state.mode === 'autonomous';
  const steered = state.pointerEnergy > 0.02 || Boolean(state.dragForce);
  const freeRun = autonomous && flags.flow;
  const dragging = Boolean(state.dragForce);
  const attractOn = autonomous && flags.attract;
  const living = livingAgents();

  if (freeRun || steered) {
    step += 1;
    applyFlow(p, living, step, state.pointer, state.pointerEnergy, freeRun);
  } else {
    settle();
  }

  if (dragging || attractOn) {
    const forces = dragging ? state.forces.concat(state.dragForce) : state.forces;
    applyAttract(living, state.pointer, forces, state.pointerEnergy, dragging);
  }
  if (freeRun || steered || dragging || attractOn) integrate();
  const before = agents.length;
  if (autonomous && flags.recurse) applyRecurse(agents, step, state.seed >>> 0, state.density);
  if (agents.length > before) {
    const child = agents[agents.length - 1];
    cue({ type: 'divide', nx: child.nx, ny: child.ny, scale: child.scale || 0.5 });
  }
  listen(living);

  state.pointerEnergy *= 0.9;
  paintPending();
  if (state.drawing && !gestureHeard) {
    gestureHeard = true;
    cue({ type: 'create', nx: state.pointer.nx, ny: state.pointer.ny, scale: 1 });
  }
  if (!state.drawing) gestureHeard = false;
  if (state.drawing) stampGesture(palette);
  publishMotion();
}

export function paintStill(surface, palette, viewWidth) {
  const ground = palette.ground;
  surface.background(ground[0], ground[1], ground[2]);
  if (!fieldOpen() || !trail) return;
  surface.image(trail, 0, 0, surface.width, surface.height);
  const scale = surface.width / Math.max(1, viewWidth || surface.width);
  setStrokeScale(scale);
  try {
    if (state.mode === 'character') paintCharacters(surface, agents, { echoes: true });
    else paintAgents(surface, palette, livingAgents());
    if (state.forces.length) drawForces(surface, state.forces);
  } finally {
    setStrokeScale(1);
  }
}

export function presentField(p, palette) {
  if (!fieldOpen() || !trail || !live) return;
  wipe(live);
  if (state.mode === 'character') paintCharacters(live, agents, { hits: true, echoes: true });
  else paintAgents(live, palette, livingAgents());
  if (state.forces.length) drawForces(live, state.forces);
  cover(p, palette);
  p.image(trail, 0, 0, p.width, p.height);
  p.image(live, 0, 0, p.width, p.height);
}
