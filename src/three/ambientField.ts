import type {WaveformSample} from '../audio/waveformEngine.ts';

export interface AmbientFieldController {
  renderTick: (dt: number, sample: WaveformSample, scrollRatio: number) => void;
  setPaused: (paused: boolean) => void;
  dispose: () => void;
}

interface PaletteStop {
  bgTop: [number, number, number];
  bgBottom: [number, number, number];
  line: string;
  grid: string;
  accent: string;
}

const SECTION_PALETTES: PaletteStop[] = [
  // Section I — Crisp Arctic Sapphire Ice (Sphere)
  {
    bgTop: [238, 244, 255],
    bgBottom: [216, 230, 252],
    line: 'rgba(37, 99, 235, 0.34)',
    grid: 'rgba(37, 99, 235, 0.10)',
    accent: 'rgba(37, 99, 235, 0.45)',
  },
  // Section II — Crisp Cool Amethyst & Rose Mist (Cube)
  {
    bgTop: [244, 239, 253],
    bgBottom: [228, 220, 248],
    line: 'rgba(225, 29, 72, 0.30)',
    grid: 'rgba(99, 102, 241, 0.10)',
    accent: 'rgba(225, 29, 72, 0.42)',
  },
  // Section III — Crisp Glacial Mint & Teal Aqua (3D Portrait Transition)
  {
    bgTop: [232, 247, 245],
    bgBottom: [208, 236, 232],
    line: 'rgba(13, 148, 136, 0.34)',
    grid: 'rgba(13, 148, 136, 0.11)',
    accent: 'rgba(13, 148, 136, 0.44)',
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number,
): string {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Crisp multi-section atmospheric backdrop with 3D perspective floor grid,
 * reactive harmonic waves, and drifting light particles (no milky white fog, no ovals).
 */
export function createAmbientField(mountEl: HTMLElement): AmbientFieldController {
  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  mountEl.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  let width = mountEl.clientWidth || window.innerWidth;
  let height = mountEl.clientHeight || window.innerHeight;
  let elapsed = 0;
  let isPaused = false;

  const pearlSeeds = Array.from({length: 44}, (_, i) => ({
    ratio: i / 43,
    phase: i * 0.68,
    size: 1.8 + (i % 4) * 1.15,
    hueIdx: i % 3,
  }));

  const handleResize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = mountEl.clientWidth || window.innerWidth;
    height = mountEl.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  handleResize();
  window.addEventListener('resize', handleResize);

  return {
    setPaused(paused: boolean) {
      isPaused = paused;
    },
    renderTick(dt: number, sample: WaveformSample, scrollRatio: number) {
      if (isPaused || !ctx) return;

      const isActive = sample.isPlaying;
      elapsed += dt * (isActive ? 1.15 : 0.18);

      const bass = sample.bass;
      const mid = sample.mid;
      const treble = sample.treble;
      const beat = sample.beatPulse;

      const scaled = Math.max(0, Math.min(2, scrollRatio * 2));
      const idxA = Math.min(1, Math.floor(scaled));
      const idxB = idxA + 1;
      const mix = scaled - idxA;
      const pA = SECTION_PALETTES[idxA];
      const pB = SECTION_PALETTES[idxB];

      // 1. Crisp, high-clarity cool gradient backdrop (no faded white haze)
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, lerpRgb(pA.bgTop, pB.bgTop, mix));
      bgGrad.addColorStop(1, lerpRgb(pA.bgBottom, pB.bgBottom, mix));
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Futuristic 3D perspective floor grid drifting continuously
      ctx.save();
      ctx.strokeStyle = mix < 0.5 ? pA.grid : pB.grid;
      ctx.lineWidth = 1;
      const horizonY = height * 0.62;
      const vanishX = width * (0.5 + (scrollRatio - 0.5) * -0.18);
      const rays = 12;
      for (let r = -rays; r <= rays; r++) {
        ctx.beginPath();
        ctx.moveTo(vanishX + r * 22, horizonY);
        ctx.lineTo(vanishX + r * (width * 0.15), height + 10);
        ctx.stroke();
      }
      const rows = 7;
      const gridShift = (elapsed * 0.4) % 1;
      for (let row = 0; row < rows; row++) {
        const depth = Math.pow((row + gridShift) / rows, 1.85);
        const y = horizonY + depth * (height - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Futuristic subtle reactive floor equalizer bars along lower edge
      const barCount = 48;
      const barW = width / barCount;
      ctx.fillStyle = mix < 0.5 ? pA.accent : pB.accent;
      for (let b = 0; b < barCount; b++) {
        const norm = b / barCount;
        const hBar =
          4 +
          (Math.abs(Math.sin(norm * Math.PI * 5 + elapsed * 3.1)) * bass * 34 +
            Math.abs(Math.cos(norm * Math.PI * 9 - elapsed * 4.2)) * treble * 26 +
            beat * 12);
        ctx.globalAlpha = 0.22 + beat * 0.18;
        ctx.fillRect(b * barW + barW * 0.3, height - hBar, Math.max(2, barW * 0.32), hBar);
      }
      ctx.globalAlpha = 1;

      // 4. Dual crisp harmonic wave filaments across mid canvas
      const midY = height * 0.54;
      for (let layer = 0; layer < 2; layer++) {
        ctx.beginPath();
        const freq = layer === 0 ? 3.0 : 5.2;
        const amp =
          layer === 0
            ? 20 + bass * 82 + beat * 24
            : 12 + mid * 56 + treble * 38;
        const speed = layer === 0 ? 1.3 : -1.8;

        for (let x = 0; x <= width; x += 16) {
          const norm = x / Math.max(1, width);
          const y =
            midY +
            Math.sin(norm * Math.PI * freq + elapsed * speed + scrollRatio * 4.5) * amp +
            Math.cos(norm * Math.PI * 7 - elapsed * 0.9) * (5 + treble * 24);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = layer === 0 ? (mix < 0.5 ? pA.line : pB.line) : 'rgba(99, 102, 241, 0.24)';
        ctx.lineWidth = layer === 0 ? 1.6 + bass * 1.4 : 1.1;
        ctx.stroke();
      }

      // 5. Crisp drifting stardust pearls
      const colors = ['rgba(37, 99, 235, 0.5)', 'rgba(225, 29, 72, 0.42)', 'rgba(13, 148, 136, 0.45)'];
      for (let i = 0; i < pearlSeeds.length; i++) {
        const p = pearlSeeds[i];
        const px = ((p.ratio + scrollRatio * 0.14 + elapsed * 0.01) % 1) * width;
        const py =
          midY +
          Math.sin(p.ratio * Math.PI * 4 + elapsed * 0.95 + p.phase) * (56 + mid * 95) +
          Math.cos(p.phase + elapsed * 0.65) * 30;
        const radius = p.size * (0.9 + beat * 0.5 + (i % 2 === 0 ? bass : treble) * 0.55);
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fillStyle = colors[p.hueIdx];
        ctx.fill();
      }
    },
    dispose() {
      window.removeEventListener('resize', handleResize);
      canvas.remove();
    },
  };
}
