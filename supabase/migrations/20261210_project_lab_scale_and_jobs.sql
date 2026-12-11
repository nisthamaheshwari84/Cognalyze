-- ============================================================================
-- COGNALYZE PROJECT INTELLIGENCE LAB — SCALABILITY, QUEUING & OBSERVABILITY
-- Migration: 20261210_project_lab_scale_and_jobs.sql
-- ============================================================================

-- 1. Optimistic Concurrency Control version columns on concurrent entities
ALTER TABLE IF EXISTS public.project_workspaces
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE IF EXISTS public.project_defence_sessions
  ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS language_preference TEXT DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS current_stage TEXT DEFAULT 'PRESENTATION',
  ADD COLUMN IF NOT EXISTS slide_deck JSONB,
  ADD COLUMN IF NOT EXISTS demo_url TEXT,
  ADD COLUMN IF NOT EXISTS consent_snapshot JSONB;

-- 2. AI Telemetry & Cost Auditing columns on project_analysis_runs
ALTER TABLE IF EXISTS public.project_analysis_runs
  ADD COLUMN IF NOT EXISTS correlation_id TEXT,
  ADD COLUMN IF NOT EXISTS latency_ms INTEGER,
  ADD COLUMN IF NOT EXISTS tokens_used INTEGER,
  ADD COLUMN IF NOT EXISTS estimated_cost_usd NUMERIC(10, 6),
  ADD COLUMN IF NOT EXISTS provider_used TEXT;

-- 3. Priority-Scheduled Durable Background Job Queue (`project_jobs`)
CREATE TABLE IF NOT EXISTS public.project_jobs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES public.project_workspaces(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  job_type TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'NORMAL',
  status TEXT NOT NULL DEFAULT 'QUEUED',
  idempotency_key TEXT NOT NULL,
  correlation_id TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  result JSONB,
  error_message TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  wait_time_ms INTEGER,
  processing_time_ms INTEGER,
  next_run_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- Priority + runnable scheduling index
CREATE INDEX IF NOT EXISTS idx_pil_jobs_runnable
  ON public.project_jobs(status, next_run_at ASC)
  WHERE status = 'QUEUED';

-- Fast per-student job status polling index
CREATE INDEX IF NOT EXISTS idx_pil_jobs_student_project
  ON public.project_jobs(student_id, project_id, created_at DESC);

-- Prevent concurrent duplicate active jobs with identical idempotency_key
CREATE UNIQUE INDEX IF NOT EXISTS idx_pil_jobs_active_idem
  ON public.project_jobs(student_id, idempotency_key)
  WHERE status IN ('QUEUED', 'PROCESSING');

-- 4. Covering composite indexes for paginated multi-user listing queries
CREATE INDEX IF NOT EXISTS idx_pil_workspaces_student_active
  ON public.project_workspaces(student_id, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pil_analysis_student_project
  ON public.project_analysis_runs(student_id, project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pil_snapshots_student_project
  ON public.project_snapshots(student_id, project_id, created_at DESC);

-- 5. Enable strict multi-tenant Row Level Security on project_jobs
ALTER TABLE public.project_jobs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'project_jobs' AND policyname = 'pil_jobs_select_own'
  ) THEN
    EXECUTE 'CREATE POLICY pil_jobs_select_own ON public.project_jobs FOR SELECT USING (auth.uid()::TEXT = student_id)';
    EXECUTE 'CREATE POLICY pil_jobs_insert_own ON public.project_jobs FOR INSERT WITH CHECK (auth.uid()::TEXT = student_id)';
    EXECUTE 'CREATE POLICY pil_jobs_update_own ON public.project_jobs FOR UPDATE USING (auth.uid()::TEXT = student_id) WITH CHECK (auth.uid()::TEXT = student_id)';
    EXECUTE 'CREATE POLICY pil_jobs_delete_own ON public.project_jobs FOR DELETE USING (auth.uid()::TEXT = student_id)';
  END IF;
END $$;
