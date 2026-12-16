-- ==============================================================================
-- COGNALYZE INDUSTRY-GRADE SKILL ASSESSMENT, VERIFICATION & 4-LAYER DNA SCHEMA
-- ==============================================================================
-- Date: 2026-12-16
-- Additive migration extending Skill Practice v2 + Student DNA + Admin CMS
-- Zero destructive changes to historical assessment or evidence records.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.skill_competencies (
  id TEXT PRIMARY KEY,
  skill_slug TEXT NOT NULL,
  dimension_code TEXT NOT NULL CHECK (dimension_code IN ('A','B','C','D','E','F','G','H')),
  dimension_name TEXT NOT NULL,
  weight_percent INTEGER NOT NULL CHECK (weight_percent BETWEEN 0 AND 100),
  criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.role_competencies (
  id TEXT PRIMARY KEY,
  role_slug TEXT NOT NULL,
  role_title TEXT NOT NULL,
  skill_slug TEXT NOT NULL,
  is_mandatory BOOLEAN NOT NULL DEFAULT true,
  required_level INTEGER NOT NULL CHECK (required_level BETWEEN 0 AND 4),
  role_focus_notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (role_slug, skill_slug)
);

CREATE TABLE IF NOT EXISTS public.assessment_blueprints (
  id TEXT PRIMARY KEY,
  skill_slug TEXT NOT NULL,
  role_flavor TEXT NOT NULL DEFAULT 'general',
  skill_family TEXT NOT NULL,
  title TEXT NOT NULL,
  active_version INTEGER NOT NULL DEFAULT 1,
  governance_status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (
    governance_status IN ('DRAFT','IN_REVIEW','TECHNICALLY_VALIDATED','APPROVED','PUBLISHED','DEPRECATED','WITHDRAWN')
  ),
  dimensions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  stages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  retake_policy JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (skill_slug, role_flavor)
);

CREATE TABLE IF NOT EXISTS public.assessment_versions (
  id TEXT PRIMARY KEY,
  blueprint_id TEXT NOT NULL REFERENCES public.assessment_blueprints(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  governance_status TEXT NOT NULL CHECK (
    governance_status IN ('DRAFT','IN_REVIEW','TECHNICALLY_VALIDATED','APPROVED','PUBLISHED','DEPRECATED','WITHDRAWN')
  ),
  snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  author_id TEXT NOT NULL,
  reviewer_id TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (blueprint_id, version)
);

CREATE TABLE IF NOT EXISTS public.student_skill_states (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  skill_slug TEXT NOT NULL,
  lifecycle_state TEXT NOT NULL CHECK (
    lifecycle_state IN (
      'NOT_STARTED','LEARNING_IN_PROGRESS','LEARNING_COMPLETED',
      'PRACTICE_IN_PROGRESS','READY_FOR_ASSESSMENT','ASSESSMENT_IN_PROGRESS',
      'ASSESSMENT_COMPLETED','VERIFIED','NEEDS_IMPROVEMENT','EXPIRED_OR_REASSESSMENT_REQUIRED'
    )
  ),
  learning_completion_pct INTEGER NOT NULL DEFAULT 0 CHECK (learning_completion_pct BETWEEN 0 AND 100),
  practice_solved_count INTEGER NOT NULL DEFAULT 0,
  verified_proficiency_level INTEGER CHECK (verified_proficiency_level BETWEEN 0 AND 4),
  proficiency_status TEXT NOT NULL DEFAULT 'NOT_ESTABLISHED' CHECK (
    proficiency_status IN ('NOT_ESTABLISHED','INSUFFICIENT_EVIDENCE','ESTABLISHED','NEEDS_REASSESSMENT')
  ),
  confidence_score INTEGER CHECK (confidence_score BETWEEN 0 AND 100),
  last_verified_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (candidate_id, skill_slug)
);

CREATE TABLE IF NOT EXISTS public.assessment_sessions (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  skill_slug TEXT NOT NULL,
  role_flavor TEXT NOT NULL DEFAULT 'general',
  blueprint_id TEXT NOT NULL,
  blueprint_version INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('in_progress','submitted','abandoned','expired')),
  stages_payload JSONB NOT NULL DEFAULT '[]'::jsonb,
  saved_responses JSONB NOT NULL DEFAULT '{}'::jsonb,
  accommodations JSONB NOT NULL DEFAULT '{}'::jsonb,
  integrity_events JSONB NOT NULL DEFAULT '[]'::jsonb,
  report_json JSONB,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.competency_scores (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.assessment_sessions(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL,
  skill_slug TEXT NOT NULL,
  dimension_code TEXT NOT NULL,
  score_percent INTEGER NOT NULL CHECK (score_percent BETWEEN 0 AND 100),
  weight_percent INTEGER NOT NULL,
  evidence_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.integrity_events (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES public.assessment_sessions(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('visibility_hidden','window_blur','paste_large','fullscreen_exit','network_retry')),
  detail TEXT,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.verified_credentials (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  skill_slug TEXT NOT NULL,
  role_flavor TEXT NOT NULL DEFAULT 'general',
  credential_type TEXT NOT NULL CHECK (credential_type IN ('VERIFIED_PROFICIENCY_CREDENTIAL','COMPLETION_ONLY')),
  proficiency_level INTEGER NOT NULL CHECK (proficiency_level BETWEEN 0 AND 4),
  blueprint_version INTEGER NOT NULL,
  session_id TEXT NOT NULL,
  confidence_score INTEGER NOT NULL,
  evidence_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','superseded','revoked'))
);

CREATE TABLE IF NOT EXISTS public.competency_change_proposals (
  id TEXT PRIMARY KEY,
  skill_slug TEXT NOT NULL,
  affected_roles JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_citation TEXT NOT NULL,
  change_summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (
    status IN ('DRAFT','IN_REVIEW','TECHNICALLY_VALIDATED','APPROVED','PUBLISHED','DEPRECATED','WITHDRAWN')
  ),
  proposed_by TEXT NOT NULL,
  reviewed_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.assessment_audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_skill_states_cand ON public.student_skill_states(candidate_id, skill_slug);
CREATE INDEX IF NOT EXISTS idx_assessment_sessions_cand ON public.assessment_sessions(candidate_id, skill_slug, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_verified_creds_cand ON public.verified_credentials(candidate_id, skill_slug);

ALTER TABLE public.assessment_blueprints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_skill_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competency_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integrity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verified_credentials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students read own skill states" ON public.student_skill_states;
CREATE POLICY "Students read own skill states" ON public.student_skill_states
  FOR SELECT TO authenticated USING (candidate_id::TEXT = auth.uid()::TEXT);

DROP POLICY IF EXISTS "Students read own assessment sessions" ON public.assessment_sessions;
CREATE POLICY "Students read own assessment sessions" ON public.assessment_sessions
  FOR SELECT TO authenticated USING (candidate_id::TEXT = auth.uid()::TEXT);

DROP POLICY IF EXISTS "Students read own verified credentials" ON public.verified_credentials;
CREATE POLICY "Students read own verified credentials" ON public.verified_credentials
  FOR SELECT TO authenticated USING (candidate_id::TEXT = auth.uid()::TEXT);

DROP POLICY IF EXISTS "Authenticated read published assessment blueprints" ON public.assessment_blueprints;
CREATE POLICY "Authenticated read published assessment blueprints" ON public.assessment_blueprints
  FOR SELECT TO authenticated USING (governance_status = 'PUBLISHED');
