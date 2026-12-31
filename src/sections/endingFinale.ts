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
  hx: number;
  hy: number;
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
 * Unforgettable interactive Grand Finale section after the Poem:
 * - Full-bleed Canvas 2D twilight sky with rising paper lanterns & shooting stars
 * - Tap/click anywhere in the sky to release a glowing lantern carrying a sweet note
 * - "Light our sky" launches a rose-gold firework wave & glowing constellation heart (R ♥ M)
 * - Live elapsed counter ticking since ANNIVERSARY_DATE_ISO
 * - Wax-sealed closing keepsake letter she can crack open right on the page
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

  section.innerHTML = `
    <canvas class="ending-sky-canvas" data-ending-canvas aria-hidden="true"></canvas>
    <div class="ending-sky-scrim" aria-hidden="true"></div>

    <div class="ending-stage-inner">
      <!-- Bold Closing Promise Hero -->
      <div class="ending-hero" data-ending-hero>
        <span class="ending-eyebrow">${escapeHtml(env.ENDING_EYEBROW)}</span>
        <span class="ending-hairline" aria-hidden="true"></span>

        <h2 class="ending-headline">
          <strong class="ending-headline-lead">${escapeHtml(env.ENDING_HEADLINE_LEAD)}</strong>
          <em class="ending-headline-accent">${escapeHtml(env.ENDING_HEADLINE_ACCENT)}</em>
        </h2>

        <p class="ending-subtitle">${escapeHtml(env.ENDING_SUBTITLE)}</p>

        <div class="ending-hero-actions">
          <button type="button" class="ending-sky-btn" data-light-sky-btn>
            <span>${escapeHtml(env.ENDING_BUTTON_TEXT)}</span>
          </button>
          <span class="ending-tap-cue">Tap anywhere in the sky to release a note</span>
        </div>
      </div>

      ${
        hasValidTimer
          ? `
        <div class="ending-timer-band" data-ending-timer aria-label="Time together">
          <span class="ending-timer-label">${escapeHtml(env.ENDING_TIMER_LABEL)}</span>
          <div class="ending-timer-row">
            <div class="ending-timer-unit">
              <span class="ending-timer-num" data-t-days>00</span>
              <span class="ending-timer-unit-label">days</span>
            </div>
            <span class="ending-timer-sep" aria-hidden="true">·</span>
            <div class="ending-timer-unit">
              <span class="ending-timer-num" data-t-hours>00</span>
              <span class="ending-timer-unit-label">hours</span>
            </div>
            <span class="ending-timer-sep" aria-hidden="true">·</span>
            <div class="ending-timer-unit">
              <span class="ending-timer-num" data-t-mins>00</span>
              <span class="ending-timer-unit-label">minutes</span>
            </div>
            <span class="ending-timer-sep" aria-hidden="true">·</span>
            <div class="ending-timer-unit">
              <span class="ending-timer-num" data-t-secs>00</span>
              <span class="ending-timer-unit-label">seconds</span>
            </div>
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
          <span class="ending-envelope-caption">Break the seal to read</span>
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
                <!-- Realistic layered tail fletching feathers -->
                <path d="M18,54 C42,24 98,18 148,50 L118,56 L30,56 Z" fill="url(#arrow-feather-top)" />
                <path d="M18,66 C42,96 98,102 148,70 L118,64 L30,64 Z" fill="url(#arrow-feather-top)" />
                <!-- Individual feather barb slits -->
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

                <!-- Burnished gold nock cap & wrapping rings -->
                <rect x="8" y="53" width="14" height="14" rx="4" fill="url(#arrow-gold-grad)" />
                <rect x="142" y="53" width="8" height="14" rx="2" fill="url(#arrow-gold-grad)" />

                <!-- Hand-turned polished wooden arrow shaft -->
                <rect x="16" y="55" width="714" height="10" rx="5" fill="url(#arrow-shaft-wood)" />
                <line x1="20" y1="57.5" x2="722" y2="57.5" stroke="rgba(255, 232, 200, 0.42)" stroke-width="1.5" />

                <!-- Crimson silk banner tied cleanly onto the shaft bearing I LOVE YOU MISH -->
                <path
                  d="M174,36 L658,36 C672,36 672,84 658,84 L174,84 C162,84 162,36 174,36 Z"
                  fill="url(#arrow-banner-silk)"
                  stroke="url(#arrow-gold-grad)"
                  stroke-width="2"
                />
                <!-- Ribbon tie rings -->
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

                <!-- Gold ferrule collar joining shaft to sculpted arrowhead -->
                <rect x="716" y="51" width="18" height="18" rx="3" fill="url(#arrow-gold-grad)" />

                <!-- Razor-sculpted crimson & champagne-gold broadhead arrowhead -->
                <path d="M726,60 L712,26 L806,60 L712,94 Z" fill="url(#arrow-blade-grad)" stroke="#fff4c4" stroke-width="1.4" />
                <path d="M726,60 L806,60 L716,44 Z" fill="rgba(255, 252, 240, 0.32)" />
                <line x1="726" y1="60" x2="806" y2="60" stroke="#fffbeb" stroke-width="1.2" opacity="0.7" />
              </g>
            </svg>
          </div>
        </div>

        <p class="ending-heart3d-caption" data-heart3d-caption>Click my heart to continue</p>
        <span class="ending-heart3d-hint" data-heart3d-hint>Drag to turn · Tap the heart</span>
      </div>

      <!-- Quiet Editorial Footer Navigation -->
      <footer class="ending-footer">
        <div class="ending-footer-links">
          <button type="button" class="ending-text-btn" data-jump-book>Open the book again</button>
          <span class="ending-footer-dot" aria-hidden="true">·</span>
          <button type="button" class="ending-text-btn" data-replay-top>Replay from the beginning &uarr;</button>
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

  // Wire buttons
  const lightSkyBtn = section.querySelector('[data-light-sky-btn]') as HTMLButtonElement;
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
          heartCaption.textContent = 'Click again… (2 of 3)';
          heartCaption.classList.add('is-unlocked');
        } else if (idx === 1) {
          heartCaption.textContent = 'One last click… (3 of 3)';
          heartCaption.classList.add('is-unlocked');
        } else {
          heartCaption.textContent = 'My heart, always yours';
          heartCaption.classList.add('is-unlocked');
        }
      }
      if (heartHint) {
        heartHint.textContent =
          idx < 2
            ? 'Wait for the arrow to pass, or tap to queue next'
            : 'Tap anytime to replay the three arrows';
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
        heartCaption.textContent = 'Click my heart to continue';
        heartCaption.classList.remove('is-unlocked');
      }
      if (heartHint) {
        heartHint.textContent = 'Drag to turn · Tap the heart';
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
    const starCount = prefersReducedMotion ? 70 : Math.min(180, Math.round((cw * ch) / 9000));
    for (let i = 0; i < starCount; i++) {
      stars.push({
        x: Math.random() * cw,
        y: Math.random() * ch,
        r: 0.65 + Math.random() * 1.6,
        baseAlpha: 0.25 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.8,
        color: starColors[i % starColors.length],
      });
    }

    // Build heart constellation points positioned gracefully above the hero copy
    heartStars = [];
    const count = prefersReducedMotion ? 60 : 120;
    const scale = Math.min(cw * 0.0155, 13.5, ch * 0.013);
    const centerX = cw * 0.5;
    const centerY = Math.min(ch * 0.24, 290);
    const palette = ['#fde68a', '#fda4af', '#fb7185', '#fff7ed', '#f9a8d4'];

    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2;
      const jitter = (Math.random() - 0.5) * 1.1;
      const hx = 16 * Math.pow(Math.sin(t), 3) + jitter;
      const hy = -(
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t)
      ) + jitter;
      const ox = Math.random() * cw;
      const oy = Math.random() * (ch * 0.55);
      heartStars.push({
        ox,
        oy,
        hx: centerX + hx * scale,
        hy: centerY + hy * scale,
        x: ox,
        y: oy,
        size: 1.4 + Math.random() * 2.1,
        color: palette[i % palette.length],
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
    constellationTimer = 7.5;
    const heroY = Math.min(ch * 0.24, 290);

    // Three staggered rose-gold fireworks framing the heart constellation
    spawnFirework(cw * 0.5, heroY, 64);
    window.setTimeout(() => spawnFirework(cw * 0.28, heroY + 42, 46), 240);
    window.setTimeout(() => spawnFirework(cw * 0.72, heroY + 26, 46), 460);

    // Release a graceful wave of rising lanterns carrying whispered notes
    for (let i = 0; i < 12; i++) {
      const lx = cw * (0.1 + Math.random() * 0.8);
      const ly = ch * (0.58 + Math.random() * 0.34);
      spawnLantern(lx, ly, true, i < 2);
    }

    lightSkyBtn.classList.add('is-lit');
    window.setTimeout(() => lightSkyBtn.classList.remove('is-lit'), 1200);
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

    // Soft outer halo
    const halo = ctx.createRadialGradient(swayX, l.y, 1, swayX, l.y, l.size * 2.9);
    halo.addColorStop(0, colors.glow);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(swayX, l.y, l.size * 2.9, 0, Math.PI * 2);
    ctx.fill();

    // Glowing paper lantern silhouette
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

    // Tiny flame base
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(swayX, l.y + h * 0.48, w * 0.16, w * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    // Whispered floating note beside tapped lanterns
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

      // Subtle beat-synced sky sparkle when song is actively playing
      if (!prefersReducedMotion && sample.isPlaying && sample.beatPulse > 0.72 && now - lastBeatSpark > 950) {
        lastBeatSpark = now;
        spawnLantern(cw * (0.08 + Math.random() * 0.84), ch + 20, false, false);
      }

      // Smooth ambient lantern release
      ambientLanternTimer -= dt;
      if (ambientLanternTimer <= 0) {
        ambientLanternTimer = prefersReducedMotion ? 3.8 : 1.7 + Math.random() * 1.4;
        spawnLantern(cw * (0.06 + Math.random() * 0.88), ch + 24, false, false);
      }

      // Shooting stars
      if (!prefersReducedMotion) {
        shootingCooldown -= dt;
        if (shootingCooldown <= 0) {
          shootingCooldown = 4.2 + Math.random() * 5.2;
          shootingStars.push({
            x: Math.random() * cw * 0.65,
            y: Math.random() * ch * 0.28,
            vx: 380 + Math.random() * 200,
            vy: 140 + Math.random() * 110,
            len: 90 + Math.random() * 75,
            life: 0,
            maxLife: 0.72,
          });
        }
      }

      // Update heart constellation energy
      if (constellationTimer > 0) {
        constellationTimer = Math.max(0, constellationTimer - dt);
        constellationEnergy += (1 - constellationEnergy) * (1 - Math.exp(-3.2 * dt));
      } else {
        constellationEnergy += (0 - constellationEnergy) * (1 - Math.exp(-1.1 * dt));
      }

      // Clear & paint deep velvety aurora horizon
      ctx.clearRect(0, 0, cw, ch);

      const auroraY = ch * 0.26;
      const auroraGrad = ctx.createRadialGradient(cw * 0.5, auroraY, 20, cw * 0.5, auroraY, Math.max(cw, ch) * 0.62);
      auroraGrad.addColorStop(0, `rgba(182, 28, 66, ${(0.18 + constellationEnergy * 0.14 + sample.beatPulse * 0.06).toFixed(3)})`);
      auroraGrad.addColorStop(0.45, 'rgba(38, 28, 78, 0.16)');
      auroraGrad.addColorStop(1, 'rgba(6, 5, 14, 0)');
      ctx.fillStyle = auroraGrad;
      ctx.fillRect(0, 0, cw, ch);

      const horizonGlow = ctx.createLinearGradient(0, ch * 0.66, 0, ch);
      horizonGlow.addColorStop(0, 'rgba(0, 0, 0, 0)');
      horizonGlow.addColorStop(1, 'rgba(136, 19, 55, 0.26)');
      ctx.fillStyle = horizonGlow;
      ctx.fillRect(0, ch * 0.66, cw, ch * 0.34);

      // Stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const tw = 0.55 + 0.45 * Math.sin(timeSec * s.speed + s.phase);
        ctx.globalAlpha = s.baseAlpha * tw;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Constellation heart formation (when "Light our sky" is pressed)
      if (constellationEnergy > 0.02) {
        const heartCenterX = cw * 0.5;
        const heartCenterY = Math.min(ch * 0.24, 290);

        for (let i = 0; i < heartStars.length; i++) {
          const hs = heartStars[i];
          const ease = constellationEnergy;
          hs.x = hs.ox + (hs.hx - hs.ox) * ease;
          hs.y = hs.oy + (hs.hy - hs.oy) * ease + Math.sin(timeSec * 1.4 + hs.phase) * 2.5 * ease;

          ctx.globalAlpha = (0.35 + 0.65 * ease) * (0.7 + 0.3 * Math.sin(timeSec * 3.1 + hs.phase));
          ctx.fillStyle = hs.color;
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, hs.size * (0.85 + sample.beatPulse * 0.3), 0, Math.PI * 2);
          ctx.fill();
        }

        // Initials glowing at center of constellation heart
        ctx.save();
        ctx.globalAlpha = Math.max(0, (constellationEnergy - 0.35) / 0.65) * 0.94;
        ctx.font = `italic 500 ${Math.round(Math.min(44, Math.max(24, cw * 0.042)))}px "Cormorant", Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(251, 113, 133, 0.78)';
        ctx.shadowBlur = 22;
        ctx.fillStyle = '#fffaf2';
        ctx.fillText(env.INITIALS_MONOGRAM, heartCenterX, heartCenterY);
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
