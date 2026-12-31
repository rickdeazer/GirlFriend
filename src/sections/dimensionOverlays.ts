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
  {t: 0.14, lateral: -0.95, vertical: 0.42, text: 'Before a word had a name,', accentWord: 'Mish'},
  {t: 0.25, lateral: 0.98, vertical: -0.22, text: 'ordinary hours learned your rhythm.', accentWord: 'Babe'},
  {t: 0.36, lateral: -0.85, vertical: 0.22, text: 'Every beat here leans closer to you,', accentWord: 'Bebe'},
  {t: 0.46, lateral: 0.78, vertical: 0.32, text: 'keeping light wherever you stay.', accentWord: 'Happy'},
];

/**
 * Renders 3D-projected romantic poetry lines anchored along the curved
 * CatmullRomCurve3 tunnel path, while 3D gallery portraits render
 * natively inside Three.js with real depth and orbital lighting.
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
      phase += dt * (sample.isPlaying ? 1.55 + sample.mid * 2.0 : 0.25);

      const viewW = hostEl.clientWidth || window.innerWidth;
      const viewH = hostEl.clientHeight || window.innerHeight;
      const showDimension = journeyProgress > 0.42 && journeyProgress < 0.81;

      if (!showDimension) {
        for (let i = 0; i < lineNodes.length; i++) {
          if (lineNodes[i].style.display !== 'none') lineNodes[i].style.display = 'none';
        }
        return;
      }

      const exitFade =
        journeyProgress <= 0.72
          ? 1
          : Math.max(0, 1 - (journeyProgress - 0.72) / 0.09);
      camera.getWorldDirection(_camDir);

      for (let idx = 0; idx < lineNodes.length; idx++) {
        const el = lineNodes[idx];
        const def = ROMANTIC_LINES[idx];
        sampleTunnelPoint(
          def.t,
          def.lateral,
          def.vertical + Math.sin(phase * 0.7 + idx) * 0.08,
          _worldPos,
        );

        _toTarget.copy(_worldPos).sub(camera.position);
        const dist = _toTarget.length();
        const forwardDot = dist > 0.001 ? _toTarget.dot(_camDir) / dist : 0;

        if (forwardDot < 0.28 || dist <= 1.0 || dist > 38) {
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
        const scale = THREE.MathUtils.clamp(9.2 / dist, 0.24, 1.28);
        const fadeIn = Math.min(1, (38 - dist) / 14);
        const fadeOut = Math.min(1, (dist - 1.0) / 2.4);
        const forwardFade = Math.min(1, (forwardDot - 0.28) / 0.35);
        const opacity = Math.max(0, Math.min(1, fadeIn * fadeOut * forwardFade * exitFade));

        const textEl = lineTextNodes[idx];
        if (textEl) {
          const wght = Math.round((420 + sample.bass * 180 + sample.beatPulse * 90) / 15) * 15;
          if (wght !== lineLastWght[idx]) {
            lineLastWght[idx] = wght;
            textEl.style.fontVariationSettings = `"opsz" 36, "SOFT" 70, "WONK" 1, "wght" ${wght}`;
          }
        }

        el.style.display = 'block';
        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
      }
    },
  };
}
