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

  public syncCssProperties(sample: WaveformSample): void {
    const root = document.documentElement.style;
    root.setProperty('--wf-bass', sample.bass.toFixed(3));
    root.setProperty('--wf-mid', sample.mid.toFixed(3));
    root.setProperty('--wf-treble', sample.treble.toFixed(3));
    root.setProperty('--wf-rms', sample.rms.toFixed(3));
    root.setProperty('--wf-beat', sample.beatPulse.toFixed(3));
    root.setProperty('--wf-onset', sample.onsetStrength.toFixed(3));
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
