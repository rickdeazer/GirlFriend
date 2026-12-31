import {getAppEnv} from './appEnv.ts';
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
   * set `AUDIO_TRACK_URL` inside `/env.js`.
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
 * Replace any portrait URL with your personal photos of Mishelle whenever you wish.
 */
export const MEDIA = {
  heroPortrait: {
    id: 'hero-mishelle',
    url: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=960&q=85',
    nickname: 'Mishelle',
    caption: 'Mishelle',
    shapeClass: 'impossible-frame--mobius' as ImpossibleShapeClass,
    tint: '#2563EB',
  },

  cubeFaces: [
    {
      id: 'cube-front',
      url: CUSTOM_ASSETS.cube[0] ?? 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=900&q=85',
      nickname: 'Mishelle',
      caption: 'Mishelle',
      shapeClass: 'impossible-frame--mobius' as ImpossibleShapeClass,
      tint: '#2563EB',
    },
    {
      id: 'cube-right',
      url: CUSTOM_ASSETS.cube[1] ?? 'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=900&q=85',
      nickname: 'Mish',
      caption: 'Mish',
      shapeClass: 'impossible-frame--crescent' as ImpossibleShapeClass,
      tint: '#E11D48',
    },
    {
      id: 'cube-back',
      url: CUSTOM_ASSETS.cube[2] ?? 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=85',
      nickname: 'Babe',
      caption: 'Babe',
      shapeClass: 'impossible-frame--lotus' as ImpossibleShapeClass,
      tint: '#0D9488',
    },
    {
      id: 'cube-left',
      url: CUSTOM_ASSETS.cube[3] ?? 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&q=85',
      nickname: 'Bebe',
      caption: 'Bebe',
      shapeClass: 'impossible-frame--ribbon' as ImpossibleShapeClass,
      tint: '#6366F1',
    },
    {
      id: 'cube-top',
      url: CUSTOM_ASSETS.cube[4] ?? 'https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=900&q=85',
      nickname: 'Happy',
      caption: 'Happy',
      shapeClass: 'impossible-frame--orbital' as ImpossibleShapeClass,
      tint: '#0284C7',
    },
    {
      id: 'cube-bottom',
      url: CUSTOM_ASSETS.cube[5] ?? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=85',
      nickname: 'Always',
      caption: 'Yours',
      shapeClass: 'impossible-frame--mobius' as ImpossibleShapeClass,
      tint: '#E11D48',
    },
  ] satisfies MediaPhoto[],

  gallery: [
    {
      id: 'gal-1',
      url: CUSTOM_ASSETS.tunnel[0] ?? 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=800&q=85',
      nickname: 'Mish',
      caption: 'Mish',
      shapeClass: 'impossible-frame--crescent',
      tint: '#2563EB',
    },
    {
      id: 'gal-2',
      url: CUSTOM_ASSETS.tunnel[1] ?? 'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=800&q=85',
      nickname: 'Babe',
      caption: 'Babe',
      shapeClass: 'impossible-frame--lotus',
      tint: '#E11D48',
    },
    {
      id: 'gal-3',
      url: CUSTOM_ASSETS.tunnel[2] ?? 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=85',
      nickname: 'Bebe',
      caption: 'Bebe',
      shapeClass: 'impossible-frame--ribbon',
      tint: '#0D9488',
    },
    {
      id: 'gal-4',
      url: CUSTOM_ASSETS.tunnel[3] ?? 'https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=800&q=85',
      nickname: 'Happy',
      caption: 'Happy',
      shapeClass: 'impossible-frame--orbital',
      tint: '#6366F1',
    },
  ] satisfies MediaPhoto[],

  stories: [
    {
      indexLabel: 'I',
      nickname: 'Mishelle',
      title: 'The hour the quiet found a rhythm',
      body: 'Before anything had a name, you walked in with the easiest calm. Ordinary minutes around you began keeping cleaner time.',
      photo: {
        id: 'story-1',
        url: CUSTOM_ASSETS.stories[0] ?? 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=850&q=85',
        nickname: 'Mishelle',
        caption: 'Mishelle',
        shapeClass: 'impossible-frame--mobius',
        tint: '#2563EB',
      },
    },
    {
      indexLabel: 'II',
      nickname: 'Mish',
      title: 'Softened into syllables',
      body: 'Mishelle when the room listens. Mish mid-laugh. Babe and Bebe after dusk. Happy because that is simply what remains whenever you leave a room.',
      photo: {
        id: 'story-2',
        url: CUSTOM_ASSETS.stories[1] ?? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=850&q=85',
        nickname: 'Mish',
        caption: 'Mish',
        shapeClass: 'impossible-frame--lotus',
        tint: '#E11D48',
      },
    },
    {
      indexLabel: 'III',
      nickname: 'Happy',
      title: 'Tuned to Oh No',
      body: 'Every sway, curl of light, and pulse follows the exact contour of our song—staying with it note for note, pausing when it breathes.',
      photo: {
        id: 'story-3',
        url: CUSTOM_ASSETS.stories[2] ?? 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=850&q=85',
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
        'I call you <em>Mishelle</em> when morning clears the glass,',
        '<em>Mish</em> in the middle of a half-finished laugh.',
      ],
    },
    {
      lines: [
        'You lean closer as <em>Babe</em>, softer still as <em>Bebe</em>,',
        'turning small quiet hours into places I stay.',
      ],
    },
    {
      lines: [
        'Some songs ask for speakers; you just walk through the door',
        'and teach the bassline what it was reaching for.',
      ],
    },
    {
      lines: [
        'So the brightest orbit wears the name <em>Happy</em>—',
        'not for a season, just the way you move daily.',
      ],
    },
  ] satisfies PoemStanza[],

  gameNotes: [
    'Monday feels lighter around you.',
    'Mish — effortless pull.',
    'Babe, sunlight suits you.',
    'Bebe, every beat lands softer.',
    'Happy: my favorite word.',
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
