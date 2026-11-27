// One-shot PNG of the current field. The buffer exists only for the download.
// long edge is at least 3200 device pixels and never more than 4096.
// A later phase can record a short WebM here if MediaRecorder exists.

import { paintStill } from './field.js';
import { resolvePalette } from './palettes.js';
import { state } from './state.js';

const EXPORT_MIN = 3200;
const EXPORT_MAX = 4096;

function bitmapCanvas(surface) {
  if (surface instanceof HTMLCanvasElement) return surface;
  if (surface.canvas instanceof HTMLCanvasElement) return surface.canvas;
  if (surface.elt instanceof HTMLCanvasElement) return surface.elt;
  return null;
}

function downloadCanvas(canvas, name) {
  const saveUrl = (href) => {
    const link = document.createElement('a');
    link.download = name;
    link.href = href;
    link.click();
  };

  if (typeof canvas.toBlob === 'function') {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve(false);
          return;
        }
        const url = URL.createObjectURL(blob);
        saveUrl(url);
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        resolve(true);
      }, 'image/png');
    });
  }

  try {
    saveUrl(canvas.toDataURL('image/png'));
    return Promise.resolve(true);
  } catch (error) {
    console.warn('Colorverse could not encode a PNG.', error);
    return Promise.resolve(false);
  }
}

function renderPlate(p, palette) {
  const density = Math.max(1, p.pixelDensity() || 1);
  const long = Math.max(p.width, p.height);
  const backing = Math.round(long * density);
  const target = Math.min(EXPORT_MAX, Math.max(EXPORT_MIN, backing));
  const cssScale = target / long / density;
  const width = Math.max(2, Math.round(p.width * cssScale));
  const height = Math.max(2, Math.round(p.height * cssScale));
  const plate = p.createGraphics(width, height);
  plate.colorMode(p.RGB, 255);
  plate.rectMode(p.CORNER);
  plate.ellipseMode(p.CENTER);
  paintStill(plate, palette, p.width);
  return plate;
}

export function savePng(p) {
  const palette = resolvePalette(state.mode, state.paletteId);
  const prefix = state.mode === 'character' ? 'characterverse' : 'colorverse';
  const name = `${prefix}-${state.seed}.png`;
  let plate = null;
  try {
    const surface = state.mode === 'legacy' ? p.canvas : renderPlate(p, palette);
    plate = surface === p.canvas ? null : surface;
    const canvas = bitmapCanvas(surface);
    if (!canvas) return Promise.resolve(false);
    return downloadCanvas(canvas, name).then((saved) => {
      if (!saved) return false;
      const root = document.documentElement;
      root.dataset.saved = name;
      root.dataset.exportWidth = String(canvas.width);
      root.dataset.exportHeight = String(canvas.height);
      return true;
    }).finally(() => {
      if (plate && typeof plate.remove === 'function') plate.remove();
    });
  } catch (error) {
    if (plate && typeof plate.remove === 'function') plate.remove();
    console.warn('Colorverse could not export the field.', error);
    return Promise.resolve(false);
  }
}
