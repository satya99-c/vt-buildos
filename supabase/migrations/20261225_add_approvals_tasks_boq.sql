-- VT BuildOS — Approvals, Site Tasks & BOQ Estimates Tables
-- Idempotent migration aligned with api/whatsapp.ts, api/daily-brief.ts, and src/lib/fieldOpsStore.ts

-- 1. Approvals Queue
CREATE TABLE IF NOT EXISTS public.approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('Safety', 'Delivery', 'Material', 'Photo', 'Attendance', 'Voice', 'Demo', 'Payment')),
  title text NOT NULL,
  detail text NOT NULL DEFAULT '',
  requested_by_label text NOT NULL,
  site text NOT NULL DEFAULT 'General Site',
  urgent boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'returned')),
  decision_note text,
  photo_url text,
  gps_label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_approvals_status_created
  ON public.approvals (status, created_at DESC);

-- 2. Site Tasks & Snags (matches api/whatsapp.ts & api/daily-brief.ts)
CREATE TABLE IF NOT EXISTS public.site_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site text NOT NULL DEFAULT 'General Site',
  title text NOT NULL,
  block text NOT NULL DEFAULT 'General',
  bucket text NOT NULL DEFAULT 'today' CHECK (bucket IN ('today', 'upcoming', 'done')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  photo_url text,
  created_by text NOT NULL DEFAULT 'Field App',
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_site_tasks_status_created
  ON public.site_tasks (status, created_at DESC);

-- 3. BOQ Estimates (matches BOQProposal in src/lib/fieldOpsStore.ts)
CREATE TABLE IF NOT EXISTS public.boq_estimates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ref_code text NOT NULL,
  client_name text NOT NULL,
  project_name text NOT NULL,
  plot_width numeric(10, 2) NOT NULL DEFAULT 0,
  plot_length numeric(10, 2) NOT NULL DEFAULT 0,
  floors int NOT NULL DEFAULT 1,
  built_up_per_floor numeric(12, 2) NOT NULL DEFAULT 0,
  finish_quality text NOT NULL DEFAULT 'Standard' CHECK (finish_quality IN ('Standard', 'Premium', 'Luxury')),
  contractor_margin_pct numeric(5, 2) NOT NULL DEFAULT 12,
  total_built_up_area numeric(12, 2) NOT NULL DEFAULT 0,
  grand_total numeric(15, 2) NOT NULL DEFAULT 0,
  rate_per_sqft numeric(12, 2) NOT NULL DEFAULT 0,
  linked_project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  use_govt_norms boolean NOT NULL DEFAULT false,
  building_type text CHECK (building_type IS NULL OR building_type IN ('individual', 'group', 'apartment')),
  floors_above_ground int,
  road_width_m numeric(6, 2),
  has_stilt boolean DEFAULT false,
  custom_setbacks jsonb,
  custom_floor_areas jsonb,
  custom_rates jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_boq_estimates_project_created
  ON public.boq_estimates (linked_project_id, created_at DESC);

-- 4. Enable Row Level Security & Baseline Authenticated Policies
ALTER TABLE public.approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boq_estimates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated access approvals" ON public.approvals;
CREATE POLICY "Authenticated access approvals"
  ON public.approvals FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated access site_tasks" ON public.site_tasks;
CREATE POLICY "Authenticated access site_tasks"
  ON public.site_tasks FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated access boq_estimates" ON public.boq_estimates;
CREATE POLICY "Authenticated access boq_estimates"
  ON public.boq_estimates FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);
