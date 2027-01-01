/**
 * Drop-in local asset auto-loader (zero 404 errors when optional files are absent).
 *
 * Just drop a file with any matching name into `/src/assets/<folder>/` using
 * .jpg, .jpeg, .png, .webp, .avif, .mp3, .wav, or .ogg — the app detects and uses
 * it automatically, falling back to the built-in artwork if the file isn't there.
 */

import {getAppEnv} from './appEnv.ts';

const discoveredAssets = import.meta.glob<string>(
  '/src/assets/**/*.{jpg,jpeg,png,webp,avif,mp3,wav,ogg,mp4,webm,mov}',
  {eager: true, query: '?url', import: 'default'},
);

const assetByKey = new Map<string, string>();
for (const [fullPath, url] of Object.entries(discoveredAssets)) {
  const normalized = fullPath.toLowerCase();
  const match = normalized.match(/^\/src\/assets\/([^/]+)\/(.+)\.[^.]+$/);
  if (match) {
    assetByKey.set(`${match[1]}/${match[2]}`, url);
  }
}

export function resolveAssetUrl(folder: string, baseName: string): string | null {
  return assetByKey.get(`${folder.toLowerCase()}/${baseName.toLowerCase()}`) ?? null;
}

const appEnv = getAppEnv();
const envOrLocal = (envVal: string, folder: string, baseName: string): string | null =>
  envVal.trim() || resolveAssetUrl(folder, baseName);

export const CUSTOM_ASSETS = {
  book: {
    frontCover: envOrLocal(appEnv.BOOK_FRONT_COVER_URL, 'book', 'book-front-cover'),
    backCover: envOrLocal(appEnv.BOOK_BACK_COVER_URL, 'book', 'book-back-cover'),
    spine: envOrLocal(appEnv.BOOK_SPINE_URL, 'book', 'book-spine'),
    page1Portrait: envOrLocal(appEnv.BOOK_PAGE_1_PORTRAIT_URL, 'book', 'book-page-1-portrait'),
    page3Left: envOrLocal(appEnv.BOOK_PAGE_3_LEFT_URL, 'book', 'book-page-3-left'),
    page3RightTop: envOrLocal(appEnv.BOOK_PAGE_3_RIGHT_TOP_URL, 'book', 'book-page-3-right-top'),
    page3RightBottom: envOrLocal(
      appEnv.BOOK_PAGE_3_RIGHT_BOTTOM_URL,
      'book',
      'book-page-3-right-bottom',
    ),
    page4Right: envOrLocal(appEnv.BOOK_PAGE_4_RIGHT_URL, 'book', 'book-page-4-right'),
    lastPageHeart: envOrLocal(appEnv.BOOK_LAST_PAGE_HEART_URL, 'book', 'book-last-page-heart'),
    /** Drop `book-video-1.mp4` into `/src/assets/book/` OR set `BOOK_VIDEO_1_URL` in `/env.js` */
    video1: envOrLocal(appEnv.BOOK_VIDEO_1_URL, 'book', 'book-video-1'),
    /** Drop `book-video-2.mp4` into `/src/assets/book/` OR set `BOOK_VIDEO_2_URL` in `/env.js` */
    video2: envOrLocal(appEnv.BOOK_VIDEO_2_URL, 'book', 'book-video-2'),
  },
  cube: [
    envOrLocal(appEnv.CUBE_IMAGE_1_FRONT_URL, 'cube', 'cube-1-front'),
    envOrLocal(appEnv.CUBE_IMAGE_2_RIGHT_URL, 'cube', 'cube-2-right'),
    envOrLocal(appEnv.CUBE_IMAGE_3_BACK_URL, 'cube', 'cube-3-back'),
    envOrLocal(appEnv.CUBE_IMAGE_4_LEFT_URL, 'cube', 'cube-4-left'),
    envOrLocal(appEnv.CUBE_IMAGE_5_TOP_URL, 'cube', 'cube-5-top'),
    envOrLocal(appEnv.CUBE_IMAGE_6_BOTTOM_URL, 'cube', 'cube-6-bottom'),
  ],
  tunnel: [
    envOrLocal(appEnv.TUNNEL_IMAGE_1_URL, 'tunnel', 'tunnel-1'),
    envOrLocal(appEnv.TUNNEL_IMAGE_2_URL, 'tunnel', 'tunnel-2'),
    envOrLocal(appEnv.TUNNEL_IMAGE_3_URL, 'tunnel', 'tunnel-3'),
    envOrLocal(appEnv.TUNNEL_IMAGE_4_URL, 'tunnel', 'tunnel-4'),
    envOrLocal(appEnv.TUNNEL_IMAGE_0_URL, 'tunnel', 'tunnel-0'),
  ],
  stories: [
    envOrLocal(appEnv.STORY_IMAGE_1_URL, 'stories', 'story-1'),
    envOrLocal(appEnv.STORY_IMAGE_2_URL, 'stories', 'story-2'),
    envOrLocal(appEnv.STORY_IMAGE_3_URL, 'stories', 'story-3'),
  ],
  audio: {
    backgroundSong: envOrLocal(appEnv.AUDIO_TRACK_URL, 'audio', 'background-song'),
    pageFlip: envOrLocal(appEnv.AUDIO_PAGE_FLIP_URL, 'audio', 'page-flip'),
  },
} as const;
