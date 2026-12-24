import {
  ACCOUNT_STATUS,
  ROLES,
  getEffectivePermissions
} from '../core/auth/rbac.js';
import { createId } from '../core/utils/id.js';
import {
  createLocalStorageAdapter,
  sanitizeSession
} from './localStorageAdapter.js';
import { getSupabaseClient } from './supabaseClient.js';

const DEMO_PREFIX = 'vibe_demo_';

const TABLE_BY_RESOURCE = Object.freeze({
  plans: 'plans',
  pulse: 'pulse_posts',
  'lost-found': 'lost_found_items',
  events: 'club_events',
  offers: 'business_offers',
  businesses: 'businesses'
});

const INTERACTION_TYPE_BY_RESOURCE = Object.freeze({
  plans: 'plan_join',
  pulse: 'pulse_vote',
  events: 'event_join',
  offers: 'offer_save'
});

function createPrefixedStorage(baseStorage) {
  const memory = new Map();
  return {
    getItem(key) {
      const k = `${DEMO_PREFIX}${key}`;
      if (baseStorage && typeof baseStorage.getItem === 'function') {
        try {
          return baseStorage.getItem(k);
        } catch {
          return memory.has(k) ? memory.get(k) : null;
        }
      }
      return memory.has(k) ? memory.get(k) : null;
    },
    setItem(key, value) {
      const k = `${DEMO_PREFIX}${key}`;
      const v = String(value);
      memory.set(k, v);
      if (baseStorage && typeof baseStorage.setItem === 'function') {
        try {
          baseStorage.setItem(k, v);
        } catch {
          // Gizli mod veya kota aşımında bellek yedeği devrede kalır
        }
      }
    },
    removeItem(key) {
      const k = `${DEMO_PREFIX}${key}`;
      memory.delete(k);
      if (baseStorage && typeof baseStorage.removeItem === 'function') {
        try {
          baseStorage.removeItem(k);
        } catch {
          // Yoksay
        }
      }
    }
  };
}

function formatRelativeAge(isoString, nowMs = Date.now()) {
  if (!isoString) return 'Az önce';
  const createdMs = Date.parse(isoString);
  if (!Number.isFinite(createdMs)) return 'Az önce';
  const diffMin = Math.max(0, Math.floor((nowMs - createdMs) / 60000));
  if (diffMin < 1) return 'Az önce';
  if (diffMin < 60) return `${diffMin} dk önce`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} sa önce`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} gün önce`;
}

function mapProfileToAuthUser(user, profile) {
  if (!user?.id) return null;

  const email = String(profile?.email || user.email || '');
  const metaName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    (email ? email.split('@')[0] : 'Kampüs Öğrencisi');

  const displayName = String(profile?.display_name || metaName || 'Kampüs Öğrencisi').trim();
  const role = profile?.role || ROLES.STUDENT;
  const status = profile?.status || ACCOUNT_STATUS.ACTIVE;
  const authProvider = String(
    profile?.auth_provider || user.app_metadata?.provider || 'google'
  );
  const businessId = profile?.business_id ? String(profile.business_id) : null;
  const clubIds = Array.isArray(profile?.club_ids) ? profile.club_ids.map(String) : [];
  const extraPerms = Array.isArray(profile?.extra_permissions)
    ? profile.extra_permissions.map(String)
    : [];

  return sanitizeSession({
    id: String(user.id),
    role,
    status,
    displayName,
    email,
    authProvider,
    businessId,
    clubIds,
    permissions: getEffectivePermissions({
      role,
      status,
      permissions: extraPerms
    })
  });
}

function mapRowToDto(resource, row, { currentUserId = null, interactedIds = new Set(), nowMs = Date.now() } = {}) {
  if (!row) return null;
  const id = String(row.id);

  if (resource === 'plans') {
    const creatorId = row.creator_id ? String(row.creator_id) : null;
    const participants = Array.isArray(row.participants) ? row.participants.map(String) : [];
    return {
      id,
      creatorId,
      creator: String(row.creator || 'Kampüs Öğrencisi'),
      category: String(row.category || 'Diğer'),
      title: String(row.title || ''),
      date: String(row.date || ''),
      time: String(row.time || ''),
      place: String(row.place || ''),
      description: String(row.description || ''),
      participants,
      count: Number.isFinite(Number(row.count)) ? Number(row.count) : participants.length,
      minimum: Number.isFinite(Number(row.minimum)) ? Number(row.minimum) : 2,
      joined: interactedIds.has(id),
      owner: Boolean(currentUserId && creatorId && creatorId === currentUserId),
      updated: Boolean(row.updated)
    };
  }

  if (resource === 'pulse') {
    const parsedTs = row.created_at ? Date.parse(row.created_at) : NaN;
    return {
      id,
      creatorId: row.creator_id ? String(row.creator_id) : null,
      place: String(row.place || ''),
      category: String(row.category || 'Yoğunluk'),
      status: String(row.status || 'Sakin'),
      note: String(row.note || ''),
      updatedAtMs: Number.isFinite(parsedTs) ? parsedTs : nowMs,
      age: formatRelativeAge(row.created_at, nowMs),
      votes: Number.isFinite(Number(row.votes)) ? Number(row.votes) : 0,
      voted: interactedIds.has(id)
    };
  }

  if (resource === 'lost-found') {
    return {
      id,
      creatorId: row.creator_id ? String(row.creator_id) : null,
      kind: row.kind === 'found' ? 'found' : 'lost',
      title: String(row.title || ''),
      location: String(row.location || ''),
      detail: String(row.detail || '')
    };
  }

  if (resource === 'events') {
    return {
      id,
      creatorId: row.creator_id ? String(row.creator_id) : null,
      clubId: String(row.club_id || 'club_photography'),
      club: String(row.club || 'Fotoğrafçılık Kulübü'),
      schedule: String(row.schedule || ''),
      title: String(row.title || ''),
      detail: String(row.detail || ''),
      participantCount: Number.isFinite(Number(row.participant_count)) ? Number(row.participant_count) : 0,
      joined: interactedIds.has(id),
      featured: Boolean(row.featured)
    };
  }

  if (resource === 'offers') {
    return {
      id,
      businessId: String(row.business_id || ''),
      creatorId: row.creator_id ? String(row.creator_id) : null,
      title: String(row.title || ''),
      detail: String(row.detail || ''),
      saved: interactedIds.has(id)
    };
  }

  if (resource === 'businesses') {
    return {
      id,
      ownerUserId: row.owner_user_id ? String(row.owner_user_id) : null,
      name: String(row.name || ''),
      email: String(row.email || ''),
      location: String(row.location || ''),
      approved: Boolean(row.approved),
      status: String(row.status || ACCOUNT_STATUS.PENDING_APPROVAL)
    };
  }

  return { ...row, id };
}

function mapCreatePayloadToRow(resource, payload, currentUserId) {
  const id = payload?.id ? String(payload.id) : createId(resource.replace(/[^a-z0-9]/gi, '_'));

  if (resource === 'plans') {
    // joined === true ise user_interactions INSERT trigger'ı count ve participants'ı atomik günceller
    const initialCount = payload.joined ? 0 : (Number(payload.count) || 0);
    const initialParticipants = payload.joined
      ? []
      : (Array.isArray(payload.participants) ? payload.participants : []);
    return {
      id,
      creator_id: currentUserId,
      creator: String(payload.creator || 'Kampüs Öğrencisi'),
      category: String(payload.category || 'Diğer'),
      title: String(payload.title || ''),
      date: String(payload.date || ''),
      time: String(payload.time || ''),
      place: String(payload.place || ''),
      description: String(payload.description || ''),
      participants: initialParticipants,
      count: initialCount,
      minimum: Number(payload.minimum) || 2,
      updated: Boolean(payload.updated)
    };
  }

  if (resource === 'pulse') {
    return {
      id,
      creator_id: currentUserId,
      place: String(payload.place || ''),
      category: String(payload.category || 'Yoğunluk'),
      status: String(payload.status || 'Sakin'),
      note: String(payload.note || ''),
      votes: Number(payload.votes) || 0
    };
  }

  if (resource === 'lost-found') {
    return {
      id,
      creator_id: currentUserId,
      kind: payload.kind === 'found' ? 'found' : 'lost',
      title: String(payload.title || ''),
      location: String(payload.location || ''),
      detail: String(payload.detail || '')
    };
  }

  if (resource === 'events') {
    return {
      id,
      creator_id: currentUserId,
      club_id: String(payload.clubId || 'club_photography'),
      club: String(payload.club || 'Fotoğrafçılık Kulübü'),
      schedule: String(payload.schedule || ''),
      title: String(payload.title || ''),
      detail: String(payload.detail || ''),
      participant_count: Number(payload.participantCount) || 0,
      featured: Boolean(payload.featured)
    };
  }

  if (resource === 'offers') {
    return {
      id,
      business_id: String(payload.businessId || ''),
      creator_id: currentUserId,
      title: String(payload.title || ''),
      detail: String(payload.detail || '')
    };
  }

  if (resource === 'businesses') {
    return {
      id,
      owner_user_id: currentUserId,
      name: String(payload.name || ''),
      email: String(payload.email || ''),
      location: String(payload.location || ''),
      approved: Boolean(payload.approved),
      status: String(payload.status || ACCOUNT_STATUS.PENDING_APPROVAL)
    };
  }

  return { id, ...payload };
}

function mapPatchToRow(resource, patch) {
  const row = {};
  if (resource === 'plans') {
    if ('category' in patch) row.category = patch.category;
    if ('title' in patch) row.title = patch.title;
    if ('date' in patch) row.date = patch.date;
    if ('time' in patch) row.time = patch.time;
    if ('place' in patch) row.place = patch.place;
    if ('description' in patch) row.description = patch.description;
    if ('minimum' in patch) row.minimum = Number(patch.minimum);
    if ('updated' in patch) row.updated = Boolean(patch.updated);
    return row;
  }

  if (resource === 'offers') {
    if ('title' in patch) row.title = patch.title;
    if ('detail' in patch) row.detail = patch.detail;
    return row;
  }

  if (resource === 'businesses') {
    if ('approved' in patch) row.approved = Boolean(patch.approved);
    if ('status' in patch) row.status = patch.status;
    if ('name' in patch) row.name = patch.name;
    if ('location' in patch) row.location = patch.location;
    return row;
  }

  if (resource === 'events') {
    if ('title' in patch) row.title = patch.title;
    if ('detail' in patch) row.detail = patch.detail;
    if ('schedule' in patch) row.schedule = patch.schedule;
    if ('featured' in patch) row.featured = Boolean(patch.featured);
    return row;
  }

  return { ...patch };
}

function isInteractionOnlyPatch(resource, patch) {
  if (!patch || typeof patch !== 'object') return false;
  if (resource === 'plans') {
    return 'joined' in patch && !('title' in patch) && !('date' in patch) && !('place' in patch);
  }
  if (resource === 'pulse') {
    return 'voted' in patch && !('note' in patch) && !('place' in patch);
  }
  if (resource === 'events') {
    return 'joined' in patch && !('title' in patch) && !('detail' in patch);
  }
  if (resource === 'offers') {
    return 'saved' in patch && !('title' in patch) && !('detail' in patch);
  }
  return false;
}

export function createSupabaseAdapter({
  supabase = getSupabaseClient(),
  storage = typeof globalThis !== 'undefined' ? globalThis.localStorage : null,
  nowProvider = () => new Date()
} = {}) {
  const demoStorage = createPrefixedStorage(storage);
  const demoAdapter = createLocalStorageAdapter({ storage: demoStorage, nowProvider });

  async function getLiveSupabaseUser() {
    if (!supabase?.auth?.getSession) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data?.session?.user) return null;
    return data.session.user;
  }

  async function resolveSupabaseAuthUser(user) {
    if (!user?.id) return null;
    let profile = null;
    if (typeof supabase?.from === 'function') {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      profile = data || null;
    }
    return mapProfileToAuthUser(user, profile);
  }

  async function isDemoModeActive() {
    const liveUser = await getLiveSupabaseUser();
    if (liveUser) return false;
    const demoSession = await demoAdapter.getSession();
    return Boolean(demoSession && String(demoSession.authProvider || '').startsWith('demo_'));
  }

  async function fetchInteractedIds(userId, resource) {
    const interactionType = INTERACTION_TYPE_BY_RESOURCE[resource];
    if (!interactionType || !userId || typeof supabase?.from !== 'function') {
      return new Set();
    }
    const { data, error } = await supabase
      .from('user_interactions')
      .select('resource_id')
      .eq('user_id', userId)
      .eq('resource_type', interactionType);
    if (error || !Array.isArray(data)) return new Set();
    return new Set(data.map((item) => String(item.resource_id)));
  }

  async function toggleUserInteraction(userId, actorName, resource, resourceId, active) {
    const interactionType = INTERACTION_TYPE_BY_RESOURCE[resource];
    if (!interactionType) return;

    if (active) {
      const { error } = await supabase
        .from('user_interactions')
        .upsert(
          {
            user_id: userId,
            resource_type: interactionType,
            resource_id: String(resourceId),
            actor_name: String(actorName || '')
          },
          { onConflict: 'user_id,resource_type,resource_id' }
        );
      if (error) {
        throw new Error(`Etkileşim kaydedilemedi: ${error.message}`);
      }
    } else {
      const { error } = await supabase
        .from('user_interactions')
        .delete()
        .eq('user_id', userId)
        .eq('resource_type', interactionType)
        .eq('resource_id', String(resourceId));
      if (error) {
        throw new Error(`Etkileşim kaldırılamadı: ${error.message}`);
      }
    }
  }

  const adapter = {
    async list(resource) {
      if (await isDemoModeActive()) {
        return demoAdapter.list(resource);
      }
      const liveUser = await getLiveSupabaseUser();
      if (!liveUser) {
        return resource === 'businesses' ? demoAdapter.list(resource) : [];
      }
      if (!supabase) return [];

      const table = TABLE_BY_RESOURCE[resource];
      if (!table) return [];

      const { data, error } = await supabase
        .from(table)
        .select('*')
        .order('created_at', { ascending: false });
      if (error || !Array.isArray(data)) {
        if (error) throw new Error(`Veriler yüklenemedi (${resource}): ${error.message}`);
        return [];
      }

      const interactedIds = await fetchInteractedIds(liveUser.id, resource);
      const nowMs = nowProvider().getTime();
      return data.map((row) =>
        mapRowToDto(resource, row, { currentUserId: liveUser.id, interactedIds, nowMs })
      );
    },

    async getById(resource, id) {
      if (await isDemoModeActive()) {
        return demoAdapter.getById(resource, id);
      }
      const liveUser = await getLiveSupabaseUser();
      if (!liveUser) {
        return resource === 'businesses' ? demoAdapter.getById(resource, id) : null;
      }
      if (!supabase) return null;

      const table = TABLE_BY_RESOURCE[resource];
      if (!table) return null;

      const { data, error } = await supabase
        .from(table)
        .select('*')
        .eq('id', String(id))
        .maybeSingle();
      if (error) throw new Error(`Kayıt okunamadı (${resource}): ${error.message}`);
      if (!data) return null;

      const interactedIds = await fetchInteractedIds(liveUser.id, resource);
      const nowMs = nowProvider().getTime();
      return mapRowToDto(resource, data, { currentUserId: liveUser.id, interactedIds, nowMs });
    },

    async create(resource, payload) {
      if (await isDemoModeActive()) {
        return demoAdapter.create(resource, payload);
      }
      const liveUser = await getLiveSupabaseUser();
      if (!liveUser && resource === 'businesses') {
        return demoAdapter.create(resource, payload);
      }
      if (!liveUser || !supabase) {
        throw new Error('Kayıt oluşturmak için geçerli bir oturum gerekli.');
      }

      const table = TABLE_BY_RESOURCE[resource];
      if (!table) {
        throw new Error(`Bilinmeyen kaynak: ${resource}`);
      }

      const row = mapCreatePayloadToRow(resource, payload, liveUser.id);
      let { data, error } = await supabase
        .from(table)
        .insert(row)
        .select('*')
        .single();

      if (error && resource === 'pulse' && /column|schema cache/i.test(String(error.message || ''))) {
        const fallbackRow = {
          id: row.id,
          creator_id: row.creator_id,
          place: row.place,
          note: row.note,
          votes: row.votes
        };
        ({ data, error } = await supabase
          .from(table)
          .insert(fallbackRow)
          .select('*')
          .single());
      }
      if (error) throw new Error(`Kayıt oluşturulamadı (${resource}): ${error.message}`);

      if (resource === 'plans' && payload?.joined) {
        const actorName = payload.creator || liveUser.user_metadata?.full_name || 'Kampüs Öğrencisi';
        await toggleUserInteraction(liveUser.id, actorName, 'plans', data.id, true);
        return adapter.getById('plans', data.id);
      }

      const interactedIds = await fetchInteractedIds(liveUser.id, resource);
      const nowMs = nowProvider().getTime();
      return mapRowToDto(resource, data, { currentUserId: liveUser.id, interactedIds, nowMs });
    },

    async update(resource, id, patch) {
      if (await isDemoModeActive()) {
        return demoAdapter.update(resource, id, patch);
      }
      const liveUser = await getLiveSupabaseUser();
      if (!liveUser || !supabase) {
        throw new Error('Güncelleme için geçerli bir oturum gerekli.');
      }

      const table = TABLE_BY_RESOURCE[resource];
      if (!table) return null;

      if (isInteractionOnlyPatch(resource, patch)) {
        const active =
          resource === 'pulse'
            ? Boolean(patch.voted)
            : resource === 'offers'
              ? Boolean(patch.saved)
              : Boolean(patch.joined);
        const authUser = await resolveSupabaseAuthUser(liveUser);
        const actorName = authUser?.displayName || liveUser.user_metadata?.full_name || 'Kampüs Öğrencisi';
        await toggleUserInteraction(liveUser.id, actorName, resource, id, active);
        return adapter.getById(resource, id);
      }

      const rowPatch = mapPatchToRow(resource, patch);
      const { data, error } = await supabase
        .from(table)
        .update(rowPatch)
        .eq('id', String(id))
        .select('*')
        .maybeSingle();
      if (error) throw new Error(`Kayıt güncellenemedi (${resource}): ${error.message}`);
      if (!data) return null;

      const interactedIds = await fetchInteractedIds(liveUser.id, resource);
      const nowMs = nowProvider().getTime();
      return mapRowToDto(resource, data, { currentUserId: liveUser.id, interactedIds, nowMs });
    },

    async remove(resource, id) {
      if (await isDemoModeActive()) {
        return demoAdapter.remove(resource, id);
      }
      const liveUser = await getLiveSupabaseUser();
      if (!liveUser || !supabase) return false;

      const table = TABLE_BY_RESOURCE[resource];
      if (!table) return false;

      const { error } = await supabase
        .from(table)
        .delete()
        .eq('id', String(id));
      if (error) throw new Error(`Kayıt silinemedi (${resource}): ${error.message}`);
      return true;
    },

    async replaceAll(resource, items) {
      if (await isDemoModeActive()) {
        return demoAdapter.replaceAll(resource, items);
      }
      // Supabase modunda planService.pruneExpired() RLS hatası fırlatmaması için güvenli no-op (Red-Team L3)
      return;
    },

    async getMeta(key, fallback = null) {
      if (await isDemoModeActive()) {
        return demoAdapter.getMeta(key, fallback);
      }
      return fallback;
    },

    async setMeta(key, value) {
      if (await isDemoModeActive()) {
        return demoAdapter.setMeta(key, value);
      }
      return;
    },

    async getSession() {
      const liveUser = await getLiveSupabaseUser();
      if (liveUser) {
        return resolveSupabaseAuthUser(liveUser);
      }
      const demoSession = await demoAdapter.getSession();
      if (demoSession && String(demoSession.authProvider || '').startsWith('demo_')) {
        return demoSession;
      }
      return null;
    },

    async setSession(session) {
      const safe = sanitizeSession(session);
      if (!safe) {
        await demoAdapter.clearSession();
        return null;
      }
      if (String(safe.authProvider || '').startsWith('demo_')) {
        return demoAdapter.setSession(safe);
      }
      return safe;
    },

    async clearSession() {
      await demoAdapter.clearSession();
      if (supabase?.auth?.signOut) {
        await supabase.auth.signOut();
      }
    },

    // --- Opsiyonel OAuth 2.0 / OIDC PKCE Yardımcıları (L10: 11 zorunlu metoda ek) ---

    async signInWithGoogle({ redirectTo } = {}) {
      if (!supabase?.auth?.signInWithOAuth) {
        throw new Error('Supabase istemcisi yapılandırılmamış.');
      }
      await demoAdapter.clearSession();
      const defaultRedirect =
        typeof globalThis !== 'undefined' && globalThis.location
          ? `${globalThis.location.origin}${globalThis.location.pathname}`
          : undefined;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectTo || defaultRedirect,
          queryParams: {
            prompt: 'select_account'
          }
        }
      });

      if (error) {
        throw new Error(`Google ile giriş başlatılamadı: ${error.message}`);
      }
      return data;
    },

    onAuthStateChange(callback) {
      if (!supabase?.auth?.onAuthStateChange || typeof callback !== 'function') {
        return () => {};
      }
      const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
        const authUser = session?.user ? await resolveSupabaseAuthUser(session.user) : null;
        callback(event, authUser);
      });
      return () => {
        data?.subscription?.unsubscribe?.();
      };
    },

    consumeOAuthRedirectResult(
      locationLike = typeof globalThis !== 'undefined' ? globalThis.location : null,
      historyLike = typeof globalThis !== 'undefined' ? globalThis.history : null
    ) {
      if (!locationLike) {
        return { status: 'none', error: null, message: null };
      }

      const search = String(locationLike.search || '');
      const hash = String(locationLike.hash || '');
      const pathname = String(locationLike.pathname || '/');

      const searchParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
      const hashBody = hash.startsWith('#') ? hash.slice(1) : hash;
      const hashParams = hashBody.includes('=') ? new URLSearchParams(hashBody) : new URLSearchParams();

      const error = searchParams.get('error') || hashParams.get('error');
      const errorDescription =
        searchParams.get('error_description') || hashParams.get('error_description') || '';
      const hasPkceCode = searchParams.has('code');
      const hasTokenFragment = hashParams.has('access_token') || hashParams.has('refresh_token');

      const cleanUrl = (targetHash) => {
        if (historyLike && typeof historyLike.replaceState === 'function') {
          const title = typeof globalThis !== 'undefined' && globalThis.document ? globalThis.document.title : '';
          historyLike.replaceState({}, title, `${pathname}${targetHash}`);
        }
      };

      if (error) {
        cleanUrl('#login');
        const isCancel =
          error === 'access_denied' ||
          /cancel|denied/i.test(String(errorDescription));
        return {
          status: isCancel ? 'cancelled' : 'error',
          error: String(error),
          errorDescription: String(errorDescription),
          message: 'Google ile giriş iptal edildi. Tekrar deneyebilir veya diğer giriş seçeneklerini kullanabilirsin.'
        };
      }

      if (hasPkceCode || hasTokenFragment) {
        cleanUrl('#home');
        return {
          status: 'ok',
          error: null,
          errorDescription: '',
          message: null
        };
      }

      return { status: 'none', error: null, errorDescription: '', message: null };
    }
  };

  return adapter;
}
