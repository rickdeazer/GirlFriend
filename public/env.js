/**
 * ============================================================================
 *  env.js — Frontend Settings (No rebuild needed after editing!)
 * ============================================================================
 *  Edit the values inside `window.APP_ENV` below to customize names, password,
 *  countdown launch timing, music, media URLs, poem text, and the ending.
 *
 *  Since this is a pure frontend app, everything here runs in the browser.
 *  Do NOT put private API secrets or server passwords here.
 * ============================================================================
 */

window.APP_ENV = {
  // --------------------------------------------------------------------------
  // 1. IDENTITY & NAMES
  // --------------------------------------------------------------------------
  /** Recipient first name shown on the lock screen & finale. Allowed: any string. */
  RECIPIENT_NAME: 'Mishelle',

  /** Corner wordmark displayed in the top-left header. Allowed: any short string. */
  CORNER_LOGO: 'BONARERI',

  /** Short affection nicknames used across the app. Allowed: array of strings. */
  NICKNAMES: ['Mishelle', 'Mish', 'Babe', 'Bebe', 'Happy'],

  /** Your full name / signature. Allowed: any string. */
  PARTNER_NAME: 'Patrick Ngotho',

  /** Your handle / pen name. Allowed: any string. */
  PARTNER_HANDLE: 'RickDeazer',

  /** Monogram etched inside the glowing finale constellation heart. Allowed: short string. */
  INITIALS_MONOGRAM: 'R ♥ M',

  /** City label used in colophon / metadata. Allowed: any string. */
  CITY: 'Naivasha, Kenya',

  // --------------------------------------------------------------------------
  // 2. PASSWORD LOCK SCREEN ("Enter your second name")
  // --------------------------------------------------------------------------
  /**
   * Enable or disable the opening password gate.
   * Allowed: true (ask for password) | false (open directly on tap/click)
   */
  PASSWORD_ENABLED: true,

  /**
   * Accepted password(s) — her second name!
   * Allowed: a single string like 'Bonareri' OR an array like ['Bonareri', 'bonareri']
   */
  SECOND_NAME_PASSWORD: ['Bonareri'],

  /**
   * Whether uppercase/lowercase must match exactly.
   * Allowed: false (recommended, forgiving) | true (exact case required)
   */
  PASSWORD_CASE_SENSITIVE: false,

  /** Heading shown above the engraved letter slots. Allowed: any string. */
  PASSWORD_PROMPT: 'Enter your second name',

  /** Soft line displayed under her name above the seal. Allowed: any string. */
  PASSWORD_SUBTITLE: 'A private world, sealed for you',

  /** Button label to submit / unlock. Allowed: short string. */
  PASSWORD_BUTTON_TEXT: 'Unlock',

  /** Message shown gently if the entered name doesn't match. Allowed: any string. */
  PASSWORD_ERROR_TEXT: 'Not quite the name on this seal — try again.',

  /**
   * Optional clue shown below the lock when she clicks "Need a hint?" (or leave '').
   * Allowed: any string or '' to hide the hint button entirely.
   */
  PASSWORD_HINT: 'The name shining quietly in the top corner of our world.',

  // --------------------------------------------------------------------------
  // 3. AUDIO / SOUNDTRACK
  // --------------------------------------------------------------------------
  /**
   * Path or URL to the background song.
   * Allowed: root-relative path like '/assets/audio/Rema - Oh No.mp3', full https URL,
   *          or '' to auto-detect `/src/assets/audio/background-song.*`
   */
  AUDIO_TRACK_URL: '/assets/audio/Rema - Oh No.mp3',

  /**
   * Starting volume level.
   * Allowed: number from 0.0 (muted) to 1.0 (full volume). Recommended: 0.7 - 0.85
   */
  AUDIO_DEFAULT_VOLUME: 0.78,

  // --------------------------------------------------------------------------
  // 4. NEW YEAR COUNTDOWN GATE (Optional pre-launch lock)
  // --------------------------------------------------------------------------
  /**
   * Mode for the countdown screen before the password lock.
   * Allowed: 'testing' (countdown OFF, go straight to password lock)
   *        | 'live'    (countdown ON until LAUNCH_TARGET_ISO passes)
   */
  LAUNCH_MODE: 'testing',

  /**
   * Target unlock timestamp when LAUNCH_MODE is 'live'.
   * Allowed: ISO 8601 date string.
   * Examples:
   *   Visitor local midnight: '2027-01-01T00:00:00'
   *   Kenya time (EAT +03:00): '2027-01-01T00:00:00+03:00'
   */
  LAUNCH_TARGET_ISO: '2027-01-01T00:00:00',

  LAUNCH_COUNTDOWN_TITLE: 'A gift from RickDeazer',
  LAUNCH_COUNTDOWN_FOOTER: 'Opens at midnight · 2027',
  LAUNCH_REVEAL_HEADLINE: 'Happy New Year',
  LAUNCH_REVEAL_SUBTITLE: 'A gift from RickDeazer',
  LAUNCH_REVEAL_YEAR: '2027',

  // --------------------------------------------------------------------------
  // 5. OPTIONAL MEDIA OVERRIDES (Leave '' to use local files in /src/assets/)
  // --------------------------------------------------------------------------
  /** Direct video URL or '/assets/...' path for Book Video 1. Allowed: URL string or ''. */
  BOOK_VIDEO_1_URL: '',

  /** Direct video URL or '/assets/...' path for Book Video 2. Allowed: URL string or ''. */
  BOOK_VIDEO_2_URL: '',

  // --------------------------------------------------------------------------
  // 6. STANDALONE POEM SECTION (Appears automatically right after the book)
  // --------------------------------------------------------------------------
  /** Title displayed at the top of the Poem section. Allowed: any string. */
  POEM_TITLE: 'For You',

  /** Small line above the Poem title. Allowed: any string. */
  POEM_EYEBROW: 'A Poem · After the Last Page',

  /** Closing signature beneath the Poem. Allowed: any string. */
  POEM_SIGNATURE: '— Yours, always',

  // --------------------------------------------------------------------------
  // 7. GRAND FINALE / ENDING SECTION (Appears right after the Poem)
  // --------------------------------------------------------------------------
  /** Quiet tracked label above the bold finale message. Allowed: any string. */
  ENDING_EYEBROW: 'The Final Chapter · MMXXVI',

  /** First half of the bold ending headline (crisp ivory). Allowed: any string. */
  ENDING_HEADLINE_LEAD: 'This is the end,',

  /** Second half of the bold ending headline (italic crimson-gold accent). Allowed: any string. */
  ENDING_HEADLINE_ACCENT: 'but not the end of our love.',

  /** Short emotional line beneath the bold headline. Allowed: any string. */
  ENDING_SUBTITLE:
    'Every page, every song, and every quiet laugh is only the preface to everything waiting ahead of us.',

  /** Primary button that releases a choreographed shower of lanterns & constellation heart. */
  ENDING_BUTTON_TEXT: 'Light our sky',

  /**
   * Show the live elapsed counter beneath the sky canvas.
   * Allowed: true | false
   */
  ENDING_SHOW_TIMER: true,

  /**
   * Start date for the live "Time we've kept" counter.
   * Allowed: ISO 8601 date string (e.g. '2026-01-01T00:00:00' or '2025-05-14T18:30:00').
   */
  ANNIVERSARY_DATE_ISO: '2026-01-01T00:00:00',

  /** Caption above the live counter. Allowed: any string. */
  ENDING_TIMER_LABEL: 'Every second since our story lit up',

  /**
   * Sweet floating notes released inside sky lanterns whenever she taps/clicks the ending sky.
   * Allowed: array of short strings (keep each under ~42 characters so it floats gracefully).
   */
  ENDING_LANTERN_NOTES: [
    'Always choosing you, Mish.',
    'My favorite place is beside you.',
    'Your laugh resets my whole world.',
    'Every tomorrow looks brighter with you.',
    'Here is to every season we have left.',
    'Happy — my favorite word in any language.',
    'No blueprint could have planned something this good.',
    'Still falling for you, every single day.',
    'Babe, you are my quiet peace.',
    'The best chapters are still unwritten.',
  ],

  /** Title printed above the wax-sealed closing promise envelope. Allowed: any string. */
  ENDING_SEAL_TITLE: 'One last note, sealed for you',

  /** Salutation inside the opened final keepsake letter. Allowed: any string. */
  ENDING_FINAL_LETTER_SALUTATION: 'My Dearest Mishelle,',

  /** Body paragraphs inside the opened final keepsake letter. Allowed: array of strings. */
  ENDING_FINAL_LETTER_BODY: [
    'When the cube closed and the last page rested quiet, I did not want the story to just fade to black. Because what we have does not stop where a screen runs out of scroll.',
    'Thank you for being my calm on loud days, my favorite voice at midnight, and the kind of warmth that makes ordinary life feel worth remembering. If you ever forget how deeply you are cherished, come back here, tap the sky, and watch how brightly you light everything up.',
  ],

  /** Sign-off at the bottom of the final keepsake letter. Allowed: any string. */
  ENDING_FINAL_LETTER_SIGN: 'Forever & always yours, Patrick (RickDeazer)',

  /** Quiet copyright/dedication line at the very bottom footer. Allowed: any string. */
  ENDING_FOOTER_LINE: 'Crafted for Mishelle Bonareri · With all my love, RickDeazer',
};
