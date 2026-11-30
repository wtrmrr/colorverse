import { applyAttract, drawForces } from './algorithms/attract.js';
import { applyFlow } from './algorithms/flow.js';
import { colorShift } from './algorithms/oscillate.js';
import { applyRecurse } from './algorithms/recurse.js';
import { behaviorFor, stepEcosystem } from './behaviors.js';
import { degreeFromPosition, registerForScale, scaleFor } from './music/harmony.js';
import { createRng } from './seed.js';
import { paintAgent, paintMotif, setStrokeScale } from './shapes.js';
import { currentKeys, state } from './state.js';

let agents = [];
let keyMarks = [];
let step = 0;
let serial = 1;
let trail = null;
let live = null;
let bufferWidth = 0;
let bufferHeight = 0;
let needsCapture = true;

function wrap01(value) {
  const wrapped = value % 1;
  return wrapped < 0 ? wrapped + 1 : wrapped;
}

function takeOrder() {
  const order = serial;
  serial += 1;
  return order;
}

function stamp(agent, introduced) {
  if (agent.id == null) {
    agent.id = takeOrder();
    agent.order = agent.id;
  }
  if (agent.order == null) agent.order = agent.id;
  if (!agent.behavior) agent.behavior = behaviorFor(agent.id, state.ecosystemMix);
  if (agent.age == null) agent.age = 0;
  if (agent.energy == null) agent.energy = 0.35 + (agent.id % 7) * 0.08;
  if (agent.pace == null) agent.pace = 0.7 + (agent.id % 5) * 0.08;
  if (agent.pulse == null) agent.pulse = 0;
  if (introduced) agent.introduced = true;
  const span = scaleFor(state.sound.harmony).length;
  agent.music = agent.music || {
    degree: degreeFromPosition(agent.nx, span * 2),
    register: registerForScale(agent.scale || 1),
  };
  return agent;
}

function spawn(seed) {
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
  return next.map((agent) => stamp(agent, false));
}

function publishMotion() {
  const root = document.documentElement;
  const living = livingAgents();
  const meanScale = living.length
    ? living.reduce((sum, agent) => sum + (agent.scale || 1), 0) / living.length
    : 1;
  state.fieldSound.count = living.length;
  state.fieldSound.meanScale = meanScale;
  state.fieldSound.voices = living.slice(0, 8).map((agent) => ({
    id: agent.id,
    nx: agent.nx,
    ny: agent.ny,
    scale: agent.scale || 1,
    degree: agent.music ? agent.music.degree : 0,
    behavior: agent.behavior,
  }));
  const stack = sceneItems();
  const front = stack[stack.length - 1];
  root.dataset.front = front ? `${front.kind}:${front.order}` : '';
  root.dataset.marks = String(keyMarks.length);
  if (state.fieldSound.playedId != null) {
    const heard = agents.find((agent) => agent.id === state.fieldSound.playedId);
    if (heard) heard.pulse = 1;
    state.fieldSound.playedId = null;
  }
  root.dataset.step = String(step);
  root.dataset.agents = String(agents.length);
}

function publishSeed() {
  const root = document.documentElement;
  root.dataset.seed = String(state.seed);
  root.dataset.spawn = agents.slice(0, 4).map((agent) => agent.nx.toFixed(4)).join(',');
  publishMotion();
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
  serial = 1;
  keyMarks = [];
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
  return stamp({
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
  }, false);
}

export function fitDensity() {
  const cap = state.density;
  while (agents.length > cap) retireOldest();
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
  if (state.mode === 'manual') return agents.filter((agent) => agent.introduced);
  return agents;
}

function sceneItems() {
  const items = livingAgents().map((agent) => ({
    kind: 'agent',
    order: agent.order || 0,
    agent,
  }));
  for (const mark of keyMarks) {
    items.push({
      kind: mark.kind,
      order: mark.order || 0,
      mark,
    });
  }
  items.sort((left, right) => left.order - right.order);
  return items;
}

function paintMark(surface, palette, mark) {
  const pointer = { nx: mark.nx, ny: mark.ny };
  if (mark.kind === 'motif') {
    paintMotif(surface, state.mode, palette, pointer, mark.key);
    return;
  }
  paintAgent(surface, state.mode, palette, pointer, {
    nx: mark.nx,
    ny: mark.ny,
    recipe: mark.recipe || 0,
    scale: 1,
    mirror: true,
    phase: 0,
    freq: 1,
    depth: 0,
  }, 0);
}

function paintScene(surface, palette) {
  const shifting = state.mode === 'autonomous' && state.algorithms.oscillate;
  surface.rectMode(surface.CORNER);
  for (const item of sceneItems()) {
    if (item.agent) {
      const agent = item.agent;
      const pulse = agent.pulse || 0;
      const shown = pulse > 0.02
        ? { ...agent, scale: (agent.scale || 1) * (1 + pulse * 0.08) }
        : agent;
      paintAgent(surface, state.mode, palette, state.pointer, shown, colorShift(agent, step, shifting));
      if (agent.pulse > 0) agent.pulse *= 0.9;
      continue;
    }
    paintMark(surface, palette, item.mark);
  }
}

function cueKey(mark) {
  const span = scaleFor(state.sound.harmony).length;
  cue({
    type: 'key',
    key: mark.key,
    id: mark.id,
    nx: mark.nx,
    ny: mark.ny,
    scale: 1,
    degree: degreeFromPosition(mark.nx, span * 2),
  });
}

function syncMarks() {
  const activeKeys = new Set(currentKeys());
  for (const key of activeKeys) {
    let mark = keyMarks.find((item) => item.kind === 'motif' && item.key === key);
    if (!mark) {
      const order = takeOrder();
      mark = {
        kind: 'motif',
        key,
        id: order,
        order,
        nx: state.pointer.nx,
        ny: state.pointer.ny,
        active: true,
      };
      keyMarks.push(mark);
      cueKey(mark);
    } else if (!mark.active) {
      mark.active = true;
      mark.order = takeOrder();
      mark.nx = state.pointer.nx;
      mark.ny = state.pointer.ny;
      cueKey(mark);
    } else {
      mark.nx = state.pointer.nx;
      mark.ny = state.pointer.ny;
    }
  }
  for (const mark of keyMarks) {
    if (mark.kind === 'motif' && !activeKeys.has(mark.key)) mark.active = false;
  }

  if (state.drawing) {
    let gesture = keyMarks.find((item) => item.kind === 'gesture' && item.active);
    if (!gesture) {
      const order = takeOrder();
      gesture = {
        kind: 'gesture',
        id: order,
        order,
        recipe: state.gestureRecipe,
        nx: state.pointer.nx,
        ny: state.pointer.ny,
        active: true,
      };
      keyMarks.push(gesture);
    } else {
      gesture.nx = state.pointer.nx;
      gesture.ny = state.pointer.ny;
      gesture.recipe = state.gestureRecipe;
    }
  } else {
    for (const mark of keyMarks) {
      if (mark.kind === 'gesture' && mark.active) mark.active = false;
    }
  }
  retireMarks();
}

function retireMarks() {
  const settled = keyMarks.filter((mark) => !mark.active);
  const cap = 6;
  while (settled.length > cap) {
    let oldest = settled[0];
    for (const mark of settled) {
      if (mark.order < oldest.order) oldest = mark;
    }
    if (paletteMemory && trail) paintMark(trail, paletteMemory, oldest);
    const index = keyMarks.indexOf(oldest);
    if (index >= 0) keyMarks.splice(index, 1);
    const settledIndex = settled.indexOf(oldest);
    if (settledIndex >= 0) settled.splice(settledIndex, 1);
  }
}

function rememberShape(point, recipe) {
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
  stamp(agent, true);
  agents.push(agent);
  retireOldest(paletteMemory);
  cue({
    type: 'create',
    id: agent.id,
    nx: agent.nx,
    ny: agent.ny,
    scale: agent.scale,
    degree: agent.music.degree,
  });
  return agent;
}

let paletteMemory = null;

function retireOldest() {
  const palette = paletteMemory;
  while (agents.length > state.density) {
    let oldest = agents[0];
    for (const agent of agents) {
      if ((agent.order || 0) < (oldest.order || 0)) oldest = agent;
    }
    if (palette && trail) {
      paintAgent(trail, state.mode, palette, state.pointer, oldest, 0);
    }
    agents = agents.filter((agent) => agent !== oldest);
  }
}

let earCooldown = 0;
let touchCooldown = 0;
let gestureHeard = false;
let phraseCooldown = 0;

export function promoteAt(nx, ny) {
  let chosen = null;
  let best = 0.09;
  for (const agent of livingAgents()) {
    const distance = Math.hypot(agent.nx - nx, agent.ny - ny);
    if (distance < best) {
      best = distance;
      chosen = agent;
    }
  }
  if (!chosen) return null;
  chosen.order = takeOrder();
  chosen.pulse = 1;
  cue({
    type: 'focus',
    id: chosen.id,
    nx: chosen.nx,
    ny: chosen.ny,
    scale: chosen.scale || 1,
    degree: chosen.music ? chosen.music.degree : 0,
  });
  return chosen;
}

const EVENT_QUEUE = 12;

function cue(event) {
  if (state.soundEvents.length >= EVENT_QUEUE) state.soundEvents.shift();
  state.soundEvents.push(event);
  document.documentElement.dataset.lastCue = event.key ? `${event.type}:${event.key}` : event.type;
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

export function stepField(p, palette) {
  if (!fieldOpen()) {
    needsCapture = true;
    return;
  }
  paletteMemory = palette;
  ensureTrail(p, palette);
  state.fieldSound.rawEnergy = state.pointerEnergy || 0;
  if (state.promoteRequest) {
    promoteAt(state.promoteRequest.nx, state.promoteRequest.ny);
    state.promoteRequest = null;
  }
  syncMarks();
  if (state.paused) {
    paintPending();
    if (state.drawing && step % 3 === 0) stampGesture(palette);
    publishMotion();
    return;
  }

  const flags = state.algorithms;
  const autonomous = state.mode === 'autonomous';
  const ecosystem = state.mode === 'ecosystem';
  const steered = state.pointerEnergy > 0.02 || Boolean(state.dragForce);
  const freeRun = autonomous && flags.flow;
  const dragging = Boolean(state.dragForce);
  const attractOn = autonomous && flags.attract;
  let living = livingAgents();

  if (ecosystem) {
    step += 1;
    const children = stepEcosystem(p, living, step, state.seed >>> 0, state.ecosystemMix, state.density);
    for (const child of children) {
      stamp(child, true);
      agents.push(child);
      cue({
        type: 'divide',
        id: child.id,
        nx: child.nx,
        ny: child.ny,
        scale: child.scale,
        degree: child.music.degree,
      });
    }
    retireOldest();
    integrate();
  } else if (freeRun || steered) {
    step += 1;
    applyFlow(p, living, step, state.pointer, state.pointerEnergy, freeRun);
  } else {
    settle();
  }

  if (!ecosystem && (dragging || attractOn)) {
    const forces = dragging ? state.forces.concat(state.dragForce) : state.forces;
    applyAttract(living, state.pointer, forces, state.pointerEnergy, dragging);
  }
  if (!ecosystem && (freeRun || steered || dragging || attractOn)) integrate();
  const before = agents.length;
  if (autonomous && flags.recurse) applyRecurse(agents, step, state.seed >>> 0, state.density);
  for (const agent of agents) {
    if (agent.id == null) {
      stamp(agent, true);
      cue({
        type: 'divide',
        id: agent.id,
        nx: agent.nx,
        ny: agent.ny,
        scale: agent.scale || 0.5,
        degree: agent.music.degree,
      });
    }
  }
  if (agents.length > before && !ecosystem) {
    const child = agents[agents.length - 1];
    if (!state.soundEvents.some((event) => event.id === child.id)) {
      cue({ type: 'divide', id: child.id, nx: child.nx, ny: child.ny, scale: child.scale || 0.5, degree: child.music && child.music.degree });
    }
  }
  living = livingAgents();
  listen(living);

  state.pointerEnergy *= 0.9;
  paintPending();
  if (phraseCooldown > 0) phraseCooldown -= 1;
  if (state.drawing && phraseCooldown === 0) {
    phraseCooldown = 16;
    cue({
      type: 'phrase',
      nx: state.pointer.nx,
      ny: state.pointer.ny,
      scale: state.fieldSound.meanScale || 1,
      degree: Math.floor(state.pointer.nx * 8),
    });
  }
  if (!state.drawing) gestureHeard = false;
  if (state.drawing && step % 3 === 0) stampGesture(palette);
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
    paintScene(surface, palette);
    if (state.forces.length) drawForces(surface, state.forces);
  } finally {
    setStrokeScale(1);
  }
}

export function presentField(p, palette) {
  if (!fieldOpen() || !trail || !live) return;
  wipe(live);
  paintScene(live, palette);
  if (state.forces.length) drawForces(live, state.forces);
  cover(p, palette);
  p.image(trail, 0, 0, p.width, p.height);
  p.image(live, 0, 0, p.width, p.height);
}
