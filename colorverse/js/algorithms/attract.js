import { state } from '../state.js';

const REACH = 0.06;
const MAX_FORCES = 8;

function rememberForces() {
  document.documentElement.dataset.forces = String(state.forces.length);
  document.documentElement.dataset.force = state.forces.map((force) => force.mode[0]).join('');
}

export function placeForce(nx, ny) {
  const existing = state.forces.find((force) => Math.hypot(force.nx - nx, force.ny - ny) < REACH);
  if (!existing) {
    if (state.forces.length >= MAX_FORCES) state.forces.shift();
    state.forces.push({ nx, ny, mode: 'attract' });
    rememberForces();
    return;
  }
  if (existing.mode === 'attract') {
    existing.mode = 'repel';
    rememberForces();
    return;
  }
  state.forces.splice(state.forces.indexOf(existing), 1);
  rememberForces();
}

export function applyAttract(agents, pointer, forces, energy, pressing) {
  for (const agent of agents) {
    let ax = 0;
    let ay = 0;

    for (const force of forces) {
      const dx = force.nx - agent.nx;
      const dy = force.ny - agent.ny;
      const dist = Math.hypot(dx, dy) + 0.05;
      const weight = 0.00062 / dist;
      const sign = force.mode === 'attract' ? 1 : -1;
      ax += (dx / dist) * weight * sign;
      ay += (dy / dist) * weight * sign;
    }

    const dx = pointer.nx - agent.nx;
    const dy = pointer.ny - agent.ny;
    const dist = Math.hypot(dx, dy) + 0.07;
    const wake = pressing ? 0.0016 : 0.0005 * energy;
    ax += (dx / dist) * wake;
    ay += (dy / dist) * wake;

    agent.vx += ax;
    agent.vy += ay;
  }
}

export function drawForces(p, forces) {
  const unit = Math.min(p.width, p.height);
  for (const force of forces) {
    const x = force.nx * p.width;
    const y = force.ny * p.height;
    const size = unit * (force.mode === 'attract' ? 0.075 : 0.048);
    p.push();
    p.noFill();
    p.stroke(244, 248, 246, force.mode === 'attract' ? 54 : 78);
    p.strokeWeight(1);
    p.ellipse(x, y, size, size);
    if (force.mode === 'repel') p.ellipse(x, y, size * 0.42, size * 0.42);
    p.pop();
  }
}
