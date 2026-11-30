import test from 'node:test';
import assert from 'node:assert/strict';
import { assertValidAdapter } from '../src/adapters/storageAdapter.interface.js';
import {
  STORAGE_KEYS,
  createLocalStorageAdapter,
  sanitizeSession
} from '../src/adapters/localStorageAdapter.js';
import { API_ENDPOINTS, createApiAdapter } from '../src/adapters/apiAdapter.stub.js';
import { ACCOUNT_STATUS, PERMISSIONS, ROLES } from '../src/core/auth/rbac.js';
import { hashDemoSecret } from '../src/core/utils/id.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

test('both localStorageAdapter and apiAdapter satisfy StorageAdapter contract and expose endpoints', () => {
  assertValidAdapter(createLocalStorageAdapter({ storage: createMemoryStorage() }));
  const apiStub = assertValidAdapter(createApiAdapter());
  assert.equal(apiStub.endpoints.auth.sso, '/api/auth/sso');
  assert.equal(API_ENDPOINTS.admin.businessApproval('biz_1'), '/api/admin/businesses/biz_1/approval');
});

test('localStorageAdapter recovers safely from corrupt JSON and non-array data in vibe_plans_v5', async () => {
  const corruptStorage = createMemoryStorage({ [STORAGE_KEYS.plans]: '{bad json' });
  const adapter1 = createLocalStorageAdapter({ storage: corruptStorage });
  const plans1 = await adapter1.list('plans');
  assert.equal(Array.isArray(plans1), true);
  assert.equal(plans1.length, 5);

  const objectStorage = createMemoryStorage({ [STORAGE_KEYS.plans]: '{"not":"an-array"}' });
  const adapter2 = createLocalStorageAdapter({ storage: objectStorage });
  const plans2 = await adapter2.list('plans');
  assert.equal(Array.isArray(plans2), true);
  assert.equal(plans2.length, 5);
});

test('localStorageAdapter survives storage quota errors via memory fallback', async () => {
  const throwingStorage = {
    getItem: () => null,
    setItem: () => { throw new Error('QuotaExceededError'); },
    removeItem: () => {}
  };
  const adapter = createLocalStorageAdapter({ storage: throwingStorage });
  const created = await adapter.create('pulse', { place: 'Kütüphane', note: 'Sakin', age: 'Az önce', votes: 0 });
  assert.ok(created.id);
});

test('session storage enforces canonical AuthUser DTO and strips secrets', async () => {
  const storage = createMemoryStorage();
  const adapter = createLocalStorageAdapter({ storage });

  await adapter.setSession({
    id: 'usr_student_demo',
    role: ROLES.STUDENT,
    status: ACCOUNT_STATUS.ACTIVE,
    displayName: 'Deniz Yılmaz',
    email: 'ogrenci@universite.example',
    authProvider: 'demo_sso',
    identity: '00000000000',
    password: 'SecretPassword!26',
    passwordHash: 'deadbeef',
    businessId: null,
    clubIds: ['club_photography'],
    permissions: [PERMISSIONS.EVENT_PUBLISH_CLUB]
  });

  const rawStored = storage.getItem(STORAGE_KEYS.session);
  assert.ok(rawStored);
  assert.equal(rawStored.includes('00000000000'), false);
  assert.equal(rawStored.includes('SecretPassword'), false);
  assert.equal(rawStored.includes('deadbeef'), false);

  const parsed = JSON.parse(rawStored);
  assert.deepEqual(
    Object.keys(parsed).sort(),
    ['authProvider', 'businessId', 'clubIds', 'displayName', 'email', 'id', 'permissions', 'role', 'status']
  );
  assert.equal(parsed.permissions.includes(PERMISSIONS.EVENT_PUBLISH_CLUB), true);
});

test('sanitizeSession upgrades legacy Phase 2 session format without data loss', () => {
  const upgraded = sanitizeSession({
    role: 'student',
    name: 'Deniz Yılmaz',
    email: 'ogrenci@universite.example',
    businessId: null,
    permissions: { event: true }
  });
  assert.equal(upgraded.id, 'usr_student_demo');
  assert.equal(upgraded.displayName, 'Deniz Yılmaz');
  assert.equal(upgraded.status, ACCOUNT_STATUS.ACTIVE);
  assert.equal(upgraded.permissions.includes(PERMISSIONS.EVENT_PUBLISH_CLUB), true);
});

test('hashDemoSecret produces deterministic non-plaintext output even without crypto.subtle', async () => {
  const originalCrypto = globalThis.crypto;
  const hashWithCrypto = await hashDemoSecret('DemoPass!26');
  assert.notEqual(hashWithCrypto, 'DemoPass!26');
  assert.ok(hashWithCrypto.length >= 16);

  // LAN/HTTP senaryosunda crypto.subtle tanımsız olduğunda fallback testi
  Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
  try {
    const fallbackHash1 = await hashDemoSecret('DemoPass!26');
    const fallbackHash2 = await hashDemoSecret('DemoPass!26');
    assert.equal(fallbackHash1, fallbackHash2);
    assert.ok(fallbackHash1.startsWith('demo_'));
  } finally {
    Object.defineProperty(globalThis, 'crypto', { value: originalCrypto, configurable: true });
  }
});
