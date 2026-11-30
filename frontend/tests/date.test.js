import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPlanDateTime,
  isPlanExpired,
  isPlanInPast,
  localDateStr,
  parsePlanDateTime
} from '../src/core/utils/date.js';

test('localDateStr uses local calendar day without UTC midnight shift', () => {
  // 2026-11-30 00:30 yerel saat (UTC+3'te UTC karşılığı 2026-11-29T21:30Z olur)
  const localMidnight = new Date(2026, 10, 30, 0, 30, 0);
  assert.equal(localDateStr(0, localMidnight), '2026-11-30');
  assert.equal(localDateStr(1, localMidnight), '2026-12-01');
  assert.equal(localDateStr(2, localMidnight), '2026-12-02');
});

test('formatPlanDateTime formats today, tomorrow, and future Turkish dates', () => {
  const base = new Date(2026, 10, 30, 10, 0, 0);
  assert.equal(formatPlanDateTime('2026-11-30', '16:30', base), 'Bugün · 16.30');
  assert.equal(formatPlanDateTime('2026-12-01', '09:15', base), 'Yarın · 09.15');
  assert.equal(formatPlanDateTime('2026-12-05', '20:00', base), '5 Ara · 20.00');
});

test('parsePlanDateTime rejects impossible calendar dates and malformed strings', () => {
  assert.equal(parsePlanDateTime('2026-02-31', '14:00'), null);
  assert.equal(parsePlanDateTime('not-a-date', '14:00'), null);
  assert.equal(parsePlanDateTime('2026-12-01', '25:99'), null);
  const valid = parsePlanDateTime('2026-12-01', '14:30');
  assert.ok(valid instanceof Date);
  assert.equal(valid.getHours(), 14);
  assert.equal(valid.getMinutes(), 30);
});

test('isPlanInPast rejects past and invalid date-times', () => {
  const now = new Date(2026, 10, 30, 15, 0, 0).getTime();
  assert.equal(isPlanInPast('2026-11-30', '14:59', now), true);
  assert.equal(isPlanInPast('2026-11-30', '15:01', now), false);
  assert.equal(isPlanInPast('2026-02-30', '18:00', now), true);
});

test('isPlanExpired honors 1-hour grace window', () => {
  const event = { date: '2026-11-30', time: '14:00' };
  const fiftyNineMinAfter = new Date(2026, 10, 30, 14, 59, 0).getTime();
  const sixtyOneMinAfter = new Date(2026, 10, 30, 15, 1, 0).getTime();
  assert.equal(isPlanExpired(event, fiftyNineMinAfter), false);
  assert.equal(isPlanExpired(event, sixtyOneMinAfter), true);
});
