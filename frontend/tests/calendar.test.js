import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIcsContent,
  buildIcsDataUri,
  buildIcsFilename,
  downloadIcsFile,
  escapeIcsText,
  foldIcsLine,
  parseEventSchedule
} from '../src/core/utils/calendar.js';
import { createEventService } from '../src/services/eventService.js';
import { renderEventCard, renderEventsView } from '../src/features/events/eventsView.js';
import { createLocalStorageAdapter } from '../src/adapters/localStorageAdapter.js';
import { ACCOUNT_STATUS, PERMISSIONS, ROLES } from '../src/core/auth/rbac.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

const ORGANIZER_ACTOR = {
  id: 'usr_organizer_1',
  role: ROLES.STUDENT,
  status: ACCOUNT_STATUS.ACTIVE,
  displayName: 'Deniz Yılmaz',
  email: 'ogrenci@universite.example',
  authProvider: 'google',
  businessId: null,
  clubIds: ['club_photography'],
  permissions: [PERMISSIONS.EVENT_JOIN, PERMISSIONS.EVENT_PUBLISH_CLUB]
};

test('buildIcsContent generates valid RFC 5545 CRLF content with escaped fields and duration', () => {
  const start = new Date('2027-01-10T11:30:00Z');
  const now = new Date('2026-12-25T10:00:00Z');

  const ics = buildIcsContent({
    title: 'Fotoğraf Yürüyüşü, Kampüs; Turu',
    location: 'Ana Giriş \\ Meydan',
    description: 'İlk satır\nİkinci satır',
    startDate: start,
    durationMinutes: 90,
    uid: 'event_photo_walk@vibe-campus.app',
    now
  });

  assert.ok(ics.endsWith('\r\n'));
  const lines = ics.trimEnd().split('\r\n');
  assert.equal(lines[0], 'BEGIN:VCALENDAR');
  assert.equal(lines[1], 'VERSION:2.0');
  assert.ok(lines.includes('BEGIN:VEVENT'));
  assert.ok(lines.includes('UID:event_photo_walk@vibe-campus.app'));
  assert.ok(lines.includes('DTSTAMP:20261225T100000Z'));
  assert.ok(lines.includes('DTSTART:20270110T113000Z'));
  assert.ok(lines.includes('DTEND:20270110T130000Z'));
  assert.ok(lines.includes('SUMMARY:Fotoğraf Yürüyüşü\\, Kampüs\\; Turu'));
  assert.ok(lines.includes('LOCATION:Ana Giriş \\\\ Meydan'));
  assert.ok(lines.includes('DESCRIPTION:İlk satır\\nİkinci satır'));
  assert.ok(lines.includes('END:VEVENT'));
  assert.equal(lines[lines.length - 1], 'END:VCALENDAR');
});

test('buildIcsContent validates required title and startDate', () => {
  assert.throws(
    () => buildIcsContent({ title: '   ', startDate: new Date('2027-01-10T11:30:00Z') }),
    /başlığı gerekli/
  );
  assert.throws(
    () => buildIcsContent({ title: 'Seminer', startDate: 'gecersiz-tarih' }),
    /Geçerli bir başlangıç tarihi/
  );
});

test('escapeIcsText, buildIcsFilename, and foldIcsLine follow RFC 5545 constraints', () => {
  assert.equal(escapeIcsText('a\\b;c,d\ne\r\nf'), 'a\\\\b\\;c\\,d\\ne\\nf');
  assert.equal(buildIcsFilename('Kampüste Fotoğraf Yürüyüşü!'), 'kampuste-fotograf-yuruyusu.ics');
  assert.equal(buildIcsFilename(''), 'vibe-etkinlik.ics');

  const longLine = `DESCRIPTION:${'Kampüs etkinliği '.repeat(12)}`;
  const folded = foldIcsLine(longLine).split('\r\n');
  assert.ok(folded.length > 1);
  const encoder = new TextEncoder();
  folded.forEach((line, index) => {
    assert.ok(encoder.encode(line).length <= 75, `Line ${index} exceeds 75 bytes`);
    if (index > 0) assert.ok(line.startsWith(' '));
  });
});

test('parseEventSchedule handles ISO, Turkish numeric, weekday, and relative labels', () => {
  const base = new Date(2026, 11, 25, 10, 0, 0); // Friday

  const iso = parseEventSchedule('2027-01-10 14:30', '', base);
  assert.equal(iso.getFullYear(), 2027);
  assert.equal(iso.getMonth(), 0);
  assert.equal(iso.getDate(), 10);
  assert.equal(iso.getHours(), 14);
  assert.equal(iso.getMinutes(), 30);

  const trDate = parseEventSchedule('12.01.2027 18:15', '', base);
  assert.equal(trDate.getFullYear(), 2027);
  assert.equal(trDate.getMonth(), 0);
  assert.equal(trDate.getDate(), 12);
  assert.equal(trDate.getHours(), 18);
  assert.equal(trDate.getMinutes(), 15);

  const today = parseEventSchedule('Bugün 16.30', '', base);
  assert.equal(today.getDate(), 25);
  assert.equal(today.getHours(), 16);
  assert.equal(today.getMinutes(), 30);

  const saturday = parseEventSchedule('Cumartesi 16:30', '', base);
  assert.equal(saturday.getDate(), 26);
  assert.equal(saturday.getHours(), 16);
  assert.equal(saturday.getMinutes(), 30);
});

test('downloadIcsFile triggers anchor download and revokes object URL in browser-like env', () => {
  const prevDoc = globalThis.document;
  const prevUrl = globalThis.URL;

  const events = { clicked: false, removed: false, revoked: null, appended: false, blobType: null };
  const fakeLink = {
    href: '',
    download: '',
    style: {},
    click() { events.clicked = true; },
    remove() { events.removed = true; }
  };

  globalThis.document = {
    createElement: () => fakeLink,
    body: {
      appendChild: () => { events.appended = true; }
    }
  };
  globalThis.URL = {
    createObjectURL: (blob) => {
      events.blobType = blob.type;
      return 'blob:fake-ics-url';
    },
    revokeObjectURL: (u) => { events.revoked = u; }
  };

  try {
    const res = downloadIcsFile({
      title: 'Kariyer Günü',
      location: 'Mavi Salon',
      description: 'MSKÜ Kariyer Günleri',
      startDate: new Date('2027-01-15T10:00:00Z')
    });
    assert.equal(res.filename, 'kariyer-gunu.ics');
    assert.equal(fakeLink.download, 'kariyer-gunu.ics');
    assert.equal(events.blobType, 'text/calendar;charset=utf-8');
    assert.equal(events.appended, true);
    assert.equal(events.clicked, true);
    assert.equal(events.removed, true);
    assert.equal(events.revoked, 'blob:fake-ics-url');
    assert.ok(buildIcsDataUri(res.content).startsWith('data:text/calendar;charset=utf-8,'));
  } finally {
    globalThis.document = prevDoc;
    globalThis.URL = prevUrl;
  }
});

test('eventService saves optional schedule and normalizes participantCount without breaking legacy calls', async () => {
  const adapter = createLocalStorageAdapter({ storage: createMemoryStorage() });
  const service = createEventService(adapter);

  const withSchedule = await service.createClubEvent({
    title: 'Gece Çekimi',
    schedule: '2027-01-12 20:00',
    detail: 'Rektörlük Meydanı'
  }, ORGANIZER_ACTOR);
  assert.equal(withSchedule.schedule, '2027-01-12 20:00');
  assert.equal(withSchedule.participantCount, 0);

  const withoutSchedule = await service.createClubEvent({
    title: 'Kısa Film Gecesi',
    detail: 'Cuma 19.00 · Fuaye'
  }, ORGANIZER_ACTOR);
  assert.equal(withoutSchedule.schedule, '');

  const list = await service.list();
  const found = list.find((item) => item.id === withSchedule.id);
  assert.equal(found.schedule, '2027-01-12 20:00');
  assert.equal(found.participantCount, 0);
});

test('eventsView shows participantCount, escapes XSS, and adds .ics download link for approved events', () => {
  const approvedHtml = renderEventCard({
    id: 'ev_1',
    club: 'Fotoğrafçılık <script>alert(1)</script>',
    schedule: 'Cumartesi 16:30',
    title: 'Kampüste <b>Yürüyüş</b>',
    detail: 'Ana giriş',
    participantCount: 12,
    joined: false,
    approved: true
  }, ORGANIZER_ACTOR);

  assert.ok(approvedHtml.includes('12 katılımcı'));
  assert.ok(approvedHtml.includes('Takvime Ekle (.ics)'));
  assert.ok(approvedHtml.includes('data:text/calendar;charset=utf-8,'));
  assert.ok(approvedHtml.includes('download="kampuste-b-yuruyus-b.ics"'));
  assert.ok(!approvedHtml.includes('<script>'));
  assert.ok(approvedHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));

  const unapprovedHtml = renderEventCard({
    id: 'ev_2',
    club: 'Müzik Kulübü',
    schedule: 'Pazar 18:00',
    title: 'Taslak Konser',
    detail: 'Onay bekliyor',
    participantCount: 0,
    joined: false,
    approved: false
  }, ORGANIZER_ACTOR);
  assert.ok(!unapprovedHtml.includes('Takvime Ekle (.ics)'));

  const viewHtml = renderEventsView({
    actor: ORGANIZER_ACTOR,
    form: 'event',
    events: []
  });
  assert.ok(viewHtml.includes('name="schedule"'));
});
