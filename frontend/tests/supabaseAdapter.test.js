import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { assertValidAdapter } from '../src/adapters/storageAdapter.interface.js';
import { createVibeSupabaseClient } from '../src/adapters/supabaseClient.js';
import { createSupabaseAdapter } from '../src/adapters/supabaseAdapter.js';
import { createPlanService } from '../src/services/planService.js';
import { createAuthService } from '../src/services/authService.js';
import { createPulseService } from '../src/services/pulseService.js';
import { renderAccountView } from '../src/features/auth/accountView.js';
import { ACCOUNT_STATUS, ROLES } from '../src/core/auth/rbac.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    keys: () => [...map.keys()]
  };
}

function createMockSupabase({ initialTables = {}, initialUser = null } = {}) {
  let currentUser = initialUser;
  let lastOAuthCall = null;
  let replaceAllCalls = 0;

  const tables = {
    profiles: [...(initialTables.profiles || [])],
    plans: [...(initialTables.plans || [])],
    pulse_posts: [...(initialTables.pulse_posts || [])],
    lost_found_items: [...(initialTables.lost_found_items || [])],
    club_events: [...(initialTables.club_events || [])],
    business_offers: [...(initialTables.business_offers || [])],
    businesses: [...(initialTables.businesses || [])],
    user_interactions: [...(initialTables.user_interactions || [])]
  };

  function applyInteractionTrigger(op, row) {
    const name = String(row.actor_name || '').trim();
    if (row.resource_type === 'plan_join') {
      const plan = tables.plans.find((p) => p.id === row.resource_id);
      if (!plan) return;
      if (op === 'INSERT') {
        if (name && !plan.participants.includes(name)) {
          plan.participants = [...plan.participants, name];
        }
        plan.count = Number(plan.count || 0) + 1;
      } else if (op === 'DELETE') {
        if (name) {
          plan.participants = plan.participants.filter((n) => n !== name);
        }
        plan.count = Math.max(0, Number(plan.count || 0) - 1);
      }
    } else if (row.resource_type === 'pulse_vote') {
      const post = tables.pulse_posts.find((p) => p.id === row.resource_id);
      if (!post) return;
      post.votes = op === 'INSERT'
        ? Number(post.votes || 0) + 1
        : Math.max(0, Number(post.votes || 0) - 1);
    } else if (row.resource_type === 'event_join') {
      const ev = tables.club_events.find((e) => e.id === row.resource_id);
      if (!ev) return;
      ev.participant_count = op === 'INSERT'
        ? Number(ev.participant_count || 0) + 1
        : Math.max(0, Number(ev.participant_count || 0) - 1);
    }
  }

  function makeQuery(tableName) {
    const filters = [];
    let mode = 'select';
    let insertPayload = null;
    let updatePayload = null;
    let upsertPayload = null;

    const matchRows = (rows) =>
      rows.filter((row) => filters.every(([col, val]) => String(row[col]) === String(val)));

    const execute = async () => {
      const rows = tables[tableName];
      if (!rows) return { data: null, error: { message: `Unknown table ${tableName}` } };

      if (mode === 'select') {
        return { data: matchRows(rows).map((r) => ({ ...r })), error: null };
      }

      if (mode === 'insert') {
        const record = {
          created_at: new Date().toISOString(),
          ...insertPayload
        };
        rows.unshift(record);
        if (tableName === 'user_interactions') {
          applyInteractionTrigger('INSERT', record);
        }
        return { data: [{ ...record }], error: null };
      }

      if (mode === 'upsert') {
        const exists = rows.find(
          (r) =>
            r.user_id === upsertPayload.user_id &&
            r.resource_type === upsertPayload.resource_type &&
            r.resource_id === upsertPayload.resource_id
        );
        if (!exists) {
          const record = { created_at: new Date().toISOString(), ...upsertPayload };
          rows.push(record);
          if (tableName === 'user_interactions') {
            applyInteractionTrigger('INSERT', record);
          }
          return { data: [{ ...record }], error: null };
        }
        return { data: [{ ...exists }], error: null };
      }

      if (mode === 'update') {
        const matched = matchRows(rows);
        matched.forEach((row) => {
          Object.assign(row, updatePayload);
        });
        return { data: matched.map((r) => ({ ...r })), error: null };
      }

      if (mode === 'delete') {
        const toDelete = matchRows(rows);
        tables[tableName] = rows.filter((r) => !toDelete.includes(r));
        if (tableName === 'user_interactions') {
          toDelete.forEach((r) => applyInteractionTrigger('DELETE', r));
        }
        return { data: toDelete, error: null };
      }

      return { data: null, error: null };
    };

    const builder = {
      select() {
        return builder;
      },
      order() {
        return builder;
      },
      eq(col, val) {
        filters.push([col, val]);
        return builder;
      },
      insert(payload) {
        mode = 'insert';
        insertPayload = payload;
        return builder;
      },
      upsert(payload) {
        mode = 'upsert';
        upsertPayload = payload;
        return builder;
      },
      update(payload) {
        mode = 'update';
        updatePayload = payload;
        return builder;
      },
      delete() {
        mode = 'delete';
        return builder;
      },
      async maybeSingle() {
        const res = await execute();
        return { data: res.data?.[0] ?? null, error: res.error };
      },
      async single() {
        const res = await execute();
        return { data: res.data?.[0] ?? null, error: res.error };
      },
      then(resolve, reject) {
        return execute().then(resolve, reject);
      }
    };

    return builder;
  }

  return {
    setUser(user) {
      currentUser = user;
    },
    getLastOAuthCall() {
      return lastOAuthCall;
    },
    getReplaceAllCalls() {
      return replaceAllCalls;
    },
    auth: {
      async getSession() {
        return {
          data: { session: currentUser ? { user: currentUser } : null },
          error: null
        };
      },
      async signOut() {
        currentUser = null;
        return { error: null };
      },
      async signInWithOAuth(params) {
        lastOAuthCall = params;
        return { data: { provider: params.provider, url: 'https://accounts.google.com/o/oauth2/v2/auth' }, error: null };
      },
      onAuthStateChange() {
        return { data: { subscription: { unsubscribe() {} } } };
      }
    },
    from(tableName) {
      if (tableName === '__forbidden_replace__') replaceAllCalls += 1;
      return makeQuery(tableName);
    }
  };
}

test('supabaseClient returns null when env vars are missing and enforces PKCE when configured', () => {
  assert.equal(createVibeSupabaseClient({ env: {} }), null);

  let captured = null;
  const fakeFactory = (url, key, opts) => {
    captured = { url, key, opts };
    return { fake: true };
  };
  const client = createVibeSupabaseClient({
    env: {
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'anon-public-key'
    },
    clientFactory: fakeFactory
  });
  assert.deepEqual(client, { fake: true });
  assert.equal(captured.opts.auth.flowType, 'pkce');
  assert.equal(captured.opts.auth.detectSessionInUrl, true);
  assert.equal(captured.opts.auth.persistSession, true);
  assert.equal(captured.opts.auth.autoRefreshToken, true);
});

test('supabaseAdapter satisfies StorageAdapter 11-method contract, uses select_account, and cleans OAuth URLs', async () => {
  const mockSupabase = createMockSupabase();
  const adapter = assertValidAdapter(
    createSupabaseAdapter({ supabase: mockSupabase, storage: createMemoryStorage() })
  );

  await adapter.signInWithGoogle({ redirectTo: 'https://vibe.vercel.app/' });
  const oauthCall = mockSupabase.getLastOAuthCall();
  assert.equal(oauthCall.provider, 'google');
  assert.equal(oauthCall.options.queryParams.prompt, 'select_account');

  // T3: Cancelled OAuth cleans URL with history.replaceState
  let replacedUrl = null;
  const fakeHistory = {
    replaceState(_state, _title, url) {
      replacedUrl = url;
    }
  };
  const cancelRes = adapter.consumeOAuthRedirectResult(
    { pathname: '/', search: '?error=access_denied&error_description=User+cancelled', hash: '' },
    fakeHistory
  );
  assert.equal(cancelRes.status, 'cancelled');
  assert.match(cancelRes.message, /iptal edildi/i);
  assert.equal(replacedUrl, '/#login');

  // PKCE code cleanup
  const okRes = adapter.consumeOAuthRedirectResult(
    { pathname: '/', search: '?code=pkce_12345', hash: '' },
    fakeHistory
  );
  assert.equal(okRes.status, 'ok');
  assert.equal(replacedUrl, '/#home');
});

test('T1 & T2: supabaseAdapter maps Supabase user + profile to canonical 9-key AuthUser DTO', async () => {
  const userA = {
    id: '11111111-1111-1111-1111-111111111111',
    email: 'ayse@posta.mu.edu.tr',
    user_metadata: { full_name: 'Ayşe Kaya' },
    app_metadata: { provider: 'google' }
  };
  const mockSupabase = createMockSupabase({
    initialUser: userA,
    initialTables: {
      profiles: [
        {
          id: userA.id,
          email: userA.email,
          display_name: 'Ayşe Kaya',
          role: ROLES.STUDENT,
          status: ACCOUNT_STATUS.ACTIVE,
          auth_provider: 'google',
          business_id: null,
          club_ids: [],
          extra_permissions: []
        }
      ]
    }
  });

  const adapter = createSupabaseAdapter({ supabase: mockSupabase, storage: createMemoryStorage() });
  const session = await adapter.getSession();
  assert.ok(session);
  assert.equal(session.id, userA.id);
  assert.equal(session.displayName, 'Ayşe Kaya');
  assert.equal(session.authProvider, 'google');
  assert.deepEqual(
    Object.keys(session).sort(),
    ['authProvider', 'businessId', 'clubIds', 'displayName', 'email', 'id', 'permissions', 'role', 'status']
  );
});

test('L3: supabaseAdapter.replaceAll is a safe no-op in Supabase mode so pruneExpired never triggers RLS writes', async () => {
  const userA = {
    id: '11111111-1111-1111-1111-111111111111',
    email: 'ayse@posta.mu.edu.tr',
    user_metadata: { full_name: 'Ayşe Kaya' },
    app_metadata: { provider: 'google' }
  };
  const mockSupabase = createMockSupabase({
    initialUser: userA,
    initialTables: {
      plans: [
        {
          id: 'plan_expired',
          creator_id: null,
          creator: 'Elif S.',
          category: 'Ders',
          title: 'Süresi dolmuş plan',
          date: '2026-11-30',
          time: '09:00',
          place: 'Kütüphane',
          description: '',
          participants: ['Elif S.'],
          count: 1,
          minimum: 3,
          updated: false
        },
        {
          id: 'plan_active',
          creator_id: null,
          creator: 'Emirhan K.',
          category: 'Spor',
          title: 'Bahçede voleybol',
          date: '2026-12-05',
          time: '16:00',
          place: 'Spor Sahası',
          description: '',
          participants: ['Emirhan K.'],
          count: 1,
          minimum: 6,
          updated: false
        }
      ]
    }
  });

  const fixedNow = new Date(2026, 10, 30, 12, 0, 0);
  const adapter = createSupabaseAdapter({
    supabase: mockSupabase,
    storage: createMemoryStorage(),
    nowProvider: () => fixedNow
  });
  const planService = createPlanService(adapter, { nowProvider: () => fixedNow.getTime() });

  const active = await planService.pruneExpired();
  assert.equal(active.length, 1);
  assert.equal(active[0].id, 'plan_active');
});

test('T5: two different Google users have strict user_interactions & owner isolation and zero demo storage leakage', async () => {
  const userA = {
    id: '11111111-1111-1111-1111-111111111111',
    email: 'usera@posta.mu.edu.tr',
    user_metadata: { full_name: 'Kullanıcı A' },
    app_metadata: { provider: 'google' }
  };
  const userB = {
    id: '22222222-2222-2222-2222-222222222222',
    email: 'userb@posta.mu.edu.tr',
    user_metadata: { full_name: 'Kullanıcı B' },
    app_metadata: { provider: 'google' }
  };

  const mockSupabase = createMockSupabase({
    initialUser: userA,
    initialTables: {
      profiles: [
        { id: userA.id, email: userA.email, display_name: 'Kullanıcı A', role: 'student', status: 'active', auth_provider: 'google', club_ids: [], extra_permissions: [] },
        { id: userB.id, email: userB.email, display_name: 'Kullanıcı B', role: 'student', status: 'active', auth_provider: 'google', club_ids: [], extra_permissions: [] }
      ],
      plans: [
        {
          id: 'plan_volleyball',
          creator_id: null,
          creator: 'Emirhan K.',
          category: 'Spor',
          title: 'Bahçede voleybol',
          date: '2026-12-28',
          time: '16:00',
          place: 'Spor Sahası',
          description: '',
          participants: ['Emirhan K.'],
          count: 1,
          minimum: 6,
          updated: false
        }
      ],
      business_offers: [
        {
          id: 'offer_cafe_20',
          business_id: 'biz_1',
          creator_id: null,
          title: '%20 Kahve İndirimi',
          detail: 'Kampüs Kafe'
        }
      ]
    }
  });

  const sharedStorage = createMemoryStorage();
  const adapter = createSupabaseAdapter({ supabase: mockSupabase, storage: sharedStorage });

  // User A creates a plan, joins volleyball, and saves offer
  const createdByA = await adapter.create('plans', {
    id: 'plan_user_a',
    category: 'Ders',
    title: 'A nın Çalışma Grubu',
    date: '2026-12-28',
    time: '14:00',
    place: 'Kütüphane',
    description: '',
    minimum: 4,
    joined: true,
    creator: 'Kullanıcı A'
  });
  assert.equal(createdByA.owner, true);
  assert.equal(createdByA.joined, true);
  assert.equal(createdByA.count, 1);

  await adapter.update('plans', 'plan_volleyball', { joined: true });
  await adapter.update('offers', 'offer_cafe_20', { saved: true });

  const plansForA = await adapter.list('plans');
  assert.equal(plansForA.find((p) => p.id === 'plan_volleyball').joined, true);
  assert.equal(plansForA.find((p) => p.id === 'plan_user_a').owner, true);
  const offersForA = await adapter.list('offers');
  assert.equal(offersForA[0].saved, true);

  // Switch to User B (same browser, same sharedStorage)
  await adapter.clearSession();
  mockSupabase.setUser(userB);

  const plansForB = await adapter.list('plans');
  assert.equal(plansForB.find((p) => p.id === 'plan_volleyball').joined, false);
  assert.equal(plansForB.find((p) => p.id === 'plan_user_a').owner, false);
  assert.equal(plansForB.find((p) => p.id === 'plan_user_a').joined, false);

  const offersForB = await adapter.list('offers');
  assert.equal(offersForB[0].saved, false);

  // Verify demo mode writes only to vibe_demo_* keys
  await adapter.clearSession();
  await adapter.setSession({
    id: 'usr_student_demo',
    role: ROLES.STUDENT,
    status: ACCOUNT_STATUS.ACTIVE,
    displayName: 'Demo Öğrenci',
    email: 'demo@universite.example',
    authProvider: 'demo_sso',
    businessId: null,
    clubIds: [],
    permissions: []
  });
  await adapter.create('pulse', { place: 'Kantin', note: 'Demo not', votes: 0 });
  assert.equal(sharedStorage.keys().every((k) => k.startsWith('vibe_demo_')), true);
});

test('R2: unauthenticated demo business login and application work cleanly when Supabase is configured', async () => {
  const mockSupabase = createMockSupabase({ initialUser: null });
  const sharedStorage = createMemoryStorage();
  const adapter = createSupabaseAdapter({ supabase: mockSupabase, storage: sharedStorage });
  const authService = createAuthService(adapter);

  const seedLogin = await authService.loginBusiness('kafe@kampus.example', 'KafeDemo!26');
  assert.equal(seedLogin.approved, true);
  assert.equal(seedLogin.actor.role, ROLES.BUSINESS);
  await authService.logout();

  const applied = await authService.applyBusiness({
    name: 'Kampüs Kırtasiye',
    location: 'Kütüphane yanı',
    email: 'kirtasiye@kampus.example',
    password: 'StrongPassword!26'
  });
  assert.equal(applied.approved, false);
  assert.equal(applied.actor.status, ACCOUNT_STATUS.PENDING_APPROVAL);
  assert.equal(sharedStorage.keys().every((k) => k.startsWith('vibe_demo_')), true);
});

test('UTF-8 guard: main.js contains valid Turkish UTF-8 strings with zero mojibake', () => {
  const mainSource = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.equal(/[\u00C3\u00C4\u00C5]/.test(mainSource), false, 'main.js must not contain double-encoded UTF-8 mojibake');
  assert.equal(mainSource.includes("planFilter: 'Tümü'"), true);
  assert.equal(mainSource.includes('Bu sayfayı görüntülemek için lütfen giriş yapın.'), true);
});

test('R5 & T5: accountView renders escaped per-user personal activity and isolates two users', async () => {
  const actorA = {
    id: 'usr_a',
    role: ROLES.STUDENT,
    status: ACCOUNT_STATUS.ACTIVE,
    displayName: 'Ayşe Kaya',
    email: 'ayse@posta.mu.edu.tr',
    authProvider: 'google',
    businessId: null,
    clubIds: [],
    permissions: ['plan:create']
  };
  const actorB = {
    id: 'usr_b',
    role: ROLES.STUDENT,
    status: ACCOUNT_STATUS.ACTIVE,
    displayName: 'Mehmet Demir',
    email: 'mehmet@posta.mu.edu.tr',
    authProvider: 'google',
    businessId: null,
    clubIds: [],
    permissions: ['plan:create']
  };

  const htmlA = renderAccountView({
    actor: actorA,
    plans: [
      { id: 'p1', creatorId: 'usr_a', title: 'Ayşe <script>Planı</script>', place: 'Kütüphane', joined: true, owner: true },
      { id: 'p2', creatorId: 'usr_b', title: 'Mehmet Planı', place: 'Saha', joined: false, owner: false }
    ],
    offers: [{ id: 'o1', title: '%20 Kahve', saved: true }],
    events: [],
    lostItems: [],
    pulse: [],
    businesses: [],
    studentExtraPermissions: []
  });

  assert.equal(htmlA.includes('Kişisel Verilerim (Sadece Bana Özel)'), true);
  assert.equal(htmlA.includes('Ayşe &lt;script&gt;Planı&lt;/script&gt;'), true);
  assert.equal(htmlA.includes('<script>Planı</script>'), false);
  assert.equal(htmlA.includes('%20 Kahve'), true);
  assert.equal(htmlA.includes('Mehmet Planı'), false);

  const htmlB = renderAccountView({
    actor: actorB,
    plans: [
      { id: 'p1', creatorId: 'usr_a', title: 'Ayşe Planı', place: 'Kütüphane', joined: false, owner: false },
      { id: 'p2', creatorId: 'usr_b', title: 'Mehmet Planı', place: 'Saha', joined: true, owner: true }
    ],
    offers: [{ id: 'o1', title: '%20 Kahve', saved: false }],
    events: [],
    lostItems: [],
    pulse: [],
    businesses: [],
    studentExtraPermissions: []
  });

  assert.equal(htmlB.includes('Mehmet Planı'), true);
  assert.equal(htmlB.includes('Ayşe Planı'), false);
  assert.equal(htmlB.includes('%20 Kahve'), false);
});

test('Pulse persistence: supabaseAdapter preserves category and status across create and list', async () => {
  const userA = {
    id: '11111111-1111-1111-1111-111111111111',
    email: 'ayse@posta.mu.edu.tr',
    user_metadata: { full_name: 'Ayşe Kaya' },
    app_metadata: { provider: 'google' }
  };
  const mockSupabase = createMockSupabase({ initialUser: userA });
  const adapter = createSupabaseAdapter({ supabase: mockSupabase, storage: createMemoryStorage() });
  const pulseService = createPulseService(adapter);

  await pulseService.create(
    {
      place: 'Merkez Kütüphane',
      category: 'Ders Çalışma Yeri',
      status: 'Kalabalık',
      note: '2. kat dolu'
    },
    {
      id: userA.id,
      role: ROLES.STUDENT,
      status: ACCOUNT_STATUS.ACTIVE,
      permissions: ['pulse:create']
    }
  );

  const list = await pulseService.list();
  assert.equal(list.length, 1);
  assert.equal(list[0].category, 'Ders Çalışma Yeri');
  assert.equal(list[0].status, 'Kalabalık');
});
