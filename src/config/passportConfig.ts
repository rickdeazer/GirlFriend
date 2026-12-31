import {DEFAULT_APP_ENV, getAppEnv} from './appEnv.ts';

/**
 * Single source of truth for the interactive 3D Love Passport.
 * Edit any name, portrait URL, monthly stamp, photo caption, vow, or letter here.
 * Image URLs are read from `/public/env.js` first.
 */

const appEnv = getAppEnv();

export interface PassportMonthStamp {
  month: string; // 'JAN'..'DEC'
  active: boolean;
  stampLabel: string;
  subLabel: string;
  color: string;
  shape: 'circle' | 'oval' | 'rect';
  tiltDeg: number;
  highlightTitle: string;
  highlightDetail: string;
}

export interface PassportStatItem {
  value: number;
  suffix?: string;
  displayText?: string;
  label: string;
  note: string;
}

export interface PassportPolaroid {
  url: string;
  caption: string;
  date: string;
  tiltDeg: number;
  tapeTone: 'gold' | 'rose';
}

export interface PassportReason {
  tag: string;
  text: string;
}

export interface PassportBookData {
  ownerName: string;
  partnerName: string;
  partnerHandle: string;
  nicknames: string;
  role: string;
  bookTitle: string;
  coverTopMeta: string;
  coverSubtitle: string;
  monogram: string;
  spineTitle: string;
  editionLine: string;
  year: string;
  city: string;
  issuedDate: string;
  passportNo: string;
  mrzLine1: string;
  mrzLine2: string;
  idPortraitUrl: string;
  dedicationQuote: string;
  dedicationSign: string;
  months: PassportMonthStamp[];
  crimsonTitle: string;
  crimsonSubtitle: string;
  crimsonStats: PassportStatItem[];
  creamStat: {
    value: number;
    suffix: string;
    label: string;
    note: string;
  };
  rhythmBars: Array<{label: string; value: number; color: string}>;
  polaroids: PassportPolaroid[];
  memoryHeading: string;
  memoryBody: string;
  memoryQuote: string;
  reasons: PassportReason[];
  vows: string[];
  letterSalutation: string;
  letterBody: string;
  letterSign: string;
  colophonTop: string;
  colophonBottom: string;
  backMotto: string;
}

export const PASSPORT_DATA: PassportBookData = {
  ownerName: appEnv.RECIPIENT_NAME,
  partnerName: appEnv.PARTNER_NAME,
  partnerHandle: appEnv.PARTNER_HANDLE,
  nicknames: appEnv.NICKNAMES.slice(1).join(' · ') || appEnv.NICKNAMES.join(' · '),
  role: 'My Heart & Peace',
  bookTitle: 'LOVE PASSPORT',
  coverTopMeta: 'NAIVASHA • KENYA • ARCHIVE',
  coverSubtitle: 'THE CHRONICLE OF US',
  monogram: appEnv.INITIALS_MONOGRAM,
  spineTitle: appEnv.RECIPIENT_NAME.toUpperCase(),
  editionLine: 'EDITION MMXXVI',
  year: '2026',
  city: appEnv.CITY,
  issuedDate: '01 JAN 2026',
  passportNo: 'RM-2026-01',
  mrzLine1: 'P<KENMISHELLE<<RICKDEAZER<HAPPY<BABE<<<<<<<<<',
  mrzLine2: '202601018F31122026<<NAIVASHA<<<LOVE<<<<<<08',
  idPortraitUrl:
    appEnv.BOOK_ID_PORTRAIT_URL.trim() || DEFAULT_APP_ENV.BOOK_ID_PORTRAIT_URL,
  dedicationQuote:
    '“Before I ever wrote a line of code or wired a single relay, destiny was already drawing the circuit that would lead me straight to you.”',
  dedicationSign: '— Patrick Ngotho (RickDeazer)',
  months: [
    {
      month: 'JAN',
      active: true,
      stampLabel: 'FIRST',
      subLabel: 'SPARK',
      color: '#9e1b32',
      shape: 'oval',
      tiltDeg: -10,
      highlightTitle: 'January · The Spark',
      highlightDetail: 'First quiet laugh in Naivasha that set the rhythm for our whole year.',
    },
    {
      month: 'FEB',
      active: true,
      stampLabel: 'HEART',
      subLabel: '14 · 26',
      color: '#b91c47',
      shape: 'circle',
      tiltDeg: 8,
      highlightTitle: 'February · Warmth',
      highlightDetail: 'Late songs, candlelight, and every excuse to stay a little longer.',
    },
    {
      month: 'MAR',
      active: true,
      stampLabel: 'BLOOM',
      subLabel: 'ENTRY',
      color: '#881337',
      shape: 'rect',
      tiltDeg: -5,
      highlightTitle: 'March · In Full Motion',
      highlightDetail: 'Effortless energy turning ordinary afternoons into keepsakes.',
    },
    {
      month: 'APR',
      active: false,
      stampLabel: '',
      subLabel: '',
      color: '#9f1239',
      shape: 'circle',
      tiltDeg: 0,
      highlightTitle: 'April · Quiet Pause',
      highlightDetail: 'Unstamped page reserved for the moments kept offline between us.',
    },
    {
      month: 'MAY',
      active: true,
      stampLabel: 'SUNLIT',
      subLabel: '05 · 26',
      color: '#b45309',
      shape: 'oval',
      tiltDeg: 11,
      highlightTitle: 'May · Golden Days',
      highlightDetail: 'Brightest smiles caught right before the sun dipped past the lake.',
    },
    {
      month: 'JUN',
      active: true,
      stampLabel: 'OH NO',
      subLabel: 'REPLAY',
      color: '#be123c',
      shape: 'circle',
      tiltDeg: -7,
      highlightTitle: 'June · On Repeat',
      highlightDetail: 'Soundtrack locked in—every beat felt like your name.',
    },
    {
      month: 'JUL',
      active: true,
      stampLabel: 'PULSE',
      subLabel: 'SPARK',
      color: '#9a3412',
      shape: 'rect',
      tiltDeg: 6,
      highlightTitle: 'July · High Voltage',
      highlightDetail: 'Zero hesitation, loud laughs, and fearless little adventures.',
    },
    {
      month: 'AUG',
      active: true,
      stampLabel: 'PEACE',
      subLabel: 'SKIES',
      color: '#7f1d1d',
      shape: 'oval',
      tiltDeg: -12,
      highlightTitle: 'August · Calm Horizon',
      highlightDetail: 'Slow evenings where talking for hours felt like five minutes.',
    },
    {
      month: 'SEP',
      active: false,
      stampLabel: '',
      subLabel: '',
      color: '#9f1239',
      shape: 'oval',
      tiltDeg: 0,
      highlightTitle: 'September · Open Slot',
      highlightDetail: 'Held open for the next story waiting to be stamped.',
    },
    {
      month: 'OCT',
      active: true,
      stampLabel: 'PEAK',
      subLabel: '10 · 26',
      color: '#9e1b32',
      shape: 'circle',
      tiltDeg: 9,
      highlightTitle: 'October · Busiest Month',
      highlightDetail: '42 favorite moments, midnight calls, and nonstop warmth.',
    },
    {
      month: 'NOV',
      active: true,
      stampLabel: 'COZY',
      subLabel: 'NOTES',
      color: '#831843',
      shape: 'rect',
      tiltDeg: -8,
      highlightTitle: 'November · Soft Focus',
      highlightDetail: 'Warm coffee, handwritten lines, and calm certainty.',
    },
    {
      month: 'DEC',
      active: true,
      stampLabel: 'FOREVER',
      subLabel: 'SEALED',
      color: '#be123c',
      shape: 'circle',
      tiltDeg: 5,
      highlightTitle: 'December · Sealed With Love',
      highlightDetail: 'Closing 2026 on the brightest note—still my favorite person.',
    },
  ],
  crimsonTitle: 'LOVE IN',
  crimsonSubtitle: 'NUMBERS · 2026',
  crimsonStats: [
    {
      value: 365,
      label: 'DAYS BRIGHTER',
      note: 'Every single square lifted by you.',
    },
    {
      value: 10,
      suffix: '/12',
      label: 'MONTHS STAMPED',
      note: 'Filled with real laughs and ink.',
    },
    {
      value: 1420,
      suffix: '+',
      label: 'SHARED MOMENTS',
      note: 'Small seconds worth keeping forever.',
    },
    {
      value: 0,
      displayText: '1',
      label: 'OUTPUT: RICK + MISH',
      note: 'No microcontroller needed — forever.',
    },
  ],
  creamStat: {
    value: 98,
    suffix: '%',
    label: 'EFFORTLESS MAGIC',
    note: 'The other 2% is pure surprise—always my favorite kind.',
  },
  rhythmBars: [
    {label: 'WARMTH', value: 96, color: '#9e1b32'},
    {label: 'LAUGHTER', value: 93, color: '#be123c'},
    {label: 'PEACE', value: 91, color: '#881337'},
    {label: 'KINDNESS', value: 97, color: '#b45309'},
    {label: 'RHYTHM', value: 89, color: '#7f1d1d'},
  ],
  polaroids: [
    {
      url: appEnv.BOOK_POLAROID_1_URL.trim() || DEFAULT_APP_ENV.BOOK_POLAROID_1_URL,
      caption: 'Where our story began',
      date: 'MAY 2026',
      tiltDeg: -3.2,
      tapeTone: 'gold',
    },
    {
      url: appEnv.BOOK_POLAROID_2_URL.trim() || DEFAULT_APP_ENV.BOOK_POLAROID_2_URL,
      caption: 'Late Night Talks',
      date: 'AUG 2026',
      tiltDeg: 3.4,
      tapeTone: 'rose',
    },
    {
      url: appEnv.BOOK_POLAROID_3_URL.trim() || DEFAULT_APP_ENV.BOOK_POLAROID_3_URL,
      caption: 'My favorite view in Kenya',
      date: 'OCT 2026',
      tiltDeg: -2.6,
      tapeTone: 'gold',
    },
    {
      url: appEnv.BOOK_POLAROID_4_URL.trim() || DEFAULT_APP_ENV.BOOK_POLAROID_4_URL,
      caption: 'To infinity & beyond',
      date: 'DEC 2026',
      tiltDeg: 2.2,
      tapeTone: 'rose',
    },
  ],
  memoryHeading: 'Beyond Logic & Blueprints',
  memoryBody:
    'I built my world on fundamental principles—believing every creation starts with pen, paper, and patience. Then you walked into my life, Mishelle, and taught me that love needs no blueprint to work miracles.',
  memoryQuote:
    '“Even on my busiest days building ventures and chasing dreams, hearing your voice resets my entire universe.”',
  reasons: [
    {
      tag: '01 // YOUR PEACE',
      text: "You calm my mind even when I'm building a hundred ideas at once.",
    },
    {
      tag: '02 // YOUR KINDNESS',
      text: 'The way you care, listen, and bring warmth into every room you enter.',
    },
    {
      tag: '03 // YOUR SPIRIT',
      text: 'You inspire me to dream louder and become a better man every day.',
    },
  ],
  vows: [
    'To always listen with patience and love without limits.',
    'To celebrate your wins louder than my own.',
    'To stand beside you through every season and storm.',
    'To keep choosing you—today, tomorrow, and always.',
  ],
  letterSalutation: 'My Dearest Mishelle,',
  letterBody:
    'If I had to live this life over again, I would still find you in Naivasha and fall for you all over again. Thank you for being my heart, my peace, and my greatest inspiration.',
  letterSign: 'Forever yours, RickDeazer',
  colophonTop: 'HANDCRAFTED IN KENYA • 2026',
  colophonBottom: 'PATRICK NGOTHO × MISHELLE',
  backMotto:
    '“To whom much is given, much is expected — and being loved by you is my greatest gift.”',
};
