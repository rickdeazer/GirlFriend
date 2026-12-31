import {AUDIO_CONFIG} from '../config/media.ts';
import type {WaveformEngine, WaveformSample} from './waveformEngine.ts';

export interface MusicControllerState {
  currentTime: number;
  duration: number;
  progress: number;
  amplitude: number;
  bass: number;
  mids: number;
  treble: number;
  onsetStrength: number;
  beatPhase: number;
  bpm: number;
  isPlaying: boolean;
  isBuffering: boolean;
  volume: number;
  hasAudioFile: boolean;
}

export type AudioStatusListener = (state: {
  isPlaying: boolean;
  isBuffering: boolean;
  hasAudioFile: boolean;
  volume: number;
}) => void;

/**
 * Pure Real-Audio Song Controller locked strictly to HTMLAudioElement playback.
 * Handles spaces/encoding cleanly and never crashes on load/decode errors.
 */
export class HarmonicAudioEngine {
  private audioEl: HTMLAudioElement | null = null;
  private hasAudioFile = false;
  private wantPlay = false;
  private isBuffering = false;
  private volume = AUDIO_CONFIG.defaultVolume;
  private duckFactor = 1;
  private probeDone = false;
  private lastKnownTime = 0;

  private listeners = new Set<AudioStatusListener>();

  constructor(private readonly waveform: WaveformEngine) {
    void this.probeConfiguredTrack();
  }

  private async probeConfiguredTrack(): Promise<void> {
    if (this.probeDone) return;
    this.probeDone = true;

    const candidates = Array.from(
      new Set([AUDIO_CONFIG.trackUrl, ...(AUDIO_CONFIG.fallbackUrls || [])].filter(Boolean)),
    );

    for (const rawUrl of candidates) {
      const encodedUrl = rawUrl.startsWith('blob:') ? rawUrl : encodeURI(rawUrl);
      try {
        const res = await fetch(encodedUrl, {method: 'HEAD'});
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        const contentLength = Number(res.headers.get('content-length') || '0');
        if (
          res.ok &&
          (contentType.startsWith('audio/') || contentType === 'application/ogg') &&
          (Number.isNaN(contentLength) || contentLength === 0 || contentLength > 128)
        ) {
          this.mountAudioSource(encodedUrl, false);
          return;
        }
      } catch {
        // Ignore network errors cleanly
      }
    }
  }

  private mountAudioSource(src: string, autoStart: boolean): void {
    if (this.audioEl) {
      const oldSrc = this.audioEl.src;
      this.audioEl.pause();
      this.disposeAudioListeners(this.audioEl);
      if (oldSrc.startsWith('blob:')) {
        URL.revokeObjectURL(oldSrc);
      }
    }

    const audio = new Audio();
    audio.preload = 'metadata';
    audio.loop = true;
    audio.volume = Math.max(0, Math.min(1, this.volume * this.duckFactor));
    audio.src = src;

    this.attachAudioListeners(audio);
    this.audioEl = audio;
    this.hasAudioFile = true;
    this.isBuffering = false;
    this.lastKnownTime = 0;

    if (autoStart || this.wantPlay) {
      void this.tryPlayElement();
    } else {
      this.notify();
    }
  }

  private onPlaying = () => {
    this.isBuffering = false;
    this.notify();
  };

  private onPause = () => {
    this.isBuffering = false;
    this.notify();
  };

  private onWaiting = () => {
    this.isBuffering = true;
    this.notify();
  };

  private onCanPlay = () => {
    this.isBuffering = false;
    this.notify();
  };

  private onSeeking = () => {
    this.isBuffering = true;
    this.notify();
  };

  private onSeeked = () => {
    this.isBuffering = false;
    if (this.audioEl) {
      this.lastKnownTime = this.audioEl.currentTime;
    }
    this.notify();
  };

  private onEnded = () => {
    this.isBuffering = false;
    this.wantPlay = false;
    this.notify();
  };

  private onError = () => {
    this.isBuffering = false;
    this.wantPlay = false;
    this.notify();
  };

  private attachAudioListeners(audio: HTMLAudioElement): void {
    audio.addEventListener('playing', this.onPlaying);
    audio.addEventListener('pause', this.onPause);
    audio.addEventListener('waiting', this.onWaiting);
    audio.addEventListener('stalled', this.onWaiting);
    audio.addEventListener('canplay', this.onCanPlay);
    audio.addEventListener('canplaythrough', this.onCanPlay);
    audio.addEventListener('seeking', this.onSeeking);
    audio.addEventListener('seeked', this.onSeeked);
    audio.addEventListener('ended', this.onEnded);
    audio.addEventListener('error', this.onError);
  }

  private disposeAudioListeners(audio: HTMLAudioElement): void {
    audio.removeEventListener('playing', this.onPlaying);
    audio.removeEventListener('pause', this.onPause);
    audio.removeEventListener('waiting', this.onWaiting);
    audio.removeEventListener('stalled', this.onWaiting);
    audio.removeEventListener('canplay', this.onCanPlay);
    audio.removeEventListener('canplaythrough', this.onCanPlay);
    audio.removeEventListener('seeking', this.onSeeking);
    audio.removeEventListener('seeked', this.onSeeked);
    audio.removeEventListener('ended', this.onEnded);
    audio.removeEventListener('error', this.onError);
  }

  private async tryPlayElement(): Promise<void> {
    if (!this.audioEl) return;
    try {
      await this.audioEl.play();
      this.isBuffering = false;
      this.notify();
    } catch {
      this.isBuffering = false;
      this.notify();
    }
  }

  public subscribe(cb: AudioStatusListener): () => void {
    this.listeners.add(cb);
    cb({
      isPlaying: this.getPlaying(),
      isBuffering: this.isBuffering,
      hasAudioFile: this.hasAudioFile,
      volume: this.volume,
    });
    return () => this.listeners.delete(cb);
  }

  private notify(): void {
    const state = {
      isPlaying: this.getPlaying(),
      isBuffering: this.isBuffering,
      hasAudioFile: this.hasAudioFile,
      volume: this.volume,
    };
    for (const cb of this.listeners) {
      cb(state);
    }
  }

  public startFromFirstInteraction(): void {
    if (!this.hasAudioFile || !this.audioEl) return;
    if (this.audioEl.paused && !this.wantPlay) {
      this.wantPlay = true;
      void this.tryPlayElement();
    }
  }

  public play(): void {
    this.wantPlay = true;
    if (this.audioEl && this.hasAudioFile) {
      this.audioEl.volume = Math.max(0, Math.min(1, this.volume * this.duckFactor));
      void this.tryPlayElement();
    } else {
      this.notify();
    }
  }

  public pause(): void {
    this.wantPlay = false;
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
    this.notify();
  }

  public toggle(): void {
    if (this.getPlaying()) this.pause();
    else this.play();
  }

  public setVolume(next: number): void {
    this.volume = Math.max(0, Math.min(1, next));
    if (this.audioEl) {
      this.audioEl.volume = Math.max(0, Math.min(1, this.volume * this.duckFactor));
    }
    this.notify();
  }

  public setDuckFactor(factor: number): void {
    const next = Math.max(0, Math.min(1, factor));
    if (Math.abs(next - this.duckFactor) < 0.002) return;
    this.duckFactor = next;
    if (this.audioEl) {
      this.audioEl.volume = Math.max(0, Math.min(1, this.volume * this.duckFactor));
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public getPlaying(): boolean {
    if (!this.audioEl || !this.hasAudioFile) return false;
    return (
      !this.audioEl.paused &&
      !this.audioEl.ended &&
      !this.audioEl.seeking &&
      !this.isBuffering &&
      this.audioEl.readyState >= 2
    );
  }

  public isAudioBuffering(): boolean {
    return this.isBuffering;
  }

  public hasTrackLoaded(): boolean {
    return this.hasAudioFile;
  }

  public getTime(): number {
    if (this.audioEl && this.hasAudioFile && Number.isFinite(this.audioEl.currentTime)) {
      this.lastKnownTime = this.audioEl.currentTime;
    }
    return this.lastKnownTime;
  }

  public seekTo(seconds: number): void {
    const dur =
      this.audioEl && Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0
        ? this.audioEl.duration
        : this.waveform.data?.info.duration || 196.258;
    const clamped = Math.max(0, Math.min(dur, seconds));
    this.lastKnownTime = clamped;
    if (this.audioEl && this.hasAudioFile) {
      this.audioEl.currentTime = clamped;
    }
  }

  public loadLocalAudioFile(file: File): void {
    const objectUrl = URL.createObjectURL(file);
    this.wantPlay = true;
    this.mountAudioSource(objectUrl, true);
  }

  public getMusicState(): MusicControllerState {
    const s = this.waveform.getSnapshot();
    return {
      currentTime: s.currentTime,
      duration: s.duration,
      progress: s.progress,
      amplitude: s.amplitude,
      bass: s.bass,
      mids: s.mids,
      treble: s.treble,
      onsetStrength: s.onsetStrength,
      beatPhase: s.beatPhase,
      bpm: s.bpm,
      isPlaying: this.getPlaying(),
      isBuffering: this.isBuffering,
      volume: this.volume,
      hasAudioFile: this.hasAudioFile,
    };
  }

  public tick(_sample: WaveformSample): void {
    // Pure real-audio sync
  }
}
