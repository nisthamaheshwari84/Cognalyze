-- ==============================================================================
-- COGNALYZE SKILL PRACTICE V2 RUNTIME EXTENSION (ADDITIVE, STRICT RLS)
-- ==============================================================================
-- Date: 2026-12-15
-- Purpose:
--   1. Persist curriculum assessment definitions and append-only student attempts.
--   2. Persist per-student spaced-recall flashcard states (know / revise / difficult)
--      and private topic study notes across devices.
--   3. Track background AI content generation & validation jobs for admin CMS.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.skill_assessments (
  id TEXT PRIMARY KEY,
  skill_slug TEXT NOT NULL,
  title TEXT NOT NULL,
  assessment_type TEXT NOT NULL CHECK (assessment_type IN ('diagnostic', 'checkpoint', 'module', 'level', 'final', 'placement')),
  module_id TEXT,
  level_number INTEGER DEFAULT 1,
  passing_percent INTEGER NOT NULL DEFAULT 67,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  publication_status TEXT NOT NULL DEFAULT 'published',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_assessment_attempts (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  assessment_id TEXT NOT NULL,
  assessment_type TEXT NOT NULL,
  score_percent INTEGER NOT NULL CHECK (score_percent BETWEEN 0 AND 100),
  passed BOOLEAN NOT NULL DEFAULT false,
  weak_concept_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_lesson_slugs JSONB NOT NULL DEFAULT '[]'::jsonb,
  exempted_module_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  submitted_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
  language_used TEXT NOT NULL DEFAULT 'en' CHECK (language_used IN ('en', 'hinglish')),
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_flashcard_states (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  skill_slug TEXT NOT NULL,
  lesson_slug TEXT NOT NULL,
  card_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('know', 'revise', 'difficult')),
  review_count INTEGER NOT NULL DEFAULT 1,
  next_review_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (candidate_id, skill_slug, card_id)
);

CREATE TABLE IF NOT EXISTS public.student_lesson_notes (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  skill_slug TEXT NOT NULL,
  lesson_slug TEXT NOT NULL,
  note_text TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (candidate_id, skill_slug, lesson_slug)
);

CREATE TABLE IF NOT EXISTS public.content_generation_jobs (
  id TEXT PRIMARY KEY,
  skill_slug TEXT NOT NULL,
  target_scope TEXT NOT NULL,
  requested_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed', 'needs_review', 'approved', 'rejected')),
  output_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  validation_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_attempts_candidate_skill ON public.student_assessment_attempts(candidate_id, skill_id, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_flashcard_states_due ON public.student_flashcard_states(candidate_id, next_review_at);
CREATE INDEX IF NOT EXISTS idx_lesson_notes_candidate ON public.student_lesson_notes(candidate_id, skill_slug);

ALTER TABLE public.skill_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_flashcard_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_lesson_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_generation_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated read published skill assessments" ON public.skill_assessments;
CREATE POLICY "Authenticated read published skill assessments" ON public.skill_assessments
  FOR SELECT TO authenticated USING (publication_status = 'published');

DROP POLICY IF EXISTS "Students read own assessment attempts" ON public.student_assessment_attempts;
CREATE POLICY "Students read own assessment attempts" ON public.student_assessment_attempts
  FOR SELECT TO authenticated
  USING (candidate_id::TEXT = auth.uid()::TEXT);

DROP POLICY IF EXISTS "Students manage own flashcard states" ON public.student_flashcard_states;
CREATE POLICY "Students manage own flashcard states" ON public.student_flashcard_states
  FOR ALL TO authenticated
  USING (candidate_id::TEXT = auth.uid()::TEXT)
  WITH CHECK (candidate_id::TEXT = auth.uid()::TEXT);

DROP POLICY IF EXISTS "Students manage own lesson notes" ON public.student_lesson_notes;
CREATE POLICY "Students manage own lesson notes" ON public.student_lesson_notes
  FOR ALL TO authenticated
  USING (candidate_id::TEXT = auth.uid()::TEXT)
  WITH CHECK (candidate_id::TEXT = auth.uid()::TEXT);
