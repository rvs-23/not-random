/**
 * @file portfolio/client/sound.js
 * A plucked string, by Karplus-Strong: a burst of noise, averaged as it loops.
 */

let audio;

/** Starting takes up to 200 ms, so do it before the first note. Browsers allow it only after a click. */
export function startAudio() {
  audio ??= new AudioContext();
  void audio.resume();
}

/** Plays a MIDI note. */
export function pluck(midi) {
  startAudio();
  const rate = audio.sampleRate;
  const period = Math.round(rate / (440 * 2 ** ((midi - 69) / 12)));
  const buffer = audio.createBuffer(1, rate * 2, rate);
  const out = buffer.getChannelData(0);
  for (let i = 0; i < out.length; i++) {
    out[i] = i < period ? Math.random() * 2 - 1 : 0.498 * (out[i - period] + (out[i - period - 1] ?? 0));
  }
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = buffer;
  gain.gain.value = 0.35;
  source.connect(gain).connect(audio.destination);
  source.start();
}
