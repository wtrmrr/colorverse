import { hearField } from './audio.js';
import { markSpriteMissing, registerSprite, SPRITE_URL } from './character.js';
import { resolvePalette } from './palettes.js';
import { applyVeil, paintGround, resizeField } from './animation.js';
import { savePng } from './export.js';
import { clearMemory, memorySurface, presentField, resetField, stepField } from './field.js';
import { setActionHandler, state } from './state.js';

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
      p.pixelDensity(Math.min(2, p.displayDensity() || 1));
      p.createCanvas(frame.width, frame.height);
      p.frameRate(60);
      p.colorMode(p.RGB, 255);
      p.rectMode(p.CORNER);
      p.ellipseMode(p.CENTER);
      p.cursor(p.CROSS || 'crosshair');
      p.loadImage(SPRITE_URL, (image) => {
        if (!image || !image.width) markSpriteMissing();
        else registerSprite(image);
      }, () => markSpriteMissing());
      const palette = resolvePalette('character', state.paletteId);
      paintGround(p, palette);
      resetField(p);
      p.describe(
        'Characterverse. The illustrated character moves on a color field. Click to add one. Drag a character to move them, or drag empty space to pull the group. Shift-click brings one forward. Space pauses, R regenerates, C clears, S exports a PNG, and M turns sound on or off.',
      );

      setActionHandler((type) => {
        if (type === 'save') return savePng(p);
        if (type === 'clear' || type === 'reseed') {
          const next = resolvePalette('character', state.paletteId);
          paintGround(p, next);
          resetField(p);
          clearMemory(next);
        }
      });
    };

    p.draw = () => {
      try {
        if (p.width < 2 || p.height < 2) return;
        const palette = resolvePalette('character', state.paletteId);
        stepField(p, palette);
        const surface = memorySurface() || p;
        if (!state.paused) applyVeil(surface, palette, state.trail);
        presentField(p, palette);
        hearField();
      } catch (error) {
        console.error('Characterverse draw failed.', error);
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
