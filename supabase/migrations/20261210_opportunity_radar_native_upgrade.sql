-- ==============================================================================
-- COGNALYZE × OPPORTUNITY RADAR NATIVE UPGRADE
-- Migration: 20261210_opportunity_radar_native_upgrade.sql
-- Strictly additive. Preserves all existing tables and data.
-- ==============================================================================

-- 1. Expand stage constraint on student_opportunity_applications to support
--    all 9 canonical tracker stages alongside legacy aliases.
ALTER TABLE public.student_opportunity_applications
  DROP CONSTRAINT IF EXISTS student_opportunity_applications_stage_check;

ALTER TABLE public.student_opportunity_applications
  ADD CONSTRAINT student_opportunity_applications_stage_check CHECK (
    stage IN (
      'Saved', 'Interested', 'Preparing', 'Applied', 'Assessment',
      'Interview', 'Selected', 'Rejected', 'Withdrawn',
      'Drafting', 'Interviewing', 'Offer', 'Accepted', 'Considering'
    )
  );

-- 2. Saved Bookmarks Table (Student-Isolated via RLS)
CREATE TABLE IF NOT EXISTS public.student_saved_opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  opportunity_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_student_saved_opp UNIQUE (user_id, opportunity_id)
);

CREATE INDEX IF NOT EXISTS idx_student_saved_opp_user
  ON public.student_saved_opportunities (user_id, created_at DESC);

ALTER TABLE public.student_saved_opportunities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students isolate own saved opportunities" ON public.student_saved_opportunities;
CREATE POLICY "Students isolate own saved opportunities"
  ON public.student_saved_opportunities FOR ALL
  TO authenticated
  USING (auth.uid()::TEXT = user_id)
  WITH CHECK (auth.uid()::TEXT = user_id);
