-- ============================================================================
-- VIBE Campus App — Supabase PostgreSQL Schema, Triggers & RLS Policies
-- SE 2001 HW 05 (Federated Identity) & Final Project Demo
-- Idempotent script: safe to run in Supabase SQL Editor (Run 1 of 2)
-- ============================================================================

-- 1. PROFILES (1-to-1 with auth.users.id — immutable provider-linked UUID, R4)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL DEFAULT '',
  display_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'business', 'admin')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending_approval', 'suspended')),
  auth_provider text NOT NULL DEFAULT 'google',
  business_id text,
  club_ids text[] NOT NULL DEFAULT '{}',
  extra_permissions text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_admin_only" ON public.profiles;
CREATE POLICY "profiles_update_admin_only"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role = 'admin'
    )
  );

-- Automatic profile provisioning on first federated sign-in (T1 & T2)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name text;
  v_provider text;
BEGIN
  v_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    split_part(coalesce(new.email, 'ogrenci'), '@', 1)
  );
  v_provider := coalesce(new.raw_app_meta_data->>'provider', 'google');

  INSERT INTO public.profiles (id, email, display_name, role, status, auth_provider)
  VALUES (new.id, coalesce(new.email, ''), v_display_name, 'student', 'active', v_provider)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        display_name = coalesce(nullif(public.profiles.display_name, ''), EXCLUDED.display_name),
        updated_at = now();

  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 2. CONTENT TABLES (Authenticated-only read; creator_id RLS on write/delete)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.businesses (
  id text PRIMARY KEY,
  owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  location text NOT NULL DEFAULT '',
  approved boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('active', 'pending_approval', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.plans (
  id text PRIMARY KEY,
  creator_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  creator text NOT NULL DEFAULT 'Kampüs Öğrencisi',
  category text NOT NULL DEFAULT 'Diğer' CHECK (category IN ('Spor', 'Ders', 'Sosyal', 'Diğer')),
  title text NOT NULL,
  date text NOT NULL,
  time text NOT NULL,
  place text NOT NULL,
  description text NOT NULL DEFAULT '',
  participants text[] NOT NULL DEFAULT '{}',
  count integer NOT NULL DEFAULT 0 CHECK (count >= 0),
  minimum integer NOT NULL DEFAULT 2 CHECK (minimum >= 1 AND minimum <= 100),
  updated boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pulse_posts (
  id text PRIMARY KEY,
  creator_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  place text NOT NULL,
  category text NOT NULL DEFAULT 'Yoğunluk',
  status text NOT NULL DEFAULT 'Sakin',
  note text NOT NULL,
  votes integer NOT NULL DEFAULT 0 CHECK (votes >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pulse_posts ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'Yoğunluk';
ALTER TABLE public.pulse_posts ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Sakin';

CREATE TABLE IF NOT EXISTS public.lost_found_items (
  id text PRIMARY KEY,
  creator_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('lost', 'found')),
  title text NOT NULL,
  location text NOT NULL,
  detail text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.club_events (
  id text PRIMARY KEY,
  creator_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  club_id text NOT NULL DEFAULT 'club_photography',
  club text NOT NULL DEFAULT 'Fotoğrafçılık Kulübü',
  schedule text NOT NULL DEFAULT '',
  title text NOT NULL,
  detail text NOT NULL,
  participant_count integer NOT NULL DEFAULT 0 CHECK (participant_count >= 0),
  featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.business_offers (
  id text PRIMARY KEY,
  business_id text NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  creator_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL,
  detail text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS on all content tables (blocks anon / signed-out access at DB layer — R6/T4)
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulse_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lost_found_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_offers ENABLE ROW LEVEL SECURITY;

-- SELECT policies (authenticated users only)
DROP POLICY IF EXISTS "businesses_select_auth" ON public.businesses;
CREATE POLICY "businesses_select_auth" ON public.businesses FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "plans_select_auth" ON public.plans;
CREATE POLICY "plans_select_auth" ON public.plans FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "pulse_select_auth" ON public.pulse_posts;
CREATE POLICY "pulse_select_auth" ON public.pulse_posts FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "lost_found_select_auth" ON public.lost_found_items;
CREATE POLICY "lost_found_select_auth" ON public.lost_found_items FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "events_select_auth" ON public.club_events;
CREATE POLICY "events_select_auth" ON public.club_events FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "offers_select_auth" ON public.business_offers;
CREATE POLICY "offers_select_auth" ON public.business_offers FOR SELECT TO authenticated USING (true);

-- INSERT / UPDATE / DELETE policies (owner-only via auth.uid())
DROP POLICY IF EXISTS "plans_insert_own" ON public.plans;
CREATE POLICY "plans_insert_own" ON public.plans FOR INSERT TO authenticated WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "plans_update_own" ON public.plans;
CREATE POLICY "plans_update_own" ON public.plans FOR UPDATE TO authenticated USING (auth.uid() = creator_id) WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "plans_delete_own" ON public.plans;
CREATE POLICY "plans_delete_own" ON public.plans FOR DELETE TO authenticated USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "pulse_insert_own" ON public.pulse_posts;
CREATE POLICY "pulse_insert_own" ON public.pulse_posts FOR INSERT TO authenticated WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "pulse_delete_own" ON public.pulse_posts;
CREATE POLICY "pulse_delete_own" ON public.pulse_posts FOR DELETE TO authenticated USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "lost_found_insert_own" ON public.lost_found_items;
CREATE POLICY "lost_found_insert_own" ON public.lost_found_items FOR INSERT TO authenticated WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "lost_found_delete_own" ON public.lost_found_items;
CREATE POLICY "lost_found_delete_own" ON public.lost_found_items FOR DELETE TO authenticated USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "events_insert_own" ON public.club_events;
CREATE POLICY "events_insert_own" ON public.club_events FOR INSERT TO authenticated WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "offers_insert_own" ON public.business_offers;
CREATE POLICY "offers_insert_own" ON public.business_offers FOR INSERT TO authenticated WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "offers_update_own" ON public.business_offers;
CREATE POLICY "offers_update_own" ON public.business_offers FOR UPDATE TO authenticated USING (auth.uid() = creator_id) WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "businesses_insert_own" ON public.businesses;
CREATE POLICY "businesses_insert_own" ON public.businesses FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_user_id);

DROP POLICY IF EXISTS "businesses_update_admin" ON public.businesses;
CREATE POLICY "businesses_update_admin" ON public.businesses FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role = 'admin'));

-- ============================================================================
-- 3. USER INTERACTIONS (Strict per-user RLS — HW 05 R5 & T5 Data Isolation!)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  resource_type text NOT NULL CHECK (resource_type IN ('plan_join', 'pulse_vote', 'event_join', 'offer_save')),
  resource_id text NOT NULL,
  actor_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, resource_type, resource_id)
);

ALTER TABLE public.user_interactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "interactions_own_only" ON public.user_interactions;
CREATE POLICY "interactions_own_only"
  ON public.user_interactions
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Atomic counter synchronization without weakening creator_id RLS on content tables
CREATE OR REPLACE FUNCTION public.sync_interaction_counters()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type text;
  v_res_id text;
  v_name text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_type := NEW.resource_type;
    v_res_id := NEW.resource_id;
    v_name := nullif(trim(NEW.actor_name), '');

    IF v_type = 'plan_join' THEN
      UPDATE public.plans
      SET participants = CASE
            WHEN v_name IS NOT NULL AND NOT (v_name = ANY(participants)) THEN array_append(participants, v_name)
            ELSE participants
          END,
          count = count + 1
      WHERE id = v_res_id;
    ELSIF v_type = 'pulse_vote' THEN
      UPDATE public.pulse_posts SET votes = votes + 1 WHERE id = v_res_id;
    ELSIF v_type = 'event_join' THEN
      UPDATE public.club_events SET participant_count = participant_count + 1 WHERE id = v_res_id;
    END IF;
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    v_type := OLD.resource_type;
    v_res_id := OLD.resource_id;
    v_name := nullif(trim(OLD.actor_name), '');

    IF v_type = 'plan_join' THEN
      UPDATE public.plans
      SET participants = CASE
            WHEN v_name IS NOT NULL THEN array_remove(participants, v_name)
            ELSE participants
          END,
          count = GREATEST(0, count - 1)
      WHERE id = v_res_id;
    ELSIF v_type = 'pulse_vote' THEN
      UPDATE public.pulse_posts SET votes = GREATEST(0, votes - 1) WHERE id = v_res_id;
    ELSIF v_type = 'event_join' THEN
      UPDATE public.club_events SET participant_count = GREATEST(0, participant_count - 1) WHERE id = v_res_id;
    END IF;
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_interaction_counters ON public.user_interactions;
CREATE TRIGGER trg_sync_interaction_counters
  AFTER INSERT OR DELETE ON public.user_interactions
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_interaction_counters();

-- ============================================================================
-- 4. ROLE PRIVILEGES (Required by PostgreSQL before RLS policies are evaluated)
--    anon remains unprivileged (double-locked T4); authenticated is governed by RLS
-- ============================================================================

GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.businesses,
  public.plans,
  public.pulse_posts,
  public.lost_found_items,
  public.club_events,
  public.business_offers,
  public.user_interactions
TO authenticated;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
