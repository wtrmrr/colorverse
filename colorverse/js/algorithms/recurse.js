import { createRng } from '../seed.js';
import { FORM_LIMITS } from '../state.js';

const MAX_AGENTS = FORM_LIMITS.max;
const MAX_DEPTH = 3;
const INTERVAL = 130;

function wrap01(value) {
  const wrapped = value % 1;
  return wrapped < 0 ? wrapped + 1 : wrapped;
}

function birth(parent, rng, index) {
  return {
    nx: wrap01(parent.nx + (rng() - 0.5) * 0.14),
    ny: wrap01(parent.ny + (rng() - 0.5) * 0.14),
    recipe: parent.recipe + 1 + index,
    scale: parent.scale * (0.42 + rng() * 0.16),
    mirror: false,
    phase: parent.phase + rng() * Math.PI,
    freq: parent.freq * (0.8 + rng() * 0.5),
    depth: parent.depth + 1,
    vx: 0,
    vy: 0,
  };
}

export function applyRecurse(agents, step, seed, cap = MAX_AGENTS) {
  if (step % INTERVAL !== 0 || agents.length >= cap) return;
  const parents = agents.filter((agent) => agent.depth < MAX_DEPTH);
  if (parents.length === 0) return;

  const rng = createRng((seed ^ Math.imul(step, 997)) >>> 0);
  const parent = parents[Math.floor(rng() * parents.length)];
  const count = 2 + Math.floor(rng() * 2);

  for (let index = 0; index < count && agents.length < cap; index += 1) {
    const child = birth(parent, rng, index);
    agents.push(child);
    if (parent.mirror && agents.length < cap) {
      agents.push({
        ...child,
        nx: wrap01(1 - child.nx),
        phase: child.phase + 0.4,
      });
    }
  }
}
