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
import { state } from './state.js';

let agents = [];
let step = 0;
let trail = null;
let live = null;
let bufferWidth = 0;
let bufferHeight = 0;
let needsCapture = true;
let gestureHeard = false;

const EVENT_QUEUE = 12;

function cue(event) {
  if (state.soundEvents.length >= EVENT_QUEUE) state.soundEvents.shift();
  state.soundEvents.push(event);
}

function publishMotion() {
  const meanScale = agents.length
    ? agents.reduce((sum, agent) => sum + (agent.scale || 1), 0) / agents.length
    : 1;
  state.fieldSound.count = agents.length;
  state.fieldSound.meanScale = meanScale;
  const root = document.documentElement;
  root.dataset.step = String(step);
  root.dataset.agents = String(agents.length);
  root.dataset.behavior = state.character.behavior;
  root.dataset.order = agents.map((agent) => agent.id).join(',');
  root.dataset.characters = String(agents.length);
}

function publishSeed() {
  document.documentElement.dataset.seed = String(state.seed);
  publishMotion();
}

export function pickCharacter(nx, ny) {
  return characterAt(agents, nx, ny, state.view);
}

export function promoteCharacter(id) {
  const agent = bringToFront(agents, id);
  publishMotion();
  return agent;
}

export function cueCharacter(event) {
  cue(event);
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
  return trail;
}

export function clearMemory(palette) {
  needsCapture = false;
  if (!trail || !palette) return;
  trail.background(palette.ground[0], palette.ground[1], palette.ground[2]);
}

export function resetField(p) {
  step = 0;
  state.pointerEnergy = 0;
  state.dragCharacterId = null;
  state.dragForce = null;
  state.pointerVelocity.x = 0;
  state.pointerVelocity.y = 0;
  agents = spawnCharacters(state.seed >>> 0, state.character.count);
  state.soundEvents.length = 0;
  gestureHeard = false;
  if (p) {
    p.noiseSeed(state.seed >>> 0);
    p.noiseDetail(3, 0.45);
  }
  publishSeed();
}

export function fitDensity() {
  fitCharacters(agents, state.character.count, state.seed >>> 0);
  publishMotion();
}

function rememberShape(point) {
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

function paintPending() {
  while (state.pendingShapes.length) {
    rememberShape(state.pendingShapes.shift());
  }
}

export function stepField(p, palette) {
  state.view.width = p.width;
  state.view.height = p.height;
  ensureTrail(p, palette);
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

export function paintStill(surface, palette) {
  const ground = palette.ground;
  surface.background(ground[0], ground[1], ground[2]);
  if (!trail) return;
  surface.image(trail, 0, 0, surface.width, surface.height);
  paintCharacters(surface, agents, { echoes: true });
}

export function presentField(p, palette) {
  if (!trail || !live) return;
  wipe(live);
  paintCharacters(live, agents, { hits: true, echoes: true });
  cover(p, palette);
  p.image(trail, 0, 0, p.width, p.height);
  p.image(live, 0, 0, p.width, p.height);
}
