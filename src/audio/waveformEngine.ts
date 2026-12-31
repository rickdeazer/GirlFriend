export interface WaveformJSON {
  version?: string;
  info: {
    filename: string;
    duration: number;
    sampleRate: number;
    channels: number;
    peakCount: number;
    peakTimeStep: number;
    peakScale: number;
    frequencyWindow: number;
    frequencyHop: number;
    rhythmWindow: number;
    rhythmHop: number;
  };
  peaks: {
    t0: number;
    dt: number;
    scale: number;
    merged: {
      min: number[];
      max: number[];
      rms: number[];
    };
    left?: {
      min: number[];
      max: number[];
      rms: number[];
    };
    right?: {
      min: number[];
      max: number[];
      rms: number[];
    };
  };
  frequency: {
    t0: number;
    dt: number;
    scale: number;
    bass: number[];
    mid: number[];
    treble: number[];
  };
  rhythm: {
    t0: number;
    dt: number;
    scale: number;
    onset: number[];
    estimatedBPM: number;
    beatInterval: number;
    beatGrid: number[];
    onsetTimes: number[];
  };
}

export type SongSection = 'intro' | 'verse' | 'chorus' | 'bridge' | 'climax' | 'outro';

export interface WaveformSample {
  time: number;
  currentTime: number;
  duration: number;
  progress: number;
  amplitude: number;
  minPeak: number;
  maxPeak: number;
  rms: number;
  bass: number;
  mid: number;
  mids: number;
  treble: number;
  peak: number;
  onset: number;
  onsetStrength: number;
  beatPhase: number;
  beatPulse: number;
  onsetFlash: number;
  beatIndex: number;
  bpm: number;
  isPlaying: boolean;
  section: SongSection;
}

const WAVEFORM_ASSET_URL = '/assets/aistudio/Paste_November_16__2026_-_2_14PM_9dcc7446';

function sampleArray(
  arr: number[],
  time: number,
  t0: number,
  dt: number,
  scale: number,
  preserveSign = false,
): number {
  if (!arr.length || dt <= 0) return 0;
  const exactIdx = (time - t0) / dt;
  const i0 = Math.max(0, Math.min(arr.length - 1, Math.floor(exactIdx)));
  const i1 = Math.max(0, Math.min(arr.length - 1, i0 + 1));
  const frac = Math.max(0, Math.min(1, exactIdx - i0));
  const raw0 = preserveSign ? arr[i0] : Math.abs(arr[i0]);
  const raw1 = preserveSign ? arr[i1] : Math.abs(arr[i1]);
  const v0 = raw0 / scale;
  const v1 = raw1 / scale;
  return v0 + (v1 - v0) * frac;
}

function binarySearchBracketing(
  sorted: number[],
  target: number,
): {index: number; delta: number; phase: number} {
  if (!sorted.length) return {index: 0, delta: 99, phase: 0};
  let lo = 0;
  let hi = sorted.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  const prevIdx = Math.max(0, lo - 1);
  const nextIdx = lo;
  const dPrev = Math.abs(target - sorted[prevIdx]);
  const dNext = Math.abs(sorted[nextIdx] - target);
  const nearestIdx = dPrev < dNext ? prevIdx : nextIdx;
  const minDelta = Math.min(dPrev, dNext);

  let phase = 0;
  if (target <= sorted[0]) {
    phase = Math.max(0, target / Math.max(0.05, sorted[0]));
  } else if (nextIdx > prevIdx && sorted[nextIdx] > sorted[prevIdx]) {
    phase = Math.max(0, Math.min(1, (target - sorted[prevIdx]) / (sorted[nextIdx] - sorted[prevIdx])));
  }

  return {index: nearestIdx, delta: minDelta, phase};
}

function classifySection(t: number): SongSection {
  if (t < 16.3) return 'intro';
  if (t < 32.6) return 'verse';
  if (t < 114.0) return 'chorus';
  if (t < 130.3) return 'bridge';
  if (t < 179.2) return 'climax';
  return 'outro';
}

export class WaveformEngine {
  public data: WaveformJSON | null = null;
  private smoothed: WaveformSample = {
    time: 0,
    currentTime: 0,
    duration: 196.258,
    progress: 0,
    amplitude: 0,
    minPeak: 0,
    maxPeak: 0,
    rms: 0,
    bass: 0,
    mid: 0,
    mids: 0,
    treble: 0,
    peak: 0,
    onset: 0,
    onsetStrength: 0,
    beatPhase: 0,
    beatPulse: 0,
    onsetFlash: 0,
    beatIndex: 0,
    bpm: 98.68,
    isPlaying: false,
    section: 'intro',
  };

  public async load(): Promise<WaveformJSON> {
    if (this.data) return this.data;
    const res = await fetch(WAVEFORM_ASSET_URL);
    if (!res.ok) throw new Error(`Unable to load waveform JSON: HTTP ${res.status}`);
    const json = (await res.json()) as WaveformJSON;
    this.data = json;
    return json;
  }

  public sampleAt(rawTime: number, isPlaying: boolean): WaveformSample {
    const d = this.data;
    if (!d) return this.smoothed;

    const duration = d.info.duration || 196.258;
    const t = Math.max(0, Math.min(duration, rawTime % duration));

    const rawBass = sampleArray(d.frequency.bass, t, d.frequency.t0, d.frequency.dt, d.frequency.scale);
    const rawMid = sampleArray(d.frequency.mid, t, d.frequency.t0, d.frequency.dt, d.frequency.scale);
    const rawTreble = sampleArray(
      d.frequency.treble,
      t,
      d.frequency.t0,
      d.frequency.dt,
      d.frequency.scale,
    );

    const calBass = Math.min(1, Math.pow(rawBass * 1.85, 0.85));
    const calMid = Math.min(1, Math.pow(rawMid * 8.5, 0.72));
    const calTreble = Math.min(1, Math.pow(rawTreble * 32.0, 0.68));

    const minPeak = sampleArray(d.peaks.merged.min, t, d.peaks.t0, d.peaks.dt, d.peaks.scale, true);
    const maxPeak = sampleArray(d.peaks.merged.max, t, d.peaks.t0, d.peaks.dt, d.peaks.scale, true);
    const rawRms = sampleArray(d.peaks.merged.rms, t, d.peaks.t0, d.peaks.dt, d.peaks.scale);
    const calRms = Math.min(1, rawRms * 1.85);
    const calAmp = Math.min(1, ((Math.abs(minPeak) + Math.abs(maxPeak)) * 0.5) * 1.25);

    const rawOnset = sampleArray(d.rhythm.onset, t, d.rhythm.t0, d.rhythm.dt, d.rhythm.scale);
    const beatGrid = d.rhythm?.beatGrid || [];
    const onsetTimes = d.rhythm?.onsetTimes || [];

    const nearestBeat = binarySearchBracketing(beatGrid, t);
    const beatPulse = Math.exp(-Math.pow(nearestBeat.delta / 0.085, 2));

    const nearestOnset = binarySearchBracketing(onsetTimes, t);
    const onsetFlash = Math.exp(-Math.pow(nearestOnset.delta / 0.075, 2));
    const onsetStrength = Math.min(1, Math.max(onsetFlash * 0.85, Math.pow(rawOnset * 2.2, 0.8)));

    // Strictly reflect real playback: settle cleanly to 0 energy if paused or stalled/hung
    const activity = isPlaying ? 1 : 0;
    const smooth = isPlaying ? 0.24 : 0.14;

    const s = this.smoothed;
    s.time = t;
    s.currentTime = t;
    s.duration = duration;
    s.progress = duration > 0 ? t / duration : 0;
    s.minPeak = minPeak * activity;
    s.maxPeak = maxPeak * activity;
    s.rms += (calRms * activity - s.rms) * smooth;
    s.amplitude += (calAmp * activity - s.amplitude) * smooth;
    s.peak += (Math.abs(maxPeak) * activity - s.peak) * smooth;
    s.bass += (calBass * activity - s.bass) * smooth;
    s.mid += (calMid * activity - s.mid) * smooth;
    s.mids = s.mid;
    s.treble += (calTreble * activity - s.treble) * smooth;
    s.onset += (rawOnset * activity - s.onset) * smooth;
    s.onsetStrength += (onsetStrength * activity - s.onsetStrength) * 0.28;
    s.beatPhase = nearestBeat.phase;
    s.beatPulse += (beatPulse * activity - s.beatPulse) * 0.32;
    s.onsetFlash += (onsetFlash * activity - s.onsetFlash) * 0.32;
    s.beatIndex = nearestBeat.index;
    s.bpm = d.rhythm?.estimatedBPM || 98.68;
    s.isPlaying = isPlaying;
    s.section = classifySection(t);

    return s;
  }

  public getSnapshot(): WaveformSample {
    return this.smoothed;
  }

  private lastBeatIndex = -1;
  private lastOnsetHigh = false;
  private discoHue = 216;
  private targetHue = 216;
  private kickX = 0;
  private kickY = 0;
  private kickSkew = 0;
  private spotAngle = 0;
  private spotJumpX = 0;
  private spotJumpY = 0;
  private discAngle = 0;
  private lastSyncTime = 0;

  public syncCssProperties(sample: WaveformSample): void {
    const now = performance.now();
    const dt = this.lastSyncTime > 0 ? Math.min(0.05, Math.max(0.001, (now - this.lastSyncTime) / 1000)) : 0.016;
    this.lastSyncTime = now;

    const root = document.documentElement.style;
    const playing = sample.isPlaying;

    // Section base palette angles (luxury cobalt -> rose -> champagne -> teal -> electric crimson)
    const sectionPalette: Record<SongSection, number[]> = {
      intro: [215, 228, 338, 198],
      verse: [222, 342, 265, 38],
      chorus: [345, 218, 36, 178, 316],
      bridge: [182, 248, 332, 42],
      climax: [348, 38, 220, 312, 168],
      outro: [218, 340, 44],
    };

    // Organic beat-indexed shifts so movement & color NEVER repeat identically
    if (playing && sample.beatIndex !== this.lastBeatIndex) {
      this.lastBeatIndex = sample.beatIndex;
      const palette = sectionPalette[sample.section] || sectionPalette.chorus;
      this.targetHue = palette[Math.abs(sample.beatIndex * 3 + Math.floor(sample.time * 0.7)) % palette.length];
      // Alternating physical speaker-groove impulse
      const angle = sample.beatIndex * 2.39996 + sample.time * 0.5;
      const kickAmp = 0.55 + sample.bass * 0.9;
      this.kickX = Math.cos(angle) * kickAmp * 5.2;
      this.kickY = -Math.abs(Math.sin(angle * 0.7)) * kickAmp * 3.8;
      this.kickSkew = Math.sin(angle * 1.7) * (0.4 + sample.onsetStrength * 1.25);
    }

    // Sharp transient onset spotlight snap
    const onsetNow = playing && sample.onsetFlash > 0.62;
    if (onsetNow && !this.lastOnsetHigh) {
      this.spotJumpX = (Math.sin(sample.time * 7.3) * 0.5) * 34;
      this.spotJumpY = (Math.cos(sample.time * 5.1) * 0.5) * 26;
      const palette = sectionPalette[sample.section] || sectionPalette.chorus;
      this.targetHue = palette[(this.lastBeatIndex + 1 + Math.floor(sample.treble * 4)) % palette.length];
    }
    this.lastOnsetHigh = onsetNow;

    // Frame-rate independent smooth damping & decay
    const decay = Math.exp(-7.2 * dt);
    this.discoHue += (this.targetHue - this.discoHue) * (playing ? 1 - Math.exp(-5.0 * dt) : 1 - Math.exp(-1.5 * dt));
    this.kickX *= decay;
    this.kickY *= decay;
    this.kickSkew *= decay;
    this.spotJumpX *= Math.exp(-3.2 * dt);
    this.spotJumpY *= Math.exp(-3.2 * dt);

    if (playing) {
      this.spotAngle += dt * (0.52 + sample.rms * 1.15 + sample.mid * 0.65);
      this.discAngle = (this.discAngle + dt * (58 + sample.rms * 110 + sample.beatPulse * 95)) % 360;
    }

    const energy = playing ? Math.min(1, sample.bass * 0.55 + sample.onsetFlash * 0.45) : 0;
    const kickScale = 1 + (sample.bass * sample.bass * 0.038 + sample.beatPulse * 0.026) * (playing ? 1 : 0);
    const fontWght = Math.round(420 + (sample.bass * 260 + sample.beatPulse * 140) * (playing ? 1 : 0));
    const fontSoft = Math.round(35 + sample.mid * 65 * (playing ? 1 : 0));
    const fontTrack = (0.01 + sample.onsetFlash * 0.065 * (playing ? 1 : 0)).toFixed(4);

    // 5 distinct virtual EQ bar bands for the upgraded vinyl audio button
    const eq1 = playing ? Math.min(1, sample.bass * 1.05 + sample.beatPulse * 0.25) : 0;
    const eq2 = playing ? Math.min(1, sample.bass * 0.58 + sample.mid * 0.55 + sample.onsetFlash * 0.22) : 0;
    const eq3 = playing ? Math.min(1, sample.mid * 1.12 + sample.rms * 0.28) : 0;
    const eq4 = playing ? Math.min(1, sample.mid * 0.52 + sample.treble * 0.68 + sample.onsetStrength * 0.18) : 0;
    const eq5 = playing ? Math.min(1, sample.treble * 1.18 + sample.onsetFlash * 0.28) : 0;

    // Two drifting concert spotlight coordinates (percentage of viewport)
    const spotAX = 50 + Math.sin(this.spotAngle * 0.87) * 34 + this.spotJumpX;
    const spotAY = 32 + Math.cos(this.spotAngle * 0.63) * 22 + this.spotJumpY;
    const spotBX = 50 + Math.cos(this.spotAngle * 0.71 + 1.8) * 38 - this.spotJumpX * 0.7;
    const spotBY = 66 + Math.sin(this.spotAngle * 0.94 + 0.9) * 24 - this.spotJumpY * 0.6;

    root.setProperty('--wf-bass', sample.bass.toFixed(3));
    root.setProperty('--wf-mid', sample.mid.toFixed(3));
    root.setProperty('--wf-treble', sample.treble.toFixed(3));
    root.setProperty('--wf-rms', sample.rms.toFixed(3));
    root.setProperty('--wf-beat', sample.beatPulse.toFixed(3));
    root.setProperty('--wf-onset', sample.onsetStrength.toFixed(3));
    root.setProperty('--wf-onset-flash', sample.onsetFlash.toFixed(3));
    root.setProperty('--wf-energy', energy.toFixed(3));
    root.setProperty('--wf-playing', playing ? '1' : '0');

    root.setProperty('--wf-hue', Math.round(this.discoHue).toString());
    root.setProperty('--wf-hue-alt', Math.round((this.discoHue + 148) % 360).toString());
    root.setProperty('--wf-kick-scale', kickScale.toFixed(4));
    root.setProperty('--wf-kick-x', `${this.kickX.toFixed(2)}px`);
    root.setProperty('--wf-kick-y', `${this.kickY.toFixed(2)}px`);
    root.setProperty('--wf-skew', `${this.kickSkew.toFixed(2)}deg`);
    root.setProperty('--wf-disc-deg', `${this.discAngle.toFixed(1)}deg`);

    root.setProperty('--wf-font-wght', String(fontWght));
    root.setProperty('--wf-font-soft', String(fontSoft));
    root.setProperty('--wf-font-track', `${fontTrack}em`);

    root.setProperty('--wf-eq-1', eq1.toFixed(3));
    root.setProperty('--wf-eq-2', eq2.toFixed(3));
    root.setProperty('--wf-eq-3', eq3.toFixed(3));
    root.setProperty('--wf-eq-4', eq4.toFixed(3));
    root.setProperty('--wf-eq-5', eq5.toFixed(3));

    root.setProperty('--wf-spot-a-x', `${Math.max(8, Math.min(92, spotAX)).toFixed(1)}%`);
    root.setProperty('--wf-spot-a-y', `${Math.max(8, Math.min(92, spotAY)).toFixed(1)}%`);
    root.setProperty('--wf-spot-b-x', `${Math.max(8, Math.min(92, spotBX)).toFixed(1)}%`);
    root.setProperty('--wf-spot-b-y', `${Math.max(8, Math.min(92, spotBY)).toFixed(1)}%`);
  }
}

export function computeDanceTransform(sample: WaveformSample, phaseOffset = 0): {
  liftY: number;
  tiltDeg: number;
  pulseScale: number;
  glowStrength: number;
} {
  if (!sample.isPlaying && sample.bass < 0.01 && sample.mid < 0.01) {
    return {liftY: 0, tiltDeg: 0, pulseScale: 1, glowStrength: 0};
  }
  const wave = Math.sin(sample.beatPhase * Math.PI * 2 + phaseOffset);
  return {
    liftY: wave * (sample.mid * 7.5 + sample.bass * 3.0),
    tiltDeg: wave * (sample.treble * 2.1 + sample.mid * 0.6),
    pulseScale: 1 + sample.beatPulse * 0.025 + sample.bass * 0.016,
    glowStrength: sample.rms * 0.5 + sample.onsetStrength * 0.25,
  };
}
