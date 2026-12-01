export const ROLES = Object.freeze({
  GUEST: 'guest',
  STUDENT: 'student',
  BUSINESS: 'business',
  ADMIN: 'admin'
});

export const ACCOUNT_STATUS = Object.freeze({
  ACTIVE: 'active',
  PENDING_APPROVAL: 'pending_approval',
  SUSPENDED: 'suspended'
});

export const PERMISSIONS = Object.freeze({
  PLAN_CREATE: 'plan:create',
  PLAN_JOIN: 'plan:join',
  PLAN_EDIT_OWN: 'plan:edit_own',
  PLAN_DELETE_OWN: 'plan:delete_own',
  PULSE_CREATE: 'pulse:create',
  PULSE_VOTE: 'pulse:vote',
  LOST_FOUND_CREATE: 'lost_found:create',
  LOST_FOUND_DELETE_OWN: 'lost_found:delete_own',
  EVENT_JOIN: 'event:join',
  EVENT_PUBLISH_CLUB: 'event:publish_club',
  OFFER_SAVE: 'offer:save',
  OFFER_CREATE: 'offer:create',
  OFFER_EDIT_OWN: 'offer:edit_own',
  ADMIN_APPROVE_BUSINESS: 'admin:approve_business',
  ADMIN_MANAGE_PERMISSIONS: 'admin:manage_permissions'
});

const VALID_PERMISSIONS = new Set(Object.values(PERMISSIONS));

export const ROLE_BASE_PERMISSIONS = Object.freeze({
  [ROLES.GUEST]: Object.freeze([]),
  [ROLES.STUDENT]: Object.freeze([
    PERMISSIONS.PLAN_CREATE,
    PERMISSIONS.PLAN_JOIN,
    PERMISSIONS.PLAN_EDIT_OWN,
    PERMISSIONS.PLAN_DELETE_OWN,
    PERMISSIONS.PULSE_CREATE,
    PERMISSIONS.PULSE_VOTE,
    PERMISSIONS.LOST_FOUND_CREATE,
    PERMISSIONS.LOST_FOUND_DELETE_OWN,
    PERMISSIONS.EVENT_JOIN,
    PERMISSIONS.OFFER_SAVE
  ]),
  [ROLES.BUSINESS]: Object.freeze([
    PERMISSIONS.OFFER_CREATE,
    PERMISSIONS.OFFER_EDIT_OWN
  ]),
  [ROLES.ADMIN]: Object.freeze([
    PERMISSIONS.PLAN_CREATE,
    PERMISSIONS.PLAN_JOIN,
    PERMISSIONS.PULSE_CREATE,
    PERMISSIONS.PULSE_VOTE,
    PERMISSIONS.LOST_FOUND_CREATE,
    PERMISSIONS.EVENT_JOIN,
    PERMISSIONS.ADMIN_APPROVE_BUSINESS,
    PERMISSIONS.ADMIN_MANAGE_PERMISSIONS
  ])
});

export function createGuestActor() {
  return {
    id: null,
    role: ROLES.GUEST,
    status: ACCOUNT_STATUS.ACTIVE,
    displayName: 'Misafir',
    email: '',
    authProvider: 'guest',
    businessId: null,
    clubIds: [],
    permissions: []
  };
}

export function isAuthenticated(actor) {
  return Boolean(actor && actor.role && actor.role !== ROLES.GUEST);
}

/**
 * Kullanıcının rolü, hesap onay durumu ve ek izinlerine göre etkin izin listesini üretir.
 */
export function getEffectivePermissions(user) {
  if (!user || typeof user !== 'object') return [];
  const role = user.role;
  if (!role || role === ROLES.GUEST) return [];

  const status = user.status || ACCOUNT_STATUS.ACTIVE;
  if (status === ACCOUNT_STATUS.SUSPENDED) return [];

  if (role === ROLES.BUSINESS && status !== ACCOUNT_STATUS.ACTIVE) {
    return [];
  }

  const granted = new Set(ROLE_BASE_PERMISSIONS[role] || []);

  if (Array.isArray(user.permissions)) {
    for (const perm of user.permissions) {
      if (VALID_PERMISSIONS.has(perm)) {
        granted.add(perm);
      }
    }
  } else if (user.permissions && typeof user.permissions === 'object' && user.permissions.event) {
    granted.add(PERMISSIONS.EVENT_PUBLISH_CLUB);
  }

  return Array.from(granted).sort();
}

/**
 * Merkezi RBAC yetki kontrolü.
 * Rol, hesap durumu, ek izin ve kaynak sahipliği (creatorId / businessId) tek noktadan değerlendirilir.
 */
export function can(actor, permission, resource = null) {
  if (!isAuthenticated(actor)) return false;
  if (!VALID_PERMISSIONS.has(permission)) return false;

  const effective = getEffectivePermissions(actor);
  if (!effective.includes(permission)) return false;

  if (permission === PERMISSIONS.PLAN_EDIT_OWN || permission === PERMISSIONS.PLAN_DELETE_OWN ||
      permission === PERMISSIONS.LOST_FOUND_DELETE_OWN) {
    if (resource !== null && resource !== undefined) {
      return Boolean(
        actor.id &&
        resource.creatorId &&
        String(resource.creatorId) === String(actor.id)
      );
    }
  }

  if (permission === PERMISSIONS.OFFER_EDIT_OWN) {
    if (resource !== null && resource !== undefined) {
      return Boolean(
        actor.businessId &&
        resource.businessId &&
        String(resource.businessId) === String(actor.businessId)
      );
    }
  }

  return true;
}
