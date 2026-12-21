# AGENTS.md — VIBE Campus App (Team DART · Multi-AI Contract)

Bu dosya **Codex**, **Antigravity (Gemini)** ve diğer tüm AI kodlama ajanları için ortak çalışma sözleşmesidir.

## 1. Oturum Başında ve Sonunda Zorunlu Protokol
1. **Başlarken oku:** Önce bu dosyayı, ardından [`HANDOFF.md`](HANDOFF.md) dosyasını oku. Frontend mimari detayları için [`docs/VIBE-TEAM-AI-GUIDE.md`](docs/VIBE-TEAM-AI-GUIDE.md) tek doğruluk kaynağıdır.
2. **Dosya kilidine uy:** `HANDOFF.md` içindeki "Aktif Dosya Sahipliği" tablosunda başka bir üyeye ait dosyalara gerekmedikçe dokunma (merge conflict önleme).
3. **Bitirirken doğrula:** Her kod değişikliğinden sonra aşağıdakileri çalıştır:
   ```bash
   npm --prefix frontend test
   npm --prefix frontend run build
   ```
4. **Bitirirken `HANDOFF.md` güncelle:** Biten işi, değişen dosyaları, yeni env anahtarı varsa adını (ASLA değerini değil) ve sıradaki adımı `HANDOFF.md`'ye tek parça yaz.

## 2. Kesinleşen Mimari (2026-12-22 — Red-Team Revize)
- **Platform:** Tamamen **responsive web** (mobil uygulama / Flutter / Expo yok).
- **Frontend:** `frontend/` — Vite + Saf Vanilla HTML/CSS/ES Modules → **Vercel** (GitHub `main` merge ile otomatik HTTPS canlı yayın).
- **Backend / DB / Auth:** **Supabase** (PostgreSQL + Google OAuth 2.0 / OIDC PKCE + Row Level Security).
- **Bağımlılık istisnası:** `VIBE-TEAM-AI-GUIDE.md` Kural 10'a ek olarak, yalnızca resmi `@supabase/supabase-js` paketine izin verilir; başka UI framework'ü (React/Vue vb.) eklenmez.
- **Auth Gate (HW 05 T4):** Tüm uygulama giriş gerektirir. Oturum açmamış (`guest`) kullanıcı doğrudan `#login` giriş ekranını görür (mevcut giriş seçenekleri ikincil olarak korunur + birincil **"Sign in with Google"** eklenir). Çıkış yapınca korumalı hiçbir ekran açılamaz, kullanıcı tekrar `#login` ekranına yönlendirilir.

## 3. Değiştirilemez Güvenlik, Mimari ve 6 Red-Team Kuralı
- **SIFIR SECRET SIZINTISI (HW 05 Fail Kuralı):** `GOOGLE_CLIENT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, gerçek kullanıcı şifreleri veya erişim token'ları **asla** frontend koduna, `.env` dosyasına (commit edilmez), ekran görüntülerine, loglara, `HANDOFF.md`'ye veya PDF raporuna yazılmaz. Frontend yalnızca public `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` kullanır.
- **Red-Team Kural 1 — Ekranda Açık Demo Parola Yasağı:** UI içinde hiçbir açık parola ipucu (`VibeDemo!26`, `KafeDemo!26` vb.) veya ön-dolu parola/kimlik noktası (`00000000000`) gösterilmez.
- **Red-Team Kural 2 — PKCE + URL Temizliği:** `supabaseClient.js` mutlaka `flowType: 'pkce'`, `detectSessionInUrl: true` kullanır. OAuth callback veya `?error=` parametresi okunduğu anda `window.history.replaceState` ile URL'deki hassas/hata parametreleri temizlenir.
- **Red-Team Kural 3 — Hesap Seçici Zorunluluğu (`prompt: 'select_account'`):** `signInWithGoogle` çağrısı T3 iptal ve T5 çoklu kullanıcı testleri için mutlaka `queryParams: { prompt: 'select_account' }` gönderir.
- **Red-Team Kural 4 — `#hash` Tabanlı T4 Auth Gate:** `#home`, `#plans`, `#pulse`, `#lost-found`, `#events`, `#offers`, `#account`, `#login` hash yönlendirmesi zorunludur; çıkış sonrası korumalı hash veya menüye tıklandığında anında `#login`'e geri atılır ve net uyarı gösterilir.
- **Red-Team Kural 5 — `syncAllData` Misafir Erken Çıkışı:** `syncAllData()` önce yalnızca `services.auth.getCurrentUser()` çağırır; `!isAuthenticated(actor)` ise DB tablolarına sorgu atmadan store dizilerini `[]` sıfırlayıp erken döner.
- **Red-Team Kural 6 — Veri İzolasyonu (Google = %100 Supabase / Demo = İzole `vibe_demo_*`):** Google OAuth oturumu yalnızca Supabase PostgreSQL + `public.user_interactions` (RLS `auth.uid() = user_id`) kullanır (`localStorage`'dan içerik okumaz); yerel `demo_*` oturumları izole `vibe_demo_*` anahtarlarını kullanır. `supabaseAdapter.replaceAll()` Supabase modunda güvenli no-op'tur.
- **Sözleşme & Güvenlik Sabitleri:** `REQUIRED_ADAPTER_METHODS` (11 metot) ve `sanitizeSession` 9 anahtarı bozulmaz; token doğrulaması Supabase Auth sunucusunda yapılır; hesap eşleştirmesi immutable `auth.users.id` (UUID) iledir; tüm dinamik metinler `escapeHtml()` ile temizlenir; yetki kontrolleri `src/core/auth/rbac.js` (`can()`) üzerinden yapılır.

## 4. Git & Teslim Disiplini (Team Agreement)
- `main` branch'ine doğrudan commit atma; `feat/<konu>`, `fix/<konu>`, `docs/<konu>` branch'i açıp PR ile merge et.
- Conventional Commits kullan (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- Dosyaları BOM'suz UTF-8 ve LF satır sonuyla kaydet.
