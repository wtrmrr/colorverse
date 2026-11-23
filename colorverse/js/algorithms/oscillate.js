// Color shift only. Size, stroke, and orientation stay with the letter stamps.

export function colorShift(agent, step, active) {
  if (!active) return 0;
  const time = step * 0.018 * agent.freq + agent.phase;
  return Math.sin(time) * 36;
}
