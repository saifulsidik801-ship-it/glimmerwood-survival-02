// All sound is synthesised in code with WebAudio — no audio files, no network.
// Short blips and filtered noise for chops, pickups, growls, fire crackle and hurt.

let ctx = null;
let muted = false;
let fireNodes = null;

function audio() {
  if (ctx === null) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = false;
    }
  }
  if (!ctx) return null;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (muted) stopFire();
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, vol, filterFreq, type = 'lowpass') {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  chop() { noise(0.09, 0.25, 900); tone(180, 0.08, 'triangle', 0.18, 90); },
  mine() { tone(420, 0.07, 'square', 0.1, 180); noise(0.06, 0.18, 2400, 'highpass'); },
  pickup() { tone(660, 0.09, 'sine', 0.16, 990); },
  eat() { tone(300, 0.12, 'sine', 0.16, 520); tone(520, 0.1, 'sine', 0.1, 700); },
  craft() { tone(440, 0.08, 'triangle', 0.14); setTimeout(() => tone(587, 0.1, 'triangle', 0.14), 70); setTimeout(() => tone(880, 0.12, 'triangle', 0.12), 140); },
  swing() { noise(0.14, 0.14, 1800, 'bandpass'); },
  hit() { noise(0.1, 0.3, 700); tone(120, 0.12, 'sawtooth', 0.14, 60); },
  hurt() { tone(220, 0.25, 'sawtooth', 0.2, 110); noise(0.15, 0.2, 500); },
  wolfDie() { tone(300, 0.35, 'sawtooth', 0.16, 60); },
  growl() { tone(85, 0.5, 'sawtooth', 0.12, 55); noise(0.4, 0.08, 300); },
  dawn() { tone(523, 0.2, 'sine', 0.12); setTimeout(() => tone(659, 0.2, 'sine', 0.12), 120); setTimeout(() => tone(784, 0.3, 'sine', 0.12), 240); },
  night() { tone(392, 0.3, 'sine', 0.1, 330); tone(196, 0.5, 'triangle', 0.1, 165); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.14), i * 140)); },
  lose() { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.13), i * 170)); },
  denied() { tone(160, 0.12, 'square', 0.1, 120); },
  fire() { noise(0.05, 0.06, 1200, 'bandpass'); },
};

/** A looping crackle that follows the nearest lit campfire; call every frame, it is cheap. */
export function fireAmbience(nearFire, dt) {
  if (muted || !nearFire) { stopFire(); return; }
  const ac = audio();
  if (!ac) return;
  if (!fireNodes) {
    const buffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ac.createGain();
    gain.gain.value = 0.0;
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
    fireNodes = { src, gain };
  }
  const target = 0.05;
  fireNodes.gain.gain.value += (target - fireNodes.gain.gain.value) * Math.min(1, dt * 3);
  if (Math.random() < dt * 6) sfx.fire();
}

export function stopFire() {
  if (!fireNodes) return;
  try { fireNodes.src.stop(); } catch { /* already stopped */ }
  fireNodes = null;
}

/** Unlock audio on the first user gesture (browsers block it before then). */
export function unlockAudio() {
  audio();
}
