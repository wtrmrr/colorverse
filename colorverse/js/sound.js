// Web Audio graph on the context p5.sound already owns.
// Notes are scheduled on the audio clock. The animation frame only looks ahead.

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
let bus = null;
let voices = [];
let drone = null;
let bass = null;
let delaySend = null;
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

function pitch(nx, scale, registerShift = 0, degreeOffset = 0) {
  const degrees = DEGREES[state.sound.setting] || DEGREES.ambient;
  const span = degrees.length * 2;
  const index = Math.floor(clamp(nx, 0, 0.999) * span) + degreeOffset;
  const octave = Math.floor(index / degrees.length);
  const degree = degrees[((index % degrees.length) + degrees.length) % degrees.length];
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
  bus = compressor;

  master = context.createGain();
  master.gain.value = 0;
  compressor.connect(master);
  master.connect(context.destination);

  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 480;
  filter.Q.value = 0.6;
  const body = context.createGain();
  body.gain.value = 0;
  filter.connect(body);
  body.connect(compressor);

  const low = context.createOscillator();
  const high = context.createOscillator();
  low.type = 'sine';
  high.type = 'triangle';
  low.frequency.value = 110;
  high.frequency.value = 110;
  const lowGain = context.createGain();
  const highGain = context.createGain();
  lowGain.gain.value = 0.7;
  highGain.gain.value = 0.15;
  low.connect(lowGain);
  high.connect(highGain);
  lowGain.connect(filter);
  highGain.connect(filter);
  low.start();
  high.start();
  drone = { low, high, lowGain, highGain, filter, body };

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
  if (drone) drone.body.gain.setTargetAtTime(0, time, 0.15);
  if (bass) bass.amp.gain.setTargetAtTime(0, time, 0.12);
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

function strike(time, frequency, duration, partialMix, partialRatio, gainScale = 1) {
  if (!context) return;
  const voice = claimVoice(time);
  const peak = (state.sound.setting === 'ambient' ? 0.09 : 0.07) * gainScale;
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
  if (state.mode === 'character') {
    playCharacterEvent(event, time);
    return;
  }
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

function updateDrone(now) {
  if (!drone) return;
  const pointer = state.pointer;
  const scale = state.fieldSound.meanScale || 1;
  const frequency = pitch(pointer.nx, scale);
  const span = state.sound.setting === 'experimental' ? 3400 : 1800;
  const cutoff = 220 + (1 - pointer.ny) * span;
  const breath = state.algorithms.oscillate ? 1 + Math.sin(now * 0.35) * 0.08 : 1;
  const wander = state.sound.setting === 'experimental' ? 1 + Math.sin(now * 1.6) * 0.1 : 1;
  drone.low.frequency.setTargetAtTime(frequency, now, 0.18);
  drone.high.frequency.setTargetAtTime(frequency * 1.005, now, 0.18);
  drone.filter.frequency.setTargetAtTime(clamp(cutoff * breath * wander, 160, 4200), now, 0.14);
  const bright = state.sound.setting === 'experimental' ? 0.45 : pointer.ny < 0.45 ? 0.28 : 0.1;
  drone.lowGain.gain.setTargetAtTime(0.75, now, 0.2);
  drone.highGain.gain.setTargetAtTime(bright, now, 0.2);
  const level = state.sound.setting === 'rhythmic' ? 0.55 : 0.8;
  drone.body.gain.setTargetAtTime(level, now, 0.25);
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

export function musicalClock() {
  const base = state.sound.setting === 'experimental' ? 0.42
    : state.sound.setting === 'ambient' ? 0.6
    : 0.5;
  const tempo = state.mode === 'character' ? (state.fieldSound.tempo || 1) : 1;
  const step = base / clamp(tempo, 0.9, 1.1);
  const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  const cycle = now / step;
  const beat = Math.floor(cycle);
  return { beat, phase: cycle - beat, step };
}

function ensureCharacterVoices() {
  if (bass || !context || !bus) return;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  filter.Q.value = 0.4;
  const gain = context.createGain();
  gain.gain.value = 0;
  const osc = context.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 55;
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(bus);
  osc.start();
  bass = { osc, filter, amp: gain };

  const delay = context.createDelay(0.8);
  delay.delayTime.value = 0.37;
  const feedback = context.createGain();
  feedback.gain.value = 0.2;
  const wet = context.createGain();
  wet.gain.value = 0.4;
  const input = context.createGain();
  input.gain.value = 1;
  input.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(wet);
  wet.connect(bus);
  delaySend = { delay, input };
}

function tapDelay(time, frequency, peak) {
  if (!delaySend || !context || peak < 0.002) return;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(frequency, time);
  osc.connect(gain);
  gain.connect(delaySend.input);
  envelope(gain.gain, time, peak, 0.45);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
  osc.start(time);
  osc.stop(time + 0.55);
}

function playCharacterEvent(event, time) {
  const music = clamp(state.character.music, 0, 1);
  if (music < 0.02 || !event) return;
  const scale = event.scale || 1;
  const motion = state.fieldSound.motion || 0;
  const energy = clamp(0.65 + motion * 0.7, 0.4, 1.4) * music;
  const register = state.pointer.ny < 0.33 ? 12 : state.pointer.ny > 0.72 ? -12 : 0;
  const articulation = clamp(1 - state.pointerEnergy * 0.4, 0.55, 1);
  const slot = event.slot || 0;
  const nx = event.nx == null ? state.pointer.nx : event.nx;
  const frequency = pitch(nx, scale, register, slot * 2);
  const focusMallet = event.type === 'focus' && event.voice === 'mallet';
  if (event.type === 'mallet' || focusMallet) {
    strike(time, frequency, 0.16 * articulation, 0.36, 3, energy * 1.05);
    return;
  }
  if (event.type === 'overlap') {
    const harmony = pitch(nx, scale, register, slot * 2 + 4);
    strike(time, harmony, 0.7 * articulation, 0.12, 2, energy * 0.55);
    tapDelay(time, harmony, 0.03 * music);
    return;
  }
  if (event.type === 'focus' && event.voice === 'percussion') {
    pulse(time, frequency);
    return;
  }
  if (event.type === 'focus' && event.voice === 'bass') {
    strike(time, frequency / 2, 0.9, 0.06, 2, energy * 0.8);
    return;
  }
  strike(time, frequency, (0.82 + Math.min(1.2, scale) * 0.25) * articulation, 0.12, 2, energy * 0.85);
}

function updateCharacterBed(now) {
  if (!bass) return;
  const cast = state.fieldSound.cast || [];
  const nx = cast.length
    ? cast.reduce((sum, agent) => sum + agent.nx, 0) / cast.length
    : state.pointer.nx;
  const music = clamp(state.character.music, 0, 1);
  const frequency = pitch(nx, state.fieldSound.meanScale || 1, -24, 0);
  const sway = state.fieldSound.sway || 0;
  const motion = state.fieldSound.motion || 0;
  bass.osc.frequency.setTargetAtTime(frequency, now, 0.2);
  const cutoff = 220 + sway * 1600 + motion * 380 + (1 - state.pointer.ny) * 180;
  bass.filter.frequency.setTargetAtTime(clamp(cutoff, 140, 1600), now, 0.18);
  const level = (state.sound.setting === 'rhythmic' ? 0.045 : 0.06) * music;
  bass.amp.gain.setTargetAtTime(level, now, 0.25);
}

function scheduleCharacterScore(now) {
  const clock = musicalClock();
  if (delaySend) delaySend.delay.delayTime.setTargetAtTime(Math.min(0.7, clock.step * 0.75), now, 0.08);
  if (clock.beat <= scoredBeat) return;
  scoredBeat = clock.beat;
  if (state.character.music < 0.03) return;
  const cast = state.fieldSound.cast || [];
  if (!cast.length) return;
  const agent = cast[clock.beat % cast.length];
  const event = {
    nx: agent.nx,
    ny: agent.ny,
    scale: agent.scale,
    slot: agent.slot,
    voice: agent.voice,
  };
  if (state.sound.setting === 'ambient') {
    if (clock.beat % 4 === 0) playCharacterEvent({ ...event, type: 'key' }, now + 0.03);
    return;
  }
  if (state.sound.setting === 'rhythmic') {
    if (clock.beat % 2 === 0) playCharacterEvent({ ...event, type: 'mallet' }, now + 0.02);
    if (clock.beat % 4 === 2) pulse(now + 0.02, pitch(agent.nx, agent.scale, -12, agent.slot));
    return;
  }
  const type = clock.beat % 3 === 1 ? 'mallet' : 'key';
  playCharacterEvent({ ...event, type }, now + 0.02);
  if ((state.fieldSound.overlap || 0) > 0.2 && clock.beat % 4 === 0) {
    tapDelay(now + 0.04, pitch(agent.nx, agent.scale, 0, agent.slot * 2 + 4), 0.025 * state.character.music);
  }
}

function renderCharacterMusic(now) {
  if (drone) drone.body.gain.setTargetAtTime(0, now, 0.1);
  ensureCharacterVoices();
  updateCharacterBed(now);
  scheduleCharacterScore(now);
  drain(now);
  publish();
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
    if (state.mode === 'character') {
      renderCharacterMusic(now);
      return;
    }
    if (bass) bass.amp.gain.setTargetAtTime(0, now, 0.08);
    updateDrone(now);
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
