# VIBE Kampüs — Ekip ve Web AI (Gemini Web) Ana Mimari Rehberi

> **Bu dosya ne içindir?**
> Bu doküman VIBE Kampüs frontend mimarisinin tek doğruluk kaynağıdır. Ekip arkadaşları bu dosyayı doğrudan **Gemini Web** sohbetine yükleyerek/yapıştırarak kendi görevleri (Login/SSO, Planlar, Nabız, Kayıp Eşya, Etkinlikler, Kampanyalar, Backend/PostgreSQL) üzerinde mimariyi bozmadan geliştirme yapabilir.

---

## 1. Hızlı Kurulum & Çalıştırma

**Gereksinimler:** Node.js `>= 20` ve npm (0 runtime bağımlılığı; yalnızca geliştirme bağımlılığı olarak `vite` kullanılır, birim testleri yerleşik `node --test` ile çalışır).

```bash
# Bağımlılıkları kur (repo kökünden)
npm --prefix frontend install

# Geliştirme sunucusunu başlat (varsayılan: http://localhost:5173)
npm --prefix frontend run dev

# Tüm birim testlerini çalıştır (node --test)
npm --prefix frontend test

# Üretim derlemesini al (çıktı: frontend/dist/)
npm --prefix frontend run build
```

### Klasör Haritası (`vibe-campus-app/`)

```text
vibe-campus-app/
├── .gitignore
├── backend/                                 # Sprint 3 REST API + Kurumsal SSO (planlı)
├── database/                                # Sprint 3 PostgreSQL şeması & seed (planlı)
├── docs/
│   ├── VIBE-TEAM-AI-GUIDE.md                # Bu rehber (Ekip + Gemini Web referansı)
│   └── ai-reports/                          # Teknik raporlar & baskı/PDF özetleri
└── frontend/
    ├── index.html                           # Uygulama kabuğu + /favicon.svg + /src/main.js
    ├── package.json                         # Vite devDependencies & npm scriptleri
    ├── vite.config.js                       # Vite yapılandırması
    ├── public/
    │   └── favicon.svg                      # VIBE SVG logosu
    ├── tests/
    │   ├── date.test.js                     # Tarih/saat & UTC+3 sınır testleri
    │   ├── adapter.test.js                  # StorageAdapter, bozuk JSON & gizlilik testleri
    │   ├── rbac.test.js                     # Rol, hesap durumu, izin & sahiplik testleri
    │   └── services.test.js                 # 6 servis, creatorId migrasyonu & hata testleri
    └── src/
        ├── main.js                          # Bootstrap, asenkron olay delegasyonu, runGuarded
        ├── styles/
        │   ├── tokens.css                   # CSS değişkenleri (--ink, --mint, --orange...)
        │   ├── base.css                     # Kabuk, tipografi, animasyon, <=480px mobil
        │   └── components.css               # Kart, rozet, filtre, katılımcı, .vibe-form-error
        ├── core/
        │   ├── auth/
        │   │   └── rbac.js                  # ROLES, ACCOUNT_STATUS, PERMISSIONS, can()
        │   ├── store.js                     # Merkezi UI durumu (page, form, editingId, actor)
        │   ├── router.js                    # Ekran render, status/form alert, odak & imleç
        │   └── utils/
        │       ├── date.js                  # localDateStr, formatPlanDateTime, isPlanExpired
        │       ├── dom.js                   # escapeHtml, card, field, formCard, actionButton
        │       └── id.js                    # createId, createLegacyPlanId, hashDemoSecret
        ├── data/
        │   └── seed.js                      # Demo hesaplar ve 5 örnek plan + başlangıç verisi
        ├── adapters/
        │   ├── storageAdapter.interface.js  # StorageAdapter sözleşmesi & assertValidAdapter
        │   ├── localStorageAdapter.js       # Aktif yerel depolama adaptörü (try/catch korumalı)
        │   └── apiAdapter.stub.js           # Sprint 3 PostgreSQL + SSO REST sözleşme iskeleti
        ├── services/
        │   ├── planService.js               # Planlar CRUD, migrasyon, süre temizliği, katılım
        │   ├── pulseService.js              # Nabız listeleme, paylaşım, doğrulama oyu
        │   ├── lostFoundService.js          # Kayıp/bulundu ilanları
        │   ├── eventService.js              # Kulüp etkinlikleri & katılım
        │   ├── offerService.js              # İşletme kampanyaları & kaydetme
        │   └── authService.js               # Oturum, giriş, işletme başvurusu/onayı, yetkiler
        └── features/
            ├── home/homeView.js             # Keşfet ana ekranı
            ├── plans/plansView.js           # Planlar ekranı, filtre/arama & form
            ├── pulse/pulseView.js           # Kampüs Nabzı ekranı
            ├── lost-found/lostFoundView.js  # Kayıp Eşya ekranı
            ├── events/eventsView.js         # Kulüp Etkinlikleri ekranı
            ├── offers/offersView.js         # Kampanyalar ekranı
            └── auth/accountView.js          # Hesabım, Öğrenci/İşletme/Admin giriş & başvuru
```

---

## 2. Altın Mimari Kurallar (AI ve Ekip İçin)

1. **`localStorage` Erişim Yasağı:** Görünümler (`src/features/*`), servisler (`src/services/*`) ve `src/main.js` hiçbir koşulda `localStorage` nesnesine doğrudan dokunamaz. Tüm veri erişimi `StorageAdapter` üzerinden asenkron (`async`/`await`) yapılır.
2. **Merkezi RBAC (`can()`) Zorunluluğu:** Rol veya onay durumu için dağınık `if (actor.role === ...)` kontrolleri yazılmaz. Tüm buton görünürlüğü (`actionButton`) ve tüm servis mutasyonları `can(actor, PERMISSIONS.*, resource)` üzerinden denetlenir.
3. **XSS ve DOM Güvenliği:** Kullanıcıdan veya veriden gelen her metin `innerHTML` içine girmeden önce mutlaka `escapeHtml()` ile temizlenir. Durum ve hata mesajları `textContent` veya `escapeHtml()` ile basılır.
4. **Sahiplik Modeli (`creatorId` & `businessId`):** Kayıt sahipliği dizi indeksiyle veya çıplak `owner: true` bayrağıyla değil, plan/içerik için `creatorId === actor.id`, kampanya için `businessId === actor.businessId` ile doğrulanır.
5. **Kalıcı `id` Zorunluluğu:** Hiçbir buton `data-index` taşımaz; tüm aksiyonlar `data-id="<kalıcı-id>"` üzerinden yürür.
6. **Oturum Gizliliği:** `vibe_session_v1` ve UI state içinde asla `password`, `passwordHash` veya T.C. kimlik (`identity`) tutulmaz. Parola hashleme üretimde tamamen backend sorumluluğundadır.
7. **Görünür Form Hataları:** Form doğrulama hataları `createValidationError(message, fieldName)` ile fırlatılır; `router.showFormError` hatayı hem üstteki `[role="status"]` hem de form içindeki `.vibe-form-error[role="alert"]` kutusuna yazar, görünür alana kaydırır ve hatalı alana odaklanır.
8. **CSS Token & Tema Disiplini:** Yeni renk sabiti icat etme; `src/styles/tokens.css` değişkenlerini (`--ink`, `--mint`, `--pale-mint`, `--text`, `--bar`, `--orange`) ve mevcut `.vibe-card`, `.vibe-action`, `.vibe-secondary`, `.vibe-row` sınıflarını kullan.
9. **Geriye Dönük Uyumluluk:** `vibe_plans_v5` anahtar adı değiştirilemez; eski `id`'siz veya `creatorId`'siz kayıtlar `planService.normalizePlan` ile veri kaybı olmadan yükseltilir.
10. **Minimal Runtime Bağımlılığı:** Frontend'e UI framework'ü (React/Vue vb.) eklenmez; saf Vanilla ES Modules korunur. Yalnızca resmi **`@supabase/supabase-js`** paketine izin verilir (HW 05 OIDC/OAuth 2.0 PKCE ve PostgreSQL RLS erişimi için).

---

## 3. Modül ve Bağımlılık Haritası

```text
index.html
  └── src/main.js  (Tek orkestrasyon noktası — servisleri, store'u, router'ı bağlar)
        ├── src/styles/{tokens,base,components}.css
        ├── src/adapters/localStorageAdapter.js  ──► src/data/seed.js
        │     (Sprint 3'te apiAdapter.stub.js ile tek satırda değiştirilebilir)
        ├── src/core/{store,router}.js
        ├── src/core/auth/rbac.js  ◄── (Hem Views hem Services buradan `can()` çağırır)
        ├── src/services/*Service.js  ──► Adapter + rbac.js + core/utils/*
        └── src/features/*/*View.js   ──► core/utils/dom.js + rbac.js + core/utils/date.js
```

- **Yasak Bağımlılıklar:**
  - `features/*` → `services/*` veya `adapters/*` import **edemez** (yalnızca saf `state -> HTML` görünüm fonksiyonlarıdır).
  - `services/*` → `document`, `window` veya `localStorage` kullan **amaz** (Node ortamında DOM'suz test edilebilir kalmalıdır).
  - `adapters/*` → `features/*` veya `services/*` import **edemez**.

---

## 4. Tanımlı Fonksiyonlar Sözlüğü (Tam Referans)

### `src/core/auth/rbac.js`
| Dışa Aktarım | Parametreler | Dönüş | Açıklama |
| :--- | :--- | :--- | :--- |
| `ROLES` | — | `Readonly Object` | `guest`, `student`, `business`, `admin` |
| `ACCOUNT_STATUS` | — | `Readonly Object` | `active`, `pending_approval`, `suspended` |
| `PERMISSIONS` | — | `Readonly Object` | 14 granüler izin sabiti (`plan:create` ... `admin:manage_permissions`) |
| `ROLE_BASE_PERMISSIONS` | — | `Readonly Object` | Her rolün varsayılan taban izin listesi |
| `createGuestActor()` | — | `AuthUser` | Kanonik misafir kullanıcı nesnesi üretir |
| `isAuthenticated(actor)` | `actor` | `boolean` | Kullanıcının misafir dışında oturum açıp açmadığını döner |
| `getEffectivePermissions(user)` | `user` | `string[]` | Rol + hesap durumu (`approved`/`suspended`) + ek izinlerden etkin izinleri hesaplar |
| `can(actor, permission, resource = null)` | `actor, permission, resource?` | `boolean` | Merkezi yetki ve kaynak sahipliği (`creatorId` / `businessId`) kontrolü |

### `src/core/store.js` & `src/core/router.js`
| Dosya / Fonksiyon | Parametreler | Dönüş | Açıklama |
| :--- | :--- | :--- | :--- |
| `createStore(initial?)` | `initial?` | `{ getState, patch, toggleParticipants, closeForms }` | Merkezi uygulama UI durumu |
| `createRouter({ root, screen, accountEl, pages })` | DOM kökleri + ekran haritası | `{ render, showStatus, clearFormError, showFormError }` | Ekran render, arama imleç koruma, geçiş animasyonu, üst + form içi hata gösterimi |

### `src/core/utils/*`
| Dosya / Fonksiyon | Parametreler | Dönüş | Açıklama |
| :--- | :--- | :--- | :--- |
| `date.js / localDateStr(daysAhead, baseDate?)` | `number, Date?` | `string (YYYY-MM-DD)` | UTC kayması olmadan yerel tarih dizesi üretir |
| `date.js / parsePlanDateTime(dateStr, timeStr)` | `string, string` | `Date \| null` | Geçersiz takvim günlerini reddeden katı yerel tarih ayrıştırıcı |
| `date.js / formatPlanDateTime(dateStr, timeStr, baseDate?)` | `string, string, Date?` | `string` | `Bugün · HH.MM`, `Yarın · HH.MM` veya `D Ayy · HH.MM` |
| `date.js / isPlanInPast(dateStr, timeStr, nowMs?)` | `string, string, number?` | `boolean` | Tarih/saat geçmiş veya geçersizse `true` |
| `date.js / isPlanExpired(item, nowMs?, graceMs?)` | `Plan, number?, number?` | `boolean` | 1 saat tolerans sonrası süresi dolan planı tespit eder |
| `dom.js / escapeHtml(value)` | `unknown` | `string` | HTML karakterlerini güvenli kaçış dizilerine çevirir |
| `dom.js / card(content)` | `string` | `string` | `<article class="vibe-card">` sarmalayıcısı |
| `dom.js / field(label, name, attributes?)` | `string, string, string?` | `string` | Zorunlu etiketli `<input>` oluşturur |
| `dom.js / formCard(type, fieldsHtml, submitLabel)` | `string, string, string` | `string` | `novalidate` + `.vibe-form-error[role="alert"]` içeren form kartı |
| `dom.js / pageButton(page, label)` | `string, string` | `string` | Ekran geçiş ikincil butonu |
| `dom.js / actionButton(actor, label, name, targetId?, secondary?, permission?, resource?)` | `...` | `string` | `can()` denetimli aksiyon butonu üretir |
| `id.js / createId(prefix?)` | `string?` | `string` | `crypto.randomUUID` + LAN/HTTP güvenli yedek ID üretici |
| `id.js / createLegacyPlanId(item, index)` | `object, number` | `string` | Eski `id`'siz `vibe_plans_v5` kayıtları için deterministik ID |
| `id.js / hashDemoSecret(secret)` | `string` | `Promise<string>` | Yerel demo işletme parolası özetleyici (`crypto.subtle` + LAN/HTTP yedeği) |
| `id.js / createValidationError(message, field?)` | `string, string?` | `Error` | `.field` alanına sahip doğrulama hatası üretir |

### `src/adapters/*`
| Dosya / Fonksiyon | Parametreler | Dönüş | Açıklama |
| :--- | :--- | :--- | :--- |
| `storageAdapter.interface.js / assertValidAdapter(adapter)` | `StorageAdapter` | `StorageAdapter` | 11 zorunlu adapter metodunun varlığını doğrular |
| `localStorageAdapter.js / sanitizeSession(raw)` | `object` | `AuthUser \| null` | Oturumdan parola/TC kimlik temizler, eski oturumları yükseltir |
| `localStorageAdapter.js / createLocalStorageAdapter({ storage?, nowProvider? })` | ayarlar | `StorageAdapter` | `list`, `getById`, `create`, `update`, `remove`, `replaceAll`, `getMeta`, `setMeta`, `getSession`, `setSession`, `clearSession` |
| `apiAdapter.stub.js / API_ENDPOINTS` | — | `Readonly Object` | Sprint 3 REST + SSO + Admin uç noktaları haritası |
| `apiAdapter.stub.js / createApiAdapter({ baseUrl?, fetchImpl? })` | ayarlar | `StorageAdapter + Auth` | Backend geçişi için sözleşme iskeleti |

### `src/services/*` (Tümü `async` / `Promise` döner)
| Servis | Metotlar | Önemli İş Kuralları |
| :--- | :--- | :--- |
| `planService.js` (`createPlanService`, `normalizePlan`) | `pruneExpired()`, `list(filters?)`, `create(input, actor)`, `update(id, patch, actor)`, `remove(id, actor)`, `toggleJoin(id, actor)` | `vibe_plans_v5` `id` + `creatorId` migrasyonu, 1 saat süre temizliği, 1 kişilik plan, dolu plan kilidi, `minimum >= count` |
| `pulseService.js` (`createPulseService`) | `list()`, `create(input, actor)`, `toggleVote(id, actor)` | `pulse:create`, `pulse:vote`, `votes >= 0` alt sınırı |
| `lostFoundService.js` (`createLostFoundService`) | `list()`, `create(input, actor)` | `lost_found:create`, `kind ∈ {'lost','found'}` |
| `eventService.js` (`createEventService`) | `list()`, `createClubEvent(input, actor)`, `toggleJoin(id, actor)` | `event:publish_club`, `event:join` |
| `offerService.js` (`createOfferService`) | `list()`, `create(input, actor)`, `update(id, input, actor)`, `toggleSave(id, actor)` | `offer:create`, `offer:edit_own` (onaylı işletme + `businessId`), `offer:save` |
| `authService.js` (`createAuthService`) | `getCurrentUser()`, `getUserExtraPermissions(userId?)`, `listBusinesses()`, `loginStudent(identity, email)`, `loginAdmin(identity, password)`, `loginBusiness(email, password)`, `applyBusiness(payload)`, `logout()`, `toggleBusinessApproval(businessId, actor)`, `toggleEventPermission(actor, targetUserId?)` | Kanonik `AuthUser` DTO, temiz oturum kaydı, SHA-256/fallback demo parola özeti, admin yetki kontrolü |

---

## 5. Auth, RBAC ve Permission Matrisi

### Roller ve Hesap Durumları
- **Roller (`ROLES`):** `guest`, `student`, `business`, `admin`
- **Durumlar (`ACCOUNT_STATUS`):** `active` (normal kullanım), `pending_approval` (onay bekleyen işletme → 0 yazma izni), `suspended` (askıya alınmış hesap → 0 izin)

### İzin Matrisi (14 İzin)

| İzin (`PERMISSIONS`) | Ekran / Aksiyon | `guest` | `student` | `business (pending)` | `business (active)` | `admin` | Kaynak Sahipliği |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `plan:create` | Planlar → Plan oluştur | - | Evet | - | - | Evet | — |
| `plan:join` | Planlar / Keşfet → Katıl / Ayrıl | - | Evet | - | - | Evet | — |
| `plan:edit_own` | Planlar → Düzenle | - | Evet | - | - | - | `plan.creatorId === actor.id` |
| `plan:delete_own` | Planlar → Sil | - | Evet | - | - | - | `plan.creatorId === actor.id` |
| `pulse:create` | Nabız → Durum paylaş | - | Evet | - | - | Evet | — |
| `pulse:vote` | Nabız → Ben de gördüm | - | Evet | - | - | Evet | — |
| `lost_found:create` | Kayıp Eşya → İlan ekle | - | Evet | - | - | Evet | — |
| `event:join` | Etkinlikler / Keşfet → Katıl | - | Evet | - | - | Evet | — |
| `event:publish_club` | Etkinlikler → Kulüp duyurusu | - | Ek yetki | - | - | - | Admin ataması (`clubIds`) |
| `offer:save` | Kampanyalar → Kaydet | - | Evet | - | - | - | — |
| `offer:create` | Kampanyalar → Kampanya oluştur | - | - | - | Evet | - | Onaylı işletme |
| `offer:edit_own` | Kampanyalar → Düzenle | - | - | - | Evet | - | `offer.businessId === actor.businessId` |
| `admin:approve_business` | Hesabım → İşletme onayla/kaldır | - | - | - | - | Evet | — |
| `admin:manage_permissions` | Hesabım → Etkinlik yetkisi ver/kaldır | - | - | - | - | Evet | — |

---

## 6. Veri Şemaları (DTO) & Backend/PostgreSQL Eşleşmesi

### `AuthUser` / Session DTO (`vibe_session_v1` · `GET /api/auth/me`)
```json
{
  "id": "usr_student_demo",
  "role": "student",
  "status": "active",
  "displayName": "Deniz Yılmaz",
  "email": "ogrenci@universite.example",
  "authProvider": "demo_sso",
  "businessId": null,
  "clubIds": ["club_photography"],
  "permissions": ["event:join", "event:publish_club", "lost_found:create", "offer:save", "plan:create", "plan:delete_own", "plan:edit_own", "plan:join", "pulse:create", "pulse:vote"]
}
```

### `Plan` DTO (`vibe_plans_v5` · `/api/plans`)
```json
{
  "id": "plan_okey",
  "creatorId": "usr_student_demo",
  "creator": "Deniz Yılmaz",
  "category": "Sosyal",
  "title": "Akşama okey",
  "date": "2026-11-30",
  "time": "21:00",
  "place": "Kampüs Karşısı Kafe",
  "description": "4. ve 3. aranıyor, çaylar ortadan.",
  "participants": ["Deniz Yılmaz", "Berkay T."],
  "count": 2,
  "minimum": 4,
  "joined": true,
  "owner": true,
  "updated": false
}
```

### Diğer Modül DTO'ları
- **Pulse (`vibe_pulse_v1`):** `{ id, creatorId?, place, note, age, votes, voted }`
- **LostFound (`vibe_lost_found_v1`):** `{ id, creatorId?, kind: "lost"|"found", title, location, detail }`
- **Event (`vibe_events_v1`):** `{ id, creatorId?, clubId, club, schedule, title, detail, joined, featured }`
- **Offer (`vibe_offers_v1`):** `{ id, businessId, creatorId?, title, detail, saved }`
- **Business (`vibe_businesses_v1`):** `{ id, ownerUserId, name, email, location, approved, status }` *(parola yalnızca backend'de `password_hash` sütununda tutulur, API yanıtına asla dönmez)*

### PostgreSQL Tablo & REST API Eşleşme Tablosu

| Frontend Kaynağı | Önerilen PostgreSQL Tabloları | Sprint 3 REST Endpoint'leri |
| :--- | :--- | :--- |
| Auth & RBAC | `users`, `user_permissions`, `user_clubs`, `sessions` | `POST /api/auth/sso`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `PATCH /api/admin/users/:id/permissions` |
| Businesses | `businesses` (`owner_user_id FK -> users.id`) | `POST /api/auth/business/apply`, `GET /api/admin/businesses`, `PATCH /api/admin/businesses/:id/approval` |
| Plans | `plans`, `plan_participants` (`plan_id`, `user_id`) | `GET /api/plans`, `POST /api/plans`, `PATCH /api/plans/:id`, `DELETE /api/plans/:id`, `POST /api/plans/:id/join` |
| Pulse | `pulse_posts`, `pulse_votes` (`post_id`, `user_id`) | `GET /api/pulse`, `POST /api/pulse`, `POST /api/pulse/:id/vote` |
| Lost & Found | `lost_found_items` | `GET /api/lost-found`, `POST /api/lost-found` |
| Events | `club_events`, `event_participants` | `GET /api/events`, `POST /api/events`, `POST /api/events/:id/join` |
| Offers | `business_offers`, `offer_saves` (`offer_id`, `user_id`) | `GET /api/offers`, `POST /api/offers`, `PATCH /api/offers/:id`, `POST /api/offers/:id/save` |

---

## 7. Modül Geliştirme Reçetesi

### A. Mevcut Bir Modüle Yeni Alan veya Özellik Ekleme
1. **Veri Şeması:** Yeni alanı `src/data/seed.js` içindeki örnek kayda ekle (eski veriler için güvenli varsayılan değer tanımla).
2. **Yetki (Gerekiyorsa):** Yeni aksiyon için `src/core/auth/rbac.js` içine `PERMISSIONS` sabiti ekle ve ilgili role ata.
3. **Servis:** İş kuralı ve doğrulamayı ilgili `src/services/*Service.js` dosyasına ekle; geçersiz girdide `createValidationError(mesaj, alanAdi)` fırlat.
4. **Görünüm:** İlgili `src/features/*/*View.js` dosyasında `escapeHtml()` ve `actionButton(..., PERMISSIONS.*)` kullanarak arayüzü güncelle.
5. **Orkestrasyon:** Yeni `data-action` veya `data-form` varsa `src/main.js` içinde `runGuarded` bloğuna bağla.
6. **Test:** `frontend/tests/` içine ilgili senaryoyu ekle ve `npm --prefix frontend test` + `npm --prefix frontend run build` çalıştır.

### B. Kendi Modülünü Bozmadan Genişletme Sınırları
- **Login / SSO Ekibi:** Yalnızca `src/services/authService.js`, `src/features/auth/accountView.js`, `src/core/auth/rbac.js` ve `src/adapters/apiAdapter.stub.js` üzerinde çalış; oturum DTO alanlarını (`id`, `role`, `status`, `displayName`, `email`, `authProvider`, `businessId`, `clubIds`, `permissions`) bozma.
- **Nabız Ekibi:** `pulseService.js` + `pulseView.js` (+ `homeView.js` hero özeti).
- **Kayıp Eşya Ekibi:** `lostFoundService.js` + `lostFoundView.js`.
- **Etkinlik / Kampanya Ekibi:** `eventService.js` / `eventsView.js` ve `offerService.js` / `offersView.js`.
- **Planlar Ekibi:** `planService.js` + `plansView.js` + `core/utils/date.js` (`vibe_plans_v5` geriye dönük uyumluluğunu koru).

### C. Supabase + PKCE & `#hash` Auth Gate Geçişi (`localStorageAdapter` → `supabaseAdapter`)
1. `src/adapters/supabaseClient.js` (`flowType: 'pkce'`, `detectSessionInUrl: true`, `persistSession: true`, `autoRefreshToken: true`) ve `src/adapters/supabaseAdapter.js` (11 zorunlu `StorageAdapter` metodu + `signInWithGoogle` / `onAuthStateChange` / `consumeOAuthRedirectResult` opsiyonel OAuth yardımcıları) kullanılır.
2. `src/main.js` içinde Supabase ortam değişkenleri (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) tanımlıysa `createSupabaseAdapter()` kullanılır; tanımlı değilse `createLocalStorageAdapter()` yedeğine düşülür.
3. Google OAuth oturumunda tüm veri erişimi %100 Supabase PostgreSQL + `public.user_interactions` RLS üzerinden yürür (`replaceAll` güvenli no-op'tur); mevcut yerel demo girişleri (`demo_*`) izole `vibe_demo_*` anahtarlarını kullanır (T5 sıfır çapraz sızıntı).
4. `syncAllData()` önce yalnızca `services.auth.getCurrentUser()` çağırır; misafir (`!isAuthenticated(actor)`) ise DB sorgusu atmadan dizileri `[]` sıfırlayıp `#login` ekranına döner (`#hash` Auth Gate — HW 05 T4). OAuth dönüş URL'i okunduğu anda `window.history.replaceState` ile temizlenir.
5. Tüm 6 servis, 7 görünüm ve RBAC politikaları mevcut imzalarını koruyarak çalışmaya devam eder.

---

## 8. Gemini Web İçin Hazır Kopyala-Yapıştır Başlangıç Promptu

Aşağıdaki metni kopyalayıp, bu `VIBE-TEAM-AI-GUIDE.md` dosyasını ve üzerinde çalışacağın ilgili 1-2 kaynak dosyayı Gemini Web sohbetine ekle:

```text
Sen VIBE Kampüs projesinin kıdemli frontend geliştiricisisin.
Ekli `VIBE-TEAM-AI-GUIDE.md` dosyası projenin kesin mimari sözleşmesidir.

UYMAN GEREKEN KESİN KURALLAR:
1. Saf Vanilla HTML / CSS / ES Modules (Vite) kullan; yeni npm paketi ekleme.
2. UI ve servis dosyalarından `localStorage`'a DOĞRUDAN erişme; tüm veri işlemleri asenkron servis ve `StorageAdapter` üzerinden geçsin.
3. Tüm yetki kontrollerini `src/core/auth/rbac.js` içindeki `can(actor, PERMISSIONS.*, resource)` ile yap; rol bazlı dağınık `if` yazma.
4. Sahiplik kontrollerinde `creatorId` / `businessId` kullan; `data-index` değil kalıcı `id` kullan.
5. Tüm dinamik metinleri `escapeHtml()` ile koru; doğrulama hatalarında `createValidationError(mesaj, alanAdi)` fırlat.
6. Mevcut CSS tokenlarını (`tokens.css`) koru; `vibe_plans_v5` verisini geriye dönük bozma.
7. Oturumda/state'te asla parola veya T.C. kimlik numarası tutma.

GÖREVİM:
[Buraya kendi modülünü ve istediğin değişikliği yaz — örn: "Kayıp Eşya modülüne 'Kayıp / Bulundu / Tümü' filtre çubuğu ve ilanı oluşturan öğrencinin kendi ilanını silebilmesi için `lost_found:delete_own` iznini ekle."]

ÇIKTI BEKLENTİM:
- Önce hangi dosyalarda ne değiştireceğini 4-5 maddede özetle.
- Ardından yalnızca değişen dosyaların tam veya hedefli kodunu ve eklenmesi gereken `node --test` test senaryosunu ver.
```
