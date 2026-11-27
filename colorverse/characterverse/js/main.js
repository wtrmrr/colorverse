import { attachSound, confirmAudioContext, verifyAudioLibrary } from './audio.js';
import { initGuide } from './guide.js';
import { initInteraction } from './interaction.js';
import { applyFrame, initSeed } from './seed.js';
import { startSketch } from './sketch.js';

function showBootError(message) {
  const node = document.getElementById('boot-error');
  if (!node) return;
  node.hidden = false;
  node.textContent = message;
}

const library = verifyAudioLibrary();
document.documentElement.dataset.p5 = library.p5Version || 'missing';
document.documentElement.dataset.sound = library.p5Sound ? 'loaded' : 'missing';

if (!library.ok) {
  console.warn('Characterverse expected p5 2.x with p5.sound 0.4.2.', library);
}

initSeed();
applyFrame();
initGuide();
initInteraction();

if (typeof p5 !== 'function') {
  showBootError('Characterverse could not start. p5.js did not load.');
} else {
  const sketch = startSketch(document.getElementById('canvas-host'));
  attachSound(sketch);
  const probe = () => {
    window.removeEventListener('pointerdown', probe);
    window.removeEventListener('keydown', probe);
    confirmAudioContext(sketch);
  };
  window.addEventListener('pointerdown', probe);
  window.addEventListener('keydown', probe);
}
