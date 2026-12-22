-- VT BuildOS — Flexible WhatsApp Inbox & Validated Payment Ledger
-- Run AFTER supabase_schema.sql and supabase_rls_hardening.sql

-- 1. Unified WhatsApp Inbound/Outbound Inbox (unique wamid prevents duplicate retries)
CREATE TABLE IF NOT EXISTS public.whatsapp_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  wamid text NOT NULL UNIQUE,
  sender_phone text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  msg_type text NOT NULL CHECK (msg_type IN ('text', 'audio', 'image', 'location', 'interactive', 'template')),
  body_text text,
  media_url text,
  transcript text,
  routed_entity text, -- e.g. 'approval', 'attendance', 'material', 'safety'
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wa_messages_org_created
  ON public.whatsapp_messages (organization_id, created_at DESC);

-- 2. Verified Payments Table (UNIQUE UTR + Maker != Checker + 3-Way Match flags)
CREATE TABLE IF NOT EXISTS public.verified_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  payee_name text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('inflow', 'outflow')),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  utr_number text,
  idempotency_key text UNIQUE NOT NULL,
  po_reference text,
  proof_photo_url text,
  ordered_qty numeric(12,2) CHECK (ordered_qty IS NULL OR ordered_qty > 0),
  received_qty numeric(12,2) CHECK (received_qty IS NULL OR received_qty >= 0),
  requested_by uuid NOT NULL REFERENCES auth.users(id),
  approved_by uuid REFERENCES auth.users(id),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'paid', 'blocked', 'returned')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_maker_not_checker CHECK (approved_by IS NULL OR approved_by <> requested_by),
  CONSTRAINT chk_verified_requires_proof CHECK (
    status NOT IN ('verified', 'paid')
    OR (
      approved_by IS NOT NULL
      AND utr_number IS NOT NULL
      AND btrim(utr_number) <> ''
      AND po_reference IS NOT NULL
      AND btrim(po_reference) <> ''
      AND proof_photo_url IS NOT NULL
      AND btrim(proof_photo_url) <> ''
    )
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_verified_payments_utr_norm
  ON public.verified_payments (upper(btrim(utr_number)))
  WHERE utr_number IS NOT NULL AND btrim(utr_number) <> '';

CREATE INDEX IF NOT EXISTS idx_verified_payments_org_status
  ON public.verified_payments (organization_id, status);

CREATE OR REPLACE FUNCTION private.prevent_payment_core_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.requested_by IS DISTINCT FROM OLD.requested_by
     OR NEW.amount IS DISTINCT FROM OLD.amount
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id THEN
    RAISE EXCEPTION 'requested_by, amount, and organization_id are immutable after creation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_verified_payments_immutable_core ON public.verified_payments;
CREATE TRIGGER trg_verified_payments_immutable_core
  BEFORE UPDATE ON public.verified_payments
  FOR EACH ROW
  EXECUTE FUNCTION private.prevent_payment_core_mutation();

ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verified_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "WA messages visible to org admins" ON public.whatsapp_messages;
CREATE POLICY "WA messages visible to org admins"
ON public.whatsapp_messages
FOR SELECT
TO authenticated
USING (private.is_admin_role(private.get_user_org_role(auth.uid(), organization_id)));

DROP POLICY IF EXISTS "Payments visible inside org" ON public.verified_payments;
CREATE POLICY "Payments visible inside org"
ON public.verified_payments
FOR SELECT
TO authenticated
USING (organization_id IN (SELECT private.get_user_orgs(auth.uid())));

DROP POLICY IF EXISTS "Members create pending payments" ON public.verified_payments;
CREATE POLICY "Members create pending payments"
ON public.verified_payments
FOR INSERT
TO authenticated
WITH CHECK (
  organization_id IN (SELECT private.get_user_orgs(auth.uid()))
  AND status = 'pending'
  AND approved_by IS NULL
  AND requested_by = auth.uid()
);

DROP POLICY IF EXISTS "Only admins approve payments" ON public.verified_payments;
CREATE POLICY "Only admins approve payments"
ON public.verified_payments
FOR UPDATE
TO authenticated
USING (private.is_admin_role(private.get_user_org_role(auth.uid(), organization_id)))
WITH CHECK (
  private.is_admin_role(private.get_user_org_role(auth.uid(), organization_id))
  AND (approved_by IS NULL OR approved_by = auth.uid())
);
