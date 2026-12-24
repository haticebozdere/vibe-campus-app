-- ============================================================================
-- VIBE Campus App — Initial Campus Seed Data (Run 2 of 2 after schema.sql)
-- creator_id = NULL so no user owns seed rows; idempotent (ON CONFLICT DO NOTHING)
-- ============================================================================

INSERT INTO public.businesses (id, owner_user_id, name, email, location, approved, status)
VALUES ('biz_1', NULL, 'Kampüs Kafe', 'kafe@kampus.example', 'Kampüs girişi', true, 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.plans (id, creator_id, creator, category, title, date, time, place, description, participants, count, minimum, updated)
VALUES
  ('plan_volleyball', NULL, 'Emirhan K.', 'Spor', 'Bahçede voleybol', to_char(current_date + 22, 'YYYY-MM-DD'), '16:00', 'Kampüs Spor Sahası', 'Top ve file bizde, eğlencesine oynuyoruz. Seviye fark etmez.', ARRAY['Emirhan K.', 'Zeynep A.', 'Mert T.', 'Selin Y.', 'Burak D.'], 5, 6, false),
  ('plan_okey', NULL, 'Berkay T.', 'Sosyal', 'Akşama okey', to_char(current_date + 21, 'YYYY-MM-DD'), '21:00', 'Kampüs Karşısı Kafe', '4. ve 3. aranıyor, çaylar ortadan. Gelmek isteyen katılsın.', ARRAY['Berkay T.', 'Ece K.'], 2, 4, false),
  ('plan_goalkeeper', NULL, 'Kaan B.', 'Spor', 'Acil halı saha kalecisi aranıyor', to_char(current_date + 21, 'YYYY-MM-DD'), '22:30', 'Merkez Halı Saha', 'Son dakika kalecimiz gelemiyor. Eldiven mevcut, saha ücreti bizden.', ARRAY[]::text[], 0, 1, false),
  ('plan_algorithm', NULL, 'Elif S.', 'Ders', 'Final öncesi algoritma çalışması', to_char(current_date + 22, 'YYYY-MM-DD'), '14:00', 'Merkez Kütüphane 2. Kat', 'Veri yapıları ve sıralama algoritmaları üzerinden soru çözeceğiz.', ARRAY['Elif S.', 'Caner M.', 'Ece Ö.', 'Arda K.'], 4, 4, false),
  ('plan_akyaka', NULL, 'Melis G.', 'Sosyal', 'Akyaka sabah kahvesi', to_char(current_date + 24, 'YYYY-MM-DD'), '10:00', 'Kampüs Ana Giriş', 'Sabah otobüsüyle geçip sahilde kahve içeceğiz.', ARRAY['Melis G.', 'Ceren K.'], 2, 5, false)
ON CONFLICT (id) DO UPDATE
  SET date = EXCLUDED.date;

INSERT INTO public.pulse_posts (id, creator_id, place, note, votes)
VALUES
  ('pulse_library', NULL, 'Merkez Kütüphane', '2. kat sakin', 3),
  ('pulse_cafeteria', NULL, 'Yemekhane', 'Sıra yaklaşık 20 dakika', 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.lost_found_items (id, creator_id, kind, title, location, detail)
VALUES
  ('lf_bottle', NULL, 'lost', 'Mavi matara', 'Spor salonu', 'Pazartesi akşamı tribün yanında kalmış olabilir.'),
  ('lf_umbrella', NULL, 'found', 'Siyah şemsiye', 'Merkez Kütüphane', 'Danışmaya teslim edildi.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.club_events (id, creator_id, club_id, club, schedule, title, detail, participant_count, featured)
VALUES
  ('event_photo_walk', NULL, 'club_photography', 'Fotoğrafçılık Kulübü', 'Cumartesi 16:30', 'Kampüste fotoğraf yürüyüşü', 'Buluşma noktası · Ana giriş', 12, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.business_offers (id, business_id, creator_id, title, detail)
VALUES
  ('offer_cafe_20', 'biz_1', NULL, 'Öğrenci kartına %20 kahve indirimi', 'Cuma gününe kadar · Kampüs şubesi')
ON CONFLICT (id) DO NOTHING;
