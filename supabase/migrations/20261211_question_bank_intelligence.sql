-- ============================================================================
-- COGNALYZE: Unified Company-Wise, Role-Wise & Skill-Wise Question Bank
-- Migration: 20261211_question_bank_intelligence.sql
-- Additive schema preserving existing dsa_*, skill_domains, student_skill_progress,
-- and student_dna tables.
-- ============================================================================

-- 1. Normalized Question Bank Items (Extensible across all domains & formats)
CREATE TABLE IF NOT EXISTS question_bank_items (
  id                       TEXT PRIMARY KEY,
  slug                     TEXT UNIQUE NOT NULL,
  title                    TEXT NOT NULL,
  prompt                   TEXT NOT NULL,
  domain                   TEXT NOT NULL,
  category                 TEXT NOT NULL,
  topic                    TEXT NOT NULL,
  subtopic                 TEXT,
  difficulty               TEXT NOT NULL CHECK (difficulty IN ('Easy', 'Medium', 'Hard')),
  question_format          TEXT NOT NULL CHECK (
    question_format IN ('coding', 'sql', 'mcq', 'conceptual', 'debugging', 'output_prediction', 'system_design', 'scenario', 'behavioral')
  ),
  language_support         TEXT[] NOT NULL DEFAULT '{}',
  starter_code             JSONB NOT NULL DEFAULT '{}',
  public_test_cases        JSONB NOT NULL DEFAULT '[]',
  hidden_test_cases        JSONB NOT NULL DEFAULT '[]',
  constraints              TEXT[] NOT NULL DEFAULT '{}',
  expected_time_complexity TEXT,
  expected_space_complexity TEXT,
  pattern_tags             TEXT[] NOT NULL DEFAULT '{}',
  role_tags                TEXT[] NOT NULL DEFAULT '{}',
  hint_stages              JSONB NOT NULL DEFAULT '[]',
  explanation              TEXT NOT NULL DEFAULT '',
  reference_solution       TEXT NOT NULL DEFAULT '',
  quality_status           TEXT NOT NULL DEFAULT 'verified' CHECK (
    quality_status IN ('draft', 'reviewed', 'verified', 'needs_revision', 'deprecated')
  ),
  quality_score            INT NOT NULL DEFAULT 85 CHECK (quality_score >= 0 AND quality_score <= 100),
  version                  INT NOT NULL DEFAULT 1,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Company Profiles & Attribution Evidence (Never fabricate official claims)
CREATE TABLE IF NOT EXISTS company_question_attributions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id        TEXT NOT NULL REFERENCES question_bank_items(id) ON DELETE CASCADE,
  company_id         TEXT NOT NULL,
  company_name       TEXT NOT NULL,
  role_tags          TEXT[] NOT NULL DEFAULT '{}',
  hiring_round       TEXT NOT NULL DEFAULT 'Technical Interview',
  attribution_type   TEXT NOT NULL CHECK (
    attribution_type IN (
      'verified_company_question',
      'reported_interview_experience',
      'known_company_pattern',
      'cognalyze_practice'
    )
  ),
  source_label       TEXT,
  source_url         TEXT,
  evidence_confidence TEXT NOT NULL DEFAULT 'Pattern' CHECK (
    evidence_confidence IN ('High', 'Medium', 'Pattern')
  ),
  last_verified_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_company_question_attribution UNIQUE (question_id, company_id, hiring_round)
);

-- 3. Question Submissions & 10-Agent Competitive Evaluations (RLS Student-Isolated)
CREATE TABLE IF NOT EXISTS question_submissions (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id                TEXT NOT NULL,
  question_id               TEXT NOT NULL,
  mode                      TEXT NOT NULL CHECK (mode IN ('run', 'submit', 'conceptual', 'debug', 'mcq')),
  language                  TEXT NOT NULL DEFAULT 'python',
  submitted_code            TEXT,
  submitted_answer          TEXT,
  verdict                   TEXT NOT NULL CHECK (
    verdict IN ('accepted', 'wrong_answer', 'tle', 'mle', 'runtime_error', 'compile_error', 'evaluated', 'needs_improvement')
  ),
  passed_public             INT NOT NULL DEFAULT 0,
  total_public              INT NOT NULL DEFAULT 0,
  passed_hidden             INT NOT NULL DEFAULT 0,
  total_hidden              INT NOT NULL DEFAULT 0,
  execution_time_ms         INT NOT NULL DEFAULT 0,
  measured_time_complexity  TEXT,
  measured_space_complexity TEXT,
  hint_stage_used           INT NOT NULL DEFAULT 0,
  agent_evaluation          JSONB NOT NULL DEFAULT '{}',
  final_score               INT NOT NULL DEFAULT 0 CHECK (final_score >= 0 AND final_score <= 100),
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Persistent "My Technical Brain Notes" (Auto-Captured + Manual, RLS Student-Isolated)
CREATE TABLE IF NOT EXISTS brain_notes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id      TEXT NOT NULL,
  question_id     TEXT,
  submission_id   UUID REFERENCES question_submissions(id) ON DELETE SET NULL,
  note_type       TEXT NOT NULL CHECK (
    note_type IN ('auto_mistake', 'suboptimal_complexity', 'concept_gap', 'edge_case_miss', 'manual_takeaway', 'solution_pattern')
  ),
  title           TEXT NOT NULL,
  domain          TEXT NOT NULL,
  topic           TEXT NOT NULL,
  subtopic        TEXT,
  company_tag     TEXT,
  pattern_name    TEXT,
  mistake_summary TEXT,
  key_insight     TEXT NOT NULL,
  code_snippet    TEXT,
  language        TEXT,
  markdown_content TEXT NOT NULL,
  tags            TEXT[] NOT NULL DEFAULT '{}',
  is_pinned       BOOLEAN NOT NULL DEFAULT false,
  needs_revision  BOOLEAN NOT NULL DEFAULT true,
  review_count    INT NOT NULL DEFAULT 0,
  last_reviewed_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Cross-Attempt Mistake Pattern Detector (RLS Student-Isolated)
CREATE TABLE IF NOT EXISTS brain_note_patterns (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id        TEXT NOT NULL,
  pattern_key       TEXT NOT NULL,
  pattern_label     TEXT NOT NULL,
  domain            TEXT NOT NULL,
  occurrence_count  INT NOT NULL DEFAULT 1,
  last_question_id  TEXT,
  remediation_tip   TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'improving', 'resolved')),
  last_detected_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_student_brain_pattern UNIQUE (student_id, pattern_key)
);

-- 6. Company & Role Mock Assessments (Explicitly Cognalyze Simulated Rounds)
CREATE TABLE IF NOT EXISTS mock_assessments (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id       TEXT NOT NULL,
  title            TEXT NOT NULL,
  company_name     TEXT,
  role_name        TEXT,
  domain_focus     TEXT,
  duration_minutes INT NOT NULL DEFAULT 45,
  question_ids     TEXT[] NOT NULL DEFAULT '{}',
  status           TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'expired')),
  score            INT NOT NULL DEFAULT 0,
  section_breakdown JSONB NOT NULL DEFAULT '{}',
  weakness_report  JSONB NOT NULL DEFAULT '[]',
  started_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at     TIMESTAMPTZ
);

-- 7. Curated Verified Free Learning Resources
CREATE TABLE IF NOT EXISTS learning_resources_verified (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain           TEXT NOT NULL,
  topic            TEXT NOT NULL,
  subtopic         TEXT,
  title            TEXT NOT NULL,
  provider         TEXT NOT NULL,
  resource_type    TEXT NOT NULL CHECK (resource_type IN ('official_docs', 'tutorial', 'visualizer', 'paper', 'guide', 'interactive_lab')),
  url              TEXT NOT NULL,
  is_free          BOOLEAN NOT NULL DEFAULT true,
  link_status      TEXT NOT NULL DEFAULT 'verified' CHECK (link_status IN ('verified', 'unverified', 'broken')),
  last_checked_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_qb_items_domain_topic ON question_bank_items(domain, topic, difficulty);
CREATE INDEX IF NOT EXISTS idx_qb_items_quality ON question_bank_items(quality_status, domain);
CREATE INDEX IF NOT EXISTS idx_company_attr_company ON company_question_attributions(company_name, attribution_type);
CREATE INDEX IF NOT EXISTS idx_qb_submissions_student ON question_submissions(student_id, question_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_brain_notes_student ON brain_notes(student_id, domain, is_pinned, needs_revision);
CREATE INDEX IF NOT EXISTS idx_brain_notes_updated ON brain_notes(student_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_brain_patterns_student ON brain_note_patterns(student_id, occurrence_count DESC);
CREATE INDEX IF NOT EXISTS idx_mock_assessments_student ON mock_assessments(student_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_verified_resources_topic ON learning_resources_verified(domain, topic);

-- Enable Row Level Security (RLS) on Student-Owned Tables
ALTER TABLE question_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE brain_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE brain_note_patterns ENABLE ROW LEVEL SECURITY;
ALTER TABLE mock_assessments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'question_submissions_owner_policy' AND tablename = 'question_submissions'
  ) THEN
    CREATE POLICY question_submissions_owner_policy ON question_submissions
      USING (student_id = auth.uid()::text)
      WITH CHECK (student_id = auth.uid()::text);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'brain_notes_owner_policy' AND tablename = 'brain_notes'
  ) THEN
    CREATE POLICY brain_notes_owner_policy ON brain_notes
      USING (student_id = auth.uid()::text)
      WITH CHECK (student_id = auth.uid()::text);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'brain_note_patterns_owner_policy' AND tablename = 'brain_note_patterns'
  ) THEN
    CREATE POLICY brain_note_patterns_owner_policy ON brain_note_patterns
      USING (student_id = auth.uid()::text)
      WITH CHECK (student_id = auth.uid()::text);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'mock_assessments_owner_policy' AND tablename = 'mock_assessments'
  ) THEN
    CREATE POLICY mock_assessments_owner_policy ON mock_assessments
      USING (student_id = auth.uid()::text)
      WITH CHECK (student_id = auth.uid()::text);
  END IF;
END $$;
