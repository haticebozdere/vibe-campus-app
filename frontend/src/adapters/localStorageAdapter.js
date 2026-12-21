import {
  DEMO_ADMIN,
  DEMO_STUDENT,
  createDefaultAuthMeta,
  createDefaultBusinesses,
  createDefaultEvents,
  createDefaultLostItems,
  createDefaultOffers,
  createDefaultPlans,
  createDefaultPulse
} from '../data/seed.js';
import {
  ACCOUNT_STATUS,
  PERMISSIONS,
  ROLES,
  getEffectivePermissions
} from '../core/auth/rbac.js';
import { createId } from '../core/utils/id.js';

export const STORAGE_KEYS = Object.freeze({
  plans: 'vibe_plans_v5',
  pulse: 'vibe_pulse_v1',
  'lost-found': 'vibe_lost_found_v1',
  events: 'vibe_events_v1',
  offers: 'vibe_offers_v1',
  businesses: 'vibe_businesses_v1',
  'auth-meta': 'vibe_auth_meta_v1',
  session: 'vibe_session_v1'
});

const ALLOWED_SESSION_ROLES = new Set([ROLES.STUDENT, ROLES.ADMIN, ROLES.BUSINESS]);
const ALLOWED_STATUSES = new Set(Object.values(ACCOUNT_STATUS));

function clone(value) {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value));
}

function resolveFallbackUserId(raw) {
  if (raw.id) return String(raw.id);
  if (raw.role === ROLES.STUDENT) return DEMO_STUDENT.id;
  if (raw.role === ROLES.ADMIN) return DEMO_ADMIN.id;
  if (raw.role === ROLES.BUSINESS && raw.businessId) {
    return `usr_${String(raw.businessId)}`;
  }
  return createId('usr');
}

/**
 * Kanonik oturum DTO'sunu üretir; parola, T.C. kimlik veya hash alanlarını kesin arındırır.
 * Faz 2'den kalan eski oturum kayıtlarını (`name`, `{ event: true }`) geriye dönük uyumlu yükseltir.
 */
export function sanitizeSession(raw) {
  if (!raw || typeof raw !== 'object' || !ALLOWED_SESSION_ROLES.has(raw.role)) {
    return null;
  }

  const status = ALLOWED_STATUSES.has(raw.status) ? raw.status : ACCOUNT_STATUS.ACTIVE;
  const displayName = String(raw.displayName || raw.name || '');
  const businessId = raw.businessId ? String(raw.businessId) : null;
  const clubIds = Array.isArray(raw.clubIds)
    ? raw.clubIds.map((c) => String(c)).filter(Boolean)
    : raw.permissions && typeof raw.permissions === 'object' && raw.permissions.event
      ? [DEMO_STUDENT.defaultClubId]
      : [];

  let extraPerms = [];
  if (Array.isArray(raw.permissions)) {
    extraPerms = raw.permissions.map((p) => String(p));
  } else if (raw.permissions && typeof raw.permissions === 'object' && raw.permissions.event) {
    extraPerms = [PERMISSIONS.EVENT_PUBLISH_CLUB];
  }

  const normalizedBase = {
    id: resolveFallbackUserId(raw),
    role: raw.role,
    status,
    displayName,
    email: raw.email ? String(raw.email) : '',
    authProvider: raw.authProvider
      ? String(raw.authProvider)
      : raw.role === ROLES.STUDENT
        ? 'demo_sso'
        : 'demo_local',
    businessId,
    clubIds,
    permissions: extraPerms
  };

  return {
    ...normalizedBase,
    permissions: getEffectivePermissions(normalizedBase)
  };
}

export function createLocalStorageAdapter({
  storage = typeof globalThis !== 'undefined' ? globalThis.localStorage : null,
  nowProvider = () => new Date()
} = {}) {
  const memoryFallback = new Map();

  const seedFactories = {
    plans: () => createDefaultPlans(nowProvider()),
    pulse: () => createDefaultPulse(),
    'lost-found': () => createDefaultLostItems(),
    events: () => createDefaultEvents(),
    offers: () => createDefaultOffers(),
    businesses: () => createDefaultBusinesses(),
    'auth-meta': () => createDefaultAuthMeta()
  };

  function resolveKey(resource) {
    return STORAGE_KEYS[resource] || `vibe_${resource}_v1`;
  }

  function safeReadRaw(key) {
    if (storage && typeof storage.getItem === 'function') {
      try {
        return storage.getItem(key);
      } catch {
        return memoryFallback.has(key) ? memoryFallback.get(key) : null;
      }
    }
    return memoryFallback.has(key) ? memoryFallback.get(key) : null;
  }

  function safeWriteRaw(key, serialized) {
    memoryFallback.set(key, serialized);
    if (storage && typeof storage.setItem === 'function') {
      try {
        storage.setItem(key, serialized);
      } catch {
        // Gizli mod veya kota aşımında bellek yedeğiyle kesintisiz devam et
      }
    }
  }

  function safeRemoveRaw(key) {
    memoryFallback.delete(key);
    if (storage && typeof storage.removeItem === 'function') {
      try {
        storage.removeItem(key);
      } catch {
        // Yoksay
      }
    }
  }

  function readCollectionSync(resource) {
    const key = resolveKey(resource);
    const raw = safeReadRaw(key);
    if (raw !== null && raw !== undefined) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return clone(parsed);
        }
      } catch {
        // Bozuk JSON güvenli başlangıç verisine döner
      }
    }
    const factory = seedFactories[resource];
    const seeded = factory ? factory() : [];
    return clone(seeded);
  }

  function writeCollectionSync(resource, items) {
    const key = resolveKey(resource);
    safeWriteRaw(key, JSON.stringify(items));
  }

  function migrateLegacyPulse() {
    const key = 'vibe_custom_pulse_posts_v1';
    const raw = safeReadRaw(key);
    if (!raw) return;
    let legacy;
    try {
      legacy = JSON.parse(raw);
    } catch {
      return;
    }
    if (!Array.isArray(legacy)) return;
    const current = readCollectionSync('pulse');
    const seen = new Set(current.map((item) => String(item.id)));
    const migrated = legacy.filter((item) => {
      if (!item?.id || seen.has(String(item.id))) return false;
      seen.add(String(item.id));
      return true;
    });
    if (migrated.length) writeCollectionSync('pulse', [...migrated, ...current]);
    // Keep the legacy key as backup; IDs prevent duplicate imports.
  }

  migrateLegacyPulse();

  return {
    async list(resource) {
      return readCollectionSync(resource);
    },

    async getById(resource, id) {
      const items = readCollectionSync(resource);
      const found = items.find((item) => String(item?.id) === String(id));
      return found ? clone(found) : null;
    },

    async create(resource, payload) {
      const items = readCollectionSync(resource);
      const record = {
        ...clone(payload),
        id: payload?.id ? String(payload.id) : createId(resource.replace(/[^a-z0-9]/gi, '_'))
      };
      items.unshift(record);
      writeCollectionSync(resource, items);
      return clone(record);
    },

    async update(resource, id, patch) {
      const items = readCollectionSync(resource);
      const idx = items.findIndex((item) => String(item?.id) === String(id));
      if (idx === -1) return null;
      const updated = { ...items[idx], ...clone(patch), id: items[idx].id };
      items[idx] = updated;
      writeCollectionSync(resource, items);
      return clone(updated);
    },

    async remove(resource, id) {
      const items = readCollectionSync(resource);
      const next = items.filter((item) => String(item?.id) !== String(id));
      if (next.length === items.length) return false;
      writeCollectionSync(resource, next);
      return true;
    },

    async replaceAll(resource, items) {
      writeCollectionSync(resource, clone(Array.isArray(items) ? items : []));
    },

    async getMeta(key, fallback = null) {
      const storageKey = resolveKey(key);
      const raw = safeReadRaw(storageKey);
      if (raw !== null && raw !== undefined) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return clone(parsed);
          }
        } catch {
          // Bozuk meta güvenli varsayılana döner
        }
      }
      if (fallback !== null) return clone(fallback);
      const factory = seedFactories[key];
      return factory ? clone(factory()) : null;
    },

    async setMeta(key, value) {
      const storageKey = resolveKey(key);
      safeWriteRaw(storageKey, JSON.stringify(value));
    },

    async getSession() {
      const raw = safeReadRaw(STORAGE_KEYS.session);
      if (!raw) return null;
      try {
        return sanitizeSession(JSON.parse(raw));
      } catch {
        return null;
      }
    },

    async setSession(session) {
      const safe = sanitizeSession(session);
      if (!safe) {
        safeRemoveRaw(STORAGE_KEYS.session);
        return null;
      }
      safeWriteRaw(STORAGE_KEYS.session, JSON.stringify(safe));
      return clone(safe);
    },

    async clearSession() {
      safeRemoveRaw(STORAGE_KEYS.session);
    }
  };
}
