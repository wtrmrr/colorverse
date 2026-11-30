// Turns pointer, shape, and gesture state into musical expression.
// It does not start oscillators.

import { state } from './state.js';
import { clamp, degreeFromPosition, scaleFor } from './music/harmony.js';

export function smoothGesture() {
  const previous = state.fieldSound.energy || 0;
  const live = Math.max(state.fieldSound.rawEnergy || 0, state.pointerEnergy || 0);
  const next = Math.min(1, Math.max(live, previous * 0.84 + live * 0.32));
  state.fieldSound.energy = next;
  return next;
}

export function expression() {
  const energy = smoothGesture();
  const safeEnergy = Number.isFinite(energy) ? energy : 0;
  const harmony = state.sound.harmony;
  const degrees = scaleFor(harmony).length;
  const intensity = Number(state.sound.intensity);
  return {
    energy: safeEnergy,
    degree: degreeFromPosition(state.pointer.nx, degrees * 2),
    cutoff: 700 + (1 - clamp(state.pointer.ny, 0, 1)) * 2600 + safeEnergy * 400,
    level: clamp(0.72 + safeEnergy * 0.45, 0.55, 1.25) * clamp(Number.isFinite(intensity) ? intensity : 0.7, 0.2, 1),
  };
}

export function tempoNow(stepIndex) {
  const base = clamp(state.sound.tempo || 92, 60, 140);
  if (!state.sound.gestureTempo) return base;
  if (stepIndex % 8 !== 0 && state.fieldSound.liveTempo) return state.fieldSound.liveTempo;
  const energy = state.fieldSound.energy || 0;
  const lifted = base + (energy - 0.15) * 28;
  const next = clamp(lifted, 76, 112);
  state.fieldSound.liveTempo = next;
  return next;
}

export function delayTime(bpm) {
  const beat = 60 / Math.max(40, bpm);
  if (state.sound.delayDivision === 'eighth') return beat / 2;
  if (state.sound.delayDivision === 'quarter') return beat;
  return beat * 0.75;
}

export function delayAmount() {
  const energy = state.fieldSound.energy || 0;
  const drag = state.drawing ? 0.12 : 0;
  return clamp((state.sound.delayMix || 0) + energy * 0.08 + drag, 0, 0.42);
}
