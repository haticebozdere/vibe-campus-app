import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEYS,
  createLocalStorageAdapter
} from '../src/adapters/localStorageAdapter.js';
import { createPlanService } from '../src/services/planService.js';
import { createPulseService } from '../src/services/pulseService.js';
import { createLostFoundService } from '../src/services/lostFoundService.js';
import { createEventService } from '../src/services/eventService.js';
import { createOfferService } from '../src/services/offerService.js';
import { createAuthService } from '../src/services/authService.js';
import { DEMO_ADMIN, DEMO_STUDENT } from '../src/data/seed.js';
import { ACCOUNT_STATUS, PERMISSIONS, ROLES } from '../src/core/auth/rbac.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

const FIXED_NOW = new Date(2026, 10, 30, 12, 0, 0);
const STUDENT_ACTOR = {
  id: DEMO_STUDENT.id,
  role: ROLES.STUDENT,
  status: ACCOUNT_STATUS.ACTIVE,
  displayName: DEMO_STUDENT.displayName,
  email: DEMO_STUDENT.email,
  authProvider: 'demo_sso',
  businessId: null,
  clubIds: [],
  permissions: []
};
const ADMIN_ACTOR = {
  id: DEMO_ADMIN.id,
  role: ROLES.ADMIN,
  status: ACCOUNT_STATUS.ACTIVE,
  displayName: DEMO_ADMIN.displayName,
  email: DEMO_ADMIN.email,
  authProvider: 'demo_local',
  businessId: null,
  clubIds: [],
  permissions: []
};

test('planService migrates legacy id-less & owner-based vibe_plans_v5 records to creatorId and prunes expired', async () => {
  const legacyPlans = [
    {
      title: 'Eski sahip planı',
      category: 'Spor',
      date: '2026-12-02',
      time: '16:00',
      place: 'Saha',
      creator: 'Deniz Yılmaz',
      participants: ['Deniz Yılmaz'],
      count: 1,
      minimum: 4,
      joined: true,
      owner: true
    },
    {
      title: 'Eski diğer öğrenci planı',
      category: 'Sosyal',
      date: '2026-12-02',
      time: '19:00',
      place: 'Kafe',
      creator: 'Melis G.',
      participants: ['Melis G.'],
      count: 1,
      minimum: 3
    },
    {
      title: 'Süresi dolmuş plan',
      category: 'Ders',
      date: '2026-11-30',
      time: '10:00',
      place: 'Kütüphane',
      creator: 'Elif S.',
      participants: ['Elif S.'],
      count: 1,
      minimum: 3
    }
  ];

  const storage = createMemoryStorage({
    [STORAGE_KEYS.plans]: JSON.stringify(legacyPlans)
  });
  const adapter = createLocalStorageAdapter({ storage, nowProvider: () => FIXED_NOW });
  const planService = createPlanService(adapter, { nowProvider: () => FIXED_NOW.getTime() });

  const active = await planService.list();
  assert.equal(active.length, 2);
  assert.equal(active[0].creatorId, DEMO_STUDENT.id);
  assert.ok(active[0].id.startsWith('plan_legacy_'));
  assert.notEqual(active[1].creatorId, DEMO_STUDENT.id);

  const persisted = JSON.parse(storage.getItem(STORAGE_KEYS.plans));
  assert.equal(persisted[0].creatorId, DEMO_STUDENT.id);
});

test('planService enforces single-person mode, full-plan lock, edit minimum >= count, and error field hints', async () => {
  const storage = createMemoryStorage();
  const adapter = createLocalStorageAdapter({ storage, nowProvider: () => FIXED_NOW });
  const planService = createPlanService(adapter, { nowProvider: () => FIXED_NOW.getTime() });

  const single = await planService.create({
    category: 'Spor',
    title: 'Acil kaleci',
    date: '2026-12-01',
    time: '18:00',
    place: 'Halı saha',
    minimum: '1',
    description: ''
  }, STUDENT_ACTOR);
  assert.equal(single.count, 0);
  assert.equal(single.joined, false);
  assert.equal(single.creatorId, DEMO_STUDENT.id);
  assert.deepEqual(single.participants, []);

  // Dolu plana katılım engeli
  await assert.rejects(
    () => planService.toggleJoin('plan_algorithm', STUDENT_ACTOR),
    /Kontenjan doldu/
  );

  // Mevcut katılımcı sayısının (2) altına minimum düşürme engeli + field='minimum'
  await assert.rejects(
    () => planService.update('plan_okey', {
      category: 'Sosyal',
      title: 'Akşama okey',
      date: '2026-12-01',
      time: '21:00',
      place: 'Kafe',
      minimum: '1',
      description: ''
    }, STUDENT_ACTOR),
    (err) => err.field === 'minimum' && /mevcut katılımcı sayısından/.test(err.message)
  );

  // Geçerli düzenleme updated=true yapar
  const updated = await planService.update('plan_okey', {
    category: 'Sosyal',
    title: 'Akşama okey güncellendi',
    date: '2026-12-01',
    time: '21:30',
    place: 'Kafe',
    minimum: '3',
    description: 'Yeni saat'
  }, STUDENT_ACTOR);
  assert.equal(updated.updated, true);
  assert.equal(updated.minimum, 3);

  // Başka öğrenci veya admin başkasının planını düzenleyemez/silemez
  await assert.rejects(() => planService.remove('plan_okey', ADMIN_ACTOR), /silme yetkin yok/);
  await assert.rejects(() => planService.remove('plan_volleyball', STUDENT_ACTOR), /silme yetkin yok/);
});

test('planService rejects past time on today with field=time and keeps count/participants synchronized', async () => {
  const storage = createMemoryStorage();
  const adapter = createLocalStorageAdapter({ storage, nowProvider: () => FIXED_NOW });
  const planService = createPlanService(adapter, { nowProvider: () => FIXED_NOW.getTime() });

  await assert.rejects(
    () => planService.create({
      category: 'Ders',
      title: 'Geçmiş ders',
      date: '2026-11-30',
      time: '11:00',
      place: 'Kütüphane',
      minimum: '3',
      description: ''
    }, STUDENT_ACTOR),
    (err) => err.field === 'time' && /Geçmiş bir tarih veya saat/.test(err.message)
  );

  const joinedRes = await planService.toggleJoin('plan_volleyball', STUDENT_ACTOR);
  assert.equal(joinedRes.plan.joined, true);
  assert.equal(joinedRes.plan.count, 6);
  assert.equal(joinedRes.plan.participants.includes(STUDENT_ACTOR.displayName), true);
  assert.equal(joinedRes.message, 'Katıldın. Plan kesinleşti!');

  const leftRes = await planService.toggleJoin('plan_volleyball', STUDENT_ACTOR);
  assert.equal(leftRes.plan.joined, false);
  assert.equal(leftRes.plan.count, 5);
  assert.equal(leftRes.plan.participants.includes(STUDENT_ACTOR.displayName), false);
});

test('authService manages canonical RBAC lifecycle across business approval and student club permissions', async () => {
  const storage = createMemoryStorage();
  const adapter = createLocalStorageAdapter({ storage, nowProvider: () => FIXED_NOW });
  const authService = createAuthService(adapter);
  const eventService = createEventService(adapter);
  const offerService = createOfferService(adapter);

  const applyRes = await authService.applyBusiness({
    name: 'Kampüs Kitabevi',
    location: 'Merkez Çarşı',
    email: 'kitap@kampus.example',
    password: 'StrongPassword!26'
  });
  assert.equal(applyRes.approved, false);
  assert.equal(applyRes.actor.status, ACCOUNT_STATUS.PENDING_APPROVAL);
  assert.deepEqual(applyRes.actor.permissions, []);

  // Açık metin parola depolanmamalı
  assert.equal(storage.getItem(STORAGE_KEYS.businesses).includes('StrongPassword!26'), false);
  assert.equal(storage.getItem(STORAGE_KEYS.session).includes('StrongPassword!26'), false);

  // Onaysız işletme kampanya yayınlayamaz
  await assert.rejects(
    () => offerService.create({ title: '%10 Kitap', detail: 'Tüm kitaplarda' }, applyRes.actor),
    /onaylı işletme/
  );

  // Admin işletmeyi onaylar ve öğrenciye kulüp yetkisi verir
  await authService.logout();
  const adminRes = await authService.loginAdmin(DEMO_ADMIN.identity, DEMO_ADMIN.password);
  await authService.toggleBusinessApproval(applyRes.business.id, adminRes.actor);
  await authService.toggleEventPermission(adminRes.actor, DEMO_STUDENT.id);
  await authService.logout();

  // Onaylanan işletme giriş yapınca status=active ve offer:create iznine sahip olur
  const bizLogin = await authService.loginBusiness('kitap@kampus.example', 'StrongPassword!26');
  assert.equal(bizLogin.approved, true);
  assert.equal(bizLogin.actor.status, ACCOUNT_STATUS.ACTIVE);
  assert.equal(bizLogin.actor.permissions.includes(PERMISSIONS.OFFER_CREATE), true);
  const createdOffer = await offerService.create({ title: '%10 Kitap', detail: 'Tüm kitaplarda' }, bizLogin.actor);
  assert.equal(createdOffer.businessId, applyRes.business.id);
  await authService.logout();

  // Öğrenci giriş yapınca event:publish_club iznine ve clubIds'e sahip olur
  const stuLogin = await authService.loginStudent(DEMO_STUDENT.identity, DEMO_STUDENT.email);
  assert.equal(stuLogin.actor.permissions.includes(PERMISSIONS.EVENT_PUBLISH_CLUB), true);
  assert.deepEqual(stuLogin.actor.clubIds, [DEMO_STUDENT.defaultClubId]);
  const clubEv = await eventService.createClubEvent({ title: 'Sergi', detail: 'Cuma 17.00 · Fuaye' }, stuLogin.actor);
  assert.equal(clubEv.title, 'Sergi');
});

test('pulseService and lostFoundService validate inputs and enforce RBAC', async () => {
  const storage = createMemoryStorage();
  const adapter = createLocalStorageAdapter({ storage, nowProvider: () => FIXED_NOW });
  const pulseService = createPulseService(adapter);
  const lostFoundService = createLostFoundService(adapter);

  const voteOn = await pulseService.toggleVote('pulse_library', STUDENT_ACTOR);
  assert.equal(voteOn.item.votes, 4);
  const voteOff = await pulseService.toggleVote('pulse_library', STUDENT_ACTOR);
  assert.equal(voteOff.item.votes, 3);

  await assert.rejects(
    () => lostFoundService.create({ kind: 'invalid', title: 'X', location: 'Y', detail: 'Z' }, STUDENT_ACTOR),
    (err) => err.field === 'kind'
  );
  const item = await lostFoundService.create({
    kind: 'found',
    title: 'Anahtarlık',
    location: 'Kantin',
    detail: 'Masada bulundu.'
  }, STUDENT_ACTOR);
  assert.equal(item.creatorId, DEMO_STUDENT.id);
  const otherStudent = { ...STUDENT_ACTOR, id: 'another-student' };
  await assert.rejects(() => lostFoundService.remove(item.id, otherStudent), /silme yetkin yok/);
  await lostFoundService.remove(item.id, STUDENT_ACTOR);
  assert.equal((await lostFoundService.list()).some((entry) => entry.id === item.id), false);
});


test('pulse categories and existing custom posts use the same persistent service', async () => {
  const legacy = { id: 'custom_pulse_123', place: 'Biblion', category: 'Ders Çalışma Yeri',
    status: 'Kalabalık', note: 'Yoğun', votes: 1, voted: true, updatedAtMs: 123 };
  const storage = createMemoryStorage({
    vibe_custom_pulse_posts_v1: JSON.stringify([legacy])
  });
  const service = createPulseService(createLocalStorageAdapter({ storage }));
  const post = await service.create({
    place: 'Yeniköy', category: 'Kesinti / Uyarı', status: 'Aktif Uyarı'
  }, STUDENT_ACTOR);
  assert.equal(post.category, 'Kesinti / Uyarı');
  assert.equal(post.status, 'Aktif Uyarı');
  assert.ok(post.updatedAtMs > 0);
  assert.ok(post.note.includes('Yeniköy'));
  await assert.rejects(
    () => service.create({ place: 'Biblion', category: 'İndirim / Menü', status: 'Kalabalık' }, STUDENT_ACTOR),
    (error) => error.field === 'status'
  );
  const vote = await service.toggleVote(legacy.id, STUDENT_ACTOR);
  assert.equal(vote.item.votes, 0);
  const reloaded = createPulseService(createLocalStorageAdapter({ storage }));
  const posts = await reloaded.list();
  assert.equal(posts.filter((item) => item.id === legacy.id).length, 1);
  assert.equal(posts.find((item) => item.id === legacy.id).voted, false);
  assert.equal(posts.find((item) => item.id === post.id).status, 'Aktif Uyarı');
});
