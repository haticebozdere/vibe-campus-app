import {
  formatPlanDateTime,
  isPlanExpired,
  isPlanInPast,
  localDateStr,
  parsePlanDateTime
} from '../core/utils/date.js';
import {
  createId,
  createLegacyPlanId,
  createValidationError
} from '../core/utils/id.js';
import { PERMISSIONS, can } from '../core/auth/rbac.js';
import { DEMO_STUDENT } from '../data/seed.js';

const ALLOWED_CATEGORIES = new Set(['Spor', 'Ders', 'Sosyal', 'Diğer']);

function resolveLegacyCreatorId(item, index) {
  if (item?.creatorId) return String(item.creatorId);
  if (item?.owner) return DEMO_STUDENT.id;
  const slug = String(item?.creator || 'student')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '') || 'student';
  return `usr_legacy_${slug}_${index}`;
}

export function normalizePlan(raw, index) {
  const item = raw && typeof raw === 'object' ? raw : {};
  let changed = false;

  let id = item.id ? String(item.id) : '';
  if (!id) {
    id = createLegacyPlanId(item, index);
    changed = true;
  }

  const creatorId = resolveLegacyCreatorId(item, index);
  if (creatorId !== item.creatorId) changed = true;

  const parsedMin = Number(item.minimum);
  const minimum = Number.isInteger(parsedMin) && parsedMin >= 1 && parsedMin <= 100
    ? parsedMin
    : Math.min(100, Math.max(1, Math.floor(parsedMin || 1)));
  if (minimum !== item.minimum) changed = true;

  const hasParticipantsArray = Array.isArray(item.participants);
  const participants = hasParticipantsArray
    ? item.participants.map((name) => String(name || '').trim()).filter(Boolean)
    : [];
  if (!hasParticipantsArray) changed = true;

  const rawCount = Number(item.count);
  let count;
  if (hasParticipantsArray && (participants.length > 0 || !Number.isFinite(rawCount) || rawCount === 0)) {
    count = participants.length;
  } else {
    count = Number.isFinite(rawCount) && rawCount >= 0 ? Math.floor(rawCount) : participants.length;
  }
  if (count !== item.count) changed = true;

  const normalized = {
    ...item,
    id,
    creatorId,
    category: item.category ? String(item.category) : 'Diğer',
    title: String(item.title || ''),
    date: String(item.date || ''),
    time: String(item.time || ''),
    place: String(item.place || ''),
    description: String(item.description || ''),
    creator: String(item.creator || 'Kampüs Öğrencisi'),
    participants,
    count,
    minimum,
    joined: Boolean(item.joined),
    owner: creatorId === DEMO_STUDENT.id || Boolean(item.owner),
    updated: Boolean(item.updated)
  };

  return { plan: normalized, changed };
}

export function createPlanService(adapter, { nowProvider = () => Date.now() } = {}) {
  async function loadNormalizedAndPruned() {
    const rawList = await adapter.list('plans');
    const seenIds = new Set();
    let dirty = false;

    const normalizedList = rawList.map((raw, index) => {
      const { plan, changed } = normalizePlan(raw, index);
      if (changed) dirty = true;
      if (seenIds.has(plan.id)) {
        plan.id = createId('plan');
        dirty = true;
      }
      seenIds.add(plan.id);
      return plan;
    });

    const nowMs = nowProvider();
    const active = normalizedList.filter((item) => !isPlanExpired(item, nowMs));
    if (active.length !== normalizedList.length) {
      dirty = true;
    }

    if (dirty) {
      await adapter.replaceAll('plans', active);
    }
    return active;
  }

  function validatePlanInput(input, { minAllowed = 1 } = {}) {
    const category = String(input?.category || '').trim();
    const title = String(input?.title || '').trim();
    const date = String(input?.date || '').trim();
    const time = String(input?.time || '').trim();
    const place = String(input?.place || '').trim();
    const description = String(input?.description || '').trim();
    const minimumRaw = String(input?.minimum ?? '').trim();

    const requiredChecks = [
      ['category', category],
      ['title', title],
      ['date', date],
      ['time', time],
      ['place', place],
      ['minimum', minimumRaw]
    ];
    const missing = requiredChecks.find(([, val]) => !val);
    if (missing) {
      throw createValidationError('Zorunlu alanları doldur.', missing[0]);
    }

    if (!ALLOWED_CATEGORIES.has(category)) {
      throw createValidationError('Geçerli bir kategori seç.', 'category');
    }

    const minimum = Number(minimumRaw);
    if (!Number.isInteger(minimum) || minimum < 1 || minimum > 100) {
      throw createValidationError('Hedef kişi sayısı 1 ile 100 arasında tam sayı olmalıdır.', 'minimum');
    }
    if (minimum < minAllowed) {
      throw createValidationError(
        `Hedef kişi sayısı mevcut katılımcı sayısından (${minAllowed}) az olamaz.`,
        'minimum'
      );
    }

    const parsedDate = parsePlanDateTime(date, time);
    if (!parsedDate) {
      throw createValidationError('Geçerli bir tarih ve saat seç.', 'date');
    }

    const nowMs = nowProvider();
    if (isPlanInPast(date, time, nowMs)) {
      const todayStr = localDateStr(0, new Date(nowMs));
      const targetField = date === todayStr ? 'time' : 'date';
      throw createValidationError('Geçmiş bir tarih veya saat seçemezsin.', targetField);
    }

    return {
      category,
      title: title.slice(0, 60),
      date,
      time,
      place: place.slice(0, 60),
      minimum,
      description: description.slice(0, 250)
    };
  }

  return {
    async pruneExpired() {
      return loadNormalizedAndPruned();
    },

    async list(filters = {}) {
      const plans = await loadNormalizedAndPruned();
      const category = filters.category || 'Tümü';
      const query = String(filters.search || '').trim().toLowerCase();
      const actor = filters.actor || null;
      const baseDate = new Date(nowProvider());

      return plans.filter((item) => {
        const isCreator = Boolean(actor?.id && item.creatorId === actor.id);
        const matchesCat = category === 'Tümü'
          ? true
          : category === 'Katıldıklarım'
            ? Boolean(item.joined || isCreator)
            : item.category === category;

        if (!matchesCat) return false;
        if (!query) return true;

        const dtLabel = formatPlanDateTime(item.date, item.time, baseDate).toLowerCase();
        return (
          item.title.toLowerCase().includes(query) ||
          (item.place && item.place.toLowerCase().includes(query)) ||
          dtLabel.includes(query) ||
          (item.description && item.description.toLowerCase().includes(query))
        );
      });
    },

    async create(input, actor) {
      if (!can(actor, PERMISSIONS.PLAN_CREATE)) {
        throw createValidationError('Plan oluşturmak için yetkili hesapla giriş yap.');
      }
      await loadNormalizedAndPruned();
      const data = validatePlanInput(input);
      const isSinglePerson = data.minimum === 1;
      const creatorName = actor.displayName || 'Kampüs Öğrencisi';

      return adapter.create('plans', {
        id: createId('plan'),
        ...data,
        count: isSinglePerson ? 0 : 1,
        joined: !isSinglePerson,
        creatorId: actor.id,
        creator: creatorName,
        owner: actor.role === 'student',
        participants: isSinglePerson ? [] : [creatorName],
        updated: false
      });
    },

    async update(id, patch, actor) {
      const plans = await loadNormalizedAndPruned();
      const current = plans.find((item) => item.id === String(id));
      if (!current) {
        throw createValidationError('Plan bulunamadı veya süresi dolmuş.');
      }
      if (!can(actor, PERMISSIONS.PLAN_EDIT_OWN, current)) {
        throw createValidationError('Bu planı düzenleme yetkin yok.');
      }

      const minAllowed = Math.max(1, current.count);
      const data = validatePlanInput(patch, { minAllowed });

      return adapter.update('plans', current.id, {
        ...data,
        updated: true
      });
    },

    async remove(id, actor) {
      const plans = await loadNormalizedAndPruned();
      const current = plans.find((item) => item.id === String(id));
      if (!current) {
        throw createValidationError('Plan bulunamadı veya süresi dolmuş.');
      }
      if (!can(actor, PERMISSIONS.PLAN_DELETE_OWN, current)) {
        throw createValidationError('Bu planı silme yetkin yok.');
      }
      return adapter.remove('plans', current.id);
    },

    async toggleJoin(id, actor) {
      if (!can(actor, PERMISSIONS.PLAN_JOIN)) {
        throw createValidationError('Plana katılmak için giriş yap.');
      }
      const plans = await loadNormalizedAndPruned();
      const current = plans.find((item) => item.id === String(id));
      if (!current) {
        throw createValidationError('Plan bulunamadı veya süresi dolmuş.');
      }

      if (!current.joined && current.count >= current.minimum) {
        throw createValidationError('Kontenjan doldu, bu plana yeni katılım yapılamaz.');
      }

      const actorName = actor.displayName || 'Kampüs Öğrencisi';
      const participants = Array.isArray(current.participants) ? [...current.participants] : [];
      const syncedWithList = participants.length === current.count;

      let nextJoined;
      let nextCount;
      let nextParticipants = participants;

      if (!current.joined) {
        nextJoined = true;
        if (!nextParticipants.includes(actorName)) {
          nextParticipants.push(actorName);
        }
        nextCount = syncedWithList ? nextParticipants.length : current.count + 1;
      } else {
        nextJoined = false;
        nextParticipants = nextParticipants.filter((name) => name !== actorName);
        nextCount = syncedWithList ? nextParticipants.length : Math.max(0, current.count - 1);
      }

      const updated = await adapter.update('plans', current.id, {
        joined: nextJoined,
        count: Math.max(0, nextCount),
        participants: nextParticipants
      });

      const message = updated.joined
        ? updated.count >= updated.minimum
          ? 'Katıldın. Plan kesinleşti!'
          : 'Plana katıldın.'
        : 'Plandan ayrıldın.';

      return { plan: updated, message };
    }
  };
}
