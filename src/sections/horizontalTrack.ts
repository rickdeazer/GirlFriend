export interface HorizontalTrackController {
  setLocked: (locked: boolean) => void;
  getScrollRatio: () => number;
  getSoloProgress: () => number;
  tick: (dt: number) => void;
  dispose: () => void;
}

export function createHorizontalTrack(
  _viewportEl: HTMLElement,
  trackEl: HTMLElement,
  chamberCount: number,
  soloSteps = 4,
): HorizontalTrackController {
  let targetX = 0;
  let currentX = 0;
  let velocity = 0;
  let isLocked = false;

  let dragActive = false;
  let dragStartX = 0;
  let dragLastX = 0;

  const isHorizontalMode = () => window.innerWidth >= 720;
  const baseTravel = () => Math.max(1, (chamberCount - 1) * window.innerWidth);
  const extraSoloSpan = () => Math.max(1, (soloSteps - 1) * (window.innerWidth * 0.58));
  const maxTravel = () => baseTravel() + extraSoloSpan();
  const clampTarget = (x: number) => Math.max(0, Math.min(maxTravel(), x));

  const chambers = Array.from(trackEl.children) as HTMLElement[];
  const parallaxNodes = Array.from(trackEl.querySelectorAll('[data-parallax]')) as HTMLElement[];
  const soloChamber = chambers[chambers.length - 1] || null;

  const onWheel = (e: WheelEvent) => {
    if (isLocked || !isHorizontalMode()) return;
    const targetNode = e.target as HTMLElement | null;
    if (targetNode?.closest('.cube-canvas-mount, .sphere-canvas-mount')) return;

    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(delta) > 0) {
      e.preventDefault();
      targetX = clampTarget(targetX + delta * 1.15);
    }
  };

  const onPointerDown = (e: PointerEvent) => {
    if (isLocked || !isHorizontalMode()) return;
    const targetNode = e.target as HTMLElement | null;
    if (
      targetNode?.closest(
        'button, a, input, label, .cube-canvas-mount, .sphere-canvas-mount, [data-open-sanctuary]',
      )
    ) {
      return;
    }
    dragActive = true;
    dragStartX = e.clientX;
    dragLastX = e.clientX;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragActive || isLocked || !isHorizontalMode()) return;
    const dx = e.clientX - dragLastX;
    dragLastX = e.clientX;
    if (Math.abs(e.clientX - dragStartX) > 4) {
      targetX = clampTarget(targetX - dx * 1.45);
    }
  };

  const onPointerUp = () => {
    dragActive = false;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (isLocked || !isHorizontalMode()) return;
    const step = window.innerWidth * 0.42;
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault();
      targetX = clampTarget(targetX + step);
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
      e.preventDefault();
      targetX = clampTarget(targetX - step);
    }
  };

  const onResize = () => {
    if (!isHorizontalMode()) {
      trackEl.style.transform = '';
      chambers.forEach((ch) => {
        ch.style.transform = '';
      });
      parallaxNodes.forEach((node) => {
        node.style.translate = '';
      });
    } else {
      targetX = clampTarget(targetX);
      currentX = clampTarget(currentX);
    }
  };

  window.addEventListener('wheel', onWheel, {passive: false});
  window.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);

  const getScrollRatio = () => {
    if (isHorizontalMode()) {
      return Math.min(1, currentX / maxTravel());
    }
    const maxDoc = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return Math.min(1, Math.max(0, window.scrollY / maxDoc));
  };

  const getSoloProgress = () => {
    if (isHorizontalMode()) {
      const beyond = Math.max(0, currentX - baseTravel());
      const norm = Math.min(1, beyond / extraSoloSpan());
      return norm * (soloSteps - 1);
    }
    if (!soloChamber) return 0;
    const rect = soloChamber.getBoundingClientRect();
    const scrollable = Math.max(1, soloChamber.offsetHeight - window.innerHeight);
    const passed = Math.max(0, Math.min(scrollable, -rect.top));
    return (passed / scrollable) * (soloSteps - 1);
  };

  return {
    setLocked(locked: boolean) {
      isLocked = locked;
      if (locked) dragActive = false;
    },
    getScrollRatio,
    getSoloProgress,
    tick(dt: number) {
      if (isHorizontalMode()) {
        const prevX = currentX;
        const factor = 1 - Math.exp(-7.5 * dt);
        currentX += (targetX - currentX) * factor;
        if (Math.abs(targetX - currentX) < 0.2) currentX = targetX;
        velocity = (currentX - prevX) / Math.max(0.001, dt);

        // Track locks neatly onto Section III once you enter the 3D portrait sequence
        const trackX = Math.min(baseTravel(), currentX);
        const skewDeg = Math.max(-2.6, Math.min(2.6, -velocity * 0.0011));
        trackEl.style.transform = `translate3d(${-trackX.toFixed(2)}px, 0, 0)`;

        chambers.forEach((ch, idx) => {
          const offsetPx = idx * window.innerWidth - trackX;
          const norm = Math.max(-1, Math.min(1, offsetPx / window.innerWidth));
          const scale = 1 - Math.abs(norm) * 0.055;
          ch.style.transform = `perspective(1500px) rotateY(${(-norm * 4.2).toFixed(2)}deg) skewX(${skewDeg.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        });

        parallaxNodes.forEach((node) => {
          const speed = Number(node.dataset.parallax || 0);
          const ownerChamber = node.closest('.chamber');
          const chamberIdx = ownerChamber ? chambers.indexOf(ownerChamber as HTMLElement) : 0;
          const centerOffset = chamberIdx * window.innerWidth - trackX;
          const shiftX = -centerOffset * speed * 0.24 - velocity * speed * 0.014;
          const shiftY = Math.sin((trackX * 0.002 + chamberIdx) * (1 + Math.abs(speed))) * 10 * speed;
          node.style.translate = `${shiftX.toFixed(1)}px ${shiftY.toFixed(1)}px`;
        });
      }
    },
    dispose() {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    },
  };
}
