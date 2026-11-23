// Perlin flow, bent by the pointer. Stamps stay upright.

function mixAngle(from, toward, amount) {
  const weight = Math.max(0, Math.min(1, amount));
  const x = Math.cos(from) * (1 - weight) + Math.cos(toward) * weight;
  const y = Math.sin(from) * (1 - weight) + Math.sin(toward) * weight;
  return Math.atan2(y, x);
}

export function applyFlow(p, agents, step, pointer, energy, freeRun) {
  const z = step * 0.0028;
  for (const agent of agents) {
    const pull = Math.atan2(pointer.ny - agent.ny, pointer.nx - agent.nx);
    const noiseHeading = p.noise(agent.nx * 1.7, agent.ny * 1.7, z) * Math.PI * 2;
    const heading = freeRun
      ? mixAngle(noiseHeading, pull, 0.22 + Math.min(0.58, energy * 1.6))
      : mixAngle(pull, noiseHeading, 0.3);
    const drift = 0.00032 + p.noise(agent.ny * 2.6, z + 5, agent.nx) * 0.00145;
    const speed = freeRun ? drift * (1 + energy) : 0.00045 + Math.min(1, energy) * 0.0021;
    agent.vx = Math.cos(heading) * speed;
    agent.vy = Math.sin(heading) * speed;
  }
}
