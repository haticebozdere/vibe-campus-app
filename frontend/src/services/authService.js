import {
  DEMO_ADMIN,
  DEMO_BUSINESS_SEED_AUTH,
  DEMO_STUDENT
} from '../data/seed.js';
import {
  ACCOUNT_STATUS,
  PERMISSIONS,
  ROLES,
  can,
  createGuestActor,
  getEffectivePermissions
} from '../core/auth/rbac.js';
import {
  createId,
  createValidationError,
  hashDemoSecret
} from '../core/utils/id.js';

function toPublicBusiness(business) {
  const approved = Boolean(business.approved);
  return {
    id: String(business.id),
    ownerUserId: business.ownerUserId ? String(business.ownerUserId) : `usr_${String(business.id)}`,
    name: String(business.name || ''),
    email: String(business.email || ''),
    location: String(business.location || ''),
    approved,
    status: approved ? ACCOUNT_STATUS.ACTIVE : ACCOUNT_STATUS.PENDING_APPROVAL
  };
}

function buildCanonicalUser(base) {
  const normalized = {
    id: base.id ? String(base.id) : null,
    role: base.role,
    status: base.status || ACCOUNT_STATUS.ACTIVE,
    displayName: String(base.displayName || ''),
    email: String(base.email || ''),
    authProvider: String(base.authProvider || 'demo_local'),
    businessId: base.businessId ? String(base.businessId) : null,
    clubIds: Array.isArray(base.clubIds) ? [...base.clubIds] : [],
    permissions: Array.isArray(base.permissions) ? [...base.permissions] : []
  };
  return {
    ...normalized,
    permissions: getEffectivePermissions(normalized)
  };
}

export function createAuthService(adapter) {
  async function readAuthMeta() {
    const raw = await adapter.getMeta('auth-meta', null);
    const extraPermissionsByUser = { ...(raw?.extraPermissionsByUser || {}) };
    const clubIdsByUser = { ...(raw?.clubIdsByUser || {}) };

    // Faz 2'den kalan eski `studentPermissions.event` bayrağıyla geriye dönük uyumluluk
    if (raw?.studentPermissions?.event && !Array.isArray(extraPermissionsByUser[DEMO_STUDENT.id])) {
      extraPermissionsByUser[DEMO_STUDENT.id] = [PERMISSIONS.EVENT_PUBLISH_CLUB];
      clubIdsByUser[DEMO_STUDENT.id] = [DEMO_STUDENT.defaultClubId];
    }

    if (!Array.isArray(extraPermissionsByUser[DEMO_STUDENT.id])) {
      extraPermissionsByUser[DEMO_STUDENT.id] = [];
    }
    if (!Array.isArray(clubIdsByUser[DEMO_STUDENT.id])) {
      clubIdsByUser[DEMO_STUDENT.id] = [];
    }

    return { extraPermissionsByUser, clubIdsByUser };
  }

  async function getUserExtraPermissions(userId = DEMO_STUDENT.id) {
    const meta = await readAuthMeta();
    return [...(meta.extraPermissionsByUser[userId] || [])];
  }

  async function getUserClubIds(userId = DEMO_STUDENT.id) {
    const meta = await readAuthMeta();
    return [...(meta.clubIdsByUser[userId] || [])];
  }

  return {
    async getCurrentUser() {
      const session = await adapter.getSession();
      if (!session) return createGuestActor();

      if (!String(session.authProvider || '').startsWith('demo_')) return buildCanonicalUser(session);

      if (session.role === ROLES.STUDENT) {
        const [extraPerms, clubIds] = await Promise.all([
          getUserExtraPermissions(session.id),
          getUserClubIds(session.id)
        ]);
        return buildCanonicalUser({
          ...session,
          clubIds,
          permissions: extraPerms
        });
      }

      if (session.role === ROLES.BUSINESS && session.businessId) {
        const biz = await adapter.getById('businesses', session.businessId);
        if (!biz) {
          await adapter.clearSession();
          return createGuestActor();
        }
        const pub = toPublicBusiness(biz);
        return buildCanonicalUser({
          id: pub.ownerUserId,
          role: ROLES.BUSINESS,
          status: pub.status,
          displayName: pub.name,
          email: pub.email,
          authProvider: session.authProvider || 'demo_local',
          businessId: pub.id,
          clubIds: [],
          permissions: []
        });
      }

      return buildCanonicalUser(session);
    },

    async getUserExtraPermissions(userId = DEMO_STUDENT.id) {
      return getUserExtraPermissions(userId);
    },

    async listBusinesses() {
      const items = await adapter.list('businesses');
      return items.map(toPublicBusiness);
    },

    async loginWithGoogle() {
      if (typeof adapter.signInWithGoogle !== 'function') {
        throw new Error('Google ile giriş şu anda yapılandırılmamış.');
      }
      return adapter.signInWithGoogle();
    },

    async loginStudent(identity, email) {
      const normalizedEmail = String(email || '').trim().toLowerCase();
      if (String(identity || '') !== DEMO_STUDENT.identity || normalizedEmail !== DEMO_STUDENT.email) {
        throw createValidationError('Demo öğrenci bilgileri hatalı.', 'email');
      }

      const [extraPerms, clubIds] = await Promise.all([
        getUserExtraPermissions(DEMO_STUDENT.id),
        getUserClubIds(DEMO_STUDENT.id)
      ]);

      const actor = buildCanonicalUser({
        id: DEMO_STUDENT.id,
        role: ROLES.STUDENT,
        status: ACCOUNT_STATUS.ACTIVE,
        displayName: DEMO_STUDENT.displayName,
        email: DEMO_STUDENT.email,
        authProvider: DEMO_STUDENT.authProvider,
        businessId: null,
        clubIds,
        permissions: extraPerms
      });

      const saved = await adapter.setSession(actor);
      return { actor: saved, message: 'Demo öğrenci oturumu açıldı.' };
    },

    async loginAdmin(identity, password) {
      if (String(identity || '') !== DEMO_ADMIN.identity || String(password || '') !== DEMO_ADMIN.password) {
        throw createValidationError('T.C. kimlik numarası veya demo parolası hatalı.', 'password');
      }

      const actor = buildCanonicalUser({
        id: DEMO_ADMIN.id,
        role: ROLES.ADMIN,
        status: ACCOUNT_STATUS.ACTIVE,
        displayName: DEMO_ADMIN.displayName,
        email: DEMO_ADMIN.email,
        authProvider: DEMO_ADMIN.authProvider,
        businessId: null,
        clubIds: [],
        permissions: []
      });

      const saved = await adapter.setSession(actor);
      return { actor: saved, message: 'Demo yönetici oturumu açıldı.' };
    },

    async loginBusiness(email, password) {
      const normalizedEmail = String(email || '').trim().toLowerCase();
      const rawPassword = String(password || '');
      const businesses = await adapter.list('businesses');
      const found = businesses.find((b) => String(b.email || '').toLowerCase() === normalizedEmail);

      if (!found) {
        throw createValidationError('İşletme e-postası veya şifre hatalı.', 'email');
      }

      let validPassword = false;
      if (found.passwordHash) {
        const incomingHash = await hashDemoSecret(rawPassword);
        validPassword = incomingHash === found.passwordHash;
      } else if (DEMO_BUSINESS_SEED_AUTH[normalizedEmail]) {
        validPassword = rawPassword === DEMO_BUSINESS_SEED_AUTH[normalizedEmail];
      }

      if (!validPassword) {
        throw createValidationError('İşletme e-postası veya şifre hatalı.', 'password');
      }

      const pub = toPublicBusiness(found);
      const actor = buildCanonicalUser({
        id: pub.ownerUserId,
        role: ROLES.BUSINESS,
        status: pub.status,
        displayName: pub.name,
        email: pub.email,
        authProvider: 'demo_local',
        businessId: pub.id,
        clubIds: [],
        permissions: []
      });

      const saved = await adapter.setSession(actor);
      return {
        actor: saved,
        approved: pub.approved,
        message: pub.approved ? 'İşletme oturumu açıldı.' : 'İşletme hesabı onay bekliyor.'
      };
    },

    async applyBusiness(payload) {
      const name = String(payload?.name || '').trim();
      const location = String(payload?.location || '').trim();
      const email = String(payload?.email || '').trim().toLowerCase();
      const password = String(payload?.password || '');

      if (!name) throw createValidationError('Başvuru bilgilerini tamamla.', 'name');
      if (!location) throw createValidationError('Başvuru bilgilerini tamamla.', 'location');
      if (!email) throw createValidationError('Başvuru bilgilerini tamamla.', 'email');
      if (password.length < 8) {
        throw createValidationError('Demo şifresi en az 8 karakter olmalıdır.', 'password');
      }

      const businesses = await adapter.list('businesses');
      if (businesses.some((b) => String(b.email || '').toLowerCase() === email) || email === DEMO_STUDENT.email) {
        throw createValidationError('Bu e-posta zaten kayıtlı.', 'email');
      }

      const passwordHash = await hashDemoSecret(password);
      const bizId = createId('biz');
      const ownerUserId = createId('usr_biz');
      const created = await adapter.create('businesses', {
        id: bizId,
        ownerUserId,
        name: name.slice(0, 70),
        location: location.slice(0, 120),
        email,
        passwordHash,
        approved: false,
        status: ACCOUNT_STATUS.PENDING_APPROVAL
      });

      const pub = toPublicBusiness(created);
      const actor = buildCanonicalUser({
        id: pub.ownerUserId,
        role: ROLES.BUSINESS,
        status: ACCOUNT_STATUS.PENDING_APPROVAL,
        displayName: pub.name,
        email: pub.email,
        authProvider: 'demo_local',
        businessId: pub.id,
        clubIds: [],
        permissions: []
      });

      const saved = await adapter.setSession(actor);
      return {
        actor: saved,
        business: pub,
        approved: false,
        message: 'İşletme hesabı onay bekliyor.'
      };
    },

    async logout() {
      await adapter.clearSession();
    },

    async toggleBusinessApproval(businessId, actor) {
      if (!can(actor, PERMISSIONS.ADMIN_APPROVE_BUSINESS)) {
        throw createValidationError('Yalnızca uygulama sahibi işletme onaylayabilir.');
      }
      const current = await adapter.getById('businesses', businessId);
      if (!current) {
        throw createValidationError('İşletme bulunamadı.');
      }
      const nextApproved = !current.approved;
      const updated = await adapter.update('businesses', current.id, {
        approved: nextApproved,
        status: nextApproved ? ACCOUNT_STATUS.ACTIVE : ACCOUNT_STATUS.PENDING_APPROVAL
      });
      return {
        business: toPublicBusiness(updated),
        message: 'İşletmenin yayın onayı güncellendi.'
      };
    },

    async toggleEventPermission(actor, targetUserId = DEMO_STUDENT.id) {
      if (!can(actor, PERMISSIONS.ADMIN_MANAGE_PERMISSIONS)) {
        throw createValidationError('Yalnızca uygulama sahibi yetki verebilir.');
      }
      const meta = await readAuthMeta();
      const currentPerms = new Set(meta.extraPermissionsByUser[targetUserId] || []);
      const hasEventPerm = currentPerms.has(PERMISSIONS.EVENT_PUBLISH_CLUB);

      if (hasEventPerm) {
        currentPerms.delete(PERMISSIONS.EVENT_PUBLISH_CLUB);
        meta.clubIdsByUser[targetUserId] = [];
      } else {
        currentPerms.add(PERMISSIONS.EVENT_PUBLISH_CLUB);
        meta.clubIdsByUser[targetUserId] = [DEMO_STUDENT.defaultClubId];
      }
      meta.extraPermissionsByUser[targetUserId] = Array.from(currentPerms);

      await adapter.setMeta('auth-meta', meta);
      const granted = !hasEventPerm;
      return {
        permissions: meta.extraPermissionsByUser[targetUserId],
        granted,
        message: granted ? 'Yayın yetkisi verildi.' : 'Yayın yetkisi kaldırıldı.'
      };
    }
  };
}
