# GEMINI.md — VIBE Campus App

Bu repoda çalışırken kök dizindeki [`AGENTS.md`](AGENTS.md) kurallarını ve canlı durum panosu [`HANDOFF.md`](HANDOFF.md) dosyasını izle. Mimari detaylar için [`docs/VIBE-TEAM-AI-GUIDE.md`](docs/VIBE-TEAM-AI-GUIDE.md) referans alınır.

## Hızlı Red-Team Hatırlatmaları (Zorunlu)
1. Ekranda açık demo parola ipucu veya ön-dolu parola noktası gösterme.
2. Supabase Auth yalnızca `flowType: 'pkce'` ile çalışır; OAuth dönüş/hata parametreleri `window.history.replaceState` ile temizlenir.
3. `signInWithGoogle` mutlaka `queryParams: { prompt: 'select_account' }` gönderir.
4. `#hash` tabanlı tam Auth Gate (T4) zorunludur; misafir/çıkış sonrası tüm korumalı yollar `#login`'e döner.
5. `syncAllData()` önce `getCurrentUser()` çağırır; misafirse DB sorgusu atmadan dizileri `[]` sıfırlayıp erken döner.
6. Google oturumu %100 Supabase PostgreSQL + `user_interactions` RLS kullanır; `demo_*` oturumları izole `vibe_demo_*` anahtarlarında kalır.
