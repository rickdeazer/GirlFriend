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

/**
 * Standalone Poem Chapter rendered directly after the 3D Book closes.
 * Preserves the raw hand-drawn crimson blood-ink sketchbook aesthetic
 * on warm archival cotton paper.
 */
export function createPoemSection(): PoemSectionController {
  const env = getAppEnv();

  const section = document.createElement('section');
  section.id = 'poem';
  section.className = 'poem-inline-section';
  section.setAttribute('data-poem-section', '');
  section.setAttribute('aria-label', env.POEM_TITLE || 'Poem');

  const inner = document.createElement('div');
  inner.className = 'poem-inline-inner';

  const header = document.createElement('header');
  header.className = 'poem-inline-header';
  header.innerHTML = `
    <span class="poem-inline-eyebrow">${escapeHtml(env.POEM_EYEBROW)}</span>
    <h2 class="poem-inline-title">${escapeHtml(env.POEM_TITLE)}</h2>
    <span class="poem-inline-rule" aria-hidden="true"></span>
  `;
  inner.appendChild(header);

  const flow = document.createElement('div');
  flow.className = 'poem-inline-flow';

  // Raw crimson blood-ink heart crest opening the poem
  flow.appendChild(
    createInkCanvas(188, 196, 'poem-ink-art poem-header-art', (ctx, w, h) => {
      drawBloodHeart(ctx, w * 0.5, h * 0.44, 54, {showInitial: false, lightPaper: true});
    }),
  );

  const stanzaEls: HTMLElement[] = [];

  MEDIA.poem.forEach((stanza, idx) => {
    const block = document.createElement('article');
    block.className = 'poem-inline-stanza';
    stanza.lines.forEach((line) => {
      const p = document.createElement('p');
      p.className = 'poem-inline-line';
      p.innerHTML = line;
      block.appendChild(p);
    });
    flow.appendChild(block);
    stanzaEls.push(block);

    if (idx === 0) {
      flow.appendChild(
        createInkCanvas(116, 138, 'poem-ink-art poem-margin-art poem-margin-right', (ctx, w, h) => {
          drawCrimsonRose(ctx, w * 0.5, h * 0.46, 40, true);
        }),
      );
    } else if (idx === 1) {
      flow.appendChild(
        createInkCanvas(90, 90, 'poem-ink-art poem-margin-art poem-margin-left', (ctx, w, h) => {
          drawCrimsonCrescent(ctx, w * 0.5, h * 0.5, 25, true);
        }),
      );
    }
  });

  const footerRow = document.createElement('div');
  footerRow.className = 'poem-footer-row poem-inline-footer';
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

  const continueCue = document.createElement('a');
  continueCue.href = '#finale';
  continueCue.className = 'poem-continue-cue';
  continueCue.innerHTML = `<span>Continue to the final chapter</span><span aria-hidden="true">&darr;</span>`;
  continueCue.addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('finale')?.scrollIntoView({behavior: 'smooth'});
  });

  inner.appendChild(flow);
  inner.appendChild(continueCue);
  section.appendChild(inner);

  let lastLitIdx = -1;

  return {
    element: section,
    tick(sample: WaveformSample) {
      if (!stanzaEls.length) return;
      const nextLitIdx = sample.isPlaying ? Math.floor(sample.beatIndex / 6) % stanzaEls.length : -1;
      if (nextLitIdx !== lastLitIdx) {
        stanzaEls.forEach((el, idx) => {
          el.classList.toggle('is-lit', idx === nextLitIdx);
        });
        lastLitIdx = nextLitIdx;
      }
    },
  };
}
