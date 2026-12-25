import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createSupabaseAdapter } from '../src/adapters/supabaseAdapter.js';
import { createAuthService } from '../src/services/authService.js';
import { createRouter } from '../src/core/router.js';
import { ACCOUNT_STATUS, ROLES, createGuestActor, isAuthenticated } from '../src/core/auth/rbac.js';
import { renderMyActivitySection } from '../src/features/auth/myActivitySection.js';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key)
  };
}

function createTrackingSupabase(initialUser = null) {
  let tableQueries = 0;
  return {
    getTableQueries: () => tableQueries,
    auth: {
      async getSession() {
        return {
          data: { session: initialUser ? { user: initialUser } : null },
          error: null
        };
      },
      async signOut() {
        return { error: null };
      },
      onAuthStateChange() {
        return { data: { subscription: { unsubscribe() {} } } };
      }
    },
    from() {
      tableQueries += 1;
      const chain = {
        select: () => chain,
        order: () => chain,
        eq: () => chain,
        maybeSingle: async () => ({ data: null, error: null }),
        then: (resolve) => resolve({ data: [], error: null })
      };
      return chain;
    }
  };
}

function createFakeDomElements() {
  const navButton = {
    dataset: { page: 'plans' },
    attrs: {},
    setAttribute(name, value) { this.attrs[name] = value; },
    removeAttribute(name) { delete this.attrs[name]; }
  };
  const screen = {
    innerHTML: '',
    querySelector: () => null,
    getAnimations: () => [],
    animate: null
  };
  const accountEl = { textContent: '' };
  const root = {
    querySelectorAll: () => [navButton]
  };
  return { root, screen, accountEl, navButton };
}

test('T3: OAuth ?error=access_denied cancellation returns clean Turkish message, cleans URL, and never crashes', () => {
  const adapter = createSupabaseAdapter({
    supabase: createTrackingSupabase(null),
    storage: createMemoryStorage()
  });

  const historyCalls = [];
  const fakeHistory = {
    replaceState(_state, _title, url) {
      historyCalls.push(url);
    }
  };

  // Query string cancellation
  const queryCancel = adapter.consumeOAuthRedirectResult(
    { pathname: '/', search: '?error=access_denied&error_description=User+cancelled+login', hash: '' },
    fakeHistory
  );
  assert.equal(queryCancel.status, 'cancelled');
  assert.equal(queryCancel.error, 'access_denied');
  assert.match(queryCancel.message, /Google ile giriş iptal edildi/i);
  assert.equal(historyCalls[0], '/#login');

  // Hash fragment cancellation
  const hashCancel = adapter.consumeOAuthRedirectResult(
    { pathname: '/app/', search: '', hash: '#error=access_denied&error_description=access_denied' },
    fakeHistory
  );
  assert.equal(hashCancel.status, 'cancelled');
  assert.equal(hashCancel.error, 'access_denied');
  assert.match(hashCancel.message, /iptal edildi/i);
  assert.equal(historyCalls[1], '/app/#login');

  // PKCE callback code cleanup
  const okCallback = adapter.consumeOAuthRedirectResult(
    { pathname: '/', search: '?code=pkce_sample_code', hash: '' },
    fakeHistory
  );
  assert.equal(okCallback.status, 'ok');
  assert.equal(okCallback.error, null);
  assert.equal(okCallback.message, null);
  assert.equal(historyCalls[2], '/#home');

  // Null / empty location safety (must not throw)
  assert.deepEqual(adapter.consumeOAuthRedirectResult(null, fakeHistory), {
    status: 'none',
    error: null,
    message: null
  });
  assert.deepEqual(
    adapter.consumeOAuthRedirectResult({ pathname: '/', search: '', hash: '' }, fakeHistory),
    { status: 'none', error: null, errorDescription: '', message: null }
  );
});

test('T4: signed-out access to #plans redirects to #login and keeps all protected data arrays empty', async () => {
  const supabase = createTrackingSupabase(null);
  const adapter = createSupabaseAdapter({ supabase, storage: createMemoryStorage() });
  const authService = createAuthService(adapter);

  // Guest user check
  const actor = await authService.getCurrentUser();
  assert.equal(isAuthenticated(actor), false);

  // Data arrays remain empty and no DB table queries are sent while signed out
  const [plans, pulse, lostItems, events, offers] = await Promise.all([
    adapter.list('plans'),
    adapter.list('pulse'),
    adapter.list('lost-found'),
    adapter.list('events'),
    adapter.list('offers')
  ]);
  assert.deepEqual(plans, []);
  assert.deepEqual(pulse, []);
  assert.deepEqual(lostItems, []);
  assert.deepEqual(events, []);
  assert.deepEqual(offers, []);
  assert.equal(supabase.getTableQueries(), 0);

  // Router renders guest header text and login fallback cleanly
  const { root, screen, accountEl } = createFakeDomElements();
  const router = createRouter({
    root,
    screen,
    accountEl,
    pages: {
      plans: () => '<section>PROTECTED_PLANS</section>',
      account: () => '<section>LOGIN_SCREEN</section>'
    }
  });
  const previousDocument = globalThis.document;
  globalThis.document = { activeElement: null };
  try {
    router.render({ actor: createGuestActor(), page: 'account' }, 'Bu sayfayı görüntülemek için lütfen giriş yapın.');
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
  assert.equal(accountEl.textContent, 'Giriş yap');
  assert.equal(screen.innerHTML.includes('LOGIN_SCREEN'), true);
  assert.equal(screen.innerHTML.includes('PROTECTED_PLANS'), false);
  assert.equal(screen.innerHTML.includes('Bu sayfayı görüntülemek için lütfen giriş yapın.'), true);

  // Verify main.js enforces #plans -> #login Auth Gate and clears arrays on guest sync
  const mainSource = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(mainSource, /PROTECTED_PAGES\s*=\s*new Set\(\[.*'plans'.*\]\)/);
  assert.match(mainSource, /const hash = loggedIn \? '#' \+ state\.page : '#login'/);
  assert.match(mainSource, /if \(!isAuthenticated\(actor\)\)\s*\{\s*clearPrivateData\(actor\)/);
  assert.match(mainSource, /plans:\s*\[\],\s*pulse:\s*\[\],\s*lostItems:\s*\[\],\s*events:\s*\[\],\s*offers:\s*\[\],\s*businesses:\s*\[\]/);
  assert.match(mainSource, /addEventListener\('hashchange'/);
});

test('T5: renderMyActivitySection strictly isolates User A and User B data and escapes dynamic HTML', () => {
  // Guest sees nothing
  assert.equal(renderMyActivitySection({ actor: createGuestActor(), plans: [], events: [], offers: [] }), '');

  const userA = {
    id: 'uuid-user-a',
    role: ROLES.STUDENT,
    status: ACCOUNT_STATUS.ACTIVE,
    displayName: 'Ayşe Kaya',
    email: 'ayse@posta.mu.edu.tr',
    authProvider: 'google'
  };
  const userB = {
    id: 'uuid-user-b',
    role: ROLES.STUDENT,
    status: ACCOUNT_STATUS.ACTIVE,
    displayName: 'Mehmet Demir',
    email: 'mehmet@posta.mu.edu.tr',
    authProvider: 'google'
  };

  const stateForA = {
    actor: userA,
    plans: [
      {
        id: 'p_a_own',
        creatorId: 'uuid-user-a',
        title: 'Ayşe <script>alert(1)</script> Çalışması',
        place: 'Kütüphane <b>2. Kat</b>',
        date: '2026-12-28',
        time: '14:00',
        joined: true
      },
      {
        id: 'p_shared_joined',
        creatorId: 'uuid-other',
        title: 'Ortak Voleybol Maçı',
        place: 'Spor Sahası',
        joined: true
      },
      {
        id: 'p_b_own',
        creatorId: 'uuid-user-b',
        title: 'Mehmet Gizli Planı',
        place: 'Saha',
        owner: true, // Stale owner flag must NOT bypass strict creatorId === actor.id check
        joined: false
      }
    ],
    events: [
      { id: 'e_joined', title: 'Fotoğraf Yürüyüşü', club: 'Fotoğrafçılık Kulübü', joined: true },
      { id: 'e_other', title: 'Katılmadığım Seminer', club: 'Teknoloji Kulübü', joined: false }
    ],
    offers: [
      { id: 'o_saved', title: '%20 Kahve İndirimi', detail: 'Kampüs Kafe', saved: true },
      { id: 'o_unsaved', title: '%10 Kırtasiye', detail: 'Merkez', saved: false }
    ]
  };

  const htmlA = renderMyActivitySection(stateForA);
  assert.equal(htmlA.includes('class="vibe-card"'), true);
  assert.equal(htmlA.includes('Kişisel Verilerim (Sadece Bana Özel)'), true);
  assert.equal(htmlA.includes('Ayşe Kaya (ayse@posta.mu.edu.tr)'), true);
  assert.equal(htmlA.includes('Ayşe &lt;script&gt;alert(1)&lt;/script&gt; Çalışması'), true);
  assert.equal(htmlA.includes('<script>alert(1)</script>'), false);
  assert.equal(htmlA.includes('Kütüphane &lt;b&gt;2. Kat&lt;/b&gt;'), true);
  assert.equal(htmlA.includes('Ortak Voleybol Maçı'), true);
  assert.equal(htmlA.includes('Fotoğraf Yürüyüşü'), true);
  assert.equal(htmlA.includes('%20 Kahve İndirimi'), true);
  // Must NOT leak other user's plan or unjoined/unsaved items
  assert.equal(htmlA.includes('Mehmet Gizli Planı'), false);
  assert.equal(htmlA.includes('Katılmadığım Seminer'), false);
  assert.equal(htmlA.includes('%10 Kırtasiye'), false);
  // Own plan must appear only once (under created, not duplicated under joined)
  assert.equal(htmlA.match(/Oluşturduğum plan:/g)?.length, 1);
  assert.equal(htmlA.match(/Katıldığım plan:/g)?.length, 1);

  const stateForB = {
    actor: userB,
    plans: [
      { id: 'p_a_own', creatorId: 'uuid-user-a', title: 'Ayşe Özel Planı', place: 'Kütüphane', joined: false },
      { id: 'p_b_own', creatorId: 'uuid-user-b', title: 'Mehmet Satranç Buluşması', place: 'Kantin', joined: true }
    ],
    events: [
      { id: 'e_joined', title: 'Fotoğraf Yürüyüşü', club: 'Fotoğrafçılık Kulübü', joined: false }
    ],
    offers: [
      { id: 'o_saved', title: '%20 Kahve İndirimi', detail: 'Kampüs Kafe', saved: false }
    ]
  };

  const htmlB = renderMyActivitySection(stateForB);
  assert.equal(htmlB.includes('Mehmet Demir (mehmet@posta.mu.edu.tr)'), true);
  assert.equal(htmlB.includes('Mehmet Satranç Buluşması'), true);
  assert.equal(htmlB.includes('Ayşe Özel Planı'), false);
  assert.equal(htmlB.includes('Fotoğraf Yürüyüşü'), false);
  assert.equal(htmlB.includes('%20 Kahve İndirimi'), false);
  assert.equal(htmlB.includes('Toplam kişisel kayıt: 1'), true);

  // Empty state for a brand new user
  const htmlEmpty = renderMyActivitySection({ actor: userB, plans: [], events: [], offers: [] });
  assert.equal(htmlEmpty.includes('Toplam kişisel kayıt: 0'), true);
  assert.equal(htmlEmpty.includes('Henüz kişisel kaydın yok.'), true);
});
