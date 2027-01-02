import {drawBloodHeart, drawCrimsonRose, drawInkKnot} from '../art/crimsonInkArt.ts';
import type {WaveformSample} from '../audio/waveformEngine.ts';
import {getAppEnv} from '../config/appEnv.ts';
import {createHeartFinale3D} from '../three/heartFinale3d.ts';

export interface EndingFinaleController {
  element: HTMLElement;
  tick: (dt: number, sample: WaveformSample, isVisible: boolean) => void;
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

interface HeartStar {
  ox: number;
  oy: number;
  hx: number; // unit heart offset X
  hy: number; // unit heart offset Y
  ring: number; // 0 = outer luminous outline, 1 = inner halo sparks
  x: number;
  y: number;
  size: number;
  color: string;
  phase: number;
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

  const arcButtonText = escapeHtml(env.ENDING_BUTTON_TEXT);

  section.innerHTML = `
    <canvas class="ending-sky-canvas" data-ending-canvas aria-hidden="true"></canvas>
    <div class="ending-sky-scrim" aria-hidden="true"></div>

    <div class="ending-stage-inner">
      <!-- Open Twilight Sky Window where the star constellation heart forms clearly -->
      <div class="ending-observatory-stage" data-ending-hero>
        <div class="ending-constellation-window" data-heart-window aria-hidden="true">
          <div class="ending-constellation-arc"></div>
          <span class="ending-eyebrow">${escapeHtml(env.ENDING_EYEBROW)}</span>
          <h2 class="ending-headline">
            <strong class="ending-headline-lead">${escapeHtml(env.ENDING_HEADLINE_LEAD)}</strong>
            <em class="ending-headline-accent">${escapeHtml(env.ENDING_HEADLINE_ACCENT)}</em>
          </h2>
          <span class="ending-window-prompt" data-window-prompt>Touch below to align the stars</span>
        </div>

        <!-- Clean, restrained, shadow-free engraved brass plate trigger -->
        <button type="button" class="ending-sky-btn" data-light-sky-btn aria-label="${arcButtonText}">
          <span class="ending-btn-frame" aria-hidden="true"></span>
          <span class="ending-btn-corner ending-btn-corner--l" aria-hidden="true"></span>
          <span class="ending-btn-corner ending-btn-corner--r" aria-hidden="true"></span>
          <span class="ending-btn-label">${arcButtonText}</span>
        </button>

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
            <canvas data-letter-knot width="120" height="58" aria-hidden="true"></canvas>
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
  const lightSkyBtn = section.querySelector('[data-light-sky-btn]') as HTMLButtonElement;
  const heartWindowEl = section.querySelector('[data-heart-window]') as HTMLElement | null;
  const windowPromptEl = section.querySelector('[data-window-prompt]') as HTMLElement | null;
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
  let heartStars: HeartStar[] = [];

  let noteCursor = 0;
  let constellationEnergy = 0; // 0 = dispersed, 1 = assembled glowing heart
  let constellationTimer = 0;
  let shootingCooldown = 2.6;
  let ambientLanternTimer = 0.6;
  let timeSec = 0;
  let lastTimerUpdate = 0;
  let lastBeatSpark = 0;
  let heartCenterX = cw * 0.5;
  let heartCenterY = 230;
  let heartScale = 9.5;

  const measureHeartAnchor = () => {
    const secRect = section.getBoundingClientRect();
    if (heartWindowEl && secRect.width > 0) {
      const winRect = heartWindowEl.getBoundingClientRect();
      heartCenterX = winRect.left - secRect.left + winRect.width * 0.5;
      heartCenterY = winRect.top - secRect.top + winRect.height * 0.48;
      heartScale = Math.min(winRect.width * 0.025, winRect.height * 0.0285, 11.4);
      heartScale = Math.max(6.4, heartScale);
    } else {
      heartCenterX = cw * 0.5;
      heartCenterY = Math.min(ch * 0.16, 235);
      heartScale = Math.min(cw * 0.017, 11.2);
    }
  };

  const rebuildStarsAndHeart = () => {
    const rect = section.getBoundingClientRect();
    cw = Math.max(1, rect.width || window.innerWidth);
    ch = Math.max(1, rect.height || window.innerHeight * 1.3);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    stars.length = 0;
    const starCount = prefersReducedMotion ? 60 : Math.min(165, Math.round((cw * ch) / 10000));
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * cw,
        y: Math.random() * ch,
        r: 0.65 + Math.random() * 1.5,
        baseAlpha: 0.25 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.8,
        color: starColors[i % starColors.length],
      });
    }

    measureHeartAnchor();

    // Build crisp double-ring heart constellation (outer traced line + shimmering halo)
    heartStars = [];
    const outerCount = prefersReducedMotion ? 56 : 112;
    const innerCount = prefersReducedMotion ? 24 : 52;
    const palette = ['#fde68a', '#fda4af', '#fb7185', '#fff7ed', '#f9a8d4'];

    for (let i = 0; i < outerCount; i++) {
      const t = (i / outerCount) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)
      );
      const ox = Math.random() * cw;
      const oy = Math.random() * Math.min(ch * 0.48, 580);
      heartStars.push({
        ox,
        oy,
        hx,
        hy,
        ring: 0,
        x: ox,
        y: oy,
        size: 1.55 + (i % 3) * 0.55,
        color: palette[i % palette.length],
        phase: Math.random() * Math.PI * 2,
      });
    }

    for (let i = 0; i < innerCount; i++) {
      const t = Math.random() * Math.PI * 2;
      const r = 0.72 + Math.random() * 0.42;
      const hx = 16 * Math.pow(Math.sin(t), 3) * r;
      const hy = -(
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)
      ) * r;
      const ox = Math.random() * cw;
      const oy = Math.random() * Math.min(ch * 0.48, 580);
      heartStars.push({
        ox,
        oy,
        hx,
        hy,
        ring: 1,
        x: ox,
        y: oy,
        size: 1.0 + Math.random() * 1.4,
        color: palette[(i + 2) % palette.length],
        phase: Math.random() * Math.PI * 2,
      });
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

  const triggerGrandLightShow = () => {
    measureHeartAnchor();
    constellationTimer = 10.5;

    // Three staggered rose-gold fireworks framing the newly formed constellation heart
    spawnFirework(heartCenterX, heartCenterY, 72);
    window.setTimeout(() => spawnFirework(heartCenterX - heartScale * 13, heartCenterY - 12, 48), 220);
    window.setTimeout(() => spawnFirework(heartCenterX + heartScale * 13, heartCenterY - 6, 48), 440);

    // Release a graceful wave of rising lanterns carrying whispered notes
    for (let i = 0; i < 12; i++) {
      const lx = cw * (0.1 + Math.random() * 0.8);
      const ly = Math.min(ch * 0.54, heartCenterY + 380) + Math.random() * 220;
      spawnLantern(lx, ly, true, i < 2);
    }

    lightSkyBtn.classList.add('is-lit');
    heartWindowEl?.classList.add('is-aligned');
    if (windowPromptEl) {
      windowPromptEl.textContent = 'Stars aligned for us';
    }
    window.setTimeout(() => lightSkyBtn.classList.remove('is-lit'), 1600);
  };

  lightSkyBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerGrandLightShow();
  });

  // Tap/click anywhere in the ending sky (except buttons/letter) to release a lantern with a note
  section.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, article[data-letter-card]')) return;
    const rect = section.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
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
      if (!isVisible || !ctx) return;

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

      // Update constellation heart energy & aligned UI state
      if (constellationTimer > 0) {
        constellationTimer = Math.max(0, constellationTimer - dt);
        constellationEnergy += (1 - constellationEnergy) * (1 - Math.exp(-3.1 * dt));
      } else {
        constellationEnergy += (0 - constellationEnergy) * (1 - Math.exp(-0.9 * dt));
        if (constellationEnergy < 0.08) {
          heartWindowEl?.classList.remove('is-aligned');
          if (windowPromptEl) {
            windowPromptEl.textContent = 'Touch below to align the stars';
          }
        }
      }

      // Rich cohesive obsidian-to-plum-crimson velvet twilight sky matching the 3D sculpted heart below
      const skyGrad = ctx.createLinearGradient(0, 0, 0, ch);
      skyGrad.addColorStop(0, '#04040a');
      skyGrad.addColorStop(0.28, '#0b0612');
      skyGrad.addColorStop(0.62, '#170816');
      skyGrad.addColorStop(0.86, '#12050d');
      skyGrad.addColorStop(1, '#050307');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Subtle living rose-amber twilight bloom centered around the open sky heart window
      measureHeartAnchor();
      const auroraGrad = ctx.createRadialGradient(
        heartCenterX,
        heartCenterY,
        18,
        heartCenterX,
        heartCenterY,
        Math.max(cw * 0.48, heartScale * 38),
      );
      auroraGrad.addColorStop(
        0,
        `rgba(190, 24, 60, ${(0.12 + constellationEnergy * 0.32 + sample.beatPulse * 0.05).toFixed(3)})`,
      );
      auroraGrad.addColorStop(0.45, `rgba(110, 32, 74, ${(0.08 + constellationEnergy * 0.1).toFixed(3)})`);
      auroraGrad.addColorStop(1, 'rgba(6, 4, 10, 0)');
      ctx.fillStyle = auroraGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Warm distant dusk band hugging the lower stage horizon
      const duskGrad = ctx.createRadialGradient(
        cw * 0.5,
        ch * 0.72,
        40,
        cw * 0.5,
        ch * 0.72,
        cw * 0.72,
      );
      duskGrad.addColorStop(0, `rgba(168, 42, 72, ${(0.14 + sample.beatPulse * 0.03).toFixed(3)})`);
      duskGrad.addColorStop(0.55, 'rgba(84, 24, 52, 0.06)');
      duskGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = duskGrad;
      ctx.fillRect(0, 0, cw, ch);

      // Twinkling background stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const tw = 0.5 + 0.5 * Math.sin(timeSec * s.speed + s.phase);
        ctx.globalAlpha = s.baseAlpha * tw * (1 - constellationEnergy * 0.35);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Connected Constellation Heart Formation (clearly centered in the open sky window above the astrolabe)
      if (constellationEnergy > 0.015) {
        const ease = 1 - Math.pow(1 - constellationEnergy, 2.2);
        const pulse = 1 + Math.sin(timeSec * 3.4) * 0.032 + sample.beatPulse * 0.035;
        const curScale = heartScale * pulse;

        // First compute exact live positions for every star in the heart
        let firstOuterX = 0;
        let firstOuterY = 0;
        ctx.save();
        ctx.beginPath();
        let outerStarted = false;
        for (let i = 0; i < heartStars.length; i++) {
          const hs = heartStars[i];
          const tx = heartCenterX + hs.hx * curScale;
          const ty = heartCenterY + hs.hy * curScale;
          hs.x = hs.ox + (tx - hs.ox) * ease;
          hs.y = hs.oy + (ty - hs.oy) * ease + Math.sin(timeSec * 1.6 + hs.phase) * 1.8 * ease;

          if (hs.ring === 0) {
            if (!outerStarted) {
              ctx.moveTo(hs.x, hs.y);
              firstOuterX = hs.x;
              firstOuterY = hs.y;
              outerStarted = true;
            } else {
              ctx.lineTo(hs.x, hs.y);
            }
          }
        }
        if (outerStarted) {
          ctx.lineTo(firstOuterX, firstOuterY);
          ctx.strokeStyle = `rgba(253, 212, 168, ${(ease * 0.52).toFixed(3)})`;
          ctx.lineWidth = 1.35;
          ctx.stroke();

          ctx.strokeStyle = `rgba(251, 113, 133, ${(ease * 0.28).toFixed(3)})`;
          ctx.lineWidth = 4.2;
          ctx.stroke();
        }
        ctx.restore();

        // Draw shimmering constellation star nodes
        for (let i = 0; i < heartStars.length; i++) {
          const hs = heartStars[i];
          const tw = 0.68 + 0.32 * Math.sin(timeSec * 3.6 + hs.phase);
          ctx.globalAlpha = Math.min(1, (0.3 + 0.7 * ease) * tw);
          ctx.fillStyle = hs.color;
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, hs.size * (0.9 + sample.beatPulse * 0.28), 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp luminous initials monogram inside the formed heart
        ctx.save();
        ctx.globalAlpha = Math.max(0, (constellationEnergy - 0.28) / 0.72) * 0.96;
        ctx.font = `italic 600 ${Math.round(Math.min(48, Math.max(26, curScale * 3.6)))}px "Cormorant", Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(251, 113, 133, 0.9)';
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#fff9ec';
        ctx.fillText(env.INITIALS_MONOGRAM, heartCenterX, heartCenterY + curScale * 0.4);
        ctx.restore();
        ctx.globalAlpha = 1;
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
    },
    destroy() {
      window.removeEventListener('resize', onResize);
      heart3d.dispose();
    },
  };
}
