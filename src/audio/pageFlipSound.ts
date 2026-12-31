/**
 * Procedural Web Audio page-flip synthesizer (zero external audio files).
 * Emulates crisp cotton paper brushing through air and a soft hardcover thud.
 */

import {CUSTOM_ASSETS} from '../config/assets.ts';

export type PageFlipKind = 'open' | 'forward' | 'back' | 'close';

let sharedCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let lastFlipAt = 0;
let customFlipAudio: HTMLAudioElement | null = null;

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtor) return null;

  if (!sharedCtx) {
    try {
      sharedCtx = new AudioCtor();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const duration = 0.65;
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Pink-ish weighted noise for natural paper fiber texture
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = (b0 + b1 + b2 + white * 0.34) * 0.65;
  }
  noiseBuffer = buffer;
  return buffer;
}

export function unlockPageFlipAudio(): void {
  ensureContext();
}

export function playPageFlipSound(kind: PageFlipKind = 'forward'): void {
  const nowMs = performance.now();
  if (nowMs - lastFlipAt < 95) return;
  lastFlipAt = nowMs;

  if (CUSTOM_ASSETS.audio.pageFlip) {
    try {
      if (!customFlipAudio) {
        customFlipAudio = new Audio(CUSTOM_ASSETS.audio.pageFlip);
        customFlipAudio.volume = 0.72;
      }
      customFlipAudio.currentTime = 0;
      const playPromise = customFlipAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
      return;
    } catch {
      // Fall through to procedural paper flip sound
    }
  }

  const ctx = ensureContext();
  if (!ctx || ctx.state !== 'running') return;

  const t0 = ctx.currentTime;
  const isCover = kind === 'open' || kind === 'close';
  const duration = isCover ? 0.48 : 0.34;
  const peakGain = isCover ? 0.2 : 0.145;

  // 1. Primary air-brush / cotton sheet swish
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  const startFreq = kind === 'forward' ? 920 : kind === 'back' ? 1280 : kind === 'open' ? 760 : 640;
  const endFreq = kind === 'forward' ? 2150 : kind === 'back' ? 880 : kind === 'open' ? 1650 : 420;
  bandpass.frequency.setValueAtTime(startFreq, t0);
  bandpass.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration * 0.85);
  bandpass.Q.setValueAtTime(isCover ? 1.15 : 1.55, t0);

  const highshelf = ctx.createBiquadFilter();
  highshelf.type = 'highshelf';
  highshelf.frequency.setValueAtTime(3400, t0);
  highshelf.gain.setValueAtTime(-3.5, t0);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(peakGain, t0 + duration * 0.22);
  gain.gain.exponentialRampToValueAtTime(peakGain * 0.48, t0 + duration * 0.62);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  src.connect(bandpass);
  bandpass.connect(highshelf);
  highshelf.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0, Math.random() * 0.12, duration + 0.04);

  // 2. Crisp paper edge settle snap near end of flip
  const snapStart = t0 + duration * (isCover ? 0.68 : 0.72);
  const snapSrc = ctx.createBufferSource();
  snapSrc.buffer = getNoiseBuffer(ctx);

  const snapFilter = ctx.createBiquadFilter();
  snapFilter.type = 'bandpass';
  snapFilter.frequency.setValueAtTime(isCover ? 520 : 1850, snapStart);
  snapFilter.Q.setValueAtTime(isCover ? 0.9 : 2.1, snapStart);

  const snapGain = ctx.createGain();
  snapGain.gain.setValueAtTime(0.0001, snapStart);
  snapGain.gain.linearRampToValueAtTime(isCover ? 0.13 : 0.045, snapStart + 0.014);
  snapGain.gain.exponentialRampToValueAtTime(0.0001, snapStart + (isCover ? 0.12 : 0.065));

  snapSrc.connect(snapFilter);
  snapFilter.connect(snapGain);
  snapGain.connect(ctx.destination);
  snapSrc.start(snapStart, Math.random() * 0.2, 0.14);

  // 3. Soft low muffled cover settle thud on hardcover open / close
  if (isCover) {
    const thudStart = kind === 'close' ? t0 + 0.28 : t0 + 0.03;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kind === 'close' ? 115 : 92, thudStart);
    osc.frequency.exponentialRampToValueAtTime(48, thudStart + 0.11);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.0001, thudStart);
    oscGain.gain.linearRampToValueAtTime(kind === 'close' ? 0.11 : 0.055, thudStart + 0.012);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, thudStart + 0.125);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(thudStart);
    osc.stop(thudStart + 0.14);
  }
}
