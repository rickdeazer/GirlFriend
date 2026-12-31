import {drawBloodHeart, drawCrimsonCrescent, drawCrimsonRose, drawInkKnot} from '../art/crimsonInkArt.ts';
import type {WaveformSample} from '../audio/waveformEngine.ts';
import {getAppEnv} from '../config/appEnv.ts';
import {MEDIA} from '../config/media.ts';

export interface PoemSectionController {
  element: HTMLElement;
  tick: (sample: WaveformSample) => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function createInkCanvas(
  w: number,
  h: number,
  className: string,
  drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.className = className;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(dpr, dpr);
    drawFn(ctx, w, h);
  }
  return canvas;
}

interface PoemDustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  tone: 'gold' | 'rose' | 'ivory';
}

/**
 * Standalone Poem Chapter rendered directly after the 3D Book closes.
 * Features a living warm cotton-paper Canvas backdrop with breathing candlelight,
 * drifting gold-leaf dust motes, delicate editorial filigree framing, and a
 * staggered ink-bloom reveal triggered as each stanza scrolls into view.
 */
export function createPoemSection(): PoemSectionController {
  const env = getAppEnv();
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const section = document.createElement('section');
  section.id = 'poem';
  section.className = 'poem-inline-section';
  section.setAttribute('data-poem-section', '');
  section.setAttribute('aria-label', env.POEM_TITLE || 'Poem');

  // Hand-cut deckled CRIMSON RED torn paper top edge overlapping the closing cube
  const tornEdge = document.createElement('div');
  tornEdge.className = 'poem-torn-edge';
  tornEdge.setAttribute('aria-hidden', 'true');
  tornEdge.innerHTML = `
    <svg viewBox="0 0 1440 120" preserveAspectRatio="none" focusable="false">
      <defs>
        <linearGradient id="poem-torn-red-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#6b0c21" />
          <stop offset="48%" stop-color="#9e1b32" />
          <stop offset="100%" stop-color="#b8253f" />
        </linearGradient>
        <linearGradient id="poem-torn-cream-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f2e4d3" />
          <stop offset="100%" stop-color="#faf5ec" />
        </linearGradient>
        <filter id="poem-tear-shadow" x="-2%" y="-25%" width="104%" height="180%">
          <feDropShadow dx="0" dy="-6" stdDeviation="6" flood-color="#1a050b" flood-opacity="0.46" />
        </filter>
      </defs>
      <!-- Outer jagged deep-crimson hand-cut red edge -->
      <path
        filter="url(#poem-tear-shadow)"
        fill="url(#poem-torn-red-grad)"
        d="M0,120 L0,48 L36,36 L74,50 L118,28 L160,44 L198,22 L242,46 L290,30 L332,48 L374,18 L416,38 L466,24 L512,50 L558,32 L606,14 L650,42 L696,26 L742,48 L792,20 L838,40 L884,26 L932,50 L976,16 L1022,38 L1072,22 L1116,46 L1164,28 L1208,48 L1254,20 L1302,42 L1346,28 L1392,46 L1440,32 L1440,120 Z"
      />
      <!-- Rough inner fiber sheen along the cut lip -->
      <path
        fill="none"
        stroke="rgba(255, 224, 214, 0.34)"
        stroke-width="2"
        d="M0,56 L36,44 L74,58 L118,37 L160,52 L198,31 L242,54 L290,38 L332,56 L374,27 L416,47 L466,33 L512,58 L558,41 L606,23 L650,51 L696,35 L742,56 L792,29 L838,48 L884,35 L932,58 L976,25 L1022,47 L1072,31 L1116,54 L1164,37 L1208,56 L1254,29 L1302,51 L1346,37 L1392,55 L1440,41"
      />
      <!-- Warm cream handmade cotton paper rising immediately beneath the red border -->
      <path
        fill="url(#poem-torn-cream-grad)"
        d="M0,120 L0,76 L38,68 L78,82 L122,60 L166,76 L204,58 L248,78 L292,64 L334,82 L380,54 L424,72 L472,58 L516,80 L562,64 L610,50 L656,74 L702,60 L748,80 L798,54 L844,74 L890,60 L936,82 L982,52 L1028,72 L1078,56 L1122,78 L1170,62 L1214,80 L1260,54 L1306,74 L1352,60 L1396,78 L1440,66 L1440,120 Z"
      />
    </svg>
  `;
  section.appendChild(tornEdge);

  // Full-bleed living parchment & candlelight ambient canvas
  const ambientCanvas = document.createElement('canvas');
  ambientCanvas.className = 'poem-ambient-canvas';
  ambientCanvas.setAttribute('aria-hidden', 'true');
  section.appendChild(ambientCanvas);

  // Delicate architectural edge vignette overlay so text stays effortlessly readable
  const vignette = document.createElement('div');
  vignette.className = 'poem-paper-vignette';
  vignette.setAttribute('aria-hidden', 'true');
  section.appendChild(vignette);

  const inner = document.createElement('div');
  inner.className = 'poem-inline-inner';

  // Delicate archival corner hairline marks
  const frameMarks = document.createElement('div');
  frameMarks.className = 'poem-archival-corners';
  frameMarks.setAttribute('aria-hidden', 'true');
  frameMarks.innerHTML =
    '<span class="poem-corner poem-corner--tl"></span>' +
    '<span class="poem-corner poem-corner--tr"></span>' +
    '<span class="poem-corner poem-corner--bl"></span>' +
    '<span class="poem-corner poem-corner--br"></span>';
  inner.appendChild(frameMarks);

  const revealTargets: HTMLElement[] = [];

  const header = document.createElement('header');
  header.className = 'poem-inline-header poem-reveal';
  header.innerHTML = `
    <span class="poem-inline-eyebrow">${escapeHtml(env.POEM_EYEBROW)}</span>
    <h2 class="poem-inline-title">${escapeHtml(env.POEM_TITLE)}</h2>
    <span class="poem-inline-rule" aria-hidden="true"></span>
  `;
  inner.appendChild(header);
  revealTargets.push(header);

  const flow = document.createElement('div');
  flow.className = 'poem-inline-flow';

  // Raw crimson blood-ink heart crest opening the poem
  const heartArt = createInkCanvas(188, 196, 'poem-ink-art poem-header-art poem-reveal', (ctx, w, h) => {
    drawBloodHeart(ctx, w * 0.5, h * 0.44, 54, {showInitial: false, lightPaper: true});
  });
  flow.appendChild(heartArt);
  revealTargets.push(heartArt);

  const stanzaEls: HTMLElement[] = [];

  MEDIA.poem.forEach((stanza, idx) => {
    const block = document.createElement('article');
    block.className = 'poem-inline-stanza poem-reveal';
    stanza.lines.forEach((line, lineIdx) => {
      const p = document.createElement('p');
      p.className = 'poem-inline-line';
      p.style.setProperty('--line-idx', String(lineIdx));
      p.innerHTML = line;
      block.appendChild(p);
    });
    flow.appendChild(block);
    stanzaEls.push(block);
    revealTargets.push(block);

    if (idx === 0) {
      const roseArt = createInkCanvas(116, 138, 'poem-ink-art poem-margin-art poem-margin-right poem-reveal', (ctx, w, h) => {
        drawCrimsonRose(ctx, w * 0.5, h * 0.46, 40, true);
      });
      flow.appendChild(roseArt);
      revealTargets.push(roseArt);
    } else if (idx === 1) {
      const crescentArt = createInkCanvas(90, 90, 'poem-ink-art poem-margin-art poem-margin-left poem-reveal', (ctx, w, h) => {
        drawCrimsonCrescent(ctx, w * 0.5, h * 0.5, 25, true);
      });
      flow.appendChild(crescentArt);
      revealTargets.push(crescentArt);
    }
  });

  const footerRow = document.createElement('div');
  footerRow.className = 'poem-footer-row poem-inline-footer poem-reveal';
  footerRow.appendChild(
    createInkCanvas(136, 72, 'poem-ink-art poem-footer-knot', (ctx, w, h) => {
      drawInkKnot(ctx, w * 0.5, h * 0.5, 46, true);
    }),
  );
  const sig = document.createElement('div');
  sig.className = 'poem-signature';
  sig.textContent = env.POEM_SIGNATURE;
  footerRow.appendChild(sig);
  flow.appendChild(footerRow);
  revealTargets.push(footerRow);

  const continueCue = document.createElement('a');
  continueCue.href = '#finale';
  continueCue.className = 'poem-continue-cue poem-reveal';
  continueCue.innerHTML = `<span>Continue to the final chapter</span><span aria-hidden="true">&darr;</span>`;
  continueCue.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('finale')?.scrollIntoView({behavior: 'smooth'});
  });
  revealTargets.push(continueCue);

  inner.appendChild(flow);
  inner.appendChild(continueCue);
  section.appendChild(inner);

  // Poetic scroll-triggered ink-bloom reveal (IntersectionObserver)
  if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
    revealTargets.forEach((el) => el.classList.add('is-revealed'));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      {threshold: 0.16, rootMargin: '0px 0px -8% 0px'},
    );
    revealTargets.forEach((el) => observer.observe(el));
  }

  // Offscreen cotton-paper fiber grain tile (built once for buttery 60fps rendering)
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 220;
  grainCanvas.height = 220;
  const gCtx = grainCanvas.getContext('2d');
  if (gCtx) {
    for (let i = 0; i < 680; i++) {
      const gx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const gy = (Math.sin(i * 78.233 + 1.4) * 43758.5453) % 1;
      const px = Math.abs(gx) * 220;
      const py = Math.abs(gy) * 220;
      const len = 2 + (i % 5) * 1.4;
      const ang = ((i * 37) % 180) * (Math.PI / 180);
      gCtx.strokeStyle =
        i % 3 === 0 ? 'rgba(92, 54, 44, 0.036)' : 'rgba(255, 252, 245, 0.068)';
      gCtx.lineWidth = 0.7;
      gCtx.beginPath();
      gCtx.moveTo(px, py);
      gCtx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
      gCtx.stroke();
    }
    // Delicate deckle specks
    for (let i = 0; i < 95; i++) {
      const sx = Math.abs((Math.sin(i * 45.123) * 43758.5453) % 1) * 220;
      const sy = Math.abs((Math.sin(i * 91.771) * 43758.5453) % 1) * 220;
      gCtx.fillStyle = i % 4 === 0 ? 'rgba(122, 18, 36, 0.04)' : 'rgba(110, 78, 52, 0.03)';
      gCtx.beginPath();
      gCtx.arc(sx, sy, 0.5 + (i % 3) * 0.35, 0, Math.PI * 2);
      gCtx.fill();
    }
  }

  const aCtx = ambientCanvas.getContext('2d');
  const grainPattern = aCtx ? aCtx.createPattern(grainCanvas, 'repeat') : null;
  let cw = 1;
  let ch = 1;
  let dustMotes: PoemDustMote[] = [];

  const resizeAmbient = () => {
    const rect = section.getBoundingClientRect();
    cw = Math.max(1, Math.round(rect.width || window.innerWidth));
    ch = Math.max(1, Math.round(rect.height || window.innerHeight * 1.3));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ambientCanvas.width = Math.floor(cw * dpr);
    ambientCanvas.height = Math.floor(ch * dpr);
    ambientCanvas.style.width = `${cw}px`;
    ambientCanvas.style.height = `${ch}px`;
    if (aCtx) aCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const moteCount = prefersReducedMotion ? 14 : Math.min(48, Math.max(22, Math.round((cw * ch) / 36000)));
    const tones: Array<'gold' | 'rose' | 'ivory'> = ['gold', 'rose', 'ivory'];
    dustMotes = Array.from({length: moteCount}, (_, i) => ({
      x: Math.random() * cw,
      y: Math.random() * ch,
      r: 0.9 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 9,
      vy: -6 - Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      tone: tones[i % tones.length],
    }));
  };
  resizeAmbient();
  window.addEventListener('resize', resizeAmbient);

  let lastLitIdx = -1;
  let lastTickMs = performance.now();
  let animSec = 0;

  return {
    element: section,
    tick(sample: WaveformSample) {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTickMs) / 1000));
      lastTickMs = now;
      animSec += dt;

      // Sync stanza beat highlight
      if (stanzaEls.length) {
        const nextLitIdx = sample.isPlaying ? Math.floor(sample.beatIndex / 6) % stanzaEls.length : -1;
        if (nextLitIdx !== lastLitIdx) {
          stanzaEls.forEach((el, idx) => {
            el.classList.toggle('is-lit', idx === nextLitIdx);
          });
          lastLitIdx = nextLitIdx;
        }
      }

      if (!aCtx) return;
      aCtx.clearRect(0, 0, cw, ch);

      // Subtle living warm-paper candlelit gradient washes
      const beatGlow = sample.isPlaying ? sample.beatPulse * 0.045 + sample.mid * 0.025 : 0;

      const c1x = cw * (0.28 + Math.sin(animSec * 0.22) * 0.08);
      const c1y = ch * (0.18 + Math.cos(animSec * 0.17) * 0.05);
      const g1 = aCtx.createRadialGradient(c1x, c1y, 10, c1x, c1y, Math.max(cw, ch) * 0.52);
      g1.addColorStop(0, `rgba(218, 165, 112, ${(0.21 + beatGlow).toFixed(3)})`);
      g1.addColorStop(0.55, 'rgba(244, 214, 186, 0.07)');
      g1.addColorStop(1, 'rgba(245, 237, 226, 0)');
      aCtx.fillStyle = g1;
      aCtx.fillRect(0, 0, cw, ch);

      const c2x = cw * (0.76 + Math.cos(animSec * 0.19) * 0.07);
      const c2y = ch * (0.58 + Math.sin(animSec * 0.24) * 0.06);
      const g2 = aCtx.createRadialGradient(c2x, c2y, 10, c2x, c2y, Math.max(cw, ch) * 0.5);
      g2.addColorStop(0, `rgba(176, 56, 78, ${(0.11 + beatGlow * 0.85).toFixed(3)})`);
      g2.addColorStop(0.5, 'rgba(222, 168, 168, 0.05)');
      g2.addColorStop(1, 'rgba(239, 228, 215, 0)');
      aCtx.fillStyle = g2;
      aCtx.fillRect(0, 0, cw, ch);

      const c3x = cw * (0.48 + Math.sin(animSec * 0.14 + 2.1) * 0.1);
      const c3y = ch * (0.86 + Math.cos(animSec * 0.21) * 0.04);
      const g3 = aCtx.createRadialGradient(c3x, c3y, 10, c3x, c3y, Math.max(cw, ch) * 0.44);
      g3.addColorStop(0, 'rgba(138, 32, 54, 0.09)');
      g3.addColorStop(1, 'rgba(239, 228, 215, 0)');
      aCtx.fillStyle = g3;
      aCtx.fillRect(0, 0, cw, ch);

      // Lay procedural cotton-paper grain across the section
      if (grainPattern) {
        aCtx.fillStyle = grainPattern;
        aCtx.fillRect(0, 0, cw, ch);
      }

      // Whisper-faint botanical calligraphic sweeping arcs framing the margins
      aCtx.save();
      aCtx.strokeStyle = 'rgba(122, 18, 36, 0.055)';
      aCtx.lineWidth = 1;
      const sway = Math.sin(animSec * 0.35) * 14;
      aCtx.beginPath();
      aCtx.moveTo(-40, ch * 0.12);
      aCtx.bezierCurveTo(cw * 0.18 + sway, ch * 0.32, cw * 0.08 - sway, ch * 0.68, -20, ch * 0.9);
      aCtx.stroke();

      aCtx.beginPath();
      aCtx.moveTo(cw + 40, ch * 0.16);
      aCtx.bezierCurveTo(cw * 0.82 - sway, ch * 0.38, cw * 0.92 + sway, ch * 0.72, cw + 20, ch * 0.92);
      aCtx.stroke();
      aCtx.restore();

      // Floating warm gold-leaf & rose-ink dust motes
      if (!prefersReducedMotion) {
        for (let i = 0; i < dustMotes.length; i++) {
          const m = dustMotes[i];
          m.x += (m.vx + Math.sin(animSec * 0.65 + m.phase) * 8) * dt;
          m.y += m.vy * dt;
          if (m.y < -12) {
            m.y = ch + 12;
            m.x = Math.random() * cw;
          }
          if (m.x < -12) m.x = cw + 12;
          if (m.x > cw + 12) m.x = -12;

          const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(animSec * 1.9 + m.phase));
          const col =
            m.tone === 'gold'
              ? `rgba(184, 134, 58, ${(0.34 * tw + beatGlow * 1.6).toFixed(3)})`
              : m.tone === 'rose'
                ? `rgba(158, 27, 50, ${(0.24 * tw + beatGlow).toFixed(3)})`
                : `rgba(255, 250, 240, ${(0.62 * tw).toFixed(3)})`;
          aCtx.fillStyle = col;
          aCtx.beginPath();
          aCtx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          aCtx.fill();
        }
      }
    },
  };
}
