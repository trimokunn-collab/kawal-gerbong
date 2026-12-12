// Procedural WebAudio sound effects — no audio files, everything synthesized so the game
// stays fully offline. A soft train-rumble loop underlies combat; mute with M.
let ctx = null;
let muted = false;
let rumbleNodes = null;

function ensureContext() {
  if (ctx) return ctx;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    ctx = null;
  }
  return ctx;
}

function tone({ freq = 440, end = null, type = 'sine', dur = 0.12, gain = 0.12, delay = 0 }) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.15, gain = 0.1, freq = 1200, delay = 0 }) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export function playSound(name) {
  if (muted) return;
  switch (name) {
    case 'card': tone({ freq: 520, end: 760, type: 'triangle', dur: 0.08, gain: 0.08 }); break;
    case 'draw': noise({ dur: 0.06, gain: 0.05, freq: 2400 }); break;
    case 'swing': noise({ dur: 0.12, gain: 0.1, freq: 900 }); tone({ freq: 300, end: 90, type: 'sawtooth', dur: 0.12, gain: 0.05 }); break;
    case 'hit': tone({ freq: 160, end: 60, type: 'square', dur: 0.14, gain: 0.12 }); noise({ dur: 0.08, gain: 0.08, freq: 500 }); break;
    case 'hurt': tone({ freq: 220, end: 80, type: 'sawtooth', dur: 0.2, gain: 0.12 }); break;
    case 'block': tone({ freq: 700, end: 500, type: 'triangle', dur: 0.09, gain: 0.09 }); break;
    case 'heal': tone({ freq: 523, type: 'sine', dur: 0.15, gain: 0.09 }); tone({ freq: 784, type: 'sine', dur: 0.2, gain: 0.08, delay: 0.08 }); break;
    case 'kill': tone({ freq: 400, end: 40, type: 'sawtooth', dur: 0.35, gain: 0.12 }); noise({ dur: 0.25, gain: 0.08, freq: 300 }); break;
    case 'potion': tone({ freq: 600, end: 1100, type: 'sine', dur: 0.18, gain: 0.1 }); break;
    case 'coin': tone({ freq: 988, type: 'square', dur: 0.07, gain: 0.06 }); tone({ freq: 1319, type: 'square', dur: 0.12, gain: 0.06, delay: 0.06 }); break;
    case 'whistle': tone({ freq: 740, type: 'sine', dur: 0.3, gain: 0.07 }); tone({ freq: 988, type: 'sine', dur: 0.3, gain: 0.05, delay: 0.02 }); break;
    case 'click': tone({ freq: 800, type: 'triangle', dur: 0.04, gain: 0.05 }); break;
    case 'victory': [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.22, gain: 0.1, delay: i * 0.12 })); break;
    case 'defeat': [392, 330, 262, 196].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.3, gain: 0.1, delay: i * 0.16 })); break;
    default: break;
  }
}

export function startRumble() {
  const ac = ensureContext();
  if (!ac || rumbleNodes) return;
  const osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 42;
  const g = ac.createGain();
  g.gain.value = muted ? 0 : 0.035;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 2.2;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 0.012;
  lfo.connect(lfoGain).connect(g.gain);
  osc.connect(g).connect(ac.destination);
  osc.start();
  lfo.start();
  rumbleNodes = { osc, g, lfo };
}

export function toggleMute() {
  muted = !muted;
  if (rumbleNodes) rumbleNodes.g.gain.value = muted ? 0 : 0.035;
  return muted;
}

export function isMuted() {
  return muted;
}
