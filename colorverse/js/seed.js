// Composition address. Parameters:
// seed      integer 1–9 digits
// conduct   autonomous | manual | legacy | character
// behavior  drift | bounce | sway | orbit | gather
// characters 1–12
// cscale    0.40–1.25
// motion    0–1 character motion intensity
// music     0–1 musical interaction, used only after sound is on
// palette   turquoise | mineral | dusk | ember
// flow, recurse, attract, oscillate   1 or 0
// density   4–24 forms
// speed     0.20–2
// trail     0 (fades) – 1 (holds)
// volume    0–1, applied only after sound is turned on
// tone      rhythmic | experimental (ambient is the default and is omitted)
// embed=1   hide the portfolio link and keep controls closed
// return    relative portfolio path; absolute and script URLs are ignored

import { palettes } from './palettes.js';
import {
  CHARACTER_BEHAVIORS,
  CHARACTER_LIMITS,
  FORM_LIMITS,
  emit,
  prefersReducedMotion,
  state,
} from './state.js';

const ALGORITHM_PARAMS = [
  ['flow', 'flow'],
  ['recurse', 'recurse'],
  ['attract', 'attract'],
  ['oscillate', 'oscillate'],
];

export function createRng(seed) {
  let value = seed >>> 0;
  return function random() {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomSeed() {
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buffer = new Uint32Array(1);
      crypto.getRandomValues(buffer);
      return (buffer[0] % 900000) + 10000;
    }
  } catch (error) {
    console.warn('Colorverse could not read a cryptographic seed.', error);
  }
  return Math.floor(Math.random() * 900000) + 10000;
}

export function writeSetup() {
  const url = new URL(window.location.href);
  url.searchParams.set('seed', String(state.seed));
  url.searchParams.set('conduct', state.mode);
  for (const [name, param] of ALGORITHM_PARAMS) {
    url.searchParams.set(param, state.algorithms[name] ? '1' : '0');
  }
  url.searchParams.set('density', String(state.density));
  url.searchParams.set('speed', state.speed.toFixed(2));
  url.searchParams.set('trail', state.trail.toFixed(2));
  url.searchParams.set('volume', state.sound.volume.toFixed(2));
  url.searchParams.set('palette', state.paletteId);
  if (state.sound.setting === 'ambient') url.searchParams.delete('tone');
  else url.searchParams.set('tone', state.sound.setting);
  url.searchParams.set('behavior', state.character.behavior);
  url.searchParams.set('characters', String(state.character.count));
  url.searchParams.set('cscale', state.character.scale.toFixed(2));
  url.searchParams.set('motion', state.character.intensity.toFixed(2));
  url.searchParams.set('music', state.character.music.toFixed(2));
  try {
    history.replaceState(null, '', url);
  } catch (error) {
    console.warn('Colorverse could not update the address.', error);
  }
}

const TONES = ['ambient', 'rhythmic', 'experimental'];

function applySaved(params) {
  const conduct = params.get('conduct');
  if (conduct === 'manual' || conduct === 'autonomous' || conduct === 'legacy' || conduct === 'character') {
    state.mode = conduct;
  }
  const palette = params.get('palette');
  if (palette && palettes.some((item) => item.id === palette)) state.paletteId = palette;
  let specified = false;
  for (const [name, param] of ALGORITHM_PARAMS) {
    if (!params.has(param)) continue;
    specified = true;
    state.algorithms[name] = params.get(param) === '1';
  }
  state.density = Math.round(readUnit(params, 'density', state.density, FORM_LIMITS.min, FORM_LIMITS.max));
  state.speed = readUnit(params, 'speed', state.speed, 0.2, 2);
  state.trail = readUnit(params, 'trail', state.trail, 0, 1);
  state.sound.volume = readUnit(params, 'volume', state.sound.volume, 0, 1);
  const tone = params.get('tone');
  if (TONES.includes(tone)) state.sound.setting = tone;
  const behavior = params.get('behavior');
  if (CHARACTER_BEHAVIORS.includes(behavior)) state.character.behavior = behavior;
  if (params.has('characters')) {
    state.character.count = Math.round(readUnit(
      params,
      'characters',
      state.character.count,
      CHARACTER_LIMITS.min,
      CHARACTER_LIMITS.max,
    ));
  }
  state.character.scale = readUnit(params, 'cscale', state.character.scale, 0.4, 1.25);
  state.character.intensity = readUnit(params, 'motion', state.character.intensity, 0, 1);
  state.character.music = readUnit(params, 'music', state.character.music, 0, 1);
  state.sound.enabled = false;
  return specified;
}

function readUnit(params, key, fallback, min, max) {
  const raw = params.get(key);
  if (raw == null || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function initSeed() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed');
  const parsed = raw && /^\d{1,9}$/.test(raw) ? Number(raw) : null;
  state.seed = parsed === null ? randomSeed() : parsed;
  const conduct = params.get('conduct');
  if (conduct === 'manual' || conduct === 'autonomous' || conduct === 'legacy' || conduct === 'character') {
    state.mode = conduct;
  }
  const specified = applySaved(params);
  if (!params.has('speed') && prefersReducedMotion()) state.speed = 0.35;
  if (!params.has('motion') && prefersReducedMotion()) state.character.intensity = 0.28;
  if (!specified && state.mode === 'autonomous') state.algorithms.flow = true;
  document.documentElement.dataset.motion = prefersReducedMotion() ? 'reduce' : 'full';
  writeSetup();
}

function compositionParams(text) {
  const trimmed = text.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      return new URL(trimmed).searchParams;
    } catch {
      return null;
    }
  }
  if (trimmed.startsWith('?')) return new URLSearchParams(trimmed.slice(1));
  if (trimmed.includes('=')) return new URLSearchParams(trimmed);
  return null;
}

export function parseComposition(text) {
  const trimmed = String(text || '').trim();
  if (/^\d{1,9}$/.test(trimmed)) return { seed: Number(trimmed), params: null };
  const params = compositionParams(trimmed);
  if (!params) return null;
  const seed = params.get('seed');
  if (!seed || !/^\d{1,9}$/.test(seed)) return null;
  return { seed: Number(seed), params };
}

export function restoreComposition(text) {
  const parsed = parseComposition(text);
  if (!parsed) return null;
  if (parsed.params) applySaved(parsed.params);
  state.seed = parsed.seed >>> 0;
  writeSetup();
  emit('reseed');
  return { seed: state.seed, settings: Boolean(parsed.params) };
}

export function compositionLink() {
  return new URL(window.location.href).toString();
}

function copyWithSelection(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '0';
  area.style.opacity = '0';
  document.body.append(area);
  area.focus();
  area.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  area.remove();
  return copied;
}

export async function copyComposition() {
  const link = compositionLink();
  let copied = copyWithSelection(link);
  if (!copied && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(link);
      copied = true;
    } catch (error) {
      console.warn('Colorverse could not use the clipboard.', error);
    }
  }
  document.documentElement.dataset.copied = copied ? '1' : '0';
  return copied;
}

function safeReturn(value) {
  if (!value) return '';
  const text = value.trim();
  if (!text || text.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(text)) return '';
  if (text.startsWith('/') || text.startsWith('./') || text.startsWith('../') || /^[\w.-]/.test(text)) {
    return text;
  }
  return '';
}

export function applyFrame() {
  const params = new URLSearchParams(window.location.search);
  const embedded = params.get('embed') === '1';
  document.documentElement.dataset.embed = embedded ? '1' : '0';
  if (embedded) state.guideOpen = false;
  const link = document.querySelector('a.portfolio');
  if (!link) return;
  const back = safeReturn(params.get('return'));
  if (back) link.setAttribute('href', back);
  if (embedded) link.hidden = true;
}

export function applySeed(seed) {
  state.seed = seed >>> 0;
  writeSetup();
  emit('reseed');
  return state.seed;
}

export function randomizeSeed() {
  return applySeed(randomSeed());
}
