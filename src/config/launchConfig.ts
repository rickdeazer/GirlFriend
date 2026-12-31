/**
 * Launch / New Year Countdown Configuration
 *
 * Change `LAUNCH_MODE` from 'testing' to 'live' when you want the site to stay
 * sealed behind the New Year countdown timer until midnight arrives.
 *
 * - 'testing': Timer stays completely OFF so you can preview and edit freely.
 * - 'live':    Locks the site until `targetIso`, then automatically opens with
 *              "Happy New Year" and "A gift from RickDeazer".
 */
import {getAppEnv} from './appEnv.ts';

export type LaunchMode = 'testing' | 'live';

const env = getAppEnv();

export const LAUNCH_CONFIG = {
  /** Switch LAUNCH_MODE to 'live' in /env.js to enable the New Year countdown gate. */
  mode: env.LAUNCH_MODE as LaunchMode,

  /**
   * Midnight New Year 2027 (uses visitor's local clock by default).
   * To lock to Kenya time (EAT / UTC+03:00), use: '2027-01-01T00:00:00+03:00'
   */
  targetIso: env.LAUNCH_TARGET_ISO,

  recipient: env.RECIPIENT_NAME,
  countdownTitle: env.LAUNCH_COUNTDOWN_TITLE,
  countdownFooter: env.LAUNCH_COUNTDOWN_FOOTER,
  revealHeadline: env.LAUNCH_REVEAL_HEADLINE,
  revealSubtitle: env.LAUNCH_REVEAL_SUBTITLE,
  revealYear: env.LAUNCH_REVEAL_YEAR,
} as const;

export function shouldShowLaunchGate(nowMs = Date.now()): boolean {
  const current = getAppEnv();
  if (current.LAUNCH_MODE !== 'live') return false;
  const targetMs = new Date(current.LAUNCH_TARGET_ISO).getTime();
  if (!Number.isFinite(targetMs)) return false;
  return nowMs < targetMs;
}
