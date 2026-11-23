import { hearField } from './audio.js';
import { resolvePalette } from './palettes.js';
import { applyVeil, paintGround, resizeField } from './animation.js';
import { savePng } from './export.js';
import { clearMemory, fieldOpen, memorySurface, presentField, resetField, stepField } from './field.js';
import { drawField, makeContext } from './shapes.js';
import { currentKeys, generative, setActionHandler, state } from './state.js';

function frameSize(p, host) {
  const width = host && host.clientWidth > 1 ? host.clientWidth : p.windowWidth;
  const height = host && host.clientHeight > 1 ? host.clientHeight : p.windowHeight;
  return { width, height };
}

export function startSketch(host) {
  let instance;

  const sketch = (p) => {
    instance = p;
    let resizeTimer = 0;

    p.setup = () => {
      const frame = frameSize(p, host);
      // A 3× display stays at 2× so the paint cost does not triple.
      p.pixelDensity(Math.min(2, p.displayDensity() || 1));
      p.createCanvas(frame.width, frame.height);
      p.frameRate(60);
      p.colorMode(p.RGB, 255);
      p.rectMode(p.CORNER);
      p.ellipseMode(p.CENTER);
      p.cursor(p.CROSS || 'crosshair');
      paintGround(p, resolvePalette(state.mode, state.paletteId));
      resetField(p);
      p.describe(
        'A full-screen color field. Move to steer the forms. Click to add one, or drag to draw and pull. Letter keys stamp the same geometry. The controls panel holds mode, palette, density, speed, trail, sound, and the seed. Space pauses, R regenerates, C clears, S exports a PNG, and M turns sound on or off.',
      );

      setActionHandler((type) => {
        if (type === 'save') return savePng(p);
        if (type === 'clear' || type === 'mode' || type === 'reseed') {
          const palette = resolvePalette(state.mode, state.paletteId);
          paintGround(p, palette);
          resetField(p);
          clearMemory(palette);
        }
      });
    };

    p.draw = () => {
      try {
        if (p.width < 2 || p.height < 2) return;
        const palette = resolvePalette(state.mode, state.paletteId);
        stepField(p, palette);
        const surface = memorySurface() || p;
        if (generative() && !state.paused) applyVeil(surface, palette, state.trail);

        const keys = currentKeys();
        const painting = state.mode === 'legacy' ? state.pointerDown : keys.length > 0;
        if (painting) drawField(makeContext(surface, state.mode, palette, state.pointer), keys);
        if (fieldOpen()) presentField(p, palette);
        hearField(keys);
      } catch (error) {
        console.error('Colorverse draw failed.', error);
      }
    };

    p.windowResized = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => resizeField(p, frameSize(p, host)), 80);
    };
  };

  new p5(sketch, host);
  return instance;
}
