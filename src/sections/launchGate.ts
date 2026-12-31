import {LAUNCH_CONFIG, shouldShowLaunchGate} from '../config/launchConfig.ts';

export interface LaunchGateController {
  isActive: () => boolean;
  destroy: () => void;
}

interface TimeParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function splitRemaining(remainingMs: number): TimeParts {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {days, hours, minutes, seconds};
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function mountLaunchGate(
  host: HTMLElement,
  callbacks: {
    onStateChange: (active: boolean) => void;
    onEnterWithGesture: () => void;
  },
): LaunchGateController {
  if (!shouldShowLaunchGate()) {
    return {
      isActive: () => false,
      destroy: () => {},
    };
  }

  const targetMs = new Date(LAUNCH_CONFIG.targetIso).getTime();
  let active = true;
  let revealing = false;
  let destroyed = false;
  let intervalId = 0;
  let dismissTimer = 0;
  let cleanupTimer = 0;

  const overlay = document.createElement('div');
  overlay.className = 'launch-gate-overlay';
  overlay.setAttribute('data-launch-gate', '');
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `${LAUNCH_CONFIG.countdownTitle} countdown`);

  overlay.innerHTML = `
    <div class="launch-gate-inner" data-launch-countdown>
      <p class="launch-eyebrow">${LAUNCH_CONFIG.recipient}</p>
      <span class="launch-rule" aria-hidden="true"></span>
      <h2 class="launch-title">${LAUNCH_CONFIG.countdownTitle}</h2>

      <div class="launch-countdown-row" aria-live="off">
        <div class="launch-unit" data-unit-days hidden>
          <span class="launch-num" data-val-days>00</span>
          <span class="launch-unit-label">days</span>
        </div>
        <div class="launch-unit">
          <span class="launch-num" data-val-hours>00</span>
          <span class="launch-unit-label">hours</span>
        </div>
        <div class="launch-unit">
          <span class="launch-num" data-val-minutes>00</span>
          <span class="launch-unit-label">minutes</span>
        </div>
        <div class="launch-unit">
          <span class="launch-num" data-val-seconds>00</span>
          <span class="launch-unit-label">seconds</span>
        </div>
      </div>

      <p class="launch-footer">${LAUNCH_CONFIG.countdownFooter}</p>
    </div>

    <div class="launch-reveal" data-launch-reveal hidden>
      <p class="launch-reveal-year">${LAUNCH_CONFIG.revealYear}</p>
      <h2 class="launch-reveal-headline">${LAUNCH_CONFIG.revealHeadline}</h2>
      <span class="launch-rule" aria-hidden="true"></span>
      <p class="launch-reveal-subtitle">${LAUNCH_CONFIG.revealSubtitle}</p>
      <span class="launch-reveal-prompt">Tap to step inside</span>
    </div>
  `;

  host.prepend(overlay);
  callbacks.onStateChange(true);

  const countdownWrap = overlay.querySelector('[data-launch-countdown]') as HTMLElement;
  const revealWrap = overlay.querySelector('[data-launch-reveal]') as HTMLElement;
  const daysWrap = overlay.querySelector('[data-unit-days]') as HTMLElement;
  const valDays = overlay.querySelector('[data-val-days]') as HTMLElement;
  const valHours = overlay.querySelector('[data-val-hours]') as HTMLElement;
  const valMinutes = overlay.querySelector('[data-val-minutes]') as HTMLElement;
  const valSeconds = overlay.querySelector('[data-val-seconds]') as HTMLElement;

  const stopTimers = () => {
    if (intervalId) {
      window.clearInterval(intervalId);
      intervalId = 0;
    }
    if (dismissTimer) {
      window.clearTimeout(dismissTimer);
      dismissTimer = 0;
    }
    if (cleanupTimer) {
      window.clearTimeout(cleanupTimer);
      cleanupTimer = 0;
    }
  };

  const dismissOverlay = (withGesture: boolean) => {
    if (!active || destroyed) return;
    active = false;
    stopTimers();
    if (withGesture) {
      callbacks.onEnterWithGesture();
    }
    overlay.classList.add('is-dismissed');
    overlay.setAttribute('aria-hidden', 'true');
    callbacks.onStateChange(false);
    cleanupTimer = window.setTimeout(() => {
      overlay.remove();
    }, 900);
  };

  const showNewYearReveal = () => {
    if (revealing || destroyed) return;
    revealing = true;
    if (intervalId) {
      window.clearInterval(intervalId);
      intervalId = 0;
    }
    overlay.setAttribute('aria-label', `${LAUNCH_CONFIG.revealHeadline}. ${LAUNCH_CONFIG.revealSubtitle}`);
    overlay.classList.add('is-revealing');
    countdownWrap.classList.add('is-fading-out');

    window.setTimeout(() => {
      if (destroyed) return;
      countdownWrap.hidden = true;
      revealWrap.hidden = false;
      requestAnimationFrame(() => {
        revealWrap.classList.add('is-visible');
      });
    }, 360);

    overlay.addEventListener('click', () => dismissOverlay(true), {once: true});
    overlay.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          dismissOverlay(true);
        }
      },
      {once: true},
    );
    overlay.tabIndex = 0;

    // Open automatically after letting the New Year greeting breathe.
    dismissTimer = window.setTimeout(() => {
      dismissOverlay(false);
    }, 4800);
  };

  const updateTick = () => {
    if (revealing || destroyed) return;
    const remainingMs = targetMs - Date.now();
    if (remainingMs <= 0) {
      showNewYearReveal();
      return;
    }
    const parts = splitRemaining(remainingMs);
    daysWrap.hidden = parts.days === 0;
    if (parts.days > 0) {
      valDays.textContent = pad2(parts.days);
    }
    valHours.textContent = pad2(parts.hours);
    valMinutes.textContent = pad2(parts.minutes);
    valSeconds.textContent = pad2(parts.seconds);
  };

  updateTick();
  if (!revealing) {
    intervalId = window.setInterval(updateTick, 250);
  }

  return {
    isActive: () => active,
    destroy: () => {
      destroyed = true;
      active = false;
      stopTimers();
      overlay.remove();
    },
  };
}
