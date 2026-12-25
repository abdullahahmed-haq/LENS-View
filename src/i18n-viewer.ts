const openEnglish = 'Open LENS viewer';
const closeEnglish = 'Close viewer';
const openArabic = 'افتح مشغّل LENS';
const closeArabic = 'أغلق المشغّل';

export const launchLabels = {
  en: { openLens: openEnglish, close: closeEnglish },
  ar: { openLens: openArabic, close: closeArabic },
} as const;

const en = {
  openLens: openEnglish,
  close: closeEnglish,
  live: 'Live',
  viewerTitle: 'LENS viewer',
  play: 'Play',
  pause: 'Pause',
  rewind: 'Back 10 seconds',
  forward: 'Forward 10 seconds',
  mute: 'Mute',
  unmute: 'Unmute',
  volume: 'Volume',
  timeline: 'Timeline',
  speed: 'Playback speed',
  full: 'Fullscreen',
  exitFull: 'Exit fullscreen',
  pip: 'Picture-in-Picture',
  exitPip: 'Exit Picture-in-Picture',
  more: 'More controls',
  reveal: 'Show playback controls',
  fullError: 'Fullscreen is unavailable for this video.',
  moveDock: 'Move playback controls',
  placeDockHelp: 'Click a spot or use the arrow keys. Press Enter or Escape to finish.',
  pipError: 'Picture-in-Picture is unavailable for this video.',
  playbackError: 'The player couldn’t apply that action.',
  seekError: 'That part of the video is unavailable.',
  speedError: 'This player couldn’t change speed.',
  rateReset: 'Normal speed',
} as const;

const ar: Record<keyof typeof en, string> = {
  openLens: openArabic,
  close: closeArabic,
  live: 'مباشر',
  viewerTitle: 'مشغّل LENS',
  play: 'تشغيل',
  pause: 'إيقاف مؤقت',
  rewind: 'ارجع 10 ثوانٍ',
  forward: 'تقدّم 10 ثوانٍ',
  mute: 'كتم الصوت',
  unmute: 'ألغِ كتم الصوت',
  volume: 'مستوى الصوت',
  timeline: 'الخط الزمني',
  speed: 'سرعة التشغيل',
  full: 'ملء الشاشة',
  exitFull: 'إنهاء ملء الشاشة',
  pip: 'صورة داخل صورة',
  exitPip: 'إنهاء صورة داخل صورة',
  more: 'المزيد من أدوات التحكّم',
  reveal: 'أظهر أدوات التشغيل',
  fullError: 'ملء الشاشة غير متاح لهذا الفيديو.',
  moveDock: 'حرّك أدوات التشغيل',
  placeDockHelp: 'انقر على الموضع المطلوب أو استخدم مفاتيح الأسهم. اضغط على Enter أو Escape للإنهاء.',
  pipError: 'صورة داخل صورة غير متاحة لهذا الفيديو.',
  playbackError: 'تعذّر على المشغّل تنفيذ هذا الإجراء.',
  seekError: 'هذا الجزء من الفيديو غير متاح.',
  speedError: 'تعذّر تغيير سرعة التشغيل.',
  rateReset: 'السرعة العادية',
};

export type Locale = 'en' | 'ar';
export type ViewerKey = keyof typeof en;

export function viewerTranslation(locale: Locale) {
  const dictionary = locale === 'ar' ? ar : en;
  return (key: ViewerKey) => dictionary[key];
}

export function preferredLocale(language: string): Locale {
  return /^ar(?:[-_]|$)/i.test(language) ? 'ar' : 'en';
}

export function clock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  const total = Math.floor(seconds);
  const pair = (value: number) => String(value).padStart(2, '0');
  const withinHour = `${pair(Math.floor(total / 60) % 60)}:${pair(total % 60)}`;
  return total >= 3600 ? `${Math.floor(total / 3600)}:${withinHour}` : withinHour;
}

export function numberLabel(locale: Locale, value: number) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}

const units = ['hour', 'minute', 'second'] as const;
const durationFormats = new Map<Locale, Intl.NumberFormat[]>();

export function spokenTime(locale: Locale, seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  let formats = durationFormats.get(locale);
  if (!formats) {
    formats = units.map(unit => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }));
    durationFormats.set(locale, formats);
  }
  const time = Math.floor(seconds);
  const values = [Math.floor(time / 3600), Math.floor(time / 60) % 60, time % 60];
  return values.flatMap((value, index) => value || index === 2 ? formats[index].format(value) : []).join(', ');
}
