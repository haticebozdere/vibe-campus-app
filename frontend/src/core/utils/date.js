const MONTHS_TR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})$/;

/**
 * Yerel saat dilimine göre YYYY-MM-DD tarih dizesi üretir.
 * toISOString() kaynaklı UTC gece yarısı kaymasını engeller.
 */
export function localDateStr(daysAhead = 0, baseDate = new Date()) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  d.setDate(d.getDate() + daysAhead);
  const year = String(d.getFullYear()).padStart(4, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parsePlanDateTime(dateStr, timeStr) {
  if (typeof dateStr !== 'string' || typeof timeStr !== 'string') return null;
  const dateMatch = DATE_RE.exec(dateStr.trim());
  const timeMatch = TIME_RE.exec(timeStr.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return null;
  }

  const parsed = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function formatPlanDateTime(dateStr, timeStr, baseDate = new Date()) {
  const parsed = parsePlanDateTime(dateStr, timeStr);
  if (!parsed) return '';
  const todayStr = localDateStr(0, baseDate);
  const tomorrowStr = localDateStr(1, baseDate);
  const formattedTime = timeStr.trim().replace(':', '.');
  const normalizedDate = dateStr.trim();

  if (normalizedDate === todayStr) return `Bugün · ${formattedTime}`;
  if (normalizedDate === tomorrowStr) return `Yarın · ${formattedTime}`;
  return `${parsed.getDate()} ${MONTHS_TR[parsed.getMonth()]} · ${formattedTime}`;
}

export function isPlanInPast(dateStr, timeStr, nowMs = Date.now()) {
  const parsed = parsePlanDateTime(dateStr, timeStr);
  if (!parsed) return true;
  return parsed.getTime() < nowMs;
}

export function isPlanExpired(item, nowMs = Date.now(), graceMs = 60 * 60 * 1000) {
  if (!item?.date || !item?.time) return false;
  const parsed = parsePlanDateTime(item.date, item.time);
  if (!parsed) return false;
  return nowMs > parsed.getTime() + graceMs;
}
