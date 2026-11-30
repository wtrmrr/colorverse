// Web Audio graph on the context p5.sound already owns.
// Pitched notes and rhythmic pulses are scheduled on the audio clock.
// The animation frame only looks ahead. Nothing is left holding a tone.

import { state } from './state.js';

const SETTINGS = ['ambient', 'rhythmic', 'experimental'];

const DEGREES = {
  ambient: [0, 2, 4, 7, 9],
  rhythmic: [0, 3, 5, 7, 10],
  experimental: [0, 1, 4, 6, 7, 11],
};

const VOICE_LIMIT = 5;
const NOTE_BATCH = 2;
const MASTER = 0.18;

let sketch = null;
let context = null;
let master = null;
let voices = [];
let noiseBuffer = null;
let nextGrid = 0;
let gridIndex = 0;
let notes = 0;
let pulses = 0;
let previousKeys = '';
let scoredBeat = -1;

export function bindSketch(instance) {
  sketch = instance;
  publish();
}

export function soundEnabled() {
  return state.sound.enabled;
}

export function soundSetting() {
  return state.sound.setting;
}

function publish() {
  const root = document.documentElement;
  root.dataset.mute = state.sound.enabled ? '0' : '1';
  root.dataset.soundSetting = state.sound.setting;
  root.dataset.soundNotes = String(notes);
  root.dataset.soundPulses = String(pulses);
  root.dataset.volume = state.sound.volume.toFixed(2);
}

export function setMasterVolume(volume) {
  const next = Math.max(0, Math.min(1, Number(volume) || 0));
  state.sound.volume = next;
  if (master && context && state.sound.enabled) {
    master.gain.setTargetAtTime(masterLevel(), context.currentTime, 0.08);
  }
  publish();
}

function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function rootMidi() {
  return 57 + (state.seed % 6);
}

function pitch(nx, scale, registerShift = 0) {
  const degrees = DEGREES[state.sound.setting] || DEGREES.ambient;
  const span = degrees.length * 2;
  const index = Math.floor(clamp(nx, 0, 0.999) * span);
  const octave = Math.floor(index / degrees.length);
  const degree = degrees[index % degrees.length];
  const sizeDrop = scale > 0.85 ? 12 : scale < 0.55 ? -12 : 0;
  const midi = rootMidi() + degree + octave * 12 - sizeDrop + registerShift;
  return midiToFreq(clamp(midi, 36, 84));
}

function ensureGraph() {
  if (master || !sketch) return;
  context = sketch.getAudioContext();
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -22;
  compressor.knee.value = 8;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.008;
  compressor.release.value = 0.18;

  master = context.createGain();
  master.gain.value = 0;
  compressor.connect(master);
  master.connect(context.destination);

  voices = Array.from({ length: VOICE_LIMIT }, () => {
    const osc = context.createOscillator();
    const partial = context.createOscillator();
    const gain = context.createGain();
    const partialGain = context.createGain();
    osc.type = 'sine';
    partial.type = 'sine';
    gain.gain.value = 0.0001;
    partialGain.gain.value = 0.0001;
    osc.connect(gain);
    partial.connect(partialGain);
    partialGain.connect(gain);
    gain.connect(compressor);
    osc.start();
    partial.start();
    return { osc, partial, gain, partialGain, busyUntil: 0 };
  });

  const length = Math.floor(context.sampleRate * 0.08);
  noiseBuffer = context.createBuffer(1, length, context.sampleRate);
  const channel = noiseBuffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    const fade = 1 - index / length;
    channel[index] = (Math.random() * 2 - 1) * fade * fade;
  }
}

function hush(now) {
  if (!master || !context) return;
  const time = now || context.currentTime;
  master.gain.setTargetAtTime(0, time, 0.12);
}

function masterLevel() {
  return MASTER * Math.max(0, Math.min(1, state.sound.volume));
}

function openMaster(now) {
  master.gain.setTargetAtTime(masterLevel(), now, 0.2);
}

function claimVoice(time) {
  let chosen = voices.find((voice) => voice.busyUntil <= time);
  if (!chosen) {
    chosen = voices.reduce((earliest, voice) => (
      voice.busyUntil < earliest.busyUntil ? voice : earliest
    ));
  }
  return chosen;
}

function strike(time, frequency, duration, partialMix, partialRatio) {
  if (!context) return;
  const voice = claimVoice(time);
  const peak = state.sound.setting === 'ambient' ? 0.14 : 0.11;
  voice.busyUntil = time + duration + 0.05;
  voice.osc.frequency.setValueAtTime(frequency, time);
  voice.partial.frequency.setValueAtTime(frequency * partialRatio, time);
  envelope(voice.gain.gain, time, peak, duration);
  envelope(voice.partialGain.gain, time, peak * partialMix, Math.min(0.22, duration * 0.45));
  notes += 1;
}

function envelope(param, time, peak, duration) {
  const top = Math.max(0.0002, peak);
  param.cancelScheduledValues(time);
  param.setValueAtTime(0.0001, time);
  param.exponentialRampToValueAtTime(top, time + 0.02);
  param.exponentialRampToValueAtTime(0.0001, time + Math.max(0.08, duration));
}

function playEvent(event, time) {
  const scale = event.scale || state.fieldSound.meanScale || 1;
  const duration = (0.28 + Math.min(1.4, scale) * 0.7) * (state.sound.setting === 'rhythmic' ? 0.55 : 1);
  const frequency = pitch(event.nx, scale);
  if (event.type === 'create' || event.type === 'divide') {
    const metallic = state.sound.setting === 'experimental' ? 0.42 : 0.22;
    strike(time, frequency, duration * 1.15, metallic, state.sound.setting === 'experimental' ? 2.97 : 2.51);
    return;
  }
  if (event.type === 'turn') {
    if (state.sound.setting === 'ambient') return;
    strike(time, frequency, duration * 0.6, 0.08, 2);
    return;
  }
  if (event.type === 'collide') {
    strike(time, frequency * 2, 0.18, 0.5, 2.9);
    return;
  }
  if (event.type === 'merge') {
    strike(time, frequency / 2, duration * 1.4, 0.12, 2);
  }
}

function pulse(time, frequency) {
  if (!noiseBuffer) return;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = noiseBuffer;
  filter.type = 'bandpass';
  filter.frequency.value = clamp(frequency * 3, 180, 2400);
  filter.Q.value = 4;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  envelope(gain.gain, time, 0.045, 0.09);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
  source.start(time);
  source.stop(time + 0.12);
  pulses += 1;
}

function gridHits(count) {
  let hits;
  if (count < 6) hits = [0];
  else if (count < 14) hits = [0, 4];
  else if (count < 22) hits = [0, 3, 4];
  else hits = [0, 2, 3, 5];
  if (state.sound.setting === 'experimental') hits = hits.concat(6);
  return hits;
}

function scheduleRhythm(now) {
  if (state.sound.setting === 'ambient') {
    nextGrid = 0;
    return;
  }
  if (!nextGrid || nextGrid < now - 0.2) {
    nextGrid = now + 0.12;
    gridIndex = 0;
  }
  const step = state.sound.setting === 'experimental' ? 0.38 : 0.5;
  const hits = gridHits(state.fieldSound.count || 1);
  let scheduled = 0;
  while (nextGrid < now + 0.18 && scheduled < NOTE_BATCH) {
    if (hits.includes(gridIndex % 8)) {
      const nx = (gridIndex % DEGREES[state.sound.setting].length) / DEGREES[state.sound.setting].length;
      pulse(nextGrid, pitch(nx, state.fieldSound.meanScale, -12));
      scheduled += 1;
    }
    gridIndex += 1;
    nextGrid += step;
  }
}

function fieldVoice(beat) {
  const list = state.fieldSound.voices;
  if (list && list.length) return list[beat % list.length];
  return {
    nx: state.pointer.nx,
    ny: state.pointer.ny,
    scale: state.fieldSound.meanScale || 1,
  };
}

function scheduleScore(now) {
  const step = state.sound.setting === 'experimental' ? 0.42
    : state.sound.setting === 'rhythmic' ? 0.5
    : 0.76;
  const beat = Math.floor(now / step);
  if (scoredBeat >= 0 && beat <= scoredBeat) return;
  scoredBeat = beat;
  const agent = fieldVoice(beat);
  const ny = agent.ny == null ? state.pointer.ny : agent.ny;
  const partial = 0.08 + (1 - clamp(ny, 0, 1)) * 0.34;
  const register = state.pointer.ny < 0.28 ? 12 : 0;
  const frequency = pitch(agent.nx, agent.scale || 1, register);
  if (state.sound.setting === 'ambient') {
    if (beat % 2 !== 0) return;
    strike(now + 0.02, frequency, 1.1, partial, 2.51);
    return;
  }
  if (state.sound.setting === 'rhythmic') {
    if (beat % 4 !== 3) strike(now + 0.02, frequency, 0.48, partial, 2.51);
    return;
  }
  strike(now + 0.02, frequency, 0.34, Math.max(partial, 0.28), 2.97);
}

function drain(now) {
  const batch = state.soundEvents.splice(0, NOTE_BATCH);
  state.soundEvents.length = 0;
  batch.forEach((event, index) => playEvent(event, now + index * 0.04));
}

function keysChanged(keys) {
  const next = keys.join('');
  const started = next.length > previousKeys.length;
  previousKeys = next;
  return started;
}

export function renderSound(keys = []) {
  if (!state.sound.enabled || state.paused || state.mode === 'legacy') {
    state.soundEvents.length = 0;
    hush();
    publish();
    return;
  }
  try {
    ensureGraph();
    if (!context) return;
    const now = context.currentTime;
    openMaster(now);
    scheduleScore(now);
    if (keysChanged(keys)) {
      state.soundEvents.push({
        type: 'create',
        nx: state.pointer.nx,
        ny: state.pointer.ny,
        scale: state.fieldSound.meanScale || 1,
      });
    }
    drain(now);
    scheduleRhythm(now);
    publish();
  } catch (error) {
    console.warn('Colorverse sound skipped a frame.', error);
  }
}

export function setSoundEnabled(enabled, setting) {
  if (setting && SETTINGS.includes(setting)) state.sound.setting = setting;
  state.sound.enabled = Boolean(enabled);
  if (!sketch) {
    publish();
    return state.sound.enabled;
  }
  try {
    if (state.sound.enabled && typeof sketch.userStartAudio === 'function') sketch.userStartAudio();
    if (state.sound.enabled) ensureGraph();
  } catch (error) {
    console.warn('Colorverse sound could not start.', error);
    state.sound.enabled = false;
  }
  if (!state.sound.enabled) hush();
  else if (context) openMaster(context.currentTime);
  nextGrid = 0;
  scoredBeat = -1;
  publish();
  return state.sound.enabled;
}

export function toggleSoundEnabled() {
  return setSoundEnabled(!state.sound.enabled);
}

export function chooseSoundSetting(setting) {
  if (!SETTINGS.includes(setting)) return state.sound.enabled;
  if (state.sound.enabled && state.sound.setting === setting) return setSoundEnabled(false);
  return setSoundEnabled(true, setting);
}
