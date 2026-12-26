// Bütün sesler tarayıcıda üretilir; indirilen ses dosyası yok.
let ac = null, out = null, noise = null, vol = .7;
export const ears = { x: 0, y: 0, z: 0, yaw: 0 };
export function wake() {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.connect(ac.destination);
      out = ac.createGain(); out.gain.value = vol; out.connect(c);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // rüzgâr
      const w = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
      w.buffer = noise; w.loop = true; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = .035; l.frequency.value = .11; lg.gain.value = .02; l.connect(lg); lg.connect(g.gain); w.connect(f); f.connect(g); g.connect(out); w.start(); l.start();
    }
    if (ac.state === 'suspended') ac.resume().catch(() => { });
  } catch { ac = null; }
}
export function setVol(v) { vol = v; if (out) out.gain.value = v; }
// konuma göre ses yolu: uzaklık, sağ/sol, boğukluk
function bus(at, range = 50) {
  const g = ac.createGain();
  if (!at) { g.connect(out); return g; }
  const dx = at[0] - ears.x, dy = at[1] - ears.y, dz = at[2] - ears.z, d = Math.hypot(dx, dy, dz);
  if (d > range) return null;
  const right = (dx * Math.cos(ears.yaw) - dz * Math.sin(ears.yaw)) / (d || 1), v = (1 - d / range) ** 1.6;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 + 15000 * v * v; g.gain.value = v; g.connect(f);
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, right)) * Math.min(1, d / 3) * .85; f.connect(p); p.connect(out); } else f.connect(out);
  return g;
}
function hiss(b, t, dur, freq, q, vol, type = 'lowpass', to) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(g); g.connect(b); s.start(t, Math.random() * 1.5); s.stop(t + dur + .02);
}
function tone(b, t, dur, a, z, vol, type = 'sine') {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, z), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(b); o.start(t); o.stop(t + dur + .02);
}
const play = (at, range, fn) => { if (!ac || ac.state !== 'running') return; try { const b = bus(at, range); if (b) fn(b, ac.currentTime + .001); } catch { } };
export const snd = {
  shot(id, at) {
    play(at, 75, (b, t) => {
      const p = .95 + Math.random() * .1;
      if (id === 0) { hiss(b, t, .13, 5200 * p, .7, .55, 'lowpass', 700); tone(b, t, .09, 260 * p, 70, .5); hiss(b, t, .02, 6000, 1, .4, 'highpass'); }
      else if (id === 1) { hiss(b, t, .09, 6400 * p, .8, .42, 'lowpass', 1100); tone(b, t, .06, 330 * p, 110, .32, 'triangle'); hiss(b, t, .015, 7000, 1, .3, 'highpass'); }
      else if (id === 2) { hiss(b, t, .19, 4200 * p, .8, .62, 'lowpass', 420); tone(b, t, .12, 190 * p, 48, .65); hiss(b, t, .02, 5000, 1, .5, 'highpass'); hiss(b, t + .05, .3, 900, .5, .12); }
      else if (id === 3) { hiss(b, t, .34, 2600 * p, .6, .85, 'lowpass', 220); tone(b, t, .2, 140 * p, 36, .85); hiss(b, t + .38, .05, 2500, 3, .16, 'bandpass'); hiss(b, t + .5, .05, 1800, 3, .16, 'bandpass'); }
      else if (id === 4) { hiss(b, t, .55, 5200 * p, .6, .85, 'lowpass', 180); tone(b, t, .25, 210 * p, 34, .85); hiss(b, t + .1, .8, 700, .4, .22); hiss(b, t + .62, .05, 2600, 4, .14, 'bandpass'); hiss(b, t + .78, .05, 1900, 4, .14, 'bandpass'); }
      else hiss(b, t, .16, 900 * p, 1.6, .3, 'bandpass', 2600);
    });
  },
  step(at, soft) { play(at, 24, (b, t) => { const v = soft ? .1 : .3; hiss(b, t, .07, 520 + Math.random() * 260, 1.1, v, 'lowpass', 160); tone(b, t, .05, 95, 48, v * .6); }); },
  land(at) { play(at, 26, (b, t) => { hiss(b, t, .12, 420, 1, .35, 'lowpass', 120); tone(b, t, .1, 90, 36, .35); }); },
  boom(at) { play(at, 110, (b, t) => { hiss(b, t, .9, 2400, .5, 1.1, 'lowpass', 70); tone(b, t, .5, 110, 24, 1.1); hiss(b, t, .06, 4000, .5, .6, 'highpass'); }); },
  ping(at) { play(at, 30, (b, t) => { hiss(b, t, .05, 2400 + Math.random() * 1500, 6, .16, 'bandpass'); }); },
  hit() { play(null, 0, (b, t) => { tone(b, t, .05, 1250, 820, .17, 'triangle'); hiss(b, t, .03, 3200, 2, .12, 'bandpass'); }); },
  head() { play(null, 0, (b, t) => { tone(b, t, .16, 2300, 1900, .2, 'triangle'); tone(b, t, .1, 3450, 3000, .09); }); },
  kill() { play(null, 0, (b, t) => { tone(b, t, .1, 620, 620, .16, 'triangle'); tone(b, t + .08, .18, 930, 930, .16, 'triangle'); }); },
  hurt() { play(null, 0, (b, t) => { hiss(b, t, .1, 700, 1, .4, 'lowpass', 150); tone(b, t, .09, 160, 60, .4); }); },
  dry() { play(null, 0, (b, t) => hiss(b, t, .03, 3000, 6, .22, 'bandpass')); },
  reload(at, len) { play(at, 16, (b, t) => { hiss(b, t + .1, .05, 1700, 5, .3, 'bandpass'); hiss(b, t + len * .55, .06, 1200, 4, .36, 'bandpass'); hiss(b, t + len * .86, .04, 2600, 5, .34, 'bandpass'); }); },
  swap() { play(null, 0, (b, t) => { hiss(b, t, .05, 1500, 3, .14, 'bandpass'); hiss(b, t + .09, .04, 2400, 5, .14, 'bandpass'); }); },
  buy() { play(null, 0, (b, t) => { hiss(b, t, .05, 2000, 5, .26, 'bandpass'); tone(b, t + .05, .12, 780, 1050, .1, 'triangle'); }); },
  no() { play(null, 0, (b, t) => tone(b, t, .14, 170, 130, .16, 'square')); },
  tick() { play(null, 0, (b, t) => tone(b, t, .05, 880, 880, .1, 'triangle')); },
  horn() { play(null, 0, (b, t) => { for (const [f, v] of [[98, .16], [123, .12], [147, .1]]) { tone(b, t, 1.1, f, f * .985, v, 'sawtooth'); } hiss(b, t, .9, 420, .6, .08); }); },
  win() { play(null, 0, (b, t) => [392, 494, 587, 784].forEach((f, i) => tone(b, t + i * .12, .4, f, f, .14, 'triangle'))); },
  lose() { play(null, 0, (b, t) => [392, 349, 294, 220].forEach((f, i) => tone(b, t + i * .16, .42, f, f * .98, .13, 'triangle'))); },
};
