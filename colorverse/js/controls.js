// One map for both generative modes. Legacy keeps the original letter keys.
// Action keys win where a letter used to draw: S saves, and offset circles move to K.

export const controls = {
  pause: ' ',
  regenerate: 'r',
  clear: 'c',
  save: 's',
  mute: 'm',
  veil: '/',
  guide: '?',
  dismiss: 'Escape',
  behaviors: {
    z: 'flow',
    x: 'recurse',
    q: 'attract',
    v: 'oscillate',
  },
  shapes: {
    l: 'l',
    a: 'a',
    k: 's',
    d: 'd',
    e: 'e',
    f: 'f',
    g: 'g',
    h: 'h',
    j: 'j',
  },
  legacyShapes: {
    l: 'l',
    a: 'a',
    s: 's',
    d: 'd',
    f: 'f',
    g: 'g',
    h: 'h',
    j: 'j',
  },
};

export function shapeTable(mode) {
  return mode === 'legacy' ? controls.legacyShapes : controls.shapes;
}

export function bindingFor(motifKey, mode) {
  const table = shapeTable(mode);
  const pair = Object.entries(table).find(([, motif]) => motif === motifKey);
  return pair ? pair[0] : motifKey;
}

export function motifForKey(key, mode) {
  return shapeTable(mode)[key] || '';
}
