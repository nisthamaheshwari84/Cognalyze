-- ==============================================================================
-- COGNALYZE ADVANCED RESUME INTELLIGENCE & MULTI-AGENT ENGINE SCHEMA
-- Idempotent PostgreSQL / Supabase Migration + Strict RLS Policies
-- ==============================================================================

-- 1. Immutable Resume Versions (Original preserved; variants tracked)
CREATE TABLE IF NOT EXISTS public.resume_versions (
  id TEXT PRIMARY KEY,
  resume_id TEXT,
  candidate_id TEXT NOT NULL,
  version_number INTEGER NOT NULL DEFAULT 1,
  label TEXT NOT NULL DEFAULT 'Original Resume',
  target_role TEXT,
  is_original BOOLEAN NOT NULL DEFAULT TRUE,
  source_origin TEXT NOT NULL DEFAULT 'upload', -- upload | editor | student_dna | optimizer
  parsed_text TEXT NOT NULL,
  structured_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  content_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resume_versions_candidate ON public.resume_versions(candidate_id, created_at DESC);

-- 2. Competitive Multi-Agent Resume Analyses
CREATE TABLE IF NOT EXISTS public.resume_analyses (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  resume_version_id TEXT REFERENCES public.resume_versions(id) ON DELETE SET NULL,
  audience_mode TEXT NOT NULL DEFAULT 'student_fresher', -- student_fresher | experienced_pro
  target_role TEXT NOT NULL DEFAULT 'Software Engineer',
  jd_hash TEXT,
  jd_source TEXT, -- text | pdf | url | opportunity_radar | framework
  jd_opportunity_id TEXT,
  status TEXT NOT NULL DEFAULT 'complete', -- complete | partial | failed
  overall_weighted_score NUMERIC(5,2),
  assessment_coverage_pct NUMERIC(5,2),
  scores_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  evidence_ledger_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  report_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  model_manifest JSONB NOT NULL DEFAULT '[]'::jsonb,
  freshness_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resume_analyses_candidate ON public.resume_analyses(candidate_id, created_at DESC);

-- 3. Per-Agent Execution Telemetry & Re-evaluation History
CREATE TABLE IF NOT EXISTS public.agent_runs (
  id TEXT PRIMARY KEY,
  analysis_id TEXT NOT NULL REFERENCES public.resume_analyses(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  stage TEXT NOT NULL, -- stage_1_independent | stage_3_adversarial | stage_4_reeval | stage_5_adjudicate
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'completed', -- completed | failed | degraded_fallback
  latency_ms INTEGER DEFAULT 0,
  prompt_tokens INTEGER DEFAULT 0,
  completion_tokens INTEGER DEFAULT 0,
  estimated_cost_usd NUMERIC(10,6) DEFAULT 0,
  initial_output_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  revised_output_json JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_runs_analysis ON public.agent_runs(analysis_id, created_at ASC);

-- 4. Agent Disagreements & Adversarial Resolutions
CREATE TABLE IF NOT EXISTS public.agent_disagreements (
  id TEXT PRIMARY KEY,
  analysis_id TEXT NOT NULL REFERENCES public.resume_analyses(id) ON DELETE CASCADE,
  candidate_id TEXT NOT NULL,
  finding_id TEXT NOT NULL,
  challenger_agent TEXT NOT NULL,
  target_agent TEXT NOT NULL,
  challenge_type TEXT NOT NULL, -- overstated_skill | missing_evidence | seniority_mismatch | contradiction | unsupported_metric | weak_project
  challenge_reason TEXT NOT NULL,
  target_response TEXT,
  resolution_outcome TEXT NOT NULL, -- upheld_challenge | downgraded | rejected_claim | verified_after_review | unresolved
  adjudicator_explanation TEXT NOT NULL,
  evidence_ids_cited JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_disagreements_analysis ON public.agent_disagreements(analysis_id);

-- 5. Trackable Improvement Plans
CREATE TABLE IF NOT EXISTS public.improvement_plans (
  id TEXT PRIMARY KEY,
  analysis_id TEXT REFERENCES public.resume_analyses(id) ON DELETE SET NULL,
  candidate_id TEXT NOT NULL,
  horizon TEXT NOT NULL DEFAULT 'immediate', -- immediate | seven_day | thirty_day | long_term
  title TEXT NOT NULL,
  gap_summary TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'MEDIUM',
  recommended_action TEXT NOT NULL,
  how_to_demonstrate TEXT NOT NULL,
  cognalyze_link TEXT,
  resource_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | in_progress | completed
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_improvement_plans_candidate ON public.improvement_plans(candidate_id, created_at DESC);

-- 6. Recruiter Candidate Intelligence Audit Logs
CREATE TABLE IF NOT EXISTS public.recruiter_candidate_intelligence_logs (
  id TEXT PRIMARY KEY,
  recruiter_id TEXT NOT NULL,
  organization_id TEXT,
  candidate_id TEXT NOT NULL,
  action TEXT NOT NULL, -- view_dossier | ask_evidence_qa | view_jd_alignment | denied_no_consent
  query_text TEXT,
  consent_verified BOOLEAN NOT NULL DEFAULT FALSE,
  evidence_ids_returned JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recruiter_intel_logs_candidate ON public.recruiter_candidate_intelligence_logs(candidate_id, created_at DESC);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) & OWNERSHIP ISOLATION
-- ==============================================================================
ALTER TABLE public.resume_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resume_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_disagreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.improvement_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recruiter_candidate_intelligence_logs ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY resume_versions_owner_all ON public.resume_versions
    FOR ALL USING (auth.uid()::text = candidate_id)
    WITH CHECK (auth.uid()::text = candidate_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY resume_analyses_owner_all ON public.resume_analyses
    FOR ALL USING (auth.uid()::text = candidate_id)
    WITH CHECK (auth.uid()::text = candidate_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY agent_runs_owner_read ON public.agent_runs
    FOR SELECT USING (auth.uid()::text = candidate_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY agent_disagreements_owner_read ON public.agent_disagreements
    FOR SELECT USING (auth.uid()::text = candidate_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY improvement_plans_owner_all ON public.improvement_plans
    FOR ALL USING (auth.uid()::text = candidate_id)
    WITH CHECK (auth.uid()::text = candidate_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY recruiter_intel_logs_actor_read ON public.recruiter_candidate_intelligence_logs
    FOR SELECT USING (auth.uid()::text = recruiter_id OR auth.uid()::text = candidate_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
