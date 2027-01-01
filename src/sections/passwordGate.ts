import {drawBloodHeart} from '../art/crimsonInkArt.ts';
import {getAcceptedPasswords, getAppEnv, verifyPasswordAttempt} from '../config/appEnv.ts';

export interface PasswordGateController {
  isUnlocked: () => boolean;
  focus: () => void;
  revealFromLaunchGate: () => void;
  destroy: () => void;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
  tint: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function mountPasswordGate(
  host: HTMLElement,
  callbacks: {
    onUnlock: () => void;
    onUnlockComplete?: () => void;
  },
): PasswordGateController {
  const env = getAppEnv();
  const passwordEnabled = Boolean(env.PASSWORD_ENABLED);
  const acceptedList = getAcceptedPasswords(env);
  const targetLen = Math.max(4, acceptedList[0]?.length || 8);
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const overlay = document.createElement('div');
  overlay.className = 'pw-gate-overlay';
  overlay.setAttribute('data-touch-gate', '');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute(
    'aria-label',
    passwordEnabled ? `${env.RECIPIENT_NAME} — ${env.PASSWORD_PROMPT}` : `Tap to begin`,
  );

  const ringCircumference = 2 * Math.PI * 52;

  overlay.innerHTML = `
    <canvas class="pw-gate-canvas" data-pw-canvas aria-hidden="true"></canvas>
    <div class="pw-gate-vignette" aria-hidden="true"></div>

    <div class="pw-gate-inner" data-pw-inner>
      <div class="pw-seal-wrap" data-pw-seal-wrap>
        <svg class="pw-seal-ring" viewBox="0 0 120 120" aria-hidden="true">
          
          <circle
            class="pw-ring-progress"
            data-pw-ring-progress
            cx="60"
            cy="60"
            r="52"
            stroke-dasharray="${ringCircumference.toFixed(2)}"
            stroke-dashoffset="${ringCircumference.toFixed(2)}"
          />
        </svg>
        <canvas class="pw-seal-heart" data-pw-heart width="144" height="144" aria-hidden="true"></canvas>
      </div>

      <span class="pw-recipient">${escapeHtml(env.RECIPIENT_NAME)}</span>
      <p class="pw-subtitle">${escapeHtml(env.PASSWORD_SUBTITLE)}</p>

      ${
        passwordEnabled
          ? `
        <form class="pw-form" data-pw-form autocomplete="off" novalidate>
          <label class="pw-prompt" for="pw-cipher-input">${escapeHtml(env.PASSWORD_PROMPT)}</label>

          <div class="pw-cipher-stage" data-pw-cipher-stage>
            <input
              id="pw-cipher-input"
              class="pw-native-input"
              data-pw-input
              type="text"
              inputmode="text"
              autocomplete="off"
              autocapitalize="words"
              autocorrect="off"
              spellcheck="false"
              maxlength="28"
              aria-describedby="pw-error-msg"
              enterkeyhint="go"
            />
            <div class="pw-slots" data-pw-slots aria-hidden="true"></div>
            <div class="pw-underline-glow" data-pw-underline-glow aria-hidden="true"></div>
          </div>

          <p id="pw-error-msg" class="pw-error" data-pw-error role="alert" aria-live="polite"></p>

          <div class="pw-actions">
            <button type="submit" class="pw-unlock-btn" data-pw-submit>
              <span class="pw-unlock-label">${escapeHtml(env.PASSWORD_BUTTON_TEXT)}</span>
              <span class="pw-unlock-arrow" aria-hidden="true">&rarr;</span>
            </button>
          </div>

          ${
            env.PASSWORD_HINT.trim()
              ? `
            <div class="pw-hint-wrap">
              <button type="button" class="pw-hint-toggle" data-pw-hint-toggle>Need a hint?</button>
              <p class="pw-hint-text" data-pw-hint-text hidden>${escapeHtml(env.PASSWORD_HINT)}</p>
            </div>
          `
              : ''
          }
        </form>
      `
          : `
        <button type="button" class="pw-unlock-btn pw-unlock-btn--tap" data-pw-tap-open>
          <span class="pw-unlock-label">Tap to begin</span>
          <span class="pw-unlock-arrow" aria-hidden="true">&rarr;</span>
        </button>
      `
      }
    </div>
  `;

  host.prepend(overlay);

  const canvas = overlay.querySelector('[data-pw-canvas]') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  const innerEl = overlay.querySelector('[data-pw-inner]') as HTMLElement;
  const heartCanvas = overlay.querySelector('[data-pw-heart]') as HTMLCanvasElement;
  const ringProgress = overlay.querySelector('[data-pw-ring-progress]') as SVGCircleElement;
  const sealWrap = overlay.querySelector('[data-pw-seal-wrap]') as HTMLElement;

  const form = overlay.querySelector('[data-pw-form]') as HTMLFormElement | null;
  const input = overlay.querySelector('[data-pw-input]') as HTMLInputElement | null;
  const slotsEl = overlay.querySelector('[data-pw-slots]') as HTMLElement | null;
  const cipherStage = overlay.querySelector('[data-pw-cipher-stage]') as HTMLElement | null;
  const errorEl = overlay.querySelector('[data-pw-error]') as HTMLElement | null;
  const submitBtn = overlay.querySelector('[data-pw-submit]') as HTMLButtonElement | null;
  const hintToggle = overlay.querySelector('[data-pw-hint-toggle]') as HTMLButtonElement | null;
  const hintText = overlay.querySelector('[data-pw-hint-text]') as HTMLElement | null;
  const tapOpenBtn = overlay.querySelector('[data-pw-tap-open]') as HTMLButtonElement | null;

  // Draw hand-drawn crimson blood-ink seal crest
  const hCtx = heartCanvas.getContext('2d');
  if (hCtx) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = 76;
    heartCanvas.width = size * dpr;
    heartCanvas.height = size * dpr;
    heartCanvas.style.width = `${size}px`;
    heartCanvas.style.height = `${size}px`;
    hCtx.scale(dpr, dpr);
    drawBloodHeart(hCtx, size * 0.5, size * 0.44, 21, {showInitial: false, lightPaper: false});
  }

  // Canvas Ambient Starlight + Ember Particles
  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let pointerX = vw * 0.5;
  let pointerY = vh * 0.44;
  let pointerActive = false;
  let unlocked = false;
  let unlocking = false;
  let destroyed = false;
  let rafId = 0;
  let lastT = performance.now();
  let errorFlare = 0;
  let unlockFlare = 0;

  const sparks: Spark[] = [];
  const moteTints = ['#e8c682', '#fb7185', '#f8efe6', '#fda4af'];
  const motes: AmbientMote[] = Array.from({length: prefersReducedMotion ? 26 : 64}, (_, i) => ({
    x: Math.random() * vw,
    y: Math.random() * vh,
    vx: (Math.random() - 0.5) * 10,
    vy: -(4 + Math.random() * 14),
    r: 0.9 + Math.random() * 2.1,
    alpha: 0.22 + Math.random() * 0.58,
    phase: Math.random() * Math.PI * 2 + i * 0.4,
    tint: moteTints[i % moteTints.length],
  }));

  const resizeCanvas = () => {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(vw * dpr));
    canvas.height = Math.max(1, Math.floor(vh * dpr));
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resizeCanvas();

  const emitBurst = (x: number, y: number, count: number, palette: string[], speed = 135) => {
    if (prefersReducedMotion) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 24,
        size: 1.2 + Math.random() * 2.6,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.65,
        color: palette[i % palette.length],
      });
    }
  };

  const renderCanvas = (now: number) => {
    rafId = 0;
    if (destroyed || !ctx) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    const t = now * 0.001;

    errorFlare = Math.max(0, errorFlare - dt * 1.8);
    if (unlocking) {
      unlockFlare = Math.min(1, unlockFlare + dt * 1.6);
    }

    ctx.clearRect(0, 0, vw, vh);

    // Subtle deep atmospheric glow behind wax seal
    const sealRect = sealWrap.getBoundingClientRect();
    const sx = sealRect.width ? sealRect.left + sealRect.width * 0.5 : vw * 0.5;
    const sy = sealRect.height ? sealRect.top + sealRect.height * 0.5 : vh * 0.34;

    const haloRadius = Math.max(vw, vh) * (0.42 + unlockFlare * 0.35);
    const halo = ctx.createRadialGradient(sx, sy, 12, sx, sy, haloRadius);
    if (errorFlare > 0.01) {
      halo.addColorStop(0, `rgba(225, 29, 72, ${(0.28 + errorFlare * 0.25).toFixed(3)})`);
      halo.addColorStop(0.5, `rgba(120, 12, 34, 0.14)`);
      halo.addColorStop(1, 'rgba(6, 5, 14, 0)');
    } else if (unlocking) {
      halo.addColorStop(0, `rgba(255, 224, 178, ${(0.34 + unlockFlare * 0.32).toFixed(3)})`);
      halo.addColorStop(0.45, `rgba(244, 63, 94, ${(0.2 + unlockFlare * 0.18).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(6, 5, 14, 0)');
    } else {
      halo.addColorStop(0, 'rgba(182, 34, 64, 0.22)');
      halo.addColorStop(0.48, 'rgba(30, 22, 58, 0.14)');
      halo.addColorStop(1, 'rgba(5, 6, 15, 0)');
    }
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, vw, vh);

    // Delicate celestial astrolabe arcs circling the seal
    ctx.save();
    ctx.translate(sx, sy);
    ctx.strokeStyle =
      errorFlare > 0.01
        ? `rgba(244, 63, 94, ${(0.2 + errorFlare * 0.28).toFixed(3)})`
        : 'rgba(232, 198, 130, 0.10)';
    ctx.lineWidth = 1;
    const minDim = Math.min(vw, vh);
    [0.32, 0.48, 0.66].forEach((frac, idx) => {
      const r = minDim * frac + unlockFlare * 110;
      const start = t * (idx % 2 === 0 ? 0.09 : -0.07) + idx * 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, r, start, start + Math.PI * (0.75 + idx * 0.28));
      ctx.stroke();
    });
    ctx.restore();

    // Ambient floating starlight motes
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      if (!prefersReducedMotion) {
        m.x += m.vx * dt + Math.sin(t * 0.8 + m.phase) * 5 * dt;
        m.y += m.vy * dt;
        if (pointerActive) {
          const dx = pointerX - m.x;
          const dy = pointerY - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 180 && dist > 1) {
            m.x += (dx / dist) * 14 * dt;
            m.y += (dy / dist) * 14 * dt;
          }
        }
        if (m.y < -12) {
          m.y = vh + 12;
          m.x = Math.random() * vw;
        }
        if (m.x < -12) m.x = vw + 12;
        if (m.x > vw + 12) m.x = -12;
      }

      const twinkle = 0.55 + 0.45 * Math.sin(t * 1.8 + m.phase);
      ctx.globalAlpha = m.alpha * twinkle * (1 - unlockFlare * 0.4);
      ctx.fillStyle = m.tint;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Interactive sparks & unlock burst
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      sp.vx *= 1 - 1.9 * dt;
      sp.vy *= 1 - 1.2 * dt;
      sp.vy += 42 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;

      const fade = 1 - sp.life / sp.maxLife;
      ctx.globalAlpha = fade * fade;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * (0.4 + fade * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (!unlocked && !document.hidden) {
      rafId = requestAnimationFrame(renderCanvas);
    }
  };

  // Sculpted Floating Letter Slot Sync
  let prevValue = '';
  const updateSlots = (val: string, animateLatest = false) => {
    if (!slotsEl) return;
    const chars = Array.from(val);
    const displayCount = Math.max(chars.length === 0 ? targetLen : chars.length, Math.min(targetLen, 10));
    const totalSlots = Math.min(Math.max(displayCount, chars.length + (chars.length < 28 ? 0 : 0)), 28);

    const frag = document.createDocumentFragment();
    for (let i = 0; i < totalSlots; i++) {
      const slot = document.createElement('span');
      const ch = chars[i];
      slot.className = 'pw-slot';
      if (ch) {
        slot.classList.add('is-filled');
        if (animateLatest && i === chars.length - 1) {
          slot.classList.add('is-fresh');
        }
        slot.textContent = ch;
      } else {
        slot.textContent = '';
      }
      if (i === chars.length && document.activeElement === input) {
        slot.classList.add('is-caret');
      }
      frag.appendChild(slot);
    }

    // If all slots filled, append thin end caret inside last slot state
    slotsEl.innerHTML = '';
    slotsEl.appendChild(frag);
    if (chars.length >= totalSlots && document.activeElement === input) {
      slotsEl.classList.add('is-at-end');
    } else {
      slotsEl.classList.remove('is-at-end');
    }

    // Update circular ring progress smoothly around wax seal
    const ratio = Math.min(1, chars.length / targetLen);
    ringProgress.style.strokeDashoffset = String(ringCircumference * (1 - ratio));

    const exactMatch = verifyPasswordAttempt(val, env);
    overlay.classList.toggle('is-match-ready', exactMatch);
    if (submitBtn) {
      submitBtn.classList.toggle('is-ready', exactMatch);
    }
    if (cipherStage) {
      cipherStage.classList.toggle('has-text', chars.length > 0);
    }
  };

  if (passwordEnabled && input && slotsEl) {
    updateSlots('');

    const onInput = () => {
      const val = input.value;
      const grew = val.length > prevValue.length;
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.classList.remove('is-visible');
      }
      overlay.classList.remove('is-error');
      updateSlots(val, grew);

      if (grew) {
        const freshSlot = slotsEl.querySelector('.pw-slot.is-fresh') as HTMLElement | null;
        if (freshSlot) {
          const r = freshSlot.getBoundingClientRect();
          emitBurst(
            r.left + r.width * 0.5,
            r.top + r.height * 0.5,
            10,
            ['#fde68a', '#fda4af', '#ffffff'],
            95,
          );
        }
      }
      prevValue = val;
    };

    const onFocusBlur = () => updateSlots(input.value, false);

    input.addEventListener('input', onInput);
    input.addEventListener('focus', onFocusBlur);
    input.addEventListener('blur', onFocusBlur);

    cipherStage?.addEventListener('click', () => input.focus());

    hintToggle?.addEventListener('click', () => {
      if (!hintText) return;
      const willShow = hintText.hidden;
      hintText.hidden = !willShow;
      hintToggle.textContent = willShow ? 'Hide hint' : 'Need a hint?';
      input.focus();
    });

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (unlocking || unlocked) return;

      const attempt = input.value;
      if (verifyPasswordAttempt(attempt, env)) {
        triggerUnlock();
      } else {
        errorFlare = 1;
        overlay.classList.remove('is-error');
        // Force reflow so shake animation replays on repeated tries
        void innerEl.offsetWidth;
        overlay.classList.add('is-error');
        if (errorEl) {
          errorEl.textContent = env.PASSWORD_ERROR_TEXT;
          errorEl.classList.add('is-visible');
        }
        const rect = sealWrap.getBoundingClientRect();
        emitBurst(
          rect.left + rect.width * 0.5,
          rect.top + rect.height * 0.5,
          18,
          ['#f43f5e', '#9f1239', '#fda4af'],
          120,
        );
        input.focus();
        input.select();
      }
    });
  }

  const triggerUnlock = () => {
    if (unlocking || unlocked || destroyed) return;
    unlocking = true;
    overlay.classList.remove('is-error');
    overlay.classList.add('is-unlocking');
    input?.blur();

    // Big radiant rose-gold & crimson ink burst from the wax seal
    const rect = sealWrap.getBoundingClientRect();
    const cx = rect.width ? rect.left + rect.width * 0.5 : vw * 0.5;
    const cy = rect.height ? rect.top + rect.height * 0.5 : vh * 0.36;
    emitBurst(
      cx,
      cy,
      86,
      ['#fde68a', '#ffffff', '#fb7185', '#f43f5e', '#f9a8d4'],
      280,
    );
    ringProgress.style.strokeDashoffset = '0';

    // Call unlock immediately inside user gesture so audio.play() is allowed by browsers!
    callbacks.onUnlock();

    window.setTimeout(() => {
      if (destroyed) return;
      unlocked = true;
      overlay.classList.add('is-dismissed');
      overlay.setAttribute('aria-hidden', 'true');
      window.setTimeout(() => {
        if (!destroyed) {
          overlay.style.display = 'none';
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
          callbacks.onUnlockComplete?.();
        }
      }, 920);
    }, 620);
  };

  tapOpenBtn?.addEventListener('click', () => triggerUnlock());

  const onPointerMove = (e: PointerEvent) => {
    pointerX = e.clientX;
    pointerY = e.clientY;
    pointerActive = true;
  };
  const onPointerLeave = () => {
    pointerActive = false;
  };
  const onResize = () => resizeCanvas();

  overlay.addEventListener('pointermove', onPointerMove, {passive: true});
  overlay.addEventListener('pointerleave', onPointerLeave, {passive: true});
  window.addEventListener('resize', onResize);

  const onVisibility = () => {
    if (!document.hidden && !unlocked && !destroyed && !rafId) {
      lastT = performance.now();
      rafId = requestAnimationFrame(renderCanvas);
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  rafId = requestAnimationFrame(renderCanvas);

  return {
    isUnlocked: () => unlocked || unlocking,
    focus: () => {
      if (passwordEnabled && input && !unlocked && !unlocking) {
        window.setTimeout(() => input.focus({preventScroll: true}), 120);
      }
    },
    revealFromLaunchGate: () => {
      if (passwordEnabled && input && !unlocked && !unlocking) {
        window.setTimeout(() => input.focus({preventScroll: true}), 300);
      }
    },
    destroy: () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      overlay.removeEventListener('pointermove', onPointerMove);
      overlay.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      overlay.remove();
    },
  };
}
