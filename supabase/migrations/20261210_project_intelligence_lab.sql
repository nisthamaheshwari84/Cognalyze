-- ============================================================================
-- COGNALYZE PROJECT INTELLIGENCE LAB SCHEMA & STRICT MULTI-TENANT RLS
-- Migration: 20261210_project_intelligence_lab.sql
-- ============================================================================

-- 1. PROJECT WORKSPACES
CREATE TABLE IF NOT EXISTS public.project_workspaces (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  title TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'DISCOVERY',
  domain_type TEXT NOT NULL DEFAULT 'general_software',
  source_type TEXT NOT NULL DEFAULT 'idea',
  problem_statement TEXT NOT NULL DEFAULT '',
  target_users TEXT NOT NULL DEFAULT '',
  repo_url TEXT,
  last_commit_sha TEXT,
  ai_usage_declared BOOLEAN NOT NULL DEFAULT FALSE,
  team_size INTEGER NOT NULL DEFAULT 1,
  academic_year TEXT,
  available_hours_per_week INTEGER,
  context_graph JSONB NOT NULL DEFAULT '{}'::jsonb,
  feasibility_report JSONB,
  scope_plan JSONB,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pil_workspaces_student ON public.project_workspaces(student_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_pil_workspaces_repo ON public.project_workspaces(repo_url) WHERE repo_url IS NOT NULL;

-- 2. PROJECT MILESTONES
CREATE TABLE IF NOT EXISTS public.project_milestones (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES public.project_workspaces(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  verification_criteria JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'PENDING',
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pil_milestones_project ON public.project_milestones(project_id, order_index);

-- 3. PROJECT REPOSITORY SNAPSHOTS
CREATE TABLE IF NOT EXISTS public.project_snapshots (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES public.project_workspaces(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  commit_sha TEXT NOT NULL,
  source_kind TEXT NOT NULL DEFAULT 'github',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  file_tree JSONB NOT NULL DEFAULT '[]'::jsonb,
  manifests JSONB NOT NULL DEFAULT '{}'::jsonb,
  file_excerpts JSONB NOT NULL DEFAULT '[]'::jsonb,
  deterministic_signals JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pil_snapshots_project_sha ON public.project_snapshots(project_id, commit_sha, created_at DESC);

-- 4. PROJECT TARGETED TECHNICAL ANALYSIS RUNS
CREATE TABLE IF NOT EXISTS public.project_analysis_runs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES public.project_workspaces(id) ON DELETE CASCADE,
  snapshot_id TEXT REFERENCES public.project_snapshots(id) ON DELETE SET NULL,
  student_id TEXT NOT NULL,
  review_scope TEXT NOT NULL DEFAULT 'full',
  summary TEXT NOT NULL DEFAULT '',
  findings JSONB NOT NULL DEFAULT '[]'::jsonb,
  limitations JSONB NOT NULL DEFAULT '[]'::jsonb,
  rubric_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  degraded_mode BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pil_analysis_project ON public.project_analysis_runs(project_id, created_at DESC);

-- 5. PROJECT DEFENCE & PITCH SIMULATION SESSIONS
CREATE TABLE IF NOT EXISTS public.project_defence_sessions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES public.project_workspaces(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  persona TEXT NOT NULL DEFAULT 'technical_interviewer',
  custom_persona_label TEXT,
  adversarial_mode BOOLEAN NOT NULL DEFAULT FALSE,
  simulation_focus TEXT NOT NULL DEFAULT 'mixed',
  difficulty_level TEXT NOT NULL DEFAULT 'intermediate',
  duration_minutes INTEGER NOT NULL DEFAULT 15,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  turns JSONB NOT NULL DEFAULT '[]'::jsonb,
  asked_question_hashes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  claims_ledger JSONB NOT NULL DEFAULT '[]'::jsonb,
  evaluation_report JSONB,
  snapshot_sha_at_start TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_pil_defence_project ON public.project_defence_sessions(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pil_defence_student_status ON public.project_defence_sessions(student_id, status);

-- 6. PROJECT LEARNING GAPS & REMEDIATION LOOP
CREATE TABLE IF NOT EXISTS public.project_learning_gaps (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES public.project_workspaces(id) ON DELETE CASCADE,
  session_id TEXT REFERENCES public.project_defence_sessions(id) ON DELETE SET NULL,
  student_id TEXT NOT NULL,
  topic TEXT NOT NULL,
  explanation TEXT NOT NULL,
  recommended_fix TEXT NOT NULL,
  verification_prompt TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  dna_evidence_id TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pil_gaps_student ON public.project_learning_gaps(student_id, status);
CREATE INDEX IF NOT EXISTS idx_pil_gaps_project ON public.project_learning_gaps(project_id);

-- 7. TEAM & INDIVIDUAL CONTRIBUTION EVIDENCE
CREATE TABLE IF NOT EXISTS public.project_contributions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES public.project_workspaces(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  declared_role TEXT NOT NULL DEFAULT 'Full-Stack Developer',
  owned_modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  commit_signals JSONB NOT NULL DEFAULT '{}'::jsonb,
  verified_modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pil_contributions_project ON public.project_contributions(project_id, student_id);

-- 8. STRICT MULTI-TENANT ROW LEVEL SECURITY (RLS)
ALTER TABLE public.project_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_analysis_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_defence_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_learning_gaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_contributions ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'project_workspaces',
    'project_milestones',
    'project_snapshots',
    'project_analysis_runs',
    'project_defence_sessions',
    'project_learning_gaps',
    'project_contributions'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "pil_owner_isolation" ON public.%I', tbl);
    EXECUTE format(
      'CREATE POLICY "pil_owner_isolation" ON public.%I FOR ALL USING (auth.uid()::TEXT = student_id) WITH CHECK (auth.uid()::TEXT = student_id)',
      tbl
    );
  END LOOP;
END $$;
