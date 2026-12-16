-- ==============================================================================
-- PHASE 1 ADDITIVE MIGRATION: ADMIN AUTHORING, VERSION SNAPSHOTS & VIDEO METADATA
-- ==============================================================================
-- Date: 2026-12-16
-- Purpose:
--   1. Store immutable versioned skill package snapshots on `content_publications`
--      so admins can preview & roll back published curriculum versions cleanly.
--   2. Store structured hybrid video chapters/captions/transcripts on `skill_lessons`.
--   3. Store canonical Level 0-5 `curriculum_hierarchy` on `skills`.
-- Strictly additive (IF NOT EXISTS); zero destructive edits; preserves all RLS.
-- ==============================================================================

ALTER TABLE public.content_publications
  ADD COLUMN IF NOT EXISTS snapshot_payload JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.skill_lessons
  ADD COLUMN IF NOT EXISTS video_resources JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.skills
  ADD COLUMN IF NOT EXISTS curriculum_hierarchy JSONB NOT NULL DEFAULT '[]'::jsonb;
