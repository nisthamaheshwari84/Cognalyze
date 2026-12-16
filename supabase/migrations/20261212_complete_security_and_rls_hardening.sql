-- ==============================================================================
-- COGNALYZE: COMPLETE SUPABASE SECURITY & ROW-LEVEL SECURITY (RLS) HARDENING
-- Date: 2026-12-12
-- Type: Non-destructive, idempotent policy & privilege hardening migration
-- Rollback Note: Previous permissive policies can be re-created manually if needed,
--   though permissive USING (true) / anon policies are security vulnerabilities.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. DROP ALL KNOWN PERMISSIVE `USING (true)` / `anon` / DEMO RLS BYPASS POLICIES
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  -- analyses (contained serialized auth cloud store & launch tickets!)
  DROP POLICY IF EXISTS "Analyses access policy" ON public.analyses;

  -- roles / consolidated roles schema
  DROP POLICY IF EXISTS "Roles accessible" ON public.roles;
  DROP POLICY IF EXISTS "Roles full access" ON public.roles;
  DROP POLICY IF EXISTS "Allow all on roles" ON public.roles;
  DROP POLICY IF EXISTS "Role versions accessible" ON public.role_versions;
  DROP POLICY IF EXISTS "Allow all on role_versions" ON public.role_versions;
  DROP POLICY IF EXISTS "Allow all on role_responsibilities" ON public.role_responsibilities;
  DROP POLICY IF EXISTS "Allow all on role_evolution_proposals" ON public.role_evolution_proposals;

  -- legacy 20260906 / 20260907 wide-open policies
  DROP POLICY IF EXISTS "Student profiles accessible" ON public.student_profiles;
  DROP POLICY IF EXISTS "Applications accessible" ON public.applications;
  DROP POLICY IF EXISTS "Opportunities accessible" ON public.opportunities;
  DROP POLICY IF EXISTS "Recommendations accessible" ON public.recommendations;
  DROP POLICY IF EXISTS "Project suggestions accessible" ON public.project_suggestions;
  DROP POLICY IF EXISTS "Interview questions accessible" ON public.interview_questions;
  DROP POLICY IF EXISTS "students manage own events" ON public.personal_events;
  DROP POLICY IF EXISTS "Students can view notifications" ON public.notifications;
  DROP POLICY IF EXISTS "Anyone can insert notifications" ON public.notifications;
  DROP POLICY IF EXISTS "Authenticated users can update notifications" ON public.notifications;

  -- recruitment arena demo bypass policies
  DROP POLICY IF EXISTS "Students manage own journeys" ON public.student_recruitment_journeys;
  DROP POLICY IF EXISTS "Students manage own stage attempts" ON public.student_recruitment_stage_attempts;
EXCEPTION WHEN undefined_table THEN
  NULL;
END $$;

-- ------------------------------------------------------------------------------
-- 2. SECURE `public.analyses` & RESTRICT `cognalyze_auth_cloud_store` TO SERVICE ROLE
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.analyses') IS NOT NULL THEN
    ALTER TABLE public.analyses ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Recruiters manage own analyses" ON public.analyses;
    CREATE POLICY "Recruiters manage own analyses" ON public.analyses
      FOR ALL TO authenticated
      USING (
        recruiter_clerk_id = auth.uid()::TEXT
        AND recruiter_clerk_id <> 'cognalyze_auth_cloud_store'
        AND recruiter_clerk_id NOT LIKE 'ii_ticket_%'
      )
      WITH CHECK (
        recruiter_clerk_id = auth.uid()::TEXT
        AND recruiter_clerk_id <> 'cognalyze_auth_cloud_store'
        AND recruiter_clerk_id NOT LIKE 'ii_ticket_%'
      );
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 3. ENABLE RLS & LEAST-PRIVILEGE POLICIES ACROSS ALL MISSING USER/PRIVATE TABLES
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  t TEXT;
  user_owned_tables TEXT[][] := ARRAY[
    ARRAY['dsa_progress', 'student_id'],
    ARRAY['student_leaderboard_preferences', 'student_id'],
    ARRAY['student_badges', 'student_id'],
    ARRAY['student_dsa_goals', 'student_id'],
    ARRAY['student_skill_progress', 'candidate_id'],
    ARRAY['student_ps_interactions', 'student_id'],
    ARRAY['personal_events', 'student_id'],
    ARRAY['notifications', 'user_id'],
    ARRAY['recommendations', 'candidate_id'],
    ARRAY['project_suggestions', 'candidate_id'],
    ARRAY['student_recruitment_journeys', 'student_id'],
    ARRAY['student_recruitment_stage_attempts', 'student_id'],
    ARRAY['role_applications', 'student_id']
  ];
  rec TEXT[];
BEGIN
  FOREACH rec SLICE 1 IN ARRAY user_owned_tables LOOP
    BEGIN
      IF to_regclass('public.' || rec[1]) IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', rec[1]);
        EXECUTE format('DROP POLICY IF EXISTS "Owner strict access" ON public.%I', rec[1]);
        IF EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = rec[1]
            AND column_name = rec[2]
        ) THEN
          EXECUTE format(
            'CREATE POLICY "Owner strict access" ON public.%I FOR ALL TO authenticated USING (%I::TEXT = auth.uid()::TEXT) WITH CHECK (%I::TEXT = auth.uid()::TEXT)',
            rec[1], rec[2], rec[2]
          );
        ELSE
          RAISE NOTICE 'Skipping policy on public.%: owner column % not found', rec[1], rec[2];
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Isolated error hardening table %: %', rec[1], SQLERRM;
    END;
  END LOOP;
END $$;

-- Connections table: requester OR recipient may read; requester initiates; recipient or requester updates/deletes
DO $$
BEGIN
  IF to_regclass('public.student_connections') IS NOT NULL THEN
    ALTER TABLE public.student_connections ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Participants manage own connections" ON public.student_connections;
    DROP POLICY IF EXISTS "Participants read own connections" ON public.student_connections;
    DROP POLICY IF EXISTS "Requester inserts connection" ON public.student_connections;
    DROP POLICY IF EXISTS "Participants update own connections" ON public.student_connections;
    DROP POLICY IF EXISTS "Participants delete own connections" ON public.student_connections;

    CREATE POLICY "Participants read own connections" ON public.student_connections
      FOR SELECT TO authenticated
      USING (requester_student_id::TEXT = auth.uid()::TEXT OR recipient_student_id::TEXT = auth.uid()::TEXT);

    CREATE POLICY "Requester inserts connection" ON public.student_connections
      FOR INSERT TO authenticated
      WITH CHECK (requester_student_id::TEXT = auth.uid()::TEXT);

    CREATE POLICY "Participants update own connections" ON public.student_connections
      FOR UPDATE TO authenticated
      USING (requester_student_id::TEXT = auth.uid()::TEXT OR recipient_student_id::TEXT = auth.uid()::TEXT)
      WITH CHECK (requester_student_id::TEXT = auth.uid()::TEXT OR recipient_student_id::TEXT = auth.uid()::TEXT);

    CREATE POLICY "Participants delete own connections" ON public.student_connections
      FOR DELETE TO authenticated
      USING (requester_student_id::TEXT = auth.uid()::TEXT OR recipient_student_id::TEXT = auth.uid()::TEXT);
  END IF;
END $$;

-- Shared catalog / curriculum tables: RLS enabled, authenticated read-only, server/service_role writes only
DO $$
DECLARE
  cat_tbl TEXT;
  shared_catalog_tables TEXT[] := ARRAY[
    'company_tracks',
    'skill_domains',
    'skill_resources',
    'dsa_topics',
    'dsa_problems',
    'codebases',
    'comprehension_challenges',
    'company_question_attributions',
    'learning_resources_verified'
  ];
BEGIN
  FOREACH cat_tbl IN ARRAY shared_catalog_tables LOOP
    BEGIN
      IF to_regclass('public.' || cat_tbl) IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', cat_tbl);
        EXECUTE format('DROP POLICY IF EXISTS "Authenticated read shared catalog" ON public.%I', cat_tbl);
        EXECUTE format(
          'CREATE POLICY "Authenticated read shared catalog" ON public.%I FOR SELECT TO authenticated USING (true)',
          cat_tbl
        );
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Isolated error hardening shared catalog table %: %', cat_tbl, SQLERRM;
    END;
  END LOOP;
END $$;

-- Enable strict default-deny (service_role bypasses RLS implicitly) for private backend/spine/telemetry tables
DO $$
DECLARE
  tbl TEXT;
  backend_only_tables TEXT[] := ARRAY[
    'persons', 'organizations', 'members', 'role_requirements',
    'assessments', 'validation_methods', 'validation_plans', 'validation_tasks',
    'validation_results', 'decisions', 'stage_events', 'outcomes',
    'consent_grants', 'audit_log', 'jobs', 'ai_runs',
    'behavioral_signals', 'evaluations', 'honeypot_scans', 'behavioral_metrics',
    'funnel_runs', 'candidate_funnel_states', 'team_formations', 'team_members',
    'roles', 'role_versions', 'role_responsibilities', 'role_evolution_proposals',
    'users', 'email_verifications', 'username_history'
  ];
BEGIN
  FOREACH tbl IN ARRAY backend_only_tables LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    END IF;
  END LOOP;

  -- Lock Question Bank items so hidden_test_cases / reference_solution are never queried anonymously via PostgREST
  IF to_regclass('public.question_bank_items') IS NOT NULL THEN
    ALTER TABLE public.question_bank_items ENABLE ROW LEVEL SECURITY;
  END IF;

  -- Lock COI audit log table
  IF to_regclass('opportunity_intelligence.audit_logs') IS NOT NULL THEN
    ALTER TABLE opportunity_intelligence.audit_logs ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 4. PUBLIC READ-ONLY CATALOGS (Opportunities & Non-Sensitive Interview Templates)
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.opportunities') IS NOT NULL THEN
    ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Public read active opportunities" ON public.opportunities;
    CREATE POLICY "Public read active opportunities" ON public.opportunities
      FOR SELECT TO anon, authenticated
      USING (is_active = true);
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 5. HARDEN `SECURITY DEFINER` OPPORTUNITY LEASE FUNCTIONS
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'acquire_opportunity_sync_lease') THEN
    REVOKE ALL ON FUNCTION public.acquire_opportunity_sync_lease(TEXT, TEXT, INTEGER) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.acquire_opportunity_sync_lease(TEXT, TEXT, INTEGER) TO service_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'renew_opportunity_sync_lease') THEN
    REVOKE ALL ON FUNCTION public.renew_opportunity_sync_lease(TEXT, TEXT, INTEGER) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.renew_opportunity_sync_lease(TEXT, TEXT, INTEGER) TO service_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'release_opportunity_sync_lease') THEN
    REVOKE ALL ON FUNCTION public.release_opportunity_sync_lease(TEXT, TEXT) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.release_opportunity_sync_lease(TEXT, TEXT) TO service_role;
  END IF;
EXCEPTION WHEN undefined_function THEN
  NULL;
END $$;
