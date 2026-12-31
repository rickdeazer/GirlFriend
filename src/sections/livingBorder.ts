import type {WaveformSample} from '../audio/waveformEngine.ts';
import {attachImageFallback, type MediaPhoto} from '../config/media.ts';

export interface LivingPortraitController {
  tick: (now: number, dt: number, sample: WaveformSample, soloProgress: number) => void;
}

const POINTS = 36;

function buildOrganicPaths(
  phase: number,
  bass: number,
  mid: number,
  treble: number,
  beat: number,
  variantOffset: number,
): {normPath: string; pixelPath: string; auraPath: string; textArcPath: string} {
  const normPts: Array<[number, number]> = [];
  const pxPts: Array<[number, number]> = [];
  const auraPts: Array<[number, number]> = [];

  const cx = 200;
  const cy = 240;

  for (let i = 0; i < POINTS; i++) {
    const theta = (i / POINTS) * Math.PI * 2;
    const baseR =
      0.405 +
      0.045 * Math.sin(theta * 2 + 0.6 + variantOffset) +
      0.025 * Math.cos(theta * 3 - 0.9 - variantOffset);

    const morph =
      Math.sin(theta * 3 + phase * 1.4) * (0.015 + bass * 0.038) +
      Math.cos(theta * 5 - phase * 2.1) * (0.009 + mid * 0.026) +
      Math.sin(theta * 8 + phase * 3.0) * (treble * 0.015) +
      beat * 0.013;

    const r = Math.min(0.475, Math.max(0.32, baseR + morph));
    const nx = 0.5 + Math.cos(theta) * r;
    const ny = 0.5 + Math.sin(theta) * (r * 1.03);
    normPts.push([nx, ny]);
    pxPts.push([nx * 400, ny * 480]);

    const auraWave =
      0.03 +
      beat * 0.026 +
      Math.cos(theta * 4 - phase * 1.8) * (0.01 + bass * 0.03) +
      Math.sin(theta * 7 + phase * 2.7) * (treble * 0.02);
    const ar = Math.min(0.492, r + auraWave);
    auraPts.push([cx + Math.cos(theta) * (ar * 400), cy + Math.sin(theta) * (ar * 480)]);
  }

  const toSpline = (pts: Array<[number, number]>, digits: number) => {
    const n = pts.length;
    let d = `M ${pts[0][0].toFixed(digits)},${pts[0][1].toFixed(digits)} `;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];

      const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
      const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
      const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
      const cp2y = p2[1] - (p3[1] - p1[1]) / 6;

      d += `C ${cp1x.toFixed(digits)},${cp1y.toFixed(digits)} ${cp2x.toFixed(digits)},${cp2y.toFixed(digits)} ${p2[0].toFixed(digits)},${p2[1].toFixed(digits)} `;
    }
    return d + 'Z';
  };

  const arcR = 178 + beat * 8 + bass * 10;
  const startAngle = -Math.PI * 0.88;
  const endAngle = -Math.PI * 0.12;
  const x0 = cx + Math.cos(startAngle) * arcR;
  const y0 = cy + Math.sin(startAngle) * (arcR * 1.15);
  const x1 = cx + Math.cos(endAngle) * arcR;
  const y1 = cy + Math.sin(endAngle) * (arcR * 1.15);
  const textArcPath = `M ${x0.toFixed(1)},${y0.toFixed(1)} A ${arcR.toFixed(1)},${(arcR * 1.15).toFixed(1)} 0 0,1 ${x1.toFixed(1)},${y1.toFixed(1)}`;

  return {
    normPath: toSpline(normPts, 4),
    pixelPath: toSpline(pxPts, 1),
    auraPath: toSpline(auraPts, 1),
    textArcPath,
  };
}

interface CardNodes {
  card: HTMLElement;
  clipPathEl: SVGPathElement;
  edgePathEl: SVGPathElement;
  auraPathEl: SVGPathElement;
  textArcEl: SVGPathElement;
}

/**
 * Scroll-driven 3D portrait stage for Section III: as the user keeps scrolling,
 * each impossible-shaped portrait rotates in 3D space into the next photo,
 * keeping its living song-reactive morphing border and curved textPath typography.
 */
export function createLivingPortraitStage(
  hostEl: HTMLElement,
  photos: MediaPhoto[],
): LivingPortraitController {
  let phase = 0;
  const uid = `solo-${Math.random().toString(36).slice(2, 7)}`;

  hostEl.innerHTML = `
    <div class="solo-3d-deck">
      ${photos
        .map((photo, idx) => {
          const cid = `${uid}-${idx}`;
          return `
            <div class="solo-frame-card" data-solo-card="${idx}">
              <svg class="svg-defs" width="0" height="0" aria-hidden="true">
                <defs>
                  <clipPath id="${cid}-clip" clipPathUnits="objectBoundingBox">
                    <path data-clip-path d="" />
                  </clipPath>
                </defs>
              </svg>

              <div class="solo-photo-viewport" style="clip-path: url(#${cid}-clip);">
                <img src="${photo.url}" alt="${photo.nickname}" data-solo-img />
              </div>

              <svg class="solo-border-overlay" viewBox="0 0 400 480" aria-hidden="true">
                <defs>
                  <path id="${cid}-arc" data-text-arc d="" />
                </defs>
                <path class="solo-border-aura" data-aura-path d="" />
                <path class="solo-border-edge" data-edge-path d="" />
                <text class="solo-curved-name">
                  <textPath href="#${cid}-arc" startOffset="50%" text-anchor="middle">
                    ${photo.nickname}
                  </textPath>
                </text>
              </svg>
            </div>
          `;
        })
        .join('')}
    </div>
    <span class="solo-scroll-hint" data-solo-whisper>scroll to turn</span>
  `;

  const cards: CardNodes[] = Array.from(hostEl.querySelectorAll('[data-solo-card]')).map(
    (cardEl, idx) => {
      const card = cardEl as HTMLElement;
      const img = card.querySelector('[data-solo-img]') as HTMLImageElement;
      attachImageFallback(img, photos[idx].nickname);
      return {
        card,
        clipPathEl: card.querySelector('[data-clip-path]') as SVGPathElement,
        edgePathEl: card.querySelector('[data-edge-path]') as SVGPathElement,
        auraPathEl: card.querySelector('[data-aura-path]') as SVGPathElement,
        textArcEl: card.querySelector('[data-text-arc]') as SVGPathElement,
      };
    },
  );

  const whisperEl = hostEl.querySelector('[data-solo-whisper]') as HTMLElement;

  return {
    tick(_now: number, dt: number, sample: WaveformSample, soloProgress: number) {
      const active = sample.isPlaying;
      phase += dt * (active ? 1.55 + sample.mid * 2.2 : 0.25);

      const clamped = Math.max(0, Math.min(photos.length - 1, soloProgress));

      cards.forEach((node, idx) => {
        const delta = idx - clamped; // 0 = front & center; -1 = turned left out; +1 = waiting right in
        const absDelta = Math.abs(delta);

        if (absDelta >= 0.92) {
          node.card.style.display = 'none';
          return;
        }
        node.card.style.display = 'block';

        const rotY = delta * 82;
        const rotX = Math.sin(phase * 0.6 + idx) * (2.5 + sample.mid * 4) + delta * -8;
        const translateX = delta * 185;
        const translateZ = -absDelta * 220 + sample.beatPulse * 18;
        const scale = Math.max(0.72, 1 - absDelta * 0.24);
        const opacity = absDelta <= 0.55 ? 1 : Math.max(0, 1 - (absDelta - 0.55) / 0.37);

        node.card.style.transform = `perspective(1200px) translate3d(${translateX.toFixed(1)}px, 0, ${translateZ.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
        node.card.style.opacity = opacity.toFixed(3);
        node.card.style.zIndex = String(10 - Math.round(absDelta * 5));

        const paths = buildOrganicPaths(
          phase,
          sample.bass,
          sample.mid,
          sample.treble,
          sample.beatPulse,
          idx * 0.85,
        );
        node.clipPathEl.setAttribute('d', paths.normPath);
        node.edgePathEl.setAttribute('d', paths.pixelPath);
        node.auraPathEl.setAttribute('d', paths.auraPath);
        node.textArcEl.setAttribute('d', paths.textArcPath);

        node.edgePathEl.style.strokeWidth = (1.6 + sample.mid * 2.2 + sample.onsetFlash * 1.4).toFixed(2);
        node.edgePathEl.style.stroke = photos[idx].tint;
        node.auraPathEl.style.strokeWidth = (1.1 + sample.bass * 2.4).toFixed(2);
        node.auraPathEl.style.opacity = (0.35 + sample.treble * 0.55 + sample.beatPulse * 0.15).toFixed(2);
      });

      const activeIdx = Math.round(clamped);
      if (whisperEl && photos[activeIdx]) {
        whisperEl.textContent = photos[activeIdx].nickname;
      }
    },
  };
}
