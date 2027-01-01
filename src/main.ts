import {HarmonicAudioEngine} from './audio/harmonicSynth.ts';
import {unlockPageFlipAudio} from './audio/pageFlipSound.ts';
import {WaveformEngine} from './audio/waveformEngine.ts';
import {getAppEnv} from './config/appEnv.ts';
import {attachImageFallback, MEDIA} from './config/media.ts';
import {createDimensionOverlays} from './sections/dimensionOverlays.ts';
import {createEndingFinale} from './sections/endingFinale.ts';
import {mountLaunchGate} from './sections/launchGate.ts';
import {createLoveAtmosphere} from './sections/loveAtmosphere.ts';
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
    <!-- Ambient Real-Beat Concert Spotlight Wash (hidden when paused) -->
    <div class="sonic-light-wash" aria-hidden="true"></div>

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
          <span class="audio-disc-wrap" aria-hidden="true">
            <span class="audio-disc-halo"></span>
            <svg class="audio-disc-ring" viewBox="0 0 28 28" fill="none">
              <circle cx="14" cy="14" r="12" stroke="currentColor" stroke-width="1" stroke-opacity="0.28" />
              <circle cx="14" cy="14" r="8.2" stroke="currentColor" stroke-width="0.9" stroke-opacity="0.32" stroke-dasharray="3.2 2.4" />
              <circle cx="14" cy="14" r="4.6" stroke="currentColor" stroke-width="1" stroke-opacity="0.58" />
              <path d="M14 2.1 A11.9 11.9 0 0 1 25.4 10.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
              <circle cx="14" cy="14" r="1.5" fill="currentColor" />
            </svg>
          </span>
          <span class="audio-eq-5" aria-hidden="true">
            <span class="audio-eq-bar"></span>
            <span class="audio-eq-bar"></span>
            <span class="audio-eq-bar"></span>
            <span class="audio-eq-bar"></span>
            <span class="audio-eq-bar"></span>
          </span>
          <span class="audio-btn-text" data-audio-label>Play</span>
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
        <h1 class="love-intro-title" aria-label="LOVE">
          <svg class="love-pencil-svg" viewBox="0 0 880 260" role="img" aria-hidden="true" focusable="false">
            <defs>
              <filter id="love-pencil-tooth" x="-8%" y="-14%" width="116%" height="128%">
                <feTurbulence type="fractalNoise" baseFrequency="0.048" numOctaves="3" seed="7" result="noise" />
                <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.35" xChannelSelector="R" yChannelSelector="G" />
              </filter>
              <pattern id="love-graphite-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-34)">
                <line x1="0" y1="0" x2="0" y2="9" stroke="#262936" stroke-width="0.95" stroke-opacity="0.26" />
                <line x1="4.5" y1="0" x2="4.5" y2="9" stroke="#262936" stroke-width="0.55" stroke-opacity="0.14" />
              </pattern>
              <pattern id="love-graphite-cross" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(52)">
                <line x1="0" y1="0" x2="0" y2="12" stroke="#1e222e" stroke-width="0.6" stroke-opacity="0.12" />
              </pattern>
            </defs>

            <!-- Delicate Architect's Drafting Guides & Vanishing Extension Lines -->
            <g class="love-draft-guides" filter="url(#love-pencil-tooth)">
              <line x1="44" y1="54" x2="836" y2="54" stroke="#334155" stroke-width="0.7" stroke-opacity="0.26" stroke-dasharray="6 5" />
              <line x1="28" y1="204" x2="852" y2="204" stroke="#334155" stroke-width="0.85" stroke-opacity="0.3" />
              <line x1="68" y1="209" x2="812" y2="209" stroke="#9e1b32" stroke-width="0.6" stroke-opacity="0.24" stroke-dasharray="14 8" />
              <!-- Compass arcs around the impossible O -->
              <circle cx="348" cy="129" r="96" fill="none" stroke="#334155" stroke-width="0.7" stroke-opacity="0.22" stroke-dasharray="4 4" />
              <ellipse cx="348" cy="129" rx="112" ry="38" transform="rotate(-14 348 129)" fill="none" stroke="#1e222e" stroke-width="0.85" stroke-opacity="0.32" />
              <!-- Slanted impossible drafting ticks -->
              <line x1="158" y1="30" x2="124" y2="232" stroke="#334155" stroke-width="0.6" stroke-opacity="0.18" />
              <line x1="564" y1="28" x2="532" y2="234" stroke="#334155" stroke-width="0.6" stroke-opacity="0.18" />
              <line x1="762" y1="32" x2="736" y2="228" stroke="#334155" stroke-width="0.6" stroke-opacity="0.18" />
            </g>

            <!-- Hand-Sketched Multi-Pass Graphite Lettering -->
            <g filter="url(#love-pencil-tooth)">
              <!-- Pass 1: Offset Cross-Hatch Graphite Shading -->
              <text x="444" y="198" text-anchor="middle" class="love-pencil-text love-pencil-hatch">LOVE</text>
              <text x="446" y="196" text-anchor="middle" class="love-pencil-text love-pencil-cross">LOVE</text>

              <!-- Pass 2: Airy Double Construction Pencil Outline -->
              <text x="438" y="191" text-anchor="middle" class="love-pencil-text love-pencil-ghost">LOVE</text>

              <!-- Pass 3: Primary Sculpted Hand-Drawn 2B Graphite Stroke -->
              <text x="440" y="194" text-anchor="middle" class="love-pencil-text love-pencil-main">LOVE</text>

              <!-- Impossible Ribbon Interlace Slashes & Hand-Drawn Crimson Heart inside O -->
              <path
                d="M276 150 C316 112, 376 102, 424 114"
                fill="none"
                stroke="#9e1b32"
                stroke-width="1.35"
                stroke-linecap="round"
                stroke-opacity="0.58"
                class="love-sketch-accent"
              />
              <path
                d="M348 138 C348 138 336 129 336 121 C336 116 340 113 344 113 C346.8 113 348 115.2 348 117 C348 115.2 349.2 113 352 113 C356 113 360 116 360 121 C360 129 348 138 348 138 Z"
                fill="#9e1b32"
                fill-opacity="0.72"
                stroke="#7c1428"
                stroke-width="0.9"
              />
              <!-- Tiny graphite star & swirl flourish past E -->
              <path
                d="M748 76 C776 62, 804 72, 796 92 C790 106, 766 104, 772 90"
                fill="none"
                stroke="#2b3040"
                stroke-width="1.15"
                stroke-linecap="round"
                stroke-opacity="0.55"
                class="love-sketch-accent"
              />
              <!-- Sketchy pencil underline swoop -->
              <path
                d="M116 218 C286 206, 520 228, 768 212"
                fill="none"
                stroke="#1e222e"
                stroke-width="1.3"
                stroke-linecap="round"
                stroke-opacity="0.46"
                class="love-sketch-accent"
              />
            </g>
          </svg>
        </h1>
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

      <!-- Interactive Palace Double-Door Gate (shown right before the tunnel opens) -->
      <div class="door-prompt-overlay" data-door-prompt hidden aria-live="polite">
        <div class="door-prompt-card" data-door-card>
          <p class="door-prompt-return" data-door-return hidden>
            You travelled the journey back and must open the door again.
          </p>
          <p class="door-prompt-eyebrow">Beyond this door</p>
          <h3 class="door-prompt-question">Proceed with Rick?</h3>
          <div class="door-prompt-actions">
            <button type="button" class="door-btn door-btn--yes" data-door-yes>Yes</button>
            <button type="button" class="door-btn door-btn--no" data-door-no>No</button>
          </div>
          <p class="door-prompt-msg" data-door-msg aria-live="polite"></p>
        </div>
      </div>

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

  // DOM Refs needed by atmosphere & finale callbacks
  const loveIntroEl = root.querySelector('[data-love-intro]') as HTMLElement;
  const journeyStageEl = root.querySelector('[data-journey-stage]') as HTMLElement;
  const depthDriverEl = root.querySelector('[data-depth-driver]') as HTMLElement;
  const auroraFinaleEl = root.querySelector('[data-aurora-finale]') as HTMLElement;
  const doorPromptEl = root.querySelector('[data-door-prompt]') as HTMLElement;
  const doorCardEl = root.querySelector('[data-door-card]') as HTMLElement;
  const doorReturnEl = root.querySelector('[data-door-return]') as HTMLElement;
  const doorMsgEl = root.querySelector('[data-door-msg]') as HTMLElement;
  const doorYesBtn = root.querySelector('[data-door-yes]') as HTMLButtonElement;
  const doorNoBtn = root.querySelector('[data-door-no]') as HTMLButtonElement;

  // Mount Living Relaxing LOVE Backdrop, Tangible Parallax Objects & Dancing Typography
  const loveAtmosphere = createLoveAtmosphere(loveIntroEl);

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
  let currentDuck = 1;
  let cubeRevealTriggered = false;
  let cubeRevealT = 0;
  let loveExitSmooth = 0;
  let bookRevealTriggered = false;
  let bookRevealT = 0;
  let cubeExitTriggered = false;
  let cubeExitT = 0;

  // Interactive Palace Double-Door gate right before entering the tunnel
  const DOOR_HOLD_P = 0.348;
  let doorOpen = false;
  let doorVisitedTunnel = false;
  let doorSwingT = 0;
  let doorShake = 0;
  let doorNoClickIndex = 0;
  let lastDoorShown = false;
  let rafId = 0;

  doorYesBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    doorOpen = true;
    doorNoClickIndex = 0;
    doorMsgEl.textContent = '';
    doorPromptEl.classList.remove('is-shaking');
    doorPromptEl.hidden = true;
    lastDoorShown = false;
    // Gently pull the viewer forward through the swinging golden doors into the tunnel
    const introH = loveIntroEl.offsetHeight || 0;
    const maxS = Math.max(1, depthDriverEl.offsetHeight - window.innerHeight);
    window.scrollTo({top: introH + maxS * 0.47, behavior: 'smooth'});
  });

  doorNoBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    doorShake = 1.0;
    const messages = env.DOOR_NO_MESSAGES;
    doorMsgEl.textContent = messages[doorNoClickIndex % messages.length];
    doorNoClickIndex = (doorNoClickIndex + 1) % messages.length;
    doorCardEl.classList.remove('is-shaking');
    void doorCardEl.offsetWidth;
    doorCardEl.classList.add('is-shaking');
  });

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

    // Gate scroll cleanly right in front of the palace double doors until she clicks Yes!
    const doorStopScroll = maxScroll * DOOR_HOLD_P;
    if (musicAwakened && !doorOpen && effectiveScroll > doorStopScroll) {
      // Gently hold scroll right at the door so clicking Yes never teleports past the tunnel
      if (effectiveScroll > doorStopScroll + 26) {
        window.scrollTo({top: loveIntroHeight + doorStopScroll + 4, behavior: 'auto'});
      }
    }
    const clampedTarget = Math.min(
      maxScroll,
      !doorOpen && musicAwakened ? Math.min(effectiveScroll, doorStopScroll) : effectiveScroll,
    );

    // Calmer, silkier scroll damping from tunnel exit through the 3D book so transitions & pages feel effortless
    const scrollDamp = lastProgress > 0.68 && lastProgress < 0.965 ? 10.5 : 9.2;
    smoothedScrollY += (clampedTarget - smoothedScrollY) * (1 - Math.exp(-scrollDamp * dt));
    const journeyProgress = Math.max(0, Math.min(1, smoothedScrollY / maxScroll));
    lastProgress = journeyProgress;

    // Track tunnel visit & re-close the door automatically when she scrolls back before it!
    if (journeyProgress >= 0.46) {
      doorVisitedTunnel = true;
    }
    if (doorOpen && journeyProgress <= 0.315) {
      doorOpen = false;
      doorNoClickIndex = 0;
      doorMsgEl.textContent = '';
    }
    if (doorOpen) {
      doorSwingT = Math.min(1, doorSwingT + dt / 1.15);
    } else {
      doorSwingT = Math.max(0, doorSwingT - dt / 0.85);
    }
    doorShake = Math.max(0, doorShake - dt * 1.55);

    const showDoorPrompt =
      musicAwakened &&
      !modalLocked &&
      !launchGateActive &&
      !doorOpen &&
      journeyProgress >= 0.328 &&
      journeyProgress <= 0.39;
    if (showDoorPrompt !== lastDoorShown) {
      lastDoorShown = showDoorPrompt;
      doorPromptEl.hidden = !showDoorPrompt;
      if (showDoorPrompt) {
        doorReturnEl.hidden = !doorVisitedTunnel;
      }
    }

    // Gently lower music volume inside the 3D book so page-flip sounds are clearly audible
    const inBookAudioZone = journeyProgress > 0.73 && journeyProgress < 0.962;
    const desiredDuck = inBookAudioZone ? 0.36 : 1.0;
    currentDuck += (desiredDuck - currentDuck) * (1 - Math.exp(-3.4 * dt));
    audio.setDuckFactor(currentDuck);

    const insideLoveIntro = window.scrollY < loveIntroHeight - 40;
    const insideLoveVisible = loveIntroEl.getBoundingClientRect().bottom > -120;

    // Self-playing Cube Entrance: fires once automatically when leaving LOVE (no choppy scroll clatter!)
    const triggerY = Math.max(0, loveIntroHeight - window.innerHeight * 0.62);
    const resetY = Math.max(0, loveIntroHeight - window.innerHeight * 1.15);
    if (!musicAwakened) {
      cubeRevealTriggered = false;
      cubeRevealT = 0;
      loveExitSmooth = 0;
    } else if (!cubeRevealTriggered && window.scrollY >= triggerY) {
      cubeRevealTriggered = true;
    } else if (cubeRevealTriggered && window.scrollY < resetY) {
      cubeRevealTriggered = false;
      cubeRevealT = 0;
    }

    if (cubeRevealTriggered) {
      cubeRevealT = Math.min(1, cubeRevealT + dt / 1.55);
      loveExitSmooth += (1 - loveExitSmooth) * (1 - Math.exp(-4.5 * dt));
    } else {
      cubeRevealT = Math.max(0, cubeRevealT - dt * 2.5);
      loveExitSmooth += (0 - loveExitSmooth) * (1 - Math.exp(-5.0 * dt));
    }

    loveIntroEl.style.setProperty('--love-exit', loveExitSmooth.toFixed(3));
    loveAtmosphere.tick(dt, sample, window.scrollY, insideLoveVisible);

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

    // Self-playing Book Arrival: once the user reaches the ripples sanctuary, the book glides down slowly by itself
    if (!musicAwakened || journeyProgress < 0.67) {
      bookRevealTriggered = false;
      bookRevealT = 0;
    } else if (!bookRevealTriggered && journeyProgress >= 0.70) {
      bookRevealTriggered = true;
    }
    if (bookRevealTriggered) {
      bookRevealT = Math.min(1, bookRevealT + dt / 1.95);
    }

    // Self-playing Book -> Cube Exit: once she passes the end of the book, the cube reforms smoothly by itself
    if (!musicAwakened || journeyProgress < 0.90) {
      cubeExitTriggered = false;
      cubeExitT = 0;
    } else if (!cubeExitTriggered && journeyProgress >= 0.952) {
      cubeExitTriggered = true;
    }
    if (cubeExitTriggered) {
      cubeExitT = Math.min(1, cubeExitT + dt / 1.95);
    }

    // Pause 3D world ticks only when fully covered by the ending sky (still renders on resize/scroll)
    if (!insideEnding || endingRect.top > 0) {
      journeyWorld.renderTick(
        now,
        dt,
        sample,
        journeyProgress,
        musicAwakened,
        cubeRevealT,
        bookRevealT,
        {
          cubeExitProgress: cubeExitTriggered ? cubeExitT : undefined,
          doorSwing: doorSwingT,
          doorShake,
        },
      );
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
