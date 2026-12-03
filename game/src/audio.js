// Ember Ridge Grand Prix — synthesized sound.
//
// No audio files: every sound is a WebAudio oscillator or filtered noise
// built at run time. The engine hum follows the car's speed, the skid is
// looped noise while the rear steps out, and the countdown, lap chime and
// finish fanfare are short note sequences. M toggles it all off.

/** Fresh audio state; the AudioContext is created on first user input. */
export function createAudio() {
  return {
    ctx: null,
    master: null,
    engineOsc: null,
    engineGain: null,
    skidSource: null,
    skidGain: null,
    muted: false,
    started: false,
  };
}

/** Create the context and the looping engine/skid voices (call from input). */
export function ensureAudio(audio) {
  if (audio.started) {
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    audio.ctx = ctx;
    audio.master = ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.5;
    audio.master.connect(ctx.destination);
    // Engine: two detuned sawtooths whose pitch follows speed.
    audio.engineOsc = ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 60;
    const engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.value = 90;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    audio.engineGain = ctx.createGain();
    audio.engineGain.gain.value = 0;
    audio.engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(audio.engineGain);
    audio.engineGain.connect(audio.master);
    audio.engineOsc.start();
    engineOsc2.start();
    audio.engineOsc2 = engineOsc2;
    // Skid: looped white noise through a high-pass filter.
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    audio.skidSource = ctx.createBufferSource();
    audio.skidSource.buffer = buffer;
    audio.skidSource.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'highpass';
    skidFilter.frequency.value = 1200;
    audio.skidGain = ctx.createGain();
    audio.skidGain.gain.value = 0;
    audio.skidSource.connect(skidFilter);
    skidFilter.connect(audio.skidGain);
    audio.skidGain.connect(audio.master);
    audio.skidSource.start();
    audio.started = true;
  } catch (err) {
    // Sound is garnish: a browser without WebAudio still plays silently.
    audio.started = false;
  }
}

/** Update the looping voices from the player's speed and drift. */
export function updateEngineSound(audio, speed, drifting, racing) {
  if (!audio.started || !audio.ctx) return;
  const now = audio.ctx.currentTime;
  const norm = Math.min(1, Math.abs(speed) / 480);
  const target = racing ? 0.05 + norm * 0.11 : 0;
  audio.engineGain.gain.setTargetAtTime(target, now, 0.08);
  audio.engineOsc.frequency.setTargetAtTime(58 + norm * 165, now, 0.08);
  if (audio.engineOsc2) audio.engineOsc2.frequency.setTargetAtTime(88 + norm * 245, now, 0.08);
  audio.skidGain.gain.setTargetAtTime(drifting && racing ? 0.09 : 0, now, 0.05);
}

/** One short beep at a frequency, for a given length and volume. */
function beep(audio, freq, seconds, volume, when = 0, type = 'sine') {
  if (!audio.started || !audio.ctx) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

/** The 3-2-1 countdown: low beeps, then a high GO beep. */
export function playCountdownBeep(audio, step) {
  if (step < 3) beep(audio, 440, 0.16, 0.22, 0, 'square');
  else beep(audio, 880, 0.4, 0.28, 0, 'square');
}

/** A two-note chime when a lap is completed. */
export function playLapChime(audio) {
  beep(audio, 660, 0.14, 0.2);
  beep(audio, 990, 0.22, 0.2, 0.13);
}

/** A rising fanfare when the player crosses the finish line. */
export function playFinishFanfare(audio) {
  const notes = [523, 659, 784, 1047];
  notes.forEach((freq, i) => beep(audio, freq, 0.28, 0.22, i * 0.14, 'triangle'));
}

/** A soft thud when cars bump or the wall is scraped. */
export function playBump(audio) {
  beep(audio, 140, 0.12, 0.25, 0, 'triangle');
}

/** Mute or unmute everything. */
export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master && audio.ctx) {
    audio.master.gain.setTargetAtTime(muted ? 0 : 0.5, audio.ctx.currentTime, 0.05);
  }
}
