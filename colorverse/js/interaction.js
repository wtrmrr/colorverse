import { palettes } from './palettes.js';
import { controls, motifForKey } from './controls.js';
import {
  clearField,
  refreshKeys,
  regenerateField,
  saveField,
  setGuideOpen,
  setPalette,
  toggleAlgorithm,
  toggleGuide,
  togglePause,
  toggleSoundControl,
  cycleTrail,
} from './guide.js';
import { promoteAt } from './field.js';
import { generative, state } from './state.js';

const DRAG = 0.012;

let armed = false;
let downAt = null;

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function updatePointer(event) {
  const nx = clamp01(event.clientX / Math.max(window.innerWidth, 1));
  const ny = clamp01(event.clientY / Math.max(window.innerHeight, 1));
  const traveled = Math.hypot(nx - state.pointer.nx, ny - state.pointer.ny);
  state.pointerEnergy = Math.min(1, traveled * 28);
  state.pointer.nx = nx;
  state.pointer.ny = ny;
  if (!armed || !downAt || !generative()) return;
  const pulled = Math.hypot(nx - downAt.nx, ny - downAt.ny);
  if (pulled < DRAG) return;
  state.drawing = true;
  state.dragForce = { nx, ny, mode: 'attract' };
}

function onPointerDown(event) {
  lastShift = Boolean(event.shiftKey);
  updatePointer(event);
  if (event.button && event.button !== 0) return;
  if (event.target instanceof Element && event.target.closest('.chrome, #panel, #guide')) return;
  state.pointerDown = true;
  if (!generative()) return;
  armed = true;
  state.drawing = false;
  state.dragForce = null;
  state.gestureRecipe = (state.gestureRecipe + 1) % 10;
  downAt = { nx: state.pointer.nx, ny: state.pointer.ny };
}

function onPointerUp() {
  const clicked = armed && !state.drawing && downAt;
  const point = downAt ? { ...downAt } : null;
  state.pointerDown = false;
  state.drawing = false;
  state.dragForce = null;
  armed = false;
  downAt = null;
  if (!clicked || !generative() || !point) return;
  if (lastShift) {
    promoteAt(point.nx, point.ny);
    return;
  }
  state.pendingShapes.push(point);
}

let lastShift = false;

function onKeyDown(event) {
  if (event.target instanceof Element && event.target.closest('input, textarea')) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.repeat) return;
  if (event.key === ' ' && event.target instanceof Element && event.target.closest('button, a')) return;

  if (event.key === controls.guide || event.key === controls.dismiss) {
    if (event.key === controls.dismiss) setGuideOpen(false);
    else toggleGuide();
    event.preventDefault();
    return;
  }

  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

  if (key === controls.veil && generative()) {
    cycleTrail();
    event.preventDefault();
    return;
  }

  if (key === controls.clear || event.key === 'Backspace') {
    clearField();
    event.preventDefault();
    return;
  }

  if (key === controls.pause && generative()) {
    togglePause();
    event.preventDefault();
    return;
  }

  if (key === controls.regenerate && generative()) {
    regenerateField();
    event.preventDefault();
    return;
  }

  if (key === controls.save && generative()) {
    saveField();
    event.preventDefault();
    return;
  }

  if (key === controls.mute) {
    toggleSoundControl();
    event.preventDefault();
    return;
  }

  const paletteKey = Number(key) - 1;
  if (generative() && paletteKey >= 0 && paletteKey < palettes.length && key === String(paletteKey + 1)) {
    setPalette(palettes[paletteKey].id);
    event.preventDefault();
    return;
  }

  if (generative() && controls.behaviors[key]) {
    state.soundEvents.push({
      type: 'key',
      key,
      nx: state.pointer.nx,
      ny: state.pointer.ny,
    });
    toggleAlgorithm(controls.behaviors[key]);
    event.preventDefault();
    return;
  }

  const motif = motifForKey(key, state.mode);
  if (!motif) return;
  event.preventDefault();
  if (state.mode === 'legacy') state.legacyKey = motif;
  else state.heldKeys.add(motif);
  refreshKeys();
}

function onKeyUp(event) {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  const motif = motifForKey(key, state.mode);
  if (motif && state.heldKeys.delete(motif)) refreshKeys();
}

function releaseHeldKeys() {
  state.pointerDown = false;
  state.drawing = false;
  state.dragForce = null;
  armed = false;
  if (state.heldKeys.size === 0) return;
  state.heldKeys.clear();
  refreshKeys();
}

export function initInteraction() {
  window.addEventListener('pointermove', updatePointer, { passive: true });
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseHeldKeys);
}
