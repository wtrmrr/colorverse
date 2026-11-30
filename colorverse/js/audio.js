// p5.js 2.4.0 pairs with p5.sound 0.4.2, which bundles Tone.js.
// The older p5.sound shipped inside p5 0.x/1.x does not run on p5 2.

export function verifyAudioLibrary() {
  const present = typeof p5 === 'function';
  const version = present && typeof p5.VERSION === 'string' ? p5.VERSION : '';
  const sound = present
    && typeof p5.prototype.getAudioContext === 'function'
    && typeof p5.prototype.userStartAudio === 'function'
    && typeof p5.prototype.loadSound === 'function';

  return {
    ok: version.startsWith('2.') && sound,
    p5Version: version || null,
    p5Sound: sound,
    expected: { p5: '2.4.0', sound: '0.4.2' },
  };
}

export function confirmAudioContext(instance) {
  try {
    const context = instance.getAudioContext();
    const open = context && typeof context.state === 'string';
    document.documentElement.dataset.audioContext = open ? context.state : 'missing';
    return open;
  } catch (error) {
    document.documentElement.dataset.audioContext = 'error';
    console.warn('p5.sound could not open an audio context.', error);
    return false;
  }
}

export {
  auditionVoices,
  bindSketch as attachSound,
  chooseSoundSetting,
  renderSound as hearField,
  saveSample,
  setMasterVolume,
  setSoundEnabled,
  soundEnabled as soundOn,
  soundSetting,
  toggleSoundEnabled as toggleSound,
} from './sound.js';
