import {HarmonicAudioEngine} from './audio/harmonicSynth.ts';
import {unlockPageFlipAudio} from './audio/pageFlipSound.ts';
import {WaveformEngine} from './audio/waveformEngine.ts';
import {resolveAssetUrl} from './config/assets.ts';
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

function animateLoveHandwriting(section: HTMLElement): void {
  const svg = section.querySelector<SVGSVGElement>('[data-love-pencil-svg]');
  const hand = svg?.querySelector<SVGGElement>('[data-love-pencil-hand]');
  const handImage = hand?.querySelector<SVGImageElement>('[data-love-flower-hand]');
  const bloomLayer = svg?.querySelector<SVGGElement>('[data-love-bloom-layer]');
  const mainPaths = svg
    ? Array.from(svg.querySelectorAll<SVGPathElement>('.love-pencil-letter-main path'))
    : [];
  const underPaths = svg
    ? Array.from(svg.querySelectorAll<SVGPathElement>('.love-pencil-letter-under path'))
    : [];
  const underline = svg?.querySelector<SVGPathElement>('.love-pencil-underline');

  if (
    !svg ||
    !hand ||
    !handImage ||
    !bloomLayer ||
    !underline ||
    mainPaths.length === 0 ||
    mainPaths.length !== underPaths.length
  ) {
    throw new Error('LOVE handwriting animation markup is incomplete.');
  }

  const viewBoxWidth = svg.viewBox.baseVal.width;
  const displayScale = Math.max(0.001, svg.getBoundingClientRect().width / viewBoxWidth);
  const handHeightPixels = Math.max(76, Math.min(112, svg.getBoundingClientRect().width * 0.14));
  const handHeight = handHeightPixels / displayScale;
  const handWidth = (handHeight * 591) / 1413;
  handImage.setAttribute('width', handWidth.toFixed(2));
  handImage.setAttribute('height', handHeight.toFixed(2));
  handImage.setAttribute('x', (-handWidth * 0.65).toFixed(2));
  handImage.setAttribute('y', (-handHeight * 0.11).toFixed(2));

  type FlowerMarker = {distance: number; element: SVGGElement};
  const flowerSize = Math.max(14, Math.min(26, 10 / displayScale));
  const flowerSpacing = Math.max(18, flowerSize * 1.15);
  const addFlowerMarkers = (path: SVGPathElement, length: number): FlowerMarker[] => {
    const flowers: FlowerMarker[] = [];
    for (let distance = flowerSpacing * 0.55; distance < length; distance += flowerSpacing) {
      const point = path.getPointAtLength(distance);
      const before = path.getPointAtLength(Math.max(0, distance - 1));
      const after = path.getPointAtLength(Math.min(length, distance + 1));
      const angle =
        Math.atan2(after.y - before.y, after.x - before.x) * (180 / Math.PI);
      const marker = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      marker.classList.add('love-bloom-marker');
      marker.setAttribute(
        'transform',
        `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)}) rotate(${angle.toFixed(2)})`,
      );
      const bloom = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      bloom.setAttribute('href', '#love-flower-bloom');
      bloom.setAttribute('x', (-flowerSize / 2).toFixed(2));
      bloom.setAttribute('y', (-flowerSize / 2).toFixed(2));
      bloom.setAttribute('width', flowerSize.toFixed(2));
      bloom.setAttribute('height', flowerSize.toFixed(2));
      marker.appendChild(bloom);
      bloomLayer.appendChild(marker);
      flowers.push({distance, element: marker});
    }
    return flowers;
  };

  const letterStrokes = mainPaths.map((path, index) => {
    const length = path.getTotalLength();
    return {
      path,
      underPath: underPaths[index],
      length,
      flowers: addFlowerMarkers(path, length),
    };
  });
  const underlineLength = underline.getTotalLength();
  const underlineFlowers = addFlowerMarkers(underline, underlineLength);
  const allFlowerMarkers = [
    ...letterStrokes.flatMap((stroke) => stroke.flowers),
    ...underlineFlowers,
  ];
  const strokes = [...letterStrokes.map((stroke) => stroke.path), underline];
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReducedMotion) {
    for (const path of strokes) {
      path.style.strokeDasharray = 'none';
      path.style.strokeDashoffset = '0';
    }
    for (const path of underPaths) {
      path.style.strokeDasharray = 'none';
      path.style.strokeDashoffset = '0';
    }
    allFlowerMarkers.forEach((marker) => marker.element.classList.add('is-visible'));
    hand.style.opacity = '0';
    return;
  }

  type HandPoint = {x: number; y: number};
  type MotionSegment =
    | {
        kind: 'draw';
        path: SVGPathElement;
        length: number;
        flowers: FlowerMarker[];
        start: number;
        duration: number;
      }
    | {kind: 'travel'; from: HandPoint; to: HandPoint; start: number; duration: number};
  const segments: MotionSegment[] = [];
  let elapsed = 0;
  let handPosition: HandPoint | null = null;

  const animateStroke = (path: SVGPathElement, length: number, start: number, duration: number) => {
    path.style.strokeDasharray = String(length);
    path.style.strokeDashoffset = String(length);
    path.animate(
      [{strokeDashoffset: length}, {strokeDashoffset: 0}],
      {duration, delay: start, fill: 'forwards', easing: 'linear'},
    );
  };

  const travelTo = (to: HandPoint) => {
    if (!handPosition) {
      handPosition = to;
      return;
    }

    const distance = Math.hypot(to.x - handPosition.x, to.y - handPosition.y);
    const duration = Math.min(280, Math.max(120, distance * 0.9));
    segments.push({kind: 'travel', from: handPosition, to, start: elapsed, duration});
    elapsed += duration;
    handPosition = to;
  };

  for (const stroke of letterStrokes) {
    const startPoint = stroke.path.getPointAtLength(0);
    travelTo({x: startPoint.x, y: startPoint.y});
    const duration = Math.max(180, stroke.length * 2.1);
    animateStroke(stroke.path, stroke.length, elapsed, duration);
    animateStroke(stroke.underPath, stroke.length, elapsed, duration);
    segments.push({
      kind: 'draw',
      path: stroke.path,
      length: stroke.length,
      flowers: stroke.flowers,
      start: elapsed,
      duration,
    });
    elapsed += duration;
    const endPoint = stroke.path.getPointAtLength(stroke.length);
    handPosition = {x: endPoint.x, y: endPoint.y};
  }

  elapsed += 90;
  const underlineStartPoint = underline.getPointAtLength(0);
  travelTo({x: underlineStartPoint.x, y: underlineStartPoint.y});
  elapsed += 70;
  const underlineStart = elapsed;
  const underlineDuration = 650;
  animateStroke(underline, underlineLength, underlineStart, underlineDuration);
  segments.push({
    kind: 'draw',
    path: underline,
    length: underlineLength,
    flowers: underlineFlowers,
    start: underlineStart,
    duration: underlineDuration,
  });

  const startedAt = performance.now();
  const finishAt = underlineStart + underlineDuration;
  const initialPoint = mainPaths[0].getPointAtLength(0);
  hand.setAttribute(
    'transform',
    `translate(${initialPoint.x.toFixed(2)} ${initialPoint.y.toFixed(2)})`,
  );
  hand.style.opacity = '1';
  const moveHand = (now: number) => {
    const time = now - startedAt;
    if (time >= finishAt) {
      hand.style.opacity = '0';
      return;
    }

    const activeStroke = segments.find(
      (segment) => time >= segment.start && time < segment.start + segment.duration,
    );
    if (activeStroke) {
      const progress = (time - activeStroke.start) / activeStroke.duration;
      let point: HandPoint;
      if (activeStroke.kind === 'draw') {
        const distance = progress * activeStroke.length;
        point = activeStroke.path.getPointAtLength(distance);
        for (const flower of activeStroke.flowers) {
          if (distance >= flower.distance) {
            flower.element.classList.add('is-visible');
          }
        }
      } else {
        const eased = progress * progress * (3 - 2 * progress);
        point = {
          x: activeStroke.from.x + (activeStroke.to.x - activeStroke.from.x) * eased,
          y: activeStroke.from.y + (activeStroke.to.y - activeStroke.from.y) * eased,
        };
      }
      hand.setAttribute(
        'transform',
        `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)})`,
      );
    }

    requestAnimationFrame(moveHand);
  };

  requestAnimationFrame(moveHand);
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
          <svg class="love-pencil-svg" data-love-pencil-svg viewBox="0 0 880 260" role="img" aria-hidden="true" focusable="false">
            <defs>
              <filter id="love-pencil-tooth" x="-8%" y="-14%" width="116%" height="128%">
                <feTurbulence type="fractalNoise" baseFrequency="0.048" numOctaves="3" seed="7" result="noise" />
                <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.35" xChannelSelector="R" yChannelSelector="G" />
              </filter>
                <symbol id="love-flower-bloom" viewBox="-12 -12 24 24">
                  <path d="M-3 5 C-9 1 -11 4 -10 8 C-6 11 -3 9 -2 6 Z" fill="#5f8a52" />
                  <path d="M3 5 C9 1 11 4 10 8 C6 11 3 9 2 6 Z" fill="#719a5e" />
                  <g fill="#e75b73" stroke="#a5314b" stroke-width="0.65">
                    <ellipse cx="0" cy="-5.7" rx="3.2" ry="5.3" />
                    <ellipse cx="0" cy="-5.7" rx="3.2" ry="5.3" transform="rotate(60)" />
                    <ellipse cx="0" cy="-5.7" rx="3.2" ry="5.3" transform="rotate(120)" />
                    <ellipse cx="0" cy="-5.7" rx="3.2" ry="5.3" transform="rotate(180)" />
                    <ellipse cx="0" cy="-5.7" rx="3.2" ry="5.3" transform="rotate(240)" />
                    <ellipse cx="0" cy="-5.7" rx="3.2" ry="5.3" transform="rotate(300)" />
                  </g>
                  <path d="M-3.1 0 C-3 -3 1 -4 3 -1 C5 2 1 4 -1 2 C-2 1 0 0 1 1" fill="#c93f59" />
                  <circle cx="0" cy="0" r="1.65" fill="#f7d27b" />
                </symbol>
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

            <!-- Floral vines trace the letter strokes -->
            <g class="love-pencil-lettering" filter="url(#love-pencil-tooth)">
              <g class="love-pencil-letter-under" transform="translate(2 1.5)">
                <path d="M132 72 C129 98 135 119 130 143 C127 158 132 174 129 185 C158 181 181 189 211 183 C222 181 231 183 241 180" />
                <path d="M350 70 C330 70 315 82 307 99 C298 117 299 142 307 160 C315 177 330 185 348 186 C369 187 386 175 396 157 C405 140 405 117 398 99 C390 81 374 71 356 70 C354 70 352 70 350 70 Z" />
                <path d="M458 74 C474 106 487 143 502 168 C507 178 513 186 521 190 C531 178 537 162 544 146 C559 113 576 88 593 72" />
                <path d="M640 74 C644 97 638 119 641 143 C644 158 639 173 642 186" />
                <path d="M640 76 C673 73 706 76 739 71" />
                <path d="M642 128 C664 124 688 129 713 124" />
                <path d="M642 186 C674 181 706 188 742 181" />
              </g>
              <g class="love-pencil-letter-main">
                <path d="M129 70 C126 96 132 117 127 141 C124 158 129 171 126 182 C155 178 179 186 209 180 C220 178 230 180 238 177" />
                <path d="M347 68 C327 68 312 80 304 97 C295 115 296 140 304 158 C312 175 327 183 345 184 C366 185 383 173 393 155 C402 138 402 115 395 97 C387 79 371 69 353 68 C351 68 349 68 347 68 Z" />
                <path d="M455 72 C471 104 484 141 499 166 C504 176 510 184 518 188 C528 176 534 160 541 144 C556 111 573 86 590 70" />
                <path d="M637 72 C641 95 635 117 638 141 C641 156 636 171 639 184" />
                <path d="M637 74 C670 71 703 74 736 69" />
                <path d="M639 126 C661 122 685 127 710 122" />
                <path d="M639 184 C671 179 703 186 739 179" />
              </g>

              <!-- Ribbon interlace and a crimson heart inside the O -->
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
              <!-- Tiny flourish past E -->
              <path
                d="M748 76 C776 62, 804 72, 796 92 C790 106, 766 104, 772 90"
                fill="none"
                stroke="#2b3040"
                stroke-width="1.15"
                stroke-linecap="round"
                stroke-opacity="0.55"
                class="love-sketch-accent"
              />
              <!-- Floral underline swoop -->
              <path
                d="M116 218 C286 206, 520 228, 768 212"
                fill="none"
                stroke="#1e222e"
                stroke-width="1.3"
                stroke-linecap="round"
                stroke-opacity="0.46"
                class="love-pencil-underline"
              />
            </g>
            <g data-love-bloom-layer aria-hidden="true"></g>
            <g class="love-pencil-hand" data-love-pencil-hand aria-hidden="true">
              <image data-love-flower-hand href="" preserveAspectRatio="none" />
            </g>
          </svg>
        </h1>
        <div class="stories-container" data-love-stories></div>
        <div class="love-intro-cue">
          <span>BABY AM HAPPY 💝🥰 KEEP SCROLLING.</span>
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
          <p class="door-prompt-eyebrow">\\\\WAIT//</p>
          <h3 class="door-prompt-question">Do you love Rick?</h3>
          <div class="door-prompt-actions">
            <button type="button" class="door-btn door-btn--yes" data-door-yes>Yes 💯</button>
            <button type="button" class="door-btn door-btn--no" data-door-no>Nyenye</button>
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

  const flowerHandImage = root.querySelector<SVGImageElement>('[data-love-flower-hand]');
  const flowerHandUrl = resolveAssetUrl('files', 'love-hand-flower');
  if (!flowerHandImage || !flowerHandUrl) {
    throw new Error('The LOVE flower-hand image asset is missing.');
  }
  flowerHandImage.setAttribute('href', flowerHandUrl);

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

  // Background audio takeover state (smooth progressive fade + resume from paused position)
  let mediaTakeoverActive = false;
  let bgPausedByEndingMedia = false;
  let bgManualPause = false;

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
    onMediaTakeover: (active) => {
      if (active) {
        mediaTakeoverActive = true;
        if (!bgManualPause && audio.getPlaying()) {
          bgPausedByEndingMedia = true;
        }
      } else {
        mediaTakeoverActive = false;
        if (bgPausedByEndingMedia && !bgManualPause) {
          bgPausedByEndingMedia = false;
          if (!audio.getPlaying()) {
            audio.play();
          }
        }
      }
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
    onUnlockComplete: () => {
      animateLoveHandwriting(loveIntroEl);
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
    if (audio.getPlaying()) {
      bgManualPause = true;
      bgPausedByEndingMedia = false;
      audio.pause();
    } else {
      bgManualPause = false;
      bgPausedByEndingMedia = false;
      if (endingFinale.isMediaPlaying()) {
        endingFinale.pauseMedia();
      }
      audio.play();
    }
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

    // Consistent, silky scroll damping across the entire journey (no sudden speed stall between stages)
    const scrollDamp = 9.5;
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

    // Progressively fade website music down during ending media takeover (or gently inside the 3D book),
    // pausing cleanly once quiet and swelling smoothly back up from the exact timestamp when returning.
    const inBookAudioZone = journeyProgress > 0.73 && journeyProgress < 0.962;
    const desiredDuck = mediaTakeoverActive ? 0.0 : inBookAudioZone ? 0.36 : 1.0;
    const duckRate = mediaTakeoverActive ? 3.2 : 1.8;
    currentDuck += (desiredDuck - currentDuck) * (1 - Math.exp(-duckRate * dt));
    audio.setDuckFactor(currentDuck);
    if (mediaTakeoverActive && bgPausedByEndingMedia && currentDuck <= 0.015 && audio.getPlaying()) {
      audio.pause();
    }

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

    // Self-playing Book Arrival: trigger AFTER the tunnel exit doors open and reveal the Sanctuary Wall
    if (!musicAwakened || journeyProgress < 0.73) {
      bookRevealTriggered = false;
      bookRevealT = 0;
    } else if (!bookRevealTriggered && journeyProgress >= 0.768) {
      bookRevealTriggered = true;
    }
    if (bookRevealTriggered) {
      bookRevealT = Math.min(1, bookRevealT + dt / 1.75);
    }

    // Self-playing Exit Choreography:
    // Last cover closes -> book flies away -> walk through wall -> cube closes -> camera orbits into poem
    if (!musicAwakened || journeyProgress < 0.90) {
      cubeExitTriggered = false;
      cubeExitT = 0;
    } else if (!cubeExitTriggered && journeyProgress >= 0.958) {
      cubeExitTriggered = true;
    }
    if (cubeExitTriggered) {
      cubeExitT = Math.min(1, cubeExitT + dt / 4.6);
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
