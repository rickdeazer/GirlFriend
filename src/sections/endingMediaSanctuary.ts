import type {EndingSongItem, EndingVideoItem} from '../config/appEnv.ts';

export interface EndingMediaSanctuaryController {
  element: HTMLElement;
  syncScroll: () => void;
  pauseAll: () => void;
  isAnyPlaying: () => boolean;
  destroy: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function safeMediaUrl(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('blob:') || trimmed.startsWith('data:')) return trimmed;
  return encodeURI(trimmed);
}

const ICON_PLAY = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M7.5 5.2v13.6L18.8 12 7.5 5.2z"/></svg>`;
const ICON_PAUSE = `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1"/><rect x="13.5" y="5" width="4" height="14" rx="1"/></svg>`;
const ICON_VOL_ON = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const ICON_VOL_OFF = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
const ICON_LOCK = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
const ICON_CHECK = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;

/**
 * Finale Ambient Screening Room & Sequential Song Listening Lounge:
 * - Atmospheric ambient-lit cinema screen with generous gallery margins framing all site videos.
 * - The featured ending film (video.mp4) blends into the dark twilight background with a live
 *   blurred ambient halo, auto-playing UNMUTED as she reaches the end.
 * - When the featured film finishes (or upon reaching the complete end), Track I streams
 *   automatically with active controls (spinning vinyl, live EQ, rewind-only scrubber that
 *   blocks skipping forward past what she has heard).
 * - Next songs remain gracefully locked until the current song finishes streaming.
 */
export function createEndingMediaSanctuary(options: {
  videos: EndingVideoItem[];
  songs: EndingSongItem[];
  defaultVolume: number;
  onMediaTakeover: (active: boolean) => void;
}): EndingMediaSanctuaryController {
  const videos = options.videos.filter((v) => v && v.url);
  const songs = options.songs.filter((s) => s && s.url);
  const featuredVideoIdx = Math.max(
    0,
    videos.findIndex((v) => v.featured),
  );

  const root = document.createElement('div');
  root.className = 'ending-media-sanctuary';
  root.setAttribute('data-media-sanctuary', '');

  const videoTabsHtml = videos
    .map((v, i) => {
      const num = String(i + 1).padStart(2, '0');
      return `
        <button
          type="button"
          class="cinema-reel-btn ${i === featuredVideoIdx ? 'is-active' : ''}"
          data-reel-idx="${i}"
          aria-pressed="${i === featuredVideoIdx ? 'true' : 'false'}"
        >
          <span class="cinema-reel-num">${num}</span>
          <span class="cinema-reel-title">${escapeHtml(v.title)}</span>
        </button>
      `;
    })
    .join('');

  const songQueueHtml = songs
    .map((s, i) => {
      const num = String(i + 1).padStart(2, '0');
      const locked = i > 0;
      const prevTitle = i > 0 ? songs[i - 1].title : '';
      return `
        <button
          type="button"
          class="lounge-queue-item ${i === 0 ? 'is-current' : ''} ${locked ? 'is-locked' : ''}"
          data-song-idx="${i}"
          aria-disabled="${locked ? 'true' : 'false'}"
        >
          <span class="lounge-q-left">
            <span class="lounge-q-num">${num}</span>
            <span class="lounge-q-meta">
              <span class="lounge-q-title">${escapeHtml(s.title)}</span>
              <span class="lounge-q-note" data-q-note="${i}">
                ${
                  locked
                    ? `Unlocks after ${escapeHtml(prevTitle)} finishes`
                    : escapeHtml(s.subtitle || 'Ready to stream')
                }
              </span>
            </span>
          </span>
          <span class="lounge-q-right">
            <span class="lounge-q-dur" data-q-dur="${i}">--:--</span>
            <span class="lounge-q-badge" data-q-badge="${i}">
              ${locked ? ICON_LOCK : '<span class="lounge-q-dot"></span>'}
            </span>
          </span>
        </button>
      `;
    })
    .join('');

  const firstVideo = videos[featuredVideoIdx];
  const firstSong = songs[0];

  root.innerHTML = `
    <div class="ending-sanctuary-aura" aria-hidden="true"></div>

    <!-- A. Full-Bleed Ambient Background Video Stage (Zero edges, zero fullscreen button, floating reels) -->
    ${
      videos.length > 0
        ? `
      <div class="ending-cinema-section" data-cinema-section>
        <div class="cinema-bg-layer" data-cinema-bg aria-hidden="true">
          <video
            class="cinema-bg-video"
            data-main-video
            playsinline
            preload="auto"
          ></video>
          <div class="cinema-bg-gradient" aria-hidden="true"></div>
        </div>

        <div class="cinema-float-overlay" data-cinema-shell>
          <div class="ending-media-header cinema-float-header">
            <h3 class="ending-media-title" data-v-caption-title>${escapeHtml(firstVideo?.title || 'Moments in Motion')}</h3>
          </div>

          <button
            type="button"
            class="cinema-sound-gate"
            data-sound-gate
            hidden
            aria-label="Play video with sound"
          >
            <span class="cinema-sound-gate-icon">${ICON_PLAY}</span>
            <span>Tap for Sound</span>
          </button>

          <div class="cinema-float-bottom">
            <div class="cinema-controls-bar" data-cinema-controls>
              <button type="button" class="cinema-ctrl-btn" data-v-toggle aria-label="Play or pause video">
                ${ICON_PLAY}
              </button>
              <div class="cinema-progress-wrap">
                <div class="cinema-progress-rail">
                  <div class="cinema-progress-fill" data-v-fill></div>
                </div>
                <span class="cinema-progress-dot" data-v-dot aria-hidden="true"></span>
                <input
                  type="range"
                  min="0"
                  max="1000"
                  value="0"
                  class="cinema-scrubber"
                  data-v-scrubber
                  aria-label="Video progress"
                />
              </div>
              <span class="cinema-time" data-v-time>0:00</span>
              <button type="button" class="cinema-ctrl-btn" data-v-mute aria-label="Mute or unmute video">
                ${ICON_VOL_ON}
              </button>
            </div>

            ${
              videos.length > 1
                ? `<div class="cinema-reel-strip" role="tablist" aria-label="Site videos">${videoTabsHtml}</div>`
                : ''
            }
          </div>
        </div>
      </div>
    `
        : ''
    }

    <!-- B. Sequential Song Listening Lounge (Complete End) -->
    ${
      songs.length > 0
        ? `
      <div class="ending-lounge-section" data-lounge-section>
        <div class="ending-end-sentinel" data-end-sentinel aria-hidden="true"></div>

        <div class="ending-media-header">
          <span class="ending-media-eyebrow">After the Credits</span>
          <h3 class="ending-media-title">Songs Kept for You</h3>
        </div>

        <div class="lounge-deck" data-lounge-deck>
          <div class="lounge-deck-main">
            <div class="lounge-vinyl-wrap" aria-hidden="true">
              <div class="lounge-vinyl-halo" data-lounge-halo></div>
              <div class="lounge-vinyl-disc" data-lounge-disc>
                <div class="lounge-vinyl-grooves"></div>
                <div class="lounge-vinyl-label">
                  <span>R &hearts; M</span>
                </div>
                <div class="lounge-vinyl-spindle"></div>
              </div>
            </div>

            <div class="lounge-info">
              <div class="lounge-status-row">
                <span class="lounge-eq" data-lounge-eq aria-hidden="true">
                  <span></span><span></span><span></span><span></span><span></span>
                </span>
                <span class="lounge-status-text" data-lounge-status>Ready to stream</span>
              </div>

              <h4 class="lounge-track-title" data-lounge-title>${escapeHtml(firstSong?.title || '')}</h4>
              <p class="lounge-track-sub" data-lounge-sub>${escapeHtml(firstSong?.subtitle || '')}</p>

              <div class="lounge-scrubber-block">
                <div class="lounge-rail-shell" data-lounge-rail-shell>
                  <div class="lounge-rail-base"></div>
                  <div class="lounge-rail-unlocked" data-s-unlocked></div>
                  <div class="lounge-rail-played" data-s-played></div>
                  <div class="lounge-rail-cap" data-s-cap title="Furthest listened point"></div>
                  <input
                    type="range"
                    min="0"
                    max="1000"
                    value="0"
                    class="lounge-scrubber"
                    data-s-scrubber
                    aria-label="Song progress (rewind unlocked, forward locked)"
                  />
                </div>
                <div class="lounge-time-row">
                  <span data-s-cur>0:00</span>
                  <span class="lounge-lock-whisper" data-s-whisper></span>
                  <span data-s-dur>0:00</span>
                </div>
              </div>

              <div class="lounge-controls-row">
                <button
                  type="button"
                  class="lounge-play-btn"
                  data-s-toggle
                  aria-pressed="false"
                  aria-label="Play or pause song"
                >
                  ${ICON_PLAY}
                </button>

                <div class="lounge-vol-wrap">
                  <button type="button" class="lounge-icon-btn" data-s-mute aria-label="Mute or unmute song">
                    ${ICON_VOL_ON}
                  </button>
                  <div class="lounge-vol-track">
                    <div class="lounge-vol-fill" data-s-vol-fill style="width: ${Math.round(Math.max(0.1, Math.min(1, options.defaultVolume)) * 100)}%"></div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value="${Math.round(Math.max(0.1, Math.min(1, options.defaultVolume)) * 100)}"
                      class="lounge-vol-slider"
                      data-s-vol
                      aria-label="Song volume"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="lounge-queue" role="list" aria-label="Song queue">
            ${songQueueHtml}
          </div>
        </div>
      </div>
    `
        : ''
    }
  `;

  // Hidden real audio engine strictly for sequential finale songs
  const audioEl = new Audio();
  audioEl.preload = 'metadata';
  audioEl.volume = Math.max(0.1, Math.min(1, options.defaultVolume));

  // DOM refs — Video
  const cinemaSection = root.querySelector('[data-cinema-section]') as HTMLElement | null;
  const cinemaBg = root.querySelector('[data-cinema-bg]') as HTMLElement | null;
  const cinemaShell = root.querySelector('[data-cinema-shell]') as HTMLElement | null;
  const mainVideo = root.querySelector('[data-main-video]') as HTMLVideoElement | null;
  const soundGateBtn = root.querySelector('[data-sound-gate]') as HTMLButtonElement | null;
  const vToggleBtn = root.querySelector('[data-v-toggle]') as HTMLButtonElement | null;
  const vScrubber = root.querySelector('[data-v-scrubber]') as HTMLInputElement | null;
  const vFill = root.querySelector('[data-v-fill]') as HTMLElement | null;
  const vDot = root.querySelector('[data-v-dot]') as HTMLElement | null;
  const vTime = root.querySelector('[data-v-time]') as HTMLElement | null;
  const vMuteBtn = root.querySelector('[data-v-mute]') as HTMLButtonElement | null;
  const vCaptionTitle = root.querySelector('[data-v-caption-title]') as HTMLElement | null;
  const reelButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-reel-idx]'));

  // DOM refs — Songs
  const loungeSection = root.querySelector('[data-lounge-section]') as HTMLElement | null;
  const loungeDeck = root.querySelector('[data-lounge-deck]') as HTMLElement | null;
  const loungeStatusEl = root.querySelector('[data-lounge-status]') as HTMLElement | null;
  const loungeTitleEl = root.querySelector('[data-lounge-title]') as HTMLElement | null;
  const loungeSubEl = root.querySelector('[data-lounge-sub]') as HTMLElement | null;
  const sRailShell = root.querySelector('[data-lounge-rail-shell]') as HTMLElement | null;
  const sUnlockedEl = root.querySelector('[data-s-unlocked]') as HTMLElement | null;
  const sPlayedEl = root.querySelector('[data-s-played]') as HTMLElement | null;
  const sCapEl = root.querySelector('[data-s-cap]') as HTMLElement | null;
  const sScrubber = root.querySelector('[data-s-scrubber]') as HTMLInputElement | null;
  const sCurEl = root.querySelector('[data-s-cur]') as HTMLElement | null;
  const sDurEl = root.querySelector('[data-s-dur]') as HTMLElement | null;
  const sWhisperEl = root.querySelector('[data-s-whisper]') as HTMLElement | null;
  const sToggleBtn = root.querySelector('[data-s-toggle]') as HTMLButtonElement | null;
  const sMuteBtn = root.querySelector('[data-s-mute]') as HTMLButtonElement | null;
  const sVolSlider = root.querySelector('[data-s-vol]') as HTMLInputElement | null;
  const sVolFill = root.querySelector('[data-s-vol-fill]') as HTMLElement | null;
  const queueButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-song-idx]'));

  // State
  let effectiveFeaturedIdx = featuredVideoIdx;
  let currentVideoIdx = featuredVideoIdx;
  let videoUserPaused = false;
  let featuredVideoEnded = false;
  let videoScrubbing = false;
  let wantsAutoPlayAfterFallback = false;

  let currentSongIdx = 0;
  let songUserPaused = false;
  let songStartedOnce = false;
  let songScrubbing = false;
  let whisperTimer: number | null = null;
  let guardReverting = false;
  let lastTakeoverState = false;
  let inCinemaZone = false;
  let inLoungeZone = false;

  const brokenVideos = new Set<number>();
  const brokenSongs = new Set<number>();
  const maxReached = songs.map(() => 0);
  const completed = songs.map(() => false);
  const durations = songs.map(() => 0);

  const findNextPlayableVideo = (fromIdx: number): number => {
    for (let offset = 1; offset <= videos.length; offset++) {
      const candidate = (fromIdx + offset) % videos.length;
      if (!brokenVideos.has(candidate)) return candidate;
    }
    return -1;
  };

  const setTakeover = (active: boolean) => {
    if (active === lastTakeoverState) return;
    lastTakeoverState = active;
    options.onMediaTakeover(active);
  };

  const syncTakeover = () => {
    const vPlaying = Boolean(
      mainVideo && !mainVideo.paused && !mainVideo.ended && !brokenVideos.has(currentVideoIdx),
    );
    const sPlaying = !audioEl.paused && !audioEl.ended && !brokenSongs.has(currentSongIdx);
    setTakeover(vPlaying || sPlaying);
  };

  const showWhisper = (msg: string, pulseCap = false) => {
    if (!sWhisperEl) return;
    sWhisperEl.textContent = msg;
    sWhisperEl.classList.add('is-visible');
    if (pulseCap && sCapEl) {
      sCapEl.classList.remove('is-nudged');
      void sCapEl.offsetWidth;
      sCapEl.classList.add('is-nudged');
    }
    if (whisperTimer !== null) window.clearTimeout(whisperTimer);
    whisperTimer = window.setTimeout(() => {
      sWhisperEl.classList.remove('is-visible');
    }, 2200);
  };

  const isSongUnlocked = (idx: number): boolean => {
    if (idx <= 0) return true;
    return completed[idx - 1];
  };

  const updateVideoUi = () => {
    if (!mainVideo) return;
    const playing = !mainVideo.paused && !mainVideo.ended;
    cinemaShell?.classList.toggle('is-playing', playing);
    if (vToggleBtn) vToggleBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    if (vMuteBtn) vMuteBtn.innerHTML = mainVideo.muted || mainVideo.volume === 0 ? ICON_VOL_OFF : ICON_VOL_ON;
    const dur = Number.isFinite(mainVideo.duration) ? mainVideo.duration : 0;
    const cur = Number.isFinite(mainVideo.currentTime) ? mainVideo.currentTime : 0;
    if (vTime) vTime.textContent = formatTime(cur);
    if (dur > 0 && !videoScrubbing) {
      const pct = Math.max(0, Math.min(1, cur / dur));
      const pctStr = `${(pct * 100).toFixed(2)}%`;
      if (vFill) vFill.style.width = pctStr;
      if (vDot) vDot.style.left = pctStr;
      if (vScrubber) vScrubber.value = String(Math.round(pct * 1000));
    }
  };

  const updateSongQueueUi = () => {
    queueButtons.forEach((btn, idx) => {
      const unlocked = isSongUnlocked(idx);
      const isCurrent = idx === currentSongIdx;
      const isDone = completed[idx];
      const isActivelyPlaying = isCurrent && !audioEl.paused && !audioEl.ended;

      btn.classList.toggle('is-current', isCurrent);
      btn.classList.toggle('is-playing', isActivelyPlaying);
      btn.classList.toggle('is-locked', !unlocked);
      btn.classList.toggle('is-unlocked', unlocked && !isCurrent);
      btn.classList.toggle('is-done', isDone);
      btn.setAttribute('aria-disabled', unlocked ? 'false' : 'true');

      const badge = btn.querySelector(`[data-q-badge="${idx}"]`) as HTMLElement | null;
      if (badge) {
        if (!unlocked) badge.innerHTML = ICON_LOCK;
        else if (isDone && !isActivelyPlaying) badge.innerHTML = ICON_CHECK;
        else badge.innerHTML = '<span class="lounge-q-dot"></span>';
      }

      const noteEl = btn.querySelector(`[data-q-note="${idx}"]`) as HTMLElement | null;
      if (noteEl) {
        if (!unlocked) {
          noteEl.textContent = `Unlocks after ${songs[idx - 1].title} finishes`;
        } else if (isActivelyPlaying) {
          noteEl.textContent = 'Now streaming…';
        } else if (isDone) {
          noteEl.textContent = 'Finished · tap to replay anytime';
        } else {
          noteEl.textContent = songs[idx].subtitle || 'Ready to stream';
        }
      }

      const durEl = btn.querySelector(`[data-q-dur="${idx}"]`) as HTMLElement | null;
      if (durEl && durations[idx] > 0) {
        durEl.textContent = formatTime(durations[idx]);
      }
    });
  };

  const updateSongUi = () => {
    if (songs.length === 0) return;
    const playing = !audioEl.paused && !audioEl.ended;
    const isDone = completed[currentSongIdx];
    const song = songs[currentSongIdx];

    loungeDeck?.classList.toggle('is-playing', playing);
    loungeDeck?.classList.toggle('is-complete', isDone);
    if (sToggleBtn) {
      sToggleBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
      sToggleBtn.setAttribute('aria-pressed', String(playing));
    }
    if (sMuteBtn) {
      sMuteBtn.innerHTML = audioEl.muted || audioEl.volume === 0 ? ICON_VOL_OFF : ICON_VOL_ON;
    }
    if (loungeTitleEl) loungeTitleEl.textContent = song.title;
    if (loungeSubEl) loungeSubEl.textContent = song.subtitle || '';
    if (loungeStatusEl) {
      if (brokenSongs.has(currentSongIdx)) loungeStatusEl.textContent = 'Unavailable';
      else if (playing) loungeStatusEl.textContent = 'Playing';
      else if (isDone) loungeStatusEl.textContent = 'Completed';
      else if (songStartedOnce || audioEl.currentTime > 0.2) loungeStatusEl.textContent = 'Paused';
      else loungeStatusEl.textContent = 'Ready';
    }

    const dur =
      Number.isFinite(audioEl.duration) && audioEl.duration > 0
        ? audioEl.duration
        : durations[currentSongIdx] || 0;
    const cur = Number.isFinite(audioEl.currentTime) ? audioEl.currentTime : 0;
    if (dur > 0) {
      durations[currentSongIdx] = dur;
    }
    if (!playing && !songScrubbing && isDone && dur > 0) {
      maxReached[currentSongIdx] = dur;
    }
    const maxR = isDone && dur > 0 ? dur : Math.min(dur || Infinity, maxReached[currentSongIdx]);

    if (sCurEl) sCurEl.textContent = formatTime(cur);
    if (sDurEl) sDurEl.textContent = formatTime(dur);

    const playedPct = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
    const unlockedPct = dur > 0 ? Math.max(playedPct, Math.min(1, maxR / dur)) : 0;

    if (sPlayedEl) sPlayedEl.style.width = `${(playedPct * 100).toFixed(2)}%`;
    if (sUnlockedEl) sUnlockedEl.style.width = `${(unlockedPct * 100).toFixed(2)}%`;
    if (sCapEl) {
      sCapEl.style.left = `${(unlockedPct * 100).toFixed(2)}%`;
      sCapEl.classList.toggle('is-hidden', isDone || dur <= 0 || unlockedPct >= 0.995);
    }
    if (sScrubber && !songScrubbing) {
      sScrubber.value = String(Math.round(playedPct * 1000));
    }

    if (sVolFill) {
      const volPct = audioEl.muted ? 0 : Math.round(audioEl.volume * 100);
      sVolFill.style.width = `${volPct}%`;
    }

    updateSongQueueUi();
  };

  // Preload song durations softly in background so queue times look crisp immediately
  songs.forEach((song, idx) => {
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.src = safeMediaUrl(song.url);
    probe.addEventListener(
      'loadedmetadata',
      () => {
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          durations[idx] = probe.duration;
          updateSongQueueUi();
        }
      },
      {once: true},
    );
  });

  const pauseSongOnly = () => {
    if (!audioEl.paused) {
      audioEl.pause();
    }
    updateSongUi();
    syncTakeover();
  };

  const pauseVideoOnly = () => {
    wantsAutoPlayAfterFallback = false;
    if (mainVideo && !mainVideo.paused) {
      mainVideo.pause();
    }
    updateVideoUi();
    syncTakeover();
  };

  const loadVideo = (idx: number, autoPlay: boolean) => {
    if (!mainVideo || !videos[idx]) return;
    if (brokenVideos.has(idx)) {
      const fallback = findNextPlayableVideo(idx);
      if (fallback === -1) {
        syncTakeover();
        return;
      }
      idx = fallback;
    }
    currentVideoIdx = idx;
    const item = videos[idx];
    const encoded = safeMediaUrl(item.url);

    reelButtons.forEach((btn, bIdx) => {
      const active = bIdx === idx;
      const missing = brokenVideos.has(bIdx);
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-missing', missing);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (vCaptionTitle) vCaptionTitle.textContent = item.title;

    const needsSrc = mainVideo.dataset.loadedUrl !== encoded;
    if (needsSrc) {
      mainVideo.dataset.loadedUrl = encoded;
      mainVideo.src = encoded;
      mainVideo.load();
    }

    wantsAutoPlayAfterFallback = autoPlay;
    if (autoPlay) {
      pauseSongOnly();
      setTakeover(true);
      mainVideo.muted = false;
      mainVideo.volume = Math.max(0.15, Math.min(1, options.defaultVolume));
      void mainVideo
        .play()
        .then(() => {
          wantsAutoPlayAfterFallback = false;
          if (soundGateBtn) soundGateBtn.hidden = true;
          updateVideoUi();
          syncTakeover();
        })
        .catch(() => {
          // If the file itself failed to load, let the error handler fall back instead of showing sound gate
          if (!brokenVideos.has(idx) && soundGateBtn) soundGateBtn.hidden = false;
          updateVideoUi();
          syncTakeover();
        });
    } else {
      updateVideoUi();
    }
  };

  const loadAndPlaySong = (idx: number, forcePlay = true) => {
    if (songs.length === 0 || !songs[idx] || !isSongUnlocked(idx)) return;
    if (brokenSongs.has(idx)) {
      syncTakeover();
      return;
    }
    currentSongIdx = idx;
    const song = songs[idx];
    const encoded = safeMediaUrl(song.url);
    if (audioEl.dataset.loadedUrl !== encoded) {
      audioEl.dataset.loadedUrl = encoded;
      audioEl.src = encoded;
      audioEl.load();
    }
    if (forcePlay) {
      pauseVideoOnly();
      setTakeover(true);
      songStartedOnce = true;
      songUserPaused = false;
      void audioEl
        .play()
        .then(() => {
          updateSongUi();
          syncTakeover();
        })
        .catch(() => {
          updateSongUi();
          syncTakeover();
        });
    } else {
      updateSongUi();
    }
  };

  // Mount initial video & song sources silently (no autoplay until scrolled there!)
  if (videos.length > 0) loadVideo(featuredVideoIdx, false);
  if (songs.length > 0) loadAndPlaySong(0, false);

  // Wire Video events
  if (mainVideo) {
    mainVideo.addEventListener('play', () => {
      pauseSongOnly();
      setTakeover(true);
      if (soundGateBtn) soundGateBtn.hidden = true;
      updateVideoUi();
    });
    mainVideo.addEventListener('pause', () => {
      updateVideoUi();
      syncTakeover();
    });
    mainVideo.addEventListener('timeupdate', updateVideoUi);
    mainVideo.addEventListener('loadedmetadata', updateVideoUi);
    mainVideo.addEventListener('volumechange', updateVideoUi);
    mainVideo.addEventListener('error', () => {
      const failedIdx = currentVideoIdx;
      brokenVideos.add(failedIdx);
      const failedBtn = reelButtons[failedIdx];
      if (failedBtn) {
        failedBtn.classList.add('is-missing');
        failedBtn.classList.remove('is-active');
        failedBtn.setAttribute('aria-disabled', 'true');
      }
      if (soundGateBtn) soundGateBtn.hidden = true;

      const fallbackIdx = findNextPlayableVideo(failedIdx);
      if (fallbackIdx !== -1) {
        if (effectiveFeaturedIdx === failedIdx) {
          effectiveFeaturedIdx = fallbackIdx;
        }
        const shouldResume = wantsAutoPlayAfterFallback || (inCinemaZone && !inLoungeZone && !videoUserPaused);
        loadVideo(fallbackIdx, shouldResume);
      } else {
        updateVideoUi();
        syncTakeover();
      }
    });
    mainVideo.addEventListener('ended', () => {
      updateVideoUi();
      syncTakeover();
      if (currentVideoIdx === effectiveFeaturedIdx) {
        featuredVideoEnded = true;
        // When the ending video finishes, slide gracefully into streaming Song 1 if playable
        if (songs.length > 0 && !brokenSongs.has(0)) {
          loungeDeck?.classList.remove('is-spotlight');
          void loungeDeck?.offsetWidth;
          loungeDeck?.classList.add('is-spotlight');
          loadAndPlaySong(0, true);
        }
      }
    });
  }

  soundGateBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!mainVideo) return;
    videoUserPaused = false;
    pauseSongOnly();
    options.onMediaTakeover(true);
    mainVideo.muted = false;
    mainVideo.volume = Math.max(0.2, Math.min(1, options.defaultVolume));
    void mainVideo
      .play()
      .then(() => {
        soundGateBtn.hidden = true;
        updateVideoUi();
      })
      .catch(() => {});
  });

  vToggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!mainVideo) return;
    if (mainVideo.paused || mainVideo.ended) {
      videoUserPaused = false;
      if (mainVideo.ended) mainVideo.currentTime = 0;
      pauseSongOnly();
      options.onMediaTakeover(true);
      mainVideo.muted = false;
      void mainVideo.play().catch(() => {
        if (soundGateBtn) soundGateBtn.hidden = false;
      });
    } else {
      videoUserPaused = true;
      mainVideo.pause();
    }
  });

  cinemaShell?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, .cinema-reel-strip, .cinema-controls-bar')) return;
    e.stopPropagation();
    vToggleBtn?.click();
  });

  vMuteBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!mainVideo) return;
    mainVideo.muted = !mainVideo.muted;
    updateVideoUi();
  });

  vScrubber?.addEventListener('input', (e) => {
    e.stopPropagation();
    if (!mainVideo || !Number.isFinite(mainVideo.duration) || mainVideo.duration <= 0) return;
    videoScrubbing = true;
    const pct = Number(vScrubber.value) / 1000;
    const target = pct * mainVideo.duration;
    const pctStr = `${(pct * 100).toFixed(2)}%`;
    mainVideo.currentTime = target;
    if (vFill) vFill.style.width = pctStr;
    if (vDot) vDot.style.left = pctStr;
    if (vTime) vTime.textContent = formatTime(target);
  });
  vScrubber?.addEventListener('change', () => {
    videoScrubbing = false;
  });

  reelButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.reelIdx);
      if (!Number.isFinite(idx) || !videos[idx] || brokenVideos.has(idx)) return;
      videoUserPaused = false;
      if (idx === currentVideoIdx && mainVideo && !mainVideo.paused) return;
      loadVideo(idx, true);
    });
  });

  // Wire Song events (strict rewind-only scrubber + sequential unlock)
  audioEl.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
      durations[currentSongIdx] = audioEl.duration;
    }
    updateSongUi();
  });

  audioEl.addEventListener('timeupdate', () => {
    if (!audioEl.paused && !audioEl.seeking && !guardReverting) {
      if (audioEl.currentTime > maxReached[currentSongIdx]) {
        maxReached[currentSongIdx] = audioEl.currentTime;
      }
    }
    updateSongUi();
  });

  // Ironclad guard preventing native or programmatic forward jumps before completion
  audioEl.addEventListener('seeking', () => {
    if (completed[currentSongIdx] || guardReverting) return;
    const allowed = maxReached[currentSongIdx];
    if (audioEl.currentTime > allowed + 0.35) {
      guardReverting = true;
      audioEl.currentTime = allowed;
      showWhisper('Let the song play to unlock ahead', true);
      window.setTimeout(() => {
        guardReverting = false;
      }, 80);
    }
  });

  audioEl.addEventListener('play', () => {
    pauseVideoOnly();
    setTakeover(true);
    updateSongUi();
  });

  audioEl.addEventListener('pause', () => {
    updateSongUi();
    syncTakeover();
  });

  audioEl.addEventListener('error', () => {
    brokenSongs.add(currentSongIdx);
    const btn = queueButtons[currentSongIdx];
    if (btn) btn.classList.add('is-missing');
    updateSongUi();
    syncTakeover();
  });

  audioEl.addEventListener('ended', () => {
    const dur = Number.isFinite(audioEl.duration) ? audioEl.duration : durations[currentSongIdx];
    if (dur > 0) {
      durations[currentSongIdx] = dur;
      maxReached[currentSongIdx] = dur;
    }
    completed[currentSongIdx] = true;
    updateSongUi();
    syncTakeover();

    // Auto-advance sequentially to the next song as soon as current song finishes streaming!
    const nextIdx = currentSongIdx + 1;
    if (nextIdx < songs.length && !brokenSongs.has(nextIdx)) {
      showWhisper(`Unlocked · ${songs[nextIdx].title}`);
      window.setTimeout(() => {
        if (inLoungeZone) {
          loadAndPlaySong(nextIdx, true);
        }
      }, 320);
    }
  });

  sToggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (songs.length === 0 || brokenSongs.has(currentSongIdx)) return;
    if (audioEl.paused || audioEl.ended) {
      if (audioEl.ended) audioEl.currentTime = 0;
      loadAndPlaySong(currentSongIdx, true);
    } else {
      songUserPaused = true;
      audioEl.pause();
    }
  });

  sMuteBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    audioEl.muted = !audioEl.muted;
    updateSongUi();
  });

  sVolSlider?.addEventListener('input', (e) => {
    e.stopPropagation();
    const val = Math.max(0, Math.min(1, Number(sVolSlider.value) / 100));
    audioEl.volume = val;
    if (val > 0 && audioEl.muted) audioEl.muted = false;
    if (sVolFill) sVolFill.style.width = `${Math.round(val * 100)}%`;
    updateSongUi();
  });

  // Strict rewind-only custom slider interaction
  const enforceScrub = (rawValue: number) => {
    const dur =
      Number.isFinite(audioEl.duration) && audioEl.duration > 0
        ? audioEl.duration
        : durations[currentSongIdx] || 0;
    if (dur <= 0 || !sScrubber) return;

    const requestedSec = Math.max(0, Math.min(1, rawValue / 1000)) * dur;
    const allowedSec = completed[currentSongIdx] ? dur : maxReached[currentSongIdx];

    if (requestedSec > allowedSec + 0.05) {
      const clampedPct = dur > 0 ? allowedSec / dur : 0;
      sScrubber.value = String(Math.round(clampedPct * 1000));
      guardReverting = true;
      audioEl.currentTime = allowedSec;
      guardReverting = false;
      showWhisper('You can rewind back — let it play to move forward', true);
      updateSongUi();
      return;
    }

    audioEl.currentTime = requestedSec;
    updateSongUi();
  };

  sScrubber?.addEventListener('input', (e) => {
    e.stopPropagation();
    songScrubbing = true;
    enforceScrub(Number(sScrubber.value));
  });
  sScrubber?.addEventListener('change', (e) => {
    e.stopPropagation();
    enforceScrub(Number(sScrubber.value));
    songScrubbing = false;
  });
  sScrubber?.addEventListener('keydown', (e) => {
    if (completed[currentSongIdx]) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'End') {
      const dur = Number.isFinite(audioEl.duration) ? audioEl.duration : durations[currentSongIdx];
      if (dur > 0 && audioEl.currentTime >= maxReached[currentSongIdx] - 0.5) {
        e.preventDefault();
        showWhisper('Let the song play to unlock ahead', true);
      }
    }
  });

  // Also prevent click-jumping past cap on the rail shell itself
  sRailShell?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });

  // Queue clicks — strictly refuse jumping to locked songs until previous song finishes
  queueButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.songIdx);
      if (!Number.isFinite(idx) || !songs[idx]) return;

      if (!isSongUnlocked(idx)) {
        const blocker = songs[idx - 1]?.title || 'the current song';
        btn.classList.remove('is-shaking');
        void btn.offsetWidth;
        btn.classList.add('is-shaking');
        showWhisper(`Wait for "${blocker}" to finish first`, true);
        return;
      }

      if (idx === currentSongIdx && !audioEl.paused) {
        songUserPaused = true;
        audioEl.pause();
      } else {
        if (idx === currentSongIdx && audioEl.ended) {
          audioEl.currentTime = 0;
        }
        loadAndPlaySong(idx, true);
      }
    });
  });

  // Prevent taps on controls from triggering sky-lantern clicks on the parent #finale section
  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, input, video, [data-cinema-shell], [data-lounge-deck]')) {
      e.stopPropagation();
    }
  });

  // Bidirectional Scroll Choreography:
  // - Scrolling forward into the video stage autoplays the active video (pausing background audio smoothly).
  // - Scrolling forward into the song lounge pauses the video and plays the song.
  // - Scrolling BACK out of either zone pauses it right where it is and hands audio smoothly back to the website song!
  const visibleFraction = (el: HTMLElement | null): number => {
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    if (rect.height <= 0 || rect.bottom <= 0 || rect.top >= vh) return 0;
    const visiblePx = Math.min(vh, rect.bottom) - Math.max(0, rect.top);
    return Math.max(0, visiblePx / Math.min(vh, rect.height));
  };

  const evaluateScrollPlayback = () => {
    const cinemaVis = visibleFraction(cinemaSection);
    const loungeVis = visibleFraction(loungeSection);

    // 1. Song Lounge zone
    if (loungeVis >= 0.36) {
      inLoungeZone = true;
      inCinemaZone = false;
      if (mainVideo && !mainVideo.paused) {
        pauseVideoOnly();
      }
      if (
        !songUserPaused &&
        audioEl.paused &&
        !audioEl.ended &&
        songs.length > 0 &&
        !brokenSongs.has(currentSongIdx) &&
        (!songStartedOnce || !completed[currentSongIdx])
      ) {
        loungeDeck?.classList.remove('is-spotlight');
        void loungeDeck?.offsetWidth;
        loungeDeck?.classList.add('is-spotlight');
        loadAndPlaySong(songStartedOnce ? currentSongIdx : 0, true);
      }
    } else if (loungeVis < 0.2) {
      if (inLoungeZone || !audioEl.paused) {
        inLoungeZone = false;
        pauseSongOnly();
      }
    }

    // 2. Video Cinema zone (only when not dominated by the lounge)
    if (cinemaVis >= 0.4 && loungeVis < 0.32) {
      inCinemaZone = true;
      if (!audioEl.paused) {
        pauseSongOnly();
      }
      if (
        mainVideo &&
        !videoUserPaused &&
        !featuredVideoEnded &&
        mainVideo.paused &&
        !mainVideo.ended &&
        !brokenVideos.has(currentVideoIdx) &&
        audioEl.paused
      ) {
        loadVideo(currentVideoIdx, true);
      }
    } else if (cinemaVis < 0.24) {
      if (inCinemaZone || (mainVideo && !mainVideo.paused)) {
        inCinemaZone = false;
        pauseVideoOnly();
      }
    }

    syncTakeover();
  };

  let scrollRafPending = false;
  const onWindowScroll = () => {
    if (scrollRafPending) return;
    scrollRafPending = true;
    window.requestAnimationFrame(() => {
      scrollRafPending = false;
      evaluateScrollPlayback();
    });
  };
  window.addEventListener('scroll', onWindowScroll, {passive: true});

  let lastBgShift = -9999;
  let lastBgAlpha = -1;

  return {
    element: root,
    syncScroll() {
      evaluateScrollPlayback();
      if (!cinemaSection || !cinemaBg) return;
      const vh = window.innerHeight || 800;
      const rect = cinemaSection.getBoundingClientRect();
      // 0 while centered in view -> 1 as the cinema section slides upward out of view toward the music lounge
      const exitP = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height * 0.85)));
      const shiftY = Math.round(exitP * -Math.min(140, vh * 0.16) * 10) / 10;
      const alpha = Math.round((1 - exitP * 0.72) * 1000) / 1000;
      if (shiftY !== lastBgShift) {
        lastBgShift = shiftY;
        cinemaBg.style.transform = `translate3d(0, ${shiftY}px, 0)`;
      }
      if (alpha !== lastBgAlpha) {
        lastBgAlpha = alpha;
        cinemaBg.style.opacity = String(alpha);
      }
    },
    pauseAll() {
      videoUserPaused = true;
      songUserPaused = true;
      pauseVideoOnly();
      pauseSongOnly();
      setTakeover(false);
    },
    isAnyPlaying() {
      const vPlaying = Boolean(
        mainVideo && !mainVideo.paused && !mainVideo.ended && !brokenVideos.has(currentVideoIdx),
      );
      const sPlaying = !audioEl.paused && !audioEl.ended && !brokenSongs.has(currentSongIdx);
      return vPlaying || sPlaying;
    },
    destroy() {
      window.removeEventListener('scroll', onWindowScroll);
      if (whisperTimer !== null) window.clearTimeout(whisperTimer);
      pauseVideoOnly();
      pauseSongOnly();
      setTakeover(false);
      audioEl.src = '';
    },
  };
}
