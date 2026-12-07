// All sound is synthesized at runtime with Web Audio: 100% original SFX & music, zero asset files.
let ctx = null, master, sfxBus, musicBus, comp, noiseBuf, verbBus;
let musicOn = true, sfxVol = 0.9, musicVol = 0.32;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  master = ctx.createGain(); master.gain.value = 0.9;
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol;
  musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? musicVol : 0;
  sfxBus.connect(comp); musicBus.connect(comp); comp.connect(master); master.connect(ctx.destination);

  // cheap "cave" reverb: feedback delay network
  verbBus = ctx.createGain(); verbBus.gain.value = 0.28;
  const d1 = ctx.createDelay(); d1.delayTime.value = 0.083;
  const d2 = ctx.createDelay(); d2.delayTime.value = 0.127;
  const fb = ctx.createGain(); fb.gain.value = 0.42;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
  verbBus.connect(d1); d1.connect(d2); d2.connect(lp); lp.connect(fb); fb.connect(d1); lp.connect(comp);

  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}

export function setMusic(on) { musicOn = on; if (musicBus) musicBus.gain.setTargetAtTime(on ? musicVol : 0, ctx.currentTime, 0.3); }
export function isMusicOn() { return musicOn; }
export function setSfxVolume(v) { sfxVol = v; if (sfxBus) sfxBus.gain.value = v; }

const now = () => ctx.currentTime;
function env(g, t, a, peak, d, sustain = 0.0001) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(sustain, 0.0001), t + a + d);
}
function out(node, verb = 0) {
  node.connect(sfxBus);
  if (verb > 0) { const v = ctx.createGain(); v.gain.value = verb; node.connect(v); v.connect(verbBus); }
}
function noise(t, dur, { type = 'bandpass', f0 = 1000, f1 = 1000, q = 1, gain = 0.5, a = 0.005, verb = 0.2 } = {}) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
  const g = ctx.createGain(); env(g, t, a, gain, dur);
  src.connect(f); f.connect(g); out(g, verb);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
}
function tone(t, dur, { type = 'sine', f0 = 440, f1 = f0, gain = 0.3, a = 0.005, verb = 0.2, detune = 0 } = {}) {
  const o = ctx.createOscillator(); o.type = type; o.detune.value = detune;
  o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
  const g = ctx.createGain(); env(g, t, a, gain, dur);
  o.connect(g); out(g, verb); o.start(t); o.stop(t + dur + 0.05);
}
function distortCurve(k) {
  const n = 512, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / n) * 2 - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); }
  return c;
}

const rnd = (a, b) => a + Math.random() * (b - a);
const lastPlay = {};
function throttle(name, ms) {
  const t = performance.now();
  if (lastPlay[name] && t - lastPlay[name] < ms) return true;
  lastPlay[name] = t; return false;
}

export const sfx = {
  swing(power = 1) {
    if (!ctx) return; const t = now();
    noise(t, 0.16 + 0.05 * power, { f0: rnd(2600, 3400), f1: 500, q: 1.4, gain: 0.32 * power, a: 0.02, verb: 0.1 });
    noise(t, 0.12, { type: 'highpass', f0: 5000, f1: 2500, gain: 0.08 * power, a: 0.01, verb: 0 });
  },
  hit(heavy = false, crit = false) {
    if (!ctx || throttle('hit', 28)) return; const t = now();
    noise(t, heavy ? 0.22 : 0.12, { type: 'lowpass', f0: heavy ? 2400 : 3800, f1: 300, gain: heavy ? 0.7 : 0.5, verb: 0.15 });
    tone(t, heavy ? 0.25 : 0.14, { type: 'sine', f0: heavy ? 140 : 190, f1: 45, gain: heavy ? 0.8 : 0.5, verb: 0 });
    tone(t, 0.06, { type: 'square', f0: rnd(900, 1300), f1: 300, gain: 0.07, verb: 0 });
    if (crit) { tone(t + 0.01, 0.35, { type: 'triangle', f0: 1800, f1: 1700, gain: 0.12, verb: 0.4 }); noise(t, 0.3, { f0: 6000, f1: 2000, q: 3, gain: 0.15 }); }
  },
  playerHurt() {
    if (!ctx) return; const t = now();
    noise(t, 0.25, { type: 'lowpass', f0: 1500, f1: 200, gain: 0.7, verb: 0.1 });
    tone(t, 0.3, { type: 'sawtooth', f0: 160, f1: 60, gain: 0.25, verb: 0 });
  },
  guard() {
    if (!ctx) return; const t = now();
    tone(t, 0.2, { type: 'square', f0: 520, f1: 480, gain: 0.12, verb: 0.3 });
    noise(t, 0.15, { f0: 3000, f1: 1200, q: 2, gain: 0.35 });
  },
  perfectParry() {
    if (!ctx) return; const t = now();
    // bright metallic "TING" with inharmonic partials + long cave tail
    [1, 2.76, 5.4, 8.93].forEach((m, i) => tone(t, 1.4 - i * 0.25, { type: 'sine', f0: 1320 * m, gain: 0.32 / (i + 1), a: 0.002, verb: 0.9 }));
    tone(t, 0.08, { type: 'square', f0: 4200, f1: 2000, gain: 0.08, verb: 0 });
    noise(t, 0.35, { type: 'highpass', f0: 7000, f1: 3000, gain: 0.25, verb: 0.5 });
    tone(t + 0.02, 0.5, { type: 'sine', f0: 90, f1: 40, gain: 0.6, verb: 0 });
  },
  dodge() {
    if (!ctx) return; const t = now();
    noise(t, 0.22, { f0: 900, f1: 3500, q: 0.8, gain: 0.22, a: 0.03, verb: 0.1 });
  },
  step() {
    if (!ctx || throttle('step', 120)) return; const t = now();
    noise(t, 0.05, { type: 'lowpass', f0: 600, f1: 200, gain: 0.08, verb: 0.05 });
  },
  skill(kind) {
    if (!ctx) return; const t = now();
    if (kind === 'crescent') {
      noise(t, 0.5, { f0: 800, f1: 5000, q: 2, gain: 0.35, a: 0.05, verb: 0.4 });
      tone(t, 0.45, { type: 'sawtooth', f0: 220, f1: 880, gain: 0.1, verb: 0.4 });
    } else if (kind === 'step') {
      noise(t, 0.3, { type: 'highpass', f0: 2000, f1: 6000, gain: 0.3, a: 0.01, verb: 0.3 });
      tone(t, 0.25, { type: 'triangle', f0: 1200, f1: 300, gain: 0.12, verb: 0.3 });
    } else if (kind === 'whirl') {
      for (let i = 0; i < 5; i++) noise(t + i * 0.1, 0.14, { f0: 2400, f1: 700, q: 1.4, gain: 0.25, verb: 0.2 });
      tone(t, 0.6, { type: 'sawtooth', f0: 110, f1: 220, gain: 0.08, verb: 0.3 });
    } else if (kind === 'sky') {
      tone(t, 0.6, { type: 'sawtooth', f0: 110, f1: 900, gain: 0.15, a: 0.05, verb: 0.5 });
      noise(t, 0.6, { f0: 400, f1: 6000, q: 1, gain: 0.25, a: 0.2, verb: 0.4 });
    }
  },
  explosion(size = 1) {
    if (!ctx) return; const t = now();
    noise(t, 0.9 * size, { type: 'lowpass', f0: 3000, f1: 80, gain: 0.9, a: 0.005, verb: 0.6 });
    tone(t, 0.8 * size, { type: 'sine', f0: 120, f1: 30, gain: 0.9, verb: 0 });
    tone(t, 0.5, { type: 'sawtooth', f0: 70, f1: 30, gain: 0.25, verb: 0.2 });
  },
  enemyWindup(heavy) {
    if (!ctx || throttle('windup', 90)) return; const t = now();
    tone(t, heavy ? 0.45 : 0.25, { type: 'sawtooth', f0: heavy ? 90 : 160, f1: heavy ? 180 : 260, gain: heavy ? 0.12 : 0.05, a: 0.05, verb: 0.2 });
  },
  danger() { // red, unparryable warning
    if (!ctx || throttle('danger', 200)) return; const t = now();
    tone(t, 0.18, { type: 'square', f0: 880, gain: 0.08, verb: 0.2 }); tone(t + 0.12, 0.25, { type: 'square', f0: 660, gain: 0.08, verb: 0.3 });
  },
  glint() {
    if (!ctx || throttle('glint', 80)) return; const t = now();
    tone(t, 0.25, { type: 'sine', f0: 2600, f1: 3200, gain: 0.06, verb: 0.5 });
  },
  enemyDie() {
    if (!ctx || throttle('die', 40)) return; const t = now();
    noise(t, 0.35, { f0: 1200, f1: 150, q: 1, gain: 0.3, verb: 0.3 });
    tone(t, 0.3, { type: 'triangle', f0: 400, f1: 80, gain: 0.12, verb: 0.2 });
  },
  coin() {
    if (!ctx || throttle('coin', 45)) return; const t = now();
    tone(t, 0.08, { type: 'square', f0: 1568, gain: 0.05, verb: 0.2 }); tone(t + 0.06, 0.18, { type: 'square', f0: 2093, gain: 0.05, verb: 0.3 });
  },
  pickup(rarity = 0) {
    if (!ctx) return; const t = now();
    const base = [523, 587, 659, 784, 880, 1046][Math.min(rarity, 5)];
    [0, 4, 7, 12].forEach((s, i) => tone(t + i * 0.06, 0.4, { type: 'triangle', f0: base * Math.pow(2, s / 12), gain: 0.08, verb: 0.5 }));
  },
  system() {
    if (!ctx || throttle('system', 150)) return; const t = now();
    tone(t, 0.5, { type: 'sine', f0: 1046, gain: 0.1, verb: 0.6 }); tone(t + 0.09, 0.6, { type: 'sine', f0: 1568, gain: 0.08, verb: 0.6 });
  },
  origin() {
    if (!ctx) return; const t = now();
    [0, 3, 7, 10, 14].forEach((s, i) => tone(t + i * 0.09, 1.2, { type: 'sine', f0: 440 * Math.pow(2, s / 12), gain: 0.07, verb: 0.9 }));
    tone(t, 1.6, { type: 'sawtooth', f0: 55, gain: 0.05, a: 0.4, verb: 0.5 });
  },
  levelUp() {
    if (!ctx) return; const t = now();
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((f, i) => tone(t + i * 0.07, 0.7, { type: 'triangle', f0: f, gain: 0.12, verb: 0.6 }));
    notes.forEach((f, i) => tone(t + 0.4 + i * 0.02, 1.2, { type: 'sine', f0: f * 2, gain: 0.05, verb: 0.8 }));
    noise(t + 0.35, 1, { type: 'highpass', f0: 6000, f1: 9000, gain: 0.08, a: 0.1, verb: 0.6 });
  },
  roar() {
    if (!ctx) return; const t = now();
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(110, t + 0.4); o.frequency.exponentialRampToValueAtTime(45, t + 1.6);
    const ws = ctx.createWaveShaper(); ws.curve = distortCurve(40);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    const g = ctx.createGain(); env(g, t, 0.15, 0.5, 1.5);
    o.connect(ws); ws.connect(f); f.connect(g); out(g, 0.6); o.start(t); o.stop(t + 1.8);
    noise(t, 1.6, { type: 'lowpass', f0: 1200, f1: 200, gain: 0.4, a: 0.2, verb: 0.6 });
  },
  gate() {
    if (!ctx) return; const t = now();
    for (let i = 0; i < 6; i++) noise(t + i * 0.12, 0.12, { type: 'lowpass', f0: 900, f1: 300, gain: 0.25, verb: 0.4 });
    tone(t, 1, { type: 'sine', f0: 60, f1: 45, gain: 0.5, verb: 0.4 });
  },
  potion() {
    if (!ctx) return; const t = now();
    for (let i = 0; i < 4; i++) tone(t + i * 0.07, 0.12, { type: 'sine', f0: 500 + i * 140, f1: 700 + i * 160, gain: 0.08, verb: 0.3 });
  },
  denied() {
    if (!ctx || throttle('denied', 250)) return; const t = now();
    tone(t, 0.12, { type: 'square', f0: 220, gain: 0.06, verb: 0 });
  },
  ui() { if (!ctx || throttle('ui', 50)) return; tone(now(), 0.06, { type: 'sine', f0: 1400, gain: 0.05, verb: 0.1 }); },
  wallBreak() {
    if (!ctx) return; const t = now();
    noise(t, 1.2, { type: 'lowpass', f0: 2500, f1: 100, gain: 0.8, verb: 0.7 });
    for (let i = 0; i < 8; i++) noise(t + 0.1 + Math.random() * 0.8, 0.08, { type: 'bandpass', f0: rnd(800, 2500), f1: 400, q: 3, gain: 0.2 });
  },
};

// ---------------- Procedural music ----------------
// Dark minor ambience for exploration; drums + driving bass when in combat; brass-like stabs for bosses.
let musicTimer = null, step = 0, nextTime = 0, mode = 'explore';
const BPM = { explore: 84, combat: 128, boss: 140 };
const SCALE = [0, 2, 3, 5, 7, 8, 10]; // natural minor
const ROOT = 45; // A2
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const PROG = [0, 5, 3, 4]; // i - VI - iv - v  (degrees)

function mNote(t, midi, dur, type, gain, cutoff = 2000, verb = 0.4) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = mtof(midi);
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
  const g = ctx.createGain(); env(g, t, 0.01, gain, dur);
  o.connect(f); f.connect(g); g.connect(musicBus);
  if (verb) { const v = ctx.createGain(); v.gain.value = verb; g.connect(v); v.connect(verbBus); }
  o.start(t); o.stop(t + dur + 0.1);
}
function mKick(t, g = 0.5) {
  const o = ctx.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
  const gg = ctx.createGain(); env(gg, t, 0.002, g, 0.25); o.connect(gg); gg.connect(musicBus); o.start(t); o.stop(t + 0.3);
}
function mHat(t, g = 0.06) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
  const gg = ctx.createGain(); env(gg, t, 0.001, g, 0.05); s.connect(f); f.connect(gg); gg.connect(musicBus); s.start(t, Math.random()); s.stop(t + 0.08);
}
function mSnare(t, g = 0.18) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800;
  const gg = ctx.createGain(); env(gg, t, 0.002, g, 0.18); s.connect(f); f.connect(gg); gg.connect(musicBus);
  const v = ctx.createGain(); v.gain.value = 0.4; gg.connect(v); v.connect(verbBus); s.start(t, Math.random()); s.stop(t + 0.25);
}
const deg = (d, oct = 0) => ROOT + SCALE[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + oct);

function scheduleStep(t) {
  const bpm = BPM[mode], s16 = 60 / bpm / 4;
  const bar = Math.floor(step / 16), pos = step % 16;
  const chord = PROG[bar % 4];
  if (mode === 'explore') {
    if (pos === 0) { // pad drone
      [0, 2, 4].forEach((k) => mNote(t, deg(chord + k, 1), s16 * 16, 'triangle', 0.035, 900, 0.7));
      mNote(t, deg(chord, -1), s16 * 16, 'sine', 0.09, 400, 0.2);
    }
    if (pos % 4 === 2 && Math.random() < 0.55) { // sparse bell arpeggio
      const k = [0, 2, 4, 7][Math.floor(Math.random() * 4)];
      mNote(t, deg(chord + k, 2), 0.9, 'sine', 0.03, 4000, 0.9);
    }
  } else {
    const boss = mode === 'boss';
    if (pos % 4 === 0) mKick(t, boss ? 0.55 : 0.45);
    if (boss && pos % 8 === 6) mKick(t, 0.3);
    if (pos % 8 === 4) mSnare(t, boss ? 0.2 : 0.15);
    if (pos % 2 === 1) mHat(t, 0.045);
    // driving 8th bass
    if (pos % 2 === 0) mNote(t, deg(chord, -1) + (pos % 8 === 6 ? 12 : 0), s16 * 1.8, 'sawtooth', 0.07, boss ? 700 : 500, 0);
    // arpeggio lead
    const arp = [0, 2, 4, 7, 4, 2];
    if (pos % 2 === 0) mNote(t, deg(chord + arp[(step / 2) % arp.length | 0], 2), s16 * 1.5, 'square', 0.018, 2400, 0.4);
    if (pos === 0) [0, 2, 4].forEach((k) => mNote(t, deg(chord + k, 1), s16 * 16, 'sawtooth', boss ? 0.03 : 0.022, boss ? 1600 : 1100, 0.6));
    if (boss && pos === 0 && bar % 2 === 0) [0, 4, 7].forEach((k) => mNote(t, deg(chord, 0) + k, s16 * 3, 'sawtooth', 0.05, 1200, 0.5));
  }
  step++;
}
export function setMusicMode(m) {
  if (m === mode) return;
  mode = m; step = Math.ceil(step / 16) * 16; // re-sync at bar start
}
export function startMusic() {
  if (!ctx || musicTimer) return;
  nextTime = ctx.currentTime + 0.1;
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    while (nextTime < ctx.currentTime + 0.25) {
      scheduleStep(nextTime);
      nextTime += 60 / BPM[mode] / 4;
    }
  }, 60);
}
export function suspendAudio(on) { if (!ctx) return; on ? ctx.suspend() : ctx.resume(); }
