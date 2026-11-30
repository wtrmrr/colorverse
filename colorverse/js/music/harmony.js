// One harmonic palette for every mode. Positions become scale degrees,
// never raw oscillator frequencies.

export const HARMONIES = ['pentatonic', 'dorian', 'lydian'];

const SCALES = {
  pentatonic: [0, 2, 4, 7, 9],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
};

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function harmonyName(name) {
  return HARMONIES.includes(name) ? name : 'pentatonic';
}

export function scaleFor(name) {
  return SCALES[harmonyName(name)];
}

export function rootMidi(seed) {
  return 50 + (Math.abs(seed || 0) % 5) * 2;
}

export function midiFor(seed, harmony, degree, register = 0) {
  const scale = scaleFor(harmony);
  const index = Math.trunc(degree);
  const wrapped = ((index % scale.length) + scale.length) % scale.length;
  const octave = Math.floor(index / scale.length);
  return clamp(rootMidi(seed) + scale[wrapped] + octave * 12 + register, 36, 84);
}

export function frequencyFor(seed, harmony, degree, register = 0) {
  const midi = midiFor(seed, harmony, degree, register);
  return 440 * 2 ** ((midi - 69) / 12);
}

export function degreeFromPosition(nx, scaleLength) {
  return Math.floor(clamp(nx, 0, 0.999) * scaleLength);
}

export function registerForScale(scale) {
  if (scale > 1.15) return -12;
  if (scale < 0.72) return 12;
  return 0;
}
