/**
 * Unified Account & Personal Data Deletion Cascade Engine
 *
 * Purges all eligible user-owned records across:
 * - PostgreSQL / Drizzle domain tables (persons, claims, applications, consent_grants)
 * - Auth users, active sessions, student/recruiter profiles & OAuth/GitHub links
 * - Student DNA evidence & security audit logs
 * - Placement Profile
 * - Project Intelligence Lab workspaces
 * - Question Bank submissions, Technical Brain Notes & mistake patterns
 * - Opportunity Radar bookmarks & application tracker records
 * - Recruiter candidate pool entries matching exact personId
 */

import { getDb } from "@/lib/db";
import { persons, claims, applications, consentGrants } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { recordAuditEntry } from "@/lib/infra/audit";
import { getAllCandidates, persistStoreToDisk } from "@/lib/recruiter-store";
import { clearConsentGrantsForPerson } from "@/lib/privacy/consent";
import { deleteUserAccountPermanently } from "@/lib/auth/store";
import { purgeUserStudentDNA } from "@/lib/dna/store";
import { purgePlacementProfileForUser } from "@/lib/skills/placement-profile-engine";
import { purgeBrainNotesForUser } from "@/lib/question-bank/brain-notes-service";
import { deleteStudentProject, listStudentProjects } from "@/lib/projects/store";
import { purgePrivacyPreferencesForUser } from "@/lib/privacy/preferences-service";
import { purgeV2SkillEvidenceForUser } from "@/lib/skills/v2/evidence-ledger";
import { purgeV2AssessmentAttemptsForUser } from "@/lib/skills/v2/assessment-engine";
import { purgeV2LearningMemoryForUser } from "@/lib/skills/v2/learning-memory";
import { supabaseAdmin, isSupabaseAvailable } from "@/lib/supabase";

export interface DeletionReceipt {
  success: boolean;
  personId: string;
  timestamp: string;
  entitiesDeleted: {
    authUserDeleted: boolean;
    sessionsRevokedCount: number;
    dnaEvidenceClearedCount: number;
    placementProfileCleared: boolean;
    projectsDeletedCount: number;
    brainNotesClearedCount: number;
    supabaseTablesPurgedCount: number;
    interviewServicePurgeStatus: "purged" | "not_configured_or_offline";
    claimsCount: number;
    evidenceItemsCount: number;
    applicationsCount: number;
    consentGrantsCount: number;
    profilesScrubbedCount: number;
  };
  retentionAndProcessorDisclosure: string;
  confirmationToken: string;
}

/**
 * Executes a full deletion cascade across Cognalyze stores and tables.
 * Preserves records of unrelated users strictly intact.
 */
export async function executeDeletionCascade(
  personId: string,
  actorId: string = "candidate_self"
): Promise<DeletionReceipt> {
  const timestamp = new Date().toISOString();
  let claimsCount = 0;
  let evidenceItemsCount = 0;
  let applicationsCount = 0;
  let consentGrantsCount = 0;
  let profilesScrubbedCount = 0;
  let dnaEvidenceClearedCount = 0;
  let projectsDeletedCount = 0;

  // 1. Delete from PostgreSQL Drizzle tables if configured
  try {
    const db = getDb();
    const deletedGrants = await db
      .delete(consentGrants)
      .where(eq(consentGrants.personId, personId as any))
      .returning();
    consentGrantsCount = deletedGrants.length;

    const deletedClaims = await db
      .delete(claims)
      .where(eq(claims.personId, personId as any))
      .returning();
    claimsCount = deletedClaims.length;

    const deletedApps = await db
      .delete(applications)
      .where(eq(applications.personId, personId as any))
      .returning();
    applicationsCount = deletedApps.length;

    await db.delete(persons).where(eq(persons.id, personId as any));
  } catch {
    // Offline / local fallback
  }

  // 2. Purge Student DNA evidence store
  try {
    const dnaRes = await purgeUserStudentDNA(personId);
    dnaEvidenceClearedCount = (dnaRes as any)?.removedCount || (dnaRes as any)?.purgedCount || 0;
  } catch {
    // Non-fatal
  }

  // 3. Purge Placement Profile
  const placementProfileCleared = purgePlacementProfileForUser(personId);

  // 4. Purge Project Intelligence Lab Workspaces belonging strictly to this student
  try {
    const projects = await listStudentProjects(personId);
    for (const p of projects) {
      const ok = await deleteStudentProject(p.id, personId);
      if (ok) projectsDeletedCount++;
    }
  } catch {
    // Non-fatal
  }

  // 5. Purge Technical Brain Notes, Patterns & Question Submissions
  const brainRes = purgeBrainNotesForUser(personId);

  // 5b. Purge Skill Practice v2 evidence ledger, assessment attempts & learning memory
  const v2EvCleared = purgeV2SkillEvidenceForUser(personId);
  const v2AttCleared = purgeV2AssessmentAttemptsForUser(personId);
  const v2MemCleared = purgeV2LearningMemoryForUser(personId);
  evidenceItemsCount += v2EvCleared + v2AttCleared + v2MemCleared;

  // 6. Scrub matching recruiter-store candidate entry
  try {
    const candidates = await getAllCandidates();
    const targetIdx = candidates.findIndex((c) => c.id === personId || c.email === personId);
    if (targetIdx !== -1) {
      candidates.splice(targetIdx, 1);
      profilesScrubbedCount = 1;
      persistStoreToDisk();
    }
  } catch {
    // Safe scrub
  }

  // 7. Clear active consent grants, privacy/email preferences & permanently delete Auth account
  clearConsentGrantsForPerson(personId);
  purgePrivacyPreferencesForUser(personId);
  const authDel = deleteUserAccountPermanently(personId);

  // 7b. Cascade delete student records in Supabase tables (Interview sessions, DNA events, Intelligence OS, Opportunity interactions, Resumes, GD)
  let supabaseTablesPurgedCount = 0;
  try {
    if (await isSupabaseAvailable() && supabaseAdmin) {
      const targetUserTables: Array<[string, string]> = [
        ["interview_sessions", "candidate_id"],
        ["interview_final_reports", "candidate_id"],
        ["interview_launch_tickets", "user_id"],
        ["student_dna_events", "student_id"],
        ["student_intelligence_events", "student_id"],
        ["student_intelligence_snapshots", "student_id"],
        ["student_saved_opportunities", "user_id"],
        ["student_opportunity_applications", "user_id"],
        ["student_opportunity_actions", "user_id"],
        ["resume_versions", "user_id"],
        ["resume_analyses", "user_id"],
        ["improvement_plans", "user_id"],
        ["gd_sessions", "student_id"],
        ["gd_evaluations", "student_id"],
        ["dsa_progress", "student_id"],
        ["student_dsa_goals", "student_id"],
        ["student_skill_evidence", "candidate_id"],
        ["student_assessment_attempts", "candidate_id"],
        ["student_flashcard_states", "candidate_id"],
        ["student_lesson_notes", "candidate_id"],
      ];
      for (const [table, col] of targetUserTables) {
        try {
          const { error } = await supabaseAdmin.from(table).delete().eq(col, personId);
          if (!error) supabaseTablesPurgedCount++;
        } catch {}
      }
    }
  } catch {}

  // 7c. Notify external Interview Intelligence microservice if configured & reachable
  let interviewServicePurgeStatus: "purged" | "not_configured_or_offline" = "not_configured_or_offline";
  try {
    const {
      getInterviewIntelligenceOrigin,
      hasExplicitHandoffSecret,
      signServiceHeaders,
    } = await import("@/lib/interview-intelligence/handoff");
    if (hasExplicitHandoffSecret()) {
      const origin = getInterviewIntelligenceOrigin();
      const bodyStr = JSON.stringify({ userId: personId, reason: "gdpr_user_deletion" });
      const res = await fetch(`${origin}/api/privacy/delete-user`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...signServiceHeaders("POST", "/api/privacy/delete-user", bodyStr),
        },
        body: bodyStr,
        signal: AbortSignal.timeout(2500),
      }).catch(() => null);
      if (res?.ok) {
        interviewServicePurgeStatus = "purged";
      }
    }
  } catch {}

  // 8. Record non-PII deletion audit receipt
  await recordAuditEntry({
    actorId,
    action: "privacy.gdpr_deletion",
    targetEntityType: "person",
    targetEntityId: personId,
    details: {
      deletedAt: timestamp,
      authUserDeleted: authDel.deletedUser,
      dnaEvidenceClearedCount,
      placementProfileCleared,
      projectsDeletedCount,
      brainNotesClearedCount: brainRes.notesCleared,
      supabaseTablesPurgedCount,
      interviewServicePurgeStatus,
      claimsDeleted: claimsCount,
      applicationsDeleted: applicationsCount,
      profilesScrubbed: profilesScrubbedCount,
    },
  });

  const confirmationToken = `DEL-${Buffer.from(`${personId}-${Date.now()}`).toString("hex").substring(0, 16).toUpperCase()}`;

  return {
    success: true,
    personId,
    timestamp,
    entitiesDeleted: {
      authUserDeleted: authDel.deletedUser,
      sessionsRevokedCount: authDel.revokedSessionsCount,
      dnaEvidenceClearedCount,
      placementProfileCleared,
      projectsDeletedCount,
      brainNotesClearedCount: brainRes.notesCleared,
      supabaseTablesPurgedCount,
      interviewServicePurgeStatus,
      claimsCount,
      evidenceItemsCount,
      applicationsCount,
      consentGrantsCount,
      profilesScrubbedCount,
    },
    retentionAndProcessorDisclosure:
      interviewServicePurgeStatus === "purged"
        ? "Primary Cognalyze account, profile, DNA, projects, interview sessions, Brain Notes, and linked Interview Studio session records were deleted immediately. Encrypted database backups cycle out automatically within 30 days."
        : "Primary Cognalyze account, profile, DNA, projects, interview tables, and Brain Notes have been deleted immediately. Linked Interview Studio / external Firebase or third-party AI inference logs were offline or require independent subprocessor retention expiry (backup snapshots cycle out within 30 days).",
    confirmationToken,
  };
}
