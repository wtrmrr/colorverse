import { cueCharacter, pickCharacter, promoteCharacter } from './field.js';
import { palettes } from './palettes.js';
import {
  clearField,
  cycleTrail,
  regenerateField,
  saveField,
  setGuideOpen,
  setPalette,
  toggleGuide,
  togglePause,
  toggleSoundControl,
} from './guide.js';
import { state } from './state.js';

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
  state.pointerVelocity.x = nx - state.pointer.nx;
  state.pointerVelocity.y = ny - state.pointer.ny;
  state.pointerEnergy = Math.min(1, traveled * 28);
  state.pointer.nx = nx;
  state.pointer.ny = ny;
  if (!armed || !downAt) return;
  if (downAt.shift) return;
  const pulled = Math.hypot(nx - downAt.nx, ny - downAt.ny);
  if (pulled < DRAG) return;
  if (downAt.characterId) {
    state.dragCharacterId = downAt.characterId;
    state.drawing = false;
    state.dragForce = null;
    return;
  }
  state.drawing = true;
  state.dragCharacterId = null;
  state.dragForce = { nx, ny };
}

function onPointerDown(event) {
  updatePointer(event);
  if (event.button && event.button !== 0) return;
  if (event.target instanceof Element && event.target.closest('.chrome, #panel')) return;
  state.pointerDown = true;
  armed = true;
  state.drawing = false;
  state.dragForce = null;
  state.dragCharacterId = null;
  const hit = pickCharacter(state.pointer.nx, state.pointer.ny);
  downAt = {
    nx: state.pointer.nx,
    ny: state.pointer.ny,
    shift: Boolean(event.shiftKey),
    characterId: hit ? hit.id : 0,
  };
  if (!event.shiftKey || !hit) return;
  const promoted = promoteCharacter(hit.id);
  if (promoted) {
    cueCharacter({
      type: 'focus',
      nx: promoted.nx,
      ny: promoted.ny,
      scale: promoted.instanceScale || 1,
      slot: promoted.slot,
      voice: promoted.voice,
    });
  }
  event.preventDefault();
}

function onPointerUp() {
  const shift = Boolean(downAt && downAt.shift);
  const draggedCharacter = state.dragCharacterId;
  const clicked = armed && !state.drawing && !draggedCharacter && downAt && !shift;
  state.pointerDown = false;
  state.drawing = false;
  state.dragForce = null;
  state.dragCharacterId = null;
  armed = false;
  downAt = null;
  if (clicked) state.pendingShapes.push({ ...state.pointer });
}

function onKeyDown(event) {
  if (event.target instanceof Element && event.target.closest('input, textarea')) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.repeat) return;
  if (event.key === ' ' && event.target instanceof Element && event.target.closest('button, a')) return;

  if (event.key === '?' || event.key === 'Escape') {
    if (event.key === 'Escape') setGuideOpen(false);
    else toggleGuide();
    event.preventDefault();
    return;
  }

  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

  if (key === '/') {
    cycleTrail();
    event.preventDefault();
    return;
  }
  if (key === 'c' || event.key === 'Backspace') {
    clearField();
    event.preventDefault();
    return;
  }
  if (key === ' ') {
    togglePause();
    event.preventDefault();
    return;
  }
  if (key === 'r') {
    regenerateField();
    event.preventDefault();
    return;
  }
  if (key === 's') {
    saveField();
    event.preventDefault();
    return;
  }
  if (key === 'm') {
    toggleSoundControl();
    event.preventDefault();
    return;
  }

  const paletteKey = Number(key) - 1;
  if (paletteKey >= 0 && paletteKey < palettes.length && key === String(paletteKey + 1)) {
    setPalette(palettes[paletteKey].id);
    event.preventDefault();
  }
}

function releasePointer() {
  state.pointerDown = false;
  state.drawing = false;
  state.dragForce = null;
  state.dragCharacterId = null;
  armed = false;
  downAt = null;
}

export function initInteraction() {
  window.addEventListener('pointermove', updatePointer, { passive: true });
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('blur', releasePointer);
}
