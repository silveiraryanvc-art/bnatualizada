/**
 * 100% Offline Loud Referee Pea-Whistle Synthesizer
 * (PCM WAV Blob + HTMLAudioElement primary path for mobile Safari/Chrome +
 *  Web Audio API fallback) & Match Clock Formatting Helper.
 *
 * Uses dual piercing Fox-40 resonant carriers (~2780 Hz + ~3160 Hz) modulated
 * by a ~38 Hz pea-flutter trill + pressurized air rush, soft-clipped and
 * peak-normalized to -0.15 dBFS so it sounds LOUD and unmistakable on phone
 * speakers — including when iOS's silent switch is engaged via playback
 * audioSession + HTMLAudioElement.
 */

const SAMPLE_RATE = 44100;

let sharedAudioCtx: AudioContext | null = null;
let sharedNoiseBuffer: AudioBuffer | null = null;

let singleWhistleUrl: string | null = null;
let tripleWhistleUrl: string | null = null;
let singleAudioEl: HTMLAudioElement | null = null;
let tripleAudioEl: HTMLAudioElement | null = null;
let isTriplePrimed = false;
let isAudioSessionConfigured = false;

/**
 * Deterministic PRNG so WAV generation is fast and repeatable with zero flicker.
 */
function createNoiseRng(seed = 4219): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 4294967296) * 2 - 1;
  };
}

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

function configureMobilePlaybackSession(): void {
  if (isAudioSessionConfigured || typeof navigator === 'undefined') return;
  try {
    const nav = navigator as Navigator & {
      audioSession?: { type: string };
    };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
    isAudioSessionConfigured = true;
  } catch {
    // audioSession unsupported on this browser
  }
}

/**
 * Encodes a Float32 mono sample buffer [-1, 1] into a 16-bit PCM WAV Blob URL.
 */
function encodeFloat32ToWavUrl(samples: Float32Array, sampleRate: number): string | null {
  if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return null;
  }

  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

/**
 * Renders an authentic, piercing stadium referee whistle blast into `target`.
 */
function renderWhistleBlast(
  target: Float32Array,
  startSec: number,
  durationSec: number,
  intensity: number,
  rng: () => number,
): void {
  const startIdx = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const length = Math.floor((durationSec + 0.05) * SAMPLE_RATE);
  const endIdx = Math.min(target.length, startIdx + length);

  let phase1 = 0;
  let phase2 = 0;
  let phase3 = 0;
  let lfoPhase = 0;

  // Simple resonant bandpass state (biquad-style difference filter around 3.25 kHz)
  const w0 = (2 * Math.PI * 3250) / SAMPLE_RATE;
  const alpha = Math.sin(w0) / (2 * 2.4);
  const cosW0 = Math.cos(w0);
  const a0 = 1 + alpha;
  const b0 = alpha / a0;
  const b2 = -alpha / a0;
  const a1 = (-2 * cosW0) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;

  const twoPiOverSr = (2 * Math.PI) / SAMPLE_RATE;
  const attackSec = 0.018;
  const releaseSec = 0.045;
  const totalSec = durationSec + 0.05;

  for (let idx = startIdx; idx < endIdx; idx++) {
    const t = (idx - startIdx) / SAMPLE_RATE;
    const norm = Math.min(1, t / totalSec);

    // Punchy envelope for immediate stadium bite
    let env = 1;
    if (t < attackSec) {
      env = Math.pow(t / attackSec, 0.7);
    } else if (t > durationSec) {
      env = Math.max(0, 1 - (t - durationSec) / releaseSec);
      env = env * env;
    }

    // Authentic pea-flutter LFO (~38–42 Hz)
    const lfoFreq = 39 + Math.sin(2 * Math.PI * 3.1 * t) * 2.5;
    lfoPhase += lfoFreq * twoPiOverSr;
    const lfo = Math.sin(lfoPhase);

    // Subtle pitch rise on breath attack, gentle drop on release
    const attackSweep = t < 0.045 ? (t / 0.045) * 95 : 95;
    const releaseDrop = norm > 0.78 ? ((norm - 0.78) / 0.22) * 110 : 0;
    const f1 = 2780 + attackSweep - releaseDrop + lfo * 115;
    const f2 = 3150 + attackSweep * 0.9 - releaseDrop + lfo * 135;
    const f3 = 5560 + attackSweep * 1.4 - releaseDrop + lfo * 180; // Crisp metallic sheen

    phase1 += f1 * twoPiOverSr;
    phase2 += f2 * twoPiOverSr;
    phase3 += f3 * twoPiOverSr;

    // Harmonic pair with strong fundamental + triangle-like punch + crisp upper harmonic
    const osc1 = Math.sin(phase1);
    const osc2 = Math.sin(phase2) + 0.14 * Math.sin(3 * phase2);
    const osc3 = Math.sin(phase3);
    const amFlutter = 0.78 + 0.22 * lfo;
    const tone = (0.72 * osc1 + 0.42 * osc2 + 0.11 * osc3) * amFlutter;

    // Filtered breath/air rush
    const white = rng();
    const filteredNoise = b0 * white + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = white;
    y2 = y1;
    y1 = filteredNoise;

    const raw = (tone + filteredNoise * 0.34) * env * intensity;
    // Soft saturation drive gives extra perceived loudness on tiny phone speakers
    target[idx] += Math.tanh(raw * 1.55);
  }
}

function normalizeBuffer(samples: Float32Array, peakTarget = 0.985): void {
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs < 1e-5) return;
  const gain = peakTarget / maxAbs;
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.max(-1, Math.min(1, samples[i] * gain));
  }
}

function ensureSingleAudioEl(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!singleWhistleUrl) {
    const samples = new Float32Array(Math.floor(0.68 * SAMPLE_RATE));
    renderWhistleBlast(samples, 0.01, 0.58, 1.0, createNoiseRng(4219));
    normalizeBuffer(samples, 0.985);
    singleWhistleUrl = encodeFloat32ToWavUrl(samples, SAMPLE_RATE);
  }
  if (!singleWhistleUrl) return null;
  if (!singleAudioEl) {
    singleAudioEl = new Audio(singleWhistleUrl);
    singleAudioEl.preload = 'auto';
    singleAudioEl.volume = 1;
    singleAudioEl.setAttribute('playsinline', 'true');
  }
  return singleAudioEl;
}

function ensureTripleAudioEl(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!tripleWhistleUrl) {
    const samples = new Float32Array(Math.floor(1.92 * SAMPLE_RATE));
    const rng = createNoiseRng(8831);
    renderWhistleBlast(samples, 0.02, 0.27, 0.96, rng);
    renderWhistleBlast(samples, 0.44, 0.27, 0.96, rng);
    renderWhistleBlast(samples, 0.88, 0.90, 1.0, rng);
    normalizeBuffer(samples, 0.985);
    tripleWhistleUrl = encodeFloat32ToWavUrl(samples, SAMPLE_RATE);
  }
  if (!tripleWhistleUrl) return null;
  if (!tripleAudioEl) {
    tripleAudioEl = new Audio(tripleWhistleUrl);
    tripleAudioEl.preload = 'auto';
    tripleAudioEl.volume = 1;
    tripleAudioEl.setAttribute('playsinline', 'true');
  }
  return tripleAudioEl;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 1.2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const rng = createNoiseRng(1337);
  for (let i = 0; i < length; i++) {
    data[i] = rng();
  }
  sharedNoiseBuffer = buffer;
  return buffer;
}

function scheduleWebAudioBlast(
  ctx: AudioContext,
  startTime: number,
  durationSec: number,
  intensity = 1.0,
): void {
  const stopTime = startTime + durationSec + 0.05;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-14, startTime);
  compressor.knee.setValueAtTime(6, startTime);
  compressor.ratio.setValueAtTime(12, startTime);
  compressor.attack.setValueAtTime(0.002, startTime);
  compressor.release.setValueAtTime(0.06, startTime);

  const outputBoost = ctx.createGain();
  outputBoost.gain.setValueAtTime(1.4, startTime);
  compressor.connect(outputBoost);
  outputBoost.connect(ctx.destination);

  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, startTime);
  masterGain.gain.exponentialRampToValueAtTime(intensity, startTime + 0.018);
  masterGain.gain.setValueAtTime(intensity, startTime + Math.max(0.05, durationSec - 0.03));
  masterGain.gain.exponentialRampToValueAtTime(0.0001, stopTime);
  masterGain.connect(compressor);

  const osc1 = ctx.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(2780, startTime);
  osc1.frequency.linearRampToValueAtTime(2880, startTime + 0.04);
  osc1.frequency.setValueAtTime(2860, startTime + durationSec * 0.72);
  osc1.frequency.linearRampToValueAtTime(2740, stopTime);

  const osc2 = ctx.createOscillator();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(3150, startTime);
  osc2.frequency.linearRampToValueAtTime(3240, startTime + 0.04);
  osc2.frequency.linearRampToValueAtTime(3090, stopTime);

  const trillLfo = ctx.createOscillator();
  trillLfo.type = 'sine';
  trillLfo.frequency.setValueAtTime(39, startTime);

  const fmDepth1 = ctx.createGain();
  fmDepth1.gain.setValueAtTime(120, startTime);
  const fmDepth2 = ctx.createGain();
  fmDepth2.gain.setValueAtTime(140, startTime);
  trillLfo.connect(fmDepth1);
  trillLfo.connect(fmDepth2);
  fmDepth1.connect(osc1.frequency);
  fmDepth2.connect(osc2.frequency);

  const toneBus = ctx.createGain();
  toneBus.gain.setValueAtTime(0.82, startTime);
  const amDepth = ctx.createGain();
  amDepth.gain.setValueAtTime(0.24, startTime);
  trillLfo.connect(amDepth);
  amDepth.connect(toneBus.gain);

  const osc1Gain = ctx.createGain();
  osc1Gain.gain.setValueAtTime(0.76, startTime);
  const osc2Gain = ctx.createGain();
  osc2Gain.gain.setValueAtTime(0.38, startTime);

  osc1.connect(osc1Gain);
  osc2.connect(osc2Gain);
  osc1Gain.connect(toneBus);
  osc2Gain.connect(toneBus);
  toneBus.connect(masterGain);

  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  noise.loop = true;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(3250, startTime);
  bandpass.Q.setValueAtTime(2.4, startTime);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.28, startTime);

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

function playWebAudioSingleFallback(durationSec = 0.56): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    scheduleWebAudioBlast(ctx, ctx.currentTime + 0.01, durationSec, 1.0);
  } catch {
    // Graceful no-op in restricted environments
  }
}

function playWebAudioTripleFallback(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const t0 = ctx.currentTime + 0.02;
    scheduleWebAudioBlast(ctx, t0, 0.27, 1.0);
    scheduleWebAudioBlast(ctx, t0 + 0.43, 0.27, 1.0);
    scheduleWebAudioBlast(ctx, t0 + 0.88, 0.88, 1.0);
  } catch {
    // Graceful no-op in restricted environments
  }
}

/**
 * Unlocks both HTMLAudioElement playback (including priming the automatic
 * full-time triple whistle) and Web Audio API on a user gesture so whistles
 * play loud and reliably on iOS Safari & Android Chrome.
 */
export function unlockWhistleAudio(): void {
  configureMobilePlaybackSession();

  // Warm the single whistle element so subsequent taps respond instantaneously
  try {
    ensureSingleAudioEl();
  } catch {
    // Ignore
  }

  // Prime the triple whistle element once silently inside a user gesture
  // so automatic end-of-match playback is allowed on mobile Safari/Chrome.
  try {
    const tripleEl = ensureTripleAudioEl();
    if (tripleEl && !isTriplePrimed) {
      isTriplePrimed = true;
      tripleEl.muted = true;
      tripleEl.volume = 0;
      const primePromise = tripleEl.play();
      if (primePromise && typeof primePromise.then === 'function') {
        primePromise
          .then(() => {
            tripleEl.pause();
            tripleEl.currentTime = 0;
            tripleEl.muted = false;
            tripleEl.volume = 1;
          })
          .catch(() => {
            isTriplePrimed = false;
            tripleEl.muted = false;
            tripleEl.volume = 1;
          });
      } else {
        tripleEl.pause();
        tripleEl.currentTime = 0;
        tripleEl.muted = false;
        tripleEl.volume = 1;
      }
    }
  } catch {
    isTriplePrimed = false;
  }

  // Also unlock Web Audio API synchronously as fallback
  try {
    const ctx = getAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = silent;
      src.connect(ctx.destination);
      src.start(0);
    }
  } catch {
    // Ignore audio context restrictions
  }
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
 * Plays a single LOUD, piercing stadium referee whistle blast.
 * Uses a peak-normalized PCM WAV HTMLAudioElement synchronously inside the
 * user gesture for rock-solid mobile Safari/Chrome loudness, with Web Audio
 * API fallback.
 */
export function playRefereeWhistle(durationSec = 0.56): void {
  configureMobilePlaybackSession();
  triggerHapticVibration(160);

  try {
    const el = ensureSingleAudioEl();
    if (el) {
      el.muted = false;
      el.volume = 1;
      try {
        el.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata loads
      }
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          playWebAudioSingleFallback(durationSec);
        });
      }
      return;
    }
  } catch {
    // Fall through to Web Audio fallback
  }

  playWebAudioSingleFallback(durationSec);
}

/**
 * Plays the iconic full-time TRIPLE referee whistle (short - short - long)
 * loudly on mobile & desktop and vibrates the device simultaneously.
 */
export function playFullTimeTripleWhistle(): void {
  configureMobilePlaybackSession();
  triggerHapticVibration([300, 140, 300, 140, 750]);

  try {
    const el = ensureTripleAudioEl();
    if (el) {
      el.muted = false;
      el.volume = 1;
      try {
        el.currentTime = 0;
      } catch {
        // Ignore seek errors
      }
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          playWebAudioTripleFallback();
        });
      }
      return;
    }
  } catch {
    // Fall through to Web Audio fallback
  }

  playWebAudioTripleFallback();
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
