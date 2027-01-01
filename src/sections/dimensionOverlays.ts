import * as THREE from 'three';
import type {WaveformSample} from '../audio/waveformEngine.ts';
import type {MediaPhoto} from '../config/media.ts';

export type TunnelSampler = (
  t: number,
  lateral: number,
  vertical: number,
  out: THREE.Vector3,
) => THREE.Vector3;

export interface DimensionOverlaysController {
  tick: (
    dt: number,
    sample: WaveformSample,
    camera: THREE.PerspectiveCamera,
    sampleTunnelPoint: TunnelSampler,
    journeyProgress: number,
  ) => void;
}

interface RomanticLineDef {
  t: number;
  lateral: number;
  vertical: number;
  text: string;
  accentWord: string;
}

const ROMANTIC_LINES: RomanticLineDef[] = [
  {t: 0.13, lateral: -0.78, vertical: 0.34, text: 'Rick loves you too...💞 ,', accentWord: 'Mish,,'},
  {t: 0.27, lateral: 0.72, vertical: -0.18, text: 'This dark part of the tunnel signifies the  downs we"ve been through together.', accentWord: 'Baby,,'},
  {t: 0.45, lateral: -0.68, vertical: 0.26, text: 'Every dark cloud has a silver lining, here is light, the ups of our relationship. Its the longer part. Keep scrolling baby.', accentWord: 'But,,'},
  {t: 0.61, lateral: 0.74, vertical: 0.22, text: 'Wewe ni wa mine, pekeangu🙈😂', accentWord: 'Even Kabella knows'},
];

/**
 * Renders 3D-projected romantic poetry lines anchored along the curved
 * CatmullRomCurve3 tunnel path, while 3D gallery portraits render
 * natively inside Three.js with real depth and warm lighting.
 */
export function createDimensionOverlays(
  hostEl: HTMLElement,
  _photos?: MediaPhoto[],
): DimensionOverlaysController {
  hostEl.innerHTML = `
    <div class="dim-lines-layer" data-dim-lines>
      ${ROMANTIC_LINES.map(
        (line, idx) => `
          <div class="dim-romantic-line" data-romantic-idx="${idx}">
            <span class="dim-line-accent">${line.accentWord}</span>
            <p class="dim-line-text">${line.text}</p>
          </div>
        `,
      ).join('')}
    </div>
  `;

  const lineNodes = Array.from(hostEl.querySelectorAll('[data-romantic-idx]')) as HTMLElement[];
  const lineTextNodes = lineNodes.map(
    (el) => el.querySelector('.dim-line-text') as HTMLElement | null,
  );
  const lineAccentNodes = lineNodes.map(
    (el) => el.querySelector('.dim-line-accent') as HTMLElement | null,
  );
  const lineLastWght = lineNodes.map(() => -1);

  const _worldPos = new THREE.Vector3();
  const _proj = new THREE.Vector3();
  const _camDir = new THREE.Vector3();
  const _toTarget = new THREE.Vector3();

  let phase = 0;

  return {
    tick(
      dt: number,
      sample: WaveformSample,
      camera: THREE.PerspectiveCamera,
      sampleTunnelPoint: TunnelSampler,
      journeyProgress: number,
    ) {
      phase += dt * (sample.isPlaying ? 0.9 + sample.mid * 0.45 : 0.22);

      const viewW = hostEl.clientWidth || window.innerWidth;
      const viewH = hostEl.clientHeight || window.innerHeight;
      const showDimension = journeyProgress > 0.41 && journeyProgress < 0.785;

      if (!showDimension) {
        for (let i = 0; i < lineNodes.length; i++) {
          if (lineNodes[i].style.display !== 'none') lineNodes[i].style.display = 'none';
        }
        return;
      }

      const exitFade =
        journeyProgress <= 0.71
          ? 1
          : Math.max(0, 1 - (journeyProgress - 0.71) / 0.075);
      camera.getWorldDirection(_camDir);

      for (let idx = 0; idx < lineNodes.length; idx++) {
        const el = lineNodes[idx];
        const def = ROMANTIC_LINES[idx];
        sampleTunnelPoint(
          def.t,
          def.lateral,
          def.vertical + Math.sin(phase * 0.6 + idx) * 0.04,
          _worldPos,
        );

        _toTarget.copy(_worldPos).sub(camera.position);
        const dist = _toTarget.length();
        const forwardDot = dist > 0.001 ? _toTarget.dot(_camDir) / dist : 0;

        if (forwardDot < 0.34 || dist <= 1.2 || dist > 36) {
          if (el.style.display !== 'none') el.style.display = 'none';
          continue;
        }

        _proj.copy(_worldPos).project(camera);
        if (_proj.z > 1) {
          if (el.style.display !== 'none') el.style.display = 'none';
          continue;
        }

        const px = (_proj.x * 0.5 + 0.5) * viewW;
        const py = (-_proj.y * 0.5 + 0.5) * viewH;
        const scale = THREE.MathUtils.clamp(9.0 / dist, 0.28, 1.18);
        const fadeIn = Math.min(1, (36 - dist) / 14);
        const fadeOut = Math.min(1, (dist - 1.2) / 2.6);
        const forwardFade = Math.min(1, (forwardDot - 0.34) / 0.32);
        const opacity = Math.max(0, Math.min(1, fadeIn * fadeOut * forwardFade * exitFade));

        const textEl = lineTextNodes[idx];
        const accentEl = lineAccentNodes[idx];
        if (textEl) {
          const wght = Math.round((430 + (sample.isPlaying ? sample.bass * 90 : 0)) / 10) * 10;
          if (wght !== lineLastWght[idx]) {
            lineLastWght[idx] = wght;
            textEl.style.fontVariationSettings = `"opsz" 36, "SOFT" 65, "WONK" 1, "wght" ${wght}`;
          }
        }
        // Subtle warm breath matching dark shelter (idx 0-1) -> glowing amber bulb zone (idx 2-3)
        if (accentEl) {
          accentEl.style.color = idx < 2 ? '#fda4af' : '#fde68a';
        }
        const breathScale = sample.isPlaying ? 1 + sample.beatPulse * 0.025 : 1;
        const breathLift = sample.isPlaying ? -sample.beatPulse * 2.5 : 0;

        el.style.display = 'block';
        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${(py + breathLift).toFixed(1)}px, 0) translate(-50%, -50%) scale(${(scale * breathScale).toFixed(3)})`;
      }
    },
  };
}
