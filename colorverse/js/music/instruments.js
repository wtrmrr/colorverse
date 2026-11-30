// Short-lived voices. Each note starts, decays, and disconnects.
// Nothing is left running as a test tone.

const VOICE_CAP = 10;

function envelope(param, time, peak, attack, release) {
  const safe = Number.isFinite(peak) ? peak : 0.05;
  const top = Math.max(0.0002, safe);
  param.cancelScheduledValues(time);
  param.setValueAtTime(0.0001, time);
  param.exponentialRampToValueAtTime(top, time + Math.max(0.003, attack));
  param.exponentialRampToValueAtTime(0.0001, time + Math.max(attack + 0.04, release));
}

function shapedNoise(context, seconds, center) {
  const length = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const channel = buffer.getChannelData(0);
  let last = 0;
  const cutoff = Math.min(0.9, center / context.sampleRate);
  for (let index = 0; index < length; index += 1) {
    const white = Math.random() * 2 - 1;
    last += cutoff * (white - last);
    const fade = (1 - index / length) ** 1.6;
    channel[index] = last * fade;
  }
  return buffer;
}

export function createKit(context, destination) {
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.knee.value = 8;
  compressor.ratio.value = 3;
  compressor.attack.value = 0.01;
  compressor.release.value = 0.2;

  const master = context.createGain();
  master.gain.value = 0;
  compressor.connect(master);
  master.connect(destination);

  const melodic = context.createBiquadFilter();
  melodic.type = 'lowpass';
  melodic.frequency.value = 1800;
  melodic.Q.value = 0.6;
  melodic.connect(compressor);

  const delay = context.createDelay(1.2);
  delay.delayTime.value = 0.32;
  const feedback = context.createGain();
  feedback.gain.value = 0.22;
  const wet = context.createGain();
  wet.gain.value = 0.22;
  const delayTone = context.createBiquadFilter();
  delayTone.type = 'lowpass';
  delayTone.frequency.value = 2400;
  const delayIn = context.createGain();
  delayIn.connect(delayTone);
  delayTone.connect(delay);
  delay.connect(feedback);
  feedback.connect(delayTone);
  delay.connect(wet);
  wet.connect(compressor);

  const hatBuffer = shapedNoise(context, 0.05, 5400);
  const snareBuffer = shapedNoise(context, 0.12, 900);
  let active = 0;

  function finish(lead, nodes) {
    lead.onended = () => {
      active = Math.max(0, active - 1);
      nodes.forEach((node) => {
        try {
          node.disconnect();
        } catch {
          // Already disconnected.
        }
      });
    };
  }

  function begin(time, hold) {
    if (active >= VOICE_CAP) return null;
    active += 1;
    return time + Math.max(0.05, hold);
  }

  function tone(time, frequency, level, attack, release, cutoff, send) {
    const stop = begin(time, release + 0.08);
    if (!stop) return false;
    const fundamental = context.createOscillator();
    const overtone = context.createOscillator();
    const overtoneGain = context.createGain();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    fundamental.type = 'sine';
    overtone.type = 'sine';
    fundamental.frequency.setValueAtTime(frequency, time);
    overtone.frequency.setValueAtTime(frequency * 2, time);
    overtoneGain.gain.value = 0.18;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    filter.Q.value = 0.7;
    fundamental.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(melodic);
    if (send > 0.01) {
      const tap = context.createGain();
      tap.gain.value = send;
      gain.connect(tap);
      tap.connect(delayIn);
      finish(fundamental, [fundamental, overtone, overtoneGain, filter, gain, tap]);
    } else {
      finish(fundamental, [fundamental, overtone, overtoneGain, filter, gain]);
    }
    envelope(gain.gain, time, level, attack, release);
    fundamental.start(time);
    overtone.start(time);
    fundamental.stop(stop);
    overtone.stop(stop);
    return true;
  }

  return {
    master,
    setMaster(value, time) {
      master.gain.setTargetAtTime(Math.max(0, value), time, 0.12);
    },
    hush(time) {
      master.gain.setTargetAtTime(0, time, 0.1);
    },
    setTone(cutoff, time) {
      melodic.frequency.setTargetAtTime(cutoff, time, 0.08);
    },
    setDelay(seconds, feedbackAmount, wetAmount, time) {
      delay.delayTime.setTargetAtTime(Math.max(0.05, Math.min(1, seconds)), time, 0.05);
      feedback.gain.setTargetAtTime(Math.max(0, Math.min(0.38, feedbackAmount)), time, 0.08);
      wet.gain.setTargetAtTime(Math.max(0, Math.min(0.42, wetAmount)), time, 0.08);
    },
    keys(time, frequency, level, cutoff, send) {
      return tone(time, frequency, 0.075 * level, 0.02, 0.85, cutoff, send);
    },
    mallet(time, frequency, level, cutoff, send) {
      return tone(time, frequency, 0.09 * level, 0.004, 0.28, Math.min(4200, cutoff * 1.3), send);
    },
    bass(time, frequency, level) {
      return tone(time, frequency, 0.1 * level, 0.012, 0.42, 480, 0);
    },
    pad(time, frequency, level, cutoff) {
      return tone(time, frequency, 0.028 * level, 0.18, 2.4, cutoff * 0.7, 0.08);
    },
    kick(time, level) {
      const stop = begin(time, 0.22);
      if (!stop) return false;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(142, time);
      osc.frequency.linearRampToValueAtTime(48, time + 0.09);
      osc.connect(gain);
      gain.connect(compressor);
      envelope(gain.gain, time, 0.16 * level, 0.004, 0.16);
      osc.start(time);
      osc.stop(stop);
      finish(osc, [osc, gain]);
      return true;
    },
    hat(time, level) {
      const stop = begin(time, 0.08);
      if (!stop) return false;
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = hatBuffer;
      filter.type = 'highpass';
      filter.frequency.value = 3200;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(compressor);
      envelope(gain.gain, time, 0.045 * level, 0.002, 0.04);
      source.start(time);
      source.stop(stop);
      finish(source, [source, filter, gain]);
      return true;
    },
    snare(time, level) {
      const stop = begin(time, 0.16);
      if (!stop) return false;
      const source = context.createBufferSource();
      const body = context.createOscillator();
      const bodyGain = context.createGain();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = snareBuffer;
      filter.type = 'bandpass';
      filter.frequency.value = 1400;
      filter.Q.value = 0.7;
      body.type = 'triangle';
      body.frequency.setValueAtTime(180, time);
      bodyGain.gain.value = 0.25;
      source.connect(filter);
      filter.connect(gain);
      body.connect(bodyGain);
      bodyGain.connect(gain);
      gain.connect(compressor);
      envelope(gain.gain, time, 0.07 * level, 0.003, 0.11);
      source.start(time);
      body.start(time);
      source.stop(stop);
      body.stop(stop);
      finish(source, [source, body, bodyGain, filter, gain]);
      return true;
    },
  };
}
