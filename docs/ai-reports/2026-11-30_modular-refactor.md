# VIBE Kampüs — Modüler Frontend Yeniden Yapılandırma Teknik Raporu

- **Tarih:** 2026-11-30
- **Kapsam:** Monolitik `vibe-kampus(1).html` (855 satır) referansının Vite + Saf Vanilla HTML / CSS / ES Modules + Asenkron Service & Adapter mimarisine taşınması
- **Build & Test Durumu:** `npm test` **14/14 PASS** (100.6 ms) · `npm run build` **PASS** (27 modül, 154 ms, 0 uyarı)

---

## 1. Mimari Dönüşüm Özeti

Monolitik tek dosya prototipinde iç içe geçmiş CSS, DOM üretimi, durum yönetimi, iş kuralları ve `localStorage` erişimi sorumluluklarına göre ayrıldı:

- **Konfigürasyon & Kabuk:** Kök `.gitignore`, `frontend/package.json` (`vite` yalnız `devDependencies`, 0 runtime bağımlılığı), `frontend/vite.config.js`, `frontend/index.html`, `frontend/src/main.js`.
- **Stil Katmanı (`src/styles/`):** `tokens.css` (tasarım değişkenleri), `base.css` (kabuk, tipografi, animasyon, `≤480px` mobil kuralları), `components.css` (kartlar, rozetler, filtre/arama çubuğu, katılımcı paneli).
- **Çekirdek Katmanı (`src/core/`):** `store.js`, `router.js`, `utils/date.js`, `utils/dom.js`, `utils/id.js`.
- **Soyutlama Katmanı (`src/adapters/`):** `storageAdapter.interface.js` (sözleşme doğrulayıcı), `localStorageAdapter.js` (aktif yerel adaptör), `apiAdapter.stub.js` (Sprint 3 PostgreSQL + SSO geçiş iskeleti).
- **Asenkron Servis Katmanı (`src/services/`):** `planService.js`, `pulseService.js`, `lostFoundService.js`, `eventService.js`, `offerService.js`, `authService.js`.
- **Özellik Görünümleri (`src/features/`):** `home`, `plans`, `pulse`, `lost-found`, `events`, `offers`, `auth` (toplam 10 ekran ve 4 rol).
- **Temizlik:** Onaylı olarak `frontend/` altındaki 4 boş yer tutucu klasör (`login`, `lost-and-found`, `plans`, `pulse`) kaldırıldı.

---

## 2. Veri Sözleşmesi ve Kalıcılık Tasarımı

UI katmanı `localStorage` API'sine hiçbir noktada doğrudan erişmez; tüm veri okuma/yazma işlemleri servisler üzerinden `StorageAdapter` sözleşmesine (`list`, `getById`, `create`, `update`, `remove`, `replaceAll`, `getMeta`, `setMeta`, `getSession`, `setSession`, `clearSession`) yönlendirilir.

| Kaynak | Anahtar (`localStorageAdapter`) | Notlar |
| :--- | :--- | :--- |
| `plans` | `vibe_plans_v5` | Geriye dönük tam uyumlu; `id`'siz eski kayıtlar veri kaybı olmadan kararlı `id` kazanır. |
| `pulse` | `vibe_pulse_v1` | Kalıcı `id` ve doğrulama oy durumu. |
| `lost-found` | `vibe_lost_found_v1` | Kalıcı `id`, `lost` / `found` tür doğrulaması. |
| `events` | `vibe_events_v1` | Öne çıkan ve kulüp duyurusu etkinlikleri + katılım durumu. |
| `offers` | `vibe_offers_v1` | İşletme kampanyaları + öğrenci kayıt durumu. |
| `businesses` | `vibe_businesses_v1` | İşletme kayıtları; başvuruda parola yalnız SHA-256 `passwordHash` olarak saklanır. |
| `auth-meta` | `vibe_auth_meta_v1` | Öğrenci kulüp etkinlik yayın yetkisi. |
| `session` | `vibe_session_v1` | Yalnızca güvenli oturum profili (`role`, `name`, `email`, `businessId`, `permissions`). |

---

## 3. Çözülen Buglar ve Güvenlik Önlemleri

1. **Dizi İndeksi Bağımlılığı → Kalıcı `id`:** Plan, nabız, etkinlik, kampanya, işletme ve açık katılımcı panelleri dizi indeksi yerine kalıcı `id` ile yönetilir; silme/ekleme/süre aşımı sonrası kayma riski giderildi.
2. **`futureDateStr` UTC Kayması → `localDateStr`:** `toISOString().split('T')[0]` yerine yerel yıl/ay/gün bileşenleri kullanılır; Türkiye saatinde (`UTC+3`) gece `00:00–02:59` tarih kayması engellendi.
3. **`localStorage` Dayanıklılığı:** Tüm `JSON.parse`, `getItem`, `setItem` ve `removeItem` çağrıları `try/catch` ve tip doğrulaması altındadır; bozuk JSON başlangıç verisine döner, `QuotaExceededError` durumunda bellek yedeği devreye girer.
4. **Kontenjan Kilidi & Katılımcı Senkronizasyonu:** `planService.toggleJoin` dolu plana (`count >= minimum && !joined`) yeni katılımı servis katmanında reddeder ve `count` ile `participants` listesini senkronize tutar.
5. **Plan Düzenleme Sınır Durumları:** `planService.update` mevcut katılımcı sayısının (`count`) altına `minimum` düşürülmesini engeller; `parsePlanDateTime` imkansız takvim tarihlerini (`2026-02-31` vb.) reddeder.
6. **Oturum & Parola Güvenliği:** `sanitizeSession` fonksiyonu `vibe_session_v1` yazımı ve okumasında `password`, `identity` (T.C. kimlik) ve `passwordHash` alanlarını kesin olarak temizler. Yeni işletme başvurularında parola düz metin saklanmaz (`hashDemoSecret` / SHA-256).
7. **Asenkron UI Dayanıklılığı & XSS Koruması:** `main.js` içindeki `runGuarded` sarmalayıcısı tüm asenkron `click` / `submit` çağrılarını `try/catch` içine alır, `isBusy` kilidiyle çift tıklama/çift gönderimi engeller ve durum mesajlarını `escapeHtml` / `textContent` ile güvenli biçimde `role="status"` alanına yansıtır.

---

## 4. Otomatik Doğrulama Kanıtları

- **Bağımlılık Kurulumu:** `npm --prefix frontend install` → 14 paket eklendi, **0 zafiyet**.
- **Birim Testleri (`npm --prefix frontend test`):**
  - `tests/date.test.js`: 5/5 geçti (yerel tarih, Türkçe format, geçersiz tarih reddi, geçmiş zaman engeli, 1 saatlik süre toleransı).
  - `tests/adapter.test.js`: 4/4 geçti (adapter sözleşmesi, bozuk JSON kurtarma, kota hatası yedeği, oturum gizliliği).
  - `tests/services.test.js`: 5/5 geçti (`vibe_plans_v5` migrasyonu + süre temizliği, tek kişilik plan, dolu plan kilidi, `minimum < count` reddi, rol yetkisi, parola hash ve tüm modül akışları).
- **Üretim Derlemesi (`npm --prefix frontend run build`):**
  - `dist/index.html` (3.33 kB, gzip 0.99 kB)
  - `dist/assets/index-CZWgjb0h.css` (7.31 kB, gzip 2.17 kB)
  - `dist/assets/index--fYivoi0.js` (44.19 kB, gzip 14.00 kB)

---

## 5. Sprint 3 (PostgreSQL + SSO) Hazırlık Notu

`src/adapters/apiAdapter.stub.js` dosyası `StorageAdapter` sözleşmesini birebir karşılayacak şekilde hazırlandı. Sprint 3 backend endpoint'leri ve SSO oturum uçları tanımlandığında yalnızca `src/main.js` içindeki adapter örneği `createApiAdapter({ baseUrl })` ile değiştirilecek; görünüm ve servis katmanlarında yapısal kırılım gerekmeyecektir.

---

## 6. İterasyon #1 (Bug Fix + RBAC/Auth Mimarisi + Ekip/Web-AI Rehberi)

- **Tarih:** 2026-11-30
- **Doğrulama:** `npm test` **21/21 PASS** (119.0 ms) · `npm run build` **PASS** (28 modül, 178 ms, 0 uyarı)

### A. Kapatılan Canlı Test Bugları
1. **Favicon 404 Giderildi:** `frontend/public/favicon.svg` VIBE gradyan SVG logosu eklendi ve `frontend/index.html` içine `<link rel="icon" type="image/svg+xml" href="/favicon.svg">` tanımlandı (`dist/favicon.svg` otomatik paketleniyor).
2. **Görünür Form Hata Kutusu & Odaklanma:** Tüm formlar (`formCard`) `novalidate` + form içi `<div class="vibe-form-error" role="alert" hidden>` yapısına geçirildi. Geçmiş saat, `minimum < count` veya eksik zorunlu alan hatalarında `createValidationError(msg, field)` üzerinden hata hem üstteki `[role="status"]` hem de form içi `role="alert"` kutusuna basılır, görünür alana kaydırılır (`scrollIntoView({ block: 'nearest' })`) ve hatalı alana odaklanılır.
3. **LAN/HTTP `crypto.subtle` Yedeği:** `src/core/utils/id.js` içinde `hashDemoSecret` ve `createId`, güvenli olmayan HTTP/LAN ortamlarında `crypto.subtle` veya `crypto.randomUUID` tanımsız/kısıtlı olsa dahi deterministik JS yedeğiyle kırılmadan çalışır.

### B. Backend & PostgreSQL Hazır Auth / RBAC Katmanı
- **`src/core/auth/rbac.js`:** 4 standart rol (`guest`, `student`, `business`, `admin`), 3 hesap durumu (`active`, `pending_approval`, `suspended`), 14 granüler izin (`plan:*`, `pulse:*`, `lost_found:create`, `event:*`, `offer:*`, `admin:*`), `getEffectivePermissions(user)` ve kaynak sahipliği kontrollü merkezi `can(actor, permission, resource)` kuruldu.
- **Kanonik Oturum DTO'su (`vibe_session_v1`):** `{ id, role, status, displayName, email, authProvider, businessId, clubIds, permissions }` sözleşmesine geçirildi; Faz 2 eski oturum kayıtları `sanitizeSession` ile kayıpsız yükseltilir, parola/hash/T.C. kimlik kesin olarak dışlanır.
- **`creatorId` Sahiplik Migrasyonu:** Plan sahipliği `creatorId` alanına bağlandı; eski `vibe_plans_v5` kayıtlarındaki `owner: true` planlara otomatik `usr_student_demo` atanır.
- **REST/SSO Sözleşmesi:** `src/adapters/apiAdapter.stub.js` dosyası `/api/auth/sso`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`, `/api/admin/businesses/:id/approval`, `/api/admin/users/:id/permissions` ve tüm kaynak endpoint'leriyle güncellendi.

### C. Ekip & Web AI (Gemini Web) Rehberi
- `docs/VIBE-TEAM-AI-GUIDE.md` 8 bölüm halinde oluşturuldu (kurulum, altın kurallar, bağımlılık haritası, tam fonksiyon sözlüğü, 14 izinlik RBAC matrisi, DTO + PostgreSQL/REST eşleşmesi, modül geliştirme reçetesi ve Gemini Web kopyala-yapıştır başlangıç promptu).
