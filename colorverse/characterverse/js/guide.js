import { chooseSoundSetting, setMasterVolume, soundOn, soundSetting, toggleSound } from './audio.js';
import { fitDensity } from './field.js';
import { cssColor, getPalette, palettes } from './palettes.js';
import { copyComposition, randomizeSeed, restoreComposition, writeSetup } from './seed.js';
import { CHARACTER_BEHAVIORS, CHARACTER_LIMITS, emit, rememberGuide, state } from './state.js';

const SOUND_LABELS = {
  ambient: 'Ambient',
  rhythmic: 'Rhythmic',
  experimental: 'Experimental',
};

const BEHAVIOR_LABELS = {
  drift: 'Drift',
  bounce: 'Bounce',
  sway: 'Sway',
  orbit: 'Orbit',
  gather: 'Gather',
};

let lead;
let hints;
let guide;
let guideToggle;
let clearButton;
let pauseButton;
let regenerateButton;
let status;

function appearance() {
  return getPalette(state.paletteId);
}

function syncAppearance() {
  const palette = appearance();
  document.body.style.background = cssColor(palette.ground);
  document.documentElement.dataset.behavior = state.character.behavior;
  document.documentElement.dataset.paused = state.paused ? '1' : '0';
  document.documentElement.dataset.palette = palette.id;
}

function announce(message) {
  if (status) status.textContent = message;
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
  syncRange('density', state.character.count);
  const noun = state.character.count === 1 ? 'character' : 'characters';
  sliderText('density', `${state.character.count} ${noun}`);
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
  root.dataset.density = String(state.character.count);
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

function syncChrome() {
  document.querySelectorAll('[data-palette]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.palette === state.paletteId ? 'true' : 'false');
  });
  if (pauseButton) {
    pauseButton.setAttribute('aria-pressed', state.paused ? 'true' : 'false');
    pauseButton.textContent = state.paused ? 'Paused' : 'Pause';
  }
  document.documentElement.dataset.paused = state.paused ? '1' : '0';
  document.querySelectorAll('#sound-panel [data-tone]').forEach((button) => {
    const active = soundOn() && button.dataset.tone === soundSetting();
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  document.documentElement.dataset.behavior = state.character.behavior;
  document.querySelectorAll('[data-character-behavior]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.characterBehavior === state.character.behavior ? 'true' : 'false');
  });
  syncSliders();
  syncSeedField();
  if (lead) lead.textContent = 'The figures keep moving. These controls stay out of their way.';
  if (hints) hints.textContent = 'Space pause · R regenerate · C clear · S export · M sound · Shift-click foreground';
  if (guide) guide.hidden = !state.guideOpen;
  if (guideToggle) guideToggle.setAttribute('aria-expanded', state.guideOpen ? 'true' : 'false');
  document.documentElement.dataset.guide = state.guideOpen ? 'open' : 'closed';
}

export function syncInterface() {
  syncAppearance();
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

export function setPalette(id) {
  const palette = getPalette(id);
  if (!palettes.some((item) => item.id === id)) return;
  state.paletteId = palette.id;
  writeSetup();
  syncAppearance();
  syncChrome();
  announce(`${palette.name} field.`);
}

export function setDensity(value, committed = false) {
  const count = Math.round(Math.max(CHARACTER_LIMITS.min, Math.min(CHARACTER_LIMITS.max, Number(value) || 4)));
  state.character.count = count;
  fitDensity();
  writeSetup();
  syncChrome();
  if (committed) announce(`${count} ${count === 1 ? 'character' : 'characters'}.`);
}

export function setCharacterBehavior(name) {
  if (!CHARACTER_BEHAVIORS.includes(name)) return;
  if (state.character.behavior === name) return;
  state.character.behavior = name;
  writeSetup();
  syncChrome();
  announce(`${BEHAVIOR_LABELS[name]} movement.`);
}

export function setCharacterScale(value, committed = false) {
  state.character.scale = Math.max(0.4, Math.min(1.25, Number(value) || 1));
  writeSetup();
  syncChrome();
  if (committed) announce(`Character scale ${state.character.scale.toFixed(2)} times.`);
}

export function setMotion(value, committed = false) {
  state.character.intensity = Math.max(0, Math.min(1, Number(value) || 0));
  writeSetup();
  syncChrome();
  if (committed) announce(`Motion ${Math.round(state.character.intensity * 100)} percent.`);
}

export function setMusic(value, committed = false) {
  state.character.music = Math.max(0, Math.min(1, Number(value) || 0));
  writeSetup();
  syncChrome();
  if (committed) announce(`Musical interaction ${Math.round(state.character.music * 100)} percent.`);
}

export function setSpeed(value, committed = false) {
  state.speed = Math.max(0.2, Math.min(2, Number(value) || 1));
  writeSetup();
  syncChrome();
  if (committed) announce(`Movement ${state.speed.toFixed(1)} times.`);
}

export function setTrail(value, committed = false) {
  state.trail = Math.max(0, Math.min(1, Number(value) || 0));
  writeSetup();
  syncChrome();
  if (!committed) return;
  if (state.trail > 0.92) announce('Trails hold.');
  else if (state.trail < 0.08) announce('Trails fade.');
  else announce(`Trails ${Math.round(state.trail * 100)} percent.`);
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
  state.paused = !state.paused;
  syncChrome();
  announce(state.paused ? 'Paused.' : 'Resumed.');
}

export function regenerateField() {
  const seed = randomizeSeed();
  syncSeedField();
  announce(`Seed ${seed}. Field rebuilt.`);
}

export async function saveField() {
  try {
    const saved = await emit('save');
    announce(saved ? 'Exported a high-resolution PNG.' : 'Could not export the field.');
  } catch (error) {
    console.warn('Characterverse could not export the field.', error);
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
  lead = document.getElementById('guide-lead');
  hints = document.getElementById('guide-hints');
  guide = document.getElementById('panel');
  guideToggle = document.getElementById('guide-toggle');
  clearButton = document.getElementById('clear-field');
  pauseButton = document.getElementById('pause-field');
  regenerateButton = document.getElementById('regenerate-field');
  const saveButton = document.getElementById('save-field');
  status = document.getElementById('status');

  paintSwatches();
  clearButton.addEventListener('click', clearField);
  pauseButton.addEventListener('click', togglePause);
  regenerateButton.addEventListener('click', regenerateField);
  saveButton.addEventListener('click', saveField);
  guideToggle.addEventListener('click', toggleGuide);
  document.getElementById('guide-close').addEventListener('click', () => setGuideOpen(false));

  document.querySelectorAll('[data-palette]').forEach((button) => {
    button.addEventListener('click', () => setPalette(button.dataset.palette));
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
      announce('Enter a seed or paste a Characterverse link.');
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
  announce(`${appearance().name} field. ${BEHAVIOR_LABELS[state.character.behavior]} movement.`);
}
