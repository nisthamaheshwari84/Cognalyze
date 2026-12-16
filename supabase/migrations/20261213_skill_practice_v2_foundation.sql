-- ==============================================================================
-- COGNALYZE SKILL PRACTICE V2 FOUNDATION (ADDITIVE, ZERO-DATA-LOSS, STRICT RLS)
-- ==============================================================================
-- Date: 2026-12-13
-- Purpose:
--   1. Establish canonical Domain -> Skill -> Module -> Lesson -> Exercise -> Lab
--      -> Assessment -> Project schema without breaking existing Skill Practice tables.
--   2. Establish Source Registry, Hinglish/English Translation Tracking, Automated
--      Content Validation & RBAC Publishing Audit Trail.
--   3. Establish 8-Tier Verified Evidence Ledger isolated strictly per candidate_id.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.skill_domains (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT,
  description TEXT,
  accent_color TEXT DEFAULT '#356AE6',
  icon TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Additive columns in case legacy skill_domains table already existed
ALTER TABLE public.skill_domains ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE public.skill_domains ADD COLUMN IF NOT EXISTS code TEXT;
ALTER TABLE public.skill_domains ADD COLUMN IF NOT EXISTS subtitle TEXT;
ALTER TABLE public.skill_domains ADD COLUMN IF NOT EXISTS accent_color TEXT DEFAULT '#356AE6';
ALTER TABLE public.skill_domains ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.skill_domains ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.skills (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  domain_id TEXT NOT NULL REFERENCES public.skill_domains(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  tagline TEXT,
  description TEXT,
  practice_mode TEXT NOT NULL DEFAULT 'code_runner',
  difficulty TEXT NOT NULL DEFAULT 'progressive',
  estimated_hours INTEGER NOT NULL DEFAULT 12,
  career_relevance JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_outcomes JSONB NOT NULL DEFAULT '[]'::jsonb,
  legacy_route TEXT,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'in_review', 'approved', 'published', 'archived')),
  is_featured BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.skill_aliases (
  alias TEXT PRIMARY KEY,
  canonical_skill_id TEXT NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.skill_prerequisites (
  skill_id TEXT NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  prerequisite_skill_id TEXT NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  relation_type TEXT NOT NULL DEFAULT 'required' CHECK (relation_type IN ('required', 'recommended')),
  PRIMARY KEY (skill_id, prerequisite_skill_id),
  CHECK (skill_id <> prerequisite_skill_id)
);

CREATE TABLE IF NOT EXISTS public.skill_pathways (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  target_role TEXT NOT NULL,
  description TEXT NOT NULL,
  ordered_skill_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  estimated_weeks INTEGER NOT NULL DEFAULT 12,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.skill_sources (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  publisher TEXT NOT NULL,
  url TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('official_docs', 'standard_spec', 'permitted_video', 'academic_text', 'benchmark_dataset', 'verified_repo')),
  license_or_permission TEXT NOT NULL,
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  verification_status TEXT NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('verified', 'stale', 'broken', 'rejected')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS public.skill_lessons (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  module_id TEXT NOT NULL,
  module_title TEXT NOT NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  lesson_order INTEGER NOT NULL DEFAULT 0,
  practice_mode TEXT NOT NULL DEFAULT 'code_runner',
  content_en JSONB NOT NULL DEFAULT '{}'::jsonb,
  exercises JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'in_review', 'approved', 'published', 'archived')),
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (skill_id, slug)
);

CREATE TABLE IF NOT EXISTS public.lesson_translations (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES public.skill_lessons(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('en', 'hinglish')),
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  review_status TEXT NOT NULL DEFAULT 'draft' CHECK (review_status IN ('draft', 'in_review', 'approved', 'published')),
  reviewer_id TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (lesson_id, language)
);

CREATE TABLE IF NOT EXISTS public.skill_projects (
  id TEXT PRIMARY KEY,
  skill_id TEXT NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'intermediate',
  problem_statement TEXT NOT NULL,
  acceptance_criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
  starter_repo_or_template TEXT,
  verification_checks JSONB NOT NULL DEFAULT '[]'::jsonb,
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK (publication_status IN ('draft', 'in_review', 'approved', 'published', 'archived')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_rubrics (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES public.skill_projects(id) ON DELETE CASCADE,
  criterion TEXT NOT NULL,
  max_points INTEGER NOT NULL CHECK (max_points > 0),
  evidence_requirement TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.content_reviews (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('skill', 'lesson', 'translation', 'project', 'assessment')),
  entity_id TEXT NOT NULL,
  reviewer_id TEXT NOT NULL,
  reviewer_role TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'changes_requested', 'rejected')),
  validation_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.content_publications (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('skill', 'lesson', 'translation', 'project', 'assessment')),
  entity_id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  published_by TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  rollback_of_id TEXT
);

CREATE TABLE IF NOT EXISTS public.student_lesson_progress (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  skill_id TEXT NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES public.skill_lessons(id) ON DELETE CASCADE,
  language_used TEXT NOT NULL DEFAULT 'en' CHECK (language_used IN ('en', 'hinglish')),
  concept_completed BOOLEAN NOT NULL DEFAULT false,
  guided_coding_passed BOOLEAN NOT NULL DEFAULT false,
  comprehension_passed BOOLEAN NOT NULL DEFAULT false,
  lab_passed BOOLEAN NOT NULL DEFAULT false,
  assessment_score INTEGER,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (candidate_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS public.student_skill_evidence (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  evidence_tier INTEGER NOT NULL CHECK (evidence_tier BETWEEN 1 AND 8),
  tier_label TEXT NOT NULL,
  source_module TEXT NOT NULL,
  reference_id TEXT NOT NULL,
  score NUMERIC,
  verified_on_server BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_skills_domain_status ON public.skills(domain_id, publication_status);
CREATE INDEX IF NOT EXISTS idx_skill_lessons_skill_order ON public.skill_lessons(skill_id, lesson_order);
CREATE INDEX IF NOT EXISTS idx_student_lesson_progress_candidate_skill ON public.student_lesson_progress(candidate_id, skill_id);
CREATE INDEX IF NOT EXISTS idx_student_skill_evidence_candidate_skill ON public.student_skill_evidence(candidate_id, skill_id, evidence_tier);

-- Enable Strict Row Level Security across all v2 tables
ALTER TABLE public.skill_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_pathways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_rubrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_skill_evidence ENABLE ROW LEVEL SECURITY;

-- Public / Authenticated Read Policies for Published Catalogs
DROP POLICY IF EXISTS "Public read active skill domains" ON public.skill_domains;
CREATE POLICY "Public read active skill domains" ON public.skill_domains
  FOR SELECT TO anon, authenticated USING (is_active = true);

DROP POLICY IF EXISTS "Public read published skills" ON public.skills;
CREATE POLICY "Public read published skills" ON public.skills
  FOR SELECT TO anon, authenticated USING (publication_status = 'published');

DROP POLICY IF EXISTS "Public read active skill pathways" ON public.skill_pathways;
CREATE POLICY "Public read active skill pathways" ON public.skill_pathways
  FOR SELECT TO anon, authenticated USING (is_active = true);

DROP POLICY IF EXISTS "Authenticated read published curriculum metadata" ON public.skill_aliases;
CREATE POLICY "Authenticated read published curriculum metadata" ON public.skill_aliases
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated read skill prerequisites" ON public.skill_prerequisites;
CREATE POLICY "Authenticated read skill prerequisites" ON public.skill_prerequisites
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Authenticated read verified skill sources" ON public.skill_sources;
CREATE POLICY "Authenticated read verified skill sources" ON public.skill_sources
  FOR SELECT TO authenticated USING (verification_status = 'verified');

DROP POLICY IF EXISTS "Authenticated read published lessons" ON public.skill_lessons;
CREATE POLICY "Authenticated read published lessons" ON public.skill_lessons
  FOR SELECT TO authenticated USING (publication_status = 'published');

DROP POLICY IF EXISTS "Authenticated read published translations" ON public.lesson_translations;
CREATE POLICY "Authenticated read published translations" ON public.lesson_translations
  FOR SELECT TO authenticated USING (review_status = 'published');

DROP POLICY IF EXISTS "Authenticated read published projects" ON public.skill_projects;
CREATE POLICY "Authenticated read published projects" ON public.skill_projects
  FOR SELECT TO authenticated USING (publication_status = 'published');

DROP POLICY IF EXISTS "Authenticated read project rubrics" ON public.project_rubrics;
CREATE POLICY "Authenticated read project rubrics" ON public.project_rubrics
  FOR SELECT TO authenticated USING (true);

-- Strict Student-Only Isolation on Personal Progress & Evidence Ledger
DROP POLICY IF EXISTS "Students manage own lesson progress" ON public.student_lesson_progress;
CREATE POLICY "Students manage own lesson progress" ON public.student_lesson_progress
  FOR ALL TO authenticated
  USING (candidate_id::TEXT = auth.uid()::TEXT)
  WITH CHECK (candidate_id::TEXT = auth.uid()::TEXT);

DROP POLICY IF EXISTS "Students read own skill evidence" ON public.student_skill_evidence;
CREATE POLICY "Students read own skill evidence" ON public.student_skill_evidence
  FOR SELECT TO authenticated
  USING (candidate_id::TEXT = auth.uid()::TEXT);

-- Note: content_reviews, content_publications, and writes to student_skill_evidence
-- are intentionally restricted to backend service_role only (no client INSERT/UPDATE/DELETE policies).
