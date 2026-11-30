// Musical clock for Colorverse.
// Composition chooses the notes. Instruments play them and then stop.
// The animation frame only looks ahead.

import { state } from './state.js';
import { frequencyFor, harmonyName, midiFor, registerForScale, scaleFor } from './music/harmony.js';
import { createKit } from './music/instruments.js';
import { delayAmount, delayTime, expression, tempoNow } from './music-interaction.js';

const SETTINGS = ['ambient', 'rhythmic', 'experimental'];
const MASTER = 0.82;

let sketch = null;
let context = null;
let kit = null;
let nextTime = 0;
let stepIndex = 0;
let notes = 0;
let pulses = 0;
let keyNotes = 0;
let motifShift = 0;
const MOTIF = [0, 2, 4, 2, 7, 4, 2, 0];
const KEY_MUSIC = {
  l: { voice: 'keys', shift: 0, register: 0 },
  a: { voice: 'mallet', shift: 4, register: 12 },
  s: { voice: 'mallet', shift: 2, register: 12 },
  d: { voice: 'keys', shift: 0, register: -12 },
  e: { voice: 'keys', shift: 2, register: 0 },
  f: { voice: 'mallet', shift: 7, register: 12 },
  g: { voice: 'keys', shift: 5, register: -12 },
  h: { voice: 'mallet', shift: 4, register: 0 },
  j: { voice: 'pad', shift: 2, register: 0 },
  z: { voice: 'hat', shift: 0, register: 0 },
  x: { voice: 'mallet', shift: 6, register: 12 },
  q: { voice: 'keys', shift: 3, register: 0 },
  v: { voice: 'pad', shift: 0, register: 0 },
};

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
  root.dataset.keyNotes = String(keyNotes);
  root.dataset.volume = state.sound.volume.toFixed(2);
  root.dataset.tempo = String(Math.round(state.fieldSound.liveTempo || state.sound.tempo || 92));
  root.dataset.harmony = harmonyName(state.sound.harmony);
  root.dataset.lead = state.fieldSound.lead ? String(state.fieldSound.lead.degree) : '';
  root.dataset.energy = (state.fieldSound.energy || 0).toFixed(2);
}

export function setMasterVolume(volume) {
  state.sound.volume = Math.max(0, Math.min(1, Number(volume) || 0));
  if (kit && context && state.sound.enabled) kit.setMaster(MASTER * state.sound.volume, context.currentTime);
  publish();
}

function ensureGraph() {
  if (kit || !sketch) return;
  context = sketch.getAudioContext();
  kit = createKit(context, context.destination);
}

function hush() {
  if (kit && context) kit.hush(context.currentTime);
}

function level() {
  return expression().level;
}

function playDegree(time, degree, register, voice, cutoff, send) {
  if (!kit) return;
  const frequency = frequencyFor(state.seed, state.sound.harmony, degree, register);
  const amount = level();
  let played = false;
  if (voice === 'mallet') played = kit.mallet(time, frequency, amount, cutoff, send);
  else if (voice === 'bass') played = kit.bass(time, frequency / 2, amount);
  else if (voice === 'pad') played = kit.pad(time, frequency, amount, cutoff);
  else played = kit.keys(time, frequency, amount, cutoff, send);
  if (played) notes += 1;
}

function voiceAt(index) {
  const list = state.fieldSound.voices || [];
  if (!list.length) {
    return {
      nx: state.pointer.nx,
      ny: state.pointer.ny,
      scale: state.fieldSound.meanScale || 1,
      degree: expression().degree,
      id: null,
    };
  }
  return list[index % list.length];
}

function performing(feel) {
  const keys = state.fieldSound.keys || [];
  return keys.length > 0 || state.drawing || state.pointerDown || feel.energy > 0.12;
}

function melodicDegree(step, place, feel, voice) {
  const lead = state.fieldSound.lead;
  const led = lead && step < lead.until;
  if (led) return lead.degree;
  if (performing(feel)) return feel.degree;
  return (voice.degree || 0) + MOTIF[place] + motifShift;
}

function scheduleGrid(time, step, eighth) {
  const setting = state.sound.setting;
  const place = step % 8;
  const feel = expression();
  const send = delayAmount();
  const voice = voiceAt(step);
  const register = registerForScale(voice.scale || 1);
  const degree = melodicDegree(step, place, feel, voice);
  const handsOn = performing(feel);
  const leadVoice = state.fieldSound.lead && step < state.fieldSound.lead.until
    ? state.fieldSound.lead.voice
    : '';
  state.fieldSound.playedId = voice.id;
  if (place === 0 && step > 0 && step % 64 === 0) motifShift = (motifShift + 1) % scaleFor(state.sound.harmony).length;

  if (setting === 'ambient') {
    if (place === 0) {
      playDegree(time, degree, register, 'keys', feel.cutoff, send * 0.6);
      playDegree(time, degree + 2, register, 'pad', feel.cutoff, 0.1);
      playDegree(time, degree + 4, register - 12, 'pad', feel.cutoff * 0.8, 0.05);
    } else if (place === 5 || (handsOn && (place === 2 || place === 7))) {
      playDegree(time, degree + 4, register + 12, leadVoice === 'keys' ? 'keys' : 'mallet', feel.cutoff, send);
    }
    return;
  }

  if (setting === 'rhythmic') {
    if (place === 0 || place === 4) {
      kit.kick(time, feel.level);
      pulses += 1;
      playDegree(time, place === 0 ? 0 : 4, -12, 'bass', 400, 0);
    }
    if (place === 2 || place === 6) {
      kit.snare(time, feel.level * (handsOn ? 1 : 0.85));
      pulses += 1;
    }
    if (handsOn || !(state.sound.complexity < 0.28 && place % 2 === 1)) {
      const hat = place % 2 === 0 ? feel.level : feel.level * (handsOn ? 0.8 : 0.45);
      kit.hat(time, hat);
      pulses += 1;
    }
    if (place % 2 === 1) {
      const melody = leadVoice && leadVoice !== 'hat' && leadVoice !== 'pad' ? leadVoice : 'mallet';
      playDegree(time + eighth * 0.02, degree, melody === 'keys' ? register : register + 12, melody, feel.cutoff, send);
    }
    if (place === 0) playDegree(time, degree, register, 'keys', feel.cutoff, send * (handsOn ? 0.85 : 0.5));
    return;
  }

  if (step % 6 === 0) {
    kit.kick(time, feel.level * 0.8);
    pulses += 1;
  }
  if (step % 2 === 0) {
    kit.hat(time, feel.level * 0.55);
    pulses += 1;
  }
  if (step % 3 === 0) playDegree(time, degree + 1, register + 12, 'mallet', feel.cutoff, send);
  if (step % 4 === 1) playDegree(time, degree + 3, register, 'keys', feel.cutoff, send);
  if (step % 5 === 0) playDegree(time, degree, -12, 'bass', 420, 0);
}

function advance(now) {
  const horizon = 0.18;
  const eighthAt = (step) => 60 / tempoNow(step) / 2;
  if (!nextTime || nextTime < now - 0.25) nextTime = now + 0.06;
  let scheduled = 0;
  while (nextTime < now + horizon && scheduled < 4) {
    const eighth = eighthAt(stepIndex);
    scheduleGrid(nextTime, stepIndex, eighth);
    stepIndex += 1;
    nextTime += eighth;
    scheduled += 1;
  }
}

function rememberLead(degree, voice) {
  state.fieldSound.lead = {
    degree,
    voice,
    until: stepIndex + 16,
  };
}

function playEvent(event, time) {
  const feel = expression();
  const register = registerForScale(event.scale || 1);
  const degree = event.degree == null ? feel.degree : event.degree;
  const send = delayAmount();
  if (event.type === 'key') {
    const music = KEY_MUSIC[event.key] || { voice: 'mallet', shift: 2, register: 12 };
    const sung = degree + music.shift;
    if (music.voice === 'hat') {
      if (kit) kit.hat(time, feel.level);
      pulses += 1;
    } else {
      playDegree(time, sung, music.register, music.voice, feel.cutoff, send);
    }
    keyNotes += 1;
    rememberLead(sung, music.voice);
    state.fieldSound.playedId = event.id;
    return;
  }
  if (event.type === 'focus') {
    playDegree(time, degree + 4, register + 12, 'mallet', feel.cutoff, send);
    rememberLead(degree + 4, 'mallet');
    state.fieldSound.playedId = event.id;
    return;
  }
  if (event.type === 'overlap') {
    playDegree(time, degree + 2, register, 'keys', feel.cutoff, send * 0.4);
    return;
  }
  if (event.type === 'phrase') {
    playDegree(time, degree, register + (event.scale < 0.8 ? 12 : 0), 'mallet', feel.cutoff, send);
    rememberLead(degree, 'mallet');
    return;
  }
  const voice = event.scale > 1.05 ? 'keys' : 'mallet';
  playDegree(time, degree, register, voice, feel.cutoff, send);
  rememberLead(degree, voice);
  state.fieldSound.playedId = event.id;
}

function drain(now) {
  const batch = state.soundEvents.splice(0, 4);
  batch.forEach((event, index) => {
    const soon = event.type === 'focus' || event.type === 'create' || event.type === 'divide' || event.type === 'key' || event.type === 'phrase';
    playEvent(event, soon ? now + 0.02 + index * 0.03 : nextTime);
  });
}

export function renderSound(keys) {
  if (Array.isArray(keys)) state.fieldSound.keys = keys;
  if (!state.sound.enabled || state.paused || state.mode === 'legacy') {
    state.soundEvents.length = 0;
    hush();
    publish();
    return;
  }
  try {
    ensureGraph();
    if (!context || !kit) return;
    if (context.state !== 'running') {
      publish();
      return;
    }
    const now = context.currentTime;
    const feel = expression();
    kit.setMaster(MASTER * state.sound.volume, now);
    kit.setTone(feel.cutoff, now);
    const bpm = state.fieldSound.liveTempo || state.sound.tempo || 92;
    kit.setDelay(delayTime(bpm), 0.24, delayAmount(), now);
    advance(now);
    drain(now);
    publish();
  } catch (error) {
    document.documentElement.dataset.soundError = error && error.message ? error.message : String(error);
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
  else if (context && kit) kit.setMaster(MASTER * state.sound.volume, context.currentTime);
  nextTime = 0;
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

export function auditionVoices() {
  if (!state.sound.enabled) setSoundEnabled(true, state.sound.setting);
  ensureGraph();
  if (!context || !kit) return;
  const now = context.currentTime + 0.08;
  const cutoff = 1800;
  kit.setMaster(MASTER * state.sound.volume, now);
  kit.keys(now, frequencyFor(state.seed, state.sound.harmony, 0, 0), 1, cutoff, 0.15);
  kit.mallet(now + 0.55, frequencyFor(state.seed, state.sound.harmony, 4, 12), 1, cutoff, 0.2);
  kit.bass(now + 1.1, frequencyFor(state.seed, state.sound.harmony, 0, -12), 1);
  kit.kick(now + 1.65, 1);
  kit.snare(now + 2.05, 1);
  kit.hat(now + 2.35, 1);
  kit.pad(now + 2.7, frequencyFor(state.seed, state.sound.harmony, 2, 0), 1, cutoff);
  notes += 4;
  pulses += 3;
  publish();
}

function writeWav(buffer) {
  const channels = buffer.numberOfChannels;
  const rate = buffer.sampleRate;
  const length = buffer.length;
  const bytes = new ArrayBuffer(44 + length * channels * 2);
  const view = new DataView(bytes);
  const text = (offset, value) => {
    for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + length * channels * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, length * channels * 2, true);
  let offset = 44;
  for (let index = 0; index < length; index += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[index]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([bytes], { type: 'audio/wav' });
}

export async function saveSample() {
  const rate = 44100;
  const seconds = 4;
  const offline = new OfflineAudioContext(2, rate * seconds, rate);
  const sampleKit = createKit(offline, offline.destination);
  sampleKit.setMaster(0.7, 0);
  const bpm = 92;
  const eighth = 60 / bpm / 2;
  const harmony = harmonyName(state.sound.harmony);
  let step = 0;
  for (let time = 0.05; time < seconds - 0.2; time += eighth) {
    const place = step % 8;
    const degree = MOTIF[place];
    const frequency = frequencyFor(state.seed, harmony, degree, 12);
    const low = frequencyFor(state.seed, harmony, 0, -12);
    if (place === 0 || place === 4) {
      sampleKit.kick(time, 1);
      sampleKit.bass(time, place === 0 ? low : frequencyFor(state.seed, harmony, 4, -12), 1);
    }
    if (place === 2 || place === 6) sampleKit.snare(time, 0.8);
    sampleKit.hat(time, place % 2 === 0 ? 0.8 : 0.4);
    if (place % 2 === 1) sampleKit.mallet(time, frequency, 0.9, 2200, 0.18);
    if (place === 0) sampleKit.keys(time, frequencyFor(state.seed, harmony, degree, 0), 0.8, 1600, 0.12);
    step += 1;
  }
  const rendered = await offline.startRendering();
  const blob = writeWav(rendered);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `colorverse-voices-${state.seed}.wav`;
  link.click();
  URL.revokeObjectURL(url);
  return midiFor(state.seed, harmony, 0, 0);
}
