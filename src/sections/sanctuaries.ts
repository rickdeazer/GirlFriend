import {drawBloodHeart, drawCrimsonCrescent, drawCrimsonRose, drawInkKnot} from '../art/crimsonInkArt.ts';
import type {HarmonicAudioEngine} from '../audio/harmonicSynth.ts';
import type {WaveformEngine, WaveformSample} from '../audio/waveformEngine.ts';
import {attachImageFallback, MEDIA} from '../config/media.ts';

export type SanctuaryId = 'stories' | 'poem';

export interface SanctuaryManager {
  open: (id: SanctuaryId) => void;
  close: () => void;
  isOpen: () => boolean;
  tick: (dt: number, sample: WaveformSample) => void;
}

export function createSanctuaryManager(
  rootHost: HTMLElement,
  _waveform: WaveformEngine,
  _audio: HarmonicAudioEngine,
  onLockStateChange: (locked: boolean) => void,
): SanctuaryManager {
  const backdrop = document.createElement('section');
  backdrop.className = 'sanctuary-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('hidden', '');

  backdrop.innerHTML = `
    <header class="sanctuary-header">
      <h2 class="sanctuary-title" data-sanctuary-title></h2>
      <button type="button" class="sanctuary-close-btn" data-sanctuary-close aria-label="Close">
        Close &times;
      </button>
    </header>
    <div class="sanctuary-scroll" data-sanctuary-body></div>
  `;

  rootHost.appendChild(backdrop);

  const titleEl = backdrop.querySelector('[data-sanctuary-title]') as HTMLElement;
  const bodyEl = backdrop.querySelector('[data-sanctuary-body]') as HTMLElement;
  const closeBtn = backdrop.querySelector('[data-sanctuary-close]') as HTMLButtonElement;

  let activeId: SanctuaryId | null = null;
  let storyChapters: HTMLElement[] = [];
  let storyVisuals: HTMLElement[] = [];
  let poemStanzas: HTMLElement[] = [];
  let animPhase = 0;

  let storyHeadings: Array<HTMLElement | null> = [];
  let lastStoryVar: string[] = [];
  let lastPoemWght: number[] = [];

  const close = () => {
    if (!activeId) return;
    activeId = null;
    storyChapters = [];
    storyHeadings = [];
    lastStoryVar = [];
    storyVisuals = [];
    poemStanzas = [];
    lastPoemWght = [];
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('hidden', '');
    bodyEl.innerHTML = '';
    onLockStateChange(false);
  };

  closeBtn.addEventListener('click', close);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeId) close();
  });

  const renderStories = () => {
    titleEl.textContent = 'LOVE';

    const wrap = document.createElement('div');
    wrap.className = 'stories-container';

    MEDIA.stories.forEach((story) => {
      const article = document.createElement('article');
      article.className = 'story-chapter';

      const copyDiv = document.createElement('div');
      copyDiv.innerHTML = `
        <div class="story-meta">${story.nickname}</div>
        <h3 class="story-heading">${story.title}</h3>
        <p class="story-text">${story.body}</p>
      `;

      const visualDiv = document.createElement('div');
      visualDiv.className = 'story-visual story-3d-card';

      const figure = document.createElement('figure');
      figure.className = `impossible-frame ${story.photo.shapeClass}`;
      const img = document.createElement('img');
      img.src = story.photo.url;
      img.alt = story.nickname;
      attachImageFallback(img, story.nickname);
      figure.appendChild(img);
      visualDiv.appendChild(figure);

      article.appendChild(copyDiv);
      article.appendChild(visualDiv);
      wrap.appendChild(article);
      storyChapters.push(article);
      storyHeadings.push(article.querySelector('.story-heading') as HTMLElement | null);
      lastStoryVar.push('');
      storyVisuals.push(visualDiv);
    });

    bodyEl.appendChild(wrap);
  };

  const createInkCanvas = (
    w: number,
    h: number,
    className: string,
    drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  ): HTMLCanvasElement => {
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
  };

  const renderPoem = () => {
    titleEl.textContent = 'Poem';

    const wrap = document.createElement('div');
    wrap.className = 'poem-container';

    // Raw crimson blood-ink heart crest above the opening stanza
    wrap.appendChild(
      createInkCanvas(180, 190, 'poem-ink-art poem-header-art', (ctx, w, h) => {
        drawBloodHeart(ctx, w * 0.5, h * 0.44, 52, {showInitial: false, lightPaper: true});
      }),
    );

    poemStanzas = MEDIA.poem.map((stanza, idx) => {
      const div = document.createElement('div');
      div.className = 'poem-stanza';
      stanza.lines.forEach((line) => {
        const p = document.createElement('p');
        p.className = 'poem-line';
        p.innerHTML = line;
        div.appendChild(p);
      });
      wrap.appendChild(div);
      lastPoemWght.push(-1);

      // Subtle hand-drawn crimson accents woven between stanzas
      if (idx === 0) {
        wrap.appendChild(
          createInkCanvas(110, 130, 'poem-ink-art poem-margin-art poem-margin-right', (ctx, w, h) => {
            drawCrimsonRose(ctx, w * 0.5, h * 0.46, 38, true);
          }),
        );
      } else if (idx === 1) {
        wrap.appendChild(
          createInkCanvas(86, 86, 'poem-ink-art poem-margin-art poem-margin-left', (ctx, w, h) => {
            drawCrimsonCrescent(ctx, w * 0.5, h * 0.5, 24, true);
          }),
        );
      }
      return div;
    });

    const footerRow = document.createElement('div');
    footerRow.className = 'poem-footer-row';
    footerRow.appendChild(
      createInkCanvas(130, 68, 'poem-ink-art poem-footer-knot', (ctx, w, h) => {
        drawInkKnot(ctx, w * 0.5, h * 0.5, 44, true);
      }),
    );
    const sig = document.createElement('div');
    sig.className = 'poem-signature';
    sig.textContent = '— Yours';
    footerRow.appendChild(sig);
    wrap.appendChild(footerRow);

    bodyEl.appendChild(wrap);
  };

  return {
    open(id: SanctuaryId) {
      if (activeId === id) return;
      close();
      activeId = id;
      onLockStateChange(true);
      backdrop.removeAttribute('hidden');
      backdrop.classList.add('is-open');
      bodyEl.scrollTop = 0;

      if (id === 'stories') renderStories();
      else if (id === 'poem') renderPoem();
    },
    close,
    isOpen: () => activeId !== null,
    tick(dt: number, sample: WaveformSample) {
      if (!activeId) return;
      animPhase += dt * (sample.isPlaying ? 1.5 + sample.mid * 1.8 : 0.35);

      if (activeId === 'stories' && storyVisuals.length) {
        const scrollTop = bodyEl.scrollTop;
        const viewH = bodyEl.clientHeight || window.innerHeight;
        storyVisuals.forEach((vis, idx) => {
          const rect = vis.getBoundingClientRect();
          const normY = ((rect.top + rect.height * 0.5) / viewH - 0.5) * 2;
          const rotY = Math.sin(animPhase + idx * 1.1) * (6 + sample.mid * 8);
          const rotX = -normY * 9 + Math.cos(animPhase * 0.8 + idx) * (3 + sample.bass * 5);
          const liftZ = sample.beatPulse * 18;
          vis.style.transform = `perspective(1050px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(${liftZ.toFixed(1)}px)`;
        });
        storyHeadings.forEach((head, idx) => {
          if (head) {
            const wght =
              Math.round((420 + (sample.bass * 180 + Math.sin(animPhase + idx + scrollTop * 0.002) * 80)) / 15) *
              15;
            const soft = Math.round((30 + sample.mid * 70) / 15) * 15;
            const val = `"opsz" 72, "SOFT" ${soft}, "WONK" 1, "wght" ${wght}`;
            if (lastStoryVar[idx] !== val) {
              lastStoryVar[idx] = val;
              head.style.fontVariationSettings = val;
            }
          }
        });
      } else if (activeId === 'poem' && poemStanzas.length) {
        const activeIdx = Math.floor(sample.beatIndex / 6) % poemStanzas.length;
        poemStanzas.forEach((st, idx) => {
          const isLit = sample.isPlaying && idx === activeIdx;
          st.classList.toggle('is-lit', isLit);
          const rotY = Math.sin(animPhase * 0.7 + idx * 0.9) * (3.5 + sample.mid * 4);
          const rotX = Math.cos(animPhase * 0.6 + idx) * (2.5 + sample.treble * 4);
          const z = isLit ? 26 + sample.beatPulse * 14 : -8;
          st.style.transform = `perspective(1100px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateZ(${z.toFixed(1)}px)`;
          const wght = Math.round(((isLit ? 540 : 400) + sample.bass * 140) / 15) * 15;
          if (lastPoemWght[idx] !== wght) {
            lastPoemWght[idx] = wght;
            st.style.fontVariationSettings = `"opsz" 24, "wght" ${wght}`;
          }
        });
      }
    },
  };
}
