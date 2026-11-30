import { localDateStr } from '../core/utils/date.js';
import { ACCOUNT_STATUS, ROLES } from '../core/auth/rbac.js';

export const DEMO_STUDENT = Object.freeze({
  id: 'usr_student_demo',
  role: ROLES.STUDENT,
  status: ACCOUNT_STATUS.ACTIVE,
  displayName: 'Deniz Yılmaz',
  identity: '00000000000',
  email: 'ogrenci@universite.example',
  authProvider: 'demo_sso',
  defaultClubId: 'club_photography'
});

export const DEMO_ADMIN = Object.freeze({
  id: 'usr_admin_demo',
  role: ROLES.ADMIN,
  status: ACCOUNT_STATUS.ACTIVE,
  displayName: 'Uygulama sahibi',
  identity: '00000000001',
  email: 'admin@vibe.example',
  password: 'VibeDemo!26',
  authProvider: 'demo_local'
});

export const DEMO_BUSINESS_SEED_AUTH = Object.freeze({
  'kafe@kampus.example': 'KafeDemo!26'
});

export function createDefaultBusinesses() {
  return [
    {
      id: 'biz_1',
      ownerUserId: 'usr_business_1',
      name: 'Kampüs Kafe',
      email: 'kafe@kampus.example',
      location: 'Kampüs girişi',
      approved: true,
      status: ACCOUNT_STATUS.ACTIVE
    }
  ];
}

export function createDefaultPlans(baseDate = new Date()) {
  return [
    {
      id: 'plan_volleyball',
      title: 'Bahçede voleybol',
      category: 'Spor',
      date: localDateStr(2, baseDate),
      time: '16:00',
      place: 'Kampüs Spor Sahası',
      description: 'Top ve file bizde, eğlencesine oynuyoruz. Seviye fark etmez.',
      creatorId: 'usr_seed_emirhan',
      creator: 'Emirhan K.',
      participants: ['Emirhan K.', 'Zeynep A.', 'Mert T.', 'Selin Y.', 'Burak D.'],
      count: 5,
      minimum: 6,
      joined: false,
      owner: false
    },
    {
      id: 'plan_okey',
      title: 'Akşama okey',
      category: 'Sosyal',
      date: localDateStr(0, baseDate),
      time: '21:00',
      place: 'Kampüs Karşısı Kafe',
      description: '4. ve 3. aranıyor, çaylar ortadan. Gelmek isteyen katılsın.',
      creatorId: DEMO_STUDENT.id,
      creator: DEMO_STUDENT.displayName,
      participants: [DEMO_STUDENT.displayName, 'Berkay T.'],
      count: 2,
      minimum: 4,
      joined: true,
      owner: true
    },
    {
      id: 'plan_goalkeeper',
      title: 'Acil halı saha kalecisi aranıyor',
      category: 'Spor',
      date: localDateStr(0, baseDate),
      time: '23:30',
      place: 'Merkez Halı Saha',
      description: 'Son dakika kalecimiz gelemiyor. Eldiven mevcut, saha ücreti bizden.',
      creatorId: 'usr_seed_kaan',
      creator: 'Kaan B.',
      participants: [],
      count: 0,
      minimum: 1,
      joined: false,
      owner: false
    },
    {
      id: 'plan_algorithm',
      title: 'Vize öncesi algoritma çalışması',
      category: 'Ders',
      date: localDateStr(1, baseDate),
      time: '14:00',
      place: 'Merkez Kütüphane 2. Kat',
      description: 'Veri yapıları ve sıralama algoritmaları üzerinden soru çözeceğiz.',
      creatorId: 'usr_seed_elif',
      creator: 'Elif S.',
      participants: ['Elif S.', 'Caner M.', 'Ece Ö.', 'Arda K.'],
      count: 4,
      minimum: 4,
      joined: false,
      owner: false
    },
    {
      id: 'plan_akyaka',
      title: 'Akyaka sabah kahvesi',
      category: 'Sosyal',
      date: localDateStr(3, baseDate),
      time: '10:00',
      place: 'Kampüs Ana Giriş',
      description: 'Sabah otobüsüyle geçip sahilde kahve içeceğiz.',
      creatorId: 'usr_seed_melis',
      creator: 'Melis G.',
      participants: ['Melis G.', 'Ceren K.'],
      count: 2,
      minimum: 5,
      joined: false,
      owner: false
    }
  ];
}

export function createDefaultPulse() {
  return [
    { id: 'pulse_library', place: 'Merkez Kütüphane', note: '2. kat sakin', age: '5 dk önce', votes: 3, voted: false },
    { id: 'pulse_cafeteria', place: 'Yemekhane', note: 'Sıra yaklaşık 20 dakika', age: '8 dk önce', votes: 2, voted: false }
  ];
}

export function createDefaultLostItems() {
  return [
    {
      id: 'lf_bottle',
      kind: 'lost',
      title: 'Mavi matara',
      location: 'Spor salonu',
      detail: 'Pazartesi akşamı tribün yanında kalmış olabilir.'
    },
    {
      id: 'lf_umbrella',
      kind: 'found',
      title: 'Siyah şemsiye',
      location: 'Merkez Kütüphane',
      detail: 'Danışmaya teslim edildi.'
    }
  ];
}

export function createDefaultEvents() {
  return [
    {
      id: 'event_photo_walk',
      clubId: 'club_photography',
      club: 'Fotoğrafçılık Kulübü',
      schedule: 'Bugün 16.30',
      title: 'Kampüste fotoğraf yürüyüşü',
      detail: 'Buluşma noktası · Ana giriş',
      joined: false,
      featured: true
    }
  ];
}

export function createDefaultOffers() {
  return [
    {
      id: 'offer_cafe_20',
      businessId: 'biz_1',
      title: 'Öğrenci kartına %20 kahve indirimi',
      detail: 'Cuma gününe kadar · Kampüs şubesi',
      saved: false
    }
  ];
}

export function createDefaultAuthMeta() {
  return {
    extraPermissionsByUser: {
      [DEMO_STUDENT.id]: []
    },
    clubIdsByUser: {
      [DEMO_STUDENT.id]: []
    }
  };
}
