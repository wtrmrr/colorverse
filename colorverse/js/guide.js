import { auditionVoices, chooseSoundSetting, saveSample, setMasterVolume, soundOn, soundSetting, toggleSound } from './audio.js';
import { bindingFor, controls } from './controls.js';
import { fitDensity } from './field.js';
import { cssColor, getPalette, palettes, resolvePalette } from './palettes.js';
import { copyComposition, randomizeSeed, restoreComposition, writeSetup } from './seed.js';
import { keysForMode, motifs } from './shapes.js';
import { emit, generative, rememberGuide, state } from './state.js';

const BEHAVIOR_LABELS = {
  flow: 'Flow',
  recurse: 'Recurse',
  attract: 'Attract',
  oscillate: 'Oscillate',
};

const SOUND_LABELS = {
  ambient: 'Ambient',
  rhythmic: 'Rhythmic',
  experimental: 'Experimental',
};

let chipHost;
let legend;
let lead;
let hints;
let guide;
let guideToggle;
let clearButton;
let pauseButton;
let regenerateButton;
let saveButton;
let status;

function behaviorHints() {
  return Object.entries(controls.behaviors)
    .map(([key, name]) => `${key.toUpperCase()} ${name}`)
    .join(' · ');
}

const COPY = {
  autonomous: {
    lead: 'The field keeps evolving. These controls stay out of its way.',
    hints: `Space pause · R regenerate · C clear · S export · M sound · ${behaviorHints()}`,
  },
  manual: {
    lead: 'You direct the field. It rests when you do.',
    hints: `Space pause · R regenerate · C clear · S export · M sound · ${behaviorHints()}`,
  },
  ecosystem: {
    lead: 'Each form keeps a behavior. New forms step in front. Shift-click brings one forward.',
    hints: `Space pause · R regenerate · C clear · S export · M sound · Shift-click foreground`,
  },
  legacy: {
    lead: 'The original piece. Arm a letter, then hold on the field. The turquoise ground does not fade.',
    hints: 'Hold on the field to draw · C or ⌫ clear · ? hide',
  },
};

function appearance() {
  return resolvePalette(state.mode, state.paletteId);
}

function syncAppearance() {
  const palette = appearance();
  document.body.style.background = cssColor(palette.ground);
  document.body.dataset.mode = state.mode;
  document.documentElement.dataset.conduct = state.mode;
  document.documentElement.dataset.paused = state.paused ? '1' : '0';
}

function announce(message) {
  if (status) status.textContent = message;
}

export function refreshKeys() {
  if (!chipHost) return;
  const buttons = chipHost.querySelectorAll('[data-key]');
  buttons.forEach((button) => {
    const key = button.dataset.key;
    const pressed = state.mode === 'legacy'
      ? state.legacyKey === key
      : state.heldKeys.has(key) || state.latchedKeys.has(key);
    button.setAttribute('aria-pressed', pressed ? 'true' : 'false');
  });
}

function renderMotifList() {
  const visible = motifs.filter((motif) => generative() || motif.legacy);
  chipHost.replaceChildren();
  if (legend) legend.replaceChildren();

  visible.forEach((motif) => {
    const button = document.createElement('button');
    button.type = 'button';
    const binding = bindingFor(motif.key, state.mode);
    button.dataset.key = motif.key;
    button.textContent = binding.toUpperCase();
    button.title = motif.label;
    button.setAttribute('aria-keyshortcuts', binding.length === 1 ? binding.toUpperCase() : binding);
    button.setAttribute('aria-label', `${binding.toUpperCase()}, ${motif.label}`);
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => toggleKey(motif.key));
    chipHost.append(button);

    if (!legend) return;
    const item = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = bindingFor(motif.key, state.mode).toUpperCase();
    const label = document.createElement('span');
    label.textContent = motif.label;
    item.append(name, label);
    legend.append(item);
  });

  refreshKeys();
}

function toggleKey(key) {
  if (!keysForMode(state.mode).includes(key)) return;
  if (state.mode === 'legacy') {
    state.legacyKey = state.legacyKey === key ? '' : key;
  } else if (state.latchedKeys.has(key)) {
    state.latchedKeys.delete(key);
  } else {
    state.latchedKeys.add(key);
  }
  refreshKeys();
}

function syncChrome() {
  document.querySelectorAll('[data-mode-choice]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.modeChoice === state.mode ? 'true' : 'false');
  });

  const legacy = state.mode === 'legacy';
  document.querySelectorAll('[data-palette]').forEach((button) => {
    button.disabled = legacy;
    button.setAttribute('aria-pressed', button.dataset.palette === state.paletteId ? 'true' : 'false');
  });
  const paletteGroup = document.getElementById('palettes');
  if (paletteGroup) paletteGroup.hidden = legacy;
  const generativeControls = document.getElementById('generative-controls');
  if (generativeControls) generativeControls.hidden = legacy;

  if (pauseButton) {
    pauseButton.hidden = legacy;
    pauseButton.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
    pauseButton.textContent = state.paused ? 'Paused' : 'Pause';
  }
  document.documentElement.dataset.paused = state.paused ? '1' : '0';
  if (regenerateButton) regenerateButton.hidden = legacy;
  const soundPanel = document.getElementById('sound-panel');
  if (soundPanel) soundPanel.hidden = legacy;
  document.documentElement.removeAttribute('aria-pressed');
  document.querySelectorAll('#sound-panel [data-tone]').forEach((button) => {
    const active = soundOn() && button.dataset.tone === soundSetting();
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  const behaviors = document.getElementById('behaviors');
  if (behaviors) behaviors.hidden = legacy;
  document.querySelectorAll('[data-algorithm]').forEach((button) => {
    button.setAttribute('aria-pressed', state.algorithms[button.dataset.algorithm] ? 'true' : 'false');
  });
  const pointerNote = document.getElementById('pointer-note');
  if (pointerNote) pointerNote.hidden = legacy;
  syncSliders();
  syncSeedField();

  const copy = COPY[state.mode];
  lead.textContent = copy.lead;
  hints.textContent = copy.hints;
  guide.hidden = !state.guideOpen;
  guideToggle.setAttribute('aria-expanded', state.guideOpen ? 'true' : 'false');
  document.documentElement.dataset.guide = state.guideOpen ? 'open' : 'closed';
  clearButton.hidden = false;
}

export function syncInterface() {
  syncAppearance();
  renderMotifList();
  syncChrome();
}

export function setGuideOpen(open) {
  state.guideOpen = open;
  rememberGuide(open);
  syncChrome();
}

export function toggleGuide() {
  setGuideOpen(!state.guideOpen);
}

export function setMode(mode) {
  if (mode !== 'manual' && mode !== 'autonomous' && mode !== 'legacy' && mode !== 'ecosystem') return;
  if (state.mode === mode) return;
  state.mode = mode;
  state.paused = false;
  state.heldKeys.clear();
  state.latchedKeys.clear();
  state.legacyKey = '';
  state.pointerDown = false;
  state.drawing = false;
  state.dragForce = null;
  syncInterface();
  writeSetup();
  emit('mode');
  const palette = appearance();
  const label = mode === 'legacy' ? 'Legacy' : mode === 'manual' ? 'Manual' : mode === 'ecosystem' ? 'Ecosystem' : 'Autonomous';
  announce(mode === 'legacy'
    ? 'Legacy mode. Field cleared to turquoise.'
    : `${label} mode. ${palette.name} field.`);
}

export function setPalette(id) {
  if (state.mode === 'legacy') return;
  const palette = getPalette(id);
  if (!palettes.some((item) => item.id === id)) return;
  state.paletteId = palette.id;
  writeSetup();
  syncAppearance();
  syncChrome();
  announce(`${palette.name} field. New marks use this palette.`);
}

function tidy(value, step) {
  const places = (String(step).split('.')[1] || '').length;
  const snapped = Number((Math.round(value / step) * step).toFixed(places));
  return String(snapped);
}

function sliderText(id, text) {
  const value = document.getElementById(`${id}-value`);
  if (value) value.textContent = text;
  const input = document.getElementById(id);
  if (input) input.setAttribute('aria-valuetext', text);
}

function bindRange(id, apply) {
  const input = document.getElementById(id);
  if (!input) return;
  input.addEventListener('input', () => apply(Number(input.value), false));
  input.addEventListener('change', () => apply(Number(input.value), true));
}

function syncRange(id, value) {
  const input = document.getElementById(id);
  if (input && document.activeElement !== input) input.value = String(value);
}

function syncSliders() {
  syncRange('density', state.density);
  sliderText('density', `${state.density} forms`);
  syncRange('speed', state.speed);
  sliderText('speed', `${tidy(state.speed, 0.05)}×`);
  syncRange('trail', state.trail);
  sliderText('trail', state.trail > 0.92 ? 'Holds' : state.trail < 0.08 ? 'Fades' : `${Math.round(state.trail * 100)}%`);
  syncRange('volume', state.sound.volume);
  sliderText('volume', `${Math.round(state.sound.volume * 100)}%`);
  syncRange('tempo', state.sound.tempo);
  sliderText('tempo', `${Math.round(state.sound.tempo)} BPM`);
  syncRange('complexity', state.sound.complexity);
  sliderText('complexity', state.sound.complexity < 0.34 ? 'Quiet' : state.sound.complexity > 0.66 ? 'Busy' : 'Phrase');
  syncRange('delay-mix', state.sound.delayMix);
  sliderText('delay-mix', `${Math.round(state.sound.delayMix * 100)}%`);
  syncRange('intensity', state.sound.intensity);
  sliderText('intensity', `${Math.round(state.sound.intensity * 100)}%`);
  syncRange('ecosystem-mix', state.ecosystemMix);
  sliderText('ecosystem-mix', state.ecosystemMix < 0.34 ? 'Explore' : state.ecosystemMix > 0.66 ? 'Divide' : 'Gather');
  const gesture = document.getElementById('gesture-tempo');
  if (gesture) gesture.setAttribute('aria-pressed', state.sound.gestureTempo ? 'true' : 'false');
  document.querySelectorAll('[data-harmony]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.harmony === state.sound.harmony ? 'true' : 'false');
  });
  document.querySelectorAll('[data-delay-division]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.delayDivision === state.sound.delayDivision ? 'true' : 'false');
  });
  const root = document.documentElement;
  root.dataset.density = String(state.density);
  root.dataset.speed = state.speed.toFixed(2);
  root.dataset.trail = state.trail.toFixed(2);
  root.dataset.volume = state.sound.volume.toFixed(2);
}

function syncSeedField() {
  const input = document.getElementById('seed-input');
  if (!input || document.activeElement === input) return;
  input.value = String(state.seed);
}

export function toggleAlgorithm(name) {
  if (!generative() || !Object.hasOwn(state.algorithms, name)) return;
  state.algorithms[name] = !state.algorithms[name];
  writeSetup();
  syncChrome();
  announce(`${BEHAVIOR_LABELS[name]} ${state.algorithms[name] ? 'on' : 'off'}.`);
}

export function setDensity(value, committed = false) {
  if (!generative()) return;
  state.density = Math.round(Math.max(4, Math.min(24, Number(value) || 8)));
  fitDensity();
  writeSetup();
  syncChrome();
  if (committed) announce(`${state.density} forms.`);
}

export function setSpeed(value, committed = false) {
  if (!generative()) return;
  state.speed = Math.max(0.2, Math.min(2, Number(value) || 1));
  writeSetup();
  syncChrome();
  if (committed) announce(`Speed ${state.speed.toFixed(1)} times.`);
}

export function setTrail(value, committed = false) {
  if (!generative()) return;
  state.trail = Math.max(0, Math.min(1, Number(value) || 0));
  writeSetup();
  syncChrome();
  if (!committed) return;
  if (state.trail > 0.92) announce('Trail holds.');
  else if (state.trail < 0.08) announce('Trail fades.');
  else announce(`Trail ${Math.round(state.trail * 100)} percent.`);
}

export function cycleTrail() {
  setTrail(state.trail > 0.9 ? 0.45 : 1, true);
}

export function setTempo(value, committed = false) {
  state.sound.tempo = Math.round(Math.max(60, Math.min(140, Number(value) || 92)));
  writeSetup();
  syncChrome();
  if (committed) announce(`Tempo ${state.sound.tempo}.`);
}

export function setComplexity(value, committed = false) {
  state.sound.complexity = Math.max(0, Math.min(1, Number(value) || 0));
  writeSetup();
  syncChrome();
  if (committed) announce('Phrase updated.');
}

export function setDelayMix(value, committed = false) {
  state.sound.delayMix = Math.max(0, Math.min(0.42, Number(value) || 0));
  writeSetup();
  syncChrome();
  if (committed) announce(`Delay ${Math.round(state.sound.delayMix * 100)} percent.`);
}

export function setIntensity(value, committed = false) {
  state.sound.intensity = Math.max(0.2, Math.min(1, Number(value) || 0.7));
  writeSetup();
  syncChrome();
  if (committed) announce(`Interaction ${Math.round(state.sound.intensity * 100)} percent.`);
}

export function setEcosystemMix(value, committed = false) {
  state.ecosystemMix = Math.max(0, Math.min(1, Number(value) || 0));
  writeSetup();
  syncChrome();
  if (committed) announce('Behavior mix updated.');
}

export function setHarmony(name) {
  if (!['pentatonic', 'dorian', 'lydian'].includes(name)) return;
  state.sound.harmony = name;
  writeSetup();
  syncChrome();
  announce(`${name} harmony.`);
}

export function setDelayDivision(name) {
  if (!['eighth', 'dotted', 'quarter'].includes(name)) return;
  state.sound.delayDivision = name;
  writeSetup();
  syncChrome();
}

export function setGestureTempo(enabled) {
  state.sound.gestureTempo = Boolean(enabled);
  writeSetup();
  syncChrome();
  announce(state.sound.gestureTempo ? 'Gesture tempo on.' : 'Gesture tempo off.');
}

export function setVolume(value, committed = false) {
  setMasterVolume(value);
  writeSetup();
  syncChrome();
  if (committed) announce(`Volume ${Math.round(state.sound.volume * 100)} percent.`);
}

export function clearField() {
  emit('clear');
  announce('Field cleared.');
}

export function togglePause() {
  if (!generative()) return;
  state.paused = !state.paused;
  syncChrome();
  announce(state.paused ? 'Paused.' : 'Resumed.');
}

export function regenerateField() {
  if (!generative()) return;
  const seed = randomizeSeed();
  syncSeedField();
  announce(`Seed ${seed}. Field rebuilt.`);
}

export async function saveField() {
  try {
    const saved = await emit('save');
    announce(saved ? 'Exported a high-resolution PNG.' : 'Could not export the field.');
  } catch (error) {
    console.warn('Colorverse could not export the field.', error);
    announce('Could not export the field.');
  }
}

export function toggleSoundControl() {
  const on = toggleSound();
  syncChrome();
  announce(on ? `${SOUND_LABELS[soundSetting()]} sound.` : 'Sound off.');
}

export function chooseSound(setting) {
  const on = chooseSoundSetting(setting);
  writeSetup();
  syncChrome();
  const label = SOUND_LABELS[soundSetting()] || 'Sound';
  announce(on ? `${label} sound.` : 'Sound off.');
}

function paintSwatches() {
  document.querySelectorAll('[data-palette]').forEach((button) => {
    const swatch = button.querySelector('.swatch');
    if (!swatch) return;
    swatch.style.background = cssColor(getPalette(button.dataset.palette).ground);
  });
}

export function initGuide() {
  chipHost = document.getElementById('key-chips');
  legend = document.getElementById('legend');
  lead = document.getElementById('guide-lead');
  hints = document.getElementById('guide-hints');
  guide = document.getElementById('panel');
  guideToggle = document.getElementById('guide-toggle');
  clearButton = document.getElementById('clear-field');
  pauseButton = document.getElementById('pause-field');
  regenerateButton = document.getElementById('regenerate-field');
  saveButton = document.getElementById('save-field');
  status = document.getElementById('status');

  paintSwatches();

  document.querySelectorAll('[data-mode-choice]').forEach((button) => {
    button.addEventListener('click', () => setMode(button.dataset.modeChoice));
  });
  document.querySelectorAll('[data-palette]').forEach((button) => {
    button.addEventListener('click', () => setPalette(button.dataset.palette));
  });

  clearButton.addEventListener('click', clearField);
  pauseButton.addEventListener('click', togglePause);
  regenerateButton.addEventListener('click', regenerateField);
  saveButton.addEventListener('click', saveField);
  guideToggle.addEventListener('click', toggleGuide);
  document.getElementById('guide-close').addEventListener('click', () => setGuideOpen(false));

  document.querySelectorAll('[data-algorithm]').forEach((button) => {
    button.addEventListener('click', () => toggleAlgorithm(button.dataset.algorithm));
  });
  document.querySelectorAll('#sound-panel [data-tone]').forEach((button) => {
    button.addEventListener('click', () => chooseSound(button.dataset.tone));
  });

  bindRange('density', setDensity);
  bindRange('speed', setSpeed);
  bindRange('trail', setTrail);
  bindRange('volume', setVolume);
  bindRange('tempo', setTempo);
  bindRange('complexity', setComplexity);
  bindRange('delay-mix', setDelayMix);
  bindRange('intensity', setIntensity);
  bindRange('ecosystem-mix', setEcosystemMix);
  document.querySelectorAll('[data-harmony]').forEach((button) => {
    button.addEventListener('click', () => setHarmony(button.dataset.harmony));
  });
  document.querySelectorAll('[data-delay-division]').forEach((button) => {
    button.addEventListener('click', () => setDelayDivision(button.dataset.delayDivision));
  });
  const gesture = document.getElementById('gesture-tempo');
  if (gesture) gesture.addEventListener('click', () => setGestureTempo(!state.sound.gestureTempo));
  const hear = document.getElementById('hear-voices');
  if (hear) hear.addEventListener('click', () => {
    auditionVoices();
    announce('Hearing each voice.');
  });
  const sample = document.getElementById('save-sample');
  if (sample) sample.addEventListener('click', () => {
    saveSample().then(() => announce('Saved a four-bar rhythmic sample.')).catch(() => announce('Could not save the sample.'));
  });

  const seedForm = document.getElementById('seed-form');
  seedForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = document.getElementById('seed-input').value.trim();
    const restored = restoreComposition(value);
    if (!restored) {
      announce('Enter a seed or paste a Colorverse link.');
      return;
    }
    syncInterface();
    syncSeedField();
    announce(restored.settings
      ? `Seed ${restored.seed}. Settings restored.`
      : `Seed ${restored.seed}. Field rebuilt.`);
  });
  document.getElementById('seed-copy').addEventListener('click', async () => {
    const copied = await copyComposition();
    announce(copied ? 'Link copied.' : 'Could not copy the link.');
  });
  document.getElementById('seed-new').addEventListener('click', () => {
    const seed = randomizeSeed();
    syncSeedField();
    announce(`Seed ${seed}. Field rebuilt.`);
  });

  syncInterface();
  const opening = state.mode === 'legacy' ? 'Legacy' : state.mode === 'manual' ? 'Manual' : state.mode === 'ecosystem' ? 'Ecosystem' : 'Autonomous';
  announce(`${opening} mode. ${appearance().name} field.`);
}
