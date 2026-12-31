import {HarmonicAudioEngine} from './audio/harmonicSynth.ts';
import {unlockPageFlipAudio} from './audio/pageFlipSound.ts';
import {WaveformEngine} from './audio/waveformEngine.ts';
import {getAppEnv} from './config/appEnv.ts';
import {attachImageFallback, MEDIA} from './config/media.ts';
import {createDimensionOverlays} from './sections/dimensionOverlays.ts';
import {createEndingFinale} from './sections/endingFinale.ts';
import {mountLaunchGate} from './sections/launchGate.ts';
import {mountPasswordGate} from './sections/passwordGate.ts';
import {createPoemSection} from './sections/poemSection.ts';
import {createSanctuaryManager} from './sections/sanctuaries.ts';
import {createJourneyWorld} from './three/journeyScene.ts';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function bootstrap(): Promise<void> {
  const root = document.getElementById('app');
  if (!root) return;

  const env = getAppEnv();
  const waveform = new WaveformEngine();
  await waveform.load();
  const audio = new HarmonicAudioEngine(waveform);

  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  window.scrollTo(0, 0);

  root.innerHTML = `
    <!-- Fixed Corner Chrome: Wordmark + Audio Control -->
    <header class="corner-chrome">
      <div class="bonareri-logo" aria-label="${escapeHtml(env.CORNER_LOGO)}">${escapeHtml(env.CORNER_LOGO)}</div>

      <div class="audio-discreet">
        <input type="file" accept="audio/*" class="file-input-hidden" data-top-audio-file />

        <input
          type="range"
          min="0"
          max="100"
          value="${Math.round(audio.getVolume() * 100)}"
          class="audio-volume-hairline"
          data-audio-volume
          aria-label="Volume"
        />

        <button type="button" class="audio-pill-minimal" data-audio-toggle aria-pressed="false" aria-label="Play or pause song">
          <span class="audio-bars" aria-hidden="true">
            <span class="audio-bar"></span>
            <span class="audio-bar"></span>
            <span class="audio-bar"></span>
          </span>
          <span data-audio-label>Play</span>
        </button>
      </div>
    </header>

    <!-- Minimal Unboxed Navigation (LOVE -> top, Poem -> inline after book, Finale -> ending sky) -->
    <nav class="bottom-portal-bar" aria-label="Chapter shortcuts">
      <button type="button" class="portal-link-btn" data-scroll-love>LOVE</button>
      <span class="portal-sep" aria-hidden="true">·</span>
      <button type="button" class="portal-link-btn" data-scroll-poem>Poem</button>
      <span class="portal-sep" aria-hidden="true">·</span>
      <button type="button" class="portal-link-btn" data-scroll-finale>Finale</button>
    </nav>

    <!-- Inline Opening LOVE Section (opens FIRST on landing, scrolls cleanly into the centered cube) -->
    <section class="love-intro-section" data-love-intro aria-label="LOVE">
      <div class="love-intro-inner">
        <h1 class="love-intro-title">LOVE</h1>
        <div class="stories-container" data-love-stories></div>
        <div class="love-intro-cue">
          <span>Scroll to enter</span>
          <span class="love-intro-arrow" aria-hidden="true">&darr;</span>
        </div>
      </div>
    </section>

    <!-- Fixed Unified 3D World Stage (Clean Centered Cube -> Split Dive -> Curved Tunnel -> 3D Book -> Close) -->
    <div class="journey-stage" data-journey-stage>
      <div class="journey-webgl-mount" data-journey-webgl></div>

      <!-- Projected 3D Romantic Lines along the Curved Tunnel -->
      <div class="dimension-overlay-host" data-dimension-host></div>

      <!-- Pure 3D Book Finale Chrome (Zero buttons on the book) -->
      <div class="aurora-finale-hud" data-aurora-finale>
        <div class="passport-stamp-tooltip" data-passport-tooltip aria-live="polite"></div>
        <div class="finale-bottom-band">
          <button type="button" class="finale-return-btn" data-scroll-poem-from-book>continue to poem &darr;</button>
        </div>
      </div>
    </div>

    <!-- Single Continuous Document Scroll Driver (0.0 Cube -> 0.44 Split Dive -> 0.75 Tunnel -> 0.955 Book -> 1.0 Cube Closes) -->
    <div class="journey-depth-driver" data-depth-driver aria-hidden="true"></div>
  `;

  // Populate inline LOVE editorial chapters directly on the opening surface
  const loveStoriesHost = root.querySelector('[data-love-stories]') as HTMLElement;
  MEDIA.stories.forEach((story) => {
    const article = document.createElement('article');
    article.className = 'story-chapter';

    const copyDiv = document.createElement('div');
    copyDiv.innerHTML = `
      <div class="story-meta">${story.nickname}</div>
      <h2 class="story-heading">${story.title}</h2>
      <p class="story-text">${story.body}</p>
    `;

    const visualDiv = document.createElement('div');
    visualDiv.className = 'story-visual story-3d-card';

    const figure = document.createElement('figure');
    figure.className = `impossible-frame ${story.photo.shapeClass}`;
    const img = document.createElement('img');
    img.src = story.photo.url;
    img.alt = story.nickname;
    attachImageFallback(img, story.nickname);
    figure.appendChild(img);
    visualDiv.appendChild(figure);

    article.appendChild(copyDiv);
    article.appendChild(visualDiv);
    loveStoriesHost.appendChild(article);
  });

  // Mount Standalone Inline Poem (directly after the Book & closing Cube)
  const poemSection = createPoemSection();
  root.appendChild(poemSection.element);

  // DOM Refs needed by finale callbacks
  const loveIntroEl = root.querySelector('[data-love-intro]') as HTMLElement;
  const journeyStageEl = root.querySelector('[data-journey-stage]') as HTMLElement;
  const depthDriverEl = root.querySelector('[data-depth-driver]') as HTMLElement;
  const auroraFinaleEl = root.querySelector('[data-aurora-finale]') as HTMLElement;

  // Mount Unforgettable Interactive Grand Finale (directly after the Poem)
  const endingFinale = createEndingFinale({
    onReplayTop: () => {
      window.scrollTo({top: 0, behavior: 'smooth'});
    },
    onJumpToBook: () => {
      const introH = loveIntroEl.offsetHeight || 0;
      const maxS = Math.max(1, depthDriverEl.offsetHeight - window.innerHeight);
      window.scrollTo({top: introH + maxS * 0.805, behavior: 'smooth'});
    },
  });
  root.appendChild(endingFinale.element);

  // 1. Unified 3D World (Cube -> Dive -> Curved Tunnel & Portraits -> 3D Book -> Close)
  const webglMount = root.querySelector('[data-journey-webgl]') as HTMLElement;
  const tooltipEl = root.querySelector('[data-passport-tooltip]') as HTMLElement;
  let lastTooltipTitle = '';

  const journeyWorld = createJourneyWorld(webglMount, MEDIA.cubeFaces, MEDIA.gallery, {
    onStampHover: (info) => {
      if (!info) {
        if (tooltipEl.classList.contains('is-visible')) {
          tooltipEl.classList.remove('is-visible');
          lastTooltipTitle = '';
        }
        return;
      }
      if (lastTooltipTitle !== info.title) {
        lastTooltipTitle = info.title;
        tooltipEl.textContent = '';
        const titleEl = document.createElement('strong');
        titleEl.textContent = info.title;
        titleEl.style.color = info.active ? '#fde68a' : '#cbd5e1';
        const detailEl = document.createElement('span');
        detailEl.textContent = info.detail;
        tooltipEl.append(titleEl, detailEl);
      }
      const x = Math.min(window.innerWidth - 260, Math.max(16, info.x + 16));
      const y = Math.min(window.innerHeight - 96, Math.max(16, info.y - 12));
      tooltipEl.style.transform = `translate3d(${x.toFixed(0)}px, ${y.toFixed(0)}px, 0)`;
      tooltipEl.classList.add('is-visible');
    },
  });

  // 2. Projected 3D Romantic Lines along Curved Tunnel
  const dimensionHost = root.querySelector('[data-dimension-host]') as HTMLElement;
  const dimensionOverlays = createDimensionOverlays(dimensionHost, MEDIA.gallery);

  // 3. Scroll Lock Management (Locked behind launch gate if live, then animated password seal)
  let launchGateActive = false;
  let modalLocked = false;
  let musicAwakened = false;

  const syncScrollLock = () => {
    const locked = launchGateActive || !musicAwakened || modalLocked;
    document.body.classList.toggle('scroll-locked', locked);
  };
  syncScrollLock();

  const sanctuaries = createSanctuaryManager(document.body, waveform, audio, (locked) => {
    modalLocked = locked;
    syncScrollLock();
  });

  const scrollToPoem = () => {
    sanctuaries.close();
    poemSection.element.scrollIntoView({behavior: 'smooth'});
  };

  const scrollToFinale = () => {
    sanctuaries.close();
    endingFinale.element.scrollIntoView({behavior: 'smooth'});
  };

  (root.querySelector('[data-scroll-love]') as HTMLButtonElement).addEventListener('click', () => {
    sanctuaries.close();
    window.scrollTo({top: 0, behavior: 'smooth'});
  });
  (root.querySelector('[data-scroll-poem]') as HTMLButtonElement).addEventListener('click', scrollToPoem);
  (root.querySelector('[data-scroll-finale]') as HTMLButtonElement).addEventListener('click', scrollToFinale);
  (root.querySelector('[data-scroll-poem-from-book]') as HTMLButtonElement).addEventListener(
    'click',
    scrollToPoem,
  );

  // 4. Real Audio Sync & Bespoke Password Seal Gate
  const audioBtn = root.querySelector('[data-audio-toggle]') as HTMLButtonElement;
  const audioLabel = root.querySelector('[data-audio-label]') as HTMLElement;
  const volumeSlider = root.querySelector('[data-audio-volume]') as HTMLInputElement;
  const topFileInput = root.querySelector('[data-top-audio-file]') as HTMLInputElement;

  const awakenMusic = (autoPlay = true) => {
    if (musicAwakened) return;
    musicAwakened = true;
    unlockPageFlipAudio();
    syncScrollLock();
    if (autoPlay) {
      audio.play();
    }
  };

  const passwordGate = mountPasswordGate(root, {
    onUnlock: () => {
      awakenMusic(true);
    },
  });

  // New Year Countdown Gate (controlled by LAUNCH_MODE in /env.js)
  // When it finishes, it reveals the bespoke password seal gate so she unlocks with her second name.
  mountLaunchGate(root, {
    onStateChange: (active) => {
      launchGateActive = active;
      syncScrollLock();
      if (!active && !musicAwakened) {
        passwordGate.focus();
      }
    },
    onEnterWithGesture: () => {
      passwordGate.revealFromLaunchGate();
    },
  });

  if (!launchGateActive) {
    passwordGate.focus();
  }

  audio.subscribe(({isPlaying, isBuffering, hasAudioFile, volume}) => {
    audioBtn.classList.toggle('is-playing', isPlaying);
    audioBtn.setAttribute('aria-pressed', String(isPlaying));

    if (!hasAudioFile) audioLabel.textContent = 'Play';
    else if (isBuffering) audioLabel.textContent = 'Sync';
    else audioLabel.textContent = isPlaying ? 'Pause' : 'Play';

    if (document.activeElement !== volumeSlider) {
      volumeSlider.value = String(Math.round(volume * 100));
    }
  });

  audioBtn.addEventListener('click', () => {
    if (!musicAwakened) {
      passwordGate.focus();
      return;
    }
    if (!audio.hasTrackLoaded()) {
      topFileInput.click();
      return;
    }
    audio.toggle();
  });

  topFileInput.addEventListener('change', () => {
    const file = topFileInput.files?.[0];
    if (file && musicAwakened) {
      audio.loadLocalAudioFile(file);
    }
  });

  volumeSlider.addEventListener('input', () => {
    audio.setVolume(Number(volumeSlider.value) / 100);
  });

  (window as unknown as {mishelleMusic?: () => ReturnType<typeof audio.getMusicState>}).mishelleMusic =
    () => audio.getMusicState();

  // 5. Unified Smooth Render & Scroll Choreography Loop
  let lastFrame = performance.now();
  let smoothedScrollY = 0;
  let lastCosmosState = false;
  let lastProgress = 0;
  let rafId = 0;

  window.addEventListener('keydown', (e) => {
    if (lastProgress < 0.82 || lastProgress > 0.96 || modalLocked || launchGateActive || !musicAwakened) return;
    if (e.key === 'ArrowRight') {
      journeyWorld.flipPassportNext();
    } else if (e.key === 'ArrowLeft') {
      journeyWorld.flipPassportPrev();
    }
  });

  const loop = () => {
    rafId = 0;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;

    const songTime = audio.getTime();
    const sample = waveform.sampleAt(songTime, audio.getPlaying());
    waveform.syncCssProperties(sample);

    const loveIntroHeight = loveIntroEl.offsetHeight || 0;
    const maxScroll = Math.max(1, depthDriverEl.offsetHeight - window.innerHeight);
    const effectiveScroll = musicAwakened ? Math.max(0, window.scrollY - loveIntroHeight) : 0;
    const clampedTarget = Math.min(maxScroll, effectiveScroll);

    // Calmer, slower scroll damping inside the 3D book region so pages turn smoothly
    const scrollDamp = lastProgress > 0.72 && lastProgress < 0.96 ? 4.4 : 9.2;
    smoothedScrollY += (clampedTarget - smoothedScrollY) * (1 - Math.exp(-scrollDamp * dt));
    const journeyProgress = Math.max(0, Math.min(1, smoothedScrollY / maxScroll));
    lastProgress = journeyProgress;

    const insideLoveIntro = window.scrollY < loveIntroHeight - 40;
    const poemRect = poemSection.element.getBoundingClientRect();
    const endingRect = endingFinale.element.getBoundingClientRect();
    const insidePoem = poemRect.top < window.innerHeight * 0.65 && endingRect.top > window.innerHeight * 0.45;
    const insideEnding = endingRect.top <= window.innerHeight * 0.45;
    const endingVisible = endingRect.top < window.innerHeight * 1.15 && endingRect.bottom > -120;
    const insideAfterJourney = poemRect.top < window.innerHeight * 0.92;

    // Adaptive Ink Theme: Dark ink on LOVE / Cube / Poem -> Luminous Ivory Pearl on Cosmos, Book & Ending Sky
    const isCosmos = insideEnding
      ? true
      : insidePoem
        ? false
        : journeyProgress > 0.4 && journeyProgress < 0.965;
    if (isCosmos !== lastCosmosState) {
      lastCosmosState = isCosmos;
      document.body.classList.toggle('is-cosmos', isCosmos);
    }

    journeyStageEl.style.pointerEvents =
      modalLocked || insideLoveIntro || insideAfterJourney ? 'none' : 'auto';

    // Pure 3D Book Finale Chrome
    const finaleIn = Math.max(0, Math.min(1, (journeyProgress - 0.77) / 0.04));
    const finaleOut = Math.max(0, Math.min(1, 1 - (journeyProgress - 0.945) / 0.02));
    const finaleAlpha = insideAfterJourney ? 0 : finaleIn * finaleOut;
    auroraFinaleEl.style.opacity = finaleAlpha.toFixed(3);
    auroraFinaleEl.style.display = finaleAlpha <= 0.01 ? 'none' : 'flex';

    // Pause 3D world ticks only when fully covered by the ending sky (still renders on resize/scroll)
    if (!insideEnding || endingRect.top > 0) {
      journeyWorld.renderTick(now, dt, sample, journeyProgress, musicAwakened);
    }
    dimensionOverlays.tick(
      dt,
      sample,
      journeyWorld.getCamera(),
      journeyWorld.sampleTunnelPoint,
      journeyProgress,
    );

    if (insidePoem || poemRect.top < window.innerHeight) {
      poemSection.tick(sample);
    }
    endingFinale.tick(dt, sample, endingVisible);
    sanctuaries.tick(dt, sample);

    if (!document.hidden) {
      rafId = requestAnimationFrame(loop);
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (!rafId) {
      lastFrame = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  });

  rafId = requestAnimationFrame(loop);
}

void bootstrap();
