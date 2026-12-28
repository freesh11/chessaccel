// Board sounds made in the browser, so there are no audio files to load or license.
let ctx;
function knock(at, freq, gain, len = .09) {
  const src = ctx.createBufferSource(), buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 9);
  const f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.4; g.gain.value = gain;
  src.buffer = buf; src.connect(f).connect(g).connect(ctx.destination); src.start(at);
}
function tone(at, freq, gain, len) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = freq;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + .01); g.gain.exponentialRampToValueAtTime(.001, at + len);
  o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + len);
}
const SOUNDS = {
  move: t => { knock(t, 900, 1.6); tone(t, 190, .18, .08); },
  capture: t => { knock(t, 1700, 2); knock(t + .035, 1000, 1.8); tone(t, 150, .22, .1); },
  check: t => { knock(t, 1300, 1.6); tone(t, 620, .16, .16); },
  good: t => { tone(t, 660, .12, .14); tone(t + .09, 880, .12, .22); },
  bad: t => { tone(t, 220, .16, .16); tone(t + .1, 175, .16, .24); },
  end: t => [392, 523, 659].forEach((f, i) => tone(t + i * .1, f, .13, .5)),
};
export function sound(name) {
  try { ctx ||= new AudioContext(); ctx.resume(); SOUNDS[name](ctx.currentTime + .005); } catch (e) { console.error(e); } // no audio device: play on in silence
}
