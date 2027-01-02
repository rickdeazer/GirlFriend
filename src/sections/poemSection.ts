import {drawBloodHeart, drawCrimsonCrescent, drawCrimsonRose, drawInkKnot} from '../art/crimsonInkArt.ts';
import poemGardenBgUrl from '../assets/images/poem_garden_bg_1798878209394.jpg';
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

  // Artistic botanical garland of layered crimson roses & gold-veined vines crowning the poem
  const roseBorder = document.createElement('div');
  roseBorder.className = 'poem-rose-border';
  roseBorder.setAttribute('aria-hidden', 'true');
  const buildRoseSvg = (cx: number, cy: number, s: number, rot: number, tint: 'deep' | 'crimson' | 'blush'): string => {
    const outerId = tint === 'deep' ? 'rose-pet-deep' : tint === 'blush' ? 'rose-pet-blush' : 'rose-pet-crim';
    const innerId = tint === 'blush' ? 'rose-pet-crim' : 'rose-pet-core';
    return `
      <g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s})">
        <g fill="url(#${outerId})" stroke="rgba(54,8,18,0.38)" stroke-width="0.7">
          <path d="M0,-32 C16,-36 30,-20 26,-4 C18,6 6,6 0,2 C-6,6 -18,6 -26,-4 C-30,-20 -16,-36 0,-32 Z" />
          <path d="M30,-10 C38,4 28,24 10,26 C-2,20 -4,8 2,0 C10,-8 22,-14 30,-10 Z" />
          <path d="M-30,-10 C-38,4 -28,24 -10,26 C2,20 4,8 -2,0 C-10,-8 -22,-14 -30,-10 Z" />
          <path d="M-14,24 C-2,36 16,34 22,18 C16,8 4,6 -2,10 C-8,12 -14,18 -14,24 Z" />
        </g>
        <g fill="url(#rose-pet-mid)" stroke="rgba(255,214,208,0.36)" stroke-width="0.6">
          <path d="M0,-22 C12,-24 20,-12 16,0 C10,8 -4,8 -10,0 C-16,-10 -12,-24 0,-22 Z" />
          <path d="M18,-2 C22,10 12,20 -2,18 C-10,14 -10,2 -2,-4 C6,-8 14,-6 18,-2 Z" />
          <path d="M-18,-2 C-22,10 -12,20 2,18 C10,14 10,2 -2,-4 C-6,-8 -14,-6 -18,-2 Z" />
        </g>
        <g fill="url(#${innerId})" stroke="rgba(253,230,138,0.42)" stroke-width="0.55">
          <path d="M-9,-7 C-4,-15 8,-14 10,-4 C11,6 1,11 -6,6 C-12,2 -13,-3 -9,-7 Z" />
          <path d="M-4,-3 C0,-8 6,-6 5,0 C4,5 -3,6 -5,1 C-6,-1 -5,-2 -4,-3 Z" />
        </g>
        <circle cx="0" cy="-1" r="2.2" fill="#f7d594" opacity="0.72" />
      </g>
    `;
  };
  const buildLeafSvg = (x: number, y: number, s: number, rot: number): string => `
    <g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
      <path d="M0,0 C10,-16 32,-18 44,-2 C32,14 12,14 0,0 Z" fill="url(#rose-leaf-grad)" stroke="rgba(18,38,24,0.45)" stroke-width="0.7" />
      <path d="M2,0 Q20,-1 40,-2" fill="none" stroke="rgba(232,198,130,0.45)" stroke-width="0.8" />
    </g>
  `;
  roseBorder.innerHTML = `
    <svg viewBox="0 0 1440 210" preserveAspectRatio="xMidYMax slice" focusable="false">
      <defs>
        <linearGradient id="poem-cream-arch" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f7efe3" />
          <stop offset="100%" stop-color="#faf5ec" />
        </linearGradient>
        <radialGradient id="rose-pet-deep" cx="42%" cy="32%" r="72%">
          <stop offset="0%" stop-color="#a61c39" />
          <stop offset="58%" stop-color="#690b21" />
          <stop offset="100%" stop-color="#350410" />
        </radialGradient>
        <radialGradient id="rose-pet-crim" cx="38%" cy="30%" r="74%">
          <stop offset="0%" stop-color="#e03a5a" />
          <stop offset="54%" stop-color="#9e1b32" />
          <stop offset="100%" stop-color="#4e0819" />
        </radialGradient>
        <radialGradient id="rose-pet-blush" cx="36%" cy="28%" r="76%">
          <stop offset="0%" stop-color="#fecdd3" />
          <stop offset="52%" stop-color="#e11d48" />
          <stop offset="100%" stop-color="#7c1028" />
        </radialGradient>
        <radialGradient id="rose-pet-mid" cx="40%" cy="26%" r="75%">
          <stop offset="0%" stop-color="#fb7185" />
          <stop offset="55%" stop-color="#be123c" />
          <stop offset="100%" stop-color="#5c0a1e" />
        </radialGradient>
        <radialGradient id="rose-pet-core" cx="48%" cy="40%" r="65%">
          <stop offset="0%" stop-color="#580719" />
          <stop offset="70%" stop-color="#38030f" />
          <stop offset="100%" stop-color="#1f0107" />
        </radialGradient>
        <linearGradient id="rose-leaf-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#3c664a" />
          <stop offset="55%" stop-color="#22402e" />
          <stop offset="100%" stop-color="#13261b" />
        </linearGradient>
        <linearGradient id="rose-vine-grad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#2c4932" />
          <stop offset="50%" stop-color="#5b4932" />
          <stop offset="100%" stop-color="#2c4932" />
        </linearGradient>
      </defs>
      <!-- Soft scalloped cotton parchment rising gently behind the rose arch -->
      <path
        fill="url(#poem-cream-arch)"
        d="M0,210 L0,136 C160,122 280,104 420,118 C540,129 630,96 720,96 C810,96 900,129 1020,118 C1160,104 1280,122 1440,136 L1440,210 Z"
      />
      <!-- Fine champagne-gold arch contour hugging the cream edge -->
      <path
        fill="none"
        stroke="rgba(168,124,62,0.42)"
        stroke-width="1.4"
        d="M0,136 C160,122 280,104 420,118 C540,129 630,96 720,96 C810,96 900,129 1020,118 C1160,104 1280,122 1440,136"
      />
      <!-- Flowing intertwined botanical stems -->
      <path
        fill="none"
        stroke="url(#rose-vine-grad)"
        stroke-width="3.2"
        stroke-linecap="round"
        d="M-10,122 C150,92 270,132 420,104 C550,80 630,118 720,92 C810,66 900,118 1030,102 C1170,84 1290,126 1450,112"
      />
      <path
        fill="none"
        stroke="rgba(182,142,84,0.52)"
        stroke-width="1.2"
        stroke-linecap="round"
        d="M60,136 C210,100 350,142 520,112 C620,94 670,124 720,106 C780,84 850,128 960,108 C1110,82 1240,134 1390,120"
      />
      <!-- Layered leaves fanning organically behind each rose -->
      ${buildLeafSvg(120, 122, 1.05, -26)}
      ${buildLeafSvg(178, 122, 0.92, 162)}
      ${buildLeafSvg(342, 114, 1.12, -34)}
      ${buildLeafSvg(418, 108, 0.98, 22)}
      ${buildLeafSvg(545, 110, 1.08, -150)}
      ${buildLeafSvg(662, 100, 1.24, -148)}
      ${buildLeafSvg(778, 100, 1.24, -30)}
      ${buildLeafSvg(720, 118, 0.95, 58)}
      ${buildLeafSvg(898, 112, 1.06, -32)}
      ${buildLeafSvg(1032, 108, 1.08, 154)}
      ${buildLeafSvg(1136, 112, 0.94, 24)}
      ${buildLeafSvg(1264, 120, 1.06, -158)}
      ${buildLeafSvg(1344, 122, 0.96, -24)}
      <!-- Subtle loose petals floating gently onto the parchment -->
      <path d="M510,152 C518,144 532,148 526,158 C520,164 508,160 510,152 Z" fill="url(#rose-pet-crim)" opacity="0.72" />
      <path d="M936,158 C946,150 960,156 952,166 C944,172 932,166 936,158 Z" fill="url(#rose-pet-blush)" opacity="0.68" />
      <path d="M276,148 C284,142 296,146 292,154 C286,160 274,156 276,148 Z" fill="url(#rose-pet-deep)" opacity="0.66" />
      <path d="M1174,150 C1184,142 1196,148 1190,158 C1182,162 1170,156 1174,150 Z" fill="url(#rose-pet-crim)" opacity="0.7" />
      <!-- Centerpiece & cascading layered velvety roses -->
      ${buildRoseSvg(150, 122, 0.88, -14, 'deep')}
      ${buildRoseSvg(382, 110, 1.08, 12, 'crimson')}
      ${buildRoseSvg(572, 112, 0.78, -22, 'blush')}
      ${buildRoseSvg(720, 96, 1.42, 4, 'crimson')}
      ${buildRoseSvg(668, 108, 0.76, -34, 'deep')}
      ${buildRoseSvg(774, 110, 0.76, 30, 'blush')}
      ${buildRoseSvg(1018, 110, 1.06, -10, 'crimson')}
      ${buildRoseSvg(1288, 120, 0.9, 16, 'deep')}
    </svg>
  `;
  section.appendChild(roseBorder);

  // Natural botanical garden backdrop behind the entire poem screen (NOT inside cards)
  const naturalBg = document.createElement('div');
  naturalBg.className = 'poem-natural-backdrop';
  naturalBg.setAttribute('aria-hidden', 'true');
  naturalBg.style.backgroundImage = `url("${poemGardenBgUrl}")`;
  section.appendChild(naturalBg);

  // Procedural seamless carved limestone/travertine grain texture for the 3D stone tablets
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 320;
  stoneCanvas.height = 320;
  const stCtx = stoneCanvas.getContext('2d');
  if (stCtx) {
    stCtx.fillStyle = '#d8d0c4';
    stCtx.fillRect(0, 0, 320, 320);

    // Subtle organic mineral mottling patches
    for (let i = 0; i < 42; i++) {
      const px = Math.sin(i * 19.7 + 1.3) * 0.5 + 0.5;
      const py = Math.cos(i * 13.1 + 4.2) * 0.5 + 0.5;
      const r = 18 + (i % 5) * 14;
      const mg = stCtx.createRadialGradient(px * 320, py * 320, 2, px * 320, py * 320, r);
      const tone = i % 3 === 0 ? 'rgba(92, 84, 74, 0.085)' : i % 3 === 1 ? 'rgba(248, 244, 236, 0.14)' : 'rgba(134, 122, 108, 0.075)';
      mg.addColorStop(0, tone);
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      stCtx.fillStyle = mg;
      stCtx.beginPath();
      stCtx.arc(px * 320, py * 320, r, 0, Math.PI * 2);
      stCtx.fill();
    }

    // Fine natural mineral veins / hairline fractures
    stCtx.strokeStyle = 'rgba(72, 64, 56, 0.13)';
    for (let v = 0; v < 7; v++) {
      stCtx.lineWidth = 0.7 + (v % 2) * 0.4;
      stCtx.beginPath();
      let vx = (v * 51) % 320;
      let vy = (v * 73) % 320;
      stCtx.moveTo(vx, vy);
      for (let s = 0; s < 5; s++) {
        vx += 24 + Math.sin(v * 7 + s * 3.1) * 16;
        vy += 12 + Math.cos(v * 5 + s * 2.4) * 18;
        stCtx.lineTo(vx, vy);
      }
      stCtx.stroke();
    }

    // Crisp pitted limestone pores & quartz specks
    for (let p = 0; p < 1600; p++) {
      const s1 = Math.sin(p * 12.9898) * 43758.5453;
      const s2 = Math.sin(p * 78.233 + 1.9) * 24634.6345;
      const fx = (s1 - Math.floor(s1)) * 320;
      const fy = (s2 - Math.floor(s2)) * 320;
      const sz = p % 11 === 0 ? 2 : 1;
      stCtx.fillStyle =
        p % 5 === 0
          ? 'rgba(54, 48, 42, 0.16)'
          : p % 3 === 0
            ? 'rgba(255, 252, 245, 0.22)'
            : 'rgba(116, 106, 94, 0.12)';
      stCtx.fillRect(fx, fy, sz, sz);
    }
    section.style.setProperty('--stone-tex', `url("${stoneCanvas.toDataURL('image/png')}")`);
  }

  // Full-bleed sunlit dust motes & warm atmospheric light canvas over the natural backdrop
  const ambientCanvas = document.createElement('canvas');
  ambientCanvas.className = 'poem-ambient-canvas';
  ambientCanvas.setAttribute('aria-hidden', 'true');
  section.appendChild(ambientCanvas);

  // Soft forest-to-twilight edge vignette so the garden frames the floating 3D cards cleanly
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
  flow.className = 'poem-inline-flow poem-card-strand';

  const toRoman = (n: number): string => {
    const map: Array<[number, string]> = [
      [10, 'X'],
      [9, 'IX'],
      [5, 'V'],
      [4, 'IV'],
      [1, 'I'],
    ];
    let val = Math.max(1, n);
    let out = '';
    for (const [num, sym] of map) {
      while (val >= num) {
        out += sym;
        val -= num;
      }
    }
    return out;
  };

  interface LiveRopeEntry {
    wrap: HTMLDivElement;
    svg: SVGSVGElement;
    shadowPath: SVGPathElement;
    corePath: SVGPathElement;
    darkStrand: SVGPathElement;
    lightStrand: SVGPathElement;
    wispsPath: SVGPathElement;
    knotTop: SVGGElement;
    knotBot: SVGGElement;
    fromEl: HTMLElement | null;
    toEl: HTMLElement | null;
    variant: number;
    fromYFrac: number;
    toYFrac: number;
    lastW: number;
    lastH: number;
  }
  const liveRopes: LiveRopeEntry[] = [];

  // Realistic twisted hemp/twine rope SVG joining one moving 3D stone card eyelet to the next
  const createRopeConnector = (
    variant: number,
    height: number,
    side: 'none' | 'left' | 'right' = 'none',
    endCenter = false,
  ): {wrap: HTMLDivElement; entry: LiveRopeEntry} => {
    const wrap = document.createElement('div');
    wrap.className = `poem-rope-connector poem-rope-connector--${variant % 2 === 0 ? 'l' : 'r'}`;
    wrap.style.setProperty('--rope-h', `${height}px`);
    wrap.setAttribute('aria-hidden', 'true');

    // Initial fallback geometry matching un-shifted layout (updated live every frame in tick())
    const startX = 110;
    const endX = endCenter ? 110 : 110;
    const d = `M ${startX} 0 C ${startX - 8} ${Math.round(height * 0.34)}, ${endX + 8} ${Math.round(height * 0.66)}, ${endX} ${height}`;
    const shadowD = `M ${startX + 4} 3 C ${startX - 4} ${Math.round(height * 0.36)}, ${endX + 12} ${Math.round(height * 0.68)}, ${endX + 4} ${height + 3}`;
    const gradId = `twine-grad-${variant + 2}`;

    const knotInnerTop = `
      <ellipse cx="0" cy="0" rx="6.4" ry="4.4" fill="#8f6c48" stroke="#4f3620" stroke-width="1" />
      <path d="M-5,-2 C-2,-5 3,-4 5,1" fill="none" stroke="#d8be98" stroke-width="1.2" stroke-linecap="round" />
      <path d="M-4,2 C-1,-1 3,0 5,4" fill="none" stroke="#5b3e24" stroke-width="1" stroke-linecap="round" />
      <path d="M-6,1 L-12,5 M6,1 L11,-3" stroke="#9e7b56" stroke-width="0.7" opacity="0.65" stroke-linecap="round" />
    `;
    const knotInnerBot = `
      <ellipse cx="0" cy="0" rx="6.4" ry="4.4" fill="#8f6c48" stroke="#4f3620" stroke-width="1" />
      <path d="M-5,-1 C-2,-4 3,-3 5,2" fill="none" stroke="#d8be98" stroke-width="1.2" stroke-linecap="round" />
      <path d="M-4,3 C-1,0 3,1 5,4" fill="none" stroke="#5b3e24" stroke-width="1" stroke-linecap="round" />
      <path d="M-6,-1 L-11,-5 M6,1 L12,5" stroke="#9e7b56" stroke-width="0.7" opacity="0.65" stroke-linecap="round" />
    `;

    wrap.innerHTML = `
      <svg class="poem-rope-svg" viewBox="0 0 220 ${height}" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#3c2a1b" />
            <stop offset="45%" stop-color="#8c6d4d" />
            <stop offset="100%" stop-color="#322215" />
          </linearGradient>
        </defs>
        <path class="rope-shadow" d="${shadowD}" fill="none" stroke="rgba(16, 12, 8, 0.42)" stroke-width="6.2" stroke-linecap="round" />
        <path class="rope-core" d="${d}" fill="none" stroke="url(#${gradId})" stroke-width="4.6" stroke-linecap="round" />
        <path class="rope-dark" d="${d}" fill="none" stroke="#24170e" stroke-width="3.6" stroke-dasharray="3.5 5.5" stroke-linecap="butt" opacity="0.82" />
        <path class="rope-light" d="${d}" fill="none" stroke="#cbb08b" stroke-width="1.9" stroke-dasharray="2.5 6.5" stroke-dashoffset="3" stroke-linecap="butt" opacity="0.7" />
        <path class="rope-wisps" d="" stroke="#9a754f" stroke-width="0.8" stroke-linecap="round" opacity="0.62" />
        <g class="rope-knot-top" transform="translate(${startX} 0)">${knotInnerTop}</g>
        <g class="rope-knot-bot" transform="translate(${endX} ${height})">${knotInnerBot}</g>
      </svg>
    `;

    const svg = wrap.querySelector('svg') as SVGSVGElement;
    const entry: LiveRopeEntry = {
      wrap,
      svg,
      shadowPath: svg.querySelector('.rope-shadow') as SVGPathElement,
      corePath: svg.querySelector('.rope-core') as SVGPathElement,
      darkStrand: svg.querySelector('.rope-dark') as SVGPathElement,
      lightStrand: svg.querySelector('.rope-light') as SVGPathElement,
      wispsPath: svg.querySelector('.rope-wisps') as SVGPathElement,
      knotTop: svg.querySelector('.rope-knot-top') as SVGGElement,
      knotBot: svg.querySelector('.rope-knot-bot') as SVGGElement,
      fromEl: null,
      toEl: null,
      variant,
      fromYFrac: 0.5,
      toYFrac: 0.5,
      lastW: 0,
      lastH: 0,
    };
    liveRopes.push(entry);

    if (side === 'right') {
      const roseArt = createInkCanvas(
        104,
        124,
        'poem-ink-art poem-rope-charm poem-rope-charm--right poem-reveal',
        (ctx, w, h) => {
          drawCrimsonRose(ctx, w * 0.5, h * 0.46, 36, true);
        },
      );
      wrap.appendChild(roseArt);
      revealTargets.push(roseArt);
    } else if (side === 'left') {
      const crescentArt = createInkCanvas(
        86,
        86,
        'poem-ink-art poem-rope-charm poem-rope-charm--left poem-reveal',
        (ctx, w, h) => {
          drawCrimsonCrescent(ctx, w * 0.5, h * 0.5, 24, true);
        },
      );
      wrap.appendChild(crescentArt);
      revealTargets.push(crescentArt);
    }

    return {wrap, entry};
  };

  // Raw crimson blood-ink heart crest opening the poem
  const heartArt = createInkCanvas(188, 196, 'poem-ink-art poem-header-art poem-reveal', (ctx, w, h) => {
    drawBloodHeart(ctx, w * 0.5, h * 0.44, 54, {showInitial: false, lightPaper: true});
  });
  flow.appendChild(heartArt);
  revealTargets.push(heartArt);

  // Leading twine cord tying the heart crest down to the first carved stone tablet
  const leadRope = createRopeConnector(-1, 68);
  leadRope.entry.fromEl = heartArt;
  leadRope.entry.fromYFrac = 0.72;
  flow.appendChild(leadRope.wrap);
  let pendingRope: LiveRopeEntry | null = leadRope.entry;

  interface CardMotionEntry {
    shell: HTMLDivElement;
    face: HTMLElement;
    baseRot: number;
    baseShift: number;
    phase: number;
    smoothRx: number;
    smoothZ: number;
    staticTop: number;
    staticHeight: number;
  }
  const stanzaEls: HTMLElement[] = [];
  const cardMotions: CardMotionEntry[] = [];
  const cardTilts = [-2.1, 1.85, -1.65, 2.05];
  const cardOffsets = [-16, 18, -12, 16];

  MEDIA.poem.forEach((stanza, idx) => {
    const shell = document.createElement('div');
    const shapeVariant = idx % 4;
    shell.className = `poem-card-shell poem-card-shell--v${shapeVariant} ${idx % 2 === 0 ? 'is-tilt-l' : 'is-tilt-r'}`;
    shell.style.setProperty('--card-rot', `${cardTilts[shapeVariant]}deg`);
    shell.style.setProperty('--card-shift', `${cardOffsets[shapeVariant]}px`);
    shell.style.setProperty('--card-phase', `${(idx * 1.45).toFixed(2)}s`);

    const block = document.createElement('article');
    block.className = `poem-inline-stanza poem-cut-card poem-cut-card--v${shapeVariant} poem-reveal`;

    // Punched brass eyelet at the top where the rope ties on
    const topEyelet = document.createElement('span');
    topEyelet.className = 'poem-card-eyelet poem-card-eyelet--top';
    topEyelet.setAttribute('aria-hidden', 'true');
    block.appendChild(topEyelet);

    // Subtle hand-stamped card number & crimson tack line
    const cardMeta = document.createElement('div');
    cardMeta.className = 'poem-card-meta';
    cardMeta.setAttribute('aria-hidden', 'true');
    cardMeta.innerHTML = `<span class="poem-card-num">${toRoman(idx + 1)}</span><span class="poem-card-dash"></span>`;
    block.appendChild(cardMeta);

    const linesWrap = document.createElement('div');
    linesWrap.className = 'poem-card-lines';
    stanza.lines.forEach((line, lineIdx) => {
      const p = document.createElement('p');
      p.className = 'poem-inline-line';
      p.style.setProperty('--line-idx', String(lineIdx));
      p.innerHTML = line;
      linesWrap.appendChild(p);
    });
    block.appendChild(linesWrap);

    // Bottom eyelet tying the card to the rope below it
    const botEyelet = document.createElement('span');
    botEyelet.className = 'poem-card-eyelet poem-card-eyelet--bottom';
    botEyelet.setAttribute('aria-hidden', 'true');
    block.appendChild(botEyelet);

    // Soft unclipped shadow plane sitting behind the basalt slab (zero CPU filter drop-shadow!)
    const shadowPlane = document.createElement('span');
    shadowPlane.className = 'poem-card-shadow';
    shadowPlane.setAttribute('aria-hidden', 'true');

    // Solid 3D object thickness layers extruded behind the front hand-cut face
    const backSlab = document.createElement('span');
    backSlab.className = `poem-card-slab poem-card-slab--v${shapeVariant}`;
    backSlab.setAttribute('aria-hidden', 'true');
    const midRim = document.createElement('span');
    midRim.className = `poem-card-rim poem-card-rim--v${shapeVariant}`;
    midRim.setAttribute('aria-hidden', 'true');

    shell.appendChild(shadowPlane);
    shell.appendChild(backSlab);
    shell.appendChild(midRim);
    shell.appendChild(block);
    flow.appendChild(shell);
    stanzaEls.push(block);
    cardMotions.push({
      shell,
      face: block,
      baseRot: cardTilts[shapeVariant],
      baseShift: cardOffsets[shapeVariant],
      phase: idx * 1.45,
      smoothRx: 0,
      smoothZ: 0,
      staticTop: 0,
      staticHeight: 0,
    });
    revealTargets.push(block);

    // Link previous rope's bottom knot to this card's live top brass eyelet
    if (pendingRope) {
      pendingRope.toEl = topEyelet;
    }

    // Connect each card's live bottom brass eyelet to the next one (or to the signature stone tag)
    const nextRope =
      idx === 0
        ? createRopeConnector(idx, 108, 'right')
        : idx === 1
          ? createRopeConnector(idx, 104, 'left')
          : idx < MEDIA.poem.length - 1
            ? createRopeConnector(idx, 96)
            : createRopeConnector(idx, 82, 'none', true);
    nextRope.entry.fromEl = botEyelet;
    flow.appendChild(nextRope.wrap);
    pendingRope = nextRope.entry;
  });

  // Matching carved 3D breathing river-stone pendant tag for the final signature ("YOURS, ALWAYS")
  const footerShell = document.createElement('div');
  footerShell.className = 'poem-card-shell poem-footer-shell';
  footerShell.style.setProperty('--card-rot', '-1.4deg');
  footerShell.style.setProperty('--card-shift', '0px');
  footerShell.style.setProperty('--card-phase', '2.1s');

  const footerSlab = document.createElement('span');
  footerSlab.className = 'poem-card-slab poem-card-slab--tag';
  footerSlab.setAttribute('aria-hidden', 'true');
  const footerRim = document.createElement('span');
  footerRim.className = 'poem-card-rim poem-card-rim--tag';
  footerRim.setAttribute('aria-hidden', 'true');

  const footerRow = document.createElement('div');
  footerRow.className = 'poem-footer-row poem-inline-footer poem-footer-tag poem-reveal';
  footerRow.innerHTML = `<span class="poem-card-eyelet poem-card-eyelet--top" aria-hidden="true"></span>`;
  footerRow.appendChild(
    createInkCanvas(136, 72, 'poem-ink-art poem-footer-knot', (ctx, w, h) => {
      drawInkKnot(ctx, w * 0.5, h * 0.5, 46, true);
    }),
  );
  const sig = document.createElement('div');
  sig.className = 'poem-signature';
  sig.textContent = env.POEM_SIGNATURE;
  footerRow.appendChild(sig);

  const footerDate = document.createElement('span');
  footerDate.className = 'poem-tag-engraving';
  footerDate.textContent = 'MMXXVI · CARVED IN STONE';
  footerRow.appendChild(footerDate);

  const footerEyelet = footerRow.querySelector('.poem-card-eyelet--top') as HTMLElement | null;
  if (pendingRope && footerEyelet) {
    pendingRope.toEl = footerEyelet;
    pendingRope = null;
  }

  const footerShadow = document.createElement('span');
  footerShadow.className = 'poem-card-shadow poem-card-shadow--tag';
  footerShadow.setAttribute('aria-hidden', 'true');
  footerShell.appendChild(footerShadow);
  footerShell.appendChild(footerSlab);
  footerShell.appendChild(footerRim);
  footerShell.appendChild(footerRow);
  flow.appendChild(footerShell);
  stanzaEls.push(footerRow);
  cardMotions.push({
    shell: footerShell,
    face: footerRow,
    baseRot: -1.4,
    baseShift: 0,
    phase: 2.1,
    smoothRx: 0,
    smoothZ: 0,
    staticTop: 0,
    staticHeight: 0,
  });
  revealTargets.push(footerRow);

  const continueCue = document.createElement('a');
  continueCue.href = '#finale';
  continueCue.className = 'poem-continue-cue poem-reveal';
  continueCue.innerHTML = `<span>Final Chapter; Not of love</span><span aria-hidden="true">&darr;</span>`;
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

  const aCtx = ambientCanvas.getContext('2d');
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
    // Measure un-transformed vertical offsets relative to flow for stutter-free scroll math
    const flowRect = flow.getBoundingClientRect();
    for (let i = 0; i < cardMotions.length; i++) {
      const m = cardMotions[i];
      m.staticTop = m.shell.offsetTop + flowRect.top - rect.top;
      m.staticHeight = m.shell.offsetHeight || 220;
    }
    // Reset cached SVG viewBox sizes so resize refreshes them cleanly
    for (let i = 0; i < liveRopes.length; i++) {
      liveRopes[i].lastW = 0;
      liveRopes[i].lastH = 0;
    }
  };
  resizeAmbient();
  window.addEventListener('resize', resizeAmbient);

  let lastLitIdx = -1;
  let lastTickMs = performance.now();
  let animSec = 0;
  let ptrX = 0;
  let ptrY = 0;
  let smoothPtrX = 0;
  let smoothPtrY = 0;

  const onPoemPointer = (e: PointerEvent) => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    ptrX = (e.clientX / w - 0.5) * 2;
    ptrY = (e.clientY / h - 0.5) * 2;
  };
  if (!prefersReducedMotion) {
    window.addEventListener('pointermove', onPoemPointer, {passive: true});
  }

  return {
    element: section,
    tick(sample: WaveformSample) {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTickMs) / 1000));
      lastTickMs = now;
      animSec += dt;

      // Single visibility check — skip all DOM updates & canvas draws when far offscreen
      const vHeight = window.innerHeight || 800;
      const sVisRect = section.getBoundingClientRect();
      const isNearViewport = sVisRect.bottom > -260 && sVisRect.top < vHeight + 260;

      // Sync stanza beat highlight even when scrolling lightly
      if (stanzaEls.length) {
        const nextLitIdx = sample.isPlaying ? Math.floor(sample.beatIndex / 6) % stanzaEls.length : -1;
        if (nextLitIdx !== lastLitIdx) {
          stanzaEls.forEach((el, idx) => {
            el.classList.toggle('is-lit', idx === nextLitIdx);
          });
          lastLitIdx = nextLitIdx;
        }
      }

      if (!isNearViewport) return;

      // PASS 1 (Pure JS + Write-only): Update pointer parallax & ONE unified 3D transform per stone card shell
      if (!prefersReducedMotion) {
        const ptrEase = 1 - Math.exp(-5.5 * dt);
        smoothPtrX += (ptrX - smoothPtrX) * ptrEase;
        smoothPtrY += (ptrY - smoothPtrY) * ptrEase;
        const roseX = (-smoothPtrX * 6).toFixed(2);
        const roseY = (-smoothPtrY * 4).toFixed(2);
        const innerRotY = (smoothPtrX * 1.35).toFixed(2);
        const innerRotX = (-smoothPtrY * 0.75).toFixed(2);
        section.style.setProperty('--rose-tx', `${roseX}px`);
        section.style.setProperty('--rose-ty', `${roseY}px`);
        section.style.setProperty('--inner-ry', `${innerRotY}deg`);
        section.style.setProperty('--inner-rx', `${innerRotX}deg`);

        const cardEase = 1 - Math.exp(-9 * dt);
        const beatLift = sample.isPlaying ? sample.beatPulse : 0;

        for (let i = 0; i < cardMotions.length; i++) {
          const m = cardMotions[i];
          // Exact scroll-relative card center without calling getBoundingClientRect() inside a write loop!
          const estCenterY = sVisRect.top + m.staticTop + m.staticHeight * 0.5;
          const rel = Math.max(-1.25, Math.min(1.25, (estCenterY / vHeight - 0.5) * 2));
          const targetRx = -rel * 8.5;
          const targetZ = (1 - Math.min(1, Math.abs(rel))) * 26 - Math.abs(rel) * 10;

          m.smoothRx += (targetRx - m.smoothRx) * cardEase;
          m.smoothZ += (targetZ - m.smoothZ) * cardEase;

          // Gentle organic stone breathing locked into the exact same transform matrix
          const bT = animSec * 0.72 + m.phase;
          const driftX = m.baseShift + Math.sin(bT * 0.85) * 3.0 + smoothPtrX * 3.5;
          const driftY = Math.cos(bT * 0.92) * 3.2;
          const isLit = m.face.classList.contains('is-lit');
          const litZ = isLit ? 12 + beatLift * 6 : 0;
          const rotZ = m.baseRot + Math.sin(bT * 0.65) * 0.65;
          const rotY = Math.cos(bT * 0.58) * 3.2 + smoothPtrX * 2.2;
          const rotX = m.smoothRx + Math.sin(bT * 0.78) * 2.0 - smoothPtrY * 1.1;

          m.shell.style.transform =
            `translate3d(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px, ${(m.smoothZ + litZ).toFixed(2)}px) ` +
            `rotateZ(${rotZ.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg)`;
        }
      }

      // PASS 2 (Single batched Read pass for all rope endpoints — zero interleaved writes!)
      const ropeCoords: Array<{
        rope: LiveRopeEntry;
        w: number;
        h: number;
        x1: number;
        y1: number;
        x2: number;
        y2: number;
      }> = [];
      for (let i = 0; i < liveRopes.length; i++) {
        const rope = liveRopes[i];
        if (!rope.fromEl || !rope.toEl) continue;
        const wR = rope.wrap.getBoundingClientRect();
        if (wR.width < 2 || wR.height < 2) continue;
        const fR = rope.fromEl.getBoundingClientRect();
        const tR = rope.toEl.getBoundingClientRect();
        ropeCoords.push({
          rope,
          w: wR.width,
          h: wR.height,
          x1: fR.left + fR.width * 0.5 - wR.left,
          y1: fR.top + fR.height * rope.fromYFrac - wR.top,
          x2: tR.left + tR.width * 0.5 - wR.left,
          y2: tR.top + tR.height * rope.toYFrac - wR.top,
        });
      }

      // PASS 3 (Write-only SVG updates — viewBox cached so zero SVG layout thrash!)
      for (let i = 0; i < ropeCoords.length; i++) {
        const rc = ropeCoords[i];
        const {rope, w, h, x1, y1, x2, y2} = rc;

        const rw = Math.round(w);
        const rh = Math.round(h);
        if (rw !== rope.lastW || rh !== rope.lastH) {
          rope.svg.setAttribute('viewBox', `0 0 ${rw} ${rh}`);
          rope.lastW = rw;
          rope.lastH = rh;
        }

        const dx = x2 - x1;
        const dy = y2 - y1;
        const sway = prefersReducedMotion ? 0 : Math.sin(animSec * 1.35 + rope.variant * 1.4) * 1.8;
        const bow = (rope.variant % 2 === 0 ? -1 : 1) * Math.min(13, Math.abs(dy) * 0.12) + sway;

        const c1x = x1 + dx * 0.28 + bow;
        const c1y = y1 + dy * 0.36;
        const c2x = x1 + dx * 0.72 - bow * 0.4;
        const c2y = y1 + dy * 0.66;

        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const shD = `M ${(x1 + 4).toFixed(1)} ${(y1 + 3).toFixed(1)} C ${(c1x + 5).toFixed(1)} ${(c1y + 3).toFixed(1)}, ${(c2x + 5).toFixed(1)} ${(c2y + 3).toFixed(1)}, ${(x2 + 4).toFixed(1)} ${(y2 + 3).toFixed(1)}`;

        const midX = (x1 + x2) * 0.5 + bow * 0.22;
        const midY = (y1 + y2) * 0.5;
        const wispD =
          `M ${(midX - 2).toFixed(1)} ${(midY - 8).toFixed(1)} l -7 -4 ` +
          `M ${(midX + 2).toFixed(1)} ${(midY + 6).toFixed(1)} l 6 5 ` +
          `M ${(c1x * 0.4 + x1 * 0.6 + 2).toFixed(1)} ${(y1 + dy * 0.28).toFixed(1)} l 6 -4 ` +
          `M ${(c2x * 0.4 + x2 * 0.6 - 2).toFixed(1)} ${(y1 + dy * 0.72).toFixed(1)} l -6 4`;

        rope.corePath.setAttribute('d', d);
        rope.darkStrand.setAttribute('d', d);
        rope.lightStrand.setAttribute('d', d);
        rope.shadowPath.setAttribute('d', shD);
        rope.wispsPath.setAttribute('d', wispD);
        rope.knotTop.setAttribute('transform', `translate(${x1.toFixed(1)} ${y1.toFixed(1)})`);
        rope.knotBot.setAttribute('transform', `translate(${x2.toFixed(1)} ${y2.toFixed(1)})`);
      }

      if (!aCtx) return;
      aCtx.clearRect(0, 0, cw, ch);

      // Soft dappled sunbeams drifting over the natural garden backdrop behind the cards
      const beatGlow = sample.isPlaying ? sample.beatPulse * 0.055 + sample.mid * 0.03 : 0;

      const c1x = cw * (0.24 + Math.sin(animSec * 0.2) * 0.09);
      const c1y = ch * (0.16 + Math.cos(animSec * 0.16) * 0.05);
      const g1 = aCtx.createRadialGradient(c1x, c1y, 12, c1x, c1y, Math.max(cw, ch) * 0.48);
      g1.addColorStop(0, `rgba(255, 224, 152, ${(0.18 + beatGlow).toFixed(3)})`);
      g1.addColorStop(0.55, 'rgba(255, 210, 148, 0.05)');
      g1.addColorStop(1, 'rgba(0, 0, 0, 0)');
      aCtx.fillStyle = g1;
      aCtx.fillRect(0, 0, cw, ch);

      const c2x = cw * (0.78 + Math.cos(animSec * 0.18) * 0.08);
      const c2y = ch * (0.62 + Math.sin(animSec * 0.22) * 0.06);
      const g2 = aCtx.createRadialGradient(c2x, c2y, 12, c2x, c2y, Math.max(cw, ch) * 0.44);
      g2.addColorStop(0, `rgba(244, 168, 138, ${(0.11 + beatGlow * 0.7).toFixed(3)})`);
      g2.addColorStop(1, 'rgba(0, 0, 0, 0)');
      aCtx.fillStyle = g2;
      aCtx.fillRect(0, 0, cw, ch);

      // Luminous sunlit dust / pollen motes floating in front of the garden wall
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

          const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(animSec * 1.9 + m.phase));
          const col =
            m.tone === 'gold'
              ? `rgba(255, 224, 138, ${(0.58 * tw + beatGlow * 1.6).toFixed(3)})`
              : m.tone === 'rose'
                ? `rgba(253, 186, 198, ${(0.42 * tw + beatGlow).toFixed(3)})`
                : `rgba(255, 250, 236, ${(0.68 * tw).toFixed(3)})`;
          aCtx.fillStyle = col;
          aCtx.beginPath();
          aCtx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          aCtx.fill();
        }
      }
    },
  };
}
