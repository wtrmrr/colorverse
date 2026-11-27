const GUIDE_KEY = 'characterverse-guide';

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

export const CHARACTER_BEHAVIORS = ['drift', 'bounce', 'sway', 'orbit', 'gather'];
export const CHARACTER_LIMITS = { min: 1, max: 12 };

export const state = {
  paletteId: 'turquoise',
  speed: 1,
  trail: 1,
  guideOpen: guideWasOpen(),
  paused: false,
  pointerDown: false,
  pointer: { nx: 0.4, ny: 0.5 },
  pointerEnergy: 0,
  pointerVelocity: { x: 0, y: 0 },
  drawing: false,
  dragForce: null,
  dragCharacterId: null,
  pendingShapes: [],
  seed: 0,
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
  view: { width: 1, height: 1 },
};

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
    // Private browsing can block storage. The panel still toggles in memory.
  }
}
