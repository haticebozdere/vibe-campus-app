/**
 * VIBE Kampüs Storage Adapter Sözleşmesi
 *
 * Hem yerel `localStorageAdapter` hem de Sprint 3 PostgreSQL + SSO `apiAdapter`
 * aşağıdaki asenkron metot imzalarını uygular. UI katmanı adapter'a doğrudan değil,
 * yalnızca `src/services/*` üzerinden erişir.
 *
 * @typedef {Object} AuthUser
 * @property {string|null} id
 * @property {'guest'|'student'|'business'|'admin'} role
 * @property {'active'|'pending_approval'|'suspended'} status
 * @property {string} displayName
 * @property {string} email
 * @property {string} authProvider
 * @property {string|null} businessId
 * @property {string[]} clubIds
 * @property {string[]} permissions
 *
 * @typedef {Object} StorageAdapter
 * @property {(resource: string) => Promise<Array<object>>} list
 * @property {(resource: string, id: string) => Promise<object|null>} getById
 * @property {(resource: string, payload: object) => Promise<object>} create
 * @property {(resource: string, id: string, patch: object) => Promise<object|null>} update
 * @property {(resource: string, id: string) => Promise<boolean>} remove
 * @property {(resource: string, items: Array<object>) => Promise<void>} replaceAll
 * @property {(key: string, fallback: any) => Promise<any>} getMeta
 * @property {(key: string, value: any) => Promise<void>} setMeta
 * @property {() => Promise<AuthUser|null>} getSession
 * @property {(session: AuthUser) => Promise<AuthUser|null>} setSession
 * @property {() => Promise<void>} clearSession
 */

export const REQUIRED_ADAPTER_METHODS = Object.freeze([
  'list',
  'getById',
  'create',
  'update',
  'remove',
  'replaceAll',
  'getMeta',
  'setMeta',
  'getSession',
  'setSession',
  'clearSession'
]);

export function assertValidAdapter(adapter) {
  for (const method of REQUIRED_ADAPTER_METHODS) {
    if (!adapter || typeof adapter[method] !== 'function') {
      throw new Error(`StorageAdapter sözleşmesi eksik: '${method}' metodu tanımlı değil.`);
    }
  }
  return adapter;
}
