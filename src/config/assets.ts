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

export const CUSTOM_ASSETS = {
  book: {
    frontCover: resolveAssetUrl('book', 'book-front-cover'),
    backCover: resolveAssetUrl('book', 'book-back-cover'),
    spine: resolveAssetUrl('book', 'book-spine'),
    page1Portrait: resolveAssetUrl('book', 'book-page-1-portrait'),
    page3Left: resolveAssetUrl('book', 'book-page-3-left'),
    page3RightTop: resolveAssetUrl('book', 'book-page-3-right-top'),
    page3RightBottom: resolveAssetUrl('book', 'book-page-3-right-bottom'),
    page4Right: resolveAssetUrl('book', 'book-page-4-right'),
    lastPageHeart: resolveAssetUrl('book', 'book-last-page-heart'),
    /** Drop `book-video-1.mp4` into `/src/assets/book/` OR set `BOOK_VIDEO_1_URL` in `/env.js` */
    video1: appEnv.BOOK_VIDEO_1_URL.trim() || resolveAssetUrl('book', 'book-video-1'),
    /** Drop `book-video-2.mp4` into `/src/assets/book/` OR set `BOOK_VIDEO_2_URL` in `/env.js` */
    video2: appEnv.BOOK_VIDEO_2_URL.trim() || resolveAssetUrl('book', 'book-video-2'),
  },
  cube: [
    resolveAssetUrl('cube', 'cube-1-front'),
    resolveAssetUrl('cube', 'cube-2-right'),
    resolveAssetUrl('cube', 'cube-3-back'),
    resolveAssetUrl('cube', 'cube-4-left'),
    resolveAssetUrl('cube', 'cube-5-top'),
    resolveAssetUrl('cube', 'cube-6-bottom'),
  ],
  tunnel: [
    resolveAssetUrl('tunnel', 'tunnel-1'),
    resolveAssetUrl('tunnel', 'tunnel-2'),
    resolveAssetUrl('tunnel', 'tunnel-3'),
    resolveAssetUrl('tunnel', 'tunnel-4'),
  ],
  stories: [
    resolveAssetUrl('stories', 'story-1'),
    resolveAssetUrl('stories', 'story-2'),
    resolveAssetUrl('stories', 'story-3'),
  ],
  audio: {
    backgroundSong: resolveAssetUrl('audio', 'background-song'),
    pageFlip: resolveAssetUrl('audio', 'page-flip'),
  },
} as const;
