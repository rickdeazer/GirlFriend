import {drawBloodHeart, drawCrimsonRose, drawInkKnot} from '../art/crimsonInkArt.ts';
import type {WaveformSample} from '../audio/waveformEngine.ts';
import {getAppEnv} from '../config/appEnv.ts';
import {createHeartFinale3D} from '../three/heartFinale3d.ts';
import {createEndingMediaSanctuary} from './endingMediaSanctuary.ts';

export interface EndingFinaleController {
  element: HTMLElement;
  tick: (dt: number, sample: WaveformSample, isVisible: boolean) => void;
  pauseMedia: () => void;
  isMediaPlaying: () => boolean;
  destroy: () => void;
}

interface Star {
  x: number;
  y: number;
  r: number;
  baseAlpha: number;
  phase: number;
  speed: number;
  color: string;
}

interface Lantern {
  x: number;
  y: number;
  vy: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  size: number;
  hue: 'gold' | 'rose' | 'ivory';
  note?: string;
  alpha: number;
  age: number;
  maxAge: number;
  isSpecial: boolean;
}

interface FireSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  drag: number;
  gravity: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
}

interface HeartBloom {
  // 0: Scattered garden bed (normalized -1..1 relative to canvas half-size)
  sx: number;
  sy: number;
  sRot: number;
  // 1: Crisp serif letter "I" (unit space)
  ix: number;
  iy: number;
  rankI: number; // 0 = top serif -> 1 = bottom serif (builds top-to-bottom!)
  // 2: Lush botanical Heart wreath (unit space)
  hx: number;
  hy: number;
  rankH: number; // 0 = top lobes -> 1 = bottom tip (builds top-to-bottom!)
  // 3: Graceful sweeping letter "U" (unit space)
  ux: number;
  uy: number;
  rankU: number; // 0 = top tips -> 1 = bottom bowl (builds top-to-bottom!)
  layer: number; // 0 = leaf, 1 = outer ring, 2 = inner layer, 3 = accent bud
  spriteIdx: number;
  size: number;
  baseRot: number;
  leafRot: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  jitterSeed: number;
  angleParam: number; // 0..2PI for ripple wave
}

interface FloatingPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  color: string;
  alpha: number;
  phase: number;
  life: number;
  maxLife: number;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pad2(n: number): string {
  return String(Math.floor(Math.max(0, n))).padStart(2, '0');
}

/**
 * Grand Finale Twilight Stage:
 * - Cohesive obsidian-to-plum living Canvas 2D twilight sky (no mismatched stock space photo)
 * - Open sky window where 160+ stars converge into a connected constellation heart framing R ♥ M
 * - Restrained, sculptural, shadow-free engraved brass trigger button
 * - Architectural hairline chronometer monolith (no boxed cards or circular gauges)
 * - Wax-sealed closing keepsake envelope & letter leading to the interactive 3D sculpted heart
 */
export function createEndingFinale(callbacks: {
  onReplayTop: () => void;
  onJumpToBook: () => void;
  onMediaTakeover?: (active: boolean) => void;
}): EndingFinaleController {
  const env = getAppEnv();
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const section = document.createElement('section');
  section.id = 'finale';
  section.className = 'ending-finale-section';
  section.setAttribute('data-ending-section', '');
  section.setAttribute('aria-label', `${env.ENDING_HEADLINE_LEAD} ${env.ENDING_HEADLINE_ACCENT}`);

  const anniversaryMs = new Date(env.ANNIVERSARY_DATE_ISO).getTime();
  const hasValidTimer = env.ENDING_SHOW_TIMER && Number.isFinite(anniversaryMs);

  const letterParagraphs = env.ENDING_FINAL_LETTER_BODY.map(
    (para) => `<p class="ending-letter-p">${escapeHtml(para)}</p>`,
  ).join('');

  section.innerHTML = `
    <canvas class="ending-sky-canvas" data-ending-canvas aria-hidden="true"></canvas>
    <div class="ending-sky-scrim" aria-hidden="true"></div>

    <div class="ending-stage-inner">
      <!-- Dedicated full-viewport scroll stage: Scattered Flowers -> I -> Heart -> U (zero circle, zero overlying text) -->
      <div class="ending-flower-stage" data-flower-track aria-label="Scroll to watch the flowers form I, a heart, and U">
        <div class="ending-flower-sticky" data-heart-window>
          <canvas class="ending-flower-canvas" data-flower-canvas aria-hidden="true"></canvas>
        </div>
      </div>

      <!-- All finale text comes cleanly AFTER the flower stage and pushes the U cleanly upward -->
      <div class="ending-after-heart" data-ending-hero>
        <span class="ending-eyebrow">${escapeHtml(env.ENDING_EYEBROW)}</span>
        <h2 class="ending-headline">
          <strong class="ending-headline-lead">${escapeHtml(env.ENDING_HEADLINE_LEAD)}</strong>
          <em class="ending-headline-accent">${escapeHtml(env.ENDING_HEADLINE_ACCENT)}</em>
        </h2>

        <p class="ending-subtitle">${escapeHtml(env.ENDING_SUBTITLE)}</p>
      </div>

      ${
        hasValidTimer
          ? `
        <div class="ending-chronometer" data-ending-timer aria-label="Time together">
          <span class="ending-timer-label">${escapeHtml(env.ENDING_TIMER_LABEL)}</span>
          <div class="ending-chrono-strip">
            <div class="ending-chrono-unit">
              <span class="ending-timer-num" data-t-days>00</span>
              <span class="ending-timer-unit-label">days</span>
            </div>
            <span class="ending-chrono-sep" aria-hidden="true"></span>
            <div class="ending-chrono-unit">
              <span class="ending-timer-num" data-t-hours>00</span>
              <span class="ending-timer-unit-label">hours</span>
            </div>
            <span class="ending-chrono-sep" aria-hidden="true"></span>
            <div class="ending-chrono-unit">
              <span class="ending-timer-num" data-t-mins>00</span>
              <span class="ending-timer-unit-label">minutes</span>
            </div>
            <span class="ending-chrono-sep" aria-hidden="true"></span>
            <div class="ending-chrono-unit">
              <span class="ending-timer-num" data-t-secs>00</span>
              <span class="ending-timer-unit-label">seconds</span>
            </div>
          </div>
          <div class="ending-chrono-rule" aria-hidden="true">
            <span class="ending-chrono-progress" data-chrono-progress></span>
            <span class="ending-chrono-diamond" data-chrono-diamond></span>
          </div>
        </div>
      `
          : ''
      }

      <!-- Interactive Wax-Sealed Final Keepsake Note -->
      <div class="ending-keepsake-wrap" data-keepsake-wrap>
        <p class="ending-seal-heading">${escapeHtml(env.ENDING_SEAL_TITLE)}</p>

        <button type="button" class="ending-envelope" data-envelope-btn aria-expanded="false">
          <span class="ending-envelope-flap" aria-hidden="true"></span>
          <span class="ending-envelope-seal">
            <canvas class="ending-seal-canvas" data-envelope-seal width="96" height="96" aria-hidden="true"></canvas>
          </span>
          <span class="ending-envelope-caption">Open and Read</span>
        </button>

        <article class="ending-letter-card" data-letter-card hidden aria-live="polite">
          <div class="ending-letter-top-art">
            <canvas class="ending-letter-rose" data-letter-rose width="120" height="140" aria-hidden="true"></canvas>
          </div>
          <p class="ending-letter-salutation">${escapeHtml(env.ENDING_FINAL_LETTER_SALUTATION)}</p>
          <div class="ending-letter-body">${letterParagraphs}</div>
          <p class="ending-letter-sign">${escapeHtml(env.ENDING_FINAL_LETTER_SIGN)}</p>
          <div class="ending-letter-knot">
            <img id="Rickimage" src="./src/assets/images/love_you_mish1.png">
          </div>
        </article>
      </div>

      <!-- Show-Stopping Interactive 3D Sculpted Love Heart -->
      <div class="ending-heart3d-showcase" data-heart3d-showcase aria-label="Interactive 3D Heart">
        <div class="ending-heart3d-stage">
          <div class="ending-heart3d-mount" data-heart3d-mount></div>

          <!-- Realistic feathered arrow streaking across the heart carrying I LOVE YOU MISH -->
          <div class="cupid-arrow-track" data-cupid-arrow aria-live="polite" aria-hidden="true">
            <svg class="cupid-arrow-svg" viewBox="0 0 820 120" focusable="false">
              <defs>
                <linearGradient id="arrow-shaft-wood" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#a16236" />
                  <stop offset="45%" stop-color="#6b3818" />
                  <stop offset="100%" stop-color="#3b1d0b" />
                </linearGradient>
                <linearGradient id="arrow-gold-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#fff4c4" />
                  <stop offset="45%" stop-color="#eab354" />
                  <stop offset="100%" stop-color="#9a6418" />
                </linearGradient>
                <linearGradient id="arrow-blade-grad" x1="0" y1="0" x2="1" y2="0.4">
                  <stop offset="0%" stop-color="#9e1b32" />
                  <stop offset="50%" stop-color="#f43f5e" />
                  <stop offset="100%" stop-color="#fde68a" />
                </linearGradient>
                <linearGradient id="arrow-feather-top" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#fff7ed" />
                  <stop offset="55%" stop-color="#fda4af" />
                  <stop offset="100%" stop-color="#be123c" />
                </linearGradient>
                <linearGradient id="arrow-banner-silk" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stop-color="#5c0b1e" stop-opacity="0.94" />
                  <stop offset="50%" stop-color="#8f1530" stop-opacity="0.96" />
                  <stop offset="100%" stop-color="#5c0b1e" stop-opacity="0.94" />
                </linearGradient>
                <filter id="arrow-glow" x="-15%" y="-35%" width="130%" height="170%">
                  <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#fb7185" flood-opacity="0.58" />
                </filter>
              </defs>

              <g filter="url(#arrow-glow)">
                <path d="M18,54 C42,24 98,18 148,50 L118,56 L30,56 Z" fill="url(#arrow-feather-top)" />
                <path d="M18,66 C42,96 98,102 148,70 L118,64 L30,64 Z" fill="url(#arrow-feather-top)" />
                <g stroke="rgba(90, 12, 32, 0.55)" stroke-width="1.2">
                  <line x1="46" y1="34" x2="54" y2="54" />
                  <line x1="66" y1="28" x2="74" y2="54" />
                  <line x1="88" y1="27" x2="96" y2="54" />
                  <line x1="110" y1="33" x2="116" y2="54" />
                  <line x1="46" y1="86" x2="54" y2="66" />
                  <line x1="66" y1="92" x2="74" y2="66" />
                  <line x1="88" y1="93" x2="96" y2="66" />
                  <line x1="110" y1="87" x2="116" y2="66" />
                </g>

                <rect x="8" y="53" width="14" height="14" rx="4" fill="url(#arrow-gold-grad)" />
                <rect x="142" y="53" width="8" height="14" rx="2" fill="url(#arrow-gold-grad)" />

                <rect x="16" y="55" width="714" height="10" rx="5" fill="url(#arrow-shaft-wood)" />
                <line x1="20" y1="57.5" x2="722" y2="57.5" stroke="rgba(255, 232, 200, 0.42)" stroke-width="1.5" />

                <path
                  d="M174,36 L658,36 C672,36 672,84 658,84 L174,84 C162,84 162,36 174,36 Z"
                  fill="url(#arrow-banner-silk)"
                  stroke="url(#arrow-gold-grad)"
                  stroke-width="2"
                />
                <rect x="166" y="51" width="10" height="18" rx="3" fill="url(#arrow-gold-grad)" />
                <rect x="656" y="51" width="10" height="18" rx="3" fill="url(#arrow-gold-grad)" />

                <text
                  data-arrow-text
                  x="416"
                  y="69"
                  text-anchor="middle"
                  fill="#fff7db"
                  font-family="Fraunces, Cormorant, Georgia, serif"
                  font-weight="700"
                  font-size="31"
                  letter-spacing="5"
                >I Rick</text>

                <rect x="716" y="51" width="18" height="18" rx="3" fill="url(#arrow-gold-grad)" />

                <path d="M726,60 L712,26 L806,60 L712,94 Z" fill="url(#arrow-blade-grad)" stroke="#fff4c4" stroke-width="1.4" />
                <path d="M726,60 L806,60 L716,44 Z" fill="rgba(255, 252, 240, 0.32)" />
                <line x1="726" y1="60" x2="806" y2="60" stroke="#fffbeb" stroke-width="1.2" opacity="0.7" />
              </g>
            </svg>
          </div>
        </div>

        <p class="ending-heart3d-caption" data-heart3d-caption>Touch this heart</p>
        <span class="ending-heart3d-hint" data-heart3d-hint>Drag to turn</span>
      </div>

      <!-- Ambient Screening Room (All Site Videos) & Sequential Song Listening Lounge -->
      <div class="ending-media-mount" data-media-sanctuary-mount></div>

      <!-- Quiet Editorial Footer Navigation -->
      <footer class="ending-footer">
        <div class="ending-footer-links">
          <button type="button" class="ending-text-btn" data-jump-book>OPEN LOVE DIARY</button>
          <span class="ending-footer-dot" aria-hidden="true">·</span>
          <button type="button" class="ending-text-btn" data-replay-top>NKWENCHETE! 💕🙈 &uarr;</button>
        </div>
        <div class="ending-cuboid-stage" aria-label="In love with a counselling psychologist. Made with love by Rick. Visit Rick at rickdeazer.com.">
          <div class="ending-cuboid">
            <span class="ending-cuboid-face ending-cuboid-face--front">In love with a counselling psychologist</span>
            <span class="ending-cuboid-face ending-cuboid-face--top">Made with love by Rick</span>
            <a
              href="https://rickdeazer.com"
              target="_blank"
              rel="noopener noreferrer"
              class="ending-cuboid-face ending-cuboid-face--back ending-cuboid-link"
              aria-label="Visit Rick portfolio at rickdeazer.com"
            >Visit Rick <span aria-hidden="true">&nearr;</span></a>
            <span class="ending-cuboid-face ending-cuboid-face--bottom">Made with love by Rick</span>
          </div>
        </div>
      </footer>
    </div>
  `;

  // Render hand-drawn crimson-ink illustrations on the envelope & final letter
  const paintInk = (
    selector: string,
    w: number,
    h: number,
    drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  ) => {
    const c = section.querySelector(selector) as HTMLCanvasElement | null;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr;
    c.height = h * dpr;
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    const cCtx = c.getContext('2d');
    if (cCtx) {
      cCtx.scale(dpr, dpr);
      drawFn(cCtx, w, h);
    }
  };

  paintInk('[data-envelope-seal]', 68, 68, (c, w, h) => {
    drawBloodHeart(c, w * 0.5, h * 0.44, 19, {showInitial: false, lightPaper: false});
  });
  paintInk('[data-letter-rose]', 92, 112, (c, w, h) => {
    drawCrimsonRose(c, w * 0.5, h * 0.46, 34, true);
  });
  paintInk('[data-letter-knot]', 112, 52, (c, w, h) => {
    drawInkKnot(c, w * 0.5, h * 0.5, 38, true);
  });

  // Wire elements
  const flowerTrackEl = section.querySelector('[data-flower-track]') as HTMLElement | null;
  const heartWindowEl = section.querySelector('[data-heart-window]') as HTMLElement | null;
  const flowerCanvas = section.querySelector('[data-flower-canvas]') as HTMLCanvasElement | null;
  const fCtx = flowerCanvas ? flowerCanvas.getContext('2d') : null;
  const chronoProgressEl = section.querySelector('[data-chrono-progress]') as HTMLElement | null;
  const chronoDiamondEl = section.querySelector('[data-chrono-diamond]') as HTMLElement | null;
  const envelopeBtn = section.querySelector('[data-envelope-btn]') as HTMLButtonElement;
  const letterCard = section.querySelector('[data-letter-card]') as HTMLElement;
  const jumpBookBtn = section.querySelector('[data-jump-book]') as HTMLButtonElement;
  const replayTopBtn = section.querySelector('[data-replay-top]') as HTMLButtonElement;
  const heartMount = section.querySelector('[data-heart3d-mount]') as HTMLElement;
  const heartArrow = section.querySelector('[data-cupid-arrow]') as HTMLElement | null;
  const heartArrowText = section.querySelector('[data-arrow-text]') as SVGTextElement | null;
  const heartCaption = section.querySelector('[data-heart3d-caption]') as HTMLElement | null;
  const heartHint = section.querySelector('[data-heart3d-hint]') as HTMLElement | null;
  const mediaMount = section.querySelector('[data-media-sanctuary-mount]') as HTMLElement | null;

  const mediaSanctuary = createEndingMediaSanctuary({
    videos: env.ENDING_VIDEOS,
    songs: env.ENDING_SONGS,
    defaultVolume: env.AUDIO_DEFAULT_VOLUME,
    onMediaTakeover: (active) => {
      callbacks.onMediaTakeover?.(active);
    },
  });
  mediaMount?.appendChild(mediaSanctuary.element);

  const arrowMessages = ['I Rick', 'Loves You Mish', 'So so much'];
  let arrowStage = 0;
  let arrowQueue: string[] = [];
  let arrowFlying = false;
  let arrowFallbackTimer: number | null = null;

  const finishArrowFlight = () => {
    if (arrowFallbackTimer !== null) {
      window.clearTimeout(arrowFallbackTimer);
      arrowFallbackTimer = null;
    }
    arrowFlying = false;
    if (heartArrow) {
      heartArrow.classList.remove('is-flying');
      heartArrow.setAttribute('aria-hidden', 'true');
    }
    if (arrowQueue.length > 0) {
      window.setTimeout(launchNextArrow, 180);
    }
  };

  const launchNextArrow = () => {
    if (arrowFlying || arrowQueue.length === 0 || !heartArrow) return;
    const nextMsg = arrowQueue.shift();
    if (!nextMsg) return;
    arrowFlying = true;
    if (heartArrowText) {
      heartArrowText.textContent = nextMsg;
      heartArrowText.setAttribute(
        'font-size',
        nextMsg.length > 12 ? '29' : '34',
      );
    }
    heartArrow.setAttribute('aria-hidden', 'false');
    heartArrow.classList.remove('is-flying');
    void heartArrow.offsetWidth;
    heartArrow.classList.add('is-flying');
    arrowFallbackTimer = window.setTimeout(finishArrowFlight, 5600);
  };

  heartArrow?.addEventListener('animationend', finishArrowFlight);

  const heart3d = createHeartFinale3D(heartMount, {
    onTap: () => {
      const idx = arrowStage % arrowMessages.length;
      arrowStage += 1;
      arrowQueue.push(arrowMessages[idx]);
      launchNextArrow();

      if (heartCaption) {
        if (idx === 0) {
          heartCaption.textContent = 'Click again…';
          heartCaption.classList.add('is-unlocked');
        } else if (idx === 1) {
          heartCaption.textContent = 'One last click…';
          heartCaption.classList.add('is-unlocked');
        } else {
          heartCaption.textContent = 'My heart, always yours';
          heartCaption.classList.add('is-unlocked');
        }
      }
      if (heartHint) {
        heartHint.textContent = '';
      }
    },
    onReset: () => {
      arrowQueue = [];
      arrowStage = 0;
      arrowFlying = false;
      if (arrowFallbackTimer !== null) {
        window.clearTimeout(arrowFallbackTimer);
        arrowFallbackTimer = null;
      }
      if (heartArrow) {
        heartArrow.setAttribute('aria-hidden', 'true');
        heartArrow.classList.remove('is-flying');
      }
      if (heartCaption) {
        heartCaption.textContent = 'A Precious Love..🤍';
        heartCaption.classList.remove('is-unlocked');
      }
      if (heartHint) {
        heartHint.textContent = 'Drag to turn';
      }
    },
  });

  const tDays = section.querySelector('[data-t-days]') as HTMLElement | null;
  const tHours = section.querySelector('[data-t-hours]') as HTMLElement | null;
  const tMins = section.querySelector('[data-t-mins]') as HTMLElement | null;
  const tSecs = section.querySelector('[data-t-secs]') as HTMLElement | null;

  jumpBookBtn.addEventListener('click', () => callbacks.onJumpToBook());
  replayTopBtn.addEventListener('click', () => callbacks.onReplayTop());

  // Canvas Setup
  const canvas = section.querySelector('[data-ending-canvas]') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  let cw = Math.max(1, window.innerWidth);
  let ch = Math.max(1, window.innerHeight * 1.18);
  let dpr = Math.min(2, window.devicePixelRatio || 1);

  const starColors = ['#fff7ed', '#fde68a', '#fda4af', '#dbeafe'];
  const stars: Star[] = [];
  const lanterns: Lantern[] = [];
  const sparks: FireSpark[] = [];
  const shootingStars: ShootingStar[] = [];
  const floatingPetals: FloatingPetal[] = [];
  let heartBlooms: HeartBloom[] = [];

  // Pre-rendered painterly botanical sprites (zero per-frame gradient overhead)
  const createFlowerSprite = (
    variant: 'crimsonRose' | 'rubyPeony' | 'blushBloom' | 'ivoryCamellia' | 'roseGoldBud',
  ): HTMLCanvasElement => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return c;
    const cx = size * 0.5;
    const cy = size * 0.5;

    const palettes: Record<
      typeof variant,
      {outer: string; mid: string; inner: string; rim: string; core: string; stamen: string}
    > = {
      crimsonRose: {
        outer: '#4a0618',
        mid: '#9f1239',
        inner: '#e11d48',
        rim: '#fda4af',
        core: '#2e020d',
        stamen: '#fde68a',
      },
      rubyPeony: {
        outer: '#640b24',
        mid: '#be123c',
        inner: '#fb7185',
        rim: '#ffe4e6',
        core: '#4c0519',
        stamen: '#fcd34d',
      },
      blushBloom: {
        outer: '#831843',
        mid: '#db2777',
        inner: '#f9a8d4',
        rim: '#fff1f2',
        core: '#500724',
        stamen: '#fef08a',
      },
      ivoryCamellia: {
        outer: '#9a6d4b',
        mid: '#e2bd96',
        inner: '#f8e9d6',
        rim: '#fffdf8',
        core: '#7c4d2d',
        stamen: '#fbbf24',
      },
      roseGoldBud: {
        outer: '#7c2d12',
        mid: '#be185d',
        inner: '#fb923c',
        rim: '#fef3c7',
        core: '#450a1e',
        stamen: '#fffbeb',
      },
    };
    const p = palettes[variant];

    // Subtle soft ambient contact shadow behind each bloom for botanical depth
    const baseGlow = g.createRadialGradient(cx, cy, 4, cx, cy, size * 0.46);
    baseGlow.addColorStop(0, 'rgba(18, 2, 10, 0.55)');
    baseGlow.addColorStop(0.7, 'rgba(18, 2, 10, 0.2)');
    baseGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = baseGlow;
    g.beginPath();
    g.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
    g.fill();

    // Draw layered concentric rings of curled painterly petals
    const layers =
      variant === 'rubyPeony'
        ? [
            {count: 9, r: 42, pw: 24, ph: 30, rot: 0, shade: 0},
            {count: 8, r: 32, pw: 21, ph: 26, rot: 0.4, shade: 0.35},
            {count: 7, r: 22, pw: 17, ph: 20, rot: 0.85, shade: 0.65},
            {count: 5, r: 12, pw: 13, ph: 14, rot: 1.25, shade: 0.9},
          ]
        : variant === 'crimsonRose' || variant === 'roseGoldBud'
          ? [
              {count: 7, r: 38, pw: 28, ph: 27, rot: 0.1, shade: 0},
              {count: 6, r: 28, pw: 24, ph: 22, rot: 0.58, shade: 0.32},
              {count: 5, r: 19, pw: 18, ph: 18, rot: 1.1, shade: 0.64},
              {count: 4, r: 10, pw: 12, ph: 12, rot: 1.7, shade: 0.92},
            ]
          : [
              {count: 6, r: 39, pw: 27, ph: 28, rot: 0, shade: 0.05},
              {count: 6, r: 29, pw: 22, ph: 24, rot: 0.52, shade: 0.42},
              {count: 5, r: 17, pw: 16, ph: 18, rot: 0.92, shade: 0.78},
            ];

    for (const L of layers) {
      for (let i = 0; i < L.count; i++) {
        const ang = (i / L.count) * Math.PI * 2 + L.rot + Math.sin(i * 3.1) * 0.09;
        g.save();
        g.translate(cx, cy);
        g.rotate(ang);

        const grad = g.createRadialGradient(0, -L.r * 0.45, 2, 0, -L.r * 0.65, L.ph * 1.15);
        if (L.shade < 0.2) {
          grad.addColorStop(0, p.core);
          grad.addColorStop(0.32, p.outer);
          grad.addColorStop(0.76, p.mid);
          grad.addColorStop(1, p.inner);
        } else if (L.shade < 0.55) {
          grad.addColorStop(0, p.outer);
          grad.addColorStop(0.42, p.mid);
          grad.addColorStop(0.84, p.inner);
          grad.addColorStop(1, p.rim);
        } else {
          grad.addColorStop(0, p.mid);
          grad.addColorStop(0.48, p.inner);
          grad.addColorStop(0.95, p.rim);
          grad.addColorStop(1, 'rgba(255, 252, 245, 0.95)');
        }

        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(0, -L.r * 0.14);
        g.bezierCurveTo(-L.pw * 0.78, -L.r * 0.55, -L.pw * 0.85, -L.r * 1.12, -L.pw * 0.22, -L.r - L.ph * 0.16);
        g.quadraticCurveTo(0, -L.r - L.ph * 0.3, L.pw * 0.22, -L.r - L.ph * 0.16);
        g.bezierCurveTo(L.pw * 0.85, -L.r * 1.12, L.pw * 0.78, -L.r * 0.55, 0, -L.r * 0.14);
        g.closePath();
        g.fill();

        // Delicate rim light stroke along curled petal edge
        g.strokeStyle = 'rgba(255, 246, 242, 0.26)';
        g.lineWidth = 1.1;
        g.stroke();

        // Soft petal crease highlight near tip
        g.fillStyle = 'rgba(255, 250, 240, 0.11)';
        g.beginPath();
        g.ellipse(0, -L.r * 0.88, L.pw * 0.22, L.ph * 0.16, 0, 0, Math.PI * 2);
        g.fill();

        g.restore();
      }
    }

    // Lush golden stamen cluster in center
    const coreGrad = g.createRadialGradient(cx, cy, 1, cx, cy, 12);
    coreGrad.addColorStop(0, p.core);
    coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = coreGrad;
    g.beginPath();
    g.arc(cx, cy, 12, 0, Math.PI * 2);
    g.fill();

    const stamenCount = variant === 'ivoryCamellia' || variant === 'blushBloom' ? 12 : 8;
    for (let i = 0; i < stamenCount; i++) {
      const a = (i / stamenCount) * Math.PI * 2 + 0.2;
      const dist = 3.5 + (i % 2) * 3.8;
      g.fillStyle = p.stamen;
      g.beginPath();
      g.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, 1.5 + (i % 2) * 0.6, 0, Math.PI * 2);
      g.fill();
    }

    return c;
  };

  const createLeafSprite = (tone: 'emerald' | 'sage'): HTMLCanvasElement => {
    const size = 96;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return c;
    const cx = size * 0.5;
    const cy = size * 0.5;
    g.save();
    g.translate(cx, cy + 28);
    const grad = g.createLinearGradient(-16, -68, 18, 0);
    if (tone === 'emerald') {
      grad.addColorStop(0, '#0a241a');
      grad.addColorStop(0.5, '#1b4f3a');
      grad.addColorStop(1, '#3c7a5b');
    } else {
      grad.addColorStop(0, '#102922');
      grad.addColorStop(0.5, '#2b5e4c');
      grad.addColorStop(1, '#588c75');
    }
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, 4);
    g.bezierCurveTo(-24, -12, -26, -50, 0, -72);
    g.bezierCurveTo(26, -50, 24, -12, 0, 4);
    g.closePath();
    g.fill();

    g.strokeStyle = 'rgba(220, 252, 231, 0.24)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(0, 2);
    g.quadraticCurveTo(2, -32, 0, -68);
    g.stroke();

    // Subtle lateral leaf veins
    g.strokeStyle = 'rgba(200, 240, 218, 0.14)';
    g.lineWidth = 1;
    for (let v = 1; v <= 4; v++) {
      const vy = -12 * v;
      g.beginPath();
      g.moveTo(0, vy);
      g.lineTo(-10 + v * 1.2, vy - 10);
      g.moveTo(0, vy);
      g.lineTo(10 - v * 1.2, vy - 10);
      g.stroke();
    }
    g.restore();
    return c;
  };

  const flowerSprites: HTMLCanvasElement[] = [
    createFlowerSprite('crimsonRose'),
    createFlowerSprite('rubyPeony'),
    createFlowerSprite('blushBloom'),
    createFlowerSprite('ivoryCamellia'),
    createFlowerSprite('roseGoldBud'),
  ];
  const leafSprites: HTMLCanvasElement[] = [
    createLeafSprite('emerald'),
    createLeafSprite('sage'),
  ];

  // Deterministic pseudo-random helper so floral wreath stays lush and consistent across resizes
  let seedVal = 7731;
  const srand = () => {
    seedVal = (seedVal * 16807) % 2147483647;
    return (seedVal - 1) / 2147483646;
  };

  let noteCursor = 0;
  let smoothScrollP = 0;
  let rippleAge = 99;
  let shootingCooldown = 2.6;
  let ambientLanternTimer = 0.6;
  let petalSpawnTimer = 0.25;
  let timeSec = 0;
  let lastTimerUpdate = 0;
  let lastBeatSpark = 0;
  let fcw = Math.max(1, window.innerWidth);
  let fch = Math.max(1, window.innerHeight);
  let flowerCenterX = fcw * 0.5;
  let flowerCenterY = fch * 0.5;
  let flowerScale = 13.0;

  const measureHeartAnchor = () => {
    fcw = Math.max(1, flowerCanvas?.clientWidth || window.innerWidth);
    fch = Math.max(1, flowerCanvas?.clientHeight || window.innerHeight);
    flowerCenterX = fcw * 0.5;
    flowerCenterY = fch * 0.5;
    const fitW = fcw * 0.025;
    const fitH = fch * 0.0245;
    flowerScale = Math.max(7.2, Math.min(fitW, fitH, 16.5));
  };

  // Sample exact points along crisp botanical "I" (top serif bar + bold double vertical stem + bottom serif bar)
  const sampleLetterI = (idx: number, total: number): {x: number; y: number} => {
    const frac = idx / Math.max(1, total);
    if (frac < 0.22) {
      // Top serif bar
      const u = frac / 0.22;
      return {x: -9.5 + u * 19.0, y: -13.2 + (srand() - 0.5) * 1.4};
    }
    if (frac < 0.78) {
      // Bold central vertical stem (double ribbon for lush botanical fullness)
      const u = (frac - 0.22) / 0.56;
      const side = idx % 2 === 0 ? -1.45 : 1.45;
      return {x: side + (srand() - 0.5) * 1.1, y: -12.6 + u * 25.2};
    }
    // Bottom serif bar
    const u = (frac - 0.78) / 0.22;
    return {x: -9.5 + u * 19.0, y: 13.2 + (srand() - 0.5) * 1.4};
  };

  // Sample exact points along a graceful sweeping "U" (left stem + rounded bottom arc + right stem + tiny top serifs)
  const sampleLetterU = (idx: number, total: number): {x: number; y: number} => {
    const frac = idx / Math.max(1, total);
    const widthR = 11.2;
    const stemTop = -12.8;
    const bowlY = 2.6;
    if (frac < 0.27) {
      // Left vertical stem (with subtle serif cap at very top)
      const u = frac / 0.27;
      const serif = u < 0.14 ? (srand() - 0.5) * 4.0 : (srand() - 0.5) * 1.8;
      return {x: -widthR + serif, y: stemTop + u * (bowlY - stemTop)};
    }
    if (frac < 0.73) {
      // Smooth rounded bottom bowl
      const u = (frac - 0.27) / 0.46;
      const ang = Math.PI - u * Math.PI; // PI -> 0
      const rJitter = widthR + (srand() - 0.5) * 1.9;
      return {
        x: Math.cos(ang) * rJitter,
        y: bowlY + Math.sin(ang) * rJitter * 1.04,
      };
    }
    // Right vertical stem (with subtle serif cap at very top)
    const u = (frac - 0.73) / 0.27;
    const serif = u > 0.86 ? (srand() - 0.5) * 4.0 : (srand() - 0.5) * 1.8;
    return {x: widthR + serif, y: bowlY - u * (bowlY - stemTop)};
  };

  const spawnFloatingPetal = (fromCenter = false, scatterWide = false) => {
    if (prefersReducedMotion && floatingPetals.length > 8) return;
    const petalPalette = ['#fb7185', '#f43f5e', '#fda4af', '#ffe4e6', '#fde68a'];
    let px = Math.random() * cw;
    let py = scatterWide ? Math.random() * ch : -18;
    if (fromCenter) {
      const rx = (Math.random() - 0.5) * cw * 0.72;
      const ry = (Math.random() - 0.5) * Math.min(ch * 0.4, 380);
      px = cw * 0.5 + rx;
      py = Math.max(20, ch * 0.35 + ry);
    }
    floatingPetals.push({
      x: px,
      y: py,
      vx: (Math.random() - 0.35) * 34,
      vy: 22 + Math.random() * 34,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 2.4,
      size: 5 + Math.random() * 5.8,
      color: petalPalette[Math.floor(Math.random() * petalPalette.length)],
      alpha: 0.75 + Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
      life: 0,
      maxLife: 6.5 + Math.random() * 5.5,
    });
    if (floatingPetals.length > 56) floatingPetals.shift();
  };

  const rebuildStarsAndHeart = () => {
    const rect = section.getBoundingClientRect();
    cw = Math.max(1, rect.width || window.innerWidth);
    ch = Math.max(1, rect.height || window.innerHeight * 1.3);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    // Cap sky canvas pixel height softly for GPU safety on mobile browsers
    const skyScaleY = Math.min(1, 3600 / Math.max(1, ch));
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * skyScaleY * dpr);
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    if (ctx) ctx.setTransform(dpr, 0, 0, skyScaleY * dpr, 0, 0);

    // Fixed full-viewport flower canvas always matches real window viewport (zero sticky bugs!)
    if (flowerCanvas && fCtx) {
      fcw = Math.max(1, window.innerWidth);
      fch = Math.max(1, window.innerHeight);
      flowerCanvas.width = Math.floor(fcw * dpr);
      flowerCanvas.height = Math.floor(fch * dpr);
      flowerCanvas.style.width = `${fcw}px`;
      flowerCanvas.style.height = `${fch}px`;
      fCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    stars.length = 0;
    const starCount = prefersReducedMotion ? 60 : Math.min(175, Math.round((cw * ch) / 16000));
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * cw,
        y: Math.random() * ch,
        r: 0.65 + Math.random() * 1.5,
        baseAlpha: 0.24 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.7,
        color: starColors[i % starColors.length],
      });
    }

    measureHeartAnchor();

    // Build ONE single shared set of lush flowers & leaves that morph cleanly:
    // Scattered Garden Bed -> "I" -> Heart -> "U"
    seedVal = 7731;
    heartBlooms = [];

    const heartPoint = (t: number, rMul = 1) => ({
      hx: 16 * Math.pow(Math.sin(t), 3) * rMul,
      hy:
        -(
          13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t)
        ) * rMul,
    });

    const leafCount = prefersReducedMotion ? 42 : 76;
    const outerCount = prefersReducedMotion ? 58 : 88;
    const innerCount = prefersReducedMotion ? 32 : 52;
    const accentCount = prefersReducedMotion ? 16 : 28;
    const totalCount = leafCount + outerCount + innerCount + accentCount;

    const pushBloom = (
      globalIdx: number,
      hx: number,
      hy: number,
      layer: number,
      spriteIdx: number,
      size: number,
      leafRot: number,
      angleParam: number,
    ) => {
      const pI = sampleLetterI(globalIdx, totalCount);
      const pU = sampleLetterU(globalIdx, totalCount);
      // Graceful scattered lying-in-garden resting positions spread organically across the viewport
      const sx = (srand() * 2 - 1) * 0.82;
      const sy = (srand() * 2 - 1) * 0.66;
      const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
      heartBlooms.push({
        sx,
        sy,
        sRot: srand() * Math.PI * 2,
        ix: pI.x,
        iy: pI.y,
        rankI: clamp01((pI.y + 14) / 28),
        hx,
        hy,
        rankH: clamp01((hy + 17) / 34),
        ux: pU.x,
        uy: pU.y,
        rankU: clamp01((pU.y + 14) / 28),
        layer,
        spriteIdx,
        size,
        baseRot: srand() * Math.PI * 2,
        leafRot,
        swayAmp: layer === 0 ? 0.045 + srand() * 0.035 : 0.06 + srand() * 0.04,
        swaySpeed: 0.8 + srand() * 0.7,
        phase: srand() * Math.PI * 2,
        jitterSeed: srand(),
        angleParam,
      });
    };

    let gi = 0;

    // Layer 0: Tucked emerald/sage leaves
    for (let i = 0; i < leafCount; i++) {
      const t = (i / leafCount) * Math.PI * 2;
      const rMul = i % 2 === 0 ? 1.07 : 0.82;
      const {hx, hy} = heartPoint(t, rMul);
      const outAng = Math.atan2(hy, hx) + Math.PI * 0.5 + (srand() - 0.5) * 0.65;
      pushBloom(gi++, hx, hy, 0, i % 2, 1.9 + srand() * 1.05, outAng, t);
    }

    // Layer 1: Primary outer roses, peonies, camellias
    const outerWeighted = [0, 1, 0, 2, 1, 3, 0, 4, 1, 2];
    for (let i = 0; i < outerCount; i++) {
      const t = (i / outerCount) * Math.PI * 2;
      const {hx, hy} = heartPoint(t, 0.94 + srand() * 0.12);
      pushBloom(gi++, hx, hy, 1, outerWeighted[i % outerWeighted.length], 2.35 + srand() * 1.15, 0, t);
    }

    // Layer 2: Inner secondary ring
    const innerWeighted = [1, 2, 3, 0, 4, 2];
    for (let i = 0; i < innerCount; i++) {
      const t = (i / innerCount) * Math.PI * 2 + 0.07;
      const {hx, hy} = heartPoint(t, 0.76 + srand() * 0.13);
      pushBloom(gi++, hx, hy, 2, innerWeighted[i % innerWeighted.length], 1.85 + srand() * 0.95, 0, t);
    }

    // Layer 3: Delicate accent buds
    for (let i = 0; i < accentCount; i++) {
      const t = (i / accentCount) * Math.PI * 2 + 0.14;
      const {hx, hy} = heartPoint(t, 0.88 + srand() * 0.24);
      const sp = i % 3 === 0 ? 3 : i % 2 === 0 ? 4 : 2;
      pushBloom(gi++, hx, hy, 3, sp, 1.25 + srand() * 0.72, 0, t);
    }
  };

  const spawnLantern = (x: number, y: number, isSpecial: boolean, withNote = false) => {
    const hues: Array<'gold' | 'rose' | 'ivory'> = ['gold', 'rose', 'ivory'];
    const hue = isSpecial ? (Math.random() > 0.35 ? 'rose' : 'gold') : hues[Math.floor(Math.random() * hues.length)];
    const notes = env.ENDING_LANTERN_NOTES;
    const note = withNote && notes.length ? notes[noteCursor++ % notes.length] : undefined;

    lanterns.push({
      x,
      y,
      vy: isSpecial ? 42 + Math.random() * 20 : 22 + Math.random() * 18,
      swayAmp: 12 + Math.random() * 16,
      swaySpeed: 0.7 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      size: isSpecial ? 14 + Math.random() * 5 : 8 + Math.random() * 6,
      hue,
      note,
      alpha: 0,
      age: 0,
      maxAge: withNote ? 10.5 : 16 + Math.random() * 10,
      isSpecial,
    });

    if (lanterns.length > 42) {
      const dropIdx = lanterns.findIndex((l) => !l.note);
      if (dropIdx >= 0) lanterns.splice(dropIdx, 1);
      else lanterns.shift();
    }
  };

  const spawnFirework = (x: number, y: number, count = 48) => {
    if (prefersReducedMotion) return;
    const palette = ['#fde68a', '#fda4af', '#fb7185', '#ffffff', '#f472b6', '#fcd34d'];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      const spd = 75 + Math.random() * 165;
      sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 1.5 + Math.random() * 2.5,
        life: 0,
        maxLife: 1.0 + Math.random() * 0.8,
        color: palette[i % palette.length],
        drag: 1.85,
        gravity: 34,
      });
    }
  };

  // Tap/click anywhere in the ending sky (except buttons/letter) to release a lantern with a note & ripple
  section.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, video, article[data-letter-card], [data-media-sanctuary]')) return;
    const rect = section.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    rippleAge = 0;
    spawnLantern(x, y, true, true);
    spawnFirework(x, y, 22);
  });

  // Wax-sealed closing keepsake envelope interaction
  let letterOpened = false;
  envelopeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (letterOpened) return;
    letterOpened = true;
    envelopeBtn.setAttribute('aria-expanded', 'true');
    envelopeBtn.classList.add('is-opened');

    const envRect = envelopeBtn.getBoundingClientRect();
    const secRect = section.getBoundingClientRect();
    spawnFirework(
      envRect.left - secRect.left + envRect.width * 0.5,
      envRect.top - secRect.top + envRect.height * 0.5,
      36,
    );

    window.setTimeout(() => {
      envelopeBtn.hidden = true;
      letterCard.hidden = false;
      requestAnimationFrame(() => {
        letterCard.classList.add('is-revealed');
      });
    }, 340);
  });

  // Initial sizing & pre-seed gentle rising lanterns
  rebuildStarsAndHeart();
  for (let i = 0; i < (prefersReducedMotion ? 5 : 10); i++) {
    const l = Math.random();
    spawnLantern(cw * (0.08 + l * 0.84), ch * (0.2 + Math.random() * 0.72), false, false);
    lanterns[lanterns.length - 1].age = 2.5;
  }

  const onResize = () => rebuildStarsAndHeart();
  window.addEventListener('resize', onResize);

  const updateTimer = () => {
    if (!hasValidTimer || !tDays || !tHours || !tMins || !tSecs) return;
    const diffMs = Math.max(0, Date.now() - anniversaryMs);
    const totalSec = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    tDays.textContent = String(days);
    tHours.textContent = pad2(hours);
    tMins.textContent = pad2(mins);
    tSecs.textContent = pad2(secs);
    const secPct = ((secs / 59) * 100).toFixed(2);
    if (chronoProgressEl) chronoProgressEl.style.width = `${secPct}%`;
    if (chronoDiamondEl) chronoDiamondEl.style.left = `${secPct}%`;
  };
  updateTimer();

  const drawLantern = (l: Lantern) => {
    if (!ctx) return;
    const swayX = l.x + Math.sin(timeSec * l.swaySpeed + l.phase) * l.swayAmp;
    const w = l.size * 0.78;
    const h = l.size * 1.05;

    const colors =
      l.hue === 'rose'
        ? {glow: 'rgba(251, 113, 133, 0.34)', top: '#fda4af', bottom: '#be123c'}
        : l.hue === 'ivory'
          ? {glow: 'rgba(255, 244, 224, 0.3)', top: '#fffbeb', bottom: '#f59e0b'}
          : {glow: 'rgba(251, 191, 36, 0.34)', top: '#fef08a', bottom: '#d97706'};

    ctx.save();
    ctx.globalAlpha = l.alpha;

    const halo = ctx.createRadialGradient(swayX, l.y, 1, swayX, l.y, l.size * 2.9);
    halo.addColorStop(0, colors.glow);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(swayX, l.y, l.size * 2.9, 0, Math.PI * 2);
    ctx.fill();

    const bodyGrad = ctx.createLinearGradient(swayX, l.y - h * 0.5, swayX, l.y + h * 0.5);
    bodyGrad.addColorStop(0, colors.top);
    bodyGrad.addColorStop(1, colors.bottom);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(swayX - w * 0.42, l.y - h * 0.5);
    ctx.quadraticCurveTo(swayX, l.y - h * 0.62, swayX + w * 0.42, l.y - h * 0.5);
    ctx.lineTo(swayX + w * 0.32, l.y + h * 0.5);
    ctx.lineTo(swayX - w * 0.32, l.y + h * 0.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(swayX, l.y + h * 0.48, w * 0.16, w * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    if (l.note) {
      ctx.font = 'italic 500 17px "Cormorant", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.shadowColor = 'rgba(6, 5, 14, 0.9)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fdf7f0';
      ctx.fillText(l.note, swayX, l.y - h * 0.72);
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  };

  return {
    element: section,
    tick(dt: number, sample: WaveformSample, isVisible: boolean) {
      const now = performance.now();
      if (now - lastTimerUpdate >= 1000) {
        lastTimerUpdate = now;
        updateTimer();
      }
      if (!isVisible || !ctx) {
        if (flowerCanvas) flowerCanvas.style.visibility = 'hidden';
        return;
      }

      timeSec += dt;

      if (!prefersReducedMotion && sample.isPlaying && sample.beatPulse > 0.72 && now - lastBeatSpark > 950) {
        lastBeatSpark = now;
        spawnLantern(cw * (0.08 + Math.random() * 0.84), ch + 20, false, false);
      }

      ambientLanternTimer -= dt;
      if (ambientLanternTimer <= 0) {
        ambientLanternTimer = prefersReducedMotion ? 3.8 : 1.7 + Math.random() * 1.4;
        spawnLantern(cw * (0.06 + Math.random() * 0.88), ch + 24, false, false);
      }

      if (!prefersReducedMotion) {
        shootingCooldown -= dt;
        if (shootingCooldown <= 0) {
          shootingCooldown = 4.2 + Math.random() * 5.2;
          shootingStars.push({
            x: Math.random() * cw * 0.65,
            y: Math.random() * ch * 0.24,
            vx: 380 + Math.random() * 200,
            vy: 140 + Math.random() * 110,
            len: 90 + Math.random() * 75,
            life: 0,
            maxLife: 0.72,
          });
        }
      }

      // Track exact viewport bounds of the flower stage so EVERY shape builds RIGHT IN CENTER OF VIEW!
      const vh = window.innerHeight || 800;
      const tRect = flowerTrackEl?.getBoundingClientRect();
      const trackTop = tRect ? tRect.top : vh;
      const trackBottom = tRect ? tRect.bottom : vh * 2;
      const trackH = tRect ? Math.max(vh * 2, tRect.height) : vh * 3;
      const inTrack = trackBottom > -16 && trackTop < vh + 16;

      // Maps scroll seamlessly from the moment the track enters her screen until it finishes scrolling off:
      // sP=0.00 when trackTop hits 88% of viewport -> sP=1.00 when trackBottom hits 18% of viewport
      const startTop = vh * 0.88;
      const endTop = vh * 0.18 - trackH;
      const rawScrollP = Math.max(0, Math.min(1, (startTop - trackTop) / Math.max(1, startTop - endTop)));
      smoothScrollP += (rawScrollP - smoothScrollP) * (1 - Math.exp(-(prefersReducedMotion ? 20 : 10.5) * dt));

      if (rippleAge < 10) {
        rippleAge += dt;
      }

      // Gently drift ambient petals across the twilight sky
      petalSpawnTimer -= dt;
      if (petalSpawnTimer <= 0) {
        petalSpawnTimer = prefersReducedMotion ? 2.2 : 0.65 + Math.random() * 0.55;
        spawnFloatingPetal(false, false);
      }

      // Rich cohesive obsidian-to-plum-crimson velvet twilight sky matching the 3D sculpted heart below
      const skyGrad = ctx.createLinearGradient(0, 0, 0, ch);
      skyGrad.addColorStop(0, '#04040a');
      skyGrad.addColorStop(0.24, '#0b0612');
      skyGrad.addColorStop(0.58, '#170816');
      skyGrad.addColorStop(0.86, '#12050d');
      skyGrad.addColorStop(1, '#050307');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Warm distant dusk band hugging the lower stage horizon
      const duskGrad = ctx.createRadialGradient(
        cw * 0.5,
        ch * 0.78,
        40,
        cw * 0.5,
        ch * 0.78,
        cw * 0.74,
      );
      duskGrad.addColorStop(0, `rgba(168, 42, 72, ${(0.15 + sample.beatPulse * 0.04).toFixed(3)})`);
      duskGrad.addColorStop(0.55, 'rgba(84, 24, 52, 0.07)');
      duskGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = duskGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Twinkling background stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const tw = 0.5 + 0.5 * Math.sin(timeSec * s.speed + s.phase);
        ctx.globalAlpha = s.baseAlpha * tw;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Drifting loose petals on the main twilight sky canvas
      for (let i = floatingPetals.length - 1; i >= 0; i--) {
        const p = floatingPetals[i];
        p.life += dt;
        if (p.life >= p.maxLife || p.y > ch + 30) {
          floatingPetals.splice(i, 1);
          continue;
        }
        p.x += (p.vx + Math.sin(timeSec * 1.3 + p.phase) * 18) * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        const fadeIn = Math.min(1, p.life / 0.6);
        const fadeOut = p.life > p.maxLife - 1.8 ? Math.max(0, (p.maxLife - p.life) / 1.8) : 1;
        ctx.save();
        ctx.globalAlpha = p.alpha * fadeIn * fadeOut;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.bezierCurveTo(p.size * 0.9, -p.size * 0.6, p.size * 0.8, p.size * 0.8, 0, p.size);
        ctx.bezierCurveTo(-p.size * 0.8, p.size * 0.8, -p.size * 0.9, -p.size * 0.6, 0, -p.size);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Render viewport-locked morphing flower canvas clipped strictly to the flower stage bounds:
      // Scattered lying garden -> fall & build "I" top-to-bottom -> fall & build Heart -> fall & build "U"
      if (fCtx && flowerCanvas) {
        const clipTop = Math.max(0, trackTop);
        const clipBottom = Math.min(vh, trackBottom);
        const clipH = clipBottom - clipTop;

        if (!inTrack || clipH <= 2) {
          flowerCanvas.style.visibility = 'hidden';
          fCtx.clearRect(0, 0, fcw, fch);
        } else {
          flowerCanvas.style.visibility = 'visible';
          fCtx.clearRect(0, 0, fcw, fch);
          fCtx.save();
          fCtx.beginPath();
          fCtx.rect(0, clipTop, fcw, clipH);
          fCtx.clip();

          // Live responsive center right in front of her eyes (never off-screen!)
          measureHeartAnchor();

          const liftFor = (p: number, s0: number, s1: number) => {
            const u = Math.max(0, Math.min(1, (p - s0) / Math.max(0.01, s1 - s0)));
            return u * u * (3 - 2 * u);
          };

          const breathPulse = 1 + Math.sin(timeSec * 2.1) * 0.02 + sample.beatPulse * 0.025;
          const curScale = flowerScale * breathPulse;
          const baseBloomPx = curScale * 1.46;
          const halfW = fcw * 0.46;
          const halfH = vh * 0.42;

          // Physical push-up collision: the top edge of "The Final Chapter" sits right at trackBottom.
          // Clamp the active center so the bottom of the flowers ALWAYS rides cleanly ABOVE it — pushed up, never covered!
          const bottomClearance = curScale * 17.5 + 32;
          const viewCenterY = Math.min(vh * 0.50, trackBottom - bottomClearance);

          // Soft diffused velvety rose glow behind the active center
          const shapePresence = Math.max(0, Math.min(1, (smoothScrollP - 0.07) / 0.14));
          const glowGrad = fCtx.createRadialGradient(
            flowerCenterX,
            viewCenterY,
            14,
            flowerCenterX,
            viewCenterY,
            Math.max(fcw * 0.42, flowerScale * 28),
          );
          glowGrad.addColorStop(
            0,
            `rgba(190, 24, 60, ${(0.08 + shapePresence * 0.25 + sample.beatPulse * 0.05).toFixed(3)})`,
          );
          glowGrad.addColorStop(0.5, `rgba(110, 32, 74, ${(0.05 + shapePresence * 0.08).toFixed(3)})`);
          glowGrad.addColorStop(1, 'rgba(6, 4, 10, 0)');
          fCtx.fillStyle = glowGrad;
          fCtx.fillRect(0, clipTop, fcw, clipH);

          // Top-to-bottom falling build easing: lower rank (top of shape) falls & locks FIRST!
          const buildSeg = (p: number, start: number, end: number, rank: number, jitter: number) => {
            const span = Math.max(0.01, end - start);
            const stagger = Math.max(0, Math.min(1, rank * 0.84 + jitter * 0.16));
            const s = start + stagger * span * 0.48;
            const dur = span * 0.48;
            const t = Math.max(0, Math.min(1, (p - s) / Math.max(0.01, dur)));
            // Soft gravity ease-out arrival (feels like falling smoothly & settling into place!)
            return 1 - Math.pow(1 - t, 3);
          };

          // Subtle upward float on completed shapes just as they begin handing off to the next fall
          const driftUpI = liftFor(smoothScrollP, 0.27, 0.36) * (vh * 0.12);
          const driftUpH = liftFor(smoothScrollP, 0.52, 0.61) * (vh * 0.12);

          for (let i = 0; i < heartBlooms.length; i++) {
            const b = heartBlooms[i];
            const tI = buildSeg(smoothScrollP, 0.08, 0.26, b.rankI, b.jitterSeed);
            const tH = buildSeg(smoothScrollP, 0.34, 0.51, b.rankH, b.jitterSeed);
            const tU = buildSeg(smoothScrollP, 0.59, 0.76, b.rankU, b.jitterSeed);

            // Exact 4 poses centered RIGHT WHERE SHE IS LOOKING (U finishes completely before Final Chapter arrives!)
            const gardenBaseY = Math.min(
              viewCenterY,
              Math.max(clipTop + vh * 0.32, trackTop + vh * 0.50),
            );
            const x0 = flowerCenterX + b.sx * halfW;
            const y0 = gardenBaseY + b.sy * (halfH * 0.64);

            const x1 = flowerCenterX + b.ix * curScale;
            const y1 = (viewCenterY - driftUpI) + b.iy * curScale;

            const x2 = flowerCenterX + b.hx * curScale;
            const y2 = (viewCenterY - driftUpH) + b.hy * curScale;

            const x3 = flowerCenterX + b.ux * curScale;
            const y3 = viewCenterY + b.uy * curScale;

            // Real downward falling curve during every transition — flowers fall FROM ABOVE & build downward!
            const fallArcI = Math.sin(tI * Math.PI) * -96; // lifts slightly overhead then drops down into I
            const fallArcH = Math.sin(tH * Math.PI) * 112; // drops dramatically downward from I to build Heart
            const fallArcU = Math.sin(tU * Math.PI) * 112; // drops dramatically downward from Heart to build U

            let drawX = x0;
            let drawY = y0;
            drawX = drawX + (x1 - drawX) * tI;
            drawY = drawY + (y1 - drawY) * tI + fallArcI * (1 - tI * 0.25);

            drawX = drawX + (x2 - drawX) * tH;
            drawY = drawY + (y2 - drawY) * tH + fallArcH;

            drawX = drawX + (x3 - drawX) * tU;
            drawY = drawY + (y3 - drawY) * tU + fallArcU;

            // Gentle breeze sway & natural resting bob
            const idleDrift = (1 - tI) * 5.0;
            drawX += Math.sin(timeSec * b.swaySpeed * 0.72 + b.phase) * (1.6 + idleDrift);
            drawY += Math.cos(timeSec * b.swaySpeed * 0.58 + b.phase) * (1.5 + idleDrift * 0.8);

            // Joyful golden wave swell when clicking the Wish button
            let rippleBoost = 0;
            if (rippleAge < 3.6) {
              const wavePos = (rippleAge * 3.4) % (Math.PI * 2);
              let deltaAng = Math.abs(b.angleParam - wavePos);
              if (deltaAng > Math.PI) deltaAng = Math.PI * 2 - deltaAng;
              rippleBoost = Math.exp(-deltaAng * deltaAng * 4.5) * 0.25 * Math.max(0, 1 - rippleAge / 3.6);
            }

            // Tumbling gentle spin while falling, settling gracefully into position (leaves fan outward on Heart)
            const spinFall =
              (Math.sin(tI * Math.PI) + Math.sin(tH * Math.PI) + Math.sin(tU * Math.PI)) *
              (b.jitterSeed > 0.5 ? 0.55 : -0.55);
            const rotBase = b.layer === 0 ? b.sRot + (b.leafRot - b.sRot) * tH : b.baseRot;
            const swayRot = rotBase + spinFall + Math.sin(timeSec * b.swaySpeed + b.phase) * b.swayAmp;
            const drawSize = baseBloomPx * b.size * (0.92 + 0.1 * tI) * (1 + rippleBoost);
            const sprite = b.layer === 0 ? leafSprites[b.spriteIdx] : flowerSprites[b.spriteIdx];

            fCtx.save();
            fCtx.globalAlpha = b.layer === 0 ? 0.9 : 0.98;
            fCtx.translate(drawX, drawY);
            fCtx.rotate(swayRot);
            fCtx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
            fCtx.restore();
          }

          // Subtle golden pollen shimmer tracing around the Heart strictly during the Heart hold phase
          const heartIn = Math.max(0, Math.min(1, (smoothScrollP - 0.49) / 0.05));
          const heartOut = Math.max(0, Math.min(1, (smoothScrollP - 0.58) / 0.06));
          const heartHaloAlpha = heartIn * (1 - heartOut);
          const pollenCount = prefersReducedMotion ? 14 : 30;
          if (heartHaloAlpha > 0.04) {
            const hyCenter = viewCenterY - driftUpH;
            for (let i = 0; i < pollenCount; i++) {
              const pt = (i / pollenCount) * Math.PI * 2 + timeSec * 0.1 * (i % 2 === 0 ? 1 : -1);
              const pr = 1.08 + 0.08 * Math.sin(timeSec * 1.4 + i * 1.9);
              const px = flowerCenterX + 16 * Math.pow(Math.sin(pt), 3) * curScale * pr;
              const py =
                hyCenter -
                (13 * Math.cos(pt) - 5 * Math.cos(2 * pt) - 2 * Math.cos(3 * pt) - Math.cos(4 * pt)) *
                  curScale *
                  pr;
              const tw = 0.28 + 0.72 * (0.5 + 0.5 * Math.sin(timeSec * 3.1 + i * 2.3));
              fCtx.globalAlpha = tw * heartHaloAlpha * 0.85;
              fCtx.fillStyle = i % 3 === 0 ? '#fffbeb' : i % 2 === 0 ? '#fde68a' : '#fda4af';
              fCtx.beginPath();
              fCtx.arc(px, py, 1.3 + (i % 3) * 0.65, 0, Math.PI * 2);
              fCtx.fill();
            }
            fCtx.globalAlpha = 1;
          }

          fCtx.restore();
        }
      }

      // Shooting stars
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const ss = shootingStars[i];
        ss.life += dt;
        if (ss.life >= ss.maxLife) {
          shootingStars.splice(i, 1);
          continue;
        }
        ss.x += ss.vx * dt;
        ss.y += ss.vy * dt;
        const p = ss.life / ss.maxLife;
        const alpha = Math.sin(p * Math.PI) * 0.85;
        const mag = Math.hypot(ss.vx, ss.vy) || 1;
        const tx = ss.x - (ss.vx / mag) * ss.len;
        const ty = ss.y - (ss.vy / mag) * ss.len;

        const g = ctx.createLinearGradient(ss.x, ss.y, tx, ty);
        g.addColorStop(0, `rgba(255, 248, 232, ${alpha.toFixed(3)})`);
        g.addColorStop(1, 'rgba(255, 248, 232, 0)');
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ss.x, ss.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }

      // Rising sky lanterns
      for (let i = lanterns.length - 1; i >= 0; i--) {
        const l = lanterns[i];
        l.age += dt;
        l.y -= l.vy * dt;
        const fadeIn = Math.min(1, l.age / 0.8);
        const fadeOut = l.age > l.maxAge - 2.2 ? Math.max(0, (l.maxAge - l.age) / 2.2) : 1;
        l.alpha = fadeIn * fadeOut * (l.isSpecial ? 0.96 : 0.72);
        if (l.age >= l.maxAge || l.y < -90) {
          lanterns.splice(i, 1);
          continue;
        }
        drawLantern(l);
      }

      // Firework sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.vx *= Math.max(0, 1 - sp.drag * dt);
        sp.vy *= Math.max(0, 1 - sp.drag * dt);
        sp.vy += sp.gravity * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const fade = 1 - sp.life / sp.maxLife;
        ctx.globalAlpha = fade * fade;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * (0.45 + fade * 0.65), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const heartRect = heartMount.getBoundingClientRect();
      const heartVisible =
        heartRect.top < window.innerHeight * 1.15 && heartRect.bottom > -120;
      heart3d.tick(dt, sample, heartVisible);
      mediaSanctuary.syncScroll();
    },
    pauseMedia() {
      mediaSanctuary.pauseAll();
    },
    isMediaPlaying() {
      return mediaSanctuary.isAnyPlaying();
    },
    destroy() {
      window.removeEventListener('resize', onResize);
      mediaSanctuary.destroy();
      heart3d.dispose();
    },
  };
}
