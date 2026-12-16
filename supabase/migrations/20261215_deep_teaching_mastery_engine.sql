-- ==============================================================================
-- COGNALYZE DEEP TEACHING & MASTERY ENGINE (ADDITIVE EXTENSION)
-- ==============================================================================
-- Date: 2026-12-15
-- Builds strictly on top of 20261213_skill_practice_v2_foundation.sql.
-- Zero destructive changes or overwrites of historical student attempts.
-- ==============================================================================

-- 1. Granular Content Readiness State on skills (Section 14)
ALTER TABLE public.skills
  ADD COLUMN IF NOT EXISTS readiness_state TEXT NOT NULL DEFAULT 'Not Authored'
  CHECK (readiness_state IN (
    'Not Authored',
    'Curriculum Draft',
    'Content In Progress',
    'Technical Validation Pending',
    'Human Review Pending',
    'Approved',
    'Published',
    'Update Required',
    'Execution Support Pending'
  ));

-- 2. Structured Modules Hierarchy (Level 0..5 -> Modules)
CREATE TABLE IF NOT EXISTS public.skill_modules (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  level_number INTEGER NOT NULL CHECK (level_number BETWEEN 0 AND 5),
  level_title TEXT NOT NULL,
  module_order INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  objective TEXT,
  prerequisite_module_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'in_review', 'approved', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Granular Topics, Subtopics, Structured Revision Notes, Visuals & Curated Videos
CREATE TABLE IF NOT EXISTS public.skill_topics (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  module_id TEXT NOT NULL REFERENCES public.skill_modules(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  topic_order INTEGER NOT NULL DEFAULT 1,
  subtopics JSONB NOT NULL DEFAULT '[]'::jsonb,
  lesson_id TEXT REFERENCES public.skill_lessons(id) ON DELETE SET NULL,
  notes_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  visuals_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  videos_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'in_review', 'approved', 'published', 'archived')),
  UNIQUE (skill_id, slug)
);

-- 4. Distinct Assessment Blueprints (Diagnostic, Checkpoint, Module, Level, Final, Placement)
CREATE TABLE IF NOT EXISTS public.skill_assessments (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  assessment_type TEXT NOT NULL CHECK (assessment_type IN ('diagnostic', 'checkpoint', 'module', 'level', 'final', 'placement')),
  module_id TEXT REFERENCES public.skill_modules(id) ON DELETE SET NULL,
  level_number INTEGER CHECK (level_number BETWEEN 0 AND 5),
  title TEXT NOT NULL,
  passing_percent INTEGER NOT NULL DEFAULT 75 CHECK (passing_percent BETWEEN 1 AND 100),
  questions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'in_review', 'approved', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Append-Only Student Assessment Attempts (Never Overwrite History; Supports Remediation)
CREATE TABLE IF NOT EXISTS public.student_assessment_attempts (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  assessment_id TEXT NOT NULL,
  assessment_type TEXT NOT NULL CHECK (assessment_type IN ('diagnostic', 'checkpoint', 'module', 'level', 'final', 'placement')),
  assessment_version INTEGER NOT NULL DEFAULT 1,
  score_percent INTEGER NOT NULL CHECK (score_percent BETWEEN 0 AND 100),
  passed BOOLEAN NOT NULL,
  weak_concept_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommended_lesson_slugs JSONB NOT NULL DEFAULT '[]'::jsonb,
  submitted_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  language_used TEXT NOT NULL DEFAULT 'en' CHECK (language_used IN ('en', 'hinglish')),
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_skill_modules_skill_level ON public.skill_modules(skill_id, level_number, module_order);
CREATE INDEX IF NOT EXISTS idx_skill_topics_module ON public.skill_topics(module_id, topic_order);
CREATE INDEX IF NOT EXISTS idx_skill_assessments_skill_type ON public.skill_assessments(skill_id, assessment_type);
CREATE INDEX IF NOT EXISTS idx_student_assessment_attempts_candidate ON public.student_assessment_attempts(candidate_id, skill_id, attempted_at DESC);

-- Enable Strict Row Level Security
ALTER TABLE public.skill_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_assessment_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated read published modules" ON public.skill_modules;
CREATE POLICY "Authenticated read published modules" ON public.skill_modules
  FOR SELECT TO authenticated USING (publication_status = 'published');

DROP POLICY IF EXISTS "Authenticated read published topics" ON public.skill_topics;
CREATE POLICY "Authenticated read published topics" ON public.skill_topics
  FOR SELECT TO authenticated USING (publication_status = 'published');

DROP POLICY IF EXISTS "Authenticated read published assessments" ON public.skill_assessments;
CREATE POLICY "Authenticated read published assessments" ON public.skill_assessments
  FOR SELECT TO authenticated USING (publication_status = 'published');

DROP POLICY IF EXISTS "Students read own assessment attempts" ON public.student_assessment_attempts;
CREATE POLICY "Students read own assessment attempts" ON public.student_assessment_attempts
  FOR SELECT TO authenticated USING (candidate_id::TEXT = auth.uid()::TEXT);
