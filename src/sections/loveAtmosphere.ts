import {drawBloodHeart, drawCrimsonCrescent, drawCrimsonRose, drawInkKnot} from '../art/crimsonInkArt.ts';
import type {WaveformSample} from '../audio/waveformEngine.ts';
import {getAppEnv} from '../config/appEnv.ts';

export interface LoveAtmosphereController {
  tick: (dt: number, sample: WaveformSample, scrollY: number, isVisible: boolean) => void;
  destroy: () => void;
}

interface FloatingMote {
  x: number;
  y: number;
  r: number;
  speedY: number;
  driftX: number;
  phase: number;
  depth: number;
  tint: string;
  alpha: number;
}

interface ParallaxObj {
  el: HTMLElement;
  speed: number;
  rotBase: number;
  rotAmp: number;
  phase: number;
  beatBias: number;
}

function makeInkCanvas(
  w: number,
  h: number,
  drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(dpr, dpr);
    drawFn(ctx, w, h);
  }
  return canvas;
}

/**
 * Brings the opening LOVE section to life with:
 * - A serene, relaxing watercolor aurora & silk-ribbon Canvas 2D backdrop
 * - Tangible parallax archival objects (crimson rose, crescent, glass orb, wax seal, silk thread)
 * - Scroll-velocity & magnetic pointer 3D depth on every chapter card
 * - Real beat-synced organic font & groove movement (never a stiff repeating sine)
 */
export function createLoveAtmosphere(loveSection: HTMLElement): LoveAtmosphereController {
  const env = getAppEnv();
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Live Calm Watercolor Canvas Layer
  const canvas = document.createElement('canvas');
  canvas.className = 'love-ambient-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  loveSection.prepend(canvas);
  const ctx = canvas.getContext('2d');

  // 2. Tangible Sculptural Parallax Objects Layer
  const objectsLayer = document.createElement('div');
  objectsLayer.className = 'love-objects-layer';
  objectsLayer.setAttribute('aria-hidden', 'true');
  loveSection.insertBefore(objectsLayer, canvas.nextSibling);

  // Center silk thread guiding the eye seamlessly down toward the 3D Cube
  const threadEl = document.createElement('div');
  threadEl.className = 'love-silk-thread';
  threadEl.innerHTML = `<span class="love-silk-bead" data-silk-bead></span>`;
  objectsLayer.appendChild(threadEl);
  const silkBead = threadEl.querySelector('[data-silk-bead]') as HTMLElement;

  const parallaxObjs: ParallaxObj[] = [];
  const registerObj = (
    el: HTMLElement,
    className: string,
    speed: number,
    rotBase: number,
    rotAmp: number,
    phase: number,
    beatBias: number,
  ) => {
    el.className = `love-tangible-obj ${className}`;
    objectsLayer.appendChild(el);
    parallaxObjs.push({el, speed, rotBase, rotAmp, phase, beatBias});
  };

  // Tangible Object 1: Botanical Crimson Rose Plate (upper-right)
  const roseWrap = document.createElement('div');
  roseWrap.appendChild(
    makeInkCanvas(156, 188, (c, w, h) => {
      drawCrimsonRose(c, w * 0.5, h * 0.46, 52, true);
    }),
  );
  registerObj(roseWrap, 'love-obj--rose', -0.14, 8, 5, 0.2, 1.0);

  // Tangible Object 2: Translucent Sculpted Glass Orb (left midground)
  const orbA = document.createElement('div');
  orbA.innerHTML = `<span class="love-glass-orb-core"></span><span class="love-glass-orb-ring"></span>`;
  registerObj(orbA, 'love-obj--orb-a', 0.12, -12, 6, 1.4, -0.8);

  // Tangible Object 3: Pressed Wax Seal Medallion (mid-right)
  const sealWrap = document.createElement('div');
  sealWrap.innerHTML = `<span class="love-medallion-monogram">${env.INITIALS_MONOGRAM}</span>`;
  registerObj(sealWrap, 'love-obj--wax-seal', -0.11, -9, 4, 2.1, 1.3);

  // Tangible Object 4: Crimson Ink Crescent (mid-left lower)
  const crescentWrap = document.createElement('div');
  crescentWrap.appendChild(
    makeInkCanvas(116, 116, (c, w, h) => {
      drawCrimsonCrescent(c, w * 0.5, h * 0.5, 34, true);
    }),
  );
  registerObj(crescentWrap, 'love-obj--crescent', 0.16, 14, 7, 3.0, -1.1);

  // Tangible Object 5: Soft Frosted Quartz Prism Card (lower-right)
  const cardObj = document.createElement('div');
  cardObj.innerHTML = `
    <span class="love-keepsake-corner"></span>
    <span class="love-keepsake-label">${env.CITY}</span>
    <span class="love-keepsake-line"></span>
    <span class="love-keepsake-sub">${env.RECIPIENT_NAME}</span>
  `;
  registerObj(cardObj, 'love-obj--keepsake', -0.09, 5, 3.5, 3.9, 0.7);

  // Tangible Object 6: Small Crimson Blood-Heart Seal near exit (pulls gaze into the Cube!)
  const heartObj = document.createElement('div');
  heartObj.appendChild(
    makeInkCanvas(124, 132, (c, w, h) => {
      drawBloodHeart(c, w * 0.5, h * 0.44, 34, {showInitial: false, lightPaper: true});
    }),
  );
  registerObj(heartObj, 'love-obj--heart', 0.08, -4, 4, 4.7, 1.5);

  // Tangible Object 7: Delicate Crimson Infinity Knot (right upper mid)
  const knotObj = document.createElement('div');
  knotObj.appendChild(
    makeInkCanvas(132, 68, (c, w, h) => {
      drawInkKnot(c, w * 0.5, h * 0.5, 42, true);
    }),
  );
  registerObj(knotObj, 'love-obj--knot', -0.18, 6, 4, 5.4, -0.9);

  // Collect story chapters for tactile 3D tilt, scroll parallax & magnetic hover
  const chapters = Array.from(loveSection.querySelectorAll('.story-chapter')) as HTMLElement[];
  const chapterVisuals = chapters.map((ch) => ch.querySelector('.story-visual') as HTMLElement | null);
  const chapterHeadings = chapters.map((ch) => ch.querySelector('.story-heading') as HTMLElement | null);
  const chapterMetas = chapters.map((ch) => ch.querySelector('.story-meta') as HTMLElement | null);
  const loveTitle = loveSection.querySelector('.love-intro-title') as HTMLElement | null;

  const hoverTilt = chapters.map(() => ({tx: 0, ty: 0, x: 0, y: 0}));
  chapterVisuals.forEach((vis, idx) => {
    if (!vis) return;
    vis.addEventListener('pointermove', (e: PointerEvent) => {
      const r = vis.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
      const ny = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
      hoverTilt[idx].tx = nx * 10;
      hoverTilt[idx].ty = -ny * 8;
    });
    vis.addEventListener('pointerleave', () => {
      hoverTilt[idx].tx = 0;
      hoverTilt[idx].ty = 0;
    });
  });

  // Canvas Setup
  let cw = Math.max(1, window.innerWidth);
  let ch = Math.max(1, loveSection.offsetHeight || window.innerHeight * 2);
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let lastBeatIdx = -1;
  let beatFlip = 1;
  let timeSec = 0;
  let prevScrollY = window.scrollY;
  let smoothScrollVel = 0;

  const motePalette = ['#93c5fd', '#fda4af', '#fde68a', '#c4b5fd', '#ffffff'];
  const motes: FloatingMote[] = [];

  const resize = () => {
    cw = Math.max(1, loveSection.clientWidth || window.innerWidth);
    ch = Math.max(1, loveSection.offsetHeight || window.innerHeight * 2);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);
    canvas.style.width = `${cw}px`;
    canvas.style.height = `${ch}px`;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    motes.length = 0;
    const count = prefersReducedMotion ? 22 : Math.min(68, Math.round((cw * ch) / 34000));
    for (let i = 0; i < count; i++) {
      motes.push({
        x: Math.random() * cw,
        y: Math.random() * ch,
        r: 1.6 + Math.random() * 3.8,
        speedY: 4 + Math.random() * 11,
        driftX: (Math.random() - 0.5) * 14,
        phase: Math.random() * Math.PI * 2,
        depth: 0.35 + Math.random() * 0.9,
        tint: motePalette[i % motePalette.length],
        alpha: 0.25 + Math.random() * 0.45,
      });
    }
  };
  resize();
  const onResize = () => resize();
  window.addEventListener('resize', onResize);

  const sectionHues: Record<string, [string, string, string]> = {
    intro: ['rgba(147, 197, 253, 0.32)', 'rgba(253, 214, 226, 0.26)', 'rgba(253, 236, 198, 0.24)'],
    verse: ['rgba(165, 180, 252, 0.28)', 'rgba(251, 182, 206, 0.32)', 'rgba(224, 242, 254, 0.30)'],
    chorus: ['rgba(125, 185, 255, 0.34)', 'rgba(251, 146, 178, 0.34)', 'rgba(253, 224, 152, 0.30)'],
    bridge: ['rgba(153, 246, 228, 0.26)', 'rgba(196, 181, 253, 0.28)', 'rgba(254, 215, 226, 0.28)'],
    climax: ['rgba(251, 113, 133, 0.34)', 'rgba(147, 197, 253, 0.32)', 'rgba(253, 224, 138, 0.30)'],
    outro: ['rgba(191, 219, 254, 0.30)', 'rgba(253, 214, 226, 0.26)', 'rgba(254, 243, 199, 0.26)'],
  };

  return {
    tick(dt: number, sample: WaveformSample, scrollY: number, isVisible: boolean) {
      if (!isVisible) return;

      const rawVel = (scrollY - prevScrollY) / Math.max(0.001, dt);
      prevScrollY = scrollY;
      smoothScrollVel += (Math.max(-1800, Math.min(1800, rawVel)) - smoothScrollVel) * (1 - Math.exp(-8 * dt));

      const playing = sample.isPlaying;
      timeSec += dt * (playing ? 0.92 + sample.mid * 0.85 : 0.42);

      if (playing && sample.beatIndex !== lastBeatIdx) {
        lastBeatIdx = sample.beatIndex;
        beatFlip = sample.beatIndex % 2 === 0 ? 1 : -1;
      }

      const secH = Math.max(1, loveSection.offsetHeight || ch);
      const scrollRatio = Math.max(0, Math.min(1, scrollY / Math.max(1, secH - window.innerHeight * 0.35)));
      const viewH = window.innerHeight || 900;

      // Update vertical silk thread bead position
      silkBead.style.transform = `translate3d(-50%, ${(scrollRatio * 100).toFixed(2)}%, 0) scale(${(1 + (playing ? sample.beatPulse * 0.45 : 0)).toFixed(3)})`;
      threadEl.style.setProperty('--thread-p', scrollRatio.toFixed(4));

      // Draw serene, living watercolor aurora & silk wave ribbons
      if (ctx) {
        ctx.clearRect(0, 0, cw, ch);
        const palette = sectionHues[sample.section] || sectionHues.intro;
        const bassBoost = playing ? sample.bass * 0.16 + sample.beatPulse * 0.08 : 0;

        // 4 soft watercolor breathing cloud orbs
        const orbs = [
          {
            x: cw * (0.22 + Math.sin(timeSec * 0.24) * 0.08),
            y: ch * 0.16 + scrollY * 0.12 + Math.cos(timeSec * 0.2) * 38,
            r: Math.max(cw * 0.38, 340) * (1 + bassBoost),
            col: palette[0],
          },
          {
            x: cw * (0.78 + Math.cos(timeSec * 0.21 + 1.2) * 0.09),
            y: ch * 0.34 + scrollY * 0.08 + Math.sin(timeSec * 0.19) * 44,
            r: Math.max(cw * 0.42, 360) * (1 + bassBoost * 0.9),
            col: palette[1],
          },
          {
            x: cw * (0.3 + Math.cos(timeSec * 0.17 + 2.4) * 0.1),
            y: ch * 0.62 + Math.sin(timeSec * 0.23) * 42,
            r: Math.max(cw * 0.38, 320) * (1 + bassBoost * 0.8),
            col: palette[2],
          },
          {
            x: cw * (0.72 + Math.sin(timeSec * 0.19 + 0.8) * 0.08),
            y: ch * 0.84 + Math.cos(timeSec * 0.22) * 34,
            r: Math.max(cw * 0.44, 380) * (1 + bassBoost * 1.1),
            col: palette[0],
          },
        ];

        for (let i = 0; i < orbs.length; i++) {
          const o = orbs[i];
          const g = ctx.createRadialGradient(o.x, o.y, 12, o.x, o.y, o.r);
          g.addColorStop(0, o.col);
          g.addColorStop(0.55, o.col.replace(/[\d.]+\)$/, '0.10)'));
          g.addColorStop(1, 'rgba(244, 247, 254, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // 5 serene silk contour ribbons drifting across the paper
        ctx.save();
        for (let r = 0; r < 5; r++) {
          const baseY = ch * (0.14 + r * 0.185);
          const amp = (28 + r * 6) * (1 + (playing ? sample.mid * 0.55 + sample.beatPulse * 0.2 : 0));
          ctx.beginPath();
          const step = Math.max(36, cw / 18);
          for (let x = 0; x <= cw + step; x += step) {
            const nx = x / Math.max(1, cw);
            const y =
              baseY +
              Math.sin(nx * Math.PI * 2.2 + timeSec * (0.32 + r * 0.06) + r * 1.4) * amp +
              Math.cos(nx * Math.PI * 1.3 - timeSec * 0.22 + r) * (amp * 0.42);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle =
            r % 2 === 0
              ? `rgba(158, 27, 50, ${(0.06 + (playing ? sample.onsetFlash * 0.06 : 0)).toFixed(3)})`
              : `rgba(37, 99, 235, ${(0.075 + (playing ? sample.bass * 0.06 : 0)).toFixed(3)})`;
          ctx.lineWidth = r === 2 ? 1.5 : 1.0;
          ctx.stroke();
        }
        ctx.restore();

        // Soft drifting luminous dust & petal motes
        for (let i = 0; i < motes.length; i++) {
          const m = motes[i];
          if (!prefersReducedMotion) {
            m.y -= m.speedY * dt;
            m.x += (m.driftX + Math.sin(timeSec * 0.65 + m.phase) * 10) * dt;
            if (m.y < -16) {
              m.y = ch + 16;
              m.x = Math.random() * cw;
            }
            if (m.x < -16) m.x = cw + 16;
            if (m.x > cw + 16) m.x = -16;
          }
          const py = m.y - scrollY * (m.depth - 0.5) * 0.06;
          const tw = 0.58 + 0.42 * Math.sin(timeSec * 1.6 + m.phase);
          ctx.globalAlpha = m.alpha * tw * (playing ? 1 + sample.treble * 0.4 : 0.85);
          ctx.fillStyle = m.tint;
          ctx.beginPath();
          ctx.arc(m.x, py, m.r * (playing ? 1 + sample.beatPulse * 0.25 : 1), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // Move Tangible Parallax Objects with scroll + gentle organic song dance
      if (!prefersReducedMotion) {
        const velShift = Math.max(-18, Math.min(18, smoothScrollVel * 0.014));
        for (let i = 0; i < parallaxObjs.length; i++) {
          const obj = parallaxObjs[i];
          const py = scrollY * obj.speed + Math.sin(timeSec * 0.72 + obj.phase) * (10 + (playing ? sample.mid * 10 : 0));
          const px = Math.cos(timeSec * 0.52 + obj.phase) * 6 + (playing ? sample.beatPulse * 4.5 * obj.beatBias * beatFlip : 0);
          const rot =
            obj.rotBase +
            Math.sin(timeSec * 0.45 + obj.phase) * obj.rotAmp +
            velShift * obj.speed * 1.8 +
            (playing ? sample.onsetFlash * 5.2 * obj.beatBias * beatFlip : 0);
          const scl = 1 + (playing ? sample.beatPulse * 0.045 + sample.bass * 0.025 : 0);
          obj.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scl.toFixed(4)})`;
        }
      }

      // Monumental pencil-drawn LOVE SVG dances gently to real bass/beats
      if (loveTitle && !prefersReducedMotion) {
        const tScale = 1 + (playing ? sample.bass * 0.026 + sample.beatPulse * 0.018 : 0);
        const tY = playing ? -sample.beatPulse * 4.0 : 0;
        const tRot = playing ? Math.sin(sample.beatIndex * 1.9) * sample.onsetFlash * 0.85 : 0;
        loveTitle.style.transform = `translate3d(0, ${tY.toFixed(1)}px, 0) rotate(${tRot.toFixed(2)}deg) scale(${tScale.toFixed(4)})`;
      }

      // Tactile 3D Scroll-Depth & Beat Choreography on Every Chapter
      for (let idx = 0; idx < chapters.length; idx++) {
        const chEl = chapters[idx];
        const rect = chEl.getBoundingClientRect();
        const centerDist = (rect.top + rect.height * 0.5 - viewH * 0.5) / viewH;
        const focus = Math.max(0, 1 - Math.abs(centerDist) * 1.35);

        const ht = hoverTilt[idx];
        ht.x += (ht.tx - ht.x) * (1 - Math.exp(-9 * dt));
        ht.y += (ht.ty - ht.y) * (1 - Math.exp(-9 * dt));

        const vis = chapterVisuals[idx];
        if (vis && !prefersReducedMotion) {
          const dir = idx % 2 === 0 ? 1 : -1;
          const scrollLift = centerDist * -34;
          const rotX = centerDist * 11 + ht.y + (playing ? Math.cos(timeSec * 0.9 + idx) * (2.2 + sample.mid * 4) : 0);
          const rotY = dir * centerDist * -7 + ht.x + (playing ? Math.sin(timeSec * 0.75 + idx) * (2.6 + sample.bass * 5.2) * beatFlip : 0);
          const scl = 0.95 + focus * 0.05 + (playing ? sample.beatPulse * 0.032 : 0);
          vis.style.transform = `perspective(1200px) translate3d(0, ${scrollLift.toFixed(1)}px, ${(focus * 18).toFixed(1)}px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale(${scl.toFixed(4)})`;
        }

        const heading = chapterHeadings[idx];
        if (heading && !prefersReducedMotion) {
          const wght = Math.round(410 + (playing ? sample.bass * 195 + sample.beatPulse * 115 * (idx % 2 === 0 ? 1 : 0.75) : 0));
          const soft = Math.round(35 + (playing ? sample.mid * 65 : 25));
          const hY = playing ? -sample.beatPulse * (idx % 2 === 0 ? 4.2 : 2.6) : 0;
          const hX = playing ? Math.sin(sample.beatIndex * 2.1 + idx * 1.4) * sample.onsetFlash * 4.5 : 0;
          heading.style.fontVariationSettings = `"opsz" 72, "SOFT" ${soft}, "WONK" 1, "wght" ${wght}`;
          heading.style.transform = `translate3d(${hX.toFixed(1)}px, ${hY.toFixed(1)}px, 0)`;
        }

        const meta = chapterMetas[idx];
        if (meta && !prefersReducedMotion) {
          const mRot = playing ? Math.sin(sample.beatIndex * 1.7 + idx) * sample.treble * 3.8 : 0;
          const mScale = 1 + (playing ? sample.onsetFlash * 0.06 : 0);
          meta.style.transform = `rotate(${mRot.toFixed(2)}deg) scale(${mScale.toFixed(3)})`;
        }
      }
    },
    destroy() {
      window.removeEventListener('resize', onResize);
      canvas.remove();
      objectsLayer.remove();
    },
  };
}
