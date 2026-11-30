// Ecosystem personalities. They move a shape. They never change its layer.

import { createRng } from './seed.js';

const NAMES = ['drifter', 'orbiter', 'breather', 'gatherer', 'splitter'];

function wrap01(value) {
  const wrapped = value % 1;
  return wrapped < 0 ? wrapped + 1 : wrapped;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function behaviorFor(id, mix) {
  const tilt = clamp(mix, 0, 1);
  const roll = ((id * 17) % 100) / 100;
  if (roll > 0.82 - tilt * 0.2) return 'splitter';
  if (roll > 0.62) return 'gatherer';
  if (roll > 0.4) return 'breather';
  if (roll > 0.2) return 'orbiter';
  return 'drifter';
}

export function behaviorNames() {
  return NAMES.slice();
}

function nearest(agent, others, maxDistance) {
  let choice = null;
  let best = maxDistance;
  for (const other of others) {
    if (other === agent || other.id === agent.id) continue;
    const distance = Math.hypot(other.nx - agent.nx, other.ny - agent.ny);
    if (distance < best) {
      best = distance;
      choice = other;
    }
  }
  return choice;
}

function drift(agent, p, step) {
  const pace = 0.00055 * (agent.pace || 1) * (0.65 + 0.35 * Math.sin(step * 0.01 + agent.phase));
  const angle = p.noise(agent.nx * 1.4, agent.ny * 1.4, step * 0.004) * Math.PI * 2;
  agent.vx += Math.cos(angle) * pace;
  agent.vy += Math.sin(angle) * pace;
}

function orbit(agent, others, step) {
  const anchor = others.find((other) => other.id === agent.target) || nearest(agent, others, 0.45);
  if (!anchor) {
    agent.target = null;
    return;
  }
  if (agent.target !== anchor.id && step % 90 === agent.id % 90) agent.target = anchor.id;
  const spin = step * 0.02 * (agent.pace || 1) + agent.phase;
  const radius = 0.08 + (agent.id % 5) * 0.012;
  const goalX = wrap01(anchor.nx + Math.cos(spin) * radius);
  const goalY = wrap01(anchor.ny + Math.sin(spin * 0.86) * radius * 0.7);
  agent.vx += (goalX - agent.nx) * 0.04;
  agent.vy += (goalY - agent.ny) * 0.04;
}

function breathe(agent, others, step) {
  const partner = others.find((other) => other.behavior === 'breather' && other.id !== agent.id && Math.hypot(other.nx - agent.nx, other.ny - agent.ny) < 0.22);
  const phase = partner ? partner.phase : agent.phase;
  const wave = 0.5 + 0.5 * Math.sin(step * 0.03 + phase);
  agent.scale = 0.78 + wave * 0.46;
  agent.breath = wave;
  agent.vx += Math.cos(phase) * 0.00008;
  agent.vy += Math.sin(phase) * 0.00008;
}

function gather(agent, others) {
  const neighbor = nearest(agent, others, 0.34);
  if (!neighbor) return;
  const crowd = others.filter((other) => Math.hypot(other.nx - agent.nx, other.ny - agent.ny) < 0.12).length;
  const pull = crowd > 4 ? -0.03 : 0.035;
  agent.vx += (neighbor.nx - agent.nx) * pull;
  agent.vy += (neighbor.ny - agent.ny) * pull;
  if (crowd > 3) {
    const passer = nearest(agent, others.filter((other) => other.behavior === 'drifter'), 0.2);
    if (passer) {
      passer.vx += (agent.nx - passer.nx) * 0.01;
      passer.vy += (agent.ny - passer.ny) * 0.01;
    }
  }
}

function maySplit(agent, others, step, seed, cap) {
  if (agent.behavior !== 'splitter') return null;
  if (others.length >= cap) return null;
  if (step % 80 !== agent.id % 80) return null;
  const crowd = others.filter((other) => Math.hypot(other.nx - agent.nx, other.ny - agent.ny) < 0.1).length;
  if (crowd > 3) {
    agent.vx += 0.0015;
    return null;
  }
  const rng = createRng((seed ^ Math.imul(agent.id + step, 0x85ebca6b)) >>> 0);
  const chance = 0.18 + agent.energy * 0.25;
  if (rng() > chance) return null;
  return {
    nx: wrap01(agent.nx + (rng() - 0.5) * 0.08),
    ny: wrap01(agent.ny + (rng() - 0.5) * 0.08),
    recipe: agent.recipe,
    scale: agent.scale * (0.55 + rng() * 0.2),
    mirror: false,
    phase: agent.phase + rng(),
    freq: agent.freq,
    depth: (agent.depth || 0) + 1,
    parentId: agent.id,
    behavior: behaviorFor(agent.id + step, 0.4),
    energy: agent.energy * 0.8,
    pace: agent.pace,
    introduced: true,
    vx: (rng() - 0.5) * 0.002,
    vy: (rng() - 0.5) * 0.002,
  };
}

export function stepEcosystem(surface, agents, step, seed, mix, cap) {
  const phase = 0.5 + 0.5 * Math.sin(step * 0.004);
  const activity = clamp(0.35 + phase * 0.65 * (0.4 + mix), 0.2, 1);
  const born = [];
  for (const agent of agents) {
    agent.age = (agent.age || 0) + 1;
    agent.energy = clamp((agent.energy || 0.5) * 0.995 + activity * 0.008, 0.15, 1);
    agent.vx *= 0.9;
    agent.vy *= 0.9;
    if (agent.behavior === 'drifter') drift(agent, surface, step);
    else if (agent.behavior === 'orbiter') orbit(agent, agents, step);
    else if (agent.behavior === 'breather') breathe(agent, agents, step);
    else if (agent.behavior === 'gatherer') gather(agent, agents);
    else drift(agent, surface, step * 0.6);
    const child = maySplit(agent, agents.concat(born), step, seed, cap);
    if (child) born.push(child);
    const partner = nearest(agent, agents, 0.18);
    if (partner && partner.behavior === 'breather' && agent.behavior === 'breather') {
      agent.phase += (partner.phase - agent.phase) * 0.02;
    }
  }
  return born;
}
