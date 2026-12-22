-- VT BuildOS — Production Multi-Tenant RBAC & Row-Level Security (RLS) Hardening
-- Run AFTER supabase_schema.sql in the Supabase SQL Editor.
-- Implements BEST_PRACTICES.md §6:
--   • Private SECURITY DEFINER helpers (no recursive RLS, safe search_path)
--   • Explicit WITH CHECK clauses preventing cross-tenant record moves
--   • Append-only audit log table for every approval / safety / stock event

CREATE SCHEMA IF NOT EXISTS private;

-- 1. Organization Membership & Role Mapping
CREATE TABLE IF NOT EXISTS public.organization_members (
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN (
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
  easy_mode_default boolean NOT NULL DEFAULT true,
  preferred_lang text NOT NULL DEFAULT 'te' CHECK (preferred_lang IN ('en', 'te', 'hi')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user_org
  ON public.organization_members (user_id, organization_id);

-- 2. Private RLS Helper Functions
CREATE OR REPLACE FUNCTION private.get_user_orgs(user_uuid uuid)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT organization_id
  FROM public.organization_members
  WHERE user_id = user_uuid AND active = true;
$$;

CREATE OR REPLACE FUNCTION private.get_user_org_role(user_uuid uuid, target_org_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT role
  FROM public.organization_members
  WHERE user_id = user_uuid
    AND organization_id = target_org_id
    AND active = true;
$$;

CREATE OR REPLACE FUNCTION private.is_admin_role(role_name text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT role_name IN ('Owner', 'Administrator', 'Finance Manager', 'Project Manager');
$$;

-- 3. Immutable Audit Log Table (Append-Only)
CREATE TABLE IF NOT EXISTS public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_label text NOT NULL,
  kind text NOT NULL,
  action text NOT NULL,
  site_name text,
  idempotency_key text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_events_org_created
  ON public.audit_events (organization_id, created_at DESC);

ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

-- 4. Lock Down Organization Members
DROP POLICY IF EXISTS "Members viewable inside org" ON public.organization_members;
CREATE POLICY "Members viewable inside org"
ON public.organization_members
FOR SELECT
TO authenticated
USING (organization_id IN (SELECT private.get_user_orgs(auth.uid())));

DROP POLICY IF EXISTS "Admins manage org members" ON public.organization_members;
CREATE POLICY "Admins manage org members"
ON public.organization_members
FOR ALL
TO authenticated
USING (private.get_user_org_role(auth.uid(), organization_id) IN ('Owner', 'Administrator'))
WITH CHECK (
  private.get_user_org_role(auth.uid(), organization_id) IN ('Owner', 'Administrator')
  AND (
    role <> 'Owner'
    OR private.get_user_org_role(auth.uid(), organization_id) = 'Owner'
  )
);

-- 5. Append-Only Audit Events (INSERT allowed for org members; UPDATE/DELETE blocked)
DROP POLICY IF EXISTS "Audit events readable by admins" ON public.audit_events;
CREATE POLICY "Audit events readable by admins"
ON public.audit_events
FOR SELECT
TO authenticated
USING (private.is_admin_role(private.get_user_org_role(auth.uid(), organization_id)));

DROP POLICY IF EXISTS "Audit events insertable by members" ON public.audit_events;
CREATE POLICY "Audit events insertable by members"
ON public.audit_events
FOR INSERT
TO authenticated
WITH CHECK (
  organization_id IN (SELECT private.get_user_orgs(auth.uid()))
  AND actor_id = auth.uid()
);

-- 6. Prevent tampering with audit_events rows even by table owner functions
CREATE OR REPLACE FUNCTION private.prevent_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is append-only and cannot be modified or deleted';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_events_immutable ON public.audit_events;
CREATE TRIGGER trg_audit_events_immutable
  BEFORE UPDATE OR DELETE ON public.audit_events
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_audit_mutation();
