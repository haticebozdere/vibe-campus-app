# HANDOFF.md — VIBE Campus App Canlı Devir-Teslim Panosu

> **Son Güncelleme:** 2026-12-25 11:36 (+03:00) · **Güncelleyen:** Yusuf Berke (Antigravity)
> **Aktif Hedef:** Faz 1 — **SE 2001 HW 05 (Federated Identity Sign-In)** · **Deadline:** 25 Aralık 2026 23:59 *(Uygulama %100 Canlı — Test/Video/PDF kapanışı)*
> **Sonraki Hedef:** Faz 2 — **Final Project Demo Day** · **Tarih:** 8 Ocak 2027, DevOps Lab

---

## 1. Canlı Ortam & Ortam Değişkenleri (Sadece Adlar — DEĞER YAZMA!)

| Bileşen | Sorumlu | Durum | Not |
| :--- | :--- | :--- | :--- |
| **GitHub Repo** | Hatice (`haticebozdere/vibe-campus-app`) | Aktif | `refactor/modular-frontend` → `main` merge sonrası herkes `main`'den branch açar |
| **Vercel (Frontend)** | Hatice | Canlı (`https://vibe-campus-app.vercel.app`) | Root Directory: `frontend` · PR #4/#5/#6 yayında |
| **Supabase (PostgreSQL + Auth)** | Yavuz | Aktif | `database/schema.sql` + `database/seed.sql` canlı DB'de çalıştırıldı |
| **Google Cloud OAuth Client** | Yavuz | Aktif (Production) | `openid email profile`, canlı Vercel & localhost redirect URI'ları eklendi |

**Frontend `.env.local` / Vercel Env Değişkenleri (public — şablon: `frontend/.env.example`):**
- `VITE_SUPABASE_URL` *(Supabase Project URL)*
- `VITE_SUPABASE_ANON_KEY` *(Supabase anon/public key)*

**Sunucu Tarafı (Yalnızca Supabase Dashboard → Auth → Google):**
- `GOOGLE_CLIENT_ID` ve `GOOGLE_CLIENT_SECRET` *(Frontend'e ve repoya ASLA konmaz!)*

**Canlı URL:** https://vibe-campus-app.vercel.app

---

## 2. Çakışmasız 4 Kişilik Aktif Dosya Sahipliği (Zero Merge Conflict)

| Üye & AI Aracı | Branch | Kilitli Dosyalar (Başkası Dokunmaz) | Teslim Çıktısı | Durum |
| :--- | :--- | :--- | :--- | :--- |
| **Yavuz** *(Gemini Pro / Antigravity)* | `refactor/modular-frontend` → `main` | `AGENTS.md`, `GEMINI.md`, `HANDOFF.md`, `docs/VIBE-TEAM-AI-GUIDE.md`, `database/*`, `frontend/vercel.json`, `frontend/.env.example`, `frontend/package.json`, `frontend/src/adapters/supabaseClient.js`, `frontend/src/adapters/supabaseAdapter.js`, `frontend/src/services/planService.js` (satır 77), `frontend/tests/supabaseAdapter.test.js` | SQL+RLS şeması, PKCE `supabaseAdapter` + mock birim testler, Supabase + Google OAuth kurulumu, DYS final teslimi | Kod & SQL Tamamlandı |
| **Hatice** *(Codex + Antigravity)* | `feat/oauth-ui-and-auth-gate` | `frontend/index.html`, `frontend/src/core/router.js`, `frontend/src/main.js`, `frontend/src/services/authService.js`, `frontend/src/features/auth/accountView.js` | Vercel canlı deploy, "Sign in with Google" + `onAuthStateChange`, T3 `?error=` + `replaceState`, `#hash` T4 Auth Gate, açık demo parolalarının kaldırılması | Tamamlandı |
| **Yusuf Berke** *(Antigravity)* | `feat/personal-activity-and-qa` | `frontend/src/features/auth/myActivitySection.js` (yeni), `frontend/tests/authGate.test.js` (yeni), `docs/hw05/screenshots/*` | Kişisel Verilerim (R5/T5) UI bileşeni, T3/T4/T5 birim testleri, secret taraması, `DART_HW05_Demo.mp4` | Kod, testler ve secret taraması tamamlandı (canlı T1–T5 ekran görüntüleri + video bekliyor) |
| **Furkan Egemen** *(Antigravity)* | `feat/calendar-ics-and-hw05-report` | `frontend/src/core/utils/calendar.js` (yeni), `frontend/tests/calendar.test.js` (yeni), `frontend/src/services/eventService.js`, `frontend/src/features/events/eventsView.js`, `docs/hw05/HW05_Report.md`, `docs/final-demo/Final_Slides_Outline.md` | Tek tık `.ics` takvim indirme, `events` tarih + RSVP sayacı, HW 05 PDF raporu (resmi HW 04 rol adlarıyla) + Final Demo slayt taslağı | Tamamlandı (`PR #8` `main`'e merge edildi) |

---

## 3. HW 05 Kabul Kriterleri Kontrol Listesi

- [x] **Altyapı Kodu (Yavuz):** `database/schema.sql`, `database/seed.sql`, `supabaseClient.js` (PKCE), `supabaseAdapter.js` (RLS + `user_interactions` + `vibe_demo_*` izolasyonu + no-op `replaceAll`), `planService.js` sahiplik düzeltmesi, `supabaseAdapter.test.js`.
- [x] **R1:** Google Identity Provider aktif (Supabase Auth + Google Cloud OAuth 2.0/OIDC — Production mode, `accounts.google.com` yönlendirmesi canlı doğrulandı).
- [x] **R2:** Giriş ekranında birincil **"Sign in with Google"** butonu var; mevcut yerel demo girişi açık parola göstermeden ikincil olarak korunuyor (oturumsuz işletme giriş/başvuru `vibe_demo_*` fallback desteği eklendi).
- [x] **R3:** Standart OIDC / OAuth 2.0 PKCE akışı resmi `@supabase/supabase-js` SDK ile kullanılıyor (token sunucuda doğrulanıyor, URL `replaceState` ile temizleniyor).
- [x] **R4:** İlk girişte `on_auth_user_created` trigger'ı `profiles` satırı oluşturuyor; sonraki girişlerde `auth.users.id` (UUID) ile aynı hesap bulunuyor.
- [x] **R5:** Giriş sonrası kullanıcının adı ve yalnızca kendi verileri (`#account` → **"Kişisel Verilerim (Sadece Bana Özel)"** kartı + RLS `user_interactions`) görünüyor.
- [x] **R6 / T4:** Çıkış (sign-out) sonrası `#hash` Auth Gate devrede; giriş yapmadan hiçbir ekran açılmıyor, `#login`'e yönlendiriliyor (`main.js` UTF-8 mojibake ve `planFilter: 'Tümü'` hatası düzeltildi).
- [ ] **T1–T5:** 2 farklı Google hesabıyla canlı test + ekran görüntüleri + `DART_HW05_Demo.mp4` (2–4 dk, 720p — Yusuf Berke).
- [x] **Güvenlik (Kod & UI):** Repo ve canlı UI'da sıfır secret/token/açık demo parolası doğrulandı *(PDF ve video teslim öncesi son kez kontrol edilecek)*.
- [ ] **Teslim (DYS · Yavuz):** 1 PDF (`HW05_Report` — Furkan Egemen) + 1 MP4 (`DART_HW05_Demo.mp4` — Yusuf Berke).

---

## 4. Ekip İçin Güncel AI Başlangıç Promptları (Kopyala-Yapıştır)

### Hatice Bozdere (Codex · Branch: `feat/oauth-ui-and-auth-gate`)
```text
Read `AGENTS.md`, `HANDOFF.md`, and `docs/VIBE-TEAM-AI-GUIDE.md` first.
I am Hatice working on branch `feat/oauth-ui-and-auth-gate`.
Stay strictly within my locked files: `frontend/index.html`, `frontend/src/core/router.js`, `frontend/src/main.js`, `frontend/src/services/authService.js`, and `frontend/src/features/auth/accountView.js`.

Implement the following using the already-created `supabaseAdapter.js` and `supabaseClient.js`:
1. Wire `main.js` to use `createSupabaseAdapter()` when Supabase env vars are configured (falling back safely to `createLocalStorageAdapter()` only when env vars are absent).
2. Add a primary **"Sign in with Google"** button in `accountView.js` calling `services.auth.loginWithGoogle()` (which triggers `adapter.signInWithGoogle()` with `prompt: 'select_account'`). Keep existing local demo login options as a secondary collapsed/labeled "Yerel Demo Girişi (R2)" section, and REMOVE all plaintext password hints (`VibeDemo!26`, `KafeDemo!26`) and prefilled password dots (`00000000000`) from the UI so zero passwords ever appear on screen or in demo videos.
3. Subscribe to `adapter.onAuthStateChange` in `main.js` so PKCE Google OAuth redirects hydrate the session immediately without needing F5.
4. Handle OAuth cancelled/failed redirects (HW 05 T3): call `adapter.consumeOAuthRedirectResult()` on startup; if an error/cancel is present, display a clear Turkish banner (`Google ile giriş iptal edildi. Tekrar deneyebilir veya diğer giriş seçeneklerini kullanabilirsin.`) without crashing, and clean the URL immediately with `window.history.replaceState`.
5. Implement `#hash` routing (`#home`, `#plans`, `#pulse`, `#lost-found`, `#events`, `#offers`, `#account`, `#login`) + Full Auth Gate (HW 05 T4):
   - In `main.js`, `syncAllData()` must call `services.auth.getCurrentUser()` FIRST. If `!isAuthenticated(actor)`, do NOT query any data tables — reset `plans, pulse, lostItems, events, offers, businesses` to `[]` in store and route to `#login` (`account` view).
   - Keep `hashchange` listener and `<nav>` clicks guarded: if an unauthenticated user clicks any nav tab or navigates to `#plans` after logout, immediately snap back to `#login` with status message `"Bu sayfayı görüntülemek için lütfen giriş yapın."`.
   - On `logout`, clear session + reset store arrays to `[]` and route to `#login` (NOT `home`).
   - Update `index.html` default `"Misafir"` text to `"Giriş yap"`, and remove `"Misafir olarak devam et"` from `accountView.js`.
6. Export a clean mount hook/slot in `accountView.js` (or import `renderMyActivitySection` if present) so Yusuf's personal activity panel integrates cleanly without merge conflicts.
7. Run `npm --prefix frontend test` and `npm --prefix frontend run build`, fix any issues, update `HANDOFF.md` with the live Vercel URL and completed status, and summarize the changes for my PR.
```

### Yusuf Berke Yılmaz (Antigravity · Branch: `feat/personal-activity-and-qa`)
```text
`AGENTS.md`, `HANDOFF.md` ve `docs/VIBE-TEAM-AI-GUIDE.md` dosyalarını oku.
Ben Yusuf Berke, `feat/personal-activity-and-qa` branch'inde çalışıyorum.
Yalnızca kilitli dosyalarımda çalış: `frontend/src/features/auth/myActivitySection.js` (yeni dosya), `frontend/tests/authGate.test.js` (yeni dosya) ve `docs/hw05/screenshots/`.

GÖREVLERİM:
1. `frontend/src/features/auth/myActivitySection.js` modülünü yaz (`escapeHtml()` ve mevcut `.vibe-card` CSS sınıflarını kullanarak):
   - Giriş yapan kullanıcıya (`state.actor`) yalnızca **kendi oluşturduğu planları** (`creatorId === actor.id`), **katıldığı planları/etkinlikleri** (`joined === true`) ve **kaydettiği kampanyaları** (`saved === true`) gösteren "Kişisel Verilerim (Sadece Bana Özel)" kartını render etsin (HW 05 R5 ve T5'te iki farklı Google hesabının veri izolasyonunu ekranda net gösterecek).
2. `frontend/tests/authGate.test.js` birim test dosyasını yaz (`node --test`):
   - T3 (OAuth `?error=access_denied` iptal dönüşü temiz mesaj üretir, çökmez),
   - T4 (oturum kapalıyken korumalı sayfa `#plans` erişimi `#login`'e yönlenir ve veri dizileri boş kalır),
   - T5 (`renderMyActivitySection` Kullanıcı A ve Kullanıcı B için yalnızca kendi verilerini gösterir).
3. Tüm repoda (`frontend/`, `database/`, `docs/`, `.gitignore`) gerçek secret, `service_role` anahtarı veya sızmış token olup olmadığını tara (sentetik demo verilerini ayırarak kısa rapor çıkar).
4. `npm --prefix frontend test` ve `npm --prefix frontend run build` çalıştır, hepsi geçince `HANDOFF.md`'yi güncelle.
```

### Furkan Egemen Piliç (Antigravity · Branch: `feat/calendar-ics-and-hw05-report`)
```text
`AGENTS.md`, `HANDOFF.md` ve `docs/VIBE-TEAM-AI-GUIDE.md` dosyalarını oku.
Ben Furkan Egemen, `feat/calendar-ics-and-hw05-report` branch'inde çalışıyorum.
Yalnızca kilitli dosyalarımda çalış: `frontend/src/core/utils/calendar.js` (yeni), `frontend/tests/calendar.test.js` (yeni), `frontend/src/services/eventService.js`, `frontend/src/features/events/eventsView.js`, `docs/hw05/HW05_Report.md`, `docs/final-demo/Final_Slides_Outline.md`.

GÖREVLERİM:
1. `frontend/src/core/utils/calendar.js` + `frontend/tests/calendar.test.js` yaz:
   - Saf Vanilla JS (0 bağımlılık) ile geçerli RFC 5545 `.ics` metni üreten `buildIcsContent({ title, location, description, startDate, durationMinutes })` ve tarayıcıda dosya indiren `downloadIcsFile(...)` fonksiyonlarını yaz (Product Vision "One-Click Native Calendar Sync" hedefi).
2. `frontend/src/services/eventService.js` ve `frontend/src/features/events/eventsView.js` güncelle (mevcut `services.test.js` testlerini kırmadan!):
   - `createClubEvent` içinde isteğe bağlı `schedule` alanını kaydet (HW 04 S3.1).
   - `eventsView.js` içinde `participantCount` (RSVP katılımcı sayısı, HW 04 S3.3) göster ve onaylı etkinliklere "Takvime Ekle (.ics)" butonu ekle (`escapeHtml()` zorunlu).
3. `docs/hw05/HW05_Report.md` taslağını HW 05 rubriğine %100 uyumlu hazırla:
   - **İlk Sayfa:** Team DART, VIBE (Verified Information Bulletin for Events), 4 üye adı (Durmuş Yavuz Ceylan, Hatice Bozdere, Yusuf Berke Yılmaz, Furkan Egemen Piliç).
   - **Bölüm 1 — Provider & Reason:** Google (OIDC / OAuth 2.0 via Supabase Auth) — MSKÜ öğrencilerinin neredeyse tamamında mevcut hesap olması ve parola saklamadan güvenli kimlik doğrulama sağlaması (2–3 cümle).
   - **Bölüm 2 — User Stories (HW 04 Resmi Rol Adlarıyla — ÖNEMLİ!):**
     - `US-AUTH-1`: As a **Campus Attendee & Information Consumer**, I want to sign in to VIBE with my Google account so that I can join campus plans and track my saved items without creating a new password.
     - `US-AUTH-2`: As a **Campus Attendee & Information Consumer**, I want to sign out on a shared campus computer so that no one else can access my personal plans or saved offers afterward.
     - `US-AUTH-3`: As an **Event Organizer & Bulletin Publisher**, I want my returning Google sign-ins to link automatically to the same immutable account ID so that my published club events and campaigns remain under my verified identity.
   - **Bölüm 3 — Sign-In Flow Diagram (Mermaid Sequence Diagram):** Gerçek PKCE akışı (`User → VIBE Web (Vercel) → Supabase Auth Server → Google OAuth 2.0/OIDC → Supabase Auth Callback [Server-Side JWT Verification & DB Trigger] → PostgreSQL RLS`).
   - **Bölüm 4 — Implementation:** `@supabase/supabase-js` (PKCE), sunucu taraflı token doğrulama, `auth.users.id` (UUID) ↔ `public.profiles` trigger eşlemesi, `public.user_interactions` RLS izolasyonu + secret'ları maskeli kısa kod parçaları.
   - **Bölüm 5 — Test Results (T1–T5):** Adımlar, beklenen/gerçek sonuç ve Yusuf'un `docs/hw05/screenshots/` ekran görüntüleri için yer tutucular.
   - **Bölüm 6 — Code Link:** GitHub PR / commit link alanı.
4. `docs/final-demo/Final_Slides_Outline.md` içine 4 Ocak için 6–8 slaytlık 5 dakikalık sunum iskeletini (HW 03 personalar, HW 04 senaryoları, dürüst "Not Completed" listesi: HW 04 S6 Moderasyon Kuyruğu & İki Yönlü Calendar/Push Bildirimleri) yaz.
5. `npm --prefix frontend test` ve `npm --prefix frontend run build` çalıştır, hepsi geçince `HANDOFF.md`'yi güncelle.
```

---

## 5. Devir Günlüğü (Changelog)
- **2026-12-25 11:36 (Yusuf Berke / Antigravity):** `feat/personal-activity-and-qa` kapsamında (taban: `main` `3f0efae`) `frontend/src/features/auth/myActivitySection.js` (`renderMyActivitySection`, `escapeHtml()` ve `.vibe-card` kullanarak `creatorId === actor.id` / `joined === true` / `saved === true` strict izolasyonu) ve `frontend/tests/authGate.test.js` (T3 OAuth iptal + URL temizliği, T4 oturumsuz `#plans` → `#login` ve boş diziler, T5 Kullanıcı A/B veri izolasyonu ve XSS koruması) eklendi. `frontend/`, `database/`, `docs/` ve `.gitignore` secret taraması tamamlandı: gerçek secret, `service_role`, `GOOGLE_CLIENT_SECRET`, JWT veya commit edilmiş `.env` bulunmadı (yalnızca `seed.js` ve testlerde sentetik demo verileri, doküman/örnek dosyalarda maskeli adlar mevcut). Yeni env anahtarı yok. `npm --prefix frontend test`: **41/41 PASS**. `npm --prefix frontend run build`: **PASS** (`663ms`). Sıradaki: değişiklikleri GitHub'a `feat/personal-activity-and-qa` branch'i olarak PR ile göndermek ve canlı `https://vibe-campus-app.vercel.app` üzerinde 2 farklı Google hesabıyla T1–T5 ekran görüntülerini (`docs/hw05/screenshots/`) + `DART_HW05_Demo.mp4` videosunu kaydetmek.
- **2026-12-25 02:25 (Furkan / Antigravity):** `feat/calendar-ics-and-hw05-report` branch'inde saf Vanilla JS RFC 5545 `.ics` üreteci (`frontend/src/core/utils/calendar.js`) ve testleri (`frontend/tests/calendar.test.js`) eklendi; `frontend/src/services/eventService.js` içinde isteğe bağlı `schedule` ve `participantCount` normalizasyonu yapıldı (eski `services.test.js` kırılmadan); `frontend/src/features/events/eventsView.js` içine `schedule` form alanı, RSVP katılımcı sayısı ve onaylı etkinlikler için `escapeHtml()` korumalı `"Takvime Ekle (.ics)"` data-URI indirme bağlantısı eklendi; HW 05 rubriğine uyumlu `docs/hw05/HW05_Report.md` (resmi HW 04 rol adları, PKCE Mermaid diyagramı, RLS/UUID kod özetleri, T1–T5 tablosu) ve 8 slaytlık `docs/final-demo/Final_Slides_Outline.md` oluşturuldu. Yeni env anahtarı yok. `npm --prefix frontend test`: **38/38 PASS**. `npm --prefix frontend run build`: **PASS** (`440ms`). Sıradaki: branch commit/push + PR açma, Yusuf'un `docs/hw05/screenshots/` T1–T5 ekran görüntülerini rapora ekleyip PDF dışa aktarma.
- **2026-12-24 20:22 (Yavuz / Bağımsız Son Denetim Sertleştirmesi):** Bağımsız denetim bulgularının tamamı kapatıldı: `database/schema.sql` içine PostgreSQL `GRANT ... TO authenticated`, `profiles_update_admin_only` RLS sertleştirmesi ve `pulse_posts` `category`/`status` sütunları eklendi; `database/seed.sql` başlangıç plan tarihleri 8 Ocak Final Demo sonrasına (`+21..+24` gün, `ON CONFLICT DO UPDATE`) taşındı; `accountView.js` içinde `#vibe-my-activity` ("Kişisel Verilerim") R5/T5 kartı bağlandı (Yusuf'un `myActivitySection.js` PR'ı ile çakışmasız); `supabaseAdapter.js` içinde `pulse` kategori/durum kalıcılığı + geriye dönük sütun koruması eklendi; eski tek-dosya `frontend/plans/plans.html` prototipi repodan temizlendi (`31/31 PASS`).
- **2026-12-24 19:55 (Yavuz / Canlı Denetim & Hotfix):** Canlı `https://vibe-campus-app.vercel.app` denetiminde tespit edilen `frontend/src/main.js` UTF-8 mojibake hatası (`planFilter: 'Tümü'` filtresini bozan ve T4 uyarısında bozuk karakter gösteren çift kodlama) temizlendi; Hatice'nin bildirdiği oturumsuz R2 yerel demo işletme girişi/başvurusu için `supabaseAdapter.js` içinde izole `vibe_demo_*` `businesses` fallback desteği ve 2 yeni regresyon testi (`29/29 PASS`) eklendi.
- **2026-12-22 (Hatice / Codex):** Vite ortam değişkenleri `main.js` üzerinden açıkça Supabase istemcisine aktarıldı. Public env değerlerinin derlemeye dahil olduğu, Google girişinin PKCE yetkilendirme adresine yönlendirdiği ve 27/27 birim testinin geçtiği doğrulandı. İlk canlı giriş denemesinde bildirilen Supabase proje alan adı DNS hatası verdi; doğru Project URL ekip tarafından sonradan doğrulandı ve yerel yapılandırmaya eklendi. Canlı hesap testleri bekliyor.
- **2026-12-22 (Hatice / Codex):** `feat/oauth-ui-and-auth-gate` branch'inde Google OAuth giriş butonu, Supabase adaptör seçimi, PKCE dönüş mesajı ve URL temizliği, #hash giriş zorunluluğu, çıkışta veri temizliği, demo girişlerinde açık parola/kimlik örneklerinin kaldırılması ve Kişisel Verilerim paneli için `#vibe-my-activity` bağlantı noktası eklendi. Dosyalar: `frontend/index.html`, `frontend/src/core/router.js`, `frontend/src/main.js`, `frontend/src/services/authService.js`, `frontend/src/features/auth/accountView.js`. Yeni env anahtarı yok. `npm.cmd --prefix frontend test`: 27/27 geçti. `npm.cmd --prefix frontend run build`: başarılı. Sıradaki: Vercel/Supabase canlı Google T1–T5 doğrulaması; Supabase yapılandırıldığında misafir işletme giriş/başvuru işlemlerinde adaptörün demo kayıtlarına oturum açmadan erişim desteği Yavuz ile netleştirilmeli. Commit/push yapılmadı.
- **2026-12-22 01:55 (Yavuz):** Red-Team revize mimari uygulandı: `AGENTS.md`, `GEMINI.md`, `HANDOFF.md`, `docs/VIBE-TEAM-AI-GUIDE.md` güncellendi; `database/schema.sql`, `database/seed.sql`, `database/README.md`, `frontend/vercel.json`, `frontend/.env.example`, `supabaseClient.js`, `supabaseAdapter.js`, `planService.js` (satır 77) ve `supabaseAdapter.test.js` eklendi.
- **2026-12-22 01:10 (Yavuz):** `AGENTS.md`, `GEMINI.md` ve `HANDOFF.md` ilk sürümü oluşturuldu.
