/**
 * 100% Offline Realistic Referee Pea-Whistle Synthesizer (Web Audio API)
 * + Match Clock Formatting Helper.
 *
 * Uses dual high-intensity resonant carriers (~2850 Hz + ~3180 Hz) modulated by
 * a ~38 Hz pea-flutter LFO + bandpass-filtered air rush through a compressor
 * for an authentic, loud stadium referee whistle with zero network files.
 */

let sharedAudioCtx: AudioContext | null = null;
let sharedNoiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 1.2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  sharedNoiseBuffer = buffer;
  return buffer;
}

/**
 * Unlocks / resumes the Web Audio context on a user gesture so automatic
 * full-time whistles always sound reliably on mobile Safari/Chrome.
 */
export function unlockWhistleAudio(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // Ignore audio context restrictions
  }
}

function scheduleWhistleBlast(
  ctx: AudioContext,
  startTime: number,
  durationSec: number,
  intensity = 0.88,
): void {
  const stopTime = startTime + durationSec + 0.04;

  // Master compressor to make the whistle loud, crisp, and stadium-clear without harsh clipping
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-10, startTime);
  compressor.knee.setValueAtTime(12, startTime);
  compressor.ratio.setValueAtTime(8, startTime);
  compressor.attack.setValueAtTime(0.003, startTime);
  compressor.release.setValueAtTime(0.08, startTime);
  compressor.connect(ctx.destination);

  // Master envelope
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, startTime);
  masterGain.gain.exponentialRampToValueAtTime(intensity, startTime + 0.025);
  masterGain.gain.setValueAtTime(intensity, startTime + Math.max(0.05, durationSec - 0.04));
  masterGain.gain.exponentialRampToValueAtTime(0.0001, stopTime);
  masterGain.connect(compressor);

  // Dual high-piercing referee whistle carriers (authentic Fox 40 / metal pea harmonic pair)
  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(2780, startTime);
  osc1.frequency.linearRampToValueAtTime(2880, startTime + 0.04);
  osc1.frequency.setValueAtTime(2860, startTime + durationSec * 0.7);
  osc1.frequency.linearRampToValueAtTime(2740, stopTime);

  const osc2 = ctx.createOscillator();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(3140, startTime);
  osc2.frequency.linearRampToValueAtTime(3220, startTime + 0.04);
  osc2.frequency.linearRampToValueAtTime(3080, stopTime);

  // Pea-trill LFO (rapid ~38 Hz frequency & amplitude flutter characteristic of a referee pea)
  const trillLfo = ctx.createOscillator();
  trillLfo.type = 'sine';
  trillLfo.frequency.setValueAtTime(38, startTime);

  const fmDepth1 = ctx.createGain();
  fmDepth1.gain.setValueAtTime(120, startTime);
  const fmDepth2 = ctx.createGain();
  fmDepth2.gain.setValueAtTime(140, startTime);
  trillLfo.connect(fmDepth1);
  trillLfo.connect(fmDepth2);
  fmDepth1.connect(osc1.frequency);
  fmDepth2.connect(osc2.frequency);

  // Amplitude modulation for pea flutter
  const toneBus = ctx.createGain();
  toneBus.gain.setValueAtTime(0.75, startTime);
  const amDepth = ctx.createGain();
  amDepth.gain.setValueAtTime(0.24, startTime);
  trillLfo.connect(amDepth);
  amDepth.connect(toneBus.gain);

  const osc1Gain = ctx.createGain();
  osc1Gain.gain.setValueAtTime(0.72, startTime);
  const osc2Gain = ctx.createGain();
  osc2Gain.gain.setValueAtTime(0.32, startTime);

  osc1.connect(osc1Gain);
  osc2.connect(osc2Gain);
  osc1Gain.connect(toneBus);
  osc2Gain.connect(toneBus);
  toneBus.connect(masterGain);

  // Pressurized air rush (bandpass-filtered white noise)
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  noise.loop = true;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(3350, startTime);
  bandpass.Q.setValueAtTime(2.6, startTime);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.24, startTime);

  noise.connect(bandpass);
  bandpass.connect(noiseGain);
  noiseGain.connect(masterGain);

  osc1.start(startTime);
  osc2.start(startTime);
  trillLfo.start(startTime);
  noise.start(startTime);

  osc1.stop(stopTime + 0.02);
  osc2.stop(stopTime + 0.02);
  trillLfo.stop(stopTime + 0.02);
  noise.stop(stopTime + 0.02);
}

export function triggerHapticVibration(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Vibration unsupported or blocked
  }
}

/**
 * Plays a single loud, realistic offline referee whistle blast.
 */
export function playRefereeWhistle(durationSec = 0.52): void {
  triggerHapticVibration(130);
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const run = () => {
      scheduleWhistleBlast(ctx, ctx.currentTime + 0.01, durationSec, 0.9);
    };
    if (ctx.state === 'suspended') {
      void ctx.resume().then(run).catch(() => {});
    } else {
      run();
    }
  } catch {
    // Graceful no-op in headless/restricted environments
  }
}

/**
 * Plays the iconic full-time TRIPLE referee whistle (short - short - long)
 * and vibrates the device simultaneously.
 */
export function playFullTimeTripleWhistle(): void {
  triggerHapticVibration([300, 140, 300, 140, 750]);
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const run = () => {
      const t0 = ctx.currentTime + 0.02;
      scheduleWhistleBlast(ctx, t0, 0.27, 0.92);
      scheduleWhistleBlast(ctx, t0 + 0.43, 0.27, 0.92);
      scheduleWhistleBlast(ctx, t0 + 0.88, 0.85, 0.95);
    };
    if (ctx.state === 'suspended') {
      void ctx.resume().then(run).catch(() => {});
    } else {
      run();
    }
  } catch {
    // Graceful no-op in headless/restricted environments
  }
}

/**
 * Pure MM:SS formatter for match timer display.
 */
export function formatMatchClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
