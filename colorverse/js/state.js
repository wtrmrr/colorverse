import { keysForMode } from './shapes.js';

const GUIDE_KEY = 'colorverse-guide';

function guideWasOpen() {
  try {
    return sessionStorage.getItem(GUIDE_KEY) === 'open';
  } catch {
    return false;
  }
}

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** How many forms the field will hold. Clicks and recursion stop at max. */
export const FORM_LIMITS = { min: 4, max: 24 };

export const CHARACTER_BEHAVIORS = ['drift', 'bounce', 'sway', 'orbit', 'gather'];
export const CHARACTER_LIMITS = { min: 1, max: 12 };

export const state = {
  mode: 'autonomous',
  paletteId: 'turquoise',
  density: 8,
  speed: 1,
  trail: 1,
  guideOpen: guideWasOpen(),
  paused: false,
  pointerDown: false,
  pointer: { nx: 0.4, ny: 0.5 },
  pointerEnergy: 0,
  drawing: false,
  dragForce: null,
  dragCharacterId: null,
  pendingShapes: [],
  gestureRecipe: 0,
  heldKeys: new Set(),
  latchedKeys: new Set(),
  legacyKey: '',
  seed: 0,
  forces: [],
  algorithms: {
    flow: false,
    recurse: false,
    attract: false,
    oscillate: false,
  },
  sound: {
    enabled: false,
    setting: 'ambient',
    volume: 1,
  },
  soundEvents: [],
  fieldSound: {
    count: 0,
    meanScale: 1,
    motion: 0,
    sway: 0,
    overlap: 0,
    tempo: 1,
    cast: [],
  },
  character: {
    count: 4,
    behavior: 'drift',
    scale: 1,
    intensity: 0.65,
    music: 0.7,
  },
  pointerVelocity: { x: 0, y: 0 },
  view: { width: 1, height: 1 },
};

export function generative() {
  return state.mode !== 'legacy';
}

let onAction = () => {};

export function setActionHandler(handler) {
  onAction = handler;
}

export function emit(type) {
  return onAction(type);
}

export function rememberGuide(open) {
  try {
    sessionStorage.setItem(GUIDE_KEY, open ? 'open' : 'closed');
  } catch {
    // Private browsing can block storage. The guide still toggles in memory.
  }
}

export function currentKeys() {
  const allowed = keysForMode(state.mode);
  if (state.mode === 'legacy') {
    return allowed.includes(state.legacyKey) ? [state.legacyKey] : [];
  }
  return allowed.filter((key) => state.heldKeys.has(key) || state.latchedKeys.has(key));
}
