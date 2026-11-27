import { chooseSoundSetting, setMasterVolume, soundOn, soundSetting, toggleSound } from './audio.js';
import { bindingFor, controls } from './controls.js';
import { fitDensity } from './field.js';
import { cssColor, getPalette, palettes, resolvePalette } from './palettes.js';
import { copyComposition, randomizeSeed, restoreComposition, writeSetup } from './seed.js';
import { keysForMode, motifs } from './shapes.js';
import { CHARACTER_BEHAVIORS, CHARACTER_LIMITS, emit, generative, rememberGuide, state } from './state.js';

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
  legacy: {
    lead: 'The original piece. Arm a letter, then hold on the field. The turquoise ground does not fade.',
    hints: 'Hold on the field to draw · C or ⌫ clear · ? hide',
  },
  character: {
    lead: 'Characterverse keeps the field, and lets the figure perform in it.',
    hints: 'Space pause · R regenerate · C clear · S export · M sound · Shift-click foreground',
  },
};

function appearance() {
  return resolvePalette(state.mode, state.paletteId);
}

function syncAppearance() {
  const palette = appearance();
  document.body.style.background = cssColor(palette.ground);
  document.body.dataset.mode = state.mode;
  document.documentElement.dataset.behavior = state.mode === 'character' ? state.character.behavior : '';
  const title = state.mode === 'character' ? 'Characterverse' : 'Colorverse';
  document.title = title;
  const heading = document.querySelector('.bar h1');
  if (heading) heading.textContent = title;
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
  if (behaviors) behaviors.hidden = legacy || state.mode === 'character';
  const letters = document.getElementById('letters');
  if (letters) letters.hidden = state.mode === 'character';
  const characterControls = document.getElementById('character-controls');
  if (characterControls) characterControls.hidden = state.mode !== 'character';
  document.documentElement.dataset.behavior = state.mode === 'character' ? state.character.behavior : '';
  document.querySelectorAll('[data-character-behavior]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.characterBehavior === state.character.behavior ? 'true' : 'false');
  });
  const densityInput = document.getElementById('density');
  if (densityInput) {
    densityInput.min = state.mode === 'character' ? String(CHARACTER_LIMITS.min) : '4';
    densityInput.max = state.mode === 'character' ? String(CHARACTER_LIMITS.max) : '24';
  }
  const densityName = document.getElementById('density-name');
  if (densityName) densityName.textContent = state.mode === 'character' ? 'Characters' : 'Density';
  const speedName = document.getElementById('speed-name');
  if (speedName) speedName.textContent = state.mode === 'character' ? 'Movement' : 'Speed';
  const trailName = document.getElementById('trail-name');
  if (trailName) trailName.textContent = state.mode === 'character' ? 'Trails' : 'Trail';
  document.querySelectorAll('[data-algorithm]').forEach((button) => {
    button.setAttribute('aria-pressed', state.algorithms[button.dataset.algorithm] ? 'true' : 'false');
  });
  const pointerNote = document.getElementById('pointer-note');
  if (pointerNote) pointerNote.hidden = legacy || state.mode === 'character';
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
  if (mode !== 'manual' && mode !== 'autonomous' && mode !== 'legacy' && mode !== 'character') return;
  if (state.mode === mode) return;
  state.mode = mode;
  state.paused = false;
  state.heldKeys.clear();
  state.latchedKeys.clear();
  state.legacyKey = '';
  state.pointerDown = false;
  state.drawing = false;
  state.dragForce = null;
  state.dragCharacterId = null;
  syncInterface();
  writeSetup();
  emit('mode');
  const palette = appearance();
  const label = mode === 'legacy' ? 'Legacy' : mode === 'manual' ? 'Manual' : mode === 'character' ? 'Characterverse' : 'Autonomous';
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
  if (state.mode === 'character') {
    syncRange('density', state.character.count);
    const noun = state.character.count === 1 ? 'character' : 'characters';
    sliderText('density', `${state.character.count} ${noun}`);
  } else {
    syncRange('density', state.density);
    sliderText('density', `${state.density} forms`);
  }
  syncRange('speed', state.speed);
  sliderText('speed', `${tidy(state.speed, 0.05)}×`);
  syncRange('trail', state.trail);
  sliderText('trail', state.trail > 0.92 ? 'Holds' : state.trail < 0.08 ? 'Fades' : `${Math.round(state.trail * 100)}%`);
  syncRange('character-scale', state.character.scale);
  sliderText('character-scale', `${tidy(state.character.scale, 0.05)}×`);
  syncRange('motion', state.character.intensity);
  sliderText('motion', `${Math.round(state.character.intensity * 100)}%`);
  syncRange('music', state.character.music);
  sliderText('music', `${Math.round(state.character.music * 100)}%`);
  syncRange('volume', state.sound.volume);
  sliderText('volume', `${Math.round(state.sound.volume * 100)}%`);
  const root = document.documentElement;
  root.dataset.density = String(state.mode === 'character' ? state.character.count : state.density);
  root.dataset.speed = state.speed.toFixed(2);
  root.dataset.characterScale = state.character.scale.toFixed(2);
  root.dataset.motion = state.character.intensity.toFixed(2);
  root.dataset.music = state.character.music.toFixed(2);
  root.dataset.trail = state.trail.toFixed(2);
  root.dataset.volume = state.sound.volume.toFixed(2);
}

function syncSeedField() {
  const input = document.getElementById('seed-input');
  if (!input || document.activeElement === input) return;
  input.value = String(state.seed);
}

export function toggleAlgorithm(name) {
  if (!generative() || state.mode === 'character' || !Object.hasOwn(state.algorithms, name)) return;
  state.algorithms[name] = !state.algorithms[name];
  writeSetup();
  syncChrome();
  announce(`${BEHAVIOR_LABELS[name]} ${state.algorithms[name] ? 'on' : 'off'}.`);
}

export function setDensity(value, committed = false) {
  if (!generative()) return;
  if (state.mode === 'character') {
    const count = Math.round(Math.max(CHARACTER_LIMITS.min, Math.min(CHARACTER_LIMITS.max, Number(value) || 4)));
    state.character.count = count;
    fitDensity();
    writeSetup();
    syncChrome();
    if (committed) announce(`${count} ${count === 1 ? 'character' : 'characters'}.`);
    return;
  }
  state.density = Math.round(Math.max(4, Math.min(24, Number(value) || 8)));
  fitDensity();
  writeSetup();
  syncChrome();
  if (committed) announce(`${state.density} forms.`);
}

export function setCharacterBehavior(name) {
  if (state.mode !== 'character' || !CHARACTER_BEHAVIORS.includes(name)) return;
  if (state.character.behavior === name) return;
  state.character.behavior = name;
  writeSetup();
  syncChrome();
  announce(`${name.charAt(0).toUpperCase()}${name.slice(1)} movement.`);
}

export function setCharacterScale(value, committed = false) {
  if (state.mode === 'legacy') return;
  state.character.scale = Math.max(0.4, Math.min(1.25, Number(value) || 1));
  writeSetup();
  syncChrome();
  if (committed) announce(`Character scale ${state.character.scale.toFixed(2)} times.`);
}

export function setMotion(value, committed = false) {
  if (state.mode === 'legacy') return;
  state.character.intensity = Math.max(0, Math.min(1, Number(value) || 0));
  writeSetup();
  syncChrome();
  if (committed) announce(`Motion ${Math.round(state.character.intensity * 100)} percent.`);
}

export function setMusic(value, committed = false) {
  if (state.mode === 'legacy') return;
  state.character.music = Math.max(0, Math.min(1, Number(value) || 0));
  writeSetup();
  syncChrome();
  if (committed) announce(`Musical interaction ${Math.round(state.character.music * 100)} percent.`);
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
  document.querySelectorAll('[data-character-behavior]').forEach((button) => {
    button.addEventListener('click', () => setCharacterBehavior(button.dataset.characterBehavior));
  });
  document.querySelectorAll('#sound-panel [data-tone]').forEach((button) => {
    button.addEventListener('click', () => chooseSound(button.dataset.tone));
  });

  bindRange('density', setDensity);
  bindRange('speed', setSpeed);
  bindRange('trail', setTrail);
  bindRange('volume', setVolume);
  bindRange('character-scale', setCharacterScale);
  bindRange('motion', setMotion);
  bindRange('music', setMusic);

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
  const opening = state.mode === 'legacy' ? 'Legacy' : state.mode === 'manual' ? 'Manual' : state.mode === 'character' ? 'Characterverse' : 'Autonomous';
  announce(`${opening} mode. ${appearance().name} field.`);
}
