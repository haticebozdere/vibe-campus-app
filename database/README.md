# VIBE Campus App — Supabase PostgreSQL Kurulumu

Bu klasör, **SE 2001 HW 05 (Federated Identity)** ve **Final Project Demo** için PostgreSQL şemasını, RLS politikalarını, atomik etkileşim trigger'larını ve başlangıç kampüs verilerini içerir.

## Supabase SQL Editor Kurulum Sırası

İki dosya da idempotent (`IF NOT EXISTS`, `DROP POLICY IF EXISTS`, `ON CONFLICT DO NOTHING`) olarak yazılmıştır; güvenle tekrar çalıştırılabilir.

1. **Şema, Trigger ve RLS Politikaları (`schema.sql`)**
   - Supabase Dashboard → **SQL Editor** → **New query**
   - [`schema.sql`](schema.sql) içeriğini yapıştırıp **Run** ile çalıştır.
   - Oluşturulanlar: `profiles`, `on_auth_user_created` trigger'ı, `businesses`, `plans`, `pulse_posts`, `lost_found_items`, `club_events`, `business_offers`, `user_interactions` (`auth.uid() = user_id` RLS) ve `trg_sync_interaction_counters` (`SECURITY DEFINER`).
2. **Başlangıç Kampüs Verileri (`seed.sql`)**
   - Yeni bir sorguda [`seed.sql`](seed.sql) içeriğini yapıştırıp **Run** ile çalıştır.
   - Tüm başlangıç kayıtları `creator_id = NULL` ile eklenir; hiçbir kullanıcının sahipliğine bağlanmaz.

## Auth & Redirect Kontrolü
- Supabase Dashboard → **Authentication → Providers → Google**: `Client ID` ve `Client Secret` yalnızca buraya girilir (repoya veya frontend env'e asla eklenmez).
- Supabase Dashboard → **Authentication → URL Configuration**: Site URL ve Redirect URLs içine hem `http://localhost:5173` hem de canlı Vercel HTTPS URL'i eklenir.
- Google Cloud Console → **OAuth Consent Screen**: Logo yüklemeden yalnızca `openid email profile` scope'larıyla **"In production" (Publish App)** durumuna alınır.
