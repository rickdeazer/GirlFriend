import {DEFAULT_APP_ENV, getAppEnv} from './appEnv.ts';
import {CUSTOM_ASSETS} from './assets.ts';

export type ImpossibleShapeClass =
  | 'impossible-frame--mobius'
  | 'impossible-frame--crescent'
  | 'impossible-frame--lotus'
  | 'impossible-frame--ribbon'
  | 'impossible-frame--orbital';

export interface MediaPhoto {
  id: string;
  url: string;
  nickname: string;
  caption: string;
  shapeClass: ImpossibleShapeClass;
  tint: string;
}

export interface StoryChapter {
  indexLabel: string;
  nickname: string;
  title: string;
  body: string;
  photo: MediaPhoto;
}

export interface PoemStanza {
  lines: string[];
}

const appEnv = getAppEnv();

export const NICKNAMES = appEnv.NICKNAMES;

export const AUDIO_CONFIG = {
  /**
   * Drop `background-song.mp3` into `/src/assets/audio/`, or
   * set `AUDIO_TRACK_URL` inside `/public/env.js`.
   */
  trackUrl:
    appEnv.AUDIO_TRACK_URL.trim() ||
    CUSTOM_ASSETS.audio.backgroundSong ||
    '/assets/audio/Rema - Oh No.mp3',
  fallbackUrls: [
    ...(appEnv.AUDIO_TRACK_URL.trim() ? [appEnv.AUDIO_TRACK_URL.trim()] : []),
    ...(CUSTOM_ASSETS.audio.backgroundSong ? [CUSTOM_ASSETS.audio.backgroundSong] : []),
    '/assets/audio/Rema - Oh No.mp3',
    '/assets/Rema - Oh No.mp3',
  ],
  defaultVolume: appEnv.AUDIO_DEFAULT_VOLUME,
};

/**
 * All image URLs are configured inside `/public/env.js` (or dropped into `/src/assets/<folder>/`).
 */
export const MEDIA = {
  heroPortrait: {
    id: 'hero-mishelle',
    url: appEnv.HERO_PORTRAIT_URL.trim() || DEFAULT_APP_ENV.HERO_PORTRAIT_URL,
    nickname: 'Mishelle',
    caption: 'Mishelle',
    shapeClass: 'impossible-frame--mobius' as ImpossibleShapeClass,
    tint: '#2563EB',
  },

  cubeFaces: [
    {
      id: 'cube-front',
      url: CUSTOM_ASSETS.cube[0] ?? DEFAULT_APP_ENV.CUBE_IMAGE_1_FRONT_URL,
      nickname: 'Mishelle',
      caption: 'Mishelle',
      shapeClass: 'impossible-frame--mobius' as ImpossibleShapeClass,
      tint: '#2563EB',
    },
    {
      id: 'cube-right',
      url: CUSTOM_ASSETS.cube[1] ?? DEFAULT_APP_ENV.CUBE_IMAGE_2_RIGHT_URL,
      nickname: 'Mish',
      caption: 'Mish',
      shapeClass: 'impossible-frame--crescent' as ImpossibleShapeClass,
      tint: '#E11D48',
    },
    {
      id: 'cube-back',
      url: CUSTOM_ASSETS.cube[2] ?? DEFAULT_APP_ENV.CUBE_IMAGE_3_BACK_URL,
      nickname: 'Babe',
      caption: 'Babe',
      shapeClass: 'impossible-frame--lotus' as ImpossibleShapeClass,
      tint: '#0D9488',
    },
    {
      id: 'cube-left',
      url: CUSTOM_ASSETS.cube[3] ?? DEFAULT_APP_ENV.CUBE_IMAGE_4_LEFT_URL,
      nickname: 'Bebe',
      caption: 'Bebe',
      shapeClass: 'impossible-frame--ribbon' as ImpossibleShapeClass,
      tint: '#6366F1',
    },
    {
      id: 'cube-top',
      url: CUSTOM_ASSETS.cube[4] ?? DEFAULT_APP_ENV.CUBE_IMAGE_5_TOP_URL,
      nickname: 'Happy',
      caption: 'Happy',
      shapeClass: 'impossible-frame--orbital' as ImpossibleShapeClass,
      tint: '#0284C7',
    },
    {
      id: 'cube-bottom',
      url: CUSTOM_ASSETS.cube[5] ?? DEFAULT_APP_ENV.CUBE_IMAGE_6_BOTTOM_URL,
      nickname: 'Always',
      caption: 'Yours',
      shapeClass: 'impossible-frame--mobius' as ImpossibleShapeClass,
      tint: '#E11D48',
    },
  ] satisfies MediaPhoto[],

  gallery: [
    {
      id: 'gal-1',
      url: CUSTOM_ASSETS.tunnel[0] ?? DEFAULT_APP_ENV.TUNNEL_IMAGE_1_URL,
      nickname: 'Mish',
      caption: 'Mish',
      shapeClass: 'impossible-frame--crescent',
      tint: '#2563EB',
    },
    {
      id: 'gal-2',
      url: CUSTOM_ASSETS.tunnel[1] ?? DEFAULT_APP_ENV.TUNNEL_IMAGE_2_URL,
      nickname: 'Babe',
      caption: 'Babe',
      shapeClass: 'impossible-frame--lotus',
      tint: '#E11D48',
    },
    {
      id: 'gal-3',
      url: CUSTOM_ASSETS.tunnel[2] ?? DEFAULT_APP_ENV.TUNNEL_IMAGE_3_URL,
      nickname: 'Bebe',
      caption: 'Bebe',
      shapeClass: 'impossible-frame--ribbon',
      tint: '#0D9488',
    },
    {
      id: 'gal-4',
      url: CUSTOM_ASSETS.tunnel[3] ?? DEFAULT_APP_ENV.TUNNEL_IMAGE_4_URL,
      nickname: 'Happy',
      caption: 'Happy',
      shapeClass: 'impossible-frame--orbital',
      tint: '#6366F1',
    },
    {
      id: 'gal-0',
      url: CUSTOM_ASSETS.tunnel[4] ?? DEFAULT_APP_ENV.TUNNEL_IMAGE_0_URL,
      nickname: 'Mishelle',
      caption: 'Mishelle',
      shapeClass: 'impossible-frame--mobius',
      tint: '#E11D48',
    },
  ] satisfies MediaPhoto[],

  stories: [
    {
      indexLabel: 'I',
      nickname: 'Mishelle',
      title: 'Dear wambebis',
      body: 'I wanted to express my love for you in a unique way, dino know what really would make you feel this I want you to feel 😢😃.',
      photo: {
        id: 'story-1',
        url: CUSTOM_ASSETS.stories[0] ?? DEFAULT_APP_ENV.STORY_IMAGE_1_URL,
        nickname: 'Mishelle',
        caption: 'Mishelle',
        shapeClass: 'impossible-frame--mobius',
        tint: '#2563EB',
      },
    },
    {
      indexLabel: 'II',
      nickname: 'Mish',
      title: 'Memories',
      body: 'Nevertheless, I remember you sain to me that "wen it comes to anything regarding food,,, should always count you in" got me thinking..💭. But to be sincere, you don even eat alot. Nkashindwa ningedoo.. 🤔',
      photo: {
        id: 'story-2',
        url: CUSTOM_ASSETS.stories[1] ?? DEFAULT_APP_ENV.STORY_IMAGE_2_URL,
        nickname: 'Mish',
        caption: 'Mish',
        shapeClass: 'impossible-frame--lotus',
        tint: '#E11D48',
      },
    },
    {
      indexLabel: 'III',
      nickname: 'Happy',
      title: 'Decision',
      body: 'I settled at making you this artistic piece to demonstrate my forever⏱️ kind of love for you.💖 I wanted to make every part of this make our love feel empirical. Someething you can feel, touch and see. Thats Genius🦾 hahaa!!',
      photo: {
        id: 'story-3',
        url: CUSTOM_ASSETS.stories[2] ?? DEFAULT_APP_ENV.STORY_IMAGE_3_URL,
        nickname: 'Happy',
        caption: 'Happy',
        shapeClass: 'impossible-frame--orbital',
        tint: '#0D9488',
      },
    },
  ] satisfies StoryChapter[],

  poem: [
    {
      lines: [
        'We so bird together, When we make haste, before its 10:00',
        'When we SNAKE in, alafu tushikwe?',
        'When we eat fast, ndo tuombe, tulale 😂'
      ],
    },
    {
      lines: [
        'Then we make darkness, n jump in',
        'Then we make them touch, n interlock',
        'Then we make us turn, n face, n SSIK'
      ],
    },
    {
      lines: [
        'Sometimes we just, sleep, dream, mansions. ',
        'Sometimes we just, wake, early, study.',
        'Other times we can, wake, bread, black-current'
      ],
    },
    {
      lines: [
        'We will, [out in], [Hall5 mansion]',
        'We will, make, it, in, FILE',
        'We will, go, n, MARY'
      ],
    },
  ] satisfies PoemStanza[],

gameNotes: [
  'Mondays are actually good when you’re around.',
  'Mish — I just like being near you.',
  'Babe, you look really good in the sun.',
  'Bebe, everything feels calmer with you.',
  'Happy is my favorite name for you.',
],
};

export function attachImageFallback(img: HTMLImageElement, nickname: string): void {
  img.referrerPolicy = 'no-referrer';
  img.addEventListener(
    'error',
    () => {
      const parent = img.parentElement;
      if (!parent || parent.querySelector('.impossible-frame-fallback')) return;
      img.style.display = 'none';
      const fallback = document.createElement('div');
      fallback.className = 'impossible-frame-fallback';
      const span = document.createElement('span');
      span.textContent = nickname;
      fallback.appendChild(span);
      parent.appendChild(fallback);
    },
    {once: true},
  );
}
