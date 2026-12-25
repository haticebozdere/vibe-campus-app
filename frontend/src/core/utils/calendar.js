/**
 * Saf Vanilla JS (0 bağımlılık) RFC 5545 `.ics` takvim dosyası üreteci.
 * Product Vision: "One-Click Native Calendar Sync" (VIBE Kampüs App).
 */

const DEFAULT_DURATION_MINUTES = 60;
const MAX_LINE_OCTETS = 75;

const TR_CHAR_MAP = {
  ç: 'c',
  Ç: 'c',
  ğ: 'g',
  Ğ: 'g',
  ı: 'i',
  İ: 'i',
  ö: 'o',
  Ö: 'o',
  ş: 's',
  Ş: 's',
  ü: 'u',
  Ü: 'u'
};

const TR_WEEKDAYS = [
  ['pazartesi', 1],
  ['cumartesi', 6],
  ['carsamba', 3],
  ['persembe', 4],
  ['pazar', 0],
  ['sali', 2],
  ['cuma', 5]
];

const ISO_DATE_TIME_RE = /(\d{4})-(\d{2})-(\d{2})(?:[T\s]+(\d{1,2})[:.](\d{2}))?/;
const TR_DATE_TIME_RE = /(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[\s,·-]+(\d{1,2})[:.](\d{2}))?/;
const TIME_ONLY_RE = /\b(\d{1,2})[:.](\d{2})\b/;

function pad2(n) {
  return String(Math.floor(n)).padStart(2, '0');
}

function normalizeTurkish(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[çğıöşü]/g, (ch) => TR_CHAR_MAP[ch] || ch);
}

/**
 * RFC 5545 §3.3.11 TEXT kaçış kuralları.
 */
export function escapeIcsText(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Date nesnesini RFC 5545 UTC tarih-saat biçimine (YYYYMMDDTHHMMSSZ) çevirir.
 */
export function formatIcsDateUtc(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    throw new Error('Geçerli bir başlangıç tarihi gerekli.');
  }
  return (
    `${d.getUTCFullYear()}`
    + `${pad2(d.getUTCMonth() + 1)}`
    + `${pad2(d.getUTCDate())}`
    + 'T'
    + `${pad2(d.getUTCHours())}`
    + `${pad2(d.getUTCMinutes())}`
    + `${pad2(d.getUTCSeconds())}`
    + 'Z'
  );
}

/**
 * RFC 5545 §3.1 satır katlama (en fazla 75 UTF-8 bayt / satır, devam satırları tek boşlukla başlar).
 */
export function foldIcsLine(line) {
  const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  const byteLen = (str) => (encoder ? encoder.encode(str).length : str.length);

  if (byteLen(line) <= MAX_LINE_OCTETS) return line;

  const parts = [];
  let current = '';
  let limit = MAX_LINE_OCTETS;

  for (const ch of line) {
    const candidate = current + ch;
    if (byteLen(candidate) > limit && current.length > 0) {
      parts.push(current);
      current = ` ${ch}`;
      limit = MAX_LINE_OCTETS;
    } else {
      current = candidate;
    }
  }
  if (current) parts.push(current);
  return parts.join('\r\n');
}

/**
 * Etkinlik başlığından güvenli `.ics` dosya adı üretir.
 */
export function buildIcsFilename(title) {
  const ascii = String(title ?? '')
    .replace(/[çÇğĞıİöÖşŞüÜ]/g, (ch) => TR_CHAR_MAP[ch] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${ascii || 'vibe-etkinlik'}.ics`;
}

/**
 * Deterministik UID üretir (RFC 5545 §3.8.4.7).
 */
function buildDeterministicUid(title, startIso) {
  const slug = buildIcsFilename(title).replace(/\.ics$/, '');
  return `${slug}-${startIso}@vibe-campus.app`;
}

/**
 * Etkinlik `schedule` veya `detail` metninden geçerli bir Date nesnesi türetir.
 * Desteklenen örnekler: "2027-01-10 14:00", "10.01.2027 14:30", "Bugün 16.30", "Yarın 18:00", "Cumartesi 16:30".
 */
export function parseEventSchedule(schedule = '', detail = '', baseDate = new Date()) {
  const ref = baseDate instanceof Date && !Number.isNaN(baseDate.getTime())
    ? new Date(baseDate.getTime())
    : new Date();
  const combined = `${String(schedule || '').trim()} ${String(detail || '').trim()}`.trim();

  if (combined) {
    const isoMatch = ISO_DATE_TIME_RE.exec(combined);
    if (isoMatch) {
      const year = Number(isoMatch[1]);
      const month = Number(isoMatch[2]);
      const day = Number(isoMatch[3]);
      const hour = isoMatch[4] !== undefined ? Number(isoMatch[4]) : 12;
      const minute = isoMatch[5] !== undefined ? Number(isoMatch[5]) : 0;
      const parsed = new Date(year, month - 1, day, hour, minute, 0, 0);
      if (
        !Number.isNaN(parsed.getTime())
        && parsed.getFullYear() === year
        && parsed.getMonth() === month - 1
        && parsed.getDate() === day
      ) {
        return parsed;
      }
    }

    const trMatch = TR_DATE_TIME_RE.exec(combined);
    if (trMatch) {
      const day = Number(trMatch[1]);
      const month = Number(trMatch[2]);
      const year = Number(trMatch[3]);
      const hour = trMatch[4] !== undefined ? Number(trMatch[4]) : 12;
      const minute = trMatch[5] !== undefined ? Number(trMatch[5]) : 0;
      const parsed = new Date(year, month - 1, day, hour, minute, 0, 0);
      if (
        !Number.isNaN(parsed.getTime())
        && parsed.getFullYear() === year
        && parsed.getMonth() === month - 1
        && parsed.getDate() === day
      ) {
        return parsed;
      }
    }

    const normalized = normalizeTurkish(combined);
    const timeMatch = TIME_ONLY_RE.exec(combined);
    const hour = timeMatch ? Math.min(23, Number(timeMatch[1])) : 12;
    const minute = timeMatch ? Math.min(59, Number(timeMatch[2])) : 0;

    if (normalized.includes('bugun')) {
      return new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), hour, minute, 0, 0);
    }
    if (normalized.includes('yarin')) {
      return new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + 1, hour, minute, 0, 0);
    }

    for (const [dayName, targetDay] of TR_WEEKDAYS) {
      if (new RegExp(`(^|[^a-z0-9])${dayName}([^a-z0-9]|$)`).test(normalized)) {
        const diff = (targetDay - ref.getDay() + 7) % 7;
        return new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + diff, hour, minute, 0, 0);
      }
    }

    if (timeMatch) {
      return new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), hour, minute, 0, 0);
    }
  }

  return new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + 1, 12, 0, 0, 0);
}

/**
 * Geçerli RFC 5545 `.ics` metni üretir.
 */
export function buildIcsContent({
  title,
  location = '',
  description = '',
  startDate,
  durationMinutes = DEFAULT_DURATION_MINUTES,
  uid,
  now = new Date()
} = {}) {
  const cleanTitle = String(title ?? '').trim();
  if (!cleanTitle) {
    throw new Error('Etkinlik başlığı gerekli.');
  }

  const start = startDate instanceof Date ? new Date(startDate.getTime()) : new Date(startDate);
  if (Number.isNaN(start.getTime())) {
    throw new Error('Geçerli bir başlangıç tarihi gerekli.');
  }

  const duration = Number(durationMinutes);
  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : DEFAULT_DURATION_MINUTES;
  const end = new Date(start.getTime() + safeDuration * 60 * 1000);

  const dtStart = formatIcsDateUtc(start);
  const dtEnd = formatIcsDateUtc(end);
  const dtStamp = formatIcsDateUtc(now);
  const resolvedUid = String(uid || '').trim() || buildDeterministicUid(cleanTitle, dtStart);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Team DART//VIBE Campus App//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(resolvedUid)}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(cleanTitle)}`
  ];

  const cleanLocation = String(location ?? '').trim();
  if (cleanLocation) {
    lines.push(`LOCATION:${escapeIcsText(cleanLocation)}`);
  }

  const cleanDescription = String(description ?? '').trim();
  if (cleanDescription) {
    lines.push(`DESCRIPTION:${escapeIcsText(cleanDescription)}`);
  }

  lines.push('END:VEVENT', 'END:VCALENDAR');

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

/**
 * `.ics` içeriğinden doğrudan `<a download>` içinde kullanılabilecek UTF-8 data URI üretir.
 */
export function buildIcsDataUri(icsContent) {
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(String(icsContent ?? ''))}`;
}

/**
 * Tarayıcıda `.ics` dosyası indirir; test/DOM-suz ortamlarda güvenli şekilde `{ filename, content }` döner.
 */
export function downloadIcsFile({
  title,
  location = '',
  description = '',
  startDate,
  durationMinutes = DEFAULT_DURATION_MINUTES,
  uid,
  now,
  filename
} = {}) {
  const content = buildIcsContent({
    title,
    location,
    description,
    startDate,
    durationMinutes,
    uid,
    now
  });
  const resolvedFilename = String(filename || '').trim() || buildIcsFilename(title);

  if (
    typeof document !== 'undefined'
    && typeof Blob !== 'undefined'
    && typeof URL !== 'undefined'
    && typeof URL.createObjectURL === 'function'
  ) {
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = resolvedFilename;
    link.style.display = 'none';
    document.body?.appendChild?.(link);
    link.click?.();
    link.remove?.();
    if (typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(objectUrl);
    }
  }

  return { filename: resolvedFilename, content };
}
