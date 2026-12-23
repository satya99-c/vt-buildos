-- VT BuildOS — Supabase Auth User Profiles & Admin Approval (RLS-Hardened)
-- Run AFTER supabase_schema.sql and supabase_rls_hardening.sql in the Supabase SQL Editor.
--
-- Security guarantees:
--   • Passwords are NEVER stored in public tables (managed exclusively by Supabase Auth).
--   • Zero anonymous access (REVOKE ALL FROM anon).
--   • New sign-ups always start with status = 'pending' via server-side trigger.
--   • Users can only view their own profile and cannot self-approve or escalate roles.
--   • Only approved admins (Owner / Administrator / Finance Manager / Project Manager)
--     can list all requests, approve/reject users, or assign approved_role.

CREATE SCHEMA IF NOT EXISTS private;

-- 1. User Profiles linked 1:1 to auth.users
CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  email text NOT NULL UNIQUE,
  phone text NOT NULL DEFAULT '',
  requested_role text NOT NULL DEFAULT 'Supervisor' CHECK (requested_role IN (
    'Owner',
    'Administrator',
    'Finance Manager',
    'Project Manager',
    'Site Engineer',
    'Supervisor',
    'Storekeeper',
    'Customer',
    'Supplier'
  )),
  approved_role text CHECK (approved_role IS NULL OR approved_role IN (
    'Owner',
    'Administrator',
    'Finance Manager',
    'Project Manager',
    'Site Engineer',
    'Supervisor',
    'Storekeeper',
    'Customer',
    'Supplier'
  )),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  site text NOT NULL DEFAULT 'VT Grandeur Luxury Towers',
  lang text NOT NULL DEFAULT 'en' CHECK (lang IN ('en', 'te', 'hi')),
  created_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_status_created
  ON public.user_profiles (status, created_at DESC);

-- 2. Private RLS Helper: Is this user an approved Admin?
CREATE OR REPLACE FUNCTION private.is_approved_admin(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_profiles p
    WHERE p.user_id = target_user_id
      AND p.status = 'approved'
      AND p.approved_role IN ('Owner', 'Administrator', 'Finance Manager', 'Project Manager')
  )
  OR EXISTS (
    SELECT 1
    FROM public.organization_members m
    WHERE m.user_id = target_user_id
      AND m.active = true
      AND m.role IN ('Owner', 'Administrator', 'Finance Manager', 'Project Manager')
  );
$$;

-- 3. Trigger: Auto-create a 'pending' profile on every Supabase Auth sign-up
CREATE OR REPLACE FUNCTION private.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  req_role text := COALESCE(meta ->> 'requested_role', 'Supervisor');
  req_lang text := COALESCE(meta ->> 'lang', 'en');
BEGIN
  IF req_role NOT IN (
    'Owner', 'Administrator', 'Finance Manager', 'Project Manager',
    'Site Engineer', 'Supervisor', 'Storekeeper', 'Customer', 'Supplier'
  ) THEN
    req_role := 'Supervisor';
  END IF;

  IF req_lang NOT IN ('en', 'te', 'hi') THEN
    req_lang := 'en';
  END IF;

  INSERT INTO public.user_profiles (user_id, name, email, phone, requested_role, status, site, lang)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(meta ->> 'name'), ''), split_part(COALESCE(NEW.email, ''), '@', 1)),
    lower(COALESCE(NEW.email, '')),
    COALESCE(trim(meta ->> 'phone'), ''),
    req_role,
    'pending',
    COALESCE(NULLIF(trim(meta ->> 'site'), ''), 'VT Grandeur Luxury Towers'),
    req_lang
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.handle_new_auth_user();

-- 4. Guard Trigger: Non-admins cannot mutate status, approved_role, approved_at, or approved_by
CREATE OR REPLACE FUNCTION private.protect_user_profile_approval()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_approved_admin(auth.uid()) THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.approved_role IS DISTINCT FROM OLD.approved_role
       OR NEW.approved_at IS DISTINCT FROM OLD.approved_at
       OR NEW.approved_by IS DISTINCT FROM OLD.approved_by THEN
      RAISE EXCEPTION 'Only an approved admin may change approval status or assigned role.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_user_profile_approval ON public.user_profiles;
CREATE TRIGGER trg_protect_user_profile_approval
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.protect_user_profile_approval();

-- 5. Strict Row-Level Security (zero anon access)
REVOKE ALL ON public.user_profiles FROM anon;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own profile or admins read all" ON public.user_profiles;
CREATE POLICY "Users read own profile or admins read all"
ON public.user_profiles
FOR SELECT
TO authenticated
USING (user_id = auth.uid() OR private.is_approved_admin(auth.uid()));

DROP POLICY IF EXISTS "Users update own profile metadata" ON public.user_profiles;
CREATE POLICY "Users update own profile metadata"
ON public.user_profiles
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins manage all profiles" ON public.user_profiles;
CREATE POLICY "Admins manage all profiles"
ON public.user_profiles
FOR UPDATE
TO authenticated
USING (private.is_approved_admin(auth.uid()))
WITH CHECK (private.is_approved_admin(auth.uid()));

-- 6. First Owner Bootstrap (run ONCE manually in Supabase SQL Editor after your first sign-up):
-- UPDATE public.user_profiles
-- SET status = 'approved',
--     approved_role = 'Owner',
--     approved_at = now()
-- WHERE email = 'your-owner-email@example.com';
