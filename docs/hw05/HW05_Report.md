# SE 2001 — HW 05: Federated Identity Sign-In Report

> **Team Name:** Team DART  
> **Project:** VIBE (*Verified Information Bulletin for Events*)  
> **Course:** SE 2001 – Software Engineering Concepts · Muğla Sıtkı Koçman University  
> **Live URL:** https://vibe-campus-app.vercel.app  
> **Submission Date:** December 25, 2026  

## Team Members
- Durmuş Yavuz Ceylan
- Hatice Bozdere
- Yusuf Berke Yılmaz
- Furkan Egemen Piliç

---

## 1. Identity Provider & Reason

VIBE uses **Google (OIDC / OAuth 2.0)** via **Supabase Auth** with the Authorization Code + **PKCE** flow. Almost every Muğla Sıtkı Koçman University student already maintains an active Google account, which removes the friction of creating and remembering yet another campus password. Delegating authentication to Google also ensures VIBE never collects, stores, or manages user passwords in its own database.

---

## 2. User Stories

All stories use the official role names defined in HW 04:

- **`US-AUTH-1`:** As a **Campus Attendee & Information Consumer**, I want to sign in to VIBE with my Google account so that I can join campus plans and track my saved items without creating a new password.
- **`US-AUTH-2`:** As a **Campus Attendee & Information Consumer**, I want to sign out on a shared campus computer so that no one else can access my personal plans or saved offers afterward.
- **`US-AUTH-3`:** As an **Event Organizer & Bulletin Publisher**, I want my returning Google sign-ins to link automatically to the same immutable account ID so that my published club events and campaigns remain under my verified identity.

---

## 3. Sign-In Flow Diagram (OAuth 2.0 / OIDC PKCE)

```mermaid
sequenceDiagram
    actor U as User (Browser)
    participant W as VIBE Web (Vercel)
    participant S as Supabase Auth Server
    participant G as Google OAuth 2.0 / OIDC
    participant DB as PostgreSQL (RLS + Trigger)

    U->>W: Click "Sign in with Google"
    W->>W: Generate PKCE code_verifier & code_challenge
    W->>S: signInWithOAuth({ provider: 'google', prompt: 'select_account' })
    S-->>U: Redirect to Google Authorization Endpoint
    U->>G: Authenticate & consent (openid email profile)
    G-->>S: Authorization Code redirect to Supabase callback
    S->>G: Exchange code for Google ID token (server-side)
    G-->>S: Signed ID token & verified user claims
    S->>S: Server-side JWT verification & session creation
    S->>DB: Trigger on_auth_user_created -> upsert public.profiles (auth.users.id UUID)
    S-->>W: Redirect with PKCE auth code
    W->>S: Exchange PKCE code for Supabase session (detectSessionInUrl)
    S-->>W: Verified JWT access/refresh session
    W->>W: Clean URL via window.history.replaceState
    W->>DB: Authenticated queries with JWT (auth.uid() checked by RLS)
    DB-->>W: User-isolated rows (profiles, plans, user_interactions)
```

---

## 4. Implementation Summary

### 4.1 PKCE Client Configuration (`frontend/src/adapters/supabaseClient.js`)
The official `@supabase/supabase-js` SDK is initialized exclusively with public Vite environment variables (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`). No `GOOGLE_CLIENT_SECRET` or `SUPABASE_SERVICE_ROLE_KEY` ever enters the frontend bundle or repository.

```javascript
export function createVibeSupabaseClient({ env = readDefaultEnv(), url, anonKey, clientFactory = createClient } = {}) {
  const config = getSupabaseConfig(env);
  const resolvedUrl = String(url ?? config.url ?? '').trim();
  const resolvedKey = String(anonKey ?? config.anonKey ?? '').trim();
  if (!resolvedUrl || !resolvedKey) return null;

  return clientFactory(resolvedUrl, resolvedKey, {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true
    }
  });
}
```

### 4.2 Account Chooser, Redirect Handling & Token Verification (`frontend/src/adapters/supabaseAdapter.js`)
- **Minimal OAuth scopes:** Only `openid email profile` are requested from Google (name and email).
- **Exact registered redirect URIs:** Production HTTPS (`https://vibe-campus-app.vercel.app`) and local development (`http://localhost:5173`).
- `signInWithGoogle()` passes `queryParams: { prompt: 'select_account' }` so returning or shared-computer users explicitly pick their Google account (supports T3 cancel and T5 multi-user isolation).
- `consumeOAuthRedirectResult()` handles OAuth callback or `?error=access_denied` cancellation cleanly and strips query/hash parameters immediately via `window.history.replaceState`.
- Token exchange and JWT verification (**signature, issuer, audience, and expiry**) are performed **server-side by Supabase Auth**; tokens and secrets are never written to application logs.

```javascript
const { data, error } = await supabase.auth.signInWithOAuth({
  provider: 'google',
  options: {
    redirectTo: redirectTo || defaultRedirect,
    queryParams: { prompt: 'select_account' }
  }
});
```

### 4.3 Immutable Account Mapping (`database/schema.sql`)
Each federated identity is anchored to Google's immutable unique user ID (`sub` claim in `auth.identities`), mapped 1-to-1 to an immutable `auth.users.id` UUID — **never** by display name or email. On first sign-in, the `on_auth_user_created` database trigger provisions a matching `public.profiles` row; subsequent sign-ins resolve the same UUID without creating duplicate accounts.

```sql
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL DEFAULT '',
  display_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'business', 'admin')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending_approval', 'suspended')),
  auth_provider text NOT NULL DEFAULT 'google',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
```

### 4.4 Per-User Data Isolation with RLS (`database/schema.sql`)
Row Level Security is enabled on every application table. Unauthenticated (`anon`) callers receive zero access privileges, while authenticated users can read or mutate only their own personal interactions in `public.user_interactions`:

```sql
ALTER TABLE public.user_interactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "interactions_own_only"
  ON public.user_interactions
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
```

### 4.5 Auth Gate & Session Hygiene (`frontend/src/main.js`)
- `syncAllData()` checks `services.auth.getCurrentUser()` before querying any table. If unauthenticated, all store arrays are reset to `[]` and the user is routed to `#login`.
- Navigating directly to `#plans`, `#events`, `#offers`, or any protected hash after sign-out snaps back to `#login` with the warning: `"Bu sayfayı görüntülemek için lütfen giriş yapın."`
- Secondary local demo logins (`demo_*`) are stored under isolated `vibe_demo_*` keys with zero plaintext passwords displayed in the UI.

### 4.6 Secrets Masking Confirmation
All sensitive credentials live exclusively in server-side configuration:
- `GOOGLE_CLIENT_ID` = `<MASKED — configured in Supabase Dashboard>`
- `GOOGLE_CLIENT_SECRET` = `<MASKED — never stored in repo or frontend>`
- `SUPABASE_SERVICE_ROLE_KEY` = `<MASKED — never used in frontend>`
- `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` = `<PUBLIC client config loaded via Vercel env>`

---

## 5. Test Results (T1–T5)

> Live verification target: `https://vibe-campus-app.vercel.app` (using 2 separate Google accounts: **Account A** and **Account B**). Screenshots captured by Yusuf Berke Yılmaz should be placed under `docs/hw05/screenshots/` and embedded below before exporting to PDF.

| Test ID | Scenario | Steps | Expected Result | Actual Result | Screenshot |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T1** | First-time Google sign-in | 1. Open `https://vibe-campus-app.vercel.app`.<br>2. Click **Sign in with Google**.<br>3. Select **Account A** and approve consent. | Redirects to `#home`; user name appears in header and `#account`; new row created in `public.profiles` linked to `auth.users.id`. | *Pending live screenshot confirmation* | `![T1 First Sign-In](screenshots/T1_first_signin.png)` |
| **T2** | Returning user sign-in | 1. Sign out from Account A.<br>2. Click **Sign in with Google** and select **Account A** again. | Same immutable `auth.users.id` UUID is reused; existing created plans/interactions remain attached; no duplicate profile row. | *Pending live screenshot confirmation* | `![T2 Returning Sign-In](screenshots/T2_returning_signin.png)` |
| **T3** | Cancelled / denied OAuth login | 1. Click **Sign in with Google**.<br>2. Cancel on Google screen (`error=access_denied`). | App does not crash; displays Turkish cancellation banner; URL query params cleaned via `replaceState`; user stays on `#login`. | *Pending live screenshot confirmation* | `![T3 Cancelled OAuth](screenshots/T3_cancelled_oauth.png)` |
| **T4** | Sign-out & Auth Gate enforcement | 1. While signed in, navigate to `#plans`.<br>2. Click **Çıkış yap**.<br>3. Manually open `#plans` or click nav tabs. | Session cleared, store reset to `[]`, immediately redirected to `#login` with `"Bu sayfayı görüntülemek için lütfen giriş yapın."` | *Pending live screenshot confirmation* | `![T4 Sign-Out Gate](screenshots/T4_signout_gate.png)` |
| **T5** | Multi-account data isolation | 1. Sign in as **Account A**, create a plan or join an event/save an offer; verify `#account` → *Kişisel Verilerim*.<br>2. Sign out and sign in as **Account B**.<br>3. Check `#account` → *Kişisel Verilerim*. | Account B does **not** see Account A's personal `user_interactions` (`joined`/`saved`/`voted`) or ownership actions, enforced by PostgreSQL RLS (`auth.uid() = user_id`). | *Pending live screenshot confirmation* | `![T5 Account A](screenshots/T5_account_a.png)` / `![T5 Account B](screenshots/T5_account_b.png)` |

### Automated Unit Tests
- `npm --prefix frontend test`: **38/38 PASS** (`125ms` — includes `date.test.js`, `adapter.test.js`, `rbac.test.js`, `services.test.js`, `supabaseAdapter.test.js`, and new `calendar.test.js`).
- `npm --prefix frontend run build`: **PASS** (`vite build` completed in `440ms`; bundle output `dist/assets/index-*.js`).

---

## 6. Code & Evidence Links

- **GitHub Repository:** https://github.com/haticebozdere/vibe-campus-website
- **Federated Sign-In Commits (on `main`):**
  - Supabase PostgreSQL schema, RLS & PKCE adapter (`4cd4007`): https://github.com/haticebozdere/vibe-campus-website/commit/4cd400705dd694c786939a7278ccdd2d9c63c985
  - Google OAuth UI, URL cleanup & `#hash` Auth Gate (`996bd78`): https://github.com/haticebozdere/vibe-campus-website/commit/996bd78465670074f701babc442eca059c822d74
  - Google session error resilience (`d664454`): https://github.com/haticebozdere/vibe-campus-website/commit/d664454fdc525c10ca7f4529b19b579d2f2ddcd0
  - RLS/GRANT hardening & R5 personal data card (`43c9e6f`): https://github.com/haticebozdere/vibe-campus-website/commit/43c9e6f66fbad2191f69b7caee03bda551c93fdc
- **HW 05 Report & Events Export PR:** https://github.com/haticebozdere/vibe-campus-website/pull/8 (`feat/calendar-ics-and-hw05-report`)
- **Demo Video (DYS Submission):** `DART_HW05_Demo.mp4` — 2–4 min, 720p single MP4; starts with team & product name (`Team DART` / `VIBE`), demonstrates T1–T5 in order, zero secrets/tokens/passwords on screen.
- **Submission Rule:** Submitted via DYS by the team's main contact only (1 PDF + 1 MP4) before **Friday, December 25, 2026 · 11:59 PM**.
