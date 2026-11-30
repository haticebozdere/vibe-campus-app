/**
 * Sprint 3 PostgreSQL + REST API + Kurumsal SSO Adapter Sözleşme İskeleti.
 *
 * Mevcut fazda aktif değildir; backend hazır olduğunda `src/main.js` içinde
 * `createLocalStorageAdapter()` yerine `createApiAdapter({ baseUrl })` enjekte edilir.
 * Tüm oturum çerezleri (`HttpOnly`) ve parola hashleme backend sorumluluğundadır.
 */
export const API_ENDPOINTS = Object.freeze({
  auth: Object.freeze({
    sso: '/api/auth/sso',
    login: '/api/auth/login',
    me: '/api/auth/me',
    logout: '/api/auth/logout',
    businessApply: '/api/auth/business/apply'
  }),
  admin: Object.freeze({
    businesses: '/api/admin/businesses',
    businessApproval: (businessId) => `/api/admin/businesses/${encodeURIComponent(businessId)}/approval`,
    userPermissions: (userId) => `/api/admin/users/${encodeURIComponent(userId)}/permissions`
  }),
  resources: Object.freeze({
    plans: '/api/plans',
    planById: (id) => `/api/plans/${encodeURIComponent(id)}`,
    planJoin: (id) => `/api/plans/${encodeURIComponent(id)}/join`,
    pulse: '/api/pulse',
    pulseVote: (id) => `/api/pulse/${encodeURIComponent(id)}/vote`,
    'lost-found': '/api/lost-found',
    events: '/api/events',
    eventJoin: (id) => `/api/events/${encodeURIComponent(id)}/join`,
    offers: '/api/offers',
    offerById: (id) => `/api/offers/${encodeURIComponent(id)}`,
    offerSave: (id) => `/api/offers/${encodeURIComponent(id)}/save`,
    businesses: '/api/admin/businesses'
  })
});

export function createApiAdapter({ baseUrl = '', fetchImpl = globalThis.fetch } = {}) {
  const notImplemented = (method, endpointHint) => async () => {
    throw new Error(
      `apiAdapter.${method} (${baseUrl}${endpointHint}) Sprint 3 PostgreSQL + SSO backend entegrasyonunda etkinleştirilecektir.`
    );
  };

  return {
    endpoints: API_ENDPOINTS,
    fetchImpl,

    // StorageAdapter temel CRUD sözleşmesi
    list: notImplemented('list', '/api/:resource'),
    getById: notImplemented('getById', '/api/:resource/:id'),
    create: notImplemented('create', '/api/:resource'),
    update: notImplemented('update', '/api/:resource/:id'),
    remove: notImplemented('remove', '/api/:resource/:id'),
    replaceAll: notImplemented('replaceAll', '/api/:resource (sunucu tarafı yönetilir)'),
    getMeta: notImplemented('getMeta', API_ENDPOINTS.auth.me),
    setMeta: notImplemented('setMeta', '/api/admin/users/:id/permissions'),
    getSession: notImplemented('getSession', API_ENDPOINTS.auth.me),
    setSession: notImplemented('setSession', API_ENDPOINTS.auth.login),
    clearSession: notImplemented('clearSession', API_ENDPOINTS.auth.logout),

    // Sprint 3 Auth / SSO / Admin genişletme sözleşmesi
    loginWithSso: notImplemented('loginWithSso', API_ENDPOINTS.auth.sso),
    loginWithCredentials: notImplemented('loginWithCredentials', API_ENDPOINTS.auth.login),
    applyBusiness: notImplemented('applyBusiness', API_ENDPOINTS.auth.businessApply),
    updateBusinessApproval: notImplemented('updateBusinessApproval', '/api/admin/businesses/:id/approval'),
    updateUserPermissions: notImplemented('updateUserPermissions', '/api/admin/users/:id/permissions')
  };
}
