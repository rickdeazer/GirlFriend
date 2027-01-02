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
  NICKNAMES: ['Mishelle', 'Mish', 'Babe', 'Bebe', 'Happy💖'],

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
  PASSWORD_CASE_SENSITIVE: true,

  /** Heading shown above the engraved letter slots. Allowed: any string. */
  PASSWORD_PROMPT: 'Enter your second name',

  /** Soft line displayed under her name above the seal. Allowed: any string. */
  PASSWORD_SUBTITLE: 'Protected by Rick',

  /** Button label to submit / unlock. Allowed: short string. */
  PASSWORD_BUTTON_TEXT: 'Unlock',

  /** Message shown gently if the entered name doesn't match. Allowed: any string. */
  PASSWORD_ERROR_TEXT: 'Am Rick, I wont let you pass till you get the pass right.',

  /**
   * Optional clue shown below the lock when she clicks "Need a hint?" (or leave '').
   * Allowed: any string or '' to hide the hint button entirely.
   */
  PASSWORD_HINT: 'Reli😃 is a powerful hint',

  // --------------------------------------------------------------------------
  // 3. AUDIO / SOUNDTRACK
  // --------------------------------------------------------------------------
  /**
   * Path or URL to the background song.
   * Allowed: root-relative path like '/assets/audio/Rema - Oh No.mp3', full https URL,
   *          or '' to auto-detect `/src/assets/audio/background-song.*`
   */
  AUDIO_TRACK_URL: '/assets/audio/faouzia.m4a',

  /**
   * Starting volume level.
   * Allowed: number from 0.0 (muted) to 1.0 (full volume). Recommended: 0.7 - 0.85
   */
  AUDIO_DEFAULT_VOLUME: 7.5,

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
  LAUNCH_TARGET_ISO: '2027-01-02T21:40:00',

  LAUNCH_COUNTDOWN_TITLE: 'A gift from RickDeazer',
  LAUNCH_COUNTDOWN_FOOTER: 'Opens today at 09:40 · 2027',
  LAUNCH_REVEAL_HEADLINE: 'Happy New Year',
  LAUNCH_REVEAL_SUBTITLE: 'A gift from RickDeazer',
  LAUNCH_REVEAL_YEAR: '2027',

  // --------------------------------------------------------------------------
  // 5. ALL IMAGES, VIDEOS & MEDIA PATHS
  // --------------------------------------------------------------------------
  //  WHERE TO PUT YOUR OWN LOCAL FILES:
  //   • Option A (Recommended for env.js — no rebuild needed!):
  //     Put your files inside `/public/assets/` (for example:
  //     `/public/assets/images/mishelle-1.jpg` or `/public/assets/videos/clip1.mp4`)
  //     and reference them here as `'/assets/images/mishelle-1.jpg'`.
  //   • Option B (Auto-detected local bundle):
  //     Leave the variable `''` and drop files into `/src/assets/<folder>/`:
  //       - /src/assets/cube/     (cube-1-front .. cube-6-bottom)
  //       - /src/assets/tunnel/   (tunnel-1 .. tunnel-4)
  //       - /src/assets/stories/  (story-1 .. story-3)
  //       - /src/assets/book/     (book-front-cover, book-video-1.mp4, etc.)
  //       - /src/assets/audio/    (background-song.mp3, page-flip.mp3)
  //   • Option C: Paste any full https:// image or video URL directly below!
  // --------------------------------------------------------------------------

  /** Main hero portrait URL or '/assets/...' path. */
  HERO_PORTRAIT_URL:
    '/src/assets/files/hero-portrait.jpeg',

  /** 6 photos on the spinning 3D Cube faces. */
  CUBE_IMAGE_1_FRONT_URL:
    '/src/assets/files/cube-image-1-front.jpeg',
  CUBE_IMAGE_2_RIGHT_URL:
    '/src/assets/files/cube-image-2-right.jpeg',
  CUBE_IMAGE_3_BACK_URL:
    '/src/assets/files/cube-image-3-back.jpg',
  CUBE_IMAGE_4_LEFT_URL:
    '/src/assets/files/cube-image-4-left.jpg',
  CUBE_IMAGE_5_TOP_URL:
    '/src/assets/files/cube-image-5-top.jpg',
  CUBE_IMAGE_6_BOTTOM_URL:
    '/src/assets/files/cube-image-6-bottom.jpg',

  /** 5 gallery portraits floating inside the 3D tunnel. */
  TUNNEL_IMAGE_0_URL:
    '/src/assets/files/tunnel-image-0.jpg',
  TUNNEL_IMAGE_1_URL:
    '/src/assets/files/tunnel-image-1.jpg',
  TUNNEL_IMAGE_2_URL:
    '/src/assets/files/tunnel-image-2.jpg',
  TUNNEL_IMAGE_3_URL:
    '/src/assets/files/tunnel-image-3.jpg',
  TUNNEL_IMAGE_4_URL:
    '/src/assets/files/tunnel-image-4.jpg',

  /** Monumental curved sanctuary portrait wall rising behind the 3D book across the ripples. */
  SANCTUARY_WALL_IMAGE_URL:
    '/src/assets/files/sanctuary-wall-image.jpg?v=2',

  /** 3 editorial portrait photos inside the opening LOVE section. */
  STORY_IMAGE_1_URL:
    '/src/assets/files/story-image-1.jpg',
  STORY_IMAGE_2_URL:
    '/src/assets/files/story-image-2.jpg',
  STORY_IMAGE_3_URL:
    '/src/assets/files/story-image-3.jpg',

  /** 3D Book ID photo & 4 polaroids inside the book pages. */
  BOOK_ID_PORTRAIT_URL:
    '/src/assets/files/book-id-portrait.jpg',
  BOOK_POLAROID_1_URL:
    '/src/assets/files/book-polaroid-1.jpg',
  BOOK_POLAROID_2_URL:
    '/src/assets/files/book-polaroid-2.jpg',
  BOOK_POLAROID_3_URL:
    '/src/assets/files/book-polaroid-3.jpg',
  BOOK_POLAROID_4_URL:
    '/src/assets/files/book-polaroid-4.jpg',

  /** Optional 3D Book artwork overrides (leave '' to use built-in artwork or /src/assets/book/ files). */
  BOOK_FRONT_COVER_URL: '',
  BOOK_BACK_COVER_URL: '',
  BOOK_SPINE_URL: '',
  BOOK_PAGE_1_PORTRAIT_URL: '',
  BOOK_PAGE_3_LEFT_URL: '',
  BOOK_PAGE_3_RIGHT_TOP_URL: '',
  BOOK_PAGE_3_RIGHT_BOTTOM_URL: '',
  BOOK_PAGE_4_RIGHT_URL: '',
  BOOK_LAST_PAGE_HEART_URL: '',

  /** Direct video URL or '/assets/...' path (no leading dot) for Book Video 1. Allowed: URL string or ''. */
  BOOK_VIDEO_1_URL: '/src/assets/files/book-video-1.mp4',

  /** Direct video URL or '/assets/...' path (no leading dot) for Book Video 2. Allowed: URL string or ''. */
  BOOK_VIDEO_2_URL: '/src/assets/files/book-video-2.mp4',

  /** Optional custom page-flip sound URL or '/assets/...' path. Leave '' for built-in sound. */
  AUDIO_PAGE_FLIP_URL: '',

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
  // 6B. TUNNEL DOOR "NO" MESSAGES ("Proceed with Rick?")
  // --------------------------------------------------------------------------
  /**
   * Messages cycled through one by one each time she clicks "No" on the door.
   * Allowed: array of strings (add or remove as many as you like).
   */
  DOOR_NO_MESSAGES: [
    'Nyenye ni wewe 😂.',
    'Aye ne pupu 😁.',
    'Nyenye aki surely.. 😟',
    'Aki gakii!!😂 Mnyenyi wewe!',
    'Shinda apo... YES it now nahh,,💝.',
  ],

  // --------------------------------------------------------------------------
  // 7. GRAND FINALE / ENDING SECTION (Appears right after the Poem)
  // --------------------------------------------------------------------------
  /** Quiet tracked label above the bold finale message. Allowed: any string. */
  ENDING_EYEBROW: 'Mish n Rick · MICK',

  /** First half of the bold ending headline (crisp ivory). Allowed: any string. */
  ENDING_HEADLINE_LEAD: 'This is the end,',

  /** Second half of the bold ending headline (italic crimson-gold accent). Allowed: any string. */
  ENDING_HEADLINE_ACCENT: 'but not the end of our love.',

  /** Short emotional line beneath the bold headline. Allowed: any string. */
  ENDING_SUBTITLE:
    'Built by hand and heart—every page, every song, every detail—to show you my devotion. This is only the prologue.',

  /** Primary button that releases a choreographed shower of lanterns & constellation heart. */
  ENDING_BUTTON_TEXT: 'MISH; CLICK AND SEE',

  /**
   * Show the live elapsed counter beneath the sky canvas.
   * Allowed: true | false
   */
  ENDING_SHOW_TIMER: true,

  /**
   * Start date for the live "Time we've kept" counter.
   * Allowed: ISO 8601 date string (e.g. '2026-01-01T00:00:00' or '2025-05-14T18:30:00').
   */
  ANNIVERSARY_DATE_ISO: '2026-10-01T00:00:00',

  /** Caption above the live counter. Allowed: any string. */
  ENDING_TIMER_LABEL: 'We"ve dated since 26/10/01 for:',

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
  ENDING_SEAL_TITLE: 'MY lAST MESSAGE',

  /** Salutation inside the opened final keepsake letter. Allowed: any string. */
  ENDING_FINAL_LETTER_SALUTATION: 'My Dearest Mishelle,',

  /** Body paragraphs inside the opened final keepsake letter. Allowed: array of strings. */
  ENDING_FINAL_LETTER_BODY: [
    'So many things happened in 2026, that I"d rather not mention. I hereby acknowledge the bad I might have done, the moments I might have angered you, and few times I failed to deliver my promises.',
    'I want more happy days together, I want us even more closer, we prepare more meals together, n unipashie maji ya ndimu n tupike puncakes, n also do all crazy things together my love. Here"s to more success in our relationship my love. Najua you also did me some wrongs and I want you to know that nshaa kusamehea pia coz I know it will never happen again.','A promise of true love. With you till infinity.',
  ],

  /** Sign-off at the bottom of the fFinal keepsake letter. Allowed: any string. */
  ENDING_FINAL_LETTER_SIGN: 'Lovely Rick.',

  /** Sequential songs unlocked one by one at the complete end (rewind-only slider). */
  ENDING_SONGS: [
    {
      title: 'Always Choosing You',
      subtitle: 'For Mishelle · Track I',
      url: '/assets/audio/Always Choosing You.mp3',
    },
    {
      title: 'Memories With You',
      subtitle: 'After Track I · Track II',
      url: '/assets/audio/Memories With You.mp3',
    },
  ],

  /** All videos streamable in the ambient finale screening room (first featured video autoplays unmuted). */
  ENDING_VIDEOS: [
    {
      title: 'Our Film',
      subtitle: 'Ambient finale screening',
      url: '/assets/audio/video.mp4',
      featured: true,
    },
    {
      title: 'A Dedication to Dearest Rick',
      subtitle: 'From the love diary · Reel II',
      url: '/src/assets/files/book-video-1.mp4',
    },
    {
      title: 'Your Waist Is Lethal',
      subtitle: 'From the love diary · Reel III',
      url: '/src/assets/files/book-video-2.mp4',
    },
  ],

  /** Legacy plain footer text (currently superseded by the rotating 3D cuboid footer). */
  ENDING_FOOTER_LINE: 'Crafted for Mishelle Bonareri · With all my love, RickDeazer',
};
