// Composition address for this page.
// seed        integer, 1–9 digits
// behavior    drift | bounce | sway | orbit | gather
// characters  1–12
// cscale      0.40–1.25
// motion      0–1
// music       0–1, used only after sound is on
// palette     turquoise | mineral | dusk | ember
// speed       0.20–2
// trail       0 fades, 1 holds
// volume      0–1, used only after sound is on
// tone        rhythmic | experimental. Ambient is the default and is left off the link
// embed=1     hides the Colorverse and Portfolio links and keeps the panel closed
// return      relative portfolio path. Absolute and script URLs are ignored

import { palettes } from './palettes.js';
import {
  CHARACTER_BEHAVIORS,
  CHARACTER_LIMITS,
  emit,
  prefersReducedMotion,
  state,
} from './state.js';

const TONES = ['ambient', 'rhythmic', 'experimental'];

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
    console.warn('Characterverse could not read a cryptographic seed.', error);
  }
  return Math.floor(Math.random() * 900000) + 10000;
}

function readUnit(params, key, fallback, min, max) {
  const raw = params.get(key);
  if (raw == null || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function writeSetup() {
  const url = new URL(window.location.href);
  url.searchParams.set('seed', String(state.seed));
  url.searchParams.set('behavior', state.character.behavior);
  url.searchParams.set('characters', String(state.character.count));
  url.searchParams.set('cscale', state.character.scale.toFixed(2));
  url.searchParams.set('motion', state.character.intensity.toFixed(2));
  url.searchParams.set('music', state.character.music.toFixed(2));
  url.searchParams.set('palette', state.paletteId);
  url.searchParams.set('speed', state.speed.toFixed(2));
  url.searchParams.set('trail', state.trail.toFixed(2));
  url.searchParams.set('volume', state.sound.volume.toFixed(2));
  if (state.sound.setting === 'ambient') url.searchParams.delete('tone');
  else url.searchParams.set('tone', state.sound.setting);
  try {
    history.replaceState(null, '', url);
  } catch (error) {
    console.warn('Characterverse could not update the address.', error);
  }
}

function applySaved(params) {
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
  const palette = params.get('palette');
  if (palette && palettes.some((item) => item.id === palette)) state.paletteId = palette;
  state.speed = readUnit(params, 'speed', state.speed, 0.2, 2);
  state.trail = readUnit(params, 'trail', state.trail, 0, 1);
  state.sound.volume = readUnit(params, 'volume', state.sound.volume, 0, 1);
  const tone = params.get('tone');
  if (TONES.includes(tone)) state.sound.setting = tone;
  state.sound.enabled = false;
  return params.has('behavior')
    || params.has('characters')
    || params.has('palette')
    || params.has('speed')
    || params.has('tone');
}

export function initSeed() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed');
  const parsed = raw && /^\d{1,9}$/.test(raw) ? Number(raw) : null;
  state.seed = parsed === null ? randomSeed() : parsed;
  applySaved(params);
  if (!params.has('speed') && prefersReducedMotion()) state.speed = 0.35;
  if (!params.has('motion') && prefersReducedMotion()) state.character.intensity = 0.28;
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
      console.warn('Characterverse could not use the clipboard.', error);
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
  document.querySelectorAll('a.portfolio').forEach((link) => {
    if (embedded) link.hidden = true;
  });
  const back = document.querySelector('a[data-return]');
  if (!back) return;
  const href = safeReturn(params.get('return'));
  if (href) back.setAttribute('href', href);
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
