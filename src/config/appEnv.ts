export interface EndingSongItem {
  title: string;
  subtitle?: string;
  url: string;
}

export interface EndingVideoItem {
  title: string;
  subtitle?: string;
  url: string;
  featured?: boolean;
}

export interface AppEnvConfig {
  RECIPIENT_NAME: string;
  CORNER_LOGO: string;
  NICKNAMES: string[];
  PARTNER_NAME: string;
  PARTNER_HANDLE: string;
  INITIALS_MONOGRAM: string;
  CITY: string;

  PASSWORD_ENABLED: boolean;
  SECOND_NAME_PASSWORD: string | string[];
  PASSWORD_CASE_SENSITIVE: boolean;
  PASSWORD_PROMPT: string;
  PASSWORD_SUBTITLE: string;
  PASSWORD_BUTTON_TEXT: string;
  PASSWORD_ERROR_TEXT: string;
  PASSWORD_HINT: string;

  AUDIO_TRACK_URL: string;
  AUDIO_DEFAULT_VOLUME: number;

  LAUNCH_MODE: 'testing' | 'live';
  LAUNCH_TARGET_ISO: string;
  LAUNCH_COUNTDOWN_TITLE: string;
  LAUNCH_COUNTDOWN_FOOTER: string;
  LAUNCH_REVEAL_HEADLINE: string;
  LAUNCH_REVEAL_SUBTITLE: string;
  LAUNCH_REVEAL_YEAR: string;

  HERO_PORTRAIT_URL: string;

  CUBE_IMAGE_1_FRONT_URL: string;
  CUBE_IMAGE_2_RIGHT_URL: string;
  CUBE_IMAGE_3_BACK_URL: string;
  CUBE_IMAGE_4_LEFT_URL: string;
  CUBE_IMAGE_5_TOP_URL: string;
  CUBE_IMAGE_6_BOTTOM_URL: string;

  TUNNEL_IMAGE_0_URL: string;
  TUNNEL_IMAGE_1_URL: string;
  TUNNEL_IMAGE_2_URL: string;
  TUNNEL_IMAGE_3_URL: string;
  TUNNEL_IMAGE_4_URL: string;

  SANCTUARY_WALL_IMAGE_URL: string;

  STORY_IMAGE_1_URL: string;
  STORY_IMAGE_2_URL: string;
  STORY_IMAGE_3_URL: string;

  BOOK_ID_PORTRAIT_URL: string;
  BOOK_POLAROID_1_URL: string;
  BOOK_POLAROID_2_URL: string;
  BOOK_POLAROID_3_URL: string;
  BOOK_POLAROID_4_URL: string;

  BOOK_FRONT_COVER_URL: string;
  BOOK_BACK_COVER_URL: string;
  BOOK_SPINE_URL: string;
  BOOK_PAGE_1_PORTRAIT_URL: string;
  BOOK_PAGE_3_LEFT_URL: string;
  BOOK_PAGE_3_RIGHT_TOP_URL: string;
  BOOK_PAGE_3_RIGHT_BOTTOM_URL: string;
  BOOK_PAGE_4_RIGHT_URL: string;
  BOOK_LAST_PAGE_HEART_URL: string;

  BOOK_VIDEO_1_URL: string;
  BOOK_VIDEO_2_URL: string;
  AUDIO_PAGE_FLIP_URL: string;

  POEM_TITLE: string;
  POEM_EYEBROW: string;
  POEM_SIGNATURE: string;

  DOOR_NO_MESSAGES: string[];

  ENDING_EYEBROW: string;
  ENDING_HEADLINE_LEAD: string;
  ENDING_HEADLINE_ACCENT: string;
  ENDING_SUBTITLE: string;
  ENDING_BUTTON_TEXT: string;
  ENDING_SHOW_TIMER: boolean;
  ANNIVERSARY_DATE_ISO: string;
  ENDING_TIMER_LABEL: string;
  ENDING_LANTERN_NOTES: string[];
  ENDING_SEAL_TITLE: string;
  ENDING_FINAL_LETTER_SALUTATION: string;
  ENDING_FINAL_LETTER_BODY: string[];
  ENDING_FINAL_LETTER_SIGN: string;
  ENDING_SONGS: EndingSongItem[];
  ENDING_VIDEOS: EndingVideoItem[];
  ENDING_FOOTER_LINE: string;
}

declare global {
  interface Window {
    APP_ENV?: Partial<AppEnvConfig>;
  }
}

export const DEFAULT_APP_ENV: AppEnvConfig = {
  RECIPIENT_NAME: 'Mishelle',
  CORNER_LOGO: 'BONARERI',
  NICKNAMES: ['Mishelle', 'Mish', 'Babe', 'Bebe', 'Happy'],
  PARTNER_NAME: 'Patrick Ngotho',
  PARTNER_HANDLE: 'RickDeazer',
  INITIALS_MONOGRAM: 'R ♥ M',
  CITY: 'Naivasha, Kenya',

  PASSWORD_ENABLED: true,
  SECOND_NAME_PASSWORD: ['Bonareri'],
  PASSWORD_CASE_SENSITIVE: false,
  PASSWORD_PROMPT: 'Enter your second name',
  PASSWORD_SUBTITLE: 'A private world, sealed for you',
  PASSWORD_BUTTON_TEXT: 'Unlock',
  PASSWORD_ERROR_TEXT: 'Not quite the name on this seal — try again.',
  PASSWORD_HINT: 'The name shining quietly in the top corner of our world.',

  AUDIO_TRACK_URL: '/assets/audio/faouzia.m4a',
  AUDIO_DEFAULT_VOLUME: 0.78,

  LAUNCH_MODE: 'testing',
  LAUNCH_TARGET_ISO: '2027-01-01T00:00:00',
  LAUNCH_COUNTDOWN_TITLE: 'A gift from RickDeazer',
  LAUNCH_COUNTDOWN_FOOTER: 'Opens at midnight · 2027',
  LAUNCH_REVEAL_HEADLINE: 'Happy New Year',
  LAUNCH_REVEAL_SUBTITLE: 'A gift from RickDeazer',
  LAUNCH_REVEAL_YEAR: '2027',

  HERO_PORTRAIT_URL:
    'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=960&q=85',

  CUBE_IMAGE_1_FRONT_URL:
    'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=900&q=85',
  CUBE_IMAGE_2_RIGHT_URL:
    'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=900&q=85',
  CUBE_IMAGE_3_BACK_URL:
    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=85',
  CUBE_IMAGE_4_LEFT_URL:
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&q=85',
  CUBE_IMAGE_5_TOP_URL:
    'https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=900&q=85',
  CUBE_IMAGE_6_BOTTOM_URL:
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=85',

  TUNNEL_IMAGE_0_URL: '/src/assets/files/tunnel-image-0.jpg',
  TUNNEL_IMAGE_1_URL:
    'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=800&q=85',
  TUNNEL_IMAGE_2_URL:
    'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=800&q=85',
  TUNNEL_IMAGE_3_URL:
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=85',
  TUNNEL_IMAGE_4_URL:
    'https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=800&q=85',

  SANCTUARY_WALL_IMAGE_URL:
    'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=800&q=85',

  STORY_IMAGE_1_URL:
    'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=850&q=85',
  STORY_IMAGE_2_URL:
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=850&q=85',
  STORY_IMAGE_3_URL:
    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=850&q=85',

  BOOK_ID_PORTRAIT_URL:
    'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=700&q=85',
  BOOK_POLAROID_1_URL:
    'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=700&q=85',
  BOOK_POLAROID_2_URL:
    'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=700&q=85',
  BOOK_POLAROID_3_URL:
    'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=700&q=85',
  BOOK_POLAROID_4_URL:
    'https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=700&q=85',

  BOOK_FRONT_COVER_URL: '',
  BOOK_BACK_COVER_URL: '',
  BOOK_SPINE_URL: '',
  BOOK_PAGE_1_PORTRAIT_URL: '',
  BOOK_PAGE_3_LEFT_URL: '',
  BOOK_PAGE_3_RIGHT_TOP_URL: '',
  BOOK_PAGE_3_RIGHT_BOTTOM_URL: '',
  BOOK_PAGE_4_RIGHT_URL: '',
  BOOK_LAST_PAGE_HEART_URL: '',

  BOOK_VIDEO_1_URL: '',
  BOOK_VIDEO_2_URL: '',
  AUDIO_PAGE_FLIP_URL: '',

  POEM_TITLE: 'For You',
  POEM_EYEBROW: 'A Poem · After the Last Page',
  POEM_SIGNATURE: '— Yours, always',

  DOOR_NO_MESSAGES: [
    'Nice try… this door only opens with Rick.',
    'Still locked! It knows you belong beside Rick.',
    'The door shook its head — try saying Yes this time.',
    'Even the hinges are rooting for us, Mish.',
    'No sneaking around it… come walk with Rick.',
  ],

  ENDING_EYEBROW: 'The Final Chapter · MICK',
  ENDING_HEADLINE_LEAD: 'This is the end,',
  ENDING_HEADLINE_ACCENT: 'but not the end of our love.',
  ENDING_SUBTITLE:
    'I made every page, every song, and every item not with skill and precision, but with LOVE; the preface to everything waiting ahead of us.',
  ENDING_BUTTON_TEXT: 'MISH; CLICK AND SEE',
  ENDING_SHOW_TIMER: true,
  ANNIVERSARY_DATE_ISO: '2026-01-01T00:00:00',
  ENDING_TIMER_LABEL: 'Every second since our story lit up',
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
  ENDING_SEAL_TITLE: 'One last note, sealed for you',
  ENDING_FINAL_LETTER_SALUTATION: 'My Dearest Mishelle,',
  ENDING_FINAL_LETTER_BODY: [
    'When the cube closed and the last page rested quiet, I did not want the story to just fade to black. Because what we have does not stop where a screen runs out of scroll.',
    'Thank you for being my calm on loud days, my favorite voice at midnight, and the kind of warmth that makes ordinary life feel worth remembering. If you ever forget how deeply you are cherished, come back here, tap the sky, and watch how brightly you light everything up.',
  ],
  ENDING_FINAL_LETTER_SIGN: 'Forever & always yours, Patrick (RickDeazer)',
  ENDING_SONGS: [
    {
      title: 'Always Choosing You',
      subtitle: 'Written for you · Track I',
      url: '/assets/audio/Always Choosing You.mp3',
    },
    {
      title: 'Memories With You',
      subtitle: 'After the film · Track II',
      url: '/assets/audio/Memories With You.mp3',
    },
  ],
  ENDING_VIDEOS: [
    {
      title: 'Our Film',
      subtitle: 'The finale screening',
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
  ENDING_FOOTER_LINE: 'Crafted for Mishelle Bonareri · With all my love, RickDeazer',
};

export function getAppEnv(): AppEnvConfig {
  const userEnv = typeof window !== 'undefined' ? window.APP_ENV : undefined;
  if (!userEnv) return DEFAULT_APP_ENV;

  const merged: AppEnvConfig = {
    ...DEFAULT_APP_ENV,
    ...userEnv,
  };

  // Validate numeric/enum fields defensively
  if (merged.LAUNCH_MODE !== 'live' && merged.LAUNCH_MODE !== 'testing') {
    merged.LAUNCH_MODE = 'testing';
  }
  const vol = Number(merged.AUDIO_DEFAULT_VOLUME);
  merged.AUDIO_DEFAULT_VOLUME = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.78;
  if (!Array.isArray(merged.NICKNAMES) || merged.NICKNAMES.length === 0) {
    merged.NICKNAMES = DEFAULT_APP_ENV.NICKNAMES;
  }
  if (!Array.isArray(merged.ENDING_LANTERN_NOTES) || merged.ENDING_LANTERN_NOTES.length === 0) {
    merged.ENDING_LANTERN_NOTES = DEFAULT_APP_ENV.ENDING_LANTERN_NOTES;
  }
  if (!Array.isArray(merged.ENDING_FINAL_LETTER_BODY) || merged.ENDING_FINAL_LETTER_BODY.length === 0) {
    merged.ENDING_FINAL_LETTER_BODY = DEFAULT_APP_ENV.ENDING_FINAL_LETTER_BODY;
  }
  if (!Array.isArray(merged.DOOR_NO_MESSAGES) || merged.DOOR_NO_MESSAGES.length === 0) {
    merged.DOOR_NO_MESSAGES = DEFAULT_APP_ENV.DOOR_NO_MESSAGES;
  } else {
    const cleaned = merged.DOOR_NO_MESSAGES.map((m) => String(m ?? '').trim()).filter(Boolean);
    merged.DOOR_NO_MESSAGES = cleaned.length > 0 ? cleaned : DEFAULT_APP_ENV.DOOR_NO_MESSAGES;
  }
  if (!Array.isArray(merged.ENDING_SONGS) || merged.ENDING_SONGS.length === 0) {
    merged.ENDING_SONGS = DEFAULT_APP_ENV.ENDING_SONGS;
  } else {
    const cleanedSongs = merged.ENDING_SONGS.filter(
      (item): item is EndingSongItem =>
        Boolean(item && String(item.url || '').trim() && String(item.title || '').trim()),
    ).map((item) => ({
      title: String(item.title).trim(),
      subtitle: item.subtitle ? String(item.subtitle).trim() : undefined,
      url: String(item.url).trim(),
    }));
    merged.ENDING_SONGS = cleanedSongs.length > 0 ? cleanedSongs : DEFAULT_APP_ENV.ENDING_SONGS;
  }
  if (!Array.isArray(merged.ENDING_VIDEOS) || merged.ENDING_VIDEOS.length === 0) {
    merged.ENDING_VIDEOS = DEFAULT_APP_ENV.ENDING_VIDEOS;
  } else {
    const cleanedVideos = merged.ENDING_VIDEOS.filter(
      (item): item is EndingVideoItem =>
        Boolean(item && String(item.url || '').trim() && String(item.title || '').trim()),
    ).map((item) => ({
      title: String(item.title).trim(),
      subtitle: item.subtitle ? String(item.subtitle).trim() : undefined,
      url: String(item.url).trim(),
      featured: Boolean(item.featured),
    }));
    merged.ENDING_VIDEOS = cleanedVideos.length > 0 ? cleanedVideos : DEFAULT_APP_ENV.ENDING_VIDEOS;
  }
  return merged;
}

export function getAcceptedPasswords(env: AppEnvConfig = getAppEnv()): string[] {
  const raw = env.SECOND_NAME_PASSWORD;
  const list = Array.isArray(raw) ? raw : [raw];
  return list
    .map((v) => String(v || '').trim())
    .filter(Boolean);
}

export function verifyPasswordAttempt(input: string, env: AppEnvConfig = getAppEnv()): boolean {
  const candidate = input.trim();
  if (!candidate) return false;
  const accepted = getAcceptedPasswords(env);
  if (accepted.length === 0) return true;
  if (env.PASSWORD_CASE_SENSITIVE) {
    return accepted.some((pw) => pw === candidate);
  }
  const lower = candidate.toLowerCase();
  return accepted.some((pw) => pw.toLowerCase() === lower);
}
