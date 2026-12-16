-- ============================================================================
-- COGNALYZE: Unified Student Intelligence OS & Continuous Synchronization
-- Migration: 20261211_unified_student_intelligence_os.sql
-- Additive schema preserving all existing Student DNA, Placement Profile,
-- Project Lab, Resume Intelligence, and Question Bank tables.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.student_intelligence_events (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key   TEXT NOT NULL,
  student_id        TEXT NOT NULL,
  event_type        TEXT NOT NULL,
  source_module     TEXT NOT NULL,
  payload           JSONB NOT NULL DEFAULT '{}'::JSONB,
  affected_modules  TEXT[] NOT NULL DEFAULT '{}',
  status            TEXT NOT NULL DEFAULT 'processed' CHECK (status IN ('processed', 'skipped_duplicate', 'failed')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_student_intel_event_idemp UNIQUE (student_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS public.student_intelligence_snapshots (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id            TEXT NOT NULL,
  version               INT NOT NULL DEFAULT 1,
  target_role           TEXT,
  readiness_score       INT NOT NULL DEFAULT 0 CHECK (readiness_score >= 0 AND readiness_score <= 100),
  declared_skills       TEXT[] NOT NULL DEFAULT '{}',
  demonstrated_skills   TEXT[] NOT NULL DEFAULT '{}',
  verified_skills       TEXT[] NOT NULL DEFAULT '{}',
  agent_synthesis       JSONB NOT NULL DEFAULT '{}'::JSONB,
  contradictions        JSONB NOT NULL DEFAULT '[]'::JSONB,
  next_actions          JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_si_events_student ON public.student_intelligence_events(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_si_snapshots_student ON public.student_intelligence_snapshots(student_id, created_at DESC);

ALTER TABLE public.student_intelligence_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_intelligence_snapshots ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'si_events_student_isolation' AND tablename = 'student_intelligence_events'
  ) THEN
    CREATE POLICY si_events_student_isolation ON public.student_intelligence_events
      USING (student_id = auth.uid()::TEXT)
      WITH CHECK (student_id = auth.uid()::TEXT);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'si_snapshots_student_isolation' AND tablename = 'student_intelligence_snapshots'
  ) THEN
    CREATE POLICY si_snapshots_student_isolation ON public.student_intelligence_snapshots
      USING (student_id = auth.uid()::TEXT)
      WITH CHECK (student_id = auth.uid()::TEXT);
  END IF;
END $$;
