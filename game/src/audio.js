// LANTERN TIDE — fully synthesized WebAudio: no audio files, no network.
// Gentle river ambience, cast whoosh, splashes, nibble ticks, reel clicks,
// a catch jingle that climbs with rarity, and a soft shop chime.

let ctx = null;
let master = null;
let muted = false;
let ambienceStarted = false;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, vol, filterFreq, type = 'lowpass', delay = 0, sweepTo = null) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = filterFreq;
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}

export const sfx = {
  unlock() { ensure(); startAmbience(); },
  cast() { noise(0.35, 0.12, 600, 'bandpass', 0, 2400); },
  splash(big = false) {
    noise(big ? 0.5 : 0.28, big ? 0.3 : 0.16, 900, 'lowpass');
    tone(big ? 180 : 260, 0.18, 'sine', 0.08, 70);
    noise(0.2, 0.06, 3200, 'highpass', 0.05);
  },
  nibble() { tone(880, 0.07, 'triangle', 0.1, 660); noise(0.06, 0.05, 1600); },
  bite() { tone(1180, 0.12, 'square', 0.08, 1560); tone(1560, 0.16, 'triangle', 0.14, null, 0.07); },
  strike() { noise(0.18, 0.16, 500, 'bandpass', 0, 1800); tone(420, 0.14, 'triangle', 0.12, 840); },
  reelClick() { tone(1500 + Math.random() * 500, 0.03, 'square', 0.035); },
  strain() { tone(90, 0.22, 'sawtooth', 0.05, 70); },
  snap() { noise(0.12, 0.28, 3800, 'highpass'); tone(1400, 0.3, 'triangle', 0.14, 180, 0.02); },
  escape() { tone(520, 0.35, 'sine', 0.12, 240); noise(0.3, 0.1, 700); },
  catchJingle(rarity = 'Common') {
    const base = { Common: 523, Uncommon: 587, Rare: 659, Epic: 784, Legendary: 880 }[rarity] || 523;
    const notes = [1, 1.25, 1.5, 2];
    notes.forEach((m, i) => tone(base * m, 0.32, 'triangle', 0.16, null, i * 0.09));
    if (rarity === 'Epic' || rarity === 'Legendary') {
      [2.5, 3].forEach((m, i) => tone(base * m, 0.5, 'sine', 0.12, null, 0.36 + i * 0.12));
      noise(0.6, 0.05, 6000, 'highpass', 0.3);
    }
  },
  coin() { tone(1320, 0.09, 'square', 0.06); tone(1760, 0.18, 'square', 0.06, null, 0.07); },
  buy() { sfx.coin(); tone(880, 0.2, 'triangle', 0.12, null, 0.14); },
  deny() { tone(220, 0.18, 'square', 0.07, 180); },
  ui() { tone(700, 0.06, 'triangle', 0.07, 900); },
  dayEnd() { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.55, 'triangle', 0.13, null, i * 0.16)); },
  thunder() { noise(1.4, 0.1, 160, 'lowpass', 0, 60); },
};

function startAmbience() {
  if (ambienceStarted || !ensure()) return;
  ambienceStarted = true;
  // Slow river wash: looped filtered noise with a breathing LFO.
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; data[i] = last * 3.2; }
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 520;
  const gain = ctx.createGain(); gain.gain.value = 0.055;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain); lfoGain.connect(gain.gain);
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(); lfo.start();
  // Occasional crickets and a distant frog, scheduled loosely.
  const chirp = () => {
    if (!muted && Math.random() < 0.8) {
      const f = 4200 + Math.random() * 900;
      for (let i = 0; i < 3; i++) tone(f, 0.05, 'sine', 0.016, null, i * 0.09);
    }
    if (Math.random() < 0.22) tone(190, 0.16, 'triangle', 0.03, 130, 0.4);
    setTimeout(chirp, 1400 + Math.random() * 3200);
  };
  setTimeout(chirp, 900);
}
